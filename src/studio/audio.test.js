import { test } from "node:test";
import assert from "node:assert/strict";
const S = await import("./index.ts");
const A = await import("./audio.ts");
const { encodeWav } = await import("../media-out/wav.ts");

// ── a tiny fake Web Audio context: records connections and parameter calls ─────────────────────────────────────
class Param {
  constructor(v = 0) { this.value = v; this.calls = []; }
  setTargetAtTime(v, t, tau) { this.calls.push(["target", v, t, tau]); this.value = v; }
  cancelScheduledValues(t) { this.calls.push(["cancel", t]); }
  setValueAtTime(v, t) { this.calls.push(["at", v, t]); }
  setValueCurveAtTime(c, t, d) { this.calls.push(["curve", Array.from(c), t, d]); }
}
class Node {
  constructor(ctx, kind) { this.ctx = ctx; this.kind = kind; this.outs = new Set(); ctx.nodes.push(this); }
  connect(n) { this.outs.add(n); return n; }
  disconnect(n) { if (n) this.outs.delete(n); else this.outs.clear(); }
}
class FakeCtx {
  constructor() { this.nodes = []; this.currentTime = 0; this.sampleRate = 48000; this.state = "running"; this.destination = new Node(this, "destination"); this.started = []; }
  createGain() { const n = new Node(this, "gain"); n.gain = new Param(1); return n; }
  createStereoPanner() { const n = new Node(this, "pan"); n.pan = new Param(0); return n; }
  createDynamicsCompressor() { const n = new Node(this, "limiter"); for (const k of ["threshold", "knee", "ratio", "attack", "release"]) n[k] = new Param(0); return n; }
  createBufferSource() {
    const n = new Node(this, "source"); n.playbackRate = new Param(1);
    n.start = (when, offset, dur) => { n.args = [when, offset, dur]; this.started.push(n); };
    n.stop = () => { n.stopped = true; };
    return n;
  }
  async decodeAudioData() { return { duration: 10 }; }
}
// a node reaches `to` through connections
const reaches = (from, to, seen = new Set()) => { if (from === to) return true; if (seen.has(from)) return false; seen.add(from); for (const n of from.outs) if (reaches(n, to, seen)) return true; return false; };

const project = () => {
  let p = S.emptyProject({ id: "p" });
  p = S.addTrack(p, { id: "a", kind: "audio", volume: 0.5, pan: -0.5 });
  p = S.addTrack(p, { id: "b", kind: "audio" });
  p = S.addTrack(p, { id: "t", kind: "text" });
  p = { ...p, buses: [{ id: "rev", volume: 1 }] };
  return p;
};

test("graph: strips with fader, pan, gate into the master; text tracks have none; no Web Audio: no crash", () => {
  const ctx = new FakeCtx(), s = S.studio(project());
  const e = A.audioEngine(s, { ctx });
  assert.equal(e.supported, true);
  const a = e.meter("a"), master = e.meter("master");
  assert.ok(a && master);
  assert.ok(reaches(e.input("a"), ctx.destination), "track input reaches the speakers");
  assert.equal(e.meter("t"), null, "a text track has no strip");
  const fader = ctx.nodes.find((n) => n.kind === "gain" && n.gain.value === 0.5);
  assert.ok(fader, "fader at the track volume");
  assert.ok(ctx.nodes.some((n) => n.kind === "pan" && n.pan.value === -0.5));
  // a change glides (setTargetAtTime), it does not jump
  s.do("updateTrack", "a", { volume: 0.25 });
  assert.deepEqual(fader.gain.calls.find((c) => c[0] === "target").slice(0, 2), ["target", 0.25]);
  e.dispose();
  const none = A.audioEngine(s, { ctx: null });
  assert.equal(none.supported, false);
  assert.equal(none.meter("a"), null);
  none.stop();
});

test("solo gates the other tracks, mute gates its own; buses stay; sends pre / post; limiter", () => {
  const ctx = new FakeCtx(), s = S.studio(project());
  const e = A.audioEngine(s, { ctx });
  const gate = (id) => e.meter(id).gain.value;
  s.do("updateTrack", "b", { solo: true });
  assert.equal(gate("a"), 0);
  assert.equal(gate("b"), 1);
  assert.equal(gate("rev"), 1, "buses are not gated by solo");
  s.do("updateTrack", "b", { solo: false });
  s.do("updateTrack", "a", { muted: true });
  assert.equal(gate("a"), 0);
  assert.equal(gate("b"), 1);
  s.do("updateTrack", "b", { sends: [{ bus: "rev", level: 0.3, pre: true }] });
  const send = ctx.nodes.find((n) => n.kind === "gain" && n.gain.value === 0.3);
  assert.ok(send && reaches(send, e.meter("rev")), "the send feeds the bus");
  assert.ok(!reaches(e.meter("b"), send), "pre-fader: not fed from after the gate");
  s.do("updateTrack", "b", { sends: [{ bus: "rev", level: 0.3, pre: false }] });
  assert.ok(e.meter("b").outs.has(send), "post-fader: fed from the gate");
  s.do("updateTrack", "b", { sends: [] });
  assert.ok(!e.meter("b").outs.has(send));
  s.do("patch", { master: { limiter: true } });
  assert.ok(ctx.nodes.some((n) => n.kind === "limiter" && n.outs.has(e.meter("master"))));
  e.preview("a", { volume: 0.9 });
  assert.ok(ctx.nodes.some((n) => n.kind === "gain" && n.gain.value === 0.9), "preview sets the live value");
  e.dispose();
});

