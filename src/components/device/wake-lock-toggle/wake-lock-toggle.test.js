import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom, Event } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { WakeLockToggle } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
locale.set("en");
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };

function fakeLock() {
  const log = [];
  navigator.wakeLock = { request: async (type) => {
    log.push(`request:${type}`);
    const fns = [];
    const s = { released: false, addEventListener: (_type, fn) => fns.push(fn) };
    s.release = async () => { s.released = true; log.push("release"); for (const fn of fns) fn(); };
    log.sentinel = s;
    return s;
  } };
  return log;
}

test("WakeLockToggle: unsupported → disabled with the reason", async () => {
  delete navigator.wakeLock;
  const m = mount(() => h(WakeLockToggle, {}));
  const sw = m.el.querySelector("[role=switch]");
  assert.equal(sw.disabled, true);
  assert.equal(m.el.querySelector(".m-wake-hint").textContent, "This browser cannot keep the screen on.");
  m.dispose();
});

test("WakeLockToggle: on requests the lock, the hint says so; off releases; a dropped lock is taken again when the tab is visible", async () => {
  const log = fakeLock(), value = signal(false);
  const m = mount(() => h(WakeLockToggle, { get value() { return value(); }, setValue: (v) => value.set(v) }));
  const sw = m.el.querySelector("[role=switch]");
  sw.click();
  await tick();
  assert.equal(value(), true);
  assert.deepEqual([...log], ["request:screen"]);
  assert.equal(m.el.querySelector(".m-wake-hint").textContent, "The screen stays on while this page is open.");
  // the browser drops it while hidden; back to visible: requested again
  await log.sentinel.release();
  Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "visible" });
  document.dispatchEvent(new Event("visibilitychange"));
  await tick();
  assert.deepEqual([...log], ["request:screen", "release", "request:screen"]);
  sw.click();
  await tick();
  assert.equal(value(), false);
  assert.equal(log.at(-1), "release");
  m.dispose();
});

test("WakeLockToggle: the button variant is pressed while on; a refusal turns it back off and says why", async () => {
  fakeLock();
  const m = mount(() => h(WakeLockToggle, { variant: "button" }));
  const btn = m.el.querySelector("button");
  assert.equal(btn.getAttribute("aria-label"), "Keep the screen on");
  btn.click();
  await tick();
  assert.equal(btn.getAttribute("aria-pressed"), "true");
  m.dispose();
  const errors = [];
  navigator.wakeLock = { request: async () => { throw new Error("NotAllowedError"); } };
  const r = mount(() => h(WakeLockToggle, { value: true, onError: (e) => errors.push(e.message) }));
  await tick();
  assert.deepEqual(errors, ["NotAllowedError"]);
  assert.equal(r.el.querySelector(".m-wake-hint").textContent, "The browser did not allow it (battery saver?).");
  assert.equal(r.el.querySelector("[role=switch]").getAttribute("aria-checked"), "false");
  r.dispose();
  delete navigator.wakeLock;
});
