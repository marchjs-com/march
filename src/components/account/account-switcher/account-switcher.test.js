import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { AccountSwitcher } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
setReducedMotion(true);
const tick = () => new Promise((r) => setTimeout(r, 0));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const key = (k, extra = {}) => new globalThis.KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true, ...extra });
const panel = () => document.querySelector(".m-acct-panel");
const rows = () => [...document.querySelectorAll(".m-acct-row")];

const ACCOUNTS = [
  { id: "ada", name: "Ada Lovelace", email: "ada@example.com", workspaces: [
    { id: "acme", name: "Acme", plan: "Pro", unread: 3 },
    { id: "lab", name: "Lab", plan: "Free" },
  ] },
  { id: "alan", name: "Alan Turing", email: "alan@example.com" },
];

test("AccountSwitcher: the trigger names where you are; the panel lists accounts and workspaces, the current one checked", async () => {
  const m = mount(() => h(AccountSwitcher, { accounts: ACCOUNTS, value: { account: "ada", workspace: "acme" } }));
  const trigger = m.el.querySelector(".m-acct-trigger");
  assert.equal(trigger.getAttribute("aria-label"), "Switch account. Ada Lovelace, Acme");
  assert.equal(trigger.getAttribute("aria-haspopup"), "dialog");
  assert.equal(trigger.getAttribute("aria-expanded"), "false");
  assert.ok(trigger.textContent.includes("Acme"));
  trigger.click();
  await tick();
  assert.equal(trigger.getAttribute("aria-expanded"), "true");
  assert.ok(panel(), "panel open");
  assert.equal(document.querySelector(".m-acct-pop").getAttribute("aria-label"), "Accounts");
  const groups = [...document.querySelectorAll(".m-acct-group")];
  assert.deepEqual(groups.map((g) => g.getAttribute("aria-label")), ["Ada Lovelace", "Alan Turing"]);
  assert.equal(rows().length, 3, "two workspaces + one account without workspaces");
  const current = rows().filter((r) => r.getAttribute("aria-current") === "true");
  assert.equal(current.length, 1);
  assert.ok(current[0].textContent.includes("Acme"));
  assert.ok(current[0].querySelector(".m-acct-check"), "checked");
  assert.ok(current[0].textContent.includes("Pro"), "plan badge");
  assert.equal(current[0].querySelector(".m-badge-count").getAttribute("aria-label"), "3 unread");
  await tick();
  assert.equal(document.activeElement, current[0], "focus starts on the current row");
  assert.equal(document.querySelector(".m-acct-search"), null, "few rows: no search");
  m.dispose();
});

test("AccountSwitcher: arrows, type-ahead and Enter; the switch hook shows a busy row, then the value changes and the panel closes", async () => {
  const value = signal({ account: "ada", workspace: "acme" });
  const calls = [];
  let finish;
  const m = mount(() => h(AccountSwitcher, { accounts: ACCOUNTS, value, onSwitch: (to, a, w) => { calls.push([to, a.id, w?.id ?? null]); return new Promise((r) => { finish = r; }); } }));
  m.el.querySelector(".m-acct-trigger").dispatchEvent(key("ArrowDown"));
  await tick(); await tick();
  const [acme, lab, alan] = rows();
  assert.equal(document.activeElement, acme);
  acme.dispatchEvent(key("ArrowDown"));
  assert.equal(document.activeElement, lab);
  lab.dispatchEvent(key("End"));
  assert.ok(document.activeElement.closest(".m-acct-group"), "End goes to the last control");
  document.activeElement.dispatchEvent(key("l"));
  assert.equal(document.activeElement, lab, "type-ahead finds Lab");
  lab.dispatchEvent(key("a"));
  assert.equal(document.activeElement, lab, "a second letter extends the prefix: 'la' stays on Lab");
  lab.dispatchEvent(key("ArrowDown"));
  assert.equal(document.activeElement, alan);
  alan.click();
  await tick();
  assert.deepEqual(calls, [[{ account: "alan", workspace: null }, "alan", null]]);
  assert.equal(alan.getAttribute("aria-busy"), "true");
  assert.ok(alan.querySelector(".m-acct-spin"), "busy spinner");
  assert.ok(m.el.querySelector(".m-acct-trigger").classList.contains("is-busy"));
  finish();
  await tick(); await tick();
  assert.deepEqual(value(), { account: "alan", workspace: null });
  assert.equal(panel(), null, "closed after the switch");
  assert.equal(m.el.querySelector(".m-acct-trigger").getAttribute("aria-label"), "Switch account. Alan Turing");
  assert.equal(m.el.querySelector(".m-sr-only").textContent, "Switched to Alan Turing");
  m.dispose();
});

