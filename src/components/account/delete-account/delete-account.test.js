import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { DeleteAccount } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
setReducedMotion(true);
const tick = () => new Promise((r) => setTimeout(r, 0));
const until = async (fn, n = 50) => { for (let i = 0; i < n && !fn(); i++) await new Promise((r) => setTimeout(r, 5)); return fn(); };
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const NOW = new Date(2026, 5, 15, 12, 0);
const now = () => NOW;
const at = (days) => new Date(NOW.getTime() + days * 864e5);
const button = (root, text) => [...root.querySelectorAll("button")].find((b) => b.textContent.includes(text));
const type = (input, text) => { input.value = text; input.dispatchEvent(new globalThis.Event("input", { bubbles: true })); };
const key = (k) => new globalThis.KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true });

test("DeleteAccount: a named danger region with what goes, what stays, reasons, feedback and a locked danger button", () => {
  const m = mount(() => h(DeleteAccount, { onDelete: () => {}, now }));
  const root = m.el.querySelector(".m-del");
  assert.equal(root.tagName, "SECTION");
  assert.equal(root.getAttribute("aria-label"), "Delete your account");
  assert.equal(root.querySelectorAll(".m-del-list li").length, 4);
  assert.ok(root.textContent.includes("What we keep"));
  assert.ok(root.textContent.includes("Privacy concerns"), "reason chips");
  assert.ok(root.querySelector("textarea"), "feedback");
  assert.ok(root.textContent.includes("Type DELETE to confirm"));
  const go = root.querySelector(".m-del-submit");
  assert.ok(go.classList.contains("m-btn-danger") || go.className.includes("danger"));
  assert.equal(go.disabled, true, "locked until the word is typed");
  m.dispose();
});

test("DeleteAccount: typing the e-mail (any case) unlocks; Enter deletes without a dialog; the grace state shows the date and days left", async () => {
  const calls = [];
  const m = mount(() => h(DeleteAccount, { confirmWith: "ada@example.com", confirmDialog: false, now, graceDays: 14, onDelete: (r) => { calls.push(r); }, onCancelDeletion: () => {} }));
  const root = m.el.querySelector(".m-del");
  const input = root.querySelector(".m-del-type");
  type(input, "ada@example");
  await tick();
  assert.equal(root.querySelector(".m-del-submit").disabled, true);
  type(input, "  ADA@example.com ");
  await tick();
  assert.equal(root.querySelector(".m-del-submit").disabled, false);
  const fb = root.querySelector("textarea");
  fb.value = "  Too many e-mails "; fb.dispatchEvent(new globalThis.Event("input", { bubbles: true }));
  input.dispatchEvent(key("Enter"));
  assert.ok(await until(() => root.classList.contains("is-scheduled")));
  assert.deepEqual(calls, [{ reason: null, feedback: "Too many e-mails" }]);
  assert.ok(root.textContent.includes("Your account will be deleted on Jun 29"), root.textContent);
  assert.ok(root.textContent.includes("14 days left"));
  assert.ok(button(root, "Cancel deletion"));
  m.dispose();
});

test("DeleteAccount: the confirm dialog asks once more; cancel keeps the form, OK calls the hook with the reason", async () => {
  const calls = [];
  const m = mount(() => h(DeleteAccount, { now, reasons: ["Too slow", "Other"], onDelete: (r) => { calls.push(r); return at(30); } }));
  const root = m.el.querySelector(".m-del");
  button(root.querySelector(".m-del-reason"), "Too slow").click();
  type(root.querySelector(".m-del-type"), "delete");
  await tick();
  root.querySelector(".m-del-submit").click();
  assert.ok(await until(() => document.querySelector("[role=alertdialog]")), "a confirm dialog");
  document.querySelector("[role=alertdialog] [data-cancel]").click();
  await until(() => !document.querySelector("[role=alertdialog]"));
  assert.deepEqual(calls, []);
  root.querySelector(".m-del-submit").click();
  assert.ok(await until(() => document.querySelector("[role=alertdialog] [data-ok]")));
  document.querySelector("[role=alertdialog] [data-ok]").click();
  assert.ok(await until(() => calls.length === 1));
  assert.equal(calls[0].reason, "Too slow");
  assert.ok(await until(() => root.textContent.includes("30 days left")));
  m.dispose();
});

test("DeleteAccount: the app's scheduled date shows the grace state; Cancel deletion runs the undo hook and its error", async () => {
  const when = signal(at(3).toISOString()), log = [];
  let fail = true;
  const m = mount(() => h(DeleteAccount, { scheduled: when, now, onExport: () => log.push("export"), onCancelDeletion: () => { log.push("undo"); if (fail) throw new Error("Offline"); when.set(null); } }));
  const root = m.el.querySelector(".m-del");
  assert.ok(root.classList.contains("is-scheduled"));
  assert.ok(root.textContent.includes("3 days left"));
  button(root, "Download your data first").click();
  button(root, "Cancel deletion").click();
  await tick(); await tick();
  assert.ok(root.textContent.includes("Offline"), "the hook's error");
  fail = false;
  button(root, "Cancel deletion").click();
  assert.ok(await until(() => !root.classList.contains("is-scheduled")));
  assert.ok(root.querySelector(".m-del-type"), "back to the form");
  assert.deepEqual(log, ["export", "undo", "undo"]);
  await tick();
  assert.ok(root.textContent.includes("Deletion cancelled"), "said politely");
  m.dispose();
});

test("DeleteAccount: own labels, lists and icons, parts off, motion off and own motion", async () => {
  setReducedMotion(null);
  const when = signal(null), played = [];
  const m = mount(() => [
    h(DeleteAccount, { scheduled: when, now, deletes: ["Projeler"], keeps: false, reasons: false, feedback: false, icons: { warning: false, item: "•" }, motion: false,
      labels: { title: "Hesabı kapat", typeToConfirm: (w) => `${w} yaz`, submit: "Kapat", daysLeft: (n) => `${n} gün` }, confirmWith: "evet" }),
    h(DeleteAccount, { scheduled: when, now, motion: (el, state) => { played.push(state); } }),
  ]);
  const [a] = m.el.querySelectorAll(".m-del");
  assert.equal(a.getAttribute("aria-label"), "Hesabı kapat");
  assert.equal(a.querySelectorAll(".m-del-list li").length, 1);
  assert.equal(a.querySelector(".m-del-keeps"), null);
  assert.equal(a.querySelector(".m-del-reason"), null);
  assert.equal(a.querySelector("textarea"), null);
  assert.equal(a.querySelector(".m-del-head .m-del-icon"), null, "warning icon off");
  assert.ok(a.textContent.includes("evet yaz") && a.textContent.includes("Kapat"));
  when.set(at(2));
  await tick();
  assert.ok(a.textContent.includes("2 gün"));
  assert.deepEqual(played, ["scheduled"]);
  m.dispose();
  setReducedMotion(true);
});
