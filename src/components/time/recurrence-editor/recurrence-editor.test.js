import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom, Event } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { RecurrenceEditor, parseRRule, formatRRule, expandRRule, describeRRule, weekdayOrdinal } = await import("./index.ts");

const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const fire = (el, type, init = {}) => { const e = new Event(type, { bubbles: true, cancelable: true, ...init }); el.dispatchEvent(e); return e; };

// ---- parse / format ----
test("parseRRule / formatRRule: round trip, ordinals, UNTIL, unknown parts kept", () => {
  const r = parseRRule("RRULE:FREQ=WEEKLY;INTERVAL=2;BYDAY=TU,TH;COUNT=10");
  assert.deepEqual(r, { freq: "WEEKLY", interval: 2, byDay: [{ day: "TU" }, { day: "TH" }], count: 10 });
  assert.equal(formatRRule(r), "FREQ=WEEKLY;INTERVAL=2;BYDAY=TU,TH;COUNT=10");
  assert.deepEqual(parseRRule("freq=monthly;byday=-1fr").byDay, [{ day: "FR", n: -1 }]);
  assert.equal(formatRRule(parseRRule("FREQ=MONTHLY;BYDAY=2TU")), "FREQ=MONTHLY;BYDAY=2TU");
  assert.equal(parseRRule("FREQ=DAILY;UNTIL=20261231T235959Z").until, "2026-12-31T23:59:59Z");
  assert.equal(formatRRule(parseRRule("FREQ=DAILY;UNTIL=20261231")), "FREQ=DAILY;UNTIL=20261231");
  assert.equal(formatRRule({ freq: "DAILY", until: "2026-12-31T23:59:59Z" }), "FREQ=DAILY;UNTIL=20261231T235959Z");
  assert.equal(formatRRule(parseRRule("FREQ=MONTHLY;BYDAY=MO;BYSETPOS=-1;INTERVAL=1")), "FREQ=MONTHLY;BYDAY=MO;BYSETPOS=-1");
  assert.deepEqual(parseRRule("FREQ=YEARLY;BYMONTH=3,10;BYMONTHDAY=-1;WKST=SU"), { freq: "YEARLY", byMonth: [3, 10], byMonthDay: [-1], wkst: "SU" });
});

test("parseRRule: broken rules throw", () => {
  assert.throws(() => parseRRule("INTERVAL=2"), /FREQ is missing/);
  assert.throws(() => parseRRule("FREQ=HOURLY"), /not supported/);
  assert.throws(() => parseRRule("FREQ=DAILY;INTERVAL=0"), /out of range/);
  assert.throws(() => parseRRule("FREQ=DAILY;BYMONTHDAY=0"), /out of range/);
  assert.throws(() => parseRRule("FREQ=DAILY;BYDAY=XX"), /not a weekday/);
  assert.throws(() => parseRRule("FREQ=DAILY;COUNT=2;UNTIL=20260101"), /COUNT and UNTIL/);
});

// ---- expand ----
test("expandRRule: weekly with interval, the RFC 5545 WKST example", () => {
  assert.deepEqual(expandRRule("FREQ=WEEKLY;INTERVAL=2;BYDAY=TU,TH;COUNT=4", "2026-03-03"), ["2026-03-03", "2026-03-05", "2026-03-17", "2026-03-19"]);
  assert.deepEqual(expandRRule("FREQ=WEEKLY;INTERVAL=2;COUNT=4;BYDAY=TU,SU;WKST=MO", "1997-08-05"), ["1997-08-05", "1997-08-10", "1997-08-19", "1997-08-24"]);
  assert.deepEqual(expandRRule("FREQ=WEEKLY;INTERVAL=2;COUNT=4;BYDAY=TU,SU;WKST=SU", "1997-08-05"), ["1997-08-05", "1997-08-17", "1997-08-19", "1997-08-31"]);
  assert.deepEqual(expandRRule("FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR", "2026-03-06", { limit: 3 }), ["2026-03-06", "2026-03-09", "2026-03-10"]);
});

