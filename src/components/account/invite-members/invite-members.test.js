import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { InviteMembers } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
setReducedMotion(true);
const tick = () => new Promise((r) => setTimeout(r, 0));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const NOW = new Date(2026, 5, 15, 12, 0);
const DAY = 86400000;

// type into the address field: the delimiters split the text into tokens
const type = (root, text) => {
  const input = root.querySelector(".m-tags input");
  input.value = text;
  input.dispatchEvent(new globalThis.Event("input", { bubbles: true }));
};
const tags = (root) => [...root.querySelectorAll(".m-tag")].map((x) => x.dataset.tag);
const sendButton = (root) => root.querySelector(".m-invite-send");

test("InviteMembers: pasted addresses become tokens; invalid ones are marked and hold Send back with a reason", async () => {
  const m = mount(() => h(InviteMembers, { onSend: () => {} }));
  assert.equal(sendButton(m.el).disabled, true, "nothing to send yet");
  type(m.el, "Ada@Example.com, bad@, alan@example.com ");
  await tick();
  assert.deepEqual(tags(m.el), ["ada@example.com", "bad@", "alan@example.com"], "lower-cased, split at commas and spaces");
  const badTag = m.el.querySelector('.m-tag[data-tag="bad@"]');
  assert.equal(badTag.getAttribute("data-m-color"), "danger");
  assert.ok(badTag.textContent.includes("Not a valid e-mail address"), "said to screen readers");
  assert.equal(sendButton(m.el).disabled, true);
  const why = m.el.querySelector(".m-invite-why");
  assert.equal(why.textContent, "Fix or remove: bad@");
  assert.equal(sendButton(m.el).getAttribute("aria-describedby"), why.id);
  badTag.dispatchEvent(new globalThis.KeyboardEvent("keydown", { key: "Delete", bubbles: true, cancelable: true }));
  await tick();
  assert.equal(sendButton(m.el).disabled, false);
  assert.equal(why.textContent, "");
  m.dispose();
});

test("InviteMembers: role with its description, message, seats; over the limit disables Send", async () => {
  const left = signal(1);
  const m = mount(() => h(InviteMembers, { onSend: () => {}, seatsLeft: left, seatsTotal: 5 }));
  assert.equal(m.el.querySelector(".m-invite-seats-text").textContent, "1 of 5 seats left");
  assert.ok(m.el.querySelector(".m-invite-role").textContent.includes("Creates and edits the work of the team."), "member is picked at first, its hint shown");
  const admin = [...m.el.querySelectorAll(".m-invite-role button, .m-invite-role [role=radio]")].find((b) => b.textContent.includes("Admin"));
  admin.click();
  await tick();
  assert.ok(m.el.querySelector(".m-invite-role").textContent.includes("Manages members"), "the hint follows the role");
  assert.ok(m.el.querySelector(".m-invite-message textarea"), "message field");
  type(m.el, "a@example.com b@example.com ");
  await tick();
  assert.equal(sendButton(m.el).disabled, true);
  assert.equal(m.el.querySelector(".m-invite-why").textContent, "Not enough seats: 2 to invite, 1 left");
  left.set(3);
  await tick();
  assert.equal(sendButton(m.el).disabled, false);
  m.dispose();
});

test("InviteMembers: Send calls the hook with the request, shows the result per address and keeps the failed ones", async () => {
  const calls = [];
  let finish;
  const m = mount(() => h(InviteMembers, { onSend: (r) => { calls.push(r); return new Promise((ok) => { finish = ok; }); }, defaultRole: "guest" }));
  type(m.el, "a@example.com,b@example.com,c@example.com,");
  m.el.querySelector(".m-invite-message textarea").value = "  Welcome!  ";
  m.el.querySelector(".m-invite-message textarea").dispatchEvent(new globalThis.Event("input", { bubbles: true }));
  await tick();
  sendButton(m.el).click();
  await tick();
  assert.deepEqual(calls, [{ emails: ["a@example.com", "b@example.com", "c@example.com"], role: "guest", message: "Welcome!" }]);
  assert.equal(sendButton(m.el).getAttribute("aria-busy"), "true");
  finish([{ email: "a@example.com", status: "sent" }, { email: "b@example.com", status: "member" }, { email: "c@example.com", status: "failed", error: "Mailbox full" }]);
  await tick(); await tick();
  const rows = [...m.el.querySelectorAll(".m-invite-result")];
  assert.deepEqual(rows.map((r) => `${r.querySelector(".m-listrow-title").textContent} ${r.querySelector(".m-badge").textContent}`),
    ["a@example.com Sent", "b@example.com Already a member", "c@example.com Mailbox full"]);
  assert.deepEqual(tags(m.el), ["c@example.com"], "the failed address stays to be tried again");
  m.dispose();
});

test("InviteMembers: a rejected send shows its message; pending invitations with time ago, Resend and Revoke; the invite link", async () => {
  const log = [];
  const m = mount(() => h(InviteMembers, {
    onSend: () => Promise.reject(new Error("Server is busy")), now: NOW,
    pending: [{ id: "p1", email: "eve@example.com", role: "admin", sentAt: NOW.getTime() - 3 * DAY }],
    onResend: (i) => { log.push(`resend:${i.id}`); }, onRevoke: (i) => { log.push(`revoke:${i.id}`); },
    inviteLink: { url: "https://example.com/join/abc", expiresAt: NOW.getTime() + 5 * DAY },
    labels: { send: "Davet et", pending: "Bekleyenler" },
  }));
  assert.equal(sendButton(m.el).textContent, "Davet et");
  const row = m.el.querySelector(".m-invite-pending-row");
  assert.ok(row.textContent.includes("Admin · Sent 3 days ago"));
  assert.ok(m.el.querySelector(".m-invite-pending").textContent.includes("Bekleyenler"));
  m.el.querySelector(".m-invite-resend").click();
  m.el.querySelector(".m-invite-revoke").click();
  assert.equal(m.el.querySelector(".m-invite-revoke").getAttribute("aria-label"), "Revoke: eve@example.com");
  await tick();
  assert.deepEqual(log, ["resend:p1", "revoke:p1"]);
  assert.equal(m.el.querySelector(".m-invite-link input").value, "https://example.com/join/abc");
  assert.ok(m.el.querySelector(".m-copy"), "copy button");
  assert.equal(m.el.querySelector(".m-invite-expires").textContent, "Expires in 5 days");
  type(m.el, "x@example.com,");
  await tick();
  sendButton(m.el).click();
  await tick(); await tick();
  assert.equal(m.el.querySelector(".m-invite-error").textContent, "Server is busy");
  assert.deepEqual(tags(m.el), ["x@example.com"], "nothing is lost on a failure");
  m.dispose();
});

test("InviteMembers: own motion plays when the results come in; motion off does not", async () => {
  setReducedMotion(false);
  const played = [];
  const m = mount(() => [
    h(InviteMembers, { class: "own", onSend: () => {}, motion: (el) => { played.push(el.className); } }),
    h(InviteMembers, { class: "off", onSend: () => {}, motion: false }),
  ]);
  for (const cls of ["own", "off"]) {
    const root = m.el.querySelector(`.${cls}`);
    type(root, "a@example.com,");
    await tick();
    sendButton(root).click();
    await tick(); await tick();
  }
  assert.deepEqual(played, ["m-invite-results"]);
  setReducedMotion(true);
  m.dispose();
});
