import { test, mock } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render } = await import("../../../index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { Countdown, splitTime, targetTime } = await import("./index.ts");
locale.set("en");
const mountD = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const T0 = Date.parse("2026-12-01T12:00:00+03:00");
const D = 864e5, H = 36e5, M = 6e4, S = 1e3;
const faces = (el) => [...el.querySelectorAll(".m-cd-unit")].map((u) => u.querySelector(".m-cd-top .m-cd-face, .m-cd-num, .m-roll-vis")?.textContent);

test("Countdown: splitTime rounds up to the smallest unit and moves missing units down; targetTime reads ISO with offset", () => {
  assert.deepEqual(splitTime(D + 2 * H + 3 * M + 3500), { days: 1, hours: 2, minutes: 3, seconds: 4 });
  assert.deepEqual(splitTime(D + 2 * H + 30 * S, ["hours", "minutes"]), { days: 0, hours: 26, minutes: 1, seconds: 0 });
  assert.equal(targetTime("2026-12-01T12:00:00+03:00"), T0);
  assert.equal(targetTime(new Date(T0)), T0);
  assert.ok(Number.isNaN(targetTime(null)));
});

test("Countdown: role timer with a full name, flip cards with two digits, unit words, separators", () => {
  const m = mountD(() => h(Countdown, { to: T0 + D + 2 * H + 3 * M + 4 * S, now: () => T0 }));
  const root = m.el.querySelector(".m-cd");
  assert.equal(root.getAttribute("role"), "timer");
  assert.equal(root.getAttribute("aria-label"), "Time left: 1 day, 2 hours, 3 minutes, 4 seconds");
  assert.ok(root.classList.contains("m-cd-flip"));
  assert.deepEqual(faces(root), ["01", "02", "03", "04"]);
  assert.deepEqual([...root.querySelectorAll(".m-cd-label")].map((l) => l.textContent), ["day", "hours", "minutes", "seconds"]);
  assert.equal(root.querySelectorAll(".m-cd-sep").length, 3);
  assert.equal(root.querySelector(".m-cd-units").getAttribute("aria-hidden"), "true");
  assert.equal(root.querySelector("[aria-live]").textContent, "1 day, 2 hours, 3 minutes");
  m.dispose();
});

test("Countdown: leading zero units collapse (collapse false keeps them); units, labels, separator and format replaced", () => {
  const a = mountD(() => [
    h(Countdown, { to: T0 + 5 * M + 12 * S, now: () => T0, class: "a" }),
    h(Countdown, { to: T0 + 5 * M + 12 * S, now: () => T0, collapse: false, class: "b" }),
    h(Countdown, { to: T0 + D + 2 * H, now: () => T0, units: ["hours", "minutes"], variant: "plain", separator: false, class: "c",
      labels: { hours: "sa", minutes: (n) => (n === 1 ? "dk!" : "dk"), name: "Kapılara" }, format: (n) => `<${n}>` }),
  ]);
  assert.deepEqual(faces(a.el.querySelector(".a")), ["05", "12"]);
  assert.equal(faces(a.el.querySelector(".b")).length, 4);
  const c = a.el.querySelector(".c");
  assert.deepEqual(faces(c), ["<26>", "<0>"]);
  assert.deepEqual([...c.querySelectorAll(".m-cd-label")].map((l) => l.textContent), ["sa", "dk"]);
  assert.equal(c.querySelector(".m-cd-sep"), null);
  assert.ok(c.getAttribute("aria-label").startsWith("Kapılara: "));
  a.dispose();
});

test("Countdown: ticks with the clock; the live region changes only when the minute does", () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    let now = T0;
    const m = mountD(() => h(Countdown, { to: T0 + 2 * M + 2 * S, now: () => now, motion: false }));
    const live = m.el.querySelector("[aria-live]");
    assert.equal(live.textContent, "2 minutes");
    now += S; mock.timers.tick(1100);
    assert.deepEqual(faces(m.el), ["02", "01"]);
    assert.equal(live.textContent, "2 minutes");
    now += 2 * S; mock.timers.tick(2100);
    assert.deepEqual(faces(m.el), ["01", "59"]);
    assert.equal(live.textContent, "1 minute");
    m.dispose();
  } finally { mock.timers.reset(); }
});

