import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { FieldRepeater } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
setReducedMotion(true);
const tick = () => new Promise((r) => setTimeout(r, 0));
const mounted = [];
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); mounted.push(dispose); return { el, dispose }; };
test.afterEach(() => { for (const d of mounted.splice(0)) d(); });
const type = (input, v) => { input.value = v; input.dispatchEvent(new globalThis.Event("input", { bubbles: true })); };
const rows = (el) => [...el.querySelectorAll(".m-frep-row")];
const phone = (row, set) => h("input", { class: "num", value: () => row().number, onInput: (e) => set({ number: e.target.value }) });
const byLabel = (el, name) => [...el.querySelectorAll("button")].find((b) => b.getAttribute("aria-label") === name || b.textContent.trim() === name);

test("FieldRepeater: rows from the array, a group per row, the row setter merges; add from the template focuses the new row", async () => {
  const v = signal([{ label: "Home", number: "1" }]), added = [];
  const m = mount(() => h(FieldRepeater, { "bind:value": v, template: () => ({ label: "Mobile", number: "" }), onAdd: (r, i) => added.push([r.label, i]) }, phone));
  const root = m.el.querySelector(".m-frep");
  assert.equal(root.getAttribute("role"), "group");
  assert.equal(root.getAttribute("aria-label"), "Items");
  assert.equal(rows(m.el).length, 1);
  assert.equal(rows(m.el)[0].getAttribute("aria-label"), "Item 1");
  type(m.el.querySelector(".num"), "555");
  assert.deepEqual(v(), [{ label: "Home", number: "555" }]);
  m.el.querySelector(".m-frep-add").click();
  await tick();
  assert.deepEqual(v(), [{ label: "Home", number: "555" }, { label: "Mobile", number: "" }]);
  assert.equal(rows(m.el).length, 2);
  assert.equal(document.activeElement, rows(m.el)[1].querySelector(".num"), "focus goes to the new row");
  assert.equal(m.el.querySelector(".m-live-status").textContent, "Item 2 added");
  assert.deepEqual(added, [["Mobile", 1]]);
});

test("FieldRepeater: remove, duplicate and move up / down keep each row's fields; min and max switch buttons off with a hint", async () => {
  const v = signal([{ number: "a" }, { number: "b" }]), removed = [];
  const m = mount(() => h(FieldRepeater, { "bind:value": v, template: { number: "" }, min: 1, max: 3, onRemove: (r, i) => removed.push([r.number, i]) }, phone));
  const firstInput = rows(m.el)[0].querySelector(".num");
  byLabel(rows(m.el)[0], "Move down").click();
  await tick();
  assert.deepEqual(v().map((r) => r.number), ["b", "a"]);
  assert.equal(rows(m.el)[1].querySelector(".num"), firstInput, "the row's DOM moved with it");
  assert.equal(document.activeElement, byLabel(rows(m.el)[1], "Move up"), "at the end the focus goes to the other arrow");
  byLabel(rows(m.el)[0], "Duplicate").click();
  await tick();
  assert.deepEqual(v().map((r) => r.number), ["b", "b", "a"]);
  assert.ok(m.el.querySelector(".m-frep-add").disabled, "max reached");
  assert.equal(m.el.querySelector(".m-frep-hint").textContent, "You can add up to 3");
  assert.ok(byLabel(rows(m.el)[0], "Duplicate").disabled);
  byLabel(rows(m.el)[2], "Remove").click();
  await tick();
  byLabel(rows(m.el)[1], "Remove").click();
  await tick();
  assert.deepEqual(v().map((r) => r.number), ["b"]);
  assert.deepEqual(removed, [["a", 2], ["b", 1]]);
  assert.ok(byLabel(rows(m.el)[0], "Remove").disabled, "min reached");
  assert.equal(m.el.querySelector(".m-frep-hint").textContent, "At least 1 needed");
});

test("FieldRepeater: empty state with its own add; labels; the row tools from the render function; locked", async () => {
  const v = signal([]), w = signal([{ number: "x" }]);
  const m = mount(() => [
    h(FieldRepeater, { "bind:value": v, template: { number: "" }, labels: { add: "Telefon ekle", empty: "Telefon yok", row: (n) => `Telefon ${n}`, list: "Telefonlar" } }, (row, set, i, tools) =>
      h("span", { class: "own" }, () => `#${i() + 1} ${row().number}`, h("button", { class: "kill", onClick: () => tools.remove() }, "x"))),
    h(FieldRepeater, { "bind:value": w, template: { number: "" }, disabled: true }, phone),
  ]);
  const [a, b] = m.el.querySelectorAll(".m-frep");
  assert.equal(a.getAttribute("aria-label"), "Telefonlar");
  assert.equal(a.querySelector(".m-empty-title").textContent, "Telefon yok");
  byLabel(a, "Telefon ekle").click();
  await tick();
  assert.equal(a.querySelector(".own").textContent.startsWith("#1"), true);
  assert.equal(rows(a)[0].getAttribute("aria-label"), "Telefon 1");
  a.querySelector(".kill").click();
  await tick();
  assert.deepEqual(v(), []);
  assert.ok(a.querySelector(".m-empty"), "back to the empty state");
  assert.equal(b.querySelector(".m-frep-tools"), null, "locked: no row tools");
  assert.equal(b.querySelector(".m-frep-add"), null, "locked: no add");
});

test("FieldRepeater: own motion on enter and leave; motion off removes at once", async () => {
  const v = signal([{ number: "1" }]), phases = [];
  const m = mount(() => h(FieldRepeater, { "bind:value": v, template: { number: "" }, motion: (el, phase) => { phases.push(phase); } }, phone));
  setReducedMotion(false);
  m.el.querySelector(".m-frep-add").click();
  await tick();
  byLabel(rows(m.el)[1], "Remove").click();
  await tick(); await tick();
  setReducedMotion(true);
  assert.ok(phases.includes("enter"));
  assert.ok(phases.includes("leave"));
  assert.deepEqual(v(), [{ number: "1" }]);
});
