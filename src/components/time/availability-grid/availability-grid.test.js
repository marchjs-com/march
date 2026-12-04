import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom, Event } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal, setLocale } = await import("../../../index.ts");
const { AvailabilityGrid, toWall, fromWall, shiftZone } = await import("./index.ts");

setLocale("en");
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const fire = (el, type, init = {}) => { const e = new Event(type, { bubbles: true, cancelable: true }); Object.assign(e, init); el.dispatchEvent(e); return e; };
const key = (el, k, more = {}) => fire(el, "keydown", { key: k, ...more });
const base = { from: "2026-03-02", days: 3, startHour: 9, endHour: 11, slot: 30, locale: "en", motion: false };

test("wall times: round trip and zone shift (Istanbul is UTC+3, no DST)", () => {
  assert.equal(fromWall(toWall("2026-03-02T09:30")), "2026-03-02T09:30");
  assert.equal(fromWall(toWall("2026-03-02T23:30") + 60), "2026-03-03T00:30");
  assert.equal(fromWall(shiftZone(toWall("2026-03-02T09:00"), "UTC", "Europe/Istanbul")), "2026-03-02T12:00");
  assert.equal(fromWall(shiftZone(toWall("2026-07-02T12:00"), "Europe/Istanbul", "Europe/Berlin")), "2026-07-02T11:00");
});

test("AvailabilityGrid paint: value shows as cells; Space toggles, Shift+arrows stretch a rectangle; ARIA", () => {
  const v = signal([{ start: "2026-03-02T09:00", end: "2026-03-02T10:00" }]);
  const { el, dispose } = mount(() => h(AvailabilityGrid, { ...base, "bind:value": v }));
  const grid = el.querySelector("[role=grid]");
  assert.equal(grid.getAttribute("aria-multiselectable"), "true");
  assert.equal(el.querySelectorAll("[role=columnheader]").length, 4, "corner + three days");
  assert.equal(el.querySelectorAll("[role=gridcell]").length, 12, "4 rows × 3 days");
  const cell = (i) => el.querySelector(`[data-cell="${i}"]`);
  assert.equal(cell(0).getAttribute("aria-selected"), "true");
  assert.equal(cell(3).getAttribute("aria-selected"), "true");
  assert.equal(cell(1).getAttribute("aria-selected"), "false");
  assert.match(cell(0).getAttribute("aria-label"), /Monday, March 2, 9:00\s?AM – 9:30\s?AM, Available/);
  assert.equal(cell(0).getAttribute("tabindex"), "0");
  key(grid, " ");
  assert.deepEqual(v(), [{ start: "2026-03-02T09:30", end: "2026-03-02T10:00" }]);
  key(grid, "ArrowRight"); key(grid, "ArrowRight");
  assert.equal(cell(2).getAttribute("tabindex"), "0");
  key(grid, "ArrowRight");
  assert.equal(cell(2).getAttribute("tabindex"), "0", "→ stays in the row at its end");
  key(grid, "ArrowDown", { shiftKey: true }); key(grid, "ArrowDown", { shiftKey: true });
  assert.deepEqual(v(), [{ start: "2026-03-02T09:30", end: "2026-03-02T10:00" }, { start: "2026-03-04T09:00", end: "2026-03-04T10:30" }]);
  fire(grid, "keyup", { key: "Shift" });
  key(grid, "ArrowUp", { shiftKey: true });
  assert.deepEqual(v()[1], { start: "2026-03-04T09:00", end: "2026-03-04T09:30" }, "a new Shift run starts at the cursor; from a painted cell it erases");
  assert.match(el.querySelector(".m-ag-status").textContent, /slots marked/);
  dispose();
});

test("AvailabilityGrid paint: a press paints one cell; ranges outside the window stay; locked does nothing", () => {
  const v = signal([{ start: "2026-04-01T09:00", end: "2026-04-01T12:00" }]);
  const { el, dispose } = mount(() => h(AvailabilityGrid, { ...base, "bind:value": v }));
  fire(el.querySelector('[data-cell="4"]'), "pointerdown", { button: 0, pointerId: 1, clientX: 5, clientY: 5 });
  fire(document, "pointerup", { pointerId: 1, clientX: 5, clientY: 5 });
  assert.deepEqual(v(), [{ start: "2026-03-03T09:30", end: "2026-03-03T10:00" }, { start: "2026-04-01T09:00", end: "2026-04-01T12:00" }]);
  dispose();
  const w = signal([]);
  const m = mount(() => h(AvailabilityGrid, { ...base, "bind:value": w, readonly: true }));
  key(m.el.querySelector("[role=grid]"), "Enter");
  assert.deepEqual(w(), []);
  m.dispose();
});

