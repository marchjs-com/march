import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { manualClock, step } = await import("../../../motion/engine/clock.ts");
locale.set("en");
manualClock(true);
const { StepSequencer, euclid, parseSteps, emptySequence, SEQUENCER_PRESETS } = await import("./index.ts");

const byLabel = (root, label) => [...root.querySelectorAll("[aria-label]")].find((x) => x.getAttribute("aria-label") === label) ?? null;
const mount = (view) => { const el = document.createElement("div"); document.body.appendChild(el); return [el, render(view, el)]; };
const key = (el, k, more = {}) => el.dispatchEvent(Object.assign(new Event("keydown", { bubbles: true, cancelable: true }), { key: k, ...more }));
const ptr = (el, type, more = {}) => el.dispatchEvent(Object.assign(new Event(type, { bubbles: true, cancelable: true }), { button: 0, pointerId: 1, clientX: 0, clientY: 0, pointerType: "mouse", ...more }));
const cell = (root, row, col) => root.querySelector(`.m-seq-step[data-row="${row}"][data-col="${col}"]`);

test("euclid / parseSteps / presets: even spreads, text patterns, Turkish rhythms", () => {
  assert.deepEqual(euclid(3, 8).map(Number).join(""), "10010010");
  assert.deepEqual(euclid(4, 16).filter(Boolean).length, 4);
  assert.deepEqual(euclid(1, 4, 1).map(Number), [0, 1, 0, 0]);
  assert.deepEqual(parseSteps("Xxo."), [1, 0.75, 0.4, 0]);
  const names = SEQUENCER_PRESETS.map((p) => p.name);
  for (const n of ["Four on the Floor", "Breakbeat", "Halay 2/4", "Çiftetelli 8/8", "Aksak 9/8"]) assert.ok(names.includes(n), n);
  const aksak = SEQUENCER_PRESETS.find((p) => p.name === "Aksak 9/8").make();
  assert.equal(aksak.patterns.A.length, 9);
  assert.equal(aksak.division, 2);
  assert.equal(aksak.tracks.find((t) => t.id === "kick").name, "Düm");
});

test("StepSequencer: a grid of rows and steps; keys move, toggle, accent and bind the pattern", () => {
  const pat = signal(emptySequence(undefined, 8));
  const seen = [];
  const [el, dispose] = mount(() => h(StepSequencer, { get pattern() { return pat(); }, setPattern: (v) => pat.set(v), onChange: (v) => seen.push(v) }));
  const grid = el.querySelector('[role="grid"]');
  assert.ok(grid);
  assert.equal(grid.querySelectorAll('[role="row"]').length, 7);
  assert.equal(grid.querySelectorAll('[role="rowheader"]').length, 7);
  assert.equal(grid.querySelectorAll(".m-seq-step").length, 7 * 8);
  const first = cell(el, "kick", 0);
  assert.equal(first.getAttribute("tabindex"), "0", "one tab stop");
  assert.equal(cell(el, "kick", 1).getAttribute("tabindex"), "-1");
  first.focus();
  key(first, " ");
  assert.equal(pat().patterns.A.steps.kick[0], 0.75);
  assert.equal(first.getAttribute("aria-pressed"), "true");
  assert.match(first.getAttribute("aria-label"), /Kick, Step 1, 75%/);
  assert.equal(seen.length, 1, "onChange with the new pattern");
  key(first, "Enter", { shiftKey: true });
  assert.equal(pat().patterns.A.steps.kick[0], 1, "Shift+Enter: accent");
  assert.ok(first.classList.contains("is-accent"));
  key(first, "ArrowUp", { shiftKey: true });
  assert.equal(pat().patterns.A.steps.kick[0], 1, "velocity stays within 0–1");
  key(first, "ArrowDown", { shiftKey: true });
  assert.ok(Math.abs(pat().patterns.A.steps.kick[0] - 0.9) < 1e-9, "Shift+ArrowDown lowers the velocity");
  key(first, "ArrowRight");
  assert.equal(document.activeElement, cell(el, "kick", 1));
  key(cell(el, "kick", 1), "ArrowDown");
  assert.equal(document.activeElement, cell(el, "snare", 1));
  key(cell(el, "snare", 1), "End");
  assert.equal(document.activeElement, cell(el, "snare", 7));
  key(cell(el, "snare", 7), "Enter");
  key(cell(el, "snare", 7), "Delete");
  assert.equal(pat().patterns.A.steps.snare[7], 0);
  dispose();
});

