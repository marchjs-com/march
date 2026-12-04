import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { manualClock, step } = await import("../../../motion/engine/clock.ts");
locale.set("en");
manualClock(true);
const { Metronome, beatAccents, parseSignature, tempoMarking, countIn, clickVoice } = await import("./index.ts");

const mount = (view) => { const el = document.createElement("div"); document.body.appendChild(el); return [el, render(view, el)]; };
const byLabel = (root, label) => [...root.querySelectorAll("[aria-label]")].find((x) => x.getAttribute("aria-label") === label) ?? null;
const run = (ctx, until, from = ctx.currentTime) => { for (let t = from; t <= until + 1e-9; t += 0.05) { ctx.currentTime = t; step(16); } };
// a fake audio context that records the clicks the built-in voice makes
const peak = (b) => b.getChannelData(0).reduce((m, x) => Math.max(m, Math.abs(x)), 0);
const fakeAudio = () => {
  const clicks = [];
  const param = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} });
  const ctx = {
    currentTime: 0, sampleRate: 8000, destination: {},
    createGain: () => { const g = { gain: param(), connect: (n) => { g.to = n; return n; }, disconnect() {} }; return g; },
    createBuffer: (ch, n) => { const data = new Float32Array(n); return { getChannelData: () => data, copyToChannel: (x) => data.set(x) }; },
    // a click: [accented buffer?, gain, time] (the accented click is the louder one)
    createBufferSource: () => { const s = { buffer: null, connect: (g) => { s.g = g; return g; }, disconnect() {}, start: (t) => clicks.push([peak(s.buffer) > 0.8, s.g.gain.value, t]) }; return s; },
  };
  return { ctx, clicks };
};

test("beatAccents / parseSignature / tempoMarking: groupings make the accents (aksak 9/8)", () => {
  assert.deepEqual(beatAccents(9, [2, 2, 2, 3]), [2, 0, 1, 0, 1, 0, 1, 0, 0]);
  assert.deepEqual(beatAccents(7, [3, 2, 2]), [2, 0, 0, 1, 0, 1, 0]);
  assert.deepEqual(beatAccents(4), [2, 0, 0, 0]);
  assert.deepEqual(parseSignature("7/8"), [7, 8]);
  assert.deepEqual(parseSignature("x"), [4, 4]);
  assert.equal(tempoMarking(50), "Largo");
  assert.equal(tempoMarking(130), "Allegro");
});

test("Metronome: clicks on the audio clock with accents, subdivisions; dots follow the audible beat", () => {
  const { ctx, clicks } = fakeAudio();
  const beats = [];
  const [el, dispose] = mount(() => h(Metronome, { context: ctx, bpm: 120, signature: "3/4", subdivision: 2, onBeat: (b, bar, time) => beats.push([b, bar, time]) }));
  const root = el.querySelector(".m-metro");
  assert.equal(root.getAttribute("role"), "group");
  assert.equal(root.querySelectorAll(".m-metro-dot").length, 3);
  assert.ok(root.querySelector(".m-metro-dot").classList.contains("is-down"));
  assert.equal(root.querySelector(".m-metro-bpm").textContent, "120");
  root.querySelector(".m-metro-play").click();
  run(ctx, 1.6, 0.05);
  // 120 bpm: a beat every 0.5 s; eighth subdivisions in between
  const t0 = beats[0][2];
  assert.deepEqual(beats.slice(0, 4).map((b) => b[0]), [0, 1, 2, 0]);
  assert.ok(beats.slice(0, 4).every((b, i) => Math.abs(b[2] - (t0 + i * 0.5)) < 1e-9));
  const at = (time) => clicks.find((c) => Math.abs(c[2] - time) < 1e-9)?.slice(0, 2);
  assert.deepEqual(at(t0), [true, 0.6], "downbeat: the accented click");
  assert.deepEqual(at(t0 + 0.5), [false, 0.6], "a beat");
  assert.deepEqual(at(t0 + 0.25), [false, 0.27], "a subdivision: quieter");
  assert.ok(root.querySelector(".m-metro-dot.is-on"), "the audible beat is lit");
  assert.ok(root.classList.contains("is-playing"));
  root.querySelector(".m-metro-play").click();
  assert.ok(!root.classList.contains("is-playing"));
  dispose();
});