test("expandRRule: month ends, 31st skips short months, -1 is the last day (leap years too)", () => {
  assert.deepEqual(expandRRule("FREQ=MONTHLY;BYMONTHDAY=31", "2026-01-31", { limit: 4 }), ["2026-01-31", "2026-03-31", "2026-05-31", "2026-07-31"]);
  assert.deepEqual(expandRRule("FREQ=MONTHLY", "2026-01-31", { limit: 3 }), ["2026-01-31", "2026-03-31", "2026-05-31"]);
  assert.deepEqual(expandRRule("FREQ=MONTHLY;BYMONTHDAY=-1", "2028-01-15", { limit: 3 }), ["2028-01-31", "2028-02-29", "2028-03-31"]);
  assert.deepEqual(expandRRule("FREQ=MONTHLY;BYMONTHDAY=-1", "2026-01-15", { limit: 3 }), ["2026-01-31", "2026-02-28", "2026-03-31"]);
  assert.deepEqual(expandRRule("FREQ=YEARLY", "2024-02-29", { limit: 3 }), ["2024-02-29", "2028-02-29", "2032-02-29"]);
  assert.deepEqual(expandRRule("FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=30", "2026-01-01", { limit: 3 }), [], "a day that never comes ends the walk");
});

test("expandRRule: n-th and last weekdays (2TU, -1FR), yearly in a month", () => {
  assert.deepEqual(expandRRule("FREQ=MONTHLY;BYDAY=2TU", "2026-01-01", { limit: 3 }), ["2026-01-13", "2026-02-10", "2026-03-10"]);
  assert.deepEqual(expandRRule("FREQ=MONTHLY;BYDAY=-1FR", "2026-01-01", { limit: 3 }), ["2026-01-30", "2026-02-27", "2026-03-27"]);
  assert.deepEqual(expandRRule("FREQ=MONTHLY;BYDAY=FR;BYMONTHDAY=13", "2026-01-01", { limit: 2 }), ["2026-02-13", "2026-03-13"]);
  assert.deepEqual(expandRRule("FREQ=YEARLY;BYMONTH=3;BYDAY=2SU", "2026-01-01", { limit: 2 }), ["2026-03-08", "2027-03-14"]);
  assert.deepEqual(expandRRule("FREQ=YEARLY;BYDAY=1MO", "2026-01-01", { limit: 2 }), ["2026-01-05", "2027-01-04"]);
  assert.deepEqual(expandRRule("FREQ=MONTHLY;INTERVAL=3;BYDAY=-1MO", "2026-01-01", { limit: 3 }), ["2026-01-26", "2026-04-27", "2026-07-27"]);
});

test("expandRRule: time of day kept, UNTIL, COUNT counts from the start, from / to window", () => {
  assert.deepEqual(expandRRule("FREQ=DAILY;COUNT=3", "2026-03-28T09:30"), ["2026-03-28T09:30", "2026-03-29T09:30", "2026-03-30T09:30"]);
  assert.equal(expandRRule("FREQ=DAILY;UNTIL=20260305", "2026-03-01").length, 5);
  assert.deepEqual(expandRRule("FREQ=DAILY;UNTIL=20260302T090000Z", "2026-03-01T09:00"), ["2026-03-01T09:00", "2026-03-02T09:00"]);
  assert.deepEqual(expandRRule("FREQ=DAILY;UNTIL=20260302T080000Z", "2026-03-01T09:00"), ["2026-03-01T09:00"]);
  assert.deepEqual(expandRRule("FREQ=DAILY;COUNT=10", "2026-03-01", { from: "2026-03-08" }), ["2026-03-08", "2026-03-09", "2026-03-10"]);
  assert.deepEqual(expandRRule("FREQ=DAILY", "2026-03-01", { from: "2026-03-30", to: "2026-04-02" }), ["2026-03-30", "2026-03-31", "2026-04-01", "2026-04-02"]);
  assert.equal(expandRRule("FREQ=DAILY", "2026-03-01").length, 100, "default limit");
  assert.deepEqual(expandRRule("FREQ=DAILY;BYMONTH=2;BYDAY=SA", "2026-01-01", { limit: 2 }), ["2026-02-07", "2026-02-14"]);
  assert.deepEqual(expandRRule("FREQ=WEEKLY", "2026-03-04", { limit: 2 }), ["2026-03-04", "2026-03-11"], "the start's weekday");
});

