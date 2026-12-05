import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { WeekPicker, weekOf, parseWeek, weekValue, isWeekValue } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
const NOW = () => new Date(2026, 5, 10, 12, 0); // Wednesday 10 June 2026, a fixed clock
const tick = () => new Promise((r) => setTimeout(r, 0));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const key = (k) => new globalThis.KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true });

test("week arithmetic: ISO 8601 weeks (Monday, 4 days) and Sunday weeks (1 day) at the year's ends", () => {
  assert.deepEqual(weekOf("2026-06-10"), { year: 2026, week: 24, start: "2026-06-08", end: "2026-06-14" });
  assert.equal(weekValue(weekOf("2027-01-01")), "2026-W53", "1 Jan 2027 is a Friday: still the last ISO week of 2026");
  assert.equal(weekValue(weekOf("2024-12-30")), "2025-W01", "30 Dec 2024 is in ISO week 1 of 2025");
  assert.equal(weekValue(weekOf("2026-01-01", 0)), "2026-W01", "Sunday weeks: the week holding 1 January is week 1");
  assert.equal(weekValue(weekOf("2026-06-10", 0)), "2026-W24");
  assert.equal(parseWeek("2026-W24").start, "2026-06-08");
  assert.equal(parseWeek("2025-W53"), null, "2025 has 52 ISO weeks");
  assert.ok(isWeekValue("2026-W09") && !isWeekValue("2026-W9") && !isWeekValue("2026-24"));
});

test("WeekPicker inline: week numbers, the chosen week as one band, a press on any day picks its week", async () => {
  setReducedMotion(true);
  const v = signal("2026-W24"), picked = [];
  const m = mount(() => h(WeekPicker, { inline: true, value: v, now: NOW, locale: "en", firstDay: 1, onPick: (x) => picked.push(x) }));
  const nums = [...m.el.querySelectorAll(".m-wkp-num")].map((x) => x.textContent);
  assert.deepEqual(nums, ["23", "24", "25", "26", "27", "28"], "one number per row, before the row's first day");
  assert.equal(m.el.querySelector(".m-wkp-num").getAttribute("aria-hidden"), "true");
  const band = [...m.el.querySelectorAll('.m-cal-day[aria-selected="true"], .m-cal-day.m-cal-range')].map((b) => b.getAttribute("data-date"));
  assert.deepEqual(band, ["2026-06-08", "2026-06-09", "2026-06-10", "2026-06-11", "2026-06-12", "2026-06-13", "2026-06-14"]);
  assert.ok(m.el.querySelector('[data-date="2026-06-10"] .m-wkp-day').classList.contains("is-now"), "this week is marked from the clock");
  m.el.querySelector('[data-date="2026-06-18"]').click();
  await tick();
  assert.equal(v(), "2026-W25");
  assert.deepEqual(picked, ["2026-W25"]);
  m.dispose();
  setReducedMotion(null);
});

test("WeekPicker: keyboard picks the week of the focused day; min / max and isDisabled block weeks", async () => {
  setReducedMotion(true);
  const v = signal("2026-W24");
  const m = mount(() => h(WeekPicker, { inline: true, value: v, now: NOW, locale: "en", firstDay: 1, min: "2026-W24", max: "2026-W26", isDisabled: (w) => w === "2026-W25" }));
  const grid = m.el.querySelector('[role="grid"]');
  assert.equal(m.el.querySelector('[data-date="2026-06-07"]').getAttribute("aria-disabled"), "true", "before min");
  assert.equal(m.el.querySelector('[data-date="2026-06-18"]').getAttribute("aria-disabled"), "true", "a disabled week");
  assert.equal(m.el.querySelector('[data-date="2026-06-29"]').getAttribute("aria-disabled"), "true", "after max");
  m.el.querySelector('[data-date="2026-06-18"]').click();
  assert.equal(v(), "2026-W24");
  grid.querySelector('[tabindex="0"]').focus();
  grid.dispatchEvent(key("ArrowDown"));
  grid.dispatchEvent(key("ArrowDown"));
  grid.dispatchEvent(key("Enter"));
  await tick();
  assert.equal(v(), "2026-W26");
  m.dispose();
  setReducedMotion(null);
});

test("WeekPicker field: \"Week 24 · Jun 8 – 14\", opens the calendar, a pick closes it; own labels; Sunday weeks", async () => {
  setReducedMotion(true);
  const v = signal("2026-W24");
  const m = mount(() => h(WeekPicker, { value: v, now: NOW, locale: "en", firstDay: 1, name: "week" }));
  const field = m.el.querySelector(".m-tpf-field");
  assert.match(field.textContent, /^Week 24 · Jun 8\s*–\s*14$/);
  assert.equal(m.el.querySelector('input[type="hidden"]').value, "2026-W24");
  field.click();
  await tick();
  const panel = document.querySelector(".m-tpf-panel");
  assert.equal(panel.getAttribute("aria-label"), "Choose week");
  panel.querySelector('[data-date="2026-06-02"]').click();
  await tick();
  assert.equal(v(), "2026-W23");
  assert.equal(document.querySelector(".m-tpf-panel"), null);
  m.dispose();
  const n = mount(() => h(WeekPicker, { value: "2026-W24", now: NOW, locale: "en", firstDay: 0, weekNumbers: false, labels: { field: (w, r) => `W${w}: ${r}`, placeholder: "Pick" } }));
  assert.match(n.el.querySelector(".m-tpf-field").textContent, /^W24: Jun 7\s*–\s*13$/, "Sunday weeks run Sunday to Saturday");
  n.dispose();
  const e = mount(() => h(WeekPicker, { now: NOW, locale: "en", labels: { placeholder: "Pick a week" } }));
  assert.equal(e.el.querySelector(".m-tpf-text").textContent, "Pick a week");
  e.dispose();
  setReducedMotion(null);
});
