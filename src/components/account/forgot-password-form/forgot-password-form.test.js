import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { ForgotPasswordForm } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
setReducedMotion(true);
const tick = () => new Promise((r) => setTimeout(r, 0));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const type = (input, v) => { input.value = v; input.dispatchEvent(new globalThis.Event("input", { bubbles: true })); };
const button = (root, re) => [...root.querySelectorAll("button, a")].find((b) => re.test(b.textContent.trim()));
// a fixed clock (no dependence on today's date); a signal, so moving it updates the countdown
const T0 = new Date(2026, 5, 15, 12, 0).getTime();

test("ForgotPasswordForm: the e-mail, then check your inbox with the address; resend after the cooldown", async () => {
  const now = signal(T0), calls = [], steps = [];
  const m = mount(() => h(ForgotPasswordForm, { onSubmit: async (v) => { calls.push(`send:${v.email}`); }, onResend: async (v) => { calls.push(`again:${v.email}`); },
    now: () => now(), cooldown: 30, onStepChange: (s) => steps.push(s) }));
  assert.equal(m.el.querySelector("h1").textContent, "Reset your password");
  const form = m.el.querySelector("form");
  form.dispatchEvent(new globalThis.Event("submit", { bubbles: true, cancelable: true }));
  await tick();
  assert.ok(m.el.textContent.includes("Enter your e-mail address"));
  type(m.el.querySelector('input[name="email"]'), "ada@example.com");
  assert.equal(m.el.querySelector('input[name="email"]').getAttribute("autocomplete"), "email");
  form.dispatchEvent(new globalThis.Event("submit", { bubbles: true, cancelable: true }));
  await tick(); await tick();
  assert.deepEqual(steps, ["sent"]);
  assert.equal(m.el.querySelector("h1").textContent, "Check your inbox");
  assert.equal(m.el.querySelector(".m-auth-email").textContent, "ada@example.com");
  const resend = m.el.querySelector(".m-auth-resend");
  assert.equal(resend.textContent, "Resend in 30 s");
  assert.ok(resend.disabled);
  now.set(T0 + 12_400);
  assert.equal(resend.textContent, "Resend in 18 s");
  now.set(T0 + 30_000);
  assert.equal(resend.textContent, "Resend");
  assert.ok(!resend.disabled);
  resend.click();
  await tick(); await tick();
  assert.deepEqual(calls, ["send:ada@example.com", "again:ada@example.com"]);
  assert.ok(m.el.querySelector(".m-auth-note[role=status]").textContent.includes("Sent again"));
  assert.equal(resend.textContent, "Resend in 30 s", "the cooldown starts again");
  button(m.el, /Use another e-mail/).click();
  assert.deepEqual(steps, ["sent", "form"]);
  assert.equal(m.el.querySelector('input[name="email"]').value, "ada@example.com");
  m.dispose();
});

test("ForgotPasswordForm: a rejection stays on the form in an Alert; back link; own labels; own motion", async () => {
  const moments = [], log = [];
  const m = mount(() => h(ForgotPasswordForm, {
    onSubmit: async () => { throw new Error("Too many requests"); }, email: "ada@example.com", onBack: () => log.push("back"),
    motion: (el, what) => { moments.push(what); }, labels: { submit: "Gönder", back: "Geri" },
  }));
  assert.deepEqual(moments, ["enter"]);
  button(m.el, /^Gönder$/).click();
  m.el.querySelector("form").dispatchEvent(new globalThis.Event("submit", { bubbles: true, cancelable: true }));
  await tick(); await tick();
  assert.ok(m.el.querySelector(".m-auth-error").textContent.includes("Too many requests"));
  assert.equal(m.el.querySelector("h1").textContent, "Reset your password");
  button(m.el, /^Geri$/).click();
  assert.deepEqual(log, ["back"]);
  m.dispose();
});