// ---- describe ----
test("describeRRule: Turkish sentences", () => {
  assert.equal(describeRRule("FREQ=WEEKLY;INTERVAL=2;BYDAY=TU,TH;COUNT=10", "tr"), "Her 2 haftada bir Salı ve Perşembe, 10 kez");
  assert.equal(describeRRule("FREQ=DAILY", "tr"), "Her gün");
  assert.equal(describeRRule("FREQ=DAILY;INTERVAL=3", "tr"), "Her 3 günde bir");
  assert.equal(describeRRule("FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR", "tr"), "Hafta içi her gün");
  assert.equal(describeRRule("FREQ=MONTHLY;BYDAY=2TU", "tr"), "Her ayın 2. Salı günü");
  assert.equal(describeRRule("FREQ=MONTHLY;BYDAY=-1FR", "tr"), "Her ayın son Cuma günü");
  assert.equal(describeRRule("FREQ=MONTHLY;BYMONTHDAY=-1", "tr"), "Her ayın son günü");
  assert.equal(describeRRule("FREQ=MONTHLY;INTERVAL=3;BYMONTHDAY=15", "tr"), "Her 3 ayda bir, ayın 15. günü");
  assert.equal(describeRRule("FREQ=YEARLY", "tr", { dtstart: "2026-03-14" }), "Her yıl 14 Mart");
  assert.equal(describeRRule("FREQ=YEARLY;BYMONTH=3;BYDAY=2SU", "tr"), "Her yıl Mart ayının 2. Pazar günü");
  assert.equal(describeRRule("FREQ=WEEKLY;UNTIL=20261231", "tr", { dtstart: "2026-03-03" }), "Her hafta Salı, 31 Aralık 2026 tarihine kadar");
});

test("describeRRule: English, and other locales fall back to English", () => {
  assert.equal(describeRRule("FREQ=WEEKLY;INTERVAL=2;BYDAY=TU,TH;COUNT=10", "en"), "Every 2 weeks on Tuesday and Thursday, 10 times");
  assert.equal(describeRRule("FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR", "en-US"), "Every weekday");
  assert.equal(describeRRule("FREQ=MONTHLY;BYDAY=2TU", "en"), "Every month on the 2nd Tuesday");
  assert.equal(describeRRule("FREQ=MONTHLY;BYDAY=-1FR", "en"), "Every month on the last Friday");
  assert.equal(describeRRule("FREQ=MONTHLY;BYMONTHDAY=23", "en"), "Every month on the 23rd");
  assert.equal(describeRRule("FREQ=YEARLY", "en", { dtstart: "2026-03-14" }), "Every year on March 14");
  assert.equal(describeRRule("FREQ=DAILY;COUNT=1", "de"), "Every day, once");
});

test("weekdayOrdinal: n-th weekday of a date and whether it is the last", () => {
  assert.deepEqual(weekdayOrdinal("2026-03-10"), { day: "TU", n: 2, last: false });
  assert.deepEqual(weekdayOrdinal("2026-03-31"), { day: "TU", n: 5, last: true });
  assert.deepEqual(weekdayOrdinal("2026-03-27"), { day: "FR", n: 4, last: true });
});

