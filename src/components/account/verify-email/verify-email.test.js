import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { VerifyEmail } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
setReducedMotion(true);
const tick = () => new Promise((r) => setTimeout(r, 0));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const boxes = (root) => [...root.querySelectorAll(".m-otp input")];
const paste = (input, text) => { const e = new globalThis.Event("paste", { bubbles: true, cancelable: true }); e.clipboardData = { getData: () => text }; input.dispatchEvent(e); };
const T0 = new Date(2026, 5, 15, 12, 0).getTime();

test("VerifyEmail: the address in the text, six boxes; a pasted code submits itself and success calls onVerified", async () => {
  const tried = [], log = [];
  const m = mount(() => h(VerifyEmail, { email: "ada@example.com", onVerify: async (c) => { tried.push(c); }, onVerified: () => log.push("verified"), successDelay: 0 }));
  assert.equal(m.el.querySelector("h1").textContent, "Check your e-mail");
  assert.ok(m.el.querySelector(".m-auth-sub").textContent.includes("6-digit code"));
  assert.equal(m.el.querySelector(".m-auth-email").textContent, "ada@example.com");
  assert.equal(boxes(m.el).length, 6);
  assert.equal(m.el.querySelector(".m-otp").getAttribute("aria-label"), "Verification code");
  assert.equal(m.el.querySelector(".m-auth-resend"), null, "no onResend: no resend button");
  paste(boxes(m.el)[0], "123 456");
  await tick(); await tick();
  assert.deepEqual(tried, ["123456"]);
  assert.equal(m.el.querySelector("h1").textContent, "E-mail verified");
  assert.ok(m.el.querySelector(".m-verify-done .m-checkmark"));
  await tick();
  assert.deepEqual(log, ["verified"]);
  m.dispose();
});

test("VerifyEmail: a wrong code shakes, clears and shows the message; the Verify button; resend with a cooldown", async () => {
  const now = signal(T0), moments = [], log = [];
  let wrong = true;
  const m = mount(() => h(VerifyEmail, {
    email: () => "ada@example.com", now: () => now(), cooldown: 20, autoSubmit: false, onChangeEmail: () => log.push("change"),
    onVerify: async (c) => { log.push(c); if (wrong) throw new Error("That code is not right"); },
    onResend: async () => { log.push("resend"); }, motion: (el, what) => { moments.push(`${what}:${el.className}`); },
  }));
  const resend = m.el.querySelector(".m-auth-resend");
  assert.equal(resend.textContent, "Resend in 20 s", "a code was just sent: the countdown runs");
  paste(boxes(m.el)[0], "111111");
  await tick();
  assert.deepEqual(log, [], "autoSubmit off: waits for the button");
  [...m.el.querySelectorAll("button")].find((b) => b.textContent === "Verify").click();
  await tick(); await tick();
  assert.ok(m.el.querySelector(".m-auth-error").textContent.includes("That code is not right"));
  assert.deepEqual(moments, ["shake:m-verify-code"]);
  assert.deepEqual(boxes(m.el).map((b) => b.value), ["", "", "", "", "", ""], "cleared");
  assert.equal(document.activeElement, boxes(m.el)[0]);
  now.set(T0 + 20_000);
  m.el.querySelector(".m-auth-resend").click();
  await tick(); await tick();
  [...m.el.querySelectorAll("button")].find((b) => b.textContent === "Change e-mail").click();
  assert.deepEqual(log, ["111111", "resend", "change"]);
  assert.ok(m.el.textContent.includes("We sent you a new code."));
  m.dispose();
});
