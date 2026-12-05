import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { RateLimitNotice } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
const { rateLimit, disposeRateLimit } = await import("../../../managers/rate/index.ts");
locale.set("en");
const tick = () => new Promise((r) => setTimeout(r, 0));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
// a fixed test clock that reads a signal: moving it moves the countdown at once (never the machine's time)
const T0 = new Date(2026, 5, 15, 12, 0).getTime();

test("RateLimitNotice: counts down from retryAfter, holds the action (disabled + described), clears with onReady and an announcement", async () => {
  setReducedMotion(true);
  const clock = signal(T0), retry = signal(42), log = [];
  const m = mount(() => h(RateLimitNotice, { retryAfter: retry, now: clock, onReady: () => log.push("ready") },
    h("button", { class: "send", type: "submit" }, "Sign in")));
  await tick();
  const root = m.el.querySelector(".m-rate");
  assert.ok(root.classList.contains("m-rate-inline") && root.classList.contains("m-rate-warn") && root.classList.contains("is-waiting"));
  const text = root.querySelector(".m-rate-text");
  assert.equal(text.textContent, "Too many attempts. Try again in 0:42");
  assert.ok(root.querySelector(".m-rate-ring svg"), "a ring runs down");
  const btn = root.querySelector(".send");
  assert.equal(btn.disabled, true);
  assert.equal(btn.getAttribute("aria-describedby"), text.id);
  assert.equal(root.querySelector(".m-rate-said").textContent, "Too many attempts. Try again in 0:42", "said once (polite)");
  assert.equal(root.querySelector(".m-rate-said").getAttribute("aria-live"), "polite");
  clock.set(T0 + 1500);
  await tick();
  assert.equal(text.textContent, "Too many attempts. Try again in 0:41");
  assert.equal(root.querySelector(".m-rate-said").textContent, "Too many attempts. Try again in 0:42", "not every second");
  clock.set(T0 + 42_000);
  await tick();
  assert.deepEqual(log, ["ready"]);
  assert.equal(btn.disabled, false);
  assert.equal(btn.hasAttribute("aria-describedby"), false);
  assert.equal(root.querySelector(".m-rate-notice").hidden, true);
  assert.equal(root.querySelector(".m-rate-said").textContent, "You can try again now.");
  assert.ok(!root.classList.contains("is-waiting"));
  // a new wait: a Date that ends 90 s from now
  retry.set(new Date(T0 + 42_000 + 90_000));
  await tick();
  assert.equal(text.textContent, "Too many attempts. Try again in 1:30");
  m.dispose();
  setReducedMotion(null);
});

test("RateLimitNotice: banner look with a bar, tone, own labels, own motion and no guard", async () => {
  const clock = signal(T0), played = [];
  const m = mount(() => h(RateLimitNotice, { retryAfter: 5, now: () => new Date(clock()), look: "banner", tone: "danger", guard: false,
    labels: { message: (time, s) => `Bekleyin: ${time} (${s})`, title: "Çok fazla deneme", ready: "Hazır" },
    motion: (el, shown) => { played.push(shown); } }, h("button", { class: "go" }, "Go")));
  await tick();
  const root = m.el.querySelector(".m-rate");
  assert.ok(root.classList.contains("m-rate-banner") && root.classList.contains("m-rate-danger"));
  const alert = root.querySelector(".m-alert");
  assert.equal(alert.getAttribute("role"), "note", "the ticking text is not a live alert");
  assert.equal(alert.querySelector(".m-alert-title").textContent, "Çok fazla deneme");
  assert.ok(root.querySelector(".m-rate-bar"), "a bar in the banner");
  assert.equal(root.querySelector(".m-rate-text").textContent, "Bekleyin: 0:05 (5)");
  assert.equal(root.querySelector(".go").disabled, false, "guard false leaves the action alone");
  clock.set(T0 + 5000);
  await tick();
  assert.equal(root.querySelector(".m-rate-said").textContent, "Hazır");
  assert.deepEqual(played, [true, false], "own motion on show and hide");
  m.dispose();
});

test("RateLimitNotice: indicator off shows a clock icon; motion off; a rate quota that ran out waits for its reset", async () => {
  setReducedMotion(true);
  const q = rateLimit().quota("guide-test", { limit: 1, per: "1m" });
  assert.equal(q.take(), true);
  const m = mount(() => h(RateLimitNotice, { quota: q, indicator: false, motion: false, now: () => T0 }, h("button", { class: "again" }, "Again")));
  await tick();
  const root = m.el.querySelector(".m-rate");
  assert.ok(root.classList.contains("is-waiting"));
  assert.ok(root.querySelector(".m-rate-icon"), "clock icon instead of a meter");
  assert.equal(root.querySelector(".m-rate-ring"), null);
  assert.match(root.querySelector(".m-rate-text").textContent, /Try again in [01]:\d\d/);
  assert.equal(root.querySelector(".again").disabled, true);
  m.dispose();
  assert.equal(document.querySelector(".again"), null);
  disposeRateLimit();
  setReducedMotion(null);
});

test("RateLimitNotice: Turkish texts", async () => {
  locale.set("tr");
  const m = mount(() => h(RateLimitNotice, { retryAfter: 65, now: () => T0 }));
  await tick();
  assert.equal(m.el.querySelector(".m-rate-text").textContent, "Çok fazla deneme yapıldı. 1:05 sonra yeniden deneyin");
  m.dispose();
  locale.set("en");
});
