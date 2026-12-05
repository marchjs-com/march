import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { NutritionLabel, nutrientLevel } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
setReducedMotion(true);
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const N = { energy: 320, fat: 12, saturates: 4, carbs: 38, sugars: 6, fiber: 5, protein: 14, salt: 1.2 };

test("nutrientLevel: front-of-pack limits per 100 g", () => {
  assert.equal(nutrientLevel("fat", 2), "low");
  assert.equal(nutrientLevel("fat", 10), "medium");
  assert.equal(nutrientLevel("sugars", 30), "high");
  assert.equal(nutrientLevel("energy", 500), null);
});

test("NutritionLabel: rows with shares of the reference; per 100 g through bind:per", async () => {
  const per = signal("serving");
  const m = mount(() => h(NutritionLabel, { nutrients: N, serving: "1 bowl (250 g)", servingGrams: 250, get per() { return per(); }, setPer: (v) => per.set(v) }));
  await tick();
  const rows = () => [...m.el.querySelectorAll(".m-nutri-row")].filter((r) => !r.classList.contains("is-headrow"));
  assert.equal(rows().length, 8);
  assert.match(rows()[0].textContent, /Energy 320 kcal16%/);
  assert.match(rows()[1].textContent, /Fat 12 g17%/);
  [...m.el.querySelectorAll("button")].find((b) => b.textContent === "Per 100 g").click();
  await tick();
  assert.equal(per(), "100g");
  assert.match(rows()[0].textContent, /Energy 128 kcal$/);
  m.dispose();
});

test("NutritionLabel: traffic lights say their level in words", async () => {
  const m = mount(() => h(NutritionLabel, { variant: "traffic", nutrients: N, servingGrams: 100 }));
  await tick();
  const lights = [...m.el.querySelectorAll(".m-nutri-light")];
  assert.equal(lights.length, 5);
  const salt = lights.find((l) => l.textContent.startsWith("Salt"));
  assert.ok(salt.classList.contains("is-medium"));
  assert.match(salt.textContent, /Medium/);
  assert.ok(lights.find((l) => l.textContent.startsWith("Saturates")).classList.contains("is-medium"));
  m.dispose();
});
