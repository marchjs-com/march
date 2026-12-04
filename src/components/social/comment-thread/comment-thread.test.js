import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { CommentThread } = await import("./index.ts");
locale.set("en");
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const ME = { id: "me", name: "Deniz" };
const T = (m) => new Date(Date.now() - m * 60_000);
const LIST = [
  { id: "a", author: { id: "u1", name: "Ayşe" }, time: T(50), body: "First", reactions: [{ emoji: "❤️", count: 1 }] },
  { id: "b", author: { id: "u2", name: "Mert" }, time: T(40), body: "Second", reactions: [{ emoji: "👍", count: 5 }] },
  { id: "a1", parentId: "a", author: { id: "u2", name: "Mert" }, time: T(30), body: "r1" },
  { id: "a2", parentId: "a", author: { id: "me", name: "Deniz" }, time: T(20), body: "r2" },
  { id: "a3", parentId: "a", author: { id: "u1", name: "Ayşe" }, time: T(10), body: "r3" },
];
const typeIn = (ta, v) => { ta.value = v; ta.dispatchEvent(new Event("input", { bubbles: true })); };

test("CommentThread: nesting, folding replies, count and sort", async () => {
  const comments = signal(LIST);
  const m = mount(() => h(CommentThread, { comments, setComments: (v) => comments.set(v), motion: false }));
  const tops = () => [...m.el.querySelectorAll(".m-thread-item")].filter((x) => x.parentElement.classList.contains("m-thread-list")).map((x) => x.getAttribute("data-comment"));
  assert.deepEqual(tops(), ["a", "b"]);
  assert.match(m.el.querySelector(".m-thread-count-text").textContent, /5 comments/);
  const replies = () => [...m.el.querySelectorAll('[data-comment="a"] .m-thread-replies .m-thread-item')].map((x) => x.getAttribute("data-comment"));
  assert.deepEqual(replies(), ["a1", "a2"]);
  const more = m.el.querySelector(".m-thread-more");
  assert.match(more.textContent, /View 1 more replies/);
  more.click(); await tick();
  assert.deepEqual(replies(), ["a1", "a2", "a3"]);
  // sort: newest, then top
  const seg = [...m.el.querySelectorAll(".m-thread-sort button, .m-thread-sort [role=radio]")];
  seg.find((b) => /Top/.test(b.textContent)).click(); await tick();
  assert.deepEqual(tops(), ["b", "a"]);
  m.dispose();
});

test("CommentThread: optimistic send, saved comment replaces it; failure keeps Retry", async () => {
  const comments = signal([]);
  let reject = false;
  const sent = [];
  const m = mount(() => h(CommentThread, { comments, setComments: (v) => comments.set(v), me: ME, motion: false,
    onSend: (text, parent) => { sent.push([text, parent]); return reject ? Promise.reject(new Error("x")) : Promise.resolve({ id: "srv1", time: new Date(), author: ME, body: text }); } }));
  assert.ok(m.el.querySelector(".m-thread-empty"));
  const ta = m.el.querySelector(".m-thread-composer textarea");
  typeIn(ta, "Hello all");
  m.el.querySelector(".m-thread-send").click();
  assert.equal(comments().length, 1);
  assert.equal(comments()[0].pending, true);
  await tick();
  assert.equal(comments()[0].id, "srv1");
  assert.equal(comments()[0].pending, false);
  reject = true;
  typeIn(m.el.querySelector(".m-thread-composer textarea"), "Oops");
  ta.dispatchEvent(new globalThis.KeyboardEvent("keydown", { key: "Enter", ctrlKey: true, bubbles: true }));
  await tick(); await tick();
  const failed = comments().find((c) => c.body === "Oops");
  assert.equal(failed.failed, true);
  assert.ok(m.el.querySelector(".m-comment-retry"));
  assert.deepEqual(sent, [["Hello all", null], ["Oops", null]]);
  m.dispose();
});

test("CommentThread: reply box under a comment sends with its parent id", async () => {
  const comments = signal(LIST.slice(0, 2));
  const sent = [];
  const m = mount(() => h(CommentThread, { comments, setComments: (v) => comments.set(v), me: ME, onSend: (t, p) => { sent.push([t, p]); }, motion: false }));
  m.el.querySelector('[data-comment="b"] .m-comment-reply').click(); await tick();
  const box = m.el.querySelector('[data-comment="b"] .m-thread-reply-box textarea');
  assert.ok(box);
  typeIn(box, "agreed");
  m.el.querySelector('[data-comment="b"] .m-thread-reply-box .m-thread-send').click();
  await tick();
  assert.deepEqual(sent, [["agreed", "b"]]);
  assert.equal(m.el.querySelector('[data-comment="b"] .m-thread-reply-box'), null, "closed after sending");
  assert.ok(m.el.querySelector('[data-comment="b"] .m-thread-replies'));
  m.dispose();
});

test("CommentThread: reactions roll back on reject; resolved threads fold", async () => {
  const comments = signal([{ ...LIST[0], resolved: true }, LIST[1]]);
  const m = mount(() => h(CommentThread, { comments, setComments: (v) => comments.set(v), me: ME, onReact: () => Promise.reject(new Error("no")), motion: false }));
  assert.ok(m.el.querySelector('[data-comment="a"] .m-thread-folded'));
  m.el.querySelector('[data-comment="b"] .m-comment-reaction button').click();
  assert.equal(comments()[1].reactions[0].count, 6);
  await tick();
  assert.equal(comments()[1].reactions[0].count, 5, "rolled back");
  m.dispose();
});

test("CommentThread: @mention suggestions insert the name; labels replace texts; header off", async () => {
  const m = mount(() => h(CommentThread, { comments: [], me: ME, onSend: () => {}, mentions: [{ name: "Ayşe Kaya" }, { name: "Mert" }], header: false, labels: { send: "Yolla", placeholder: "Yaz" }, motion: false }));
  assert.equal(m.el.querySelector(".m-thread-head"), null);
  assert.equal(m.el.querySelector(".m-thread-send").textContent, "Yolla");
  const ta = m.el.querySelector("textarea");
  assert.equal(ta.getAttribute("placeholder"), "Yaz");
  typeIn(ta, "hi @ay");
  await tick();
  const chips = m.el.querySelectorAll(".m-thread-suggest-chip");
  assert.equal(chips.length, 1);
  chips[0].querySelector("button").click();
  await tick();
  assert.equal(m.el.querySelector("textarea").value, "hi @AyşeKaya ");
  m.dispose();
});

test("CommentThread: a comment from someone else plays enter and is announced", async () => {
  const comments = signal(LIST.slice(0, 1));
  const phases = [];
  const m = mount(() => h(CommentThread, { comments, enter: (el, p) => { phases.push(p); } }));
  await tick();
  comments.set([...comments(), { id: "z", author: { name: "Ece" }, time: new Date(), body: "new!" }]);
  await tick();
  assert.deepEqual(phases, ["enter"]);
  m.dispose();
});