test("Metronome: tempo by knob keys, nudge, tap; signature and grouping pickers; bind:bpm", () => {
  const bpm = signal(100);
  const [el, dispose] = mount(() => h(Metronome, { context: null, get bpm() { return bpm(); }, setBpm: (v) => bpm.set(v) }));
  const knob = el.querySelector('[role="slider"]');
  assert.equal(knob.getAttribute("aria-valuenow"), "100");
  knob.dispatchEvent(Object.assign(new Event("keydown", { bubbles: true, cancelable: true }), { key: "ArrowUp" }));
  assert.equal(bpm(), 101);
  byLabel(el, "Faster").click();
  assert.equal(bpm(), 102);
  byLabel(el, "Slower").dispatchEvent(Object.assign(new Event("click", { bubbles: true }), { shiftKey: true }));
  assert.equal(bpm(), 97, "Shift: five at a time");
  const nine = [...el.querySelectorAll(".m-metro-sig [role=radio]")].find((b) => b.textContent === "9/8");
  nine.click();
  assert.equal(el.querySelectorAll(".m-metro-dot").length, 9);
  assert.deepEqual([...el.querySelectorAll(".m-metro-dot")].map((d) => (d.classList.contains("is-down") ? 2 : d.classList.contains("is-group") ? 1 : 0)), [2, 0, 1, 0, 1, 0, 1, 0, 0]);
  const g333 = [...el.querySelectorAll(".m-metro-group [role=radio]")].find((b) => b.textContent === "3+3+3");
  g333.click();
  assert.deepEqual([...el.querySelectorAll(".m-metro-dot")].map((d) => d.classList.contains("is-group")), [false, false, false, true, false, false, true, false, false]);
  dispose();
});

test("Metronome: sound off is silent; trainer speeds up; count-in beats come first", () => {
  const { ctx, clicks } = fakeAudio();
  const bpm = signal(120), beats = [];
  const [el, dispose] = mount(() => h(Metronome, { context: ctx, get bpm() { return bpm(); }, setBpm: (v) => bpm.set(v), signature: "2/4", countIn: 1, trainer: { every: 1, step: 10, max: 140 }, onBeat: (b, bar) => beats.push(`${bar}:${b}`) }));
  byLabel(el, "Sound").click();
  assert.equal(byLabel(el, "Sound").getAttribute("aria-pressed"), "false");
  el.querySelector(".m-metro-play").click();
  run(ctx, 3, 0.05);
  assert.equal(clicks.length, 0, "silent: a visual metronome");
  assert.deepEqual(beats.slice(0, 3), ["-1:0", "-1:1", "0:0"]);
  assert.ok(bpm() > 120 && bpm() <= 140, `trainer raised the tempo: ${bpm()}`);
  dispose();
});

test("Metronome: parts off, own labels, own pop, motion off shows dots only", () => {
  const { ctx } = fakeAudio();
  const pops = [];
  const [el, dispose] = mount(() => [
    h(Metronome, { class: "one", context: ctx, parts: { knob: false, tap: false, subdivision: false, marking: false }, labels: { play: "Go", metronome: "Click track" }, pop: (node, level) => pops.push(level) }),
    h(Metronome, { class: "two", context: ctx, motion: false, visual: "pendulum" }),
  ]);
  const one = el.querySelector(".one"), two = el.querySelector(".two");
  assert.equal(one.querySelector(".m-knob"), null);
  assert.equal(one.querySelector(".m-metro-tap"), null);
  assert.equal(one.querySelector(".m-metro-sub"), null);
  assert.equal(one.querySelector(".m-metro-marking"), null);
  assert.equal(one.getAttribute("aria-label"), "Click track");
  assert.ok(byLabel(one, "Go"));
  assert.ok(one.querySelector(".m-metro-pendulum"));
  assert.equal(two.querySelector(".m-metro-pendulum"), null, "motion off: no pendulum");
  assert.ok(two.querySelector(".m-metro-dots"), "…dots instead");
  one.querySelector(".m-metro-play").click();
  run(ctx, 1.2, 0.05);
  assert.ok(pops.length >= 2 && pops[0] === 2, `own pop with the accent: ${pops}`);
  assert.match(one.querySelector(".m-metro-live").textContent, /Beat \d of 4/);
  dispose();
});

test("countIn: clicks a bar, resolves with the downbeat time", async () => {
  const { ctx, clicks } = fakeAudio();
  const c = countIn(ctx, { bars: 1, bpm: 120, signature: [4, 4], at: 0 });
  assert.equal(c.downbeat, 2);
  run(ctx, 2.1, 0.05);
  assert.equal(await c.done, 2);
  assert.equal(clicks.length, 4);
  assert.equal(clickVoice(null), null, "no Web Audio: no built-in click");
});
