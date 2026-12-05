import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { PeriodicTable, elements, placeOf } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
setReducedMotion(true);
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };

test("elements: 118, places from the atomic number", () => {
  const all = elements();
  assert.equal(all.length, 118);
  assert.deepEqual(placeOf(1), { group: 1, period: 1, block: "s", row: 1, col: 1 });
  assert.deepEqual(placeOf(2), { group: 18, period: 1, block: "s", row: 1, col: 18 });
  assert.equal(placeOf(26).group, 8);
  assert.deepEqual(placeOf(58), { group: null, period: 6, block: "f", row: 9, col: 4 });
  assert.equal(placeOf(72).group, 4);
  assert.equal(placeOf(118).group, 18);
  assert.equal(all[79].symbol, "Hg");
  assert.equal(all[79].state, "liquid");
});

test("PeriodicTable: a cell per element; choosing one opens its card through bind:selected", async () => {
  const sel = signal(null);
  const picked = [];
  const m = mount(() => h(PeriodicTable, { get selected() { return sel(); }, setSelected: (v) => sel.set(v), onSelect: (e) => picked.push(e.symbol) }));
  await tick();
  const cells = m.el.querySelectorAll(".m-ptable-cell");
  assert.equal(cells.length, 118);
  const fe = [...cells].find((c) => c.getAttribute("aria-label") === "26 Iron (Fe)");
  assert.ok(fe.classList.contains("is-transition"));
  fe.click();
  await tick();
  assert.equal(sel(), 26);
  assert.deepEqual(picked, ["Fe"]);
  assert.equal(fe.getAttribute("aria-pressed"), "true");
  assert.equal(m.el.querySelector(".m-ptable-title").textContent, "Iron");
  [...m.el.querySelectorAll("button")].find((b) => b.getAttribute("aria-label") === "Close").click();
  await tick();
  assert.equal(sel(), null);
  assert.equal(m.el.querySelector(".m-ptable-card"), null);
  m.dispose();
});

test("PeriodicTable: highlight dims the rest; arrow keys move by grid position; Turkish names", async () => {
  locale.set("tr");
  const m = mount(() => h(PeriodicTable, { highlight: [1, 8] }));
  await tick();
  const by = (z) => [...m.el.querySelectorAll(".m-ptable-cell")].find((c) => c.getAttribute("aria-label").startsWith(`${z} `));
  assert.ok(!by(8).classList.contains("is-dim"));
  assert.ok(by(6).classList.contains("is-dim"));
  assert.equal(by(26).getAttribute("aria-label"), "26 Demir (Fe)");
  by(1).focus();
  by(1).dispatchEvent(new globalThis.KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
  assert.equal(document.activeElement, by(3), "H → Li below it");
  by(3).dispatchEvent(new globalThis.KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
  assert.equal(document.activeElement, by(4), "Li → Be");
  m.dispose();
  locale.set("en");
});