test("AccountSwitcher: a failing switch keeps you in place and shows its message; sign out, add, create and sign out of all are hooks", async () => {
  const log = [];
  const value = signal({ account: "ada", workspace: "acme" });
  const m = mount(() => h(AccountSwitcher, { accounts: ACCOUNTS, value,
    onSwitch: () => Promise.reject(new Error("Session expired")),
    onSignOut: (a) => { log.push(`out:${a.id}`); }, onAddAccount: () => { log.push("add"); },
    onCreateWorkspace: (a) => { log.push(`new:${a.id}`); }, onSignOutAll: () => { log.push("all"); } }));
  m.el.querySelector(".m-acct-trigger").click();
  await tick();
  rows()[1].click();
  await tick(); await tick();
  assert.deepEqual(value(), { account: "ada", workspace: "acme" });
  assert.ok(panel(), "stays open");
  assert.ok(document.querySelector(".m-acct-error").textContent.includes("Session expired"));
  const outs = [...document.querySelectorAll(".m-acct-out")];
  assert.equal(outs[0].getAttribute("aria-label"), "Sign out of Ada Lovelace");
  outs[1].click();
  document.querySelector(".m-acct-new").click();
  document.querySelector(".m-acct-add").click();
  document.querySelector(".m-acct-all").click();
  await tick();
  assert.deepEqual(log, ["out:alan", "new:ada", "add", "all"]);
  m.dispose();
});

test("AccountSwitcher: search with many rows, own labels, compact trigger, own motion", async () => {
  const many = Array.from({ length: 8 }, (_, i) => ({ id: `u${i}`, name: `User ${i}`, email: `u${i}@example.com` }));
  many.push({ id: "z", name: "Zeynep", workspaces: [{ id: "kedi", name: "Kedi Kulübü" }] });
  const played = [];
  const value = signal({ account: "u0" });
  const m = mount(() => h(AccountSwitcher, { accounts: many, value, compact: true, motion: (el) => { played.push(el.className); },
    labels: { panel: "Hesaplar", search: "Ara", empty: "Yok", trigger: (a) => `Hesap: ${a}` } }));
  const trigger = m.el.querySelector(".m-acct-trigger");
  assert.ok(trigger.classList.contains("is-compact"));
  assert.equal(trigger.querySelector(".m-acct-trigger-text"), null, "compact: avatar only");
  assert.equal(trigger.getAttribute("aria-label"), "Hesap: User 0");
  trigger.click();
  await tick(); await tick();
  const input = document.querySelector(".m-acct-search input");
  assert.ok(input, "search shown");
  assert.equal(input.getAttribute("aria-label"), "Ara");
  assert.equal(document.activeElement, input, "focus starts in the search");
  input.value = "kedi";
  input.dispatchEvent(new globalThis.Event("input", { bubbles: true }));
  await tick();
  assert.equal(rows().length, 1);
  assert.ok(rows()[0].textContent.includes("Kedi Kulübü"));
  input.dispatchEvent(key("ArrowDown"));
  assert.equal(document.activeElement, rows()[0]);
  input.value = "qqq";
  input.dispatchEvent(new globalThis.Event("input", { bubbles: true }));
  await tick();
  assert.ok(document.querySelector(".m-acct-list").textContent.includes("Yok"));
  input.value = "";
  input.dispatchEvent(new globalThis.Event("input", { bubbles: true }));
  await tick();
  setReducedMotion(false);
  rows().find((r) => r.textContent.includes("Kedi")).click();
  await tick(); await tick(); await tick();
  assert.deepEqual(value(), { account: "z", workspace: "kedi" });
  assert.deepEqual(played, ["m-acct-trigger-avatar"], "own motion plays on the avatar after a switch");
  setReducedMotion(true);
  m.dispose();
});