// ---- the editor ----
const PRESET = (el) => [...el.querySelectorAll(".m-rrule-presets input")].find((x) => x.checked)?.closest("label")?.textContent;

test("RecurrenceEditor: presets write the rule, the sentence and the next dates follow", async () => {
  locale.set("tr");
  const v = signal("FREQ=WEEKLY;BYDAY=TU");
  const { el, dispose } = mount(() => h(RecurrenceEditor, { "bind:value": v, dtstart: "2026-03-10", previewFrom: "2026-03-10", locale: "tr", previewCount: 3, motion: false }));
  assert.equal(el.querySelector(".m-rrule").getAttribute("role"), "group");
  assert.equal(PRESET(el), "Her hafta Salı");
  assert.equal(el.querySelector(".m-rrule-sentence").textContent, "Her hafta Salı");
  assert.deepEqual([...el.querySelectorAll(".m-rrule-date")].map((x) => x.getAttribute("data-date")), ["2026-03-10", "2026-03-17", "2026-03-24"]);
  const labels = [...el.querySelectorAll(".m-rrule-presets label")].map((x) => x.textContent);
  assert.deepEqual(labels, ["Her gün", "Hafta içi her gün", "Her hafta Salı", "Her ayın 2. Salı günü", "Her yıl 10 Mart", "Özel…"]);
  const monthly = [...el.querySelectorAll(".m-rrule-presets input")][3];
  monthly.checked = true; fire(monthly, "change");
  assert.equal(v(), "FREQ=MONTHLY;BYDAY=2TU");
  assert.deepEqual([...el.querySelectorAll(".m-rrule-date")].map((x) => x.getAttribute("data-date")), ["2026-03-10", "2026-04-14", "2026-05-12"]);
  assert.ok(el.querySelector(".m-rrule-custom").hidden, "custom part closed for a preset");
  // a value from outside
  v.set("FREQ=DAILY;INTERVAL=2;COUNT=5");
  await tick();
  assert.equal(el.querySelector(".m-rrule-sentence").textContent, "Her 2 günde bir, 5 kez");
  assert.equal(el.querySelector(".m-rrule-custom").hidden, false, "not a preset: the custom part opens");
  dispose();
});

test("RecurrenceEditor: custom part — interval, frequency, weekday chips, month mode, ends", async () => {
  locale.set("tr");
  const v = signal("FREQ=WEEKLY;BYDAY=TU");
  const { el, dispose } = mount(() => h(RecurrenceEditor, { "bind:value": v, dtstart: "2026-03-10", locale: "tr", custom: true, motion: false }));
  const chips = [...el.querySelectorAll(".m-rrule-days input")];
  assert.equal(chips.length, 7);
  assert.equal(el.querySelector(".m-rrule-days label").textContent, "Pzt", "week starts on Monday in Turkish");
  chips[3].checked = true; fire(chips[3], "change");
  assert.equal(v(), "FREQ=WEEKLY;BYDAY=TU,TH");
  const interval = el.querySelector(".m-rrule-interval input") ?? el.querySelector("input.m-rrule-interval");
  interval.value = "2"; fire(interval, "input"); fire(interval, "change"); fire(interval, "blur");
  assert.equal(v(), "FREQ=WEEKLY;INTERVAL=2;BYDAY=TU,TH");
  // frequency: month → the day of the month, then the 2nd Tuesday
  [...el.querySelectorAll(".m-rrule-freq button")][2].click();
  assert.equal(v(), "FREQ=MONTHLY;INTERVAL=2;BYMONTHDAY=10");
  assert.ok(el.querySelector(".m-rrule-days").hidden);
  const modes = [...el.querySelectorAll(".m-rrule-mode input")];
  assert.deepEqual([...el.querySelectorAll(".m-rrule-mode label")].map((x) => x.textContent), ["Her ayın 10. günü", "Her ayın 2. Salı günü"]);
  modes[1].checked = true; fire(modes[1], "change");
  assert.equal(v(), "FREQ=MONTHLY;INTERVAL=2;BYDAY=2TU");
  // ends: after N times, then on a date
  const ends = [...el.querySelectorAll(".m-rrule-end button")];
  ends[1].click();
  assert.equal(v(), "FREQ=MONTHLY;INTERVAL=2;BYDAY=2TU;COUNT=10");
  assert.equal(el.querySelector(".m-rrule-count").hidden, false);
  ends[2].click();
  assert.equal(v(), "FREQ=MONTHLY;INTERVAL=2;BYDAY=2TU;UNTIL=20260610");
  assert.match(el.querySelector(".m-rrule-sentence").textContent, /10 Haziran 2026 tarihine kadar$/);
  ends[0].click();
  assert.equal(v(), "FREQ=MONTHLY;INTERVAL=2;BYDAY=2TU");
  dispose();
});