test("inserts come only from the injected factory; params update in place; bypass drops one", () => {
  const ctx = new FakeCtx(), made = [], sets = [];
  const effects = (ref, c) => { const fx = { input: c.createGain(), output: c.createGain(), set: (p) => sets.push([ref.id, p]), dispose: () => made.push(`-${ref.id}`) }; made.push(ref.id); return fx; };
  let p = project();
  p = S.updateTrack(p, "a", { effects: [{ id: "eq", params: { g: 1 } }, { id: "comp" }] });
  const s = S.studio(p), e = A.audioEngine(s, { ctx, effects });
  assert.deepEqual(made, ["eq", "comp"]);
  s.do("updateTrack", "a", { effects: [{ id: "eq", params: { g: 2 } }, { id: "comp" }] });
  assert.deepEqual(made, ["eq", "comp"], "not rebuilt");
  assert.deepEqual(sets.at(-1), ["eq", { g: 2 }]);
  s.do("updateTrack", "a", { effects: [{ id: "eq", params: { g: 2 }, bypass: true }, { id: "comp" }] });
  assert.ok(made.includes("-eq") && made.at(-1) === "comp", "rebuilt without the bypassed one");
  e.dispose();
  // no factory: inserts skipped, the strip still sounds
  const ctx2 = new FakeCtx(), e2 = A.audioEngine(S.studio(p), { ctx: ctx2 });
  assert.ok(reaches(e2.input("a"), ctx2.destination));
  e2.dispose();
});

test("play schedules clips: offset, speed, gain, fades, crossfades, media bin; stop; reschedule on change", async () => {
  const ctx = new FakeCtx();
  let p = project();
  p = { ...p, media: [{ id: "m1", src: "bin.wav", kind: "audio" }] };
  p = S.addClip(p, { id: "c1", track: "a", start: 0, in: 1, out: 5, src: "x.wav", gain: 0.5, fadeIn: { length: 1, curve: "linear" } }, "free");
  p = S.addClip(p, { id: "c2", track: "a", start: 3, in: 0, out: 4, src: "y.wav", speed: 2 }, "free");
  p = S.addClip(p, { id: "c3", track: "b", start: 0, in: 0, out: 2, source: { media: "m1" } }, "free");
  p = S.addClip(p, { id: "c4", track: "t", start: 0, in: 0, out: 2, src: "no.wav" }, "free");
  const loaded = [];
  const s = S.studio(p), e = A.audioEngine(s, { ctx, latency: 0, load: async (src) => { loaded.push(src); return { src }; } });
  await e.play(0.5);
  assert.equal(e.playing(), true);
  assert.deepEqual(loaded.sort(), ["bin.wav", "x.wav", "y.wav"], "text tracks do not play; the bin's src is used");
  const byBuf = (src) => ctx.started.find((n) => n.buffer.src === src);
  const c1 = byBuf("x.wav"), c2 = byBuf("y.wav");
  assert.deepEqual(c1.args, [0, 1.5, 3.5], "offset = in + (from - start) × speed");
  assert.equal(c2.args[0], 2.5, "starts at its start");
  assert.equal(c2.args[1], 0);
  assert.equal(c2.playbackRate.value, 2);
  const g1 = [...c1.outs][0];
  const curves = g1.gain.calls.filter((c) => c[0] === "curve");
  assert.ok(curves.length >= 2, "the fade-in rest and the crossfade out");
  assert.ok(Math.abs(curves[0][1][0] - 0.25) < 0.02, "the fade-in continues from halfway, scaled by gain");
  const g2 = [...c2.outs][0];
  assert.ok(g2.gain.calls.some((c) => c[0] === "curve"), "the overlapping clip fades in (crossfade)");
  // a project change while playing schedules again
  s.do("updateClip", "c3", { gain: 0.1 });
  await new Promise((r) => setTimeout(r, 0));
  assert.ok(c1.stopped, "old sources stopped");
  assert.ok(ctx.started.length > 3);
  e.stop();
  assert.equal(e.playing(), false);
  e.dispose();
});

