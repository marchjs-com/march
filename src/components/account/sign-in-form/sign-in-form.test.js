import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render } = await import("../../../index.ts");
const { SignInForm } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
setReducedMotion(true);
const tick = () => new Promise((r) => setTimeout(r, 0));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const type = (input, v) => { input.value = v; input.dispatchEvent(new globalThis.Event("input", { bubbles: true })); };
const button = (root, text) => [...root.querySelectorAll("button, a")].find((b) => b.textContent.trim() === text);

test("SignInForm: heading, fields with the right autocomplete, submit sends the values", async () => {
  const calls = [], done = [];
  const m = mount(() => h(SignInForm, { onSubmit: async (v) => { calls.push(v); }, onSuccess: (v) => done.push(v.email), remember: true }));
  const card = m.el.querySelector(".m-auth");
  assert.equal(card.tagName, "SECTION");
  const head = card.querySelector("h1");
  assert.equal(head.textContent, "Sign in");
  assert.equal(card.getAttribute("aria-labelledby"), head.id);
  const email = card.querySelector('input[name="email"]'), pass = card.querySelector('input[name="password"]');
  assert.equal(email.getAttribute("autocomplete"), "username");
  assert.equal(email.type, "email");
  assert.equal(pass.getAttribute("autocomplete"), "current-password");
  assert.equal(pass.type, "password");
  assert.ok(card.querySelector(`label[for="${email.id}"]`), "the e-mail has a label");
  type(email, " ada@example.com ");
  type(pass, "correct horse");
  card.querySelector("form").dispatchEvent(new globalThis.Event("submit", { bubbles: true, cancelable: true }));
  await tick(); await tick();
  assert.deepEqual(calls, [{ email: "ada@example.com", password: "correct horse", remember: true }]);
  assert.deepEqual(done, ["ada@example.com"]);
  m.dispose();
});

test("SignInForm: empty fields are flagged; a rejection shows in an Alert and focuses the field it names", async () => {
  let fail = { message: "No account with this e-mail", field: "email" };
  let release;
  const m = mount(() => h(SignInForm, { onSubmit: () => new Promise((res, rej) => { release = () => rej(fail); }) }));
  const form = m.el.querySelector("form");
  const submit = () => form.dispatchEvent(new globalThis.Event("submit", { bubbles: true, cancelable: true }));
  submit();
  await tick();
  assert.ok(m.el.textContent.includes("Enter your e-mail address"));
  assert.ok(m.el.textContent.includes("Enter your password"));
  assert.equal(release, undefined, "the hook is not called while fields are empty");
  type(m.el.querySelector('input[name="email"]'), "nope");
  type(m.el.querySelector('input[name="password"]'), "x");
  submit();
  await tick();
  assert.ok(m.el.textContent.includes("Enter a valid e-mail address"));
  type(m.el.querySelector('input[name="email"]'), "ada@example.com");
  submit();
  await tick();
  const btn = m.el.querySelector(".m-signin-submit");
  assert.equal(btn.getAttribute("aria-busy"), "true", "busy while the hook runs");
  release();
  await tick(); await tick();
  const alert = m.el.querySelector(".m-auth-error");
  assert.equal(alert.getAttribute("role"), "alert");
  assert.ok(alert.textContent.includes("No account with this e-mail"));
  assert.equal(document.activeElement, m.el.querySelector('input[name="email"]'));
  assert.equal(m.el.querySelector('input[name="email"]').getAttribute("aria-invalid"), "true");
  fail = new Error("Wrong password");
  submit();
  await tick();
  release();
  await tick(); await tick();
  assert.ok(m.el.querySelector(".m-auth-error").textContent.includes("Wrong password"));
  assert.equal(document.activeElement, m.el.querySelector('input[name="password"]'), "default: the password");
  m.dispose();
});

test("SignInForm: Caps Lock warning, providers, magic link, forgot and sign-up hooks", async () => {
  const log = [];
  const m = mount(() => h(SignInForm, {
    onSubmit: async () => {}, email: "ada@example.com",
    providers: [{ id: "github", label: "GitHub" }, { id: "google", label: "Google" }], onProvider: async (id) => { log.push(`provider:${id}`); },
    onMagicLink: async (e) => { log.push(`magic:${e}`); }, onForgot: (e) => log.push(`forgot:${e}`), onSignUp: () => log.push("signup"),
  }));
  const pass = m.el.querySelector('input[name="password"]');
  const caps = m.el.querySelector(".m-signin-caps");
  assert.equal(caps.getAttribute("role"), "status");
  const key = new globalThis.KeyboardEvent("keydown", { key: "A", bubbles: true });
  key.getModifierState = (k) => k === "CapsLock";
  pass.dispatchEvent(key);
  assert.ok(caps.textContent.includes("Caps Lock is on"));
  pass.dispatchEvent(new globalThis.FocusEvent("focusout", { bubbles: true }));
  assert.equal(caps.textContent, "");
  assert.ok(m.el.querySelector(".m-auth-providers"));
  assert.ok(m.el.querySelector(".m-auth-or").textContent.includes("or"));
  button(m.el, "Continue with GitHub").click();
  await tick();
  button(m.el, "E-mail me a link instead").click();
  await tick();
  button(m.el, "Forgot password?").click();
  button(m.el, "Create an account").click();
  assert.deepEqual(log, ["provider:github", "magic:ada@example.com", "forgot:ada@example.com", "signup"]);
  m.dispose();
});

test("SignInForm: own labels and parts, links instead of hooks, motion off", async () => {
  const m = mount(() => h(SignInForm, {
    onSubmit: async () => {}, motion: false, headingLevel: 2, title: "Hoş geldin", subtitle: false, forgotHref: "/forgot", signUpHref: "/join",
    parts: ["forgot", "signUp"], labels: { submit: "Gir", forgot: "Unuttum", signUp: "Katıl", signUpPrompt: "Yok mu?", email: "Posta" },
  }));
  assert.equal(m.el.querySelector("h2").textContent, "Hoş geldin");
  assert.equal(m.el.querySelector(".m-auth-sub"), null);
  assert.equal(m.el.querySelector(".m-signin-remember"), null, "remember is not in parts");
  assert.ok(button(m.el, "Gir"));
  assert.equal(button(m.el, "Unuttum").getAttribute("href"), "/forgot");
  assert.equal(button(m.el, "Katıl").getAttribute("href"), "/join");
  assert.ok(m.el.textContent.includes("Posta"));
  m.dispose();
});