test("StepSequencer: press-and-drag paints; length, clear, random, copy / paste; mute and solo", () => {
  const pat = signal(emptySequence(undefined, 16));
  const [el, dispose] = mount(() => h(StepSequencer, { get pattern() { return pat(); }, setPattern: (v) => pat.set(v), random: () => 0.5 }));
  const c = cell(el, "hat", 2);
  ptr(c, "pointerdown");
  ptr(document, "pointerup");
  assert.equal(pat().patterns.A.steps.hat[2], 0.75, "a press toggles the step on");
  ptr(cell(el, "hat", 2), "pointerdown");
  ptr(document, "pointerup");
  assert.equal(pat().patterns.A.steps.hat[2], 0, "and off again");
  const len8 = [...el.querySelectorAll(".m-seq-length [role=radio]")].find((b) => b.textContent === "8");
  len8.click();
  assert.equal(pat().patterns.A.length, 8);
  assert.equal(el.querySelector(".m-seq-row").querySelectorAll(".m-seq-step").length, 8);
  byLabel(el, "Random fill").click();
  assert.ok(Object.values(pat().patterns.A.steps).some((s) => s.some((v) => v > 0)), "euclidean fill");
  byLabel(el, "Copy pattern").click();
  const slotB = [...el.querySelectorAll(".m-seq-slots [role=radio]")].find((b) => b.textContent === "B");
  slotB.click();
  assert.equal(pat().current, "B");
  el.querySelector(".m-seq-paste").click();
  assert.deepEqual(pat().patterns.B.steps, pat().patterns.A.steps, "pasted into B");
  byLabel(el, "Clear pattern").click();
  assert.deepEqual(pat().patterns.B.steps, {});
  byLabel(el, "Mute Kick").click();
  assert.equal(pat().tracks[0].mute, true);
  assert.ok(el.querySelector(".m-seq-row").classList.contains("is-muted"));
  byLabel(el, "Solo Snare").click();
  assert.ok(el.querySelectorAll(".m-seq-row")[2].classList.contains("is-dimmed"));
  dispose();
});

test("StepSequencer: plays through the voice at audio times; mute / solo / chance / ratchets; onStep; chain", () => {
  const ctx = { currentTime: 0 };
  const d = emptySequence(undefined, 4);
  d.bpm = 120;
  d.patterns.A.steps = { kick: [1, 0, 0, 0], snare: [0, 0.5, 0, 0], hat: [0, 0, 1, 0], clap: [0, 0, 0, 1] };
  d.patterns.A.ratchet = { hat: [1, 1, 2, 1] };
  d.patterns.A.prob = { clap: [1, 1, 1, 0.2] };
  d.patterns.B = { length: 4, steps: { rim: [1, 0, 0, 0] } };
  d.tracks[1].volume = 0.5;
  d.chain = true;
  const calls = [], steps = [], plays = [];
  const [el, dispose] = mount(() => h(StepSequencer, { pattern: d, context: ctx, voice: (row, time, v) => calls.push([row.id, time, v]), onStep: (s, time, hits) => steps.push([s, hits.map((x) => x.row)]), onPlay: (p) => plays.push(p), random: () => 0.5 }));
  el.querySelector(".m-seq-play").click();
  assert.deepEqual(plays, [true]);
  for (let t = 0.05; t < 1.2; t += 0.05) { ctx.currentTime = t; step(16); }
  const at = (id) => calls.filter((c) => c[0] === id);
  const start = at("kick")[0][1];
  assert.ok(Math.abs(at("snare")[0][1] - (start + 0.125)) < 1e-9, "a sixteenth later, on the audio clock");
  assert.equal(at("snare")[0][2], 0.25, "velocity × volume");
  assert.equal(at("hat").length, 2, "a ratchet of 2 plays twice in its step");
  assert.ok(Math.abs(at("hat")[1][1] - at("hat")[0][1] - 0.0625) < 1e-9);
  assert.equal(at("clap").length, 0, "chance 0.2 with random 0.5: skipped");
  assert.equal(at("rim").length, 1, "chained into pattern B");
  assert.deepEqual(steps.slice(0, 4).map((s) => s[0]), [0, 1, 2, 3]);
  assert.ok(el.querySelector(".m-seq-step.is-now"), "the audible step glows");
  el.querySelector(".m-seq-play").click();
  assert.deepEqual(plays, [true, false]);
  dispose();
});

test("StepSequencer: parts off, own labels, own hit effect, motion off", () => {
  const ctx = { currentTime: 0 };
  const d = emptySequence([{ id: "a", name: "Perc", color: "cat-1" }], 4);
  d.patterns.A.steps = { a: [1, 1, 1, 1] };
  const hits = [];
  const [el, dispose] = mount(() => [
    h(StepSequencer, { class: "one", pattern: d, context: ctx, parts: { tempo: false, swing: false, presets: false, lane: false, volume: false, playhead: false }, labels: { play: "Go", mute: "Silence", step: (n) => `Beat ${n}` }, hit: (node, v) => hits.push(v) }),
    h(StepSequencer, { class: "two", pattern: d, context: ctx, motion: false, hit: () => hits.push("never") }),
  ]);
  const one = el.querySelector(".one");
  assert.equal(one.querySelector(".m-seq-bpm"), null);
  assert.equal(one.querySelector(".m-seq-swing"), null);
  assert.equal(one.querySelector(".m-seq-lane"), null);
  assert.equal(one.querySelector(".m-seq-vol"), null);
  assert.equal(one.querySelector(".m-seq-playhead"), null);
  assert.ok(byLabel(one, "Go"));
  assert.ok(byLabel(one, "Silence Perc"));
  assert.match(cell(one, "a", 2).getAttribute("aria-label"), /Perc, Beat 3/);
  assert.equal(one.querySelector(".m-seq-row").getAttribute("data-m-color"), "cat-1");
  one.querySelector(".m-seq-play").click();
  el.querySelector(".two .m-seq-play").click();
  for (let t = 0.05; t < 0.6; t += 0.05) { ctx.currentTime = t; step(16); }
  assert.ok(hits.length >= 3 && hits.every((v) => v === 1), `own hit effect: ${hits}`);
  dispose();
});
