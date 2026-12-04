import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom, Event } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal, setLocale } = await import("../../../index.ts");
const { FreeSlotFinder, findFreeSlots } = await import("./index.ts");

setLocale("en");
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const fire = (el, type, init = {}) => { const e = new Event(type, { bubbles: true, cancelable: true }); Object.assign(e, init); el.dispatchEvent(e); return e; };
const D = "2026-03-03"; // a Tuesday
const at = (time) => `${D}T${time}`;
const ayse = [{ start: at("09:00"), end: at("10:00") }, { start: at("13:00"), end: at("14:00") }];
const mert = [{ start: at("10:00"), end: at("11:30") }, { start: at("15:00"), end: at("17:00") }];

test("findFreeSlots: only times everyone is free, inside working hours, no overlaps, best first", () => {
  const out = findFreeSlots([ayse, mert], { duration: 60, from: at("08:00"), to: at("19:00"), workHours: { start: "09:00", end: "18:00" }, timeZone: "UTC" });
  assert.ok(out.length > 0);
  for (const s of out) {
    assert.equal(s.free, 2);
    assert.ok(s.start >= at("09:00") && s.end <= at("18:00"), "inside working hours");
    for (const b of [...ayse, ...mert]) assert.ok(!(b.start < s.end && s.start < b.end), `${s.start} clashes with ${b.start}`);
  }
  for (let i = 1; i < out.length; i++) assert.ok(out[i - 1].score >= out[i].score, "ranked");
  out.forEach((s, i) => out.slice(i + 1).forEach((o) => assert.ok(!(o.start < s.end && s.start < o.end), "suggestions do not overlap")));
  assert.deepEqual(out.map((s) => s.rank), out.map((_, i) => i + 1));
  // whole hours with room around them win: 11:30–12:30 touches Mert, 12:00–13:00 touches Ayşe; 17:00 is free for both
  assert.ok(out.some((s) => s.start === at("17:00")));
});

test("findFreeSlots: duration, step, quorum, per-person zone and days, a flat list, limits", () => {
  assert.deepEqual(findFreeSlots([ayse, mert], { duration: 600, from: at("08:00"), to: at("19:00") }), [], "no 10 hour gap");
  const two = findFreeSlots([ayse, mert, [{ start: at("08:00"), end: at("19:00") }]], { duration: 60, from: at("08:00"), to: at("19:00"), quorum: 2, limit: 3 });
  assert.equal(two.length, 3);
  assert.ok(two.every((s) => s.free >= 2 && s.total === 3));
  // Berlin is UTC+1 in March: their 09:00–17:00 is 08:00–16:00 on a UTC clock
  const z = findFreeSlots([[]], { duration: 60, from: at("06:00"), to: at("20:00"), timeZone: "UTC", step: 60, limit: 20, workHours: [{ start: "09:00", end: "17:00", timeZone: "Europe/Berlin" }] });
  assert.equal(z.map((s) => s.start).sort()[0], at("08:00"));
  assert.equal(z.map((s) => s.end).sort().at(-1), at("16:00"));
  const off = findFreeSlots([[]], { duration: 30, from: at("09:00"), to: at("12:00"), workHours: { start: "09:00", end: "18:00", days: [1] } });
  assert.deepEqual(off, [], "only Mondays; the 3rd is a Tuesday");
  const flat = findFreeSlots(ayse, { duration: 30, from: at("09:00"), to: at("10:30"), step: 30 });
  assert.deepEqual(flat.map((s) => s.start), [at("10:00")]);
});

test("FreeSlotFinder: rows, busy blocks, chips; picking lays the band and calls onPick", () => {
  const v = signal(null);
  let picked = null;
  const people = [{ name: "Ayşe", busy: ayse }, { name: "Mert", busy: mert, timeZone: "Europe/Berlin" }];
  const { el, dispose } = mount(() => h(FreeSlotFinder, { attendees: people, date: D, timeZone: "UTC", workHours: { start: "09:00", end: "18:00" }, locale: "en", motion: false, "bind:value": v, onPick: (s) => { picked = s; } }));
  assert.equal(el.querySelector(".m-fsf").getAttribute("aria-label"), "Find a time");
  assert.equal(el.querySelectorAll(".m-fsf-busy").length, 4);
  assert.match(el.querySelector(".m-fsf-track").getAttribute("aria-label"), /^Ayşe: busy 9:00\s?AM–10:00\s?AM/);
  assert.match(el.querySelectorAll(".m-fsf-tz")[0].textContent, /GMT\+1/);
  assert.ok(el.querySelectorAll(".m-fsf-free").length > 0, "everyone-free row");
  const chips = el.querySelectorAll(".m-fsf-chip .m-chip2-hit");
  assert.ok(chips.length > 1);
  assert.equal(el.querySelector(".m-fsf-chip-best").textContent, "Best");
  fire(chips[0], "click");
  assert.ok(picked && v().start === picked.start && v().end === picked.end);
  assert.equal(chips[0].getAttribute("aria-pressed"), "true");
  const band = el.querySelector(".m-fsf-band");
  assert.ok(band.classList.contains("is-on"));
  assert.match(band.textContent, /–/);
  assert.match(el.querySelector(".m-fsf-tz").textContent, /their time/, "the other zone shows the pick in its own time");
  assert.match(el.querySelector(".m-fsf-status").textContent, /Picked: .*Everyone free/);
  fire(chips[0], "click");
  assert.equal(v(), null, "picking it again clears it");
  dispose();
});

test("FreeSlotFinder: duration switch, fallback to all but one, own texts, parts off", () => {
  const blocker = { name: "Can", busy: [{ start: at("08:00"), end: at("20:00") }] };
  const dur = signal(60);
  const { el, dispose } = mount(() => h(FreeSlotFinder, {
    attendees: [{ name: "Ayşe", busy: ayse }, { name: "Mert", busy: mert }, blocker], date: D, timeZone: "UTC", locale: "en", motion: false,
    duration: dur, onDuration: (m) => dur.set(m), durations: [30, 120], ruler: false, avatars: false, labels: { suggestions: "Ideas", freeOf: (a, b) => `${a} of ${b}` },
  }));
  assert.equal(el.querySelector(".m-time-ruler"), null);
  assert.equal(el.querySelector(".m-fsf-avatars"), null);
  assert.equal(el.querySelector(".m-fsf-chips").getAttribute("aria-label"), "Ideas");
  assert.match(el.querySelector(".m-fsf-chips").textContent, /2 of 3/, "nobody fits all three: all but one");
  const seg = [...el.querySelectorAll(".m-fsf-durations button")];
  assert.equal(seg.length, 2);
  fire(seg[1], "click");
  assert.equal(dur(), 120);
  dispose();
  const m = mount(() => h(FreeSlotFinder, { attendees: [blocker, { name: "Ece", busy: [] }], date: D, fallback: false, durations: false, common: false, locale: "en", motion: false }));
  assert.match(m.el.querySelector(".m-fsf-none").textContent, /No time when everyone is free/);
  assert.equal(m.el.querySelector(".m-fsf-durations"), null);
  assert.equal(m.el.querySelector(".m-fsf-common"), null);
  m.dispose();
});
