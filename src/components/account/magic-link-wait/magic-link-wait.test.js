import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { MagicLinkWait } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const T0 = new Date(2026, 5, 15, 12, 0).getTime();

test("MagicLinkWait: the address, the envelope, mail apps from data, resend with a cooldown, use a password", async () => {
  setReducedMotion(true);
  const now = signal(T0), log = [];
  const m = mount(() => h(MagicLinkWait, {
    email: "ada@example.com", now: () => now(), cooldown: 45, onResend: async () => { log.push("resend"); }, onUsePassword: () => log.push("password"),
    apps: [{ id: "web", label: "Webmail", href: "https://mail.example.com" }, { id: "app", label: "Mail" }], onOpenApp: (id) => log.push(`app:${id}`),
  }));
  assert.equal(m.el.querySelector("h1").textContent, "Check your inbox");
  assert.equal(m.el.querySelector(".m-auth-email").textContent, "ada@example.com");
  assert.equal(m.el.querySelector(".m-magic-art").getAttribute("aria-hidden"), "true");
  const web = m.el.querySelector('[data-app="web"]');
  assert.equal(web.getAttribute("href"), "https://mail.example.com");
  assert.equal(web.getAttribute("rel"), "noopener noreferrer");
  m.el.querySelector('[data-app="app"]').click();
  const resend = m.el.querySelector(".m-auth-resend");
  assert.equal(resend.textContent, "Resend in 45 s");
  now.set(T0 + 45_000);
  resend.click();
  await wait(0); await wait(0);
  [...m.el.querySelectorAll("button")].find((b) => b.textContent === "Use a password instead").click();
  assert.deepEqual(log, ["app:app", "resend", "password"]);
  assert.equal(m.el.querySelector(".m-magic-status"), null, "no check(): no waiting line");
  m.dispose();
  setReducedMotion(null);
});

test("MagicLinkWait: check() is polled until it says yes, then the success state and onConfirmed", async () => {
  setReducedMotion(true);
  let calls = 0;
  const log = [];
  const m = mount(() => h(MagicLinkWait, { email: "ada@example.com", check: async () => ++calls >= 3, checkEvery: 0.05, successDelay: 0, onConfirmed: () => log.push("in") }));
  assert.ok(m.el.querySelector(".m-magic-status[role=status]").textContent.includes("Waiting for you to open the link"));
  for (let i = 0; i < 40 && !log.length; i++) await wait(20);
  assert.equal(calls, 3, "one check at a time, stopped after yes");
  assert.equal(m.el.querySelector("h1").textContent, "You are signed in");
  assert.ok(m.el.querySelector(".m-magic-done .m-checkmark"));
  assert.deepEqual(log, ["in"]);
  await wait(120);
  assert.equal(calls, 3);
  m.dispose();
  setReducedMotion(null);
});

test("MagicLinkWait: the envelope floats on the engine (own motion), motion off draws it still; own labels; confirmed from outside", async () => {
  const moments = [], ok = signal(false);
  const a = mount(() => h(MagicLinkWait, { motion: (el, what) => { moments.push(`${what}:${el.tagName.toLowerCase()}`); }, confirmed: () => ok(), labels: { title: "Postana bak", doneTitle: "Tamam" }, successDelay: 0 }));
  assert.deepEqual(moments, ["float:svg"]);
  assert.equal(a.el.querySelector("h1").textContent, "Postana bak");
  ok.set(true);
  assert.equal(a.el.querySelector("h1").textContent, "Tamam");
  assert.deepEqual(moments, ["float:svg", "success:div"]);
  const b = mount(() => h(MagicLinkWait, { motion: false, illustration: false }));
  assert.equal(b.el.querySelector(".m-magic-art"), null);
  a.dispose(); b.dispose();
});
