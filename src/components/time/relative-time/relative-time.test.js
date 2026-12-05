import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { RelativeTime, relativeParts, relativeClock } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
const BASE = new Date(2026, 5, 15, 12, 0).getTime(); // 15 June 2026 12:00, a fixed clock
const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR;
const tick = () => new Promise((r) => setTimeout(r, 0));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const text = (el) => el.querySelector("time").textContent.replace(/\s+/g, " ").trim();
// CountRoll draws the digits visibly and once more for screen readers: read the visible sentence
const shown = (el) => { const t = el.querySelector("time").cloneNode(true); for (const x of t.querySelectorAll(".m-sr-only")) x.remove(); return t.textContent.replace(/\s+/g, " ").trim(); };

test("relativeParts: the largest unit that fits, rounded, and when it changes next", () => {
  assert.deepEqual(relativeParts(-3 * MIN - 20000), { value: -3, unit: "minute", wait: 10000 }, "3 min 20 s ago: 4 min at 3 min 30 s");
  assert.deepEqual(relativeParts(-59 * MIN - 40000), { value: -1, unit: "hour", wait: 20000 }, "59 min 40 s rounds up into an hour");
  assert.deepEqual(relativeParts(-45000), { value: -45, unit: "second", wait: 500 });
  const f = relativeParts(2 * HOUR - MIN);
  assert.deepEqual([f.value, f.unit, f.wait], [2, "hour", 29 * MIN + 1], "in 1 h 59 min reads in 2 hours, 1 hour from 1 h 30 min");
  assert.equal(relativeParts(-6.6 * DAY).unit, "week", "6.6 days round to a week");
  assert.equal(relativeParts(-40 * DAY).unit, "month");
  assert.ok(Math.abs(relativeParts(-30.3 * DAY).wait - (30.436875 - 30.3) * DAY) <= 1, "weeks → a month: the next unit comes before week 5");
  assert.equal(relativeParts(-29 * DAY).wait, 6 * HOUR, "a long wait is capped (a sleeping computer, a changed clock)");
  assert.equal(relativeParts(-45 * DAY, "second", "day").value, -45);
  assert.equal(relativeParts(-20000, "minute").unit, "minute");
});

test("RelativeTime: a <time datetime> with the words and the full date as title; follows the clock", async () => {
  setReducedMotion(true);
  const now = signal(BASE);
  const m = mount(() => h(RelativeTime, { date: BASE - 3 * MIN, now: () => now(), locale: "en" }));
  const el = m.el.querySelector("time");
  assert.equal(el.getAttribute("datetime"), new Date(BASE - 3 * MIN).toISOString());
  assert.equal(shown(m.el), "3 minutes ago");
  assert.match(el.getAttribute("title"), /June 15, 2026/);
  now.set(BASE + 10 * MIN);
  await tick();
  assert.equal(shown(m.el), "13 minutes ago");
  now.set(BASE + DAY);
  await tick();
  assert.equal(shown(m.el), "yesterday", "numeric auto");
  now.set(BASE + 60 * DAY);
  await tick();
  assert.equal(text(m.el), "Jun 15, 2026", "past 30 days: an absolute date");
  assert.ok(el.classList.contains("is-absolute"));
  m.dispose();
  setReducedMotion(null);
});

