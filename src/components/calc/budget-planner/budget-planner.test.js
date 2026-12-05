import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { BudgetPlanner } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
setReducedMotion(true);
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };

test("BudgetPlanner: spent, left and the bar follow the rows; over budget turns to danger", async () => {
  const items = signal([{ id: "a", label: "Rent", amount: 600 }, { id: "b", label: "Food", amount: 300 }]);
  const seen = [];
  const m = mount(() => h(BudgetPlanner, { currency: "USD", income: 1000, get items() { return items(); }, setItems: (v) => items.set(v), onSummary: (s) => seen.push(s) }));
  await tick();
  assert.match(m.el.querySelector(".m-budget-spent").textContent, /\$900\.00/);
  assert.match(m.el.querySelector(".m-budget-left").textContent, /Left\$100\.00|\$100\.00/);
  assert.equal(seen.at(-1).share, 0.9);
  assert.equal(m.el.querySelectorAll(".m-budget-row").length, 2);
  items.set([...items(), { id: "c", label: "Trip", amount: 400 }]);
  await tick();
  assert.ok(m.el.querySelector(".m-budget").classList.contains("is-over"));
  assert.match(m.el.querySelector(".m-budget-left").textContent, /Over budget/);
  assert.equal(seen.at(-1).left, -300);
  m.dispose();
});

test("BudgetPlanner: add and remove rows through bind:items", async () => {
  const items = signal([{ id: "a", label: "Rent", amount: 600 }]);
  const m = mount(() => h(BudgetPlanner, { income: 1000, get items() { return items(); }, setItems: (v) => items.set(v) }));
  await tick();
  [...m.el.querySelectorAll("button")].find((b) => b.textContent.includes("Add a row")).click();
  await tick();
  assert.equal(items().length, 2);
  assert.equal(items()[1].label, "New item");
  [...m.el.querySelectorAll("button")].find((b) => b.getAttribute("aria-label") === "Remove Rent").click();
  await tick();
  assert.deepEqual(items().map((x) => x.label), ["New item"]);
  m.dispose();
});
