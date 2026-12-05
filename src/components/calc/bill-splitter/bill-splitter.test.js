import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { BillSplitter, splitAmount } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
setReducedMotion(true);
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };

test("splitAmount: parts add up to the cent, by weight, no decimals", () => {
  assert.deepEqual(splitAmount(100, [1, 1, 1]), [33.34, 33.33, 33.33]);
  assert.deepEqual(splitAmount(50, [2, 2, 1]), [20, 20, 10]);
  assert.deepEqual(splitAmount(1000, [1, 2], 0), [333, 667]);
  assert.deepEqual(splitAmount(10, [0, 0]), [0, 0]);
});

test("BillSplitter: tip, equal parts, shares mode and round up", async () => {
  const mode = signal("equal"), round = signal(false);
  const seen = [];
  const m = mount(() => h(BillSplitter, { currency: "USD", total: 100, tip: 10,
    people: [{ id: "a", name: "Ada", shares: 2 }, { id: "b", name: "Bo", shares: 1 }, { id: "c", name: "Cy", shares: 1 }],
    get mode() { return mode(); }, setMode: (v) => mode.set(v), get roundUp() { return round(); }, setRoundUp: (v) => round.set(v), onSplit: (s) => seen.push(s) }));
  await tick();
  const parts = () => [...m.el.querySelectorAll(".m-split-amount")].map((o) => o.textContent);
  assert.deepEqual(parts(), ["$36.67", "$36.67", "$36.66"]);
  assert.equal(m.el.querySelectorAll(".m-split-amount")[0].getAttribute("aria-label"), "Ada pays $36.67");
  assert.match(m.el.querySelector(".m-split-total").textContent, /\$110\.00/);
  [...m.el.querySelectorAll("button")].find((b) => b.textContent === "By shares").click();
  await tick();
  assert.equal(mode(), "shares");
  assert.deepEqual(parts(), ["$55.00", "$27.50", "$27.50"]);
  round.set(true);
  await tick();
  assert.deepEqual(parts(), ["$55.00", "$28.00", "$28.00"]);
  assert.equal(seen.at(-1).extra, 1);
  assert.match(m.el.querySelector(".m-split-extra").textContent, /\+\$1\.00 from rounding/);
  m.dispose();
});

test("BillSplitter: add and remove people through bind:people", async () => {
  const people = signal([{ id: "a", name: "Ada" }]);
  const m = mount(() => h(BillSplitter, { total: 30, get people() { return people(); }, setPeople: (v) => people.set(v) }));
  await tick();
  const remove = [...m.el.querySelectorAll("button")].find((b) => b.getAttribute("aria-label") === "Remove Ada");
  assert.ok(remove.disabled, "the last person stays");
  [...m.el.querySelectorAll("button")].find((b) => b.textContent.includes("Add a person")).click();
  await tick();
  assert.equal(people().length, 2);
  assert.equal(people()[1].name, "Person 2");
  assert.deepEqual([...m.el.querySelectorAll(".m-split-amount")].map((o) => o.textContent), ["$15.00", "$15.00"]);
  m.dispose();
});
