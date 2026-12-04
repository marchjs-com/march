import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { Inbox } = await import("./index.ts");
locale.set("en");
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const now = Date.now();
const THREADS = [
  { id: "t1", from: "Ayşe", subject: "Saturday ride", snippet: "Meet at 9?", time: now - 60_000, unread: true, labels: ["team"], mention: true },
  { id: "t2", from: ["Mert", "Can"], subject: "Photos", snippet: "Uploaded", time: now - 3_600_000, starred: true, attachments: 3 },
  { id: "t3", from: { name: "Ece", color: "brand-green" }, subject: "Invoice", snippet: "Paid", time: now - 2 * 86_400_000, pinned: true },
];
const LABELS = [{ id: "team", name: "Team", color: "brand-blue" }];
const rows = (el) => [...el.querySelectorAll(".m-inbox-row")].map((r) => r.getAttribute("data-id"));

test("Inbox: region, rows with pinned first, unread, marks; labels as chips", async () => {
  const m = mount(() => h(Inbox, { threads: THREADS, labels: LABELS, labelsAs: "chips", layout: "split", motion: false }));
  await tick();
  const root = m.el.querySelector(".m-inbox");
  assert.equal(root.getAttribute("role"), "region");
  assert.equal(root.getAttribute("aria-label"), "Inbox");
  assert.deepEqual(rows(m.el), ["t3", "t1", "t2"]);
  const t1 = m.el.querySelector('[data-id="t1"] .m-inbox-item');
  assert.ok(t1.classList.contains("is-unread"));
  assert.ok(m.el.querySelector('[data-id="t1"] .m-inbox-mark.is-mention'));
  assert.ok(m.el.querySelector('[data-id="t2"] .m-inbox-mark.is-file'));
  assert.ok(m.el.querySelector(".m-inbox-chips"));
  m.dispose();
});

test("Inbox: opening a thread marks it read and shows the thread pane", async () => {
  const reads = [], opened = [];
  const m = mount(() => h(Inbox, { threads: THREADS, layout: "split", motion: false, onRead: (ids, r) => reads.push([ids, r]), onOpen: (t) => opened.push(t?.id ?? null),
    loadThread: () => [{ id: "m1", from: "Ayşe", text: "Meet at 9?", time: new Date() }] }));
  await tick();
  m.el.querySelector('[data-id="t1"] .m-inbox-item').click();
  await tick(); await tick();
  assert.deepEqual(opened, ["t1"]);
  assert.deepEqual(reads, [[["t1"], true]]);
  assert.ok(m.el.querySelector(".m-inbox-thread"));
  assert.equal(m.el.querySelector(".m-inbox-tsubject").textContent, "Saturday ride");
  m.dispose();
});

test("Inbox: search filters, empty view text replaceable", async () => {
  const q = signal("");
  const m = mount(() => h(Inbox, { threads: THREADS, query: q, layout: "split", motion: false, texts: { empty: (v, s) => `none for ${s}` } }));
  await tick();
  q.set("invoice"); await tick(250);
  assert.deepEqual(rows(m.el), ["t3"]);
  q.set("zzz"); await tick(250);
  assert.match(m.el.querySelector(".m-inbox-empty").textContent, /none for zzz/);
  m.dispose();
});

test("Inbox: archive from the thread header rolls back when the hook rejects", async () => {
  const m = mount(() => h(Inbox, { threads: THREADS, open: "t2", layout: "split", motion: false, onArchive: () => Promise.reject(new Error("x")) }));
  await tick();
  const btn = [...m.el.querySelectorAll(".m-inbox-tacts button")].find((b) => /Archive/.test(b.getAttribute("aria-label") ?? ""));
  btn.click();
  await tick();
  await tick(); await tick();
  assert.ok(rows(m.el).includes("t2"), "back after the rejection");
  m.dispose();
});
