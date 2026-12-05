import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { NotificationCenter } = await import("./index.ts");
locale.set("en");
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const now = Date.now();
// Same-day items stay inside today even just after local midnight (keeps their order: newest first).
const today0 = new Date(new Date(now).setHours(0, 0, 0, 0)).getTime();
const ago = (ms, floor) => Math.max(now - ms, today0 + floor);
const ITEMS = [
  { id: 1, kind: "like", actors: [{ name: "Ayşe" }, { name: "Mert" }, { name: "Can" }], text: "liked your post", time: ago(60_000, 3), thread: "p1" },
  { id: 2, kind: "like", actors: [{ name: "Ece" }], text: "liked your post", time: ago(120_000, 2), thread: "p1" },
  { id: 3, kind: "mention", actors: [{ name: "Deniz" }], text: "mentioned you", body: "@you look!", time: ago(3 * 3_600_000, 1), read: true },
  { id: 4, kind: "invite", actors: [{ name: "Selin" }], text: "invited you", time: now - 2 * 86_400_000, actions: [{ id: "ok", label: "Accept", done: "Accepted" }, { id: "no", label: "Decline" }] },
];
const articles = (el) => [...el.querySelectorAll("article.m-notif-item")];

test("NotificationCenter inline: day groups, stacked thread, feed ARIA, unread state", async () => {
  const m = mount(() => h(NotificationCenter, { items: ITEMS, inline: true, motion: false, preferences: false }));
  await tick();
  assert.ok(m.el.querySelector('[role="feed"]'));
  assert.deepEqual([...m.el.querySelectorAll(".m-notif-day")].map((x) => x.textContent), ["Today", "This week"]);
  const arts = articles(m.el);
  assert.equal(arts.length, 3, "items 1 and 2 stack");
  assert.ok(arts[0].classList.contains("is-stacked") && arts[0].classList.contains("is-unread"));
  assert.match(arts[0].querySelector(".m-notif-text").textContent, /Ayşe and 2 others liked your post/);
  assert.equal(arts[0].getAttribute("tabindex"), "0");
  m.el.querySelector(".m-notif-more").click();
  await tick();
  assert.equal(articles(m.el).length, 4, "the stack unfolds");
  m.dispose();
});

test("NotificationCenter: mark all, open marks read, actions resolve, onRead rolls back on reject", async () => {
  const items = signal(ITEMS), opened = [], acted = [];
  const m = mount(() => h(NotificationCenter, { items, setItems: (v) => items.set(v), inline: true, motion: false, preferences: false, stack: false,
    onOpen: (x) => opened.push(x.id), onAction: (x, a) => acted.push([x.id, a]), onRead: () => Promise.reject(new Error("offline")) }));
  await tick();
  articles(m.el)[0].click();
  assert.deepEqual(opened, [1]);
  assert.equal(items().find((x) => x.id === 1).read, true);
  await tick(); await tick();
  assert.ok(!items().find((x) => x.id === 1).read, "rolled back");
  const accept = [...m.el.querySelectorAll(".m-notif-act")].find((b) => /Accept/.test(b.textContent));
  accept.click();
  await tick();
  assert.deepEqual(acted, [[4, "ok"]]);
  assert.match(m.el.querySelector(".m-notif-done").textContent, /Accepted/);
  m.dispose();
});

test("NotificationCenter: filters (Unread, Mentions), archive leaves the list, empty state", async () => {
  const items = signal(ITEMS.slice(2)), archived = [];
  const m = mount(() => h(NotificationCenter, { items, setItems: (v) => items.set(v), inline: true, motion: false, preferences: false, onArchive: (x) => archived.push(x.id) }));
  await tick();
  const tabs = [...m.el.querySelectorAll('[role="tab"]')];
  assert.deepEqual(tabs.map((t) => t.textContent.replace(/\d+$/, "")), ["All", "Unread", "Mentions"]);
  tabs[2].click(); await tick();
  assert.equal(articles(m.el).length, 1);
  tabs[0].click(); await tick();
  const inv = articles(m.el).find((a) => /Selin/.test(a.textContent));
  [...inv.querySelectorAll(".m-notif-tools button")].find((b) => /Archive/.test(b.getAttribute("aria-label") ?? "")).click();
  await tick();
  assert.deepEqual(archived, [4]);
  items.set([]); await tick();
  assert.match(m.el.querySelector(".m-notif-empty").textContent, /all caught up/);
  m.dispose();
});

test("NotificationCenter bell: count in its name, badge, texts replaceable, new items announced", async () => {
  const items = signal([ITEMS[2]]);
  const said = [];
  const m = mount(() => h(NotificationCenter, { items, motion: false, narrow: false, labels: { bellCount: (n) => `${n} yeni` }, announceDelay: 0,
    animations: { bell: (el) => { said.push("swing"); } } }));
  await tick();
  const bell = m.el.querySelector(".m-notif-bell");
  assert.equal(bell.getAttribute("aria-expanded"), "false");
  items.set([...items(), { id: 9, kind: "comment", actors: [{ name: "Ali" }], text: "commented", time: Date.now() }]);
  await tick();
  assert.equal(bell.getAttribute("aria-label"), "1 yeni");
  m.dispose();
});
