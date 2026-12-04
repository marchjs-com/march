import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom, Event } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { TimeZoneConverter, wallTime, zoneOffset, zoneMidnight, isDst, formatOffset, cityOf } = await import("./index.ts");

const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const key = (el, k, more = {}) => { const e = new Event("keydown", { bubbles: true, cancelable: true }); Object.assign(e, { key: k, shiftKey: false, ...more }); el.dispatchEvent(e); return e; };

// 26 Nov 2026 12:00 in Istanbul (UTC+3) = 09:00 UTC
const NOON = Date.UTC(2026, 10, 26, 9, 0);

test("tz: wall time, offsets with summer time, local midnight, names (Intl only)", () => {
  assert.deepEqual(wallTime("Europe/Istanbul", NOON), { y: 2026, m: 11, d: 26, hh: 12, mm: 0, ss: 0 });
  assert.equal(zoneOffset("Europe/Istanbul", NOON), 180);
  assert.equal(zoneOffset("America/New_York", NOON), -300, "winter");
  assert.equal(zoneOffset("America/New_York", Date.UTC(2026, 6, 1)), -240, "summer");
  assert.equal(zoneOffset("Asia/Kolkata", NOON), 330);
  assert.equal(zoneMidnight("Europe/Istanbul", NOON), Date.UTC(2026, 10, 25, 21, 0));
  // the day summer time starts in New York (8 Mar 2026): midnight is still at 05:00 UTC
  assert.equal(zoneMidnight("America/New_York", Date.UTC(2026, 2, 8, 18)), Date.UTC(2026, 2, 8, 5));
  assert.equal(isDst("Europe/London", Date.UTC(2026, 6, 1)), true);
  assert.equal(isDst("Europe/London", NOON), false);
  assert.equal(isDst("Europe/Istanbul", Date.UTC(2026, 6, 1)), false, "no summer time");
  assert.equal(formatOffset(-210), "UTC−3:30");
  assert.equal(formatOffset(0), "UTC");
  assert.equal(cityOf("America/Argentina/Buenos_Aires"), "Buenos Aires");
});

test("TimeZoneConverter: rows, local times, offset / difference / +1 day badges, ruler cells", () => {
  locale.set("tr");
  const { el, dispose } = mount(() => h(TimeZoneConverter, { instant: Date.UTC(2026, 10, 26, 20, 0), zones: ["Europe/Istanbul", "Asia/Tokyo", "America/New_York"], locale: "tr", motion: false }));
  const rows = [...el.querySelectorAll(".m-tzc-row")];
  assert.equal(rows.length, 3);
  assert.equal(el.querySelector(".m-tzc").getAttribute("role"), "group");
  assert.equal(el.querySelector(".m-tzc-rows").getAttribute("aria-label"), "Saat dilimleri");
  assert.deepEqual(rows.map((r) => r.querySelector(".m-tzc-city").textContent), ["İstanbul", "Tokyo", "New York"]);
  assert.deepEqual(rows.map((r) => r.querySelector(".m-tzc-time").textContent), ["23:00", "05:00", "15:00"]);
  assert.ok(rows[0].classList.contains("is-home"));
  assert.ok(rows[0].querySelector(".m-tzc-home"));
  assert.equal(rows[1].querySelector(".m-tzc-offset").textContent, "UTC+9");
  assert.equal(rows[1].querySelector(".m-tzc-diff").textContent, "+6 sa");
  assert.equal(rows[2].querySelector(".m-tzc-diff").textContent, "−8 sa");
  assert.equal(rows[1].querySelector(".m-tzc-shift").textContent, "+1 gün", "Tokyo is already on the next day");
  assert.equal(rows[2].querySelector(".m-tzc-shift"), null);
  // the ruler: 24 cells from Istanbul's midnight; Tokyo's day changes at its own midnight
  const cells = rows[1].querySelectorAll(".m-tzc-hour");
  assert.equal(cells.length, 24);
  assert.equal(cells[0].querySelector(".m-tzc-num").textContent, "6");
  assert.ok(rows[1].querySelectorAll(".m-tzc-hour")[18].classList.contains("is-midnight"));
  assert.ok(rows[0].querySelectorAll(".m-tzc-hour")[10].classList.contains("is-work"));
  assert.ok(rows[0].querySelectorAll(".m-tzc-hour")[2].classList.contains("is-night"));
  dispose();
});

