import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { SessionExpired } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
const { session, configureSession, disposeSession } = await import("../../../managers/session/index.ts");
locale.set("en");
const tick = () => new Promise((r) => setTimeout(r, 0));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };

test("SessionExpired: the page: drawing, heading that names it, account, kept work, Sign in again busy then an error", async () => {
  setReducedMotion(true);
  let fail;
  const m = mount(() => h(SessionExpired, { account: "ayse@example.com", keepsWork: true, onSignIn: () => new Promise((_, r) => { fail = r; }) }));
  await tick();
  const page = m.el.querySelector("section.m-sesx");
  assert.ok(page.classList.contains("m-sesx-page") && page.classList.contains("m-sesx-expired"));
  const head = page.querySelector("h1.m-sesx-title");
  assert.equal(head.textContent, "Your session has expired");
  assert.equal(page.getAttribute("aria-labelledby"), head.id);
  const art = page.querySelector("svg.m-sesx-art-expired");
  assert.equal(art.getAttribute("aria-hidden"), "true");
  assert.ok(art.querySelectorAll("[data-m-move]").length >= 3, "parts that move");
  assert.ok(page.querySelector(".m-empty"), "built on Empty");
  assert.equal(page.querySelector(".m-sesx-account").textContent, "You were signed in as ayse@example.com");
  assert.match(page.querySelector(".m-sesx-keep").textContent, /unsaved changes are kept/);
  const btn = page.querySelector(".m-sesx-signin");
  assert.equal(btn.textContent.trim(), "Sign in again");
  btn.click();
  await tick();
  assert.equal(btn.getAttribute("aria-busy"), "true");
  fail(new Error("no"));
  await tick(); await tick();
  assert.equal(page.querySelector(".m-sesx-error").textContent.trim(), "Could not sign in. Try again.");
  assert.notEqual(btn.getAttribute("aria-busy"), "true");
  m.dispose();
  setReducedMotion(null);
});

test("SessionExpired: reasons change title and drawing; inline card; own labels, own illustration motion, keepsWork text", async () => {
  const reason = signal("elsewhere"), seen = [];
  const m = mount(() => h(SessionExpired, { reason, look: "inline", keepsWork: "Taslak kaydedildi", keepsIcon: null,
    labels: { signIn: "Tekrar gir", account: (n) => `Hesap: ${n}` }, account: "ali", motion: (art, r) => { seen.push(r); } }, h("button", { class: "other" }, "Another account")));
  await tick();
  let card = m.el.querySelector(".m-card.m-sesx");
  assert.ok(card.classList.contains("m-sesx-inline"));
  assert.equal(card.querySelector("h2.m-sesx-title").textContent, "You signed in somewhere else");
  assert.ok(card.querySelector(".m-sesx-art-elsewhere"));
  assert.equal(card.querySelector(".m-sesx-signin").textContent.trim(), "Tekrar gir");
  assert.equal(card.querySelector(".m-sesx-account").textContent, "Hesap: ali");
  assert.equal(card.querySelector(".m-sesx-keep").textContent, "Taslak kaydedildi");
  assert.equal(card.querySelector(".m-sesx-keep-icon"), null);
  assert.ok(card.querySelector(".other"), "children are more steps");
  reason.set("revoked");
  await tick();
  card = m.el.querySelector(".m-card.m-sesx");
  assert.equal(card.querySelector(".m-sesx-title").textContent, "Your access was revoked");
  assert.ok(card.querySelector(".m-sesx-art-revoked"));
  assert.deepEqual(seen, ["elsewhere", "revoked"]);
  m.dispose();
});

test("SessionExpired: overlay that watches the session manager; it cannot be dismissed; motion off; no illustration", async () => {
  configureSession({ storageKey: null, extendOnActivity: false });
  const m = mount(() => h(SessionExpired, { look: "overlay", watch: true, motion: false, illustration: false, onSignIn: () => {} }));
  await tick(); await tick();
  assert.equal(document.querySelector(".m-sesx-overlay"), null, "the session is fine");
  session().start(-1); // a session that has already run out
  await tick();
  const dlg = document.querySelector(".m-sesx-overlay");
  assert.ok(dlg);
  assert.equal(dlg.getAttribute("role"), "dialog");
  assert.equal(document.getElementById(dlg.getAttribute("aria-labelledby")).textContent, "Your session has expired");
  assert.equal(dlg.querySelector(".m-sesx-art"), null);
  assert.ok(dlg.closest(".m-motion-none") || dlg.classList.contains("m-motion-none"));
  document.dispatchEvent(new globalThis.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
  await tick();
  assert.ok(document.querySelector(".m-sesx-overlay"), "Escape does not dismiss it");
  session().start(60_000);
  await tick();
  assert.equal(document.querySelector(".m-sesx-overlay"), null, "a new session closes it");
  m.dispose();
  disposeSession();
});

test("SessionExpired: Turkish texts", async () => {
  locale.set("tr");
  const m = mount(() => h(SessionExpired, { motion: "none", keepsWork: true }));
  await tick();
  assert.equal(m.el.querySelector(".m-sesx-title").textContent, "Oturumunuzun süresi doldu");
  assert.equal(m.el.querySelector(".m-sesx-signin").textContent.trim(), "Yeniden giriş yap");
  m.dispose();
  locale.set("en");
});
