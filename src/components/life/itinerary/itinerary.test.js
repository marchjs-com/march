import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render } = await import("../../../index.ts");
const { Itinerary, stopTime } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
setReducedMotion(true);
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const DAYS = [
  { date: "2026-12-12", title: "Arrival", stops: [{ time: "09:40", title: "Flight", kind: "flight", transfer: "70 min drive" }, { time: "12:30", title: "Hotel", kind: "stay", place: "Göreme" }, { time: "19:00", title: "Dinner", kind: "food" }] },
  { date: "2026-12-13", stops: [{ time: "05:30", title: "Balloons", kind: "sight" }] },
];

test("stopTime: HH:MM on its day, or a full ISO time", () => {
  assert.equal(stopTime("2026-12-12", "09:40"), new Date(2026, 11, 12, 9, 40).getTime());
  assert.equal(stopTime("2026-12-12", "2026-12-12T06:00:00Z"), Date.UTC(2026, 11, 12, 6));
  assert.equal(stopTime("2026-12-12", undefined), null);
});

test("Itinerary: today opens, past stops are done, the current one says Now", async () => {
  const now = new Date(2026, 11, 12, 13, 0).getTime();
  const m = mount(() => h(Itinerary, { days: DAYS, now, title: "Trip" }));
  await tick();
  const days = [...m.el.querySelectorAll(".m-itin-day")];
  assert.equal(days.length, 2);
  assert.ok(days[0].classList.contains("is-today"));
  assert.ok(days[0].open, "today's day is open");
  const stops = [...days[0].querySelectorAll(".m-itin-stop")];
  assert.deepEqual(stops.map((s) => ["is-done", "is-now", "is-next"].find((c) => s.classList.contains(c))), ["is-done", "is-now", "is-next"]);
  assert.match(stops[1].textContent, /Now/);
  assert.match(stops[0].textContent, /70 min drive/);
  assert.match(days[0].textContent, /3 stops/);
  m.dispose();
});

test("Itinerary: onPlace makes the place a named button", async () => {
  const places = [];
  const m = mount(() => h(Itinerary, { days: DAYS, onPlace: (s) => places.push(s.place) }));
  await tick();
  const btn = [...m.el.querySelectorAll("button")].find((b) => b.getAttribute("aria-label") === "Open Göreme on the map");
  btn.click();
  assert.deepEqual(places, ["Göreme"]);
  m.dispose();
});
