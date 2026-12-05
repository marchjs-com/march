import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { ProductConfigurator, defaultConfig, priceConfig } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
setReducedMotion(true);
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const BIKE = { name: "City bike", basePrice: 1000, currency: "USD", steps: [
  { id: "frame", title: "Frame", options: [{ id: "s", label: "S" }, { id: "l", label: "L", price: 30 }] },
  { id: "color", title: "Colour", kind: "color", options: [{ id: "o", label: "Orange", color: "brand-orange" }, { id: "b", label: "Blue", color: "brand-blue", price: 20 }] },
  { id: "extras", title: "Extras", kind: "extras", options: [{ id: "basket", label: "Basket", price: 45 }, { id: "lights", label: "Lights", price: 60 }] },
] };

test("defaultConfig and priceConfig", () => {
  assert.deepEqual(defaultConfig(BIKE), { frame: "s", color: "o", extras: [] });
  const p = priceConfig(BIKE, { frame: "l", color: "b", extras: ["lights"] });
  assert.equal(p.total, 1110);
  assert.deepEqual(p.lines.map((l) => l.label), ["L", "Blue", "Lights"]);
});

test("ProductConfigurator: choices write bind:value, the summary and total follow, done hands it over", async () => {
  const value = signal(defaultConfig(BIKE)), step = signal(0), done = [];
  const m = mount(() => h(ProductConfigurator, { product: BIKE, spin: false, get value() { return value(); }, setValue: (v) => value.set(v), get step() { return step(); }, setStep: (v) => step.set(v), onDone: (v, lines, total) => done.push(total) }));
  await tick();
  const total = () => m.el.querySelector(".m-config-total strong").textContent;
  assert.equal(total(), "$1,000");
  const card = m.el.querySelectorAll(".m-config-choice input")[1];
  card.checked = true;
  card.dispatchEvent(new globalThis.Event("change", { bubbles: true }));
  await tick();
  assert.equal(value().frame, "l");
  assert.equal(total(), "$1,030");
  step.set(1);
  await tick();
  [...m.el.querySelectorAll("[role=radio]")].find((b) => b.getAttribute("aria-label") === "Blue" || b.textContent === "Blue").click();
  await tick();
  assert.equal(value().color, "b");
  assert.equal(m.el.querySelector(".m-config-face").style.getPropertyValue("--m-config-c"), "var(--m-brand-blue)");
  step.set(2);
  await tick();
  const finish = [...m.el.querySelectorAll("button")].find((b) => b.textContent.includes("Add to cart"));
  finish.click();
  assert.deepEqual(done, [1050]);
  m.dispose();
});