test("AvailabilityGrid group: heat per cell, best runs glow, the panel lists who is free; texts are yours", () => {
  const people = signal([
    { name: "Ayşe", available: [{ start: "2026-03-02T09:00", end: "2026-03-02T11:00" }] },
    { name: "Mert", available: [{ start: "2026-03-02T10:00", end: "2026-03-02T11:00" }, { start: "2026-03-03T09:00", end: "2026-03-03T10:00" }] },
  ]);
  const { el, dispose } = mount(() => h(AvailabilityGrid, { ...base, mode: "group", people, best: 2, labels: { best: "Top", free: "Can", busy: "Can't" } }));
  const grid = el.querySelector("[role=grid]");
  assert.equal(grid.getAttribute("aria-readonly"), "true");
  const cell = (i) => el.querySelector(`[data-cell="${i}"]`);
  assert.equal(cell(0).getAttribute("data-free"), "1");
  assert.equal(cell(6).getAttribute("data-free"), "2");
  assert.match(cell(6).getAttribute("aria-label"), /2 of 2 free/);
  assert.equal(el.querySelectorAll(".m-ag-glow").length, 2);
  assert.equal(el.querySelector(".m-ag-glow-tag").textContent, "Top");
  assert.ok(cell(6).classList.contains("is-best") && cell(9).classList.contains("is-best"));
  // the panel starts on the best time, then follows the focus
  assert.match(el.querySelector(".m-ag-panel").textContent, /2\/2/);
  fire(cell(1), "focusin");
  const panel = el.querySelector(".m-ag-panel").textContent;
  assert.match(panel, /1\/2/);
  assert.match(panel, /CanMert/);
  assert.match(panel, /Can'tAyşe/);
  people.set([...people(), { name: "Deniz", available: [{ start: "2026-03-02T10:00", end: "2026-03-02T10:30" }] }]);
  assert.equal(cell(6).getAttribute("data-free"), "3", "live people");
  dispose();
});

test("AvailabilityGrid book: capacity, full slots, picking calls onBook and sets the value", () => {
  const v = signal([]);
  let booked = null;
  const slots = [
    { start: "2026-03-02T09:00", end: "2026-03-02T10:00", capacity: 3, taken: 1 },
    { start: "2026-03-03T10:00", end: "2026-03-03T10:30", capacity: 1, taken: 1 },
  ];
  const { el, dispose } = mount(() => h(AvailabilityGrid, { ...base, mode: "book", slots, "bind:value": v, onBook: (s) => { booked = s; }, labels: { left: (n) => `${n} seats` } }));
  const cell = (i) => el.querySelector(`[data-cell="${i}"]`);
  assert.equal(cell(0).querySelector(".m-ag-cap").textContent, "2 seats");
  assert.ok(cell(3).classList.contains("is-slot-end"));
  assert.equal(cell(7).getAttribute("aria-disabled"), "true");
  assert.ok(cell(7).classList.contains("is-full"));
  assert.equal(cell(1).getAttribute("aria-disabled"), "true", "no slot there");
  fire(cell(7), "click");
  assert.equal(booked, null, "a full slot cannot be booked");
  fire(cell(3), "click");
  assert.equal(booked, slots[0]);
  assert.deepEqual(v(), [{ start: "2026-03-02T09:00", end: "2026-03-02T10:00" }]);
  assert.equal(cell(0).getAttribute("aria-selected"), "true");
  assert.ok(cell(0).classList.contains("is-picked"));
  dispose();
});

test("AvailabilityGrid: weekdays filter, weekly headers, time zone corner and the viewer's time, no legend / hint", () => {
  const { el, dispose } = mount(() => h(AvailabilityGrid, { ...base, days: 7, weekdays: [1, 2, 3, 4, 5], weekly: true, timeZone: "Europe/Istanbul", viewerTimeZone: "UTC", legend: false, help: false }));
  assert.equal(el.querySelectorAll(".m-ag-day").length, 5);
  assert.equal(el.querySelector(".m-ag-date"), null);
  assert.match(el.querySelector(".m-ag-zone").textContent, /GMT\+3/);
  assert.match(el.querySelector(".m-ag-t2").textContent, /6:00/);
  assert.equal(el.querySelector(".m-ag-legend"), null);
  assert.equal(el.querySelector(".m-ag-help"), null);
  dispose();
});
