import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { manualClock } = await import("../../../motion/engine/clock.ts");
locale.set("en");
manualClock(true);
const { Tuner, nearestString, TUNER_INSTRUMENTS } = await import("./index.ts");

const mount = (view) => { const el = document.createElement("div"); document.body.appendChild(el); return [el, render(view, el)]; };
const byLabel = (root, label) => [...root.querySelectorAll("[aria-label]")].find((x) => x.getAttribute("aria-label") === label) ?? null;
const SR = 48000;
// a fake march/audio source: a sine of `freq` (0 = silence), readings pushed by `tick()`
function fakeSource() {
  const subs = new Set(), active = signal(false), error = signal(null);
  let freq = 0;
  const src = {
    level: () => 0, bands: () => ({}), channels: () => [0, 0], peak: () => 0, active, error, bins: 2048,
    sampleRate: () => SR,
    waveform(out = new Float32Array(4096)) { for (let i = 0; i < out.length; i++) out[i] = freq ? 0.5 * Math.sin((2 * Math.PI * freq * i) / SR) : 0; return out; },
    spectrum: (out) => out,
    async start() { active.set(true); }, stop() { active.set(false); },
    use: () => () => {}, onUpdate(fn) { subs.add(fn); return () => subs.delete(fn); },
    set: (f) => { freq = f; }, tick(n = 2) { for (let i = 0; i < n; i++) for (const fn of subs) fn(src); },
  };
  src[Symbol.for("march.audioSource")] = true;
  return src;
}

test("nearestString / presets: the closest open string; bağlama La–Re–Sol", () => {
  assert.equal(nearestString(110, TUNER_INSTRUMENTS.guitar.strings), 45);
  assert.equal(nearestString(180,TUNER_INSTRUMENTS.guitar.strings), 55);
  assert.equal(nearestString(100, []), null);
  assert.deepEqual(TUNER_INSTRUMENTS.baglama.strings, [57, 62, 67]);
});

test("Tuner: start, listening, a note with cents on the gauge, in tune, the live region; stop", async () => {
  const src = fakeSource();
  const notes = [], ok = [];
  const [el, dispose] = mount(() => h(Tuner, { source: src, onNote: (n) => notes.push(n?.name ?? null), onInTune: (n) => ok.push(n.name) }));
  const root = el.querySelector(".m-tuner");
  assert.equal(root.getAttribute("aria-label"), "Tuner");
  assert.equal(root.querySelector(".m-tuner-status").textContent, "Press Start to tune");
  root.querySelector(".m-tuner-start").click();
  await Promise.resolve();
  assert.ok(root.classList.contains("is-listening"));
  src.tick();
  assert.equal(root.querySelector(".m-tuner-status").textContent, "Listening…");
  // A4 a little sharp: +20 cents
  src.set(440 * 2 ** (20 / 1200));
  src.tick(4);
  assert.equal(root.querySelector(".m-tuner-name").textContent, "A");
  assert.equal(root.querySelector(".m-tuner-octave").textContent, "4");
  assert.match(root.querySelector(".m-tuner-cents").textContent, /^\+(19|20|21)¢$/);
  assert.match(root.querySelector(".m-tuner-status").textContent, /cents sharp/);
  const gauge = root.querySelector('[role="meter"]');
  assert.equal(gauge.getAttribute("aria-label"), "Cents off");
  assert.match(root.querySelector('[role="status"]').textContent, /^A4, 2\d cents sharp$/);
  assert.deepEqual(notes, ["A"]);
  // now in tune: steady for a few readings
  src.set(440);
  src.tick(40);
  assert.ok(root.classList.contains("is-in-tune"));
  assert.deepEqual(ok, ["A"]);
  assert.equal(root.querySelector(".m-tuner-status").textContent, "In tune");
  // silence: the note goes
  src.set(0); src.tick(40);
  assert.equal(root.querySelector(".m-tuner-name").textContent, "–");
  assert.equal(notes.at(-1), null);
  root.querySelector(".m-tuner-start").click();
  assert.ok(!root.classList.contains("is-listening"));
  dispose();
});

test("Tuner: guitar strings, solfège names, own reference A4", () => {
  const src = fakeSource();
  const [el, dispose] = mount(() => h(Tuner, { source: src, instrument: "guitar", names: "solfege", a4: 432 }));
  void src.start();
  assert.deepEqual([...el.querySelectorAll(".m-tuner-string")].map((s) => s.textContent), ["Mi2", "La2", "Re3", "Sol3", "Si3", "Mi4"]);
  src.set(110 * (432 / 440)); src.tick(4);
  assert.equal(el.querySelector(".m-tuner-name").textContent, "La");
  assert.ok(el.querySelector(".m-tuner-string.is-target").textContent === "La2");
  assert.match(el.querySelector(".m-tuner-cents").textContent, /^[+-]?0¢$/, "432 Hz reference");
  assert.equal(el.querySelector(".m-tuner-ref input")?.getAttribute("aria-label") ?? byLabel(el, "Reference A4")?.getAttribute("aria-label"), "Reference A4");
  const bass = [...el.querySelectorAll(".m-tuner-inst [role=radio]")].find((b) => b.textContent === "Bass");
  bass.click();
  assert.equal(el.querySelectorAll(".m-tuner-string").length, 4);
  dispose();
});

test("Tuner: a denied microphone says so; parts off; own labels; motion off: no celebration", async () => {
  const src = fakeSource();
  src.start = async () => { src.error.set("denied"); };
  const src2 = fakeSource();
  const cheers = [];
  const [el, dispose] = mount(() => [
    h(Tuner, { class: "one", source: src, labels: { denied: "No mic", start: "Tune" }, parts: { gauge: false, strings: false, instruments: false, reference: false } }),
    h(Tuner, { class: "two", source: src2, motion: false, celebrate: (node) => cheers.push(node), display: "needle" }),
  ]);
  const one = el.querySelector(".one"), two = el.querySelector(".two");
  assert.equal(one.querySelector('[role="meter"]'), null);
  assert.equal(one.querySelector(".m-tuner-inst"), null);
  assert.equal(one.querySelector(".m-tuner-ref"), null);
  assert.equal(one.querySelector(".m-tuner-start").textContent.trim(), "Tune");
  one.querySelector(".m-tuner-start").click();
  await Promise.resolve();
  assert.equal(one.querySelector(".m-tuner-status").textContent, "No mic");
  assert.equal(one.querySelector('[role="status"]').textContent, "No mic", "errors are announced");
  assert.ok(one.classList.contains("is-error"));
  assert.equal(two.querySelector(".m-tuner-strobe"), null, "display needle: no strobe");
  await src2.start(); src2.set(440); src2.tick(40);
  assert.ok(two.classList.contains("is-in-tune"));
  assert.equal(cheers.length, 0, "motion off: no celebration");
  dispose();
});
