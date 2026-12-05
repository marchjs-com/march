import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
// a controllable IntersectionObserver: the test says when the end of the text is in view
const observers = [];
globalThis.IntersectionObserver = class {
  constructor(fn, opts) { this.fn = fn; this.opts = opts; this.els = []; observers.push(this); }
  observe(el) { this.els.push(el); }
  disconnect() { this.els = []; }
};
const showEnd = (root) => { for (const o of observers) for (const el of o.els) if (root.contains(el)) o.fn([{ isIntersecting: true, target: el }]); };
const { h, render, signal } = await import("../../../index.ts");
const { TermsAccept } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
setReducedMotion(true);
const tick = () => new Promise((r) => setTimeout(r, 0));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const NOW = new Date(2026, 5, 15, 12, 0);
const now = () => NOW;
const button = (root, text) => [...root.querySelectorAll("button")].find((b) => b.textContent.includes(text));
const SECTIONS = [{ title: "1. Use", body: "Be kind." }, { title: "2. Data", body: "We keep what we need." }];
// a box with 1000 px of text in 200 px; scrolling (wheel or keys) moves scrollTop and fires scroll
const sized = (box) => { Object.defineProperty(box, "scrollHeight", { value: 1000, configurable: true }); Object.defineProperty(box, "clientHeight", { value: 200, configurable: true }); return box; };
const scrollTo = (box, top) => { box.scrollTop = top; box.dispatchEvent(new globalThis.Event("scroll")); };

test("TermsAccept: a named region with version, date, a focusable text box, a reading line and Accept locked until the end", () => {
  const m = mount(() => h(TermsAccept, { title: "Terms of Service", version: "3.2", updated: new Date(2026, 11, 1), sections: SECTIONS, onAccept: () => {}, now }));
  const root = m.el.querySelector(".m-terms");
  assert.equal(document.getElementById(root.getAttribute("aria-labelledby")).textContent, "Terms of Service");
  assert.ok(root.querySelector(".m-terms-meta").textContent.startsWith("Version 3.2 · Updated "));
  const box = root.querySelector(".m-terms-box");
  assert.equal(box.getAttribute("tabindex"), "0", "the keys can scroll it");
  assert.equal(box.getAttribute("role"), "region");
  assert.equal(box.getAttribute("aria-label"), "Terms text");
  assert.equal(root.querySelectorAll(".m-terms-section").length, 2);
  assert.equal(root.querySelector(".m-terms-read [role=progressbar]").getAttribute("aria-label"), "Read");
  const accept = root.querySelector(".m-terms-accept");
  assert.equal(accept.disabled, true);
  assert.equal(document.getElementById(accept.getAttribute("aria-describedby")).textContent, "Read to the end to accept.");
  m.dispose();
});

test("TermsAccept: scrolling (keys or wheel) moves the reading line; the end unlocks Accept, which calls onAccept(version) and is announced", async () => {
  const got = [];
  const m = mount(() => h(TermsAccept, { title: "Terms", version: "3.2", sections: SECTIONS, onAccept: (v) => { got.push(v); }, now }));
  const root = m.el.querySelector(".m-terms");
  const box = sized(root.querySelector(".m-terms-box"));
  scrollTo(box, 400);
  await tick();
  assert.equal(root.querySelector("[role=progressbar]").getAttribute("aria-valuenow"), "50");
  assert.equal(root.querySelector(".m-terms-accept").disabled, true);
  scrollTo(box, 100);
  await tick();
  assert.equal(root.querySelector("[role=progressbar]").getAttribute("aria-valuenow"), "50", "the furthest point counts");
  scrollTo(box, 800);
  await tick();
  assert.ok(root.classList.contains("is-read"));
  assert.equal(root.querySelector(".m-terms-hint"), null, "the hint goes");
  root.querySelector(".m-terms-accept").click();
  await tick(); await tick();
  assert.deepEqual(got, ["3.2"]);
  assert.ok(root.classList.contains("is-accepted"));
  assert.ok(root.querySelector(".m-terms-done").textContent.includes("Accepted on Jun 15"));
  assert.equal(root.querySelector(".m-live-status").textContent, "Terms accepted");
  m.dispose();
});