test("Countdown: the end swaps in the end slot, onEnd fires once; end false keeps the zeros; own end node", () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    let now = T0, ends = 0;
    const m = mountD(() => [
      h(Countdown, { to: T0 + 2 * S, now: () => now, onEnd: () => ends++, motion: { end: false }, class: "a" }),
      h(Countdown, { to: T0 - S, now: () => now, end: false, class: "b" }),
      h(Countdown, { to: T0 - S, now: () => now, end: () => h("b", { class: "mine" }, "Kapılar açık"), labels: { ended: "Başladı" }, class: "c" }),
    ]);
    const a = m.el.querySelector(".a");
    assert.equal(a.querySelector(".m-cd-end"), null);
    now += 2 * S; mock.timers.tick(2100);
    assert.ok(a.classList.contains("is-ended"));
    assert.equal(a.querySelector(".m-cd-end-text").textContent, "It's time!");
    assert.equal(a.getAttribute("aria-label"), "Time left: It's time!");
    assert.equal(ends, 1);
    now += 5 * S; mock.timers.tick(5000);
    assert.equal(ends, 1);
    const b = m.el.querySelector(".b");
    assert.equal(b.querySelector(".m-cd-end"), null);
    assert.deepEqual(faces(b), ["00"]);
    const c = m.el.querySelector(".c");
    assert.equal(c.querySelector(".m-cd-end .mine").textContent, "Kapılar açık");
    assert.equal(c.querySelector("[aria-live]").textContent, "Başladı");
    m.dispose();
  } finally { mock.timers.reset(); }
});

test("Countdown: roll and ring variants compose CountRoll and ProgressRing; Turkish unit words", () => {
  locale.set("tr");
  try {
    const m = mountD(() => [
      h(Countdown, { to: T0 + 3 * H + 4 * M, now: () => T0, variant: "roll", class: "a" }),
      h(Countdown, { to: T0 + 3 * D + 4 * H, now: () => T0, variant: "ring", size: "lg", units: ["days", "hours"], class: "b" }),
    ]);
    const a = m.el.querySelector(".a");
    assert.equal(a.querySelectorAll(".m-roll").length, 3);
    assert.equal(a.querySelector(".m-cd-hours .m-roll-vis").textContent, "03");
    assert.deepEqual([...a.querySelectorAll(".m-cd-label")].map((l) => l.textContent), ["saat", "dakika", "saniye"]);
    assert.equal(a.getAttribute("aria-label"), "Kalan süre: 3 saat, 4 dakika, 0 saniye");
    const b = m.el.querySelector(".b");
    const rings = b.querySelectorAll("svg.m-ring");
    assert.equal(rings.length, 2);
    assert.equal(rings[0].getAttribute("width"), "96");
    assert.equal(rings[1].querySelector(".m-ring-text").textContent, "04");
    assert.equal(b.querySelector(".m-cd-sep"), null);
    m.dispose();
  } finally { locale.set("en"); }
});

test("Countdown: stops while the page is hidden and catches up on return", () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  let state = "visible";
  const desc = Object.getOwnPropertyDescriptor(document, "visibilityState");
  Object.defineProperty(document, "visibilityState", { configurable: true, get: () => state });
  try {
    let now = T0;
    const m = mountD(() => h(Countdown, { to: T0 + 30 * S, now: () => now, motion: false }));
    state = "hidden"; document.dispatchEvent(new globalThis.Event("visibilitychange"));
    now += 10 * S; mock.timers.tick(10000);
    assert.deepEqual(faces(m.el), ["30"]);
    state = "visible"; document.dispatchEvent(new globalThis.Event("visibilitychange"));
    assert.deepEqual(faces(m.el), ["20"]);
    m.dispose();
  } finally {
    mock.timers.reset();
    if (desc) Object.defineProperty(document, "visibilityState", desc); else delete document.visibilityState;
  }
});