test("TimeZoneConverter: keyboard cursor (bind:instant), slider ARIA, day buttons", async () => {
  locale.set("tr");
  const at = signal(NOON);
  const seen = [];
  const { el, dispose } = mount(() => h(TimeZoneConverter, { "bind:instant": at, onChange: (ms) => seen.push(ms), zones: ["Europe/Istanbul", "Europe/London"], locale: "tr", motion: false }));
  const hd = el.querySelector("[role=slider]");
  assert.equal(hd.getAttribute("tabindex"), "0");
  assert.equal(hd.textContent, "12:00");
  assert.match(hd.getAttribute("aria-valuetext"), /^12:00, 26 Kasım Perşembe/);
  key(hd, "ArrowRight");
  assert.equal(at(), NOON + 15 * 60000);
  key(hd, "ArrowRight", { shiftKey: true });
  assert.equal(at(), NOON + 75 * 60000);
  key(hd, "ArrowUp");
  assert.equal(at(), NOON + 135 * 60000);
  key(hd, "Home");
  assert.equal(at(), Date.UTC(2026, 10, 25, 21, 0));
  key(hd, "End");
  assert.equal(el.querySelector(".m-tzc-row .m-tzc-time").textContent, "23:45");
  assert.equal(seen.length, 5);
  // the day bar: next day keeps the time
  el.querySelectorAll(".m-tzc-nav .m-period-nav-arrow")[1].click();
  assert.equal(el.querySelector(".m-tzc-row .m-tzc-date").textContent.includes("27"), true);
  // from outside
  at.set(Date.UTC(2026, 6, 1, 9));
  await tick();
  assert.equal(el.querySelectorAll(".m-tzc-row")[1].querySelector(".m-tzc-dst").textContent, "Yaz saati");
  dispose();
});

test("TimeZoneConverter: remove, move, add through the search (bind:zones)", async () => {
  locale.set("en");
  const zs = signal(["Europe/Istanbul", "Europe/London", "Asia/Tokyo"]);
  const { el, dispose } = mount(() => h(TimeZoneConverter, { instant: NOON, "bind:zones": zs, locale: "en", motion: false }));
  const cities = () => [...el.querySelectorAll(".m-tzc-row .m-tzc-city")].map((x) => x.textContent);
  assert.deepEqual(cities(), ["Istanbul", "London", "Tokyo"]);
  el.querySelectorAll(".m-tzc-row")[1].querySelector(".m-row-tool-down").click();
  assert.deepEqual(zs(), ["Europe/Istanbul", "Asia/Tokyo", "Europe/London"]);
  assert.deepEqual(cities(), ["Istanbul", "Tokyo", "London"]);
  el.querySelectorAll(".m-tzc-row")[2].querySelector(".m-row-tool-remove").click();
  assert.deepEqual(zs(), ["Europe/Istanbul", "Asia/Tokyo"]);
  // add: the search lists Intl's zones by city
  const input = el.querySelector(".m-tzc-add input");
  input.value = "Kolkata"; input.dispatchEvent(new Event("input", { bubbles: true }));
  await tick();
  const opts = [...document.querySelectorAll("[role=option]")];
  const opt = opts.find((o) => o.textContent.includes("Kolkata"));
  assert.ok(opt, `Kolkata is offered (${opts.length} options: ${opts.slice(0, 3).map((o) => o.textContent).join(" | ")})`);
  opt.click();
  await tick();
  assert.deepEqual(zs().slice(0, 2), ["Europe/Istanbul", "Asia/Tokyo"]);
  assert.match(zs()[2], /^Asia\/(Kolkata|Calcutta)$/, "Intl's id (old engines: Calcutta), shown as Kolkata");
  assert.equal(cities()[2], "Kolkata");
  assert.equal(el.querySelectorAll(".m-tzc-row")[2].querySelector(".m-tzc-diff").textContent, "+2:30 h");
  // a list from outside
  zs.set(["America/New_York"]);
  await tick();
  assert.deepEqual(cities(), ["New York"]);
  assert.ok(el.querySelector(".m-row-tool-remove").disabled, "the last zone stays");
  dispose();
});

test("TimeZoneConverter: texts, own city names, parts off, not editable, motion on", async () => {
  const at = signal(NOON);
  const { el, dispose } = mount(() => h(TimeZoneConverter, {
    "bind:instant": at, zones: ["Europe/Istanbul", "Asia/Tokyo"], home: "Asia/Tokyo", editable: false, nav: false, workHours: false, dayHours: false,
    cityName: (z) => z.toUpperCase(), labels: { cursor: "Saat imleci", group: "Dünya saatleri", dayShift: (d) => `${d} gün`, difference: (m) => `${m / 60}h` },
    motion: { glide: 120, enter: "pop" }, color: "brand-blue", hour12: true,
  }));
  assert.equal(el.querySelector(".m-tzc-nav"), null);
  assert.equal(el.querySelector(".m-tzc-add"), null);
  assert.equal(el.querySelector(".m-row-tools"), null);
  assert.equal(el.querySelector(".m-tzc-hour.is-work"), null);
  assert.equal(el.querySelector(".m-tzc-hour.is-night"), null);
  assert.equal(el.querySelector("[role=slider]").getAttribute("aria-label"), "Saat imleci");
  assert.equal(el.querySelector(".m-tzc").getAttribute("aria-label"), "Dünya saatleri");
  assert.equal(el.querySelector(".m-tzc").getAttribute("data-m-color"), "brand-blue");
  const rows = [...el.querySelectorAll(".m-tzc-row")];
  assert.equal(rows[0].querySelector(".m-tzc-city").textContent, "EUROPE/ISTANBUL");
  assert.ok(rows[1].classList.contains("is-home"));
  assert.equal(rows[0].querySelector(".m-tzc-diff").textContent, "-6h");
  assert.match(rows[0].querySelector(".m-tzc-time").textContent, /PM|ÖS/);
  key(el.querySelector("[role=slider]"), "ArrowLeft");
  await tick(5);
  assert.equal(at(), NOON - 15 * 60000);
  dispose();
});
