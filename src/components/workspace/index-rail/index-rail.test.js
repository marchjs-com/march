import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom, Event } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { IndexRail, alphabetOf, indexLetter } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setHapticDriver } = await import("../../../behaviors/haptic/index.ts");
locale.set("en");
const tick = () => new Promise((r) => setTimeout(r, 0));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const key = (k) => new globalThis.KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true });
const ptr = (type, y) => { const e = new Event(type, { bubbles: true, cancelable: true }); Object.assign(e, { clientX: 5, clientY: y, pointerId: 1, pointerType: "touch", button: 0 }); return e; };

test("IndexRail: alphabets and index letters follow the locale", () => {
  assert.equal(alphabetOf("en").length, 26);
  assert.deepEqual(alphabetOf("tr").slice(0, 4), ["A", "B", "C", "Ç"]);
  assert.ok(alphabetOf("tr").includes("İ") && alphabetOf("tr").includes("Ş"));
  assert.equal(indexLetter("çiçek", alphabetOf("tr"), "tr"), "Ç");
  assert.equal(indexLetter("istanbul", alphabetOf("tr"), "tr"), "İ");
  assert.equal(indexLetter("Élodie", alphabetOf("en"), "en"), "E");
  assert.equal(indexLetter("42 ways", alphabetOf("en"), "en"), "#");
});

test("IndexRail: a slider; the keyboard moves through available letters; typing jumps", () => {
  const picks = [];
  const m = mount(() => h(IndexRail, { available: ["A", "C", "M", "Z"], onPick: (l) => picks.push(l), compact: false }));
  const rail = m.el.querySelector(".m-index-rail");
  assert.equal(rail.getAttribute("role"), "slider");
  assert.equal(rail.getAttribute("aria-label"), "Index");
  assert.equal(rail.getAttribute("aria-valuemax"), "25");
  assert.equal(m.el.querySelectorAll(".m-index-rail-letter").length, 26);
  assert.ok(m.el.querySelectorAll(".m-index-rail-letter")[1].classList.contains("is-empty"));
  rail.dispatchEvent(key("ArrowDown"));
  rail.dispatchEvent(key("ArrowDown"));
  rail.dispatchEvent(key("m"));
  rail.dispatchEvent(key("End"));
  rail.dispatchEvent(key("k"));
  assert.deepEqual(picks, ["A", "C", "M", "Z", "M"], "K has no entries: the nearest one");
  assert.equal(rail.getAttribute("aria-valuetext"), "M");
  assert.ok(m.el.querySelectorAll(".m-index-rail-letter")[12].classList.contains("is-current"));
  m.dispose();
});

test("IndexRail: a finger slides across letters with a bubble and a haptic tick per new letter; own letters and hash", async () => {
  const picks = [], ticks = [];
  setHapticDriver((kind) => ticks.push(kind));
  const v = signal(null);
  const m = mount(() => h(IndexRail, { letters: ["A", "B", "C", "D"], hash: true, value: v, setValue: (l) => v.set(l), onPick: (l) => picks.push(l), compact: false, labels: { letter: (l) => `Harf ${l}` } }));
  const rail = m.el.querySelector(".m-index-rail");
  rail.getBoundingClientRect = () => ({ left: 0, top: 0, right: 20, bottom: 100, width: 20, height: 100, x: 0, y: 0 });
  rail.dispatchEvent(ptr("pointerdown", 50));
  assert.equal(v(), "B", "5 letters (# A B C D): 50% is B");
  assert.ok(rail.classList.contains("is-scrubbing"));
  assert.equal(m.el.querySelector(".m-index-rail-bubble").textContent, "B");
  document.dispatchEvent(ptr("pointermove", 55));
  document.dispatchEvent(ptr("pointermove", 90));
  document.dispatchEvent(ptr("pointerup", 90));
  await tick();
  assert.deepEqual(picks, ["B", "D"], "same letter twice is one pick");
  assert.equal(ticks.length, 2);
  assert.ok(!rail.classList.contains("is-scrubbing"));
  assert.equal(rail.getAttribute("aria-valuetext"), "Harf D");
  setHapticDriver(null);
  m.dispose();
});

test("IndexRail: compact folds letters into dots; Turkish alphabet under tr", () => {
  locale.set("tr");
  const m = mount(() => h(IndexRail, { compact: true, haptic: false, bubble: false }));
  assert.equal(m.el.querySelectorAll(".m-index-rail-letter").length, 29);
  assert.ok(m.el.querySelector(".m-index-rail").classList.contains("is-compact"));
  assert.ok(m.el.querySelectorAll(".m-index-rail-dot").length > 10);
  assert.equal(m.el.querySelector(".m-index-rail-bubble"), null);
  assert.equal(m.el.querySelector(".m-index-rail").getAttribute("aria-label"), "Dizin");
  m.dispose();
  locale.set("en");
});
