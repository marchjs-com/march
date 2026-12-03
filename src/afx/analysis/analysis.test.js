// Audio analysis: tempo, key, phase, spectrogram and sound events on synthetic reference sounds.
import { test } from "node:test";
import assert from "node:assert/strict";
import { detectBpm } from "./bpm.ts";
import { detectKey, chroma } from "./key.ts";
import { correlation, goniometer, correlationMeter } from "./phase.ts";
import { spectrogram, spectrogramStream, fftInPlace } from "./spectrogram.ts";
import { soundEvents, classifySounds } from "./onsets.ts";
import { biquadCoefs } from "../effects/eq.ts";

const SR = 44100;
const rng = (seed = 1) => { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32 * 2 - 1; }; };

/** Drum pattern: kick on every beat, a noise snare on beats 2 and 4, a soft hat on the off-beats (optional). */
function drums(bpm, secs, { hats = false, sr = SR, start = 0.05 } = {}) {
  const x = new Float32Array(Math.round(secs * sr)), r = rng(7), beat = 60 / bpm, clicks = [];
  const add = (t, f) => { const s0 = Math.round(t * sr); for (let i = 0; i < sr * 0.25 && s0 + i < x.length; i++) x[s0 + i] += f(i / sr); };
  for (let k = 0; start + k * beat < secs; k++) {
    const t = start + k * beat;
    clicks.push(t);
    add(t, (u) => 0.8 * Math.sin(2 * Math.PI * (55 + 90 * Math.exp(-u / 0.02)) * u) * Math.exp(-u / 0.12));
    if (k % 2 === 1) add(t, (u) => 0.4 * r() * Math.exp(-u / 0.05));
    if (hats) add(t + beat / 2, (u) => 0.12 * r() * Math.exp(-u / 0.01));
  }
  return { x, clicks };
}

/** Chords as summed partials (a decaying 1/n spectrum), each `dur` seconds. */
function chords(list, dur = 1, sr = SR) {
  const x = new Float32Array(Math.round(list.length * dur * sr));
  list.forEach((notes, c) => {
    for (const m of notes) {
      const f = 440 * 2 ** ((m - 69) / 12);
      for (let h = 1; h <= 4; h++) {
        if (f * h > sr / 2) break;
        for (let i = 0; i < dur * sr; i++) { const t = i / sr; x[Math.round(c * dur * sr) + i] += (0.1 / h) * Math.sin(2 * Math.PI * f * h * t) * Math.min(1, t / 0.01) * Math.exp(-t / 1.5); }
      }
    }
  });
  return x;
}

test("detectBpm: 120 BPM drum pattern within 1 BPM, beats on the kicks", () => {
  const { x, clicks } = drums(120, 16, { hats: true });
  const r = detectBpm(x, SR);
  assert.ok(Math.abs(r.bpm - 120) <= 1, `bpm ${r.bpm}`);
  assert.ok(r.confidence > 0.3, `confidence ${r.confidence}`);
  assert.ok(r.beats.length >= 28, `beats ${r.beats.length}`);
  // every detected beat within 30 ms of a kick
  for (const b of r.beats) assert.ok(clicks.some((c) => Math.abs(c - b) < 0.03), `beat ${b}`);
});

test("detectBpm: 90 BPM (no double-tempo error) and plain clicks at 75 / 160", () => {
  const r = detectBpm(drums(90, 16).x, SR);
  assert.ok(Math.abs(r.bpm - 90) <= 1, `bpm ${r.bpm}`);
  for (const bpm of [75, 160]) {
    const x = new Float32Array(SR * 16);
    for (let t = 0.1; t < 16; t += 60 / bpm) { const s = Math.round(t * SR); for (let i = 0; i < 200; i++) x[s + i] = (i % 2 ? -1 : 1) * 0.8 * Math.exp(-i / 40); }
    const q = detectBpm(x, SR);
    assert.ok(Math.abs(q.bpm - bpm) <= 1, `${bpm}: ${q.bpm}`);
  }
  assert.deepEqual(detectBpm(new Float32Array(100), SR), { bpm: 0, confidence: 0, beats: [] });
});

test("detectKey: A minor and C major progressions", () => {
  // Am – Dm – E – Am (harmonic minor: G#), bass an octave below
  const am = chords([[45, 57, 60, 64], [50, 62, 65, 69], [52, 64, 68, 71], [45, 57, 60, 64]]);
  const k1 = detectKey(am, SR);
  assert.equal(`${k1.key} ${k1.mode}`, "A minor");
  assert.ok(k1.confidence > 0);
  // C – F – G – C
  const c = chords([[48, 60, 64, 67], [53, 65, 69, 72], [55, 67, 71, 74], [48, 60, 64, 67]]);
  const k2 = detectKey(c, SR);
  assert.equal(`${k2.key} ${k2.mode}`, "C major");
  // a lone A: chroma peaks at A
  const ch = chroma(chords([[69]]), SR);
  assert.equal(ch.indexOf(1), 9);
});

test("phase: correlation and goniometer", () => {
  const l = new Float32Array(4800), r = rng(3);
  for (let i = 0; i < l.length; i++) l[i] = Math.sin(i / 7) * 0.5 + r() * 0.1;
  const inv = l.map((v) => -v), other = l.map(() => r());
  assert.ok(Math.abs(correlation(l, l) - 1) < 1e-9);
  assert.ok(Math.abs(correlation(l, inv) + 1) < 1e-9);
  assert.ok(Math.abs(correlation(l, other)) < 0.1);
  assert.equal(correlation(l, new Float32Array(4800)), 0);
  const pts = new Float32Array(200), n = goniometer(l, l, pts);
  assert.equal(n, 100);
  for (let i = 0; i < n; i++) assert.ok(Math.abs(pts[2 * i]) < 1e-7); // mono: a vertical line
  goniometer(l, inv, pts);
  for (let i = 0; i < n; i++) assert.ok(Math.abs(pts[2 * i + 1]) < 1e-7); // out of phase: horizontal
  const m = correlationMeter(SR);
  assert.ok(m.push(l, l) > 0.99);
});

