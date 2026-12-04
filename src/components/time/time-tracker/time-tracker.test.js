import { test, mock } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal, setLocale } = await import("../../../index.ts");
const { TimeTracker } = await import("./index.ts");
const { toast } = await import("../../overlays/toast/index.ts");

setLocale("en");
const mount = (view) => { const el = document.createElement("div"); document.body.appendChild(el); return [el, render(view, el)]; };
const NOW = new Date(2026, 10, 25, 10, 0, 0).getTime();
const H = 3600000;
const seed = () => [
  { id: "a", description: "Design review", project: "hadi", start: NOW - 2 * H, end: NOW - H },
  { id: "b", description: "Mail", project: null, start: NOW - 24 * H, end: NOW - 24 * H + 30 * 60000 },
];
const projects = [{ id: "hadi", name: "HADİ", color: "brand-orange" }, { id: "site", name: "Site" }];
const flush = () => new Promise((r) => setImmediate(r));

test("TimeTracker: entries grouped by day with totals, week bars, project dots", () => {
  mock.timers.enable({ apis: ["Date"], now: NOW });
  try {
    const [el, dispose] = mount(() => h(TimeTracker, { entries: seed(), projects, motion: false, firstDay: 1 }));
    const groups = el.querySelectorAll(".m-time-tracker-group");
    assert.equal(groups.length, 2);
    assert.equal(groups[0].getAttribute("aria-label"), "Today");
    assert.equal(groups[0].querySelector(".m-time-tracker-group-total").textContent, "1:00:00");
    assert.equal(groups[1].getAttribute("aria-label"), "Yesterday");
    assert.equal(groups[1].querySelector(".m-time-tracker-group-total").textContent, "30:00");
    const days = el.querySelectorAll(".m-time-tracker-day");
    assert.equal(days.length, 7);
    assert.equal(days[2].getAttribute("aria-label"), "Wed: 1 h 0 min"); // 25 Nov 2026 is a Wednesday
    assert.ok(days[2].classList.contains("is-today"));
    assert.equal(el.querySelector(".m-time-tracker-week-total").textContent, "1:30:00");
    const dot = groups[0].querySelector(".m-time-tracker-dot");
    assert.equal(dot.getAttribute("aria-label"), "HADİ");
    assert.equal(groups[0].querySelector(".m-time-tracker-entry").getAttribute("data-m-color"), "brand-orange");
    assert.equal(el.querySelector(".m-time-tracker-elapsed").getAttribute("role"), "timer");
    dispose();
  } finally { mock.timers.reset(); }
});

test("TimeTracker: start runs a live entry, stop ends it; bind:entries and onChange get plain JSON", () => {
  mock.timers.enable({ apis: ["setTimeout", "Date"], now: NOW });
  try {
    const entries = signal([]), changes = [];
    const [el, dispose] = mount(() => h(TimeTracker, { entries, setEntries: (v) => entries.set(v), onChange: (v) => changes.push(v.length), projects, motion: false, newId: () => "n1" }));
    const input = el.querySelector(".m-time-tracker-input");
    input.value = "Kanban"; input.dispatchEvent(new Event("input", { bubbles: true }));
    el.querySelector(".m-time-tracker-go").click();
    assert.equal(entries().length, 1);
    assert.equal(entries()[0].end, null);
    assert.equal(entries()[0].description, "Kanban");
    assert.equal(el.querySelector(".m-time-tracker-go").textContent, "Stop");
    mock.timers.tick(65000);
    assert.equal(el.querySelector(".m-time-tracker-elapsed").textContent, "01:05");
    assert.equal(el.querySelector(".m-live-status").textContent, "Tracking started");
    el.querySelector(".m-time-tracker-go").click();
    assert.equal(entries()[0].end, NOW + 65000);
    assert.deepEqual(JSON.parse(JSON.stringify(entries())), entries());
    assert.ok(changes.length >= 2);
    assert.equal(el.querySelector(".m-time-tracker-go").textContent, "Start");
    dispose();
  } finally { mock.timers.reset(); }
});

test("TimeTracker: edit description and times in place, manual add, delete with undo", async () => {
  mock.timers.enable({ apis: ["Date"], now: NOW });
  try {
    const entries = signal(seed());
    const [el, dispose] = mount(() => h(TimeTracker, { entries, setEntries: (v) => entries.set(v), motion: false, newId: () => "m1", manualMinutes: 45 }));
    const row = el.querySelector('[data-entry="a"]');
    const desc = row.querySelector("input.m-time-tracker-desc");
    desc.value = "Design review 2"; desc.dispatchEvent(new Event("input", { bubbles: true }));
    assert.equal(entries().find((e) => e.id === "a").description, "Design review 2");
    const from = row.querySelector(".m-time-tracker-from input") ?? row.querySelector("input.m-time-tracker-from") ?? row.querySelectorAll("input")[1];
    from.value = "07:30"; from.dispatchEvent(new Event("input", { bubbles: true }));
    assert.equal(entries().find((e) => e.id === "a").start, new Date(2026, 10, 25, 7, 30).getTime());
    el.querySelector(".m-time-tracker-add").click();
    const m = entries().find((e) => e.id === "m1");
    assert.equal(m.end - m.start, 45 * 60000);
    toast.clear();
    el.querySelector('[data-entry="a"] .m-time-tracker-delete').click();
    assert.equal(entries().some((e) => e.id === "a"), false);
    const t = toast.list().at(-1);
    assert.equal(t.message, "Entry deleted");
    t.action.run();
    assert.equal(entries().some((e) => e.id === "a"), true);
    toast.clear();
    await flush();
    dispose();
  } finally { mock.timers.reset(); }
});

test("TimeTracker: own texts, no week, no manual add, undo off, motion off", () => {
  mock.timers.enable({ apis: ["Date"], now: NOW });
  try {
    const entries = signal(seed());
    const [el, dispose] = mount(() => h(TimeTracker, { entries, setEntries: (v) => entries.set(v), week: false, manual: false, undo: false, motion: false,
      labels: { start: "Başlat", today: "Bugün", placeholder: "Ne üzerinde çalışıyorsun?", empty: "Henüz kayıt yok" } }));
    assert.equal(el.querySelector(".m-time-tracker-week"), null);
    assert.equal(el.querySelector(".m-time-tracker-add"), null);
    assert.equal(el.querySelector(".m-time-tracker-go").textContent, "Başlat");
    assert.equal(el.querySelector(".m-time-tracker-group").getAttribute("aria-label"), "Bugün");
    assert.equal(el.querySelector(".m-time-tracker-input").getAttribute("placeholder"), "Ne üzerinde çalışıyorsun?");
    toast.clear();
    el.querySelector('[data-entry="a"] .m-time-tracker-delete').click();
    el.querySelector('[data-entry="b"] .m-time-tracker-delete').click();
    assert.equal(toast.list().length, 0);
    assert.ok(el.textContent.includes("Henüz kayıt yok"));
    dispose();
  } finally { mock.timers.reset(); }
});
