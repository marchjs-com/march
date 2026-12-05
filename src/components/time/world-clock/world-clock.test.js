import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { WorldClock, zoneDiff } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
setReducedMotion(true);
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
// 5 Dec 2026, 22:30 UTC: 01:30 the next day in Istanbul, 17:30 in New York, 07:30 the next day in Tokyo
const AT = Date.UTC(2026, 11, 5, 22, 30, 0);

test("zoneDiff: hours ahead and the calendar day difference", () => {
  assert.deepEqual(zoneDiff("Asia/Tokyo", "Europe/Istanbul", AT), { hours: 6, days: 0 });
  assert.deepEqual(zoneDiff("America/New_York", "Europe/Istanbul", AT), { hours: -8, days: -1 });
  assert.deepEqual(zoneDiff("Asia/Kolkata", "UTC", AT), { hours: 5.5, days: 1 });
});

test("WorldClock: digital cities with names, night, date and the difference from the reference", async () => {
  const m = mount(() => h(WorldClock, { variant: "digital", time: AT, reference: "Europe/Istanbul", zones: ["Europe/Istanbul", "America/New_York", { zone: "Asia/Tokyo", label: "Tokyo office" }] }));
  await tick();
  const cities = [...m.el.querySelectorAll(".m-wclock-city")];
  assert.equal(cities.length, 3);
  assert.equal(m.el.querySelector(".m-wclock-list").getAttribute("aria-label"), "World clock");
  assert.deepEqual(cities.map((c) => c.querySelector(".m-wclock-name").textContent), ["Istanbul", "New York", "Tokyo office"]);
  assert.deepEqual(cities.map((c) => c.querySelector(".m-wclock-diff").textContent), ["Same time", "−8 h · Yesterday", "+6 h"]);
  assert.ok(cities[0].classList.contains("is-night"), "01:30 is night");
  assert.ok(!cities[1].classList.contains("is-night"), "17:30 is day");
  assert.equal(cities[1].querySelector(".m-wclock-digits").textContent, "5:30 PM");
  m.dispose();
});

test("WorldClock: analog dials named by city; editable removes a city through bind:zones", async () => {
  const zones = signal(["Europe/London", "Asia/Tokyo"]);
  const m = mount(() => h(WorldClock, { time: AT, editable: true, get zones() { return zones(); }, setZones: (v) => zones.set(v) }));
  await tick();
  assert.equal(m.el.querySelectorAll(".m-clock").length, 2, "AnalogClock draws each dial");
  assert.ok(m.el.querySelector(".m-wclock-add"), "a TimeZonePicker to add a city");
  const remove = [...m.el.querySelectorAll("button")].find((b) => b.getAttribute("aria-label") === "Remove London");
  remove.click();
  await tick();
  assert.deepEqual(zones(), ["Asia/Tokyo"]);
  assert.equal(m.el.querySelectorAll(".m-wclock-city").length, 1);
  m.dispose();
});
