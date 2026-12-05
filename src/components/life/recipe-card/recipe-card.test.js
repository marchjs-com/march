import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { RecipeCard, formatQuantity, scaleIngredient } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
setReducedMotion(true);
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const RECIPE = { title: "Menemen", servings: 2, minutes: 20, tags: ["Breakfast"],
  ingredients: [{ amount: 4, name: "eggs" }, { amount: 0.5, unit: "cup", name: "tomatoes" }, { amount: 1, unit: "tbsp", name: "butter" }],
  steps: [{ text: "Soften the peppers.", minutes: 5 }, { text: "Add the tomatoes.", minutes: 8 }, { text: "Stir in the eggs." }] };

test("formatQuantity and scaleIngredient: kitchen fractions, scaling and units", () => {
  assert.equal(formatQuantity(1.5, "en"), "1½");
  assert.equal(formatQuantity(0.75, "en"), "¾");
  assert.equal(formatQuantity(2, "en"), "2");
  assert.equal(formatQuantity(1.3, "en"), "1.3");
  assert.deepEqual(scaleIngredient({ amount: 1, unit: "cup", name: "milk" }, 2), { amount: 2, unit: "cup" });
  const m = scaleIngredient({ amount: 1, unit: "lb", name: "flour" }, 1, "metric");
  assert.equal(m.unit, "kg");
  assert.equal(m.amount.toFixed(3), "0.454");
});

test("RecipeCard: the scaler rescales the amounts through bind:servings", async () => {
  const serv = signal(2);
  const m = mount(() => h(RecipeCard, { recipe: RECIPE, get servings() { return serv(); }, setServings: (v) => serv.set(v), wakeLock: false }));
  await tick();
  const qty = () => [...m.el.querySelectorAll(".m-recipe-qty")].map((q) => q.textContent);
  assert.deepEqual(qty(), ["4", "½ cup", "1 tbsp"]);
  [...m.el.querySelectorAll("button")].find((b) => b.getAttribute("aria-label") === "More servings").click();
  await tick();
  assert.equal(serv(), 3);
  assert.deepEqual(qty(), ["6", "¾ cup", "1½ tbsp"]);
  assert.match(m.el.querySelector(".m-recipe-serv").textContent, /3 servings/);
  m.dispose();
});

test("RecipeCard: a step timer starts, makes its step current and ends", async () => {
  let clock = 1_000_000;
  const ended = [], step = signal(0);
  const m = mount(() => h(RecipeCard, { recipe: RECIPE, wakeLock: false, now: () => clock, get step() { return step(); }, setStep: (v) => step.set(v), onTimerEnd: (i) => ended.push(i) }));
  await tick();
  const start = [...m.el.querySelectorAll("button")].find((b) => b.textContent.includes("Start 8 min"));
  start.click();
  await tick();
  assert.equal(step(), 1, "the timed step became current");
  assert.equal(m.el.querySelectorAll(".m-recipe-step")[1].getAttribute("aria-current"), "step");
  for (let i = 0; i < 50 && !m.el.querySelector(".m-recipe-cd"); i++) await tick(20);
  assert.ok(m.el.querySelector(".m-recipe-cd"), "a Countdown ring runs (a lazy part)");
  clock += 8 * 60000 + 1000;
  await tick(1100);
  assert.deepEqual(ended, [1]);
  m.dispose();
});