test("spectrogram: peak bin at the tone, full-scale sine ≈ 0 dB, stream = batch", () => {
  const re = new Float64Array([1, 2, 3, 4, 0, 0, 0, 0]), im = new Float64Array(8);
  fftInPlace(re, im);
  assert.ok(Math.abs(re[0] - 10) < 1e-9 && Math.abs(re[2] - -2) < 1e-9 && Math.abs(im[2] - 2) < 1e-9);
  const f = 1000, x = new Float32Array(SR);
  for (let i = 0; i < x.length; i++) x[i] = Math.sin(2 * Math.PI * f * i / SR);
  for (const window of ["hann", "hamming", "blackman", "rect"]) {
    const s = spectrogram(x, SR, { fft: 4096, hop: 1024, window });
    assert.equal(s.frames[0].length, 2049);
    const fr = s.frames[5];
    let k = 0;
    for (let i = 1; i < fr.length; i++) if (fr[i] > fr[k]) k = i;
    assert.ok(Math.abs(s.freqs[k] - f) <= SR / 4096, `${window}: ${s.freqs[k]}`);
    if (window !== "rect") assert.ok(Math.abs(fr[k]) < 1.6, `${window}: ${fr[k]} dB`);
  }
  const batch = spectrogram(x, SR, { fft: 1024, hop: 256 }), st = spectrogramStream(SR, { fft: 1024, hop: 256 });
  const got = [];
  for (let i = 0; i < x.length; i += 300) got.push(...st.push(x.subarray(i, i + 300)));
  assert.equal(got.length, batch.frames.length);
  assert.deepEqual(got[40], batch.frames[40]);
  assert.equal(spectrogram(new Float32Array(10), SR, { fft: 64 }).frames.length, 1);
});

/** Band-pass noise 300–3400 Hz, modulated like syllables (~4.2 per second, 26 dB deep). */
function speechLike(secs, sr = SR) {
  const r = rng(11), x = new Float32Array(Math.round(secs * sr)), hp = biquadCoefs("highpass", 300, 0, 0.707, sr, new Float64Array(5)), lp = biquadCoefs("lowpass", 3400, 0, 0.707, sr, new Float64Array(5));
  const z = [0, 0, 0, 0];
  let ph = 0;
  for (let i = 0; i < x.length; i++) {
    const v = r();
    let y = hp[0] * v + z[0]; z[0] = hp[1] * v - hp[3] * y + z[1]; z[1] = hp[2] * v - hp[4] * y;
    const u = y; y = lp[0] * u + z[2]; z[2] = lp[1] * u - lp[3] * y + z[3]; z[3] = lp[2] * u - lp[4] * y;
    ph += (4.2 + 1.2 * Math.sin(i / sr * 1.3)) / sr;
    x[i] = 0.5 * y * (0.05 + 0.95 * Math.sin(Math.PI * ph) ** 2);
  }
  return x;
}

test("soundEvents: bang, alarm beeps, speech-like, music, silence", () => {
  const kinds = (ev) => ev.map((e) => e.kind);
  // a bang after a second of quiet room noise
  const r = rng(5), bang = new Float32Array(SR * 2.5);
  for (let i = 0; i < bang.length; i++) bang[i] = 0.0003 * r();
  for (let i = 0; i < SR * 0.4; i++) bang[SR + i] += 0.9 * r() * Math.exp(-i / SR / 0.04);
  const eb = classifySounds(bang, SR), b = eb.find((e) => e.kind === "bang");
  assert.ok(b, JSON.stringify(eb));
  assert.ok(Math.abs(b.at - 1) < 0.03, `bang at ${b.at}`);
  assert.ok(b.level > -20);
  assert.equal(eb.filter((e) => e.kind === "bang").length, 1);
  // 1 kHz beeps, 0.2 s on / 0.2 s off
  const beeps = new Float32Array(SR * 3);
  for (let i = 0; i < beeps.length; i++) { const t = i / SR, ph = t % 0.4; beeps[i] = ph < 0.2 ? 0.25 * Math.sin(2 * Math.PI * 1000 * t) * Math.min(1, ph / 0.005, (0.2 - ph) / 0.005) : 0; }
  const ea = classifySounds(beeps, SR);
  assert.ok(kinds(ea).includes("alarm"), JSON.stringify(ea));
  assert.ok(!kinds(ea).includes("bang"), "beeps are not bangs");
  assert.equal(ea.at(-1).kind, "alarm");
  // speech-like
  const es = classifySounds(speechLike(4), SR);
  assert.ok(kinds(es).includes("speech"), JSON.stringify(es));
  assert.ok(!kinds(es).includes("bang") && !kinds(es).includes("alarm"), JSON.stringify(es));
  assert.equal(es.at(-1).kind, "speech");
  // a sustained chord: music
  const em = classifySounds(chords([[57, 60, 64, 69]], 3).map((v) => v * 2), SR);
  assert.equal(em.at(-1).kind, "music", JSON.stringify(em));
  // silence, streamed in blocks
  const s = soundEvents(SR), got = [];
  const zero = new Float32Array(128);
  for (let i = 0; i < SR * 2 / 128; i++) got.push(...s.push(zero));
  assert.deepEqual(kinds(got), ["silence"]);
  assert.equal(s.current(), "silence");
  assert.ok(Math.abs(s.time() - 2) < 0.01);
});
