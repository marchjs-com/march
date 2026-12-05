import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { TreeSelect } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
const tick = () => new Promise((r) => setTimeout(r, 0));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const key = (k) => new globalThis.KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true });
// element comparisons go through assert.ok: a failing assert.equal would try to print a whole DOM node
const NODES = [
  { id: "mar", label: "Marmara", children: [{ id: "ist", label: "İstanbul" }, { id: "brs", label: "Bursa" }, { id: "edr", label: "Edirne", disabled: true }] },
  { id: "ege", label: "Ege", children: [{ id: "izm", label: "İzmir" }, { id: "mgl", label: "Muğla" }] },
  { id: "akd", label: "Akdeniz", children: [{ id: "ant", label: "Antalya" }] },
];
const panel = () => document.querySelector(".m-trs-panel");
const row = (label) => [...document.querySelectorAll(".m-trs-panel .m-tv-row")].find((r) => r.querySelector(".m-listrow-title")?.textContent === label);

test("TreeSelect: one choice — the field shows the label; the tree opens expanded to it; a click picks and closes", async () => {
  setReducedMotion(true);
  const value = signal("izm");
  const m = mount(() => h(TreeSelect, { nodes: NODES, value, "aria-label": "City" }));
  const trigger = m.el.querySelector(".m-trs-trigger");
  assert.equal(trigger.textContent, "İzmir");
  assert.equal(trigger.getAttribute("aria-haspopup"), "dialog");
  assert.equal(trigger.getAttribute("aria-label"), "City");
  trigger.click();
  await tick();
  assert.ok(panel(), "the panel opens");
  assert.equal(panel().querySelector("[role=tree]").getAttribute("aria-label"), "Options");
  assert.ok(row("İzmir"), "Ege is open: its city is visible");
  assert.equal(row("İzmir").getAttribute("aria-selected"), "true");
  assert.equal(row("İstanbul"), undefined, "Marmara stays closed");
  row("Muğla").click();
  await tick();
  assert.equal(value(), "mgl");
  assert.equal(panel(), null);
  assert.ok(document.activeElement === trigger, "focus back on the field");
  assert.equal(trigger.textContent, "Muğla");
  m.el.querySelector(".m-trs-clear").click();
  assert.equal(value(), null);
  m.dispose();
  setReducedMotion(null);
});

test("TreeSelect: multiple — a parent checks its enabled children, partial is mixed; chips show the topmost full nodes", async () => {
  setReducedMotion(true);
  const value = signal(["ist"]);
  const m = mount(() => h(TreeSelect, { nodes: NODES, value, multiple: true, search: false }));
  assert.deepEqual([...m.el.querySelectorAll(".m-trs-chip")].map((c) => c.textContent.trim()), ["İstanbul"]);
  m.el.querySelector(".m-trs-trigger").click();
  await tick();
  const box = (label) => row(label).querySelector(".m-trs-mark input");
  assert.equal(box("Marmara").indeterminate, true, "Marmara is partly checked");
  row("Marmara").click();
  await tick();
  assert.deepEqual(value(), ["ist", "brs"], "the disabled Edirne is not checked");
  assert.equal(box("Marmara").checked, true);
  assert.equal(row("Marmara").getAttribute("aria-selected"), "true");
  assert.ok(panel(), "the panel stays open while choosing several");
  assert.equal(panel().querySelector(".m-trs-count").textContent, "2 selected");
  row("Ege").click();
  await tick();
  assert.deepEqual(value(), ["ist", "brs", "izm", "mgl"]);
  assert.deepEqual([...m.el.querySelectorAll(".m-trs-chip")].map((c) => c.textContent.trim()), ["Marmara", "Ege"]);
  // Space on the tree's cursor row toggles it (the cursor is on the last clicked row: Ege)
  const tree = panel().querySelector("[role=tree]");
  tree.dispatchEvent(key(" "));
  await tick();
  assert.deepEqual(value(), ["ist", "brs"]);
  // a chip's remove button unchecks its whole branch
  [...panel().querySelectorAll(".m-trs-foot button")].find((b) => b.textContent === "Done").click();
  await tick();
  assert.equal(panel(), null);
  const chip = m.el.querySelector(".m-trs-chip");
  assert.equal(chip.querySelector("button").getAttribute("aria-label"), "Remove Marmara");
  chip.querySelector("button").click();
  assert.deepEqual(value(), []);
  m.dispose();
  setReducedMotion(null);
});

test("TreeSelect: +N after maxChips; cascade off checks one box; the filter keeps the path to hits", async () => {
  setReducedMotion(true);
  const value = signal(["ist", "brs", "izm", "ant"]);
  const m = mount(() => h(TreeSelect, { nodes: NODES, value, multiple: true, cascade: false, maxChips: 2 }));
  assert.equal(m.el.querySelectorAll(".m-trs-chip").length, 2);
  assert.equal(m.el.querySelector(".m-trs-more").textContent, "+2");
  m.el.querySelector(".m-trs-trigger").click();
  await tick();
  const input = panel().querySelector(".m-search-input");
  assert.ok(document.activeElement === input, "the filter takes the focus");
  row("Ege").click();
  await tick();
  assert.deepEqual(value(), ["ist", "brs", "ege", "izm", "ant"], "only Ege's own box (tree order)");
  input.value = "muğ";
  input.dispatchEvent(new globalThis.Event("input", { bubbles: true }));
  await tick();
  const shown = [...panel().querySelectorAll(".m-tv-row .m-listrow-title")].map((x) => x.textContent);
  assert.deepEqual(shown, ["Ege", "Muğla"]);
  assert.equal(panel().querySelector(".m-tv-row mark").textContent, "Muğ");
  m.dispose();
  setReducedMotion(null);
});

test("TreeSelect: leavesOnly; own labels and chips; own motion; disabled", async () => {
  const played = [];
  const value = signal(null);
  const m = mount(() => h(TreeSelect, { nodes: NODES, value, leavesOnly: true, labels: { placeholder: "Şehir seç", tree: "Bölgeler" } }));
  assert.equal(m.el.querySelector(".m-trs-trigger").textContent, "Şehir seç");
  m.el.querySelector(".m-trs-trigger").click();
  await tick();
  assert.equal(panel().getAttribute("aria-label"), "Bölgeler");
  row("Ege").click();
  await tick();
  assert.equal(value(), null, "a branch is not a value with leavesOnly");
  m.dispose();
  const many = signal([]);
  const m2 = mount(() => h(TreeSelect, { nodes: NODES, value: many, multiple: true, renderChip: (n) => `#${n.label}`, motion: (el) => { played.push(el.textContent.trim()); }, labels: { remove: (l) => `Çıkar ${l}` } }));
  await tick();
  many.set(["izm", "mgl"]);
  await tick();
  assert.equal(m2.el.querySelector(".m-trs-chip").textContent.trim(), "#Ege");
  assert.equal(m2.el.querySelector(".m-trs-chip button").getAttribute("aria-label"), "Çıkar Ege");
  assert.deepEqual(played, ["#Ege"], "own motion for the new chip");
  m2.dispose();
  const off = mount(() => h(TreeSelect, { nodes: NODES, value: ["ist"], multiple: true, disabled: true }));
  assert.equal(off.el.querySelector(".m-trs-trigger").disabled, true);
  assert.equal(off.el.querySelector(".m-trs-clear"), null);
  off.dispose();
});
