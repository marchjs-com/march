import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom, Event } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { MentionInput, shiftMentions, mentionMarkup } = await import("./index.ts");

const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const fire = (el, type, init = {}) => { const e = new Event(type, { bubbles: true, cancelable: true, ...init }); el.dispatchEvent(e); return e; };
// the fake DOM has no selection: the caret is set by hand, at the end unless given
const type = (el, v, caret = v.length) => { el.value = v; el.selectionStart = el.selectionEnd = caret; fire(el, "input"); };
const key = (el, k) => fire(el, "keydown", { key: k });
const people = [{ id: 1, label: "Ayşe Yılmaz", hint: "@ayse" }, { id: 2, label: "Ali Kaya" }, { id: 3, label: "Bora Can" }];

test("MentionInput: @ opens the list at the trigger, Enter makes a token, the value is structured", async () => {
  const v = signal({ text: "", mentions: [] });
  const got = [];
  const { el, dispose } = mount(() => h(MentionInput, { "bind:value": v, triggers: [{ char: "@", items: people }], onMention: (m) => got.push(m.id) }));
  const ta = el.querySelector("textarea");
  assert.equal(ta.getAttribute("aria-autocomplete"), "list");
  type(ta, "Hi @a");
  await tick();
  const opts = document.querySelectorAll("[role=option]").map((o) => o.textContent);
  assert.deepEqual(opts.map((o) => o.split("@")[0]), ["Ayşe Yılmaz", "Ali Kaya", "Bora Can"].filter((n) => n.toLowerCase().includes("a")));
  assert.equal(ta.getAttribute("aria-expanded"), "true");
  assert.ok(ta.getAttribute("aria-activedescendant"));
  assert.ok(el.querySelector(".m-mention-at"), "the list is anchored at the trigger");
  key(ta, "ArrowDown");
  key(ta, "Enter");
  assert.deepEqual(v(), { text: "Hi @Ali Kaya ", mentions: [{ trigger: "@", id: 2, label: "Ali Kaya", start: 3, end: 12 }] });
  assert.deepEqual(got, [2]);
  assert.equal(ta.getAttribute("aria-expanded"), "false");
  const mark = el.querySelector(".m-mention-token");
  assert.equal(mark.textContent, "@Ali Kaya");
  assert.equal(el.querySelector(".m-mention-hl").getAttribute("aria-hidden"), "true");
  dispose();
});

test("MentionInput: edits shift tokens, touching one drops it, Backspace after a token removes it whole", async () => {
  const v = signal({ text: "to @Bora Can and #news", mentions: [{ trigger: "@", id: 3, label: "Bora Can", start: 3, end: 12 }, { trigger: "#", id: "n", label: "news", start: 17, end: 22 }] });
  const { el, dispose } = mount(() => h(MentionInput, { "bind:value": v, triggers: [{ char: "@", items: people }, { char: "#", items: [{ id: "n", label: "news" }], color: "brand-green" }] }));
  const ta = el.querySelector("textarea");
  assert.equal(ta.value, "to @Bora Can and #news");
  assert.equal(el.querySelectorAll(".m-mention-token")[1].getAttribute("data-m-color"), "brand-green");
  type(ta, "Hi, to @Bora Can and #news", 4); // typed at the start: both tokens move
  assert.deepEqual(v().mentions.map((m) => [m.start, m.end]), [[7, 16], [21, 26]]);
  ta.selectionStart = ta.selectionEnd = 16;
  key(ta, "Backspace");
  assert.equal(v().text, "Hi, to  and #news");
  assert.deepEqual(v().mentions.map((m) => [m.label, m.start, m.end]), [["news", 12, 17]]);
  type(ta, "Hi, to  and #nws", 16); // a letter removed inside the token: it becomes plain text
  assert.deepEqual(v().mentions, []);
  await tick();
  dispose();
});

test("MentionInput: async search is debounced, late answers ignored, Escape keeps it closed", async () => {
  const calls = [];
  let slow = null;
  const search = (q) => { calls.push(q); if (q === "b") return new Promise((r) => { slow = r; }); return people.filter((p) => p.label.toLowerCase().startsWith(q)); };
  const { el, dispose } = mount(() => h(MentionInput, { triggers: [{ char: "@", search }], debounce: 10, labels: { searching: "Looking…" } }));
  const ta = el.querySelector("textarea");
  type(ta, "@b");
  await tick(30);
  assert.deepEqual(calls, ["b"]);
  assert.equal(document.querySelector(".m-listbox-status").textContent, "Looking…");
  type(ta, "@bo");
  await tick(30);
  slow([{ id: 9, label: "Late" }]);
  await tick();
  assert.deepEqual(document.querySelectorAll("[role=option]").map((o) => o.textContent), ["Bora Can"]);
  key(ta, "Escape");
  assert.equal(ta.getAttribute("aria-expanded"), "false");
  fire(ta, "keyup", { key: "o" });
  await tick(30);
  assert.equal(ta.getAttribute("aria-expanded"), "false");
  dispose();
});

test("MentionInput: helpers — shiftMentions and mentionMarkup", () => {
  const ms = [{ trigger: "@", id: 1, label: "A", start: 0, end: 2 }];
  assert.deepEqual(shiftMentions("@A x", "@A yx", ms, 4), ms);
  assert.deepEqual(shiftMentions("@A x", "z@A x", ms, 1), [{ ...ms[0], start: 1, end: 3 }]);
  assert.deepEqual(shiftMentions("@A x", "@ x", ms, 1), []);
  assert.equal(mentionMarkup({ text: "hi @A!", mentions: [{ trigger: "@", id: 7, label: "A", start: 3, end: 5 }] }), "hi @[A](7)!");
});
