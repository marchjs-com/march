import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { IdleWarning } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
const { configureIdle, disposeIdle, idle } = await import("../../../managers/idle/index.ts");
locale.set("en");
// every activity counts at once (the manager's throttle would otherwise depend on the machine's time)
configureIdle({ throttle: 0 });
const tick = () => new Promise((r) => setTimeout(r, 0));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const key = (k = "a") => new globalThis.KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true });
const dialog = () => document.querySelector(".m-idle-warn");
// a fixed test clock that reads a signal (never the machine's time)
const T0 = new Date(2026, 5, 15, 12, 0).getTime();

test("IdleWarning: activity starts the wait over; after the timeout a dialog counts down; activity inside does not close it; Stay starts over", async () => {
  setReducedMotion(true);
  const clock = signal(T0), log = [];
  let resolve;
  const m = mount(() => h(IdleWarning, { now: clock, timeout: 10_000, countdown: 60_000, onWarn: () => log.push("warn"), onTimeout: () => log.push("timeout"),
    onStay: () => new Promise((r) => { resolve = r; }), onSignOut: () => log.push("out") }));
  await tick();
  const host = m.el.querySelector(".m-idle-warn-host");
  assert.equal(host.getAttribute("data-phase"), "active");
  clock.set(T0 + 5000);
  document.dispatchEvent(key());
  clock.set(T0 + 12_000);
  await tick();
  assert.equal(dialog(), null, "activity at 5 s moved the warning to 15 s");
  clock.set(T0 + 15_000);
  await tick();
  const dlg = dialog();
  assert.ok(dlg, "the warning opens");
  assert.equal(dlg.getAttribute("role"), "dialog");
  assert.equal(document.getElementById(dlg.getAttribute("aria-labelledby")).textContent, "Are you still there?");
  assert.equal(dlg.querySelector(".m-idle-warn-msg").textContent, "You will be signed out in 1:00");
  assert.ok(dlg.querySelector(".m-idle-warn-ring svg"), "a countdown ring");
  assert.equal(dlg.querySelector(".m-dialog-x"), null, "no × to close it silently");
  assert.deepEqual(log, ["warn"]);
  await wait(80);
  const said = dlg.querySelector(".m-idle-warn-said");
  assert.equal(said.getAttribute("aria-live"), "polite");
  assert.equal(said.textContent, "You will be signed out in 1:00", "said once when it opens");
  // activity and Escape inside the dialog change nothing
  document.dispatchEvent(key());
  document.dispatchEvent(key("Escape"));
  clock.set(T0 + 16_500);
  await tick();
  assert.ok(dialog());
  assert.equal(dlg.querySelector(".m-idle-warn-msg").textContent, "You will be signed out in 0:59");
  assert.equal(said.textContent, "You will be signed out in 1:00", "not every second");
  clock.set(T0 + 30_000);
  await tick();
  assert.equal(said.textContent, "You will be signed out in 0:45", "every 15 seconds");
  // Stay: busy until the promise settles, then the wait starts over
  dlg.querySelector(".m-idle-warn-stay").click();
  await tick();
  assert.ok(dlg.querySelector(".m-idle-warn-out").disabled, "the other choice waits");
  resolve();
  await tick(); await tick();
  assert.equal(dialog(), null);
  assert.equal(host.getAttribute("data-phase"), "active");
  m.dispose();
  setReducedMotion(null);
});

test("IdleWarning: the end calls onTimeout once and closes; Sign out now; a later activity starts a new wait", async () => {
  setReducedMotion(true);
  const clock = signal(T0), log = [];
  const m = mount(() => h(IdleWarning, { now: () => new Date(clock()), timeout: 1000, countdown: 3000, onTimeout: () => log.push("timeout"), onSignOut: () => log.push("out"), onPhase: (p) => log.push(p) }));
  await tick();
  clock.set(T0 + 1000);
  await tick();
  assert.ok(dialog());
  clock.set(T0 + 4000);
  await tick();
  assert.equal(dialog(), null);
  assert.deepEqual(log, ["warning", "ended", "timeout"]);
  clock.set(T0 + 5000);
  document.dispatchEvent(key());
  await tick();
  assert.equal(m.el.querySelector(".m-idle-warn-host").getAttribute("data-phase"), "active");
  clock.set(T0 + 6000);
  await tick();
  dialog().querySelector(".m-idle-warn-out").click();
  await tick();
  assert.equal(log.at(-1), "active", "sign out starts over (the app usually leaves the page)");
  assert.ok(log.includes("out"));
  m.dispose();
  setReducedMotion(null);
});

test("IdleWarning: own labels, no ring, no motion, a failing onStay keeps the dialog with a message; enabled and the manager's pause hold it", async () => {
  const clock = signal(T0), on = signal(false);
  const m = mount(() => h(IdleWarning, { now: clock, timeout: 1000, enabled: on, ring: false, motion: false, onStay: () => Promise.reject(new Error("no")),
    labels: { title: "Orada mısın?", message: (time) => `${time} sonra çıkış`, stay: "Kal", failed: "Olmadı" } }));
  await tick();
  clock.set(T0 + 5000);
  await tick();
  assert.equal(dialog(), null, "not enabled: never warns");
  on.set(true);
  await tick();
  idle().pause();
  clock.set(T0 + 7000);
  await tick();
  assert.equal(dialog(), null, "paused by the IdleManager");
  idle().resume();
  await tick();
  assert.equal(dialog(), null, "resumed: the wait starts over (as the manager's own timer does)");
  clock.set(T0 + 8000);
  await tick();
  assert.ok(dialog());
  const dlg = dialog();
  assert.equal(document.getElementById(dlg.getAttribute("aria-labelledby")).textContent, "Orada mısın?");
  assert.equal(dlg.querySelector(".m-idle-warn-msg").textContent, "1:00 sonra çıkış");
  assert.equal(dlg.querySelector(".m-idle-warn-ring"), null);
  assert.equal(dlg.querySelector(".m-idle-warn-out"), null, "no onSignOut: no sign-out button");
  assert.ok(dlg.classList.contains("m-motion-none") || dlg.closest(".m-motion-none"), "motion off");
  dlg.querySelector(".m-idle-warn-stay").click();
  await tick(); await tick();
  assert.equal(dlg.querySelector(".m-idle-warn-failed").textContent, "Olmadı");
  assert.ok(dialog());
  m.dispose();
  disposeIdle();
});

test("IdleWarning: Turkish texts", async () => {
  locale.set("tr");
  const clock = signal(T0);
  const m = mount(() => h(IdleWarning, { now: clock, timeout: 1000, motion: false, onStay: () => {} }));
  await tick();
  clock.set(T0 + 1000);
  await tick();
  assert.equal(dialog().querySelector(".m-idle-warn-msg").textContent, "1:00 içinde oturumunuz kapatılacak");
  assert.equal(dialog().querySelector(".m-idle-warn-stay").textContent, "Oturumu açık tut");
  m.dispose();
  locale.set("en");
  disposeIdle();
});
