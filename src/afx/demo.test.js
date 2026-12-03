// Demo sounds on the fake AudioContext: every kind builds a graph that reaches its output from real sources and
// schedules events; the music grid is exactly 100 BPM (A minor), the drums exactly 120 BPM; seeds are deterministic.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fakeAudioContext } from "./test-context.js";
import { demoSound, demoSounds, musicScore, drumScore, voiceScore, beatSeconds, MUSIC_BPM, DRUMS_BPM, renderDemo } from "./demo.ts";

const SOURCES = new Set(["Oscillator", "BufferSource", "ConstantSource"]);
/** Sources from which `target` can be reached along recorded connections. */
function sourcesReaching(ctx, target) {
  const into = new Map();
  for (const n of ctx._nodes) for (const e of n.out) { if (!into.has(e.to)) into.set(e.to, []); into.get(e.to).push(n); }
  const seen = new Set([target]), stack = [target], found = [];
  while (stack.length) {
    const n = stack.pop();
    for (const p of into.get(n) ?? []) if (!seen.has(p)) { seen.add(p); stack.push(p); if (SOURCES.has(p.kind)) found.push(p); }
  }
  return found;
}

test("demoSounds lists every kind once", () => {
  assert.deepEqual(demoSounds.map((s) => s.id), ["music", "voice", "noisy-voice", "drums", "tone", "sweep", "pink"]);
  for (const s of demoSounds) assert.ok(s.label.length > 2);
});

for (const { id } of demoSounds) {
  test(`"${id}" builds a connected graph and schedules events`, () => {
    const ctx = fakeAudioContext();
    const s = demoSound(ctx, id, { seed: 4 });
    assert.ok(s.duration > 0 && Number.isFinite(s.duration));
    s.start();
    const src = sourcesReaching(ctx, s.output);
    assert.ok(src.length > 0, "sources reach the output");
    assert.ok(src.every((n) => n.started), "every connected source is started");
    const events = ctx._nodes.flatMap((n) => Object.values(n).filter((v) => v && Array.isArray(v.events)).flatMap((p) => p.events));
    assert.ok(events.length > 0 || id === "tone" || id === "pink", "params are scheduled");
    for (const e of events) for (const x of e.slice(1)) if (typeof x === "number") assert.ok(Number.isFinite(x), `finite event ${e}`);
    s.stop();
    assert.ok(src.every((n) => n.stopped), "stop() stops the sources");
  });
}

test("music: A minor at exactly 100 BPM, 4 bars", () => {
  const ctx = fakeAudioContext();
  const s = demoSound(ctx, "music");
  assert.equal(s.bpm, 100); assert.equal(MUSIC_BPM, 100); assert.equal(s.key, "A minor");
  assert.equal(beatSeconds(100), 0.6);
  assert.ok(Math.abs(s.duration - 9.6) < 1e-9);
  const sc = musicScore(1), beat = 0.6;
  for (const n of sc.filter((n) => n.voice === "kick" || n.voice === "snare" || n.voice === "hat" || n.voice === "bass")) {
    const pos = n.t / (beat / 2);
    assert.ok(Math.abs(pos - Math.round(pos)) < 1e-9, `${n.voice} at ${n.t} on the eighth grid`);
  }
  // kicks on beats 1 and 3 of every bar, snares on 2 and 4
  const kicks = sc.filter((n) => n.voice === "kick").map((n) => n.t);
  for (let b = 0; b < 4; b++) for (const k of [0, 2]) assert.ok(kicks.some((t) => Math.abs(t - (b * 4 + k) * beat) < 1e-9));
  const snares = sc.filter((n) => n.voice === "snare").map((n) => Math.round(n.t / beat) % 4);
  assert.ok(snares.every((x) => x === 1 || x === 3));
  // every pitched note is in A natural minor (A B C D E F G)
  const AMIN = new Set([9, 11, 0, 2, 4, 5, 7]);
  for (const n of sc) if (n.midi !== undefined) assert.ok(AMIN.has(n.midi % 12), `midi ${n.midi} in A minor`);
  assert.equal(sc.find((n) => n.voice === "bass")?.midi % 12, 9, "starts on A");
});

test("drums: 120 BPM on the sixteenth grid; voice: syllables at about 4–5 per second", () => {
  assert.equal(DRUMS_BPM, 120);
  const s = demoSound(fakeAudioContext(), "drums");
  assert.ok(Math.abs(s.duration - 8) < 1e-9);
  for (const n of drumScore(2)) { const pos = n.t / 0.125; assert.ok(Math.abs(pos - Math.round(pos)) < 1e-9); }
  const v = voiceScore(1), syl = v.length, voiced = v[v.length - 1].t + v[v.length - 1].dur;
  const rate = syl / voiced;
  assert.ok(rate > 3.5 && rate < 5.5, `syllable rate ${rate}`);
  assert.ok(v.some((n) => n.cons === "s"), "sibilants for the de-esser");
  assert.deepEqual(voiceScore(7), voiceScore(7), "seeded");
  assert.notDeepEqual(voiceScore(7), voiceScore(8));
});

test("noisy voice carries hum at 50 Hz harmonics, a generated room and clicks", () => {
  const ctx = fakeAudioContext();
  const s = demoSound(ctx, "noisy-voice", { seed: 2 });
  s.start();
  const freqs = ctx.nodes("Oscillator").map((o) => o.frequency.value);
  for (const f of [50, 100, 150]) assert.ok(freqs.includes(f), `hum ${f} Hz`);
  const conv = ctx.nodes("Convolver")[0];
  assert.ok(conv?.buffer && conv.buffer.length > 1000, "room impulse response");
  assert.ok(s.score.some((n) => n.voice === "click"));
  s.stop();
});

test("tone is −18 dBFS at 1 kHz; a one-shot sound plays one cycle", () => {
  const ctx = fakeAudioContext();
  const s = demoSound(ctx, "tone", { loop: false });
  s.start(0);
  assert.ok(Math.abs(20 * Math.log10(s.output.gain.value) + 18) < 1e-9);
  assert.equal(ctx.nodes("Oscillator")[0].frequency.value, 1000);
  s.stop();
  const ctx2 = fakeAudioContext();
  const d = demoSound(ctx2, "drums", { loop: false });
  d.start(0);
  const kicks = ctx2.nodes("Oscillator").filter((o) => o.frequency.events.some((e) => e[1] === 150));
  assert.equal(kicks.length, drumScore(1).filter((n) => n.voice === "kick").length);
  d.stop();
});

test("renderDemo needs OfflineAudioContext", async () => {
  if (typeof globalThis.OfflineAudioContext === "function") return;
  await assert.rejects(renderDemo("tone", 1), /OfflineAudioContext/);
});
