import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, setLocale } = await import("../../../index.ts");
const { ActionApproval, approvalCard, lineDiff } = await import("./index.ts");

setLocale("en");
const tick = (ms = 5) => new Promise((r) => setTimeout(r, ms));
const until = async (ok, ms = 4000) => { const end = Date.now() + ms; while (!ok() && Date.now() < end) await tick(10); };
const mount = (view) => { const el = document.createElement("div"); document.body.appendChild(el); return [el, render(view, el)]; };
const btn = (el, cls) => el.querySelector(`.${cls}`);

test("ActionApproval: an agent's request as it is: title, tool, danger → high risk, reason describes the group, input as JSON", () => {
  const [el, dispose] = mount(() => h(ActionApproval, { request: { id: "r1", tool: "fs.delete", title: "Delete old logs", input: { path: "/logs", days: 30 }, danger: true, reason: "The disk is 92% full" }, motion: false }));
  const card = el.querySelector(".m-approval");
  assert.ok(card.classList.contains("m-approval-high"));
  assert.equal(card.getAttribute("role"), "group");
  const title = el.querySelector("#" + card.getAttribute("aria-labelledby"));
  assert.equal(title.textContent, "Delete old logs");
  assert.equal(el.querySelector(".m-approval-tool").textContent, "fs.delete");
  assert.equal(el.querySelector("#" + card.getAttribute("aria-describedby")).textContent, "The disk is 92% full");
  assert.equal(el.querySelector(".m-approval-risk").textContent, "High risk");
  assert.ok(el.querySelector(".m-approval-preview .m-json") || el.querySelector(".m-approval-preview").textContent.includes("path"));
  assert.ok(btn(el, "m-approval-approve").classList.contains("m-btn-danger"));
  dispose();
});

test("ActionApproval: Approve resolves { ok, input } with the edited parameters and the note; the card folds into a receipt", async () => {
  const { view, decision } = approvalCard({ tool: "mail.send", title: "Send the report", input: { to: "team@example.test", copies: 1, urgent: false }, danger: false }, { editable: true, note: true, motion: false });
  const [el, dispose] = mount(view);
  assert.ok(el.querySelector(".m-approval").classList.contains("m-approval-low"));
  const to = el.querySelector(".m-approval-params input");
  to.value = "boss@example.test"; to.dispatchEvent(new Event("input", { bubbles: true }));
  const note = el.querySelector(".m-approval-note input");
  note.value = "Add the chart"; note.dispatchEvent(new Event("input", { bubbles: true }));
  btn(el, "m-approval-approve").click();
  const d = await decision;
  assert.equal(d.ok, true);
  assert.equal(d.by, "approve");
  assert.equal(d.note, "Add the chart");
  assert.equal(d.input.to, "boss@example.test");
  assert.equal(d.input.copies, 1);
  assert.equal(el.querySelector(".m-approval"), null);
  const r = el.querySelector(".m-approval-receipt");
  assert.equal(r.getAttribute("role"), "status");
  assert.ok(r.textContent.includes("Approved"));
  assert.ok(r.querySelector(".m-checkmark.is-yes"));
  dispose();
});

test("ActionApproval: Deny, Always allow and Undo; own texts; no Always button when switched off", async () => {
  const seen = [];
  let undone = 0;
  const [el, dispose] = mount(() => [
    h(ActionApproval, { class: "a", title: "Run tests", tool: "shell", motion: false, onDecide: (d) => seen.push(d), onUndo: () => { undone++; }, labels: { deny: "Reddet", approve: "Onayla", always: "Hep izin ver", undo: "Geri al", denied: "Reddedildi" } }),
    h(ActionApproval, { class: "b", title: "Push", allowAlways: false, motion: false, onDecide: (d) => seen.push(d) }),
  ]);
  const a = () => el.querySelector(".a");
  assert.equal(btn(a(), "m-approval-deny").textContent, "Reddet");
  btn(a(), "m-approval-deny").click();
  assert.equal(seen[0].ok, false);
  assert.equal(seen[0].by, "deny");
  assert.ok(el.querySelector(".m-approval-receipt.is-no").textContent.includes("Reddedildi"));
  el.querySelector(".m-approval-undo").click();
  await tick();
  assert.equal(undone, 1);
  btn(a(), "m-approval-always").click();
  assert.deepEqual([seen[1].ok, seen[1].always, seen[1].by], [true, true, "always"]);
  assert.equal(el.querySelector(".b .m-approval-always"), null);
  dispose();
});

test("ActionApproval: the request's signal closes it as denied; a countdown denies by itself; a diff and a list preview", async () => {
  const ctl = new AbortController();
  const { view, decision } = approvalCard({ title: "Rename", signal: ctl.signal }, { motion: false, changes: { before: "a\nb\nc", after: "a\nB\nc" } });
  const [el, dispose] = mount(view);
  assert.equal(el.querySelectorAll(".m-approval-line.is-add").length, 1);
  assert.equal(el.querySelector("del.m-approval-line").textContent.trim().endsWith("b"), true);
  ctl.abort();
  const d = await decision;
  assert.deepEqual([d.ok, d.by], [false, "abort"]);
  assert.ok(el.querySelector(".m-approval-receipt").textContent.includes("Cancelled"));
  dispose();

  const got = [];
  const [el2, dispose2] = mount(() => h(ActionApproval, { title: "Wipe", risk: "high", timeout: 1, changes: ["a.txt", "b.txt"], onDecide: (x) => got.push(x), motion: false, autoFocus: false }));
  assert.equal(el2.querySelectorAll(".m-approval-list li").length, 2);
  assert.ok(el2.querySelector(".m-approval-timer-text").textContent.includes("1"));
  await until(() => got.length > 0);
  assert.deepEqual([got[0].ok, got[0].by], [false, "timeout"]);
  dispose2();
});

test("ActionApproval: a decision from outside shows the receipt; lineDiff", () => {
  const [el, dispose] = mount(() => h(ActionApproval, { title: "Book the room", decision: { ok: true, by: "approve", at: Date.now() } }));
  assert.ok(el.querySelector(".m-approval-receipt.is-ok"));
  dispose();
  assert.deepEqual(lineDiff("x\ny", "x\nz").map((l) => l.op), ["same", "del", "add"]);
});
