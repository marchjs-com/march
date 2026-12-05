import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { Cascader } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
const tick = () => new Promise((r) => setTimeout(r, 0));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const key = (k, o = {}) => new globalThis.KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true, ...o });
const over = (el) => el.dispatchEvent(new globalThis.Event("pointerover", { bubbles: true }));
const PLACES = [
  { value: "tr", label: "Türkiye", children: [
    { value: "ist", label: "İstanbul", children: [{ value: "kdk", label: "Kadıköy" }, { value: "bsk", label: "Beşiktaş" }] },
    { value: "ank", label: "Ankara", children: [{ value: "cnk", label: "Çankaya" }] },
  ] },
  { value: "de", label: "Almanya", children: [{ value: "ber", label: "Berlin", isLeaf: true }] },
  { value: "xx", label: "Kapalı", disabled: true, isLeaf: true },
];
const panel = () => document.querySelector(".m-casc-panel");
const cols = () => [...document.querySelectorAll(".m-casc-col")];
const rowsIn = (col) => [...col.querySelectorAll(".m-option-list-row")];
const titles = (col) => rowsIn(col).map((r) => r.querySelector(".m-listrow-title").textContent);

test("Cascader: the field shows the path; the panel opens with columns along the value; hover opens the next column; a leaf picks and closes", async () => {
  setReducedMotion(true);
  const value = signal(["tr", "ist", "kdk"]);
  const m = mount(() => h(Cascader, { options: PLACES, value, search: false, "aria-label": "Place" }));
  const trigger = m.el.querySelector(".m-casc-trigger");
  assert.equal(trigger.textContent, "Türkiye / İstanbul / Kadıköy");
  assert.equal(trigger.getAttribute("aria-haspopup"), "dialog");
  assert.equal(trigger.getAttribute("aria-label"), "Place");
  assert.equal(trigger.getAttribute("aria-expanded"), "false");
  trigger.click();
  await tick();
  assert.equal(trigger.getAttribute("aria-expanded"), "true");
  assert.equal(panel().getAttribute("aria-label"), "Choose");
  assert.equal(cols().length, 3, "roots, the cities of Türkiye, the districts of İstanbul");
  assert.deepEqual(titles(cols()[1]), ["İstanbul", "Ankara"]);
  assert.equal(cols()[2].querySelector("[role=listbox]").getAttribute("aria-label"), "Level 3");
  assert.equal(rowsIn(cols()[2])[0].getAttribute("aria-selected"), "true", "the value is selected");
  assert.ok(document.activeElement === rowsIn(cols()[2])[0], "focus on the picked row");
  // hover Ankara: its districts replace İstanbul's
  over(rowsIn(cols()[1])[1]);
  await tick();
  assert.deepEqual(titles(cols()[2]), ["Çankaya"]);
  rowsIn(cols()[2])[0].click();
  await tick();
  assert.deepEqual(value(), ["tr", "ank", "cnk"]);
  assert.equal(panel(), null, "a leaf closes the panel");
  assert.ok(document.activeElement === trigger);
  assert.equal(trigger.textContent, "Türkiye / Ankara / Çankaya");
  m.dispose();
  setReducedMotion(null);
});

test("Cascader: keys — → opens and enters the next column, ← goes back, Enter picks; a disabled node is skipped", async () => {
  setReducedMotion(true);
  const value = signal([]);
  const m = mount(() => h(Cascader, { options: PLACES, value, search: false }));
  m.el.querySelector(".m-casc-trigger").click();
  await tick();
  const first = rowsIn(cols()[0])[0];
  assert.ok(document.activeElement === first);
  first.dispatchEvent(key("ArrowRight"));
  await tick();
  assert.equal(cols().length, 3, "the focused row in the next column opens its own column too");
  assert.ok(document.activeElement === rowsIn(cols()[1])[0], "focus in the next column");
  document.activeElement.dispatchEvent(key("ArrowLeft"));
  assert.ok(document.activeElement === rowsIn(cols()[0])[0], "back to the parent");
  assert.equal(rowsIn(cols()[0])[2].disabled, true);
  rowsIn(cols()[0])[2].click();
  assert.deepEqual(value(), [], "disabled: nothing picked");
  rowsIn(cols()[0])[1].click(); // Almanya: a branch opens
  await tick();
  rowsIn(cols()[1])[0].click(); // Berlin
  await tick();
  assert.deepEqual(value(), ["de", "ber"]);
  m.dispose();
  setReducedMotion(null);
});

