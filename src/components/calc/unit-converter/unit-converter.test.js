import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { UnitConverter, formatMeasure } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
setReducedMotion(true);
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };

test("formatMeasure: significant digits, scientific for extremes", () => {
  assert.equal(formatMeasure(8.04672, 3, "en"), "8.05");
  assert.equal(formatMeasure(1234.5678, 6, "en"), "1,234.57");
  assert.match(formatMeasure(1.5e-9, 3, "en"), /E-9$/);
});

test("UnitConverter: converts, reports, swaps through the binds", async () => {
  const from = signal("mi"), to = signal("km"), value = signal(5);
  const seen = [];
  const m = mount(() => h(UnitConverter, { dimension: "length", get from() { return from(); }, setFrom: (v) => from.set(v), get to() { return to(); }, setTo: (v) => to.set(v),
    get value() { return value(); }, setValue: (v) => value.set(v), onConvert: (c) => seen.push(c) }));
  await tick();
  assert.equal(m.el.querySelector(".m-uconv-result").textContent, "8.04672");
  assert.equal(m.el.querySelector(".m-uconv-result").getAttribute("aria-label"), "5 mi = 8.04672 km");
  assert.equal(seen.at(-1).result.toFixed(5), "8.04672");
  [...m.el.querySelectorAll("button")].find((b) => b.getAttribute("aria-label") === "Swap units").click();
  await tick();
  assert.equal(from(), "km");
  assert.equal(to(), "mi");
  assert.equal(value(), 8.04672);
  assert.equal(m.el.querySelector(".m-uconv-result").textContent, "5");
  m.dispose();
});

test("UnitConverter: temperature by formula; a table row becomes the target", async () => {
  const to = signal("degF");
  const m = mount(() => h(UnitConverter, { dimension: "temperature", from: "degC", get to() { return to(); }, setTo: (v) => to.set(v), value: 100 }));
  await tick();
  assert.equal(m.el.querySelector(".m-uconv-result").textContent, "212");
  const kelvin = [...m.el.querySelectorAll(".m-uconv-row")].find((r) => r.textContent.includes("Kelvin"));
  assert.ok(kelvin.textContent.includes("373.15 K"));
  kelvin.click();
  await tick();
  assert.equal(to(), "K");
  m.dispose();
});
