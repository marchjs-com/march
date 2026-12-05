import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom, Event } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { TimeZonePicker, zoneOptions } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
locale.set("en");
// a fixed instant: 15 June 2026 09:00 UTC (summer time in Europe and America)
const AT = Date.UTC(2026, 5, 15, 9, 0);
const NOW = () => AT;
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const fire = (el, type, init = {}) => { const e = new Event(type, { bubbles: true, cancelable: true, ...init }); el.dispatchEvent(e); return e; };
const type = (el, v) => { el.value = v; fire(el, "input"); };
const options = () => [...document.querySelectorAll("[role=option]")];
const cities = () => options().map((o) => o.querySelector(".m-tzp-city")?.textContent);
// the picker builds its list (and loads its search table) the first time it is used
const wake = async (el) => { fire(el.querySelector(".m-tzp"), "focusin"); await tick(5); };

test("zoneOptions: recent first, then by region and city; offset and local time at the instant", async () => {
  const z = ["America/New_York", "Europe/Istanbul", "Asia/Tokyo", "Europe/Berlin", "UTC"];
  const rows = zoneOptions({ zones: z, recent: ["Asia/Tokyo"], ms: AT, locale: "en", hour12: false });
  assert.deepEqual(rows.map((r) => r.value), ["Asia/Tokyo", "Europe/Berlin", "Europe/Istanbul", "America/New_York", "UTC"]);
  assert.deepEqual(rows.map((r) => r.group), ["Recent", "Europe", "Europe", "America", "Other"]);
  const ist = rows.find((r) => r.value === "Europe/Istanbul");
  assert.equal(ist.offsetText, "UTC+3");
  assert.equal(ist.time, "12:00");
  assert.equal(rows.find((r) => r.value === "America/New_York").offsetText, "UTC−4", "summer time from Intl");
  assert.match(ist.hint, /utc\+3 gmt\+3 \+3 \+03 \+03:00 \+0300/);
});

test("TimeZonePicker: a combobox of every zone with city, offset and time; a pick writes the zone and becomes recent", async () => {
  const v = signal(null), picked = [];
  const m = mount(() => h(TimeZonePicker, { value: v, setValue: (x) => v.set(x), now: NOW, locale: "en", remember: false, hour12: false, onPick: (z) => picked.push(z) }));
  const input = m.el.querySelector("[role=combobox]");
  assert.equal(input.getAttribute("placeholder"), "Search a city, country or UTC offset");
  await wake(m.el);
  type(input, "tokyo");
  assert.deepEqual(cities(), ["Tokyo"]);
  const row = options()[0];
  assert.equal(row.querySelector(".m-tzp-off").textContent, "UTC+9");
  assert.equal(row.querySelector(".m-tzp-time").textContent, "18:00");
  row.click();
  await tick();
  assert.equal(v(), "Asia/Tokyo");
  assert.deepEqual(picked, ["Asia/Tokyo"]);
  assert.equal(input.value, "Tokyo");
  assert.equal(m.el.querySelector(".m-tzp-now").textContent, "UTC+9 · 18:00", "the zone's offset and time at the field's end");
  type(input, "");
  const first = options()[0];
  assert.equal(first.querySelector(".m-tzp-city").textContent, "Tokyo", "recent picks come first");
  m.dispose();
});

test("TimeZonePicker search: country (after the table loads), abbreviation and offset", async () => {
  const m = mount(() => h(TimeZonePicker, { now: NOW, locale: "en", remember: false }));
  const input = m.el.querySelector("[role=combobox]");
  await wake(m.el);
  type(input, "germany");
  assert.deepEqual(cities(), ["Berlin", "Busingen"]);
  assert.equal(options()[0].querySelector(".m-tzp-country").textContent, "Germany");
  assert.equal(options()[0].querySelector(".m-tzp-flag").textContent, "🇩🇪");
  type(input, "TRT");
  assert.deepEqual(cities(), ["Istanbul"]);
  type(input, "gmt+5:45");
  assert.deepEqual(cities(), ["Kathmandu"]);
  type(input, "-02:30");
  assert.deepEqual(cities(), ["St Johns"], "Newfoundland on summer time in June: ASCII minus typed, UTC−2:30");
  m.dispose();
});

test("TimeZonePicker: Detect takes the device's zone (or the hook's); recent picks are remembered; own labels; readonly", async () => {
  const store = new Map();
  globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) };
  const v = signal(null);
  const m = mount(() => h(TimeZonePicker, { value: v, setValue: (x) => v.set(x), now: NOW, locale: "en", detect: () => "Europe/Istanbul", labels: { detect: "Where am I" } }));
  const btn = m.el.querySelector(".m-tzp-detect");
  assert.equal(btn.getAttribute("aria-label"), "Where am I");
  btn.click();
  await tick();
  assert.equal(v(), "Europe/Istanbul");
  assert.deepEqual(JSON.parse(store.get("m.time-zone-picker")), ["Europe/Istanbul"]);
  m.dispose();
  const n = mount(() => h(TimeZonePicker, { now: NOW, locale: "en", detect: false }));
  assert.equal(n.el.querySelector(".m-tzp-detect"), null, "detect false: no button");
  await wake(n.el);
  type(n.el.querySelector("[role=combobox]"), "");
  assert.equal(options()[0].querySelector(".m-tzp-city").textContent, "Istanbul", "remembered on this device");
  n.dispose();
  const r = signal(null);
  const o = mount(() => h(TimeZonePicker, { value: r, setValue: (x) => r.set(x), readonly: true, now: NOW, locale: "en", remember: false, detect: () => "Asia/Tokyo" }));
  o.el.querySelector(".m-tzp-detect").click();
  assert.equal(r(), null, "readonly: nothing is chosen");
  o.dispose();
  delete globalThis.localStorage;
});

test("TimeZonePicker: Turkish names, own zone list, own row and city names", async () => {
  locale.set("tr");
  const m = mount(() => h(TimeZonePicker, { now: NOW, remember: false, zones: ["Europe/Istanbul", "Europe/London", "Asia/Tokyo"],
    renderZone: (o) => `${o.flag ? "*" : ""}${o.label} ${o.offsetText}` }));
  const input = m.el.querySelector("[role=combobox]");
  assert.equal(input.getAttribute("placeholder"), "Şehir, ülke ya da UTC farkı arayın");
  await wake(m.el);
  type(input, "almanya");
  assert.equal(options().length, 0, "only the zones given");
  type(input, "birleşik krallık");
  assert.deepEqual(options().map((o) => o.textContent), ["*Londra UTC+1"]);
  m.dispose();
  locale.set("en");
});
