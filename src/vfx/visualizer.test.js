// Visualizer: the warp / waveform-ring / spectrum-bars filters (registered, ranges, uniforms, data arrays) and the
// presets: valid lists of registered types, every react path targets a numeric param, band mapping is monotonic, at
// silence every reactive param keeps its base value, smoothing (fast attack, slow release), beat envelope, crossfade.
import { test } from "node:test";
import assert from "node:assert/strict";
import { videoFilterDef } from "./filter.ts";
import { fragmentFor } from "./glsl.ts";
import { VISUALIZER_PRESETS, visualize, visualizerState, crossfade, parsePath } from "./visualizer.ts";
import { warp } from "./filters/warp.ts";
import { waveformRing, WAVE_SAMPLES } from "./filters/waveform-ring.ts";
import { spectrumBars, SPECTRUM_BANDS } from "./filters/spectrum-bars.ts";

const filters = { warp, "waveform-ring": waveformRing, "spectrum-bars": spectrumBars };
const ctx = { time: 0, frame: 0, width: 4, height: 4, safe: 1, input: () => null };

test("visualizer filters: registered, defaults in range, every p_ / u_ uniform declared, audio inputs at 0", () => {
  for (const [type, make] of Object.entries(filters)) {
    const def = videoFilterDef(type);
    assert.equal(make.def, def);
    assert.equal(def.group, "visualizer");
    assert.equal(def.animated, true);
    for (const [k, spec] of Object.entries(def.params)) {
      const v = def.defaults[k];
      assert.ok(v !== undefined, `${type}.${k}`);
      if (spec.kind === "choice") assert.ok(spec.options.includes(v), `${type}.${k}`);
      else if (spec.kind === "color") assert.match(v, /^#[0-9a-f]{6}$/i);
      else if (!spec.kind || spec.kind === "number") assert.ok(v >= spec.min && v <= spec.max, `${type}.${k}=${v}`);
    }
    for (const k of ["bass", "mid", "treble", "level"]) {
      assert.equal(def.defaults[k], 0);
      assert.match(def.glsl, new RegExp(`p_${k} \\*|\\* p_${k}`), `${type} reacts to ${k}`);
    }
    const src = fragmentFor(def);
    assert.match(src.fragment, /vec4 fx\(vec2 uv\)/);
    for (const u of new Set(def.glsl.match(/\bp_\w+/g) ?? [])) assert.ok(src.uniforms.includes(u), `${type} declares ${u}`);
    for (const u of new Set(def.glsl.match(/\bu_(wave|bands)\b/g) ?? [])) assert.match(def.uniforms.decl, new RegExp(`uniform float ${u}\\[`));
  }
  assert.equal(warp.def.feedback, true);
  assert.equal(warp.def.identity({ ...warp.def.defaults, decay: 0 }), true);
  assert.equal(warp.def.identity({ ...warp.def.defaults }), false);
  assert.match(warp.def.glsl, /b\.a < 0\.5/, "an empty feedback buffer shows the live frame");
  assert.deepEqual(waveformRing.def.params.shape.options, ["ring", "line"]);
  assert.deepEqual(spectrumBars.def.params.shape.options, ["mirrored", "circular"]);
});

test("the wave and band arrays reach their uniforms padded, clamped, finite", () => {
  const w = waveformRing.def.uniforms.set({ ...waveformRing.def.defaults, wave: [0.5, -2, NaN, 3] }, ctx).u_wave;
  assert.equal(w.length, WAVE_SAMPLES);
  assert.deepEqual(w.slice(0, 5), [0.5, -1, 0, 1, 0]);
  assert.equal(waveformRing.def.uniforms.set({ ...waveformRing.def.defaults }, ctx).u_wave.length, 64);
  const b = spectrumBars.def.uniforms.set({ ...spectrumBars.def.defaults, bands: [0.2, -1, 7] }, ctx).u_bands;
  assert.equal(b.length, SPECTRUM_BANDS);
  assert.deepEqual(b.slice(0, 4), [0.2, 0, 1, 0]);
  assert.match(waveformRing.def.uniforms.decl, /u_wave\[64\]/);
  assert.match(spectrumBars.def.uniforms.decl, /u_bands\[32\]/);
});

test("at least 10 presets: unique ids, English labels, lists of registered types, a full-frame first layer", () => {
  assert.ok(VISUALIZER_PRESETS.length >= 10);
  assert.equal(new Set(VISUALIZER_PRESETS.map((p) => p.id)).size, VISUALIZER_PRESETS.length);
  for (const p of VISUALIZER_PRESETS) {
    assert.match(p.label, /^[A-Z][A-Za-z ]+$/, p.id);
    assert.ok(p.filters.length >= 1);
    assert.equal(p.filters[0].params.blend, "replace", `${p.id} starts with a full-frame layer`);
    assert.equal(videoFilterDef(p.filters[0].type).group, "generative", p.id);
    const ids = p.filters.map((f) => f.id);
    assert.equal(new Set(ids).size, ids.length, p.id);
    for (const f of p.filters) {
      const def = videoFilterDef(f.type);
      assert.ok(def, `${p.id}: ${f.type} registered`);
      assert.ok(f.id.startsWith(`${p.id}:`), f.id);
      for (const k of Object.keys(f.params)) assert.ok(k in def.defaults, `${f.id}.${k} is a param`);
      for (const [k, spec] of Object.entries(def.params)) {
        const v = f.params[k];
        if (spec.kind === "choice") assert.ok(spec.options.includes(v), `${f.id}.${k}=${v}`);
        else if (!spec.kind || spec.kind === "number") assert.ok(v >= spec.min && v <= spec.max, `${f.id}.${k}=${v}`);
      }
    }
    // every react path names one of the preset's filters and a numeric param of it
    let paths = 0;
    for (const key of ["bass", "mid", "treble", "level", "beat"]) for (const path of p.react[key] ?? []) {
      const q = parsePath(path);
      assert.ok(q, path);
      const f = p.filters.find((x) => x.id === q.id);
      assert.ok(f, `${path}: filter`);
      const spec = videoFilterDef(f.type).params[q.param];
      assert.ok(spec && (!spec.kind || spec.kind === "number"), `${path}: numeric param`);
      paths++;
    }
    assert.ok(paths >= 4, `${p.id} reacts`);
    for (const key of ["bass", "mid", "treble", "level"]) assert.ok((p.react[key] ?? []).length > 0, `${p.id} reacts to ${key}`);
  }
});

const strip = (list) => list.map((f) => { const { wave, bands, ...rest } = f.params; return { ...f, params: rest }; });

test("at silence every reactive param keeps its base value", () => {
  for (const p of VISUALIZER_PRESETS) {
    const st = visualizerState();
    for (let i = 0; i < 5; i++) {
      const out = visualize(p, { bass: 0, mid: 0, treble: 0, level: 0 }, false, i / 60, { state: st });
      assert.deepEqual(strip(out), strip(p.filters), p.id);
    }
    // the preset itself is never mutated
    const again = visualize(p, { bass: 1, mid: 1, treble: 1, level: 1 }, true, 0, { state: visualizerState() });
    assert.notDeepEqual(strip(again), strip(p.filters), `${p.id} reacts`);
    for (const f of p.filters) assert.ok(!("wave" in f.params && f.params.wave.length) && !("bands" in f.params && f.params.bands.length));
  }
});

test("band mapping is monotonic (in the direction of each path's factor)", () => {
  const levels = [0, 0.2, 0.4, 0.6, 0.8, 1];
  for (const p of VISUALIZER_PRESETS) for (const key of ["bass", "mid", "treble", "level"]) {
    for (const path of p.react[key] ?? []) {
      const q = parsePath(path);
      const vals = levels.map((v) => visualize(p, { [key]: v }, false, 0, { state: visualizerState() }).find((f) => f.id === q.id).params[q.param]);
      for (let i = 1; i < vals.length; i++) {
        if (q.k >= 0) assert.ok(vals[i] >= vals[i - 1], `${path}: ${vals}`);
        else assert.ok(vals[i] <= vals[i - 1], `${path}: ${vals}`);
      }
      assert.notEqual(vals.at(-1), vals[0], `${path} moves`);
    }
  }
});

test("smoothing: a fast attack, a slower release; a beat kicks its params and fades", () => {
  const p = VISUALIZER_PRESETS.find((x) => x.id === "ember-drift");
  const st = visualizerState();
  const bassOf = (list) => list.find((f) => f.id === "ember-drift:flow").params.bass;
  visualize(p, { bass: 0 }, false, 0, { state: st });
  const up = bassOf(visualize(p, { bass: 1 }, false, 0.05, { state: st }));
  assert.ok(up > 0.6, `attack ${up}`);
  for (let i = 1; i <= 10; i++) visualize(p, { bass: 1 }, false, 0.05 + i / 60, { state: st });
  const down = bassOf(visualize(p, { bass: 0 }, false, 0.05 + 11 / 60 + 0.05, { state: st }));
  assert.ok(down > 0.6 && down < 1, `release ${down}`);
  // beat
  const b = visualizerState();
  const decayOf = (list) => list.find((f) => f.id === "ember-drift:warp").params.decay;
  const base = p.filters[1].params.decay;
  assert.equal(decayOf(visualize(p, {}, false, 0, { state: b })), base);
  const kicked = decayOf(visualize(p, {}, true, 0.01, { state: b }));
  assert.ok(Math.abs(kicked - (base + 0.2)) < 1e-9, `kick ${kicked}`);
  const later = decayOf(visualize(p, {}, false, 0.5, { state: b }));
  assert.ok(later > base && later < kicked, `fades ${later}`);
});

test("beats rotate the palette or flip the spin, gliding", () => {
  const pal = VISUALIZER_PRESETS.find((x) => x.onBeat === "palette");
  const st = visualizerState();
  visualize(pal, {}, false, 0, { state: st });
  let t = 0;
  for (let i = 0; i < 240; i++) visualize(pal, {}, i === 0, (t += 1 / 60), { state: st });
  const out = visualize(pal, {}, false, (t += 1 / 60), { state: st });
  const f0 = pal.filters[0].params, o0 = out[0].params;
  assert.equal(o0.colorA.toLowerCase(), f0.colorB.toLowerCase(), "one beat: A takes B's colour");
  const spin = VISUALIZER_PRESETS.find((x) => x.onBeat === "spin" && x.filters.some((f) => f.type === "warp"));
  const s = visualizerState();
  visualize(spin, {}, false, 0, { state: s });
  t = 0;
  for (let i = 0; i < 4; i++) visualize(spin, {}, true, (t += 0.05), { state: s });
  for (let i = 0; i < 180; i++) visualize(spin, {}, false, (t += 1 / 60), { state: s });
  const w = visualize(spin, {}, false, (t += 1 / 60), { state: s }).find((f) => f.type === "warp");
  const w0 = spin.filters.find((f) => f.type === "warp");
  assert.ok(Math.abs(w.params.rotation + w0.params.rotation) < Math.abs(w0.params.rotation) * 0.1, `spin flipped: ${w.params.rotation}`);
});

test("the ring and the bars get the app's wave / spectrum, or ones drawn from the bands", () => {
  const p = VISUALIZER_PRESETS.find((x) => x.filters.some((f) => f.type === "waveform-ring"));
  const wave = Array.from({ length: 64 }, (_, i) => Math.sin(i));
  const out = visualize(p, {}, false, 0, { state: visualizerState(), wave });
  assert.deepEqual(out.find((f) => f.type === "waveform-ring").params.wave, wave);
  const silent = visualize(p, {}, false, 0, { state: visualizerState() }).find((f) => f.type === "waveform-ring").params.wave;
  assert.ok(silent.every((x) => x === 0));
  const loud = visualize(p, { bass: 1, mid: 1, treble: 1, level: 1 }, false, 0, { state: visualizerState() }).find((f) => f.type === "waveform-ring").params.wave;
  assert.equal(loud.length, 64);
  assert.ok(loud.some((x) => Math.abs(x) > 0.1) && loud.every((x) => x >= -1 && x <= 1));
  const q = VISUALIZER_PRESETS.find((x) => x.filters.some((f) => f.type === "spectrum-bars"));
  const bars = visualize(q, { bass: 1, mid: 0.5, treble: 0 }, false, 0, { state: visualizerState() }).find((f) => f.type === "spectrum-bars").params.bands;
  assert.equal(bars.length, 32);
  assert.ok(bars[0] > bars[31], "low bands carry the bass");
});

test("crossfade: a at 0, b at 1, both in between with b's mix scaled", () => {
  const a = VISUALIZER_PRESETS[0].filters, b = VISUALIZER_PRESETS[1].filters;
  assert.deepEqual(crossfade(a, b, 0), [...a]);
  assert.deepEqual(crossfade(a, b, 1), [...b]);
  const mid = crossfade(a, b, 0.25);
  assert.equal(mid.length, a.length + b.length);
  assert.deepEqual(mid.slice(0, a.length), [...a]);
  mid.slice(a.length).forEach((f, i) => assert.equal(f.mix, (b[i].mix ?? 1) * 0.25));
  for (const f of crossfade(a, b, 0.5)) assert.ok(videoFilterDef(f.type));
});