test("TermsAccept: the end sentinel in view unlocks; Scroll to the end jumps there; a failing hook shows its error", async () => {
  let fail = true;
  const m = mount(() => h(TermsAccept, { sections: SECTIONS, onAccept: () => { if (fail) throw new Error("Session expired"); }, now }));
  const root = m.el.querySelector(".m-terms");
  assert.equal(root.getAttribute("aria-label"), "Terms");
  const box = sized(root.querySelector(".m-terms-box"));
  button(root, "Scroll to the end").click();
  await tick();
  assert.equal(box.scrollTop, 1000);
  assert.ok(root.classList.contains("is-read"));
  m.dispose();
  const n = mount(() => h(TermsAccept, { sections: SECTIONS, onAccept: () => { if (fail) throw new Error("Session expired"); }, now }));
  const r2 = n.el.querySelector(".m-terms");
  sized(r2.querySelector(".m-terms-box"));
  showEnd(r2);
  await tick();
  assert.equal(r2.querySelector(".m-terms-accept").disabled, false, "the sentinel was seen");
  r2.querySelector(".m-terms-accept").click();
  await tick(); await tick();
  assert.ok(r2.textContent.includes("Session expired"));
  fail = false;
  r2.querySelector(".m-terms-accept").click();
  await tick(); await tick();
  assert.ok(r2.classList.contains("is-accepted"));
  n.dispose();
});

test("TermsAccept: checkbox mode, decline / print / download hooks, already accepted, no scroll required", async () => {
  const log = [];
  const m = mount(() => [
    h(TermsAccept, { mode: "checkbox", version: "1", onAccept: (v) => log.push(`accept ${v}`), onChange: (on) => log.push(`change ${on}`), now }, h("p", null, "Short terms")),
    h(TermsAccept, { requireScroll: false, accepted: true, onDecline: () => log.push("decline"), onPrint: () => log.push("print"), onDownload: () => log.push("download"), now }, "Kept"),
    h(TermsAccept, { requireScroll: false, onDecline: () => log.push("decline"), now }, "Free"),
  ]);
  const [a, b, c] = m.el.querySelectorAll(".m-terms");
  const box = a.querySelector(".m-terms-check input");
  assert.equal(box.disabled, true, "locked until read");
  sized(a.querySelector(".m-terms-box"));
  showEnd(a);
  await tick();
  assert.equal(box.disabled, false);
  box.checked = true; box.dispatchEvent(new globalThis.Event("change", { bubbles: true }));
  await tick(); await tick();
  assert.ok(a.classList.contains("is-accepted"));
  box.checked = false; box.dispatchEvent(new globalThis.Event("change", { bubbles: true }));
  await tick();
  assert.ok(!a.classList.contains("is-accepted"));
  assert.ok(b.classList.contains("is-accepted") && b.querySelector(".m-terms-done"), "already accepted");
  b.querySelector("[aria-label=Print]").click();
  b.querySelector("[aria-label=Download]").click();
  assert.equal(c.querySelector(".m-terms-accept").disabled, false, "no scroll required");
  button(c, "Decline").click();
  assert.deepEqual(log, ["accept 1", "change true", "change false", "print", "download", "decline"]);
  m.dispose();
});

test("TermsAccept: own labels and icons, height, motion off and own motion", async () => {
  setReducedMotion(null);
  const played = [];
  const m = mount(() => [
    h(TermsAccept, { sections: SECTIONS, height: "10rem", motion: false, icons: { toEnd: false }, labels: { accept: "Onayla", toEnd: "Sona in", locked: "Önce oku", text: "Metin" }, onAccept: () => {} }),
    h(TermsAccept, { sections: SECTIONS, onAccept: () => {}, now, motion: (el, state) => { played.push(state); } }),
  ]);
  const [a, b] = m.el.querySelectorAll(".m-terms");
  assert.ok(button(a, "Onayla") && button(a, "Sona in") && a.textContent.includes("Önce oku"));
  assert.equal(a.querySelector(".m-terms-box").getAttribute("aria-label"), "Metin");
  assert.equal(a.querySelector(".m-terms-box").style.getPropertyValue("--m-terms-h"), "10rem");
  assert.equal(button(a, "Sona in").querySelector("svg"), null, "icon off");
  sized(b.querySelector(".m-terms-box"));
  showEnd(b);
  await tick();
  b.querySelector(".m-terms-accept").click();
  await tick(); await tick();
  assert.deepEqual(played, ["unlocked", "accepted"]);
  m.dispose();
  setReducedMotion(true);
});