test("RelativeTime: numeric always, short / narrow words, future, own threshold, own formats and text", async () => {
  setReducedMotion(true);
  const now = () => BASE;
  const m = mount(() => [
    h(RelativeTime, { date: BASE - DAY, now, locale: "en", numeric: "always" }),
    h(RelativeTime, { date: BASE + 2 * HOUR, now, locale: "en", format: "short" }),
    h(RelativeTime, { date: BASE - 2 * DAY, now, locale: "en", absoluteAfter: DAY, absoluteFormat: (d) => `on ${d.getDate()}/${d.getMonth() + 1}` }),
    h(RelativeTime, { date: BASE - 5 * MIN, now, locale: "en", tip: false, formatter: (d, n, p) => (p && p.unit === "minute" ? `${-p.value}m` : null) }),
    h(RelativeTime, { date: BASE - 70 * DAY, now, locale: "en", absoluteAfter: false, maxUnit: "day" }),
    h(RelativeTime, { date: "not a date", now, locale: "en" }),
  ]);
  const all = [...m.el.querySelectorAll("time")].map((t) => { const c = t.cloneNode(true); for (const x of c.querySelectorAll(".m-sr-only")) x.remove(); return c.textContent.trim(); });
  assert.deepEqual(all, ["1 day ago", "in 2 hr.", "on 13/6", "5m", "70 days ago", ""]);
  assert.equal(m.el.querySelectorAll("time")[3].getAttribute("title"), null, "tip false: no title");
  assert.equal(m.el.querySelectorAll("time")[5].getAttribute("datetime"), null);
  m.dispose();
  setReducedMotion(null);
});

test("RelativeTime: Turkish words come from Intl in the locale", () => {
  const m = mount(() => h(RelativeTime, { date: BASE - 3 * MIN, now: () => BASE, locale: "tr" }));
  assert.equal(shown(m.el), "3 dakika önce");
  m.dispose();
});

test("RelativeTime: ONE shared timer for every instance, gone with the last; paused while the tab is hidden", async () => {
  assert.deepEqual(relativeClock(), { jobs: 0, armed: false });
  const m = mount(() => [1, 2, 3, 4, 5].map((i) => h(RelativeTime, { date: Date.now() - i * MIN, locale: "en" })));
  await tick();
  assert.deepEqual(relativeClock(), { jobs: 5, armed: true }, "five texts, one timer");
  Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
  document.dispatchEvent(new globalThis.Event("visibilitychange"));
  assert.equal(relativeClock().armed, false, "hidden: nothing runs");
  Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
  document.dispatchEvent(new globalThis.Event("visibilitychange"));
  await tick();
  assert.equal(relativeClock().armed, true, "shown again: brought up to date and armed");
  m.dispose();
  assert.deepEqual(relativeClock(), { jobs: 0, armed: false });
});

test("RelativeTime motion: the number rolls within a unit; own motion gets from / to; false and tooltip", async () => {
  const now = signal(BASE), seen = [];
  const m = mount(() => [
    h(RelativeTime, { date: BASE - 3 * MIN, now: () => now(), locale: "en", motion: (el, from, to) => { seen.push([from, to]); } }),
    h(RelativeTime, { date: BASE - 3 * MIN, now: () => now(), locale: "en", motion: false }),
    h(RelativeTime, { date: BASE - 3 * MIN, now: () => now(), locale: "en", tip: "tooltip" }),
  ]);
  now.set(BASE + MIN);
  await tick();
  now.set(BASE + HOUR);
  await tick();
  assert.deepEqual(seen, [["3", "4"]], "a new unit (minutes → hour) is drawn, not rolled");
  const times = m.el.querySelectorAll("time");
  assert.equal(times[0].textContent.trim(), "1 hour ago");
  assert.equal(times[2].getAttribute("title"), null, "tooltip: no native title");
  assert.ok(times[2].querySelector(".m-roll"), "the default number is a CountRoll");
  assert.equal(times[0].querySelector(".m-roll"), null, "own motion: plain text it animates itself");
  m.dispose();
});

test("RelativeTime motion: switching between own motion and the rolling number keeps the number live", async () => {
  setReducedMotion(true);
  const now = signal(BASE), own = signal(true);
  const m = mount(() => h(RelativeTime, { date: BASE - 3 * MIN, now: () => now(), locale: "en", motion: () => (own() ? () => {} : true) }));
  assert.ok(m.el.querySelector(".m-reltime-own"));
  own.set(false);
  now.set(BASE + MIN);
  await tick();
  assert.ok(m.el.querySelector(".m-roll"), "back to the rolling number");
  assert.equal(shown(m.el), "4 minutes ago");
  m.dispose();
  setReducedMotion(null);
});