test("RecurrenceEditor: texts, own presets, describe, renderOccurrence, parts off, invalid rule, disabled", async () => {
  const v = signal("FREQ=NOPE");
  const { el, dispose } = mount(() => h(RecurrenceEditor, {
    "bind:value": v, dtstart: "2026-03-10T19:00", previewFrom: "2026-03-10", locale: "en", motion: false, ends: false,
    presets: ["daily", { value: "FREQ=WEEKLY;BYDAY=SA,SU", label: "Weekends" }],
    labels: { presets: "How often", invalid: "Bad rule", next: "Coming up" },
    renderOccurrence: (iso, i) => h("b", {}, `${i + 1}: ${iso}`),
  }));
  assert.equal(el.querySelector(".m-rrule-sentence").textContent, "Bad rule");
  assert.ok(el.querySelector(".m-rrule-sentence").classList.contains("is-invalid"));
  assert.equal(el.querySelector(".m-rrule-presets .m-rrule-label").textContent, "How often");
  assert.equal(el.querySelector(".m-rrule-ends"), null);
  assert.deepEqual([...el.querySelectorAll(".m-rrule-presets label")].map((x) => x.textContent), ["Every day", "Weekends"]);
  const wk = [...el.querySelectorAll(".m-rrule-presets input")][1];
  wk.checked = true; fire(wk, "change");
  assert.equal(v(), "FREQ=WEEKLY;BYDAY=SA,SU");
  assert.equal(el.querySelector(".m-rrule-date b").textContent, "1: 2026-03-14T19:00");
  assert.equal(el.querySelector(".m-rrule-preview .m-rrule-label").textContent, "Coming up");
  dispose();
  const d = mount(() => h(RecurrenceEditor, { value: "FREQ=DAILY", dtstart: "2026-03-10", sentence: false, previewCount: 0, describe: (r) => `rule ${r.freq}`, disabled: true }));
  assert.equal(d.el.querySelector(".m-rrule-sentence"), null);
  assert.ok(d.el.querySelector(".m-rrule-preview").hidden);
  assert.equal(d.el.querySelector(".m-rrule-presets label").textContent, "rule DAILY");
  assert.ok([...d.el.querySelectorAll(".m-rrule-presets input")].every((x) => x.disabled));
  d.dispose();
});

test("RecurrenceEditor: with motion the list is animated (no error), motion: false works without it", async () => {
  const v = signal("FREQ=DAILY");
  const { el, dispose } = mount(() => h(RecurrenceEditor, { "bind:value": v, dtstart: "2026-03-10", previewFrom: "2026-03-10", previewCount: 4, motion: { enter: "pop", exit: false, duration: 100 } }));
  v.set("FREQ=DAILY;INTERVAL=2");
  await tick(10);
  assert.deepEqual([...el.querySelectorAll(".m-rrule-date")].filter((x) => !x.hasAttribute("aria-hidden")).map((x) => x.getAttribute("data-date")),["2026-03-10", "2026-03-12", "2026-03-14", "2026-03-16"]);
  dispose();
});
