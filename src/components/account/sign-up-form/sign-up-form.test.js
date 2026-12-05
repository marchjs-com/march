import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render } = await import("../../../index.ts");
const { SignUpForm } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
setReducedMotion(true);
const tick = () => new Promise((r) => setTimeout(r, 0));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const type = (input, v) => { input.value = v; input.dispatchEvent(new globalThis.Event("input", { bubbles: true })); };
const submit = (root) => root.querySelector("form").dispatchEvent(new globalThis.Event("submit", { bubbles: true, cancelable: true }));
const input = (root, name) => root.querySelector(`input[name="${name}"]`);

test("SignUpForm: new-password autocomplete; the rules tick and the meter grows while typing", async () => {
  const m = mount(() => h(SignUpForm, { onSubmit: async () => {} }));
  assert.equal(m.el.querySelector("h1").textContent, "Create your account");
  assert.equal(input(m.el, "password").getAttribute("autocomplete"), "new-password");
  assert.equal(input(m.el, "email").getAttribute("autocomplete"), "email");
  assert.equal(input(m.el, "name").getAttribute("autocomplete"), "name");
  const rules = () => [...m.el.querySelectorAll(".m-signup-rule")].map((li) => `${li.dataset.rule}:${li.classList.contains("is-met")}`);
  assert.deepEqual(rules(), ["length:false", "letter:false", "number:false", "symbol:false"]);
  assert.equal(m.el.querySelector(".m-signup-rules").getAttribute("aria-label"), "Password rules");
  type(input(m.el, "password"), "abc1");
  assert.deepEqual(rules(), ["length:false", "letter:true", "number:true", "symbol:false"]);
  assert.equal(m.el.querySelector(".m-signup-meter").dataset.score, "2");
  assert.equal(m.el.querySelector(".m-signup-level").textContent, "Fair");
  type(input(m.el, "password"), "abcdefgh1234!");
  assert.ok(rules().every((r) => r.endsWith(":true")));
  assert.equal(m.el.querySelector(".m-signup-level").textContent, "Strong");
  m.dispose();
});

test("SignUpForm: every check before the hook; consent with links; values reach onSubmit", async () => {
  const calls = [], log = [];
  const m = mount(() => h(SignUpForm, { onSubmit: async (v) => { calls.push(v); }, onSuccess: () => log.push("ok"), confirm: true, termsHref: "/terms", onPrivacy: () => log.push("privacy") }));
  submit(m.el);
  await tick();
  for (const msg of ["Enter your name", "Enter your e-mail address", "Choose a password that meets every rule", "Accept the terms to continue"]) assert.ok(m.el.textContent.includes(msg), msg);
  assert.equal(calls.length, 0);
  assert.equal(m.el.querySelector('a[href="/terms"]').textContent, "Terms of Service");
  [...m.el.querySelectorAll("button")].find((b) => b.textContent === "Privacy Policy").click();
  type(input(m.el, "name"), "Ada");
  type(input(m.el, "email"), "ada@example.com");
  type(input(m.el, "password"), "correct-horse-9");
  type(input(m.el, "confirm"), "correct-horse-8");
  const box = input(m.el, "consent");
  box.checked = true; box.dispatchEvent(new globalThis.Event("change", { bubbles: true }));
  submit(m.el);
  await tick();
  assert.ok(m.el.textContent.includes("The passwords do not match"));
  type(input(m.el, "confirm"), "correct-horse-9");
  submit(m.el);
  await tick(); await tick();
  assert.deepEqual(calls, [{ name: "Ada", email: "ada@example.com", password: "correct-horse-9", consent: true }]);
  assert.deepEqual(log, ["privacy", "ok"]);
  m.dispose();
});

test("SignUpForm: a rejection in the Alert; own rules, strength, labels and parts", async () => {
  const m = mount(() => h(SignUpForm, {
    onSubmit: async () => { throw new Error("This e-mail is taken"); }, parts: ["rules"], motion: "none",
    rules: [{ id: "long", label: "12+", test: (p) => p.length >= 12 }], strength: () => 4,
    labels: { submit: "Kaydol", email: "Posta" },
  }));
  assert.equal(m.el.querySelector(".m-signup-meter"), null, "meter is not in parts");
  assert.equal(input(m.el, "name"), null, "name is not in parts");
  assert.deepEqual([...m.el.querySelectorAll(".m-signup-rule")].map((li) => li.textContent.includes("12+")), [true]);
  type(input(m.el, "email"), "ada@example.com");
  type(input(m.el, "password"), "twelve chars");
  submit(m.el);
  await tick(); await tick();
  assert.ok(m.el.querySelector(".m-auth-error").textContent.includes("This e-mail is taken"));
  assert.ok([...m.el.querySelectorAll("button")].some((b) => b.textContent === "Kaydol"));
  m.dispose();
});
