import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { locale } = await import("../../../core/i18n.ts");
locale.set("en");
const { UnitPicker, CurrencyPicker, convert, counterpart, unitOf, localeSystem, currencyInfo } = await import("./index.ts");

const mount = (view) => { const el = document.createElement("div"); document.body.appendChild(el); return [el, render(view, el)]; };
const rows = (el) => [...el.querySelectorAll(".m-option-list-row")];

test("units: exact conversions, the other system's counterpart, the locale's system", () => {
  assert.equal(convert(1, "mi", "km"), 1.609344);
  assert.equal(Math.round(convert(100, "degC", "degF")), 212);
  assert.equal(Math.round(convert(0, "K", "degC") * 100) / 100, -273.15);
  assert.ok(Number.isNaN(convert(1, "km", "kg")), "across dimensions");
  assert.equal(counterpart(unitOf("mi")).id, "km");
  assert.equal(counterpart(unitOf("degC")).id, "degF");
  assert.equal(counterpart(unitOf("kg")).id, "lb");
  assert.equal(localeSystem("en-US"), "imperial");
  assert.equal(localeSystem("tr-TR"), "metric");
});

test("UnitPicker inline: one dimension, rows with the other system, a pick writes the value and calls onPick", () => {
  const value = signal("km"), picked = [];
  const [el, dispose] = mount(() => h(UnitPicker, { view: "inline", dimension: "length", value, onPick: (u) => picked.push(u.id) }));
  const list = rows(el);
  assert.equal(list.length, 8, "4 metric + 4 imperial lengths");
  const mile = list.find((r) => r.textContent.includes("Mile"));
  assert.match(mile.textContent, /1 mi ≈ 1\.61 km/);
  assert.ok(el.querySelector(".m-option-list-row[aria-checked=\"true\"]").textContent.includes("Kilometre"));
  mile.click();
  assert.equal(value(), "mi");
  assert.deepEqual(picked, ["mi"]);
  dispose();
});

test("UnitPicker: the system switch filters, the search finds by symbol, the button converts the amount", () => {
  const [el, dispose] = mount(() => h(UnitPicker, { view: "inline", dimension: ["mass", "temperature"], system: "both", search: true }));
  const before = rows(el).length;
  const imperial = [...el.querySelectorAll(".m-unitpick-system [role=radio], .m-unitpick-system button")].find((b) => /Imperial/.test(b.textContent));
  imperial.click();
  assert.ok(rows(el).length < before);
  assert.ok(rows(el).every((r) => !/Kilogram/.test(r.textContent)));
  const input = el.querySelector(".m-unitpick-search input");
  input.value = "°F"; input.dispatchEvent(new Event("input", { bubbles: true }));
  assert.match(rows(el)[0].textContent, /Fahrenheit/);
  dispose();

  const [el2, dispose2] = mount(() => h(UnitPicker, { value: "mi", amount: 5, motion: false, labels: { title: "Birim" } }));
  const btn = el2.querySelector(".m-unitpick-trigger");
  assert.equal(btn.querySelector(".m-unitpick-sign").textContent, "mi");
  assert.match(btn.querySelector(".m-unitpick-amount").textContent, /5 mi ≈ 8\.05 km/);
  assert.match(btn.getAttribute("aria-label"), /^Birim: Mile/);
  dispose2();
});

test("CurrencyPicker: Intl names and symbols, recent picks on top, the amount in the picked currency", () => {
  assert.equal(currencyInfo("EUR", "en").symbol, "€");
  const value = signal(null);
  const [el, dispose] = mount(() => h(CurrencyPicker, { view: "inline", currencies: ["USD", "EUR", "TRY"], value, recent: 2 }));
  rows(el).find((r) => r.textContent.includes("TRY")).click();
  assert.equal(value(), "TRY");
  dispose();
  const [el2, dispose2] = mount(() => h(CurrencyPicker, { view: "inline", currencies: ["USD", "EUR", "TRY"], recent: 2 }));
  assert.match(rows(el2)[0].textContent, /TRY/, "the recent pick first");
  dispose2();
  const [el3, dispose3] = mount(() => h(CurrencyPicker, { value: "EUR", amount: 12.5 }));
  assert.match(el3.querySelector(".m-unitpick-amount").textContent, /€12\.50/);
  dispose3();
});