test("transport: play / pause follow it; clock is the context time", async () => {
  const ctx = new FakeCtx(), s = S.studio(project());
  const e = A.audioEngine(s, { ctx, latency: 0, load: async () => ({}) });
  ctx.currentTime = 4;
  assert.equal(e.clock(), 4);
  const tp = S.transport({ duration: 10, clock: e.clock });
  await e.play(0, tp);
  tp.play();
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(e.playing(), true);
  tp.pause();
  assert.equal(e.playing(), false);
  tp.dispose(); e.dispose();
});

test("fadeCurve shapes, clipFades crossfades", () => {
  for (const k of ["linear", "equal-power", "log", "exp", "s-curve"]) {
    const c = A.fadeCurve(k, 11);
    assert.equal(c.length, 11);
    assert.ok(Math.abs(c[0]) < 1e-6 && Math.abs(c[10] - 1) < 1e-6, k);
    const o = A.fadeCurve(k, 11, true);
    assert.ok(Math.abs(o[0] - 1) < 1e-6 && Math.abs(o[10]) < 1e-6, `${k} out`);
  }
  const ep = A.fadeCurve("equal-power", 3), epo = A.fadeCurve("equal-power", 3, true);
  assert.ok(Math.abs(ep[1] ** 2 + epo[1] ** 2 - 1) < 1e-6, "equal power keeps the sum of powers");
  let p = project();
  p = S.addClip(p, { id: "x", track: "a", start: 0, in: 0, out: 4 }, "free");
  p = S.addClip(p, { id: "y", track: "a", start: 3, in: 0, out: 4 }, "free");
  const f = A.clipFades(p);
  assert.deepEqual(f.get("x").fadeOut, { length: 1, curve: "equal-power" });
  assert.deepEqual(f.get("y").fadeIn, { length: 1, curve: "equal-power" });
});

test("renderOffline: a buffer for march/media-out's encodeWav", async () => {
  let p = project();
  p = S.addClip(p, { id: "c", track: "a", start: 0, in: 0, out: 1, src: "x.wav" }, "free");
  let made;
  const buf = await A.renderOffline(p, {
    sampleRate: 8000, channels: 1, load: async () => ({}),
    context: (ch, len, rate) => { const c = new FakeCtx(); c.sampleRate = rate; made = { c, ch, len, rate }; c.startRendering = async () => ({ numberOfChannels: ch, sampleRate: rate, length: len, getChannelData: () => new Float32Array(len).fill(0.5) }); return c; },
  });
  assert.equal(made.len, 8000);
  assert.equal(made.c.started.length, 1);
  assert.equal(made.c.started[0].args[0], 0);
  const wav = new DataView(encodeWav(buf));   // the file: march/media-out/wav
  assert.equal(wav.byteLength, 44 + 8000 * 2);
  assert.equal(wav.getInt16(44, true), Math.round(0.5 * 0x7fff));
});

test("analysis: zeroCrossing", () => {
  const sr = 8000;
  const sine = new Float32Array(sr).map((_, i) => Math.sin((2 * Math.PI * 100 * i) / sr)); // crossings every 5 ms
  const z = A.zeroCrossing(sine, sr, 0.0123);
  assert.ok(Math.abs(z - 0.01) < 0.0005 || Math.abs(z - 0.015) < 0.0005, `near a crossing: ${z}`);
  assert.equal(A.zeroCrossing(new Float32Array(100).fill(1), sr, 0.005), 0.005, "none: t");
});


test("afxEffects: an EffectRef runs a march/afx effect between the insert's ends; unknown types are skipped", async () => {
  const { defineAudioEffect } = await import("../afx/effect.ts");
  const made = [];
  defineAudioEffect({
    type: "studio-test-gain", label: "Gain", group: "utility", defaults: { gain: 1, other: 2 },
    create(ctx, p) { const g = ctx.createGain(); const n = { input: g, output: g, params: p, set(q) { n.params = q; }, dispose() { n.gone = true; } }; made.push(n); return n; },
  });
  const ctx = new FakeCtx(), out = new Node(ctx, "out");
  assert.equal(A.afxEffects({ id: "nope" }, ctx), null);
  const fx = A.afxEffects({ id: "studio-test-gain", params: { gain: 0.5 } }, ctx);
  fx.output.connect(out);
  assert.ok(reaches(fx.input, out), "passes through while it builds");
  await Promise.resolve(); await Promise.resolve();
  assert.equal(made.length, 1);
  assert.deepEqual(made[0].params, { gain: 0.5, other: 2 }, "defaults + the ref's params");
  assert.ok(fx.input.outs.has(made[0].input) && reaches(fx.input, out));
  fx.set({ gain: 0.25 });
  assert.equal(made[0].params.gain, 0.25);
  fx.dispose();
  assert.ok(made[0].gone);
});
