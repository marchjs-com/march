import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { SmartLock } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
setReducedMotion(true);
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };

test("SmartLock: locked shows the hold button; Lock closes an unlocked door through the hook", async () => {
  const locked = signal(false);
  let calls = 0;
  const m = mount(() => h(SmartLock, { name: "Front door", battery: 15, get locked() { return locked(); }, setLocked: (v) => locked.set(v), onLock: async () => { calls++; } }));
  await tick();
  assert.equal(m.el.querySelector(".m-lock-state").textContent, "Unlocked");
  assert.match(m.el.querySelector(".m-lock-battery").textContent, /Battery 15%/);
  [...m.el.querySelectorAll("button")].find((b) => b.textContent.includes("Lock")).click();
  await tick(5);
  assert.equal(calls, 1);
  assert.equal(locked(), true);
  assert.equal(m.el.querySelector(".m-lock-state").textContent, "Locked");
  assert.ok(m.el.querySelector(".m-lock-hold"), "unlocking needs a hold");
  m.dispose();
});

test("SmartLock: a failing hook says Jammed with the reason; the last event is written", async () => {
  const m = mount(() => h(SmartLock, { locked: false, onLock: async () => { throw new Error("Bolt blocked"); }, lastEvent: { who: "Ayşe", action: "unlocked", at: Date.now() - 2 * 60000 } }));
  await tick();
  assert.match(m.el.querySelector(".m-lock-event").textContent, /Ayşe unlocked it · 2 minutes ago/);
  [...m.el.querySelectorAll("button")].find((b) => b.textContent.includes("Lock")).click();
  await tick(5);
  assert.equal(m.el.querySelector(".m-lock-state").textContent, "Jammed");
  assert.equal(m.el.querySelector(".m-lock-error").textContent, "Bolt blocked");
  assert.ok(m.el.querySelector(".m-lock").classList.contains("is-jammed"));
  m.dispose();
});