test("Cascader: search finds every path with the match marked; Enter in the search picks; clear empties", async () => {
  setReducedMotion(true);
  const value = signal([]);
  const m = mount(() => h(Cascader, { options: PLACES, value }));
  m.el.querySelector(".m-casc-trigger").click();
  await tick();
  const input = panel().querySelector(".m-search-input");
  assert.ok(document.activeElement === input, "the search takes the focus");
  input.value = "kadı";
  input.dispatchEvent(new globalThis.Event("input", { bubbles: true }));
  await tick();
  const res = panel().querySelectorAll(".m-casc-results .m-option-list-row");
  assert.equal(res.length, 1);
  assert.equal(res[0].textContent, "Türkiye / İstanbul / Kadıköy");
  assert.equal(res[0].querySelector("mark").textContent, "Kadı");
  assert.equal(input.getAttribute("aria-activedescendant"), res[0].id);
  input.dispatchEvent(key("Enter"));
  await tick();
  assert.deepEqual(value(), ["tr", "ist", "kdk"]);
  assert.equal(panel(), null);
  const clear = m.el.querySelector(".m-casc-clear");
  assert.equal(clear.getAttribute("aria-label"), "Clear");
  clear.click();
  await tick();
  assert.deepEqual(value(), []);
  assert.equal(m.el.querySelector(".m-casc-clear"), null);
  assert.equal(m.el.querySelector(".m-casc-trigger").textContent, "Choose…");
  m.dispose();
  setReducedMotion(null);
});

test("Cascader: lazy children load with a spinner (load gets the node and path); a failure offers retry", async () => {
  setReducedMotion(true);
  const calls = [], pending = [];
  const load = (node, path) => { calls.push(`${node.value}:${path.map((n) => n.value).join(">")}`); return new Promise((ok, no) => pending.push({ ok, no })); };
  const value = signal([]);
  const m = mount(() => h(Cascader, { options: [{ value: "lazy", label: "Uzak" }], load, value, search: false }));
  m.el.querySelector(".m-casc-trigger").click();
  await tick();
  over(rowsIn(cols()[0])[0]);
  await tick();
  assert.ok(cols()[1].querySelector(".m-casc-wait"), "the next column waits");
  assert.equal(rowsIn(cols()[0])[0].querySelector(".m-listrow-trail [role=status], .m-listrow-trail [aria-label]").getAttribute("aria-label"), "Loading Uzak");
  pending[0].no(new Error("offline"));
  await tick();
  assert.match(cols()[1].querySelector(".m-casc-error").textContent, /Could not load/);
  cols()[1].querySelector(".m-casc-error button").click();
  await tick();
  pending[1].ok([{ value: "a", label: "A", isLeaf: true }]);
  await tick();
  assert.deepEqual(titles(cols()[1]), ["A"]);
  assert.deepEqual(calls, ["lazy:lazy", "lazy:lazy"]);
  rowsIn(cols()[1])[0].click();
  assert.deepEqual(value(), ["lazy", "a"]);
  m.dispose();
  setReducedMotion(null);
});

test("Cascader: changeOnSelect picks a branch and stays open; own labels, display, row drawing; motion off and own motion", async () => {
  const value = signal([]), played = [];
  const m = mount(() => h(Cascader, {
    options: PLACES, value, changeOnSelect: true, search: false, separator: " › ",
    labels: { placeholder: "Nereye?", clear: "Sil", column: (d) => `Sütun ${d}` },
    displayRender: (labels) => h("b", { class: "own-display" }, labels.join(" › ")),
    renderOption: (n, st) => h("i", { class: "own-row" }, `${n.label}${st.branch ? "+" : ""}`),
    motion: (el, depth) => { played.push(depth); },
  }));
  assert.equal(m.el.querySelector(".m-casc-trigger").textContent, "Nereye?");
  m.el.querySelector(".m-casc-trigger").click();
  await tick();
  await tick();
  assert.equal(cols()[0].querySelector(".own-row").textContent, "Türkiye+");
  assert.equal(cols()[0].querySelector("[role=listbox]").getAttribute("aria-label"), "Sütun 1");
  rowsIn(cols()[0])[1].click(); // Almanya (Türkiye is already open: the focus opened it)
  await tick();
  assert.deepEqual(value(), ["de"], "a branch is a value with changeOnSelect");
  assert.ok(panel(), "and the panel stays open");
  assert.deepEqual(played, [1], "own motion for the new column");
  assert.equal(m.el.querySelector(".own-display").textContent, "Almanya");
  assert.equal(m.el.querySelector(".m-casc-clear").getAttribute("aria-label"), "Sil");
  m.dispose();
  const off = mount(() => h(Cascader, { options: PLACES, value: [], disabled: true }));
  assert.equal(off.el.querySelector(".m-casc-trigger").disabled, true);
  assert.ok(off.el.querySelector(".m-casc").classList.contains("is-disabled"));
  off.dispose();
});
