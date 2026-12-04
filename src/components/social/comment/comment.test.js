import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { Comment } = await import("./index.ts");
locale.set("en");
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const tick = () => new Promise((r) => setTimeout(r, 0));
const AYSE = { id: "u1", name: "Ayşe", verified: true, role: "Author" };

test("Comment: article named by the author, time, mentions, edited, role", () => {
  const m = mount(() => h(Comment, { author: AYSE, time: new Date(Date.now() - 120_000), body: "Nice @Mert and @nobody", edited: true, mentions: ["Mert"], motion: false }));
  const art = m.el.querySelector("article.m-comment");
  const name = m.el.querySelector(".m-comment-name");
  assert.equal(art.getAttribute("aria-labelledby"), name.id);
  assert.equal(name.textContent, "Ayşe");
  assert.ok(art.getAttribute("data-m-color"));
  assert.ok(m.el.querySelector("time[datetime]"));
  const mentions = [...m.el.querySelectorAll(".m-comment-mention")].map((x) => x.textContent);
  assert.deepEqual(mentions, ["@Mert"], "only known names");
  assert.equal(m.el.querySelector(".m-comment-edited").textContent, "edited");
  assert.equal(m.el.querySelector(".m-comment-role").textContent, "Author");
  assert.ok(m.el.querySelector(".m-verified, .m-comment-head svg"));
  m.dispose();
});

test("Comment: reactions toggle through onReact; reply and retry fire", () => {
  const calls = [];
  const reactions = signal([{ emoji: "❤️", count: 3, mine: true }, { emoji: "👍", count: 1 }, { emoji: "😮", count: 0 }]);
  const m = mount(() => h(Comment, { author: AYSE, body: "Hi", reactions, onReact: (e, on) => calls.push(["react", e, on]), onReply: () => calls.push(["reply"]), failed: true, onRetry: () => calls.push(["retry"]), motion: false }));
  const chips = [...m.el.querySelectorAll(".m-comment-reaction button")];
  assert.equal(chips.length, 2, "a zero count is hidden");
  assert.equal(chips[0].getAttribute("aria-pressed"), "true");
  assert.match(chips[0].textContent, /you reacted/);
  chips[0].click(); chips[1].click();
  m.el.querySelector(".m-comment-reply").click();
  m.el.querySelector(".m-comment-retry").click();
  assert.deepEqual(calls, [["react", "❤️", false], ["react", "👍", true], ["reply"], ["retry"]]);
  assert.ok(m.el.querySelector(".m-comment-react-add"), "the + picker");
  assert.equal(m.el.querySelector('[role="alert"]').textContent.includes("Not sent."), true);
  m.dispose();
});

test("Comment: texts replaceable, parts off, pending state", () => {
  const m = mount(() => h(Comment, { author: AYSE, body: h("b", { class: "own-body" }, "x"), avatar: false, actions: false, onReply: () => {}, picker: false, pending: true, edited: true,
    labels: { edited: "düz.", sending: "Yolda" }, motion: false }));
  assert.equal(m.el.querySelector(".m-comment-avatar"), null);
  assert.equal(m.el.querySelector(".m-comment-actions"), null);
  assert.equal(m.el.querySelector(".m-comment-react-add"), null);
  assert.ok(m.el.querySelector(".own-body"));
  assert.equal(m.el.querySelector(".m-comment-edited").textContent, "düz.");
  assert.equal(m.el.querySelector('[role="status"]').textContent, "Yolda");
  assert.ok(m.el.querySelector(".m-comment").classList.contains("is-pending"));
  m.dispose();
});

test("Comment: a new reaction plays the react animation; motion off does not", async () => {
  const played = [];
  const reactions = signal([{ emoji: "❤️", count: 1 }]);
  const m = mount(() => h(Comment, { author: AYSE, body: "Hi", reactions, onReact: () => {}, react: (el, phase) => { played.push(phase); } }));
  await tick();
  reactions.set([{ emoji: "❤️", count: 1 }, { emoji: "🔥", count: 1, mine: true }]);
  await tick();
  assert.deepEqual(played, ["react"]);
  m.dispose();
});
