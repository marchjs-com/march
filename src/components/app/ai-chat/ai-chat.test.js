import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal, setLocale } = await import("../../../index.ts");
const { AiChat, splitBlocks } = await import("./index.ts");

setLocale("en");
const mount = (view) => { const el = document.createElement("div"); document.body.appendChild(el); return [el, render(view, el)]; };
const wait = (ms = 10) => new Promise((r) => setTimeout(r, ms));
const type = (el, text) => { const f = el.querySelector(".m-aichat-input"); f.value = text; f.dispatchEvent(new Event("input", { bubbles: true })); return f; };
const enter = (f, extra = {}) => f.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true, ...extra }));

test("AiChat: splitBlocks keeps a fenced block whole, open or closed", () => {
  assert.deepEqual(splitBlocks("a\nb\n\n```js\nx\n\ny\n```\nc"), ["a\nb", "```js\nx\n\ny\n```", "c"]);
  assert.deepEqual(splitBlocks("hi\n```ts\nlet a"), ["hi", "```ts\nlet a"]);
});

test("AiChat: empty state with greeting and starter prompts; a prompt sends; log, ARIA and the Markdown answer", async () => {
  const seen = [];
  const [el, dispose] = mount(() => h(AiChat, { respond: (ctx) => { seen.push(ctx.messages); return Promise.resolve("**Hi** there\n\n- one\n- two"); }, suggestions: ["Plan a trip", { label: "Code", prompt: "Write code" }], motion: false }));
  const log = el.querySelector("[role=log]");
  assert.equal(log.getAttribute("aria-label"), "Conversation");
  assert.equal(el.querySelector(".m-empty-title").textContent, "How can I help?");
  const chips = el.querySelectorAll(".m-aichat-suggestion");
  assert.equal(chips.length, 2);
  chips[1].querySelector("button").click();
  await wait();
  assert.deepEqual(seen[0], [{ role: "user", content: "Write code" }]);
  assert.equal(el.querySelector(".m-aichat-empty"), null);
  assert.equal(el.querySelector(".m-aichat-bubble").textContent, "Write code");
  const md = el.querySelector(".m-aichat-md");
  assert.equal(md.querySelector("strong").textContent, "Hi");
  assert.equal(md.querySelectorAll("li").length, 2);
  assert.equal(md.querySelector("script"), null);
  dispose();
});

test("AiChat: streams text, reasoning, a tool call and a citation; code block is a CodeView; Stop aborts", async () => {
  let release, aborted = false;
  const gate = new Promise((r) => { release = r; });
  async function* stream(ctx) {
    ctx.signal.addEventListener("abort", () => { aborted = true; });
    yield { reasoning: "Let me think." };
    yield { type: "tool_call", id: "t1", name: "search", input: { q: "x" } };
    yield { type: "tool_result", id: "t1", content: { hits: 2 } };
    yield { cite: { id: "s1", title: "Doc page", href: "https://example.com/doc", snippet: "A snippet" } };
    yield "Answer [1] here.\n\n```js\nconst a = 1\n```\n";
    await gate;
    yield "never";
  }
  const [el, dispose] = mount(() => h(AiChat, { respond: stream, motion: false }));
  const f = type(el, "Hello");
  enter(f);
  await wait();
  const send = el.querySelector(".m-aichat-send");
  assert.equal(send.getAttribute("aria-label"), "Stop", "the round button became Stop");
  assert.equal(el.querySelector(".m-aichat-msg.is-assistant").getAttribute("aria-busy"), "true");
  assert.match(el.querySelector(".m-aichat-think").textContent, /Thought for 1 s|Thinking/);
  const tool = el.querySelector(".m-aichat-tool");
  assert.ok(tool.classList.contains("is-done"));
  assert.match(tool.textContent, /search/);
  assert.ok(tool.querySelector(".m-checkmark"));
  const chip = el.querySelector(".m-aichat-cite");
  assert.equal(chip.textContent, "1");
  assert.equal(chip.getAttribute("aria-label"), "Source 1: Doc page");
  chip.dispatchEvent(new Event("pointerenter"));
  assert.ok(el.querySelector(".m-aichat-source").classList.contains("is-lit"), "the chip lights its source card");
  assert.equal(el.querySelector(".m-aichat-source a").getAttribute("href"), "https://example.com/doc");
  assert.ok(el.querySelector(".m-aichat-code .m-code"), "fenced code drawn by CodeView");
  send.click();
  release();
  await wait(20);
  assert.ok(aborted, "the AbortSignal fired");
  assert.ok(el.querySelector(".m-aichat-msg.is-assistant").classList.contains("is-stopped"));
  assert.equal(el.querySelector(".m-aichat-note").textContent, "Stopped");
  assert.equal(el.querySelector(".m-aichat-md").textContent.includes("never"), false);
  assert.equal(el.querySelector(".m-aichat-send").getAttribute("aria-label"), "Send");
  dispose();
});

test("AiChat: Shift+Enter does not send; regenerate makes a sibling with a 2 / 2 switcher; edit re-sends; feedback hook", async () => {
  let n = 0;
  const changes = [], votes = [];
  const [el, dispose] = mount(() => h(AiChat, {
    respond: () => `answer ${++n}`, motion: false, onChange: (m) => changes.push(m), onFeedback: (m, v) => votes.push([m.content, v]),
  }));
  let f = type(el, "Q1");
  enter(f, { shiftKey: true });
  await wait();
  assert.equal(el.querySelectorAll(".m-aichat-msg").length, 0);
  enter(f);
  await wait();
  assert.equal(el.querySelector(".m-aichat-md").textContent, "answer 1");
  el.querySelector(".m-aichat-msg.is-assistant [aria-label=Regenerate]").click();
  await wait();
  assert.equal(el.querySelector(".m-aichat-md").textContent, "answer 2");
  const branch = el.querySelector(".m-aichat-msg.is-assistant .m-aichat-branch");
  assert.equal(branch.getAttribute("aria-label"), "2 / 2");
  branch.querySelector("[aria-label=Previous]").click();
  assert.equal(el.querySelector(".m-aichat-md").textContent, "answer 1", "switched back to the first answer");
  el.querySelector(".m-aichat-like").click();
  assert.deepEqual(votes, [["answer 1", "up"]]);
  assert.equal(el.querySelector(".m-aichat-like").getAttribute("aria-pressed"), "true");
  [...el.querySelectorAll(".m-aichat-msg.is-user button")].find((b) => b.getAttribute("aria-label") === "Edit message").click();
  await wait();
  const edit = el.querySelector(".m-aichat-edit-input");
  edit.value = "Q1 again"; edit.dispatchEvent(new Event("input", { bubbles: true }));
  enter(edit);
  await wait();
  assert.equal(el.querySelector(".m-aichat-bubble").textContent, "Q1 again");
  assert.equal(el.querySelector(".m-aichat-msg.is-user .m-aichat-branch").getAttribute("aria-label"), "2 / 2");
  assert.equal(el.querySelector(".m-aichat-md").textContent, "answer 3");
  const last = changes[changes.length - 1];
  assert.deepEqual(last.map((m) => [m.role, m.content]), [["user", "Q1 again"], ["assistant", "answer 3"]]);
  dispose();
});

test("AiChat: own texts, initial messages, density, model slot, avatars, errors with retry, actions off", async () => {
  let fail = true;
  const [el, dispose] = mount(() => h(AiChat, {
    respond: () => (fail ? Promise.reject(new Error("Quota")) : "ok"), motion: false, density: "compact", model: "Demo-1", avatars: true, name: "Pusula",
    initial: [{ id: "u", role: "user", content: "Hi" }, { id: "a", role: "assistant", content: "Hello" }],
    texts: { log: "Sohbet", placeholder: "Sor", send: "Gönder", copy: "Kopyala", regenerate: "Yeniden", retry: "Tekrar" },
  }));
  assert.ok(el.querySelector(".m-aichat").classList.contains("is-compact"));
  assert.equal(el.querySelector("[role=log]").getAttribute("aria-label"), "Sohbet");
  assert.equal(el.querySelector(".m-aichat-input").getAttribute("placeholder"), "Sor");
  assert.equal(el.querySelector(".m-aichat-name").textContent, "Pusula");
  assert.equal(el.querySelector(".m-aichat-model").textContent, "Demo-1");
  assert.equal(el.querySelectorAll(".m-aichat-av").length, 2);
  assert.ok(el.querySelector("[aria-label=Yeniden]"));
  el.querySelector("[aria-label=Yeniden]").click();
  await wait();
  assert.match(el.querySelector(".m-aichat-error").textContent, /Quota/);
  fail = false;
  [...el.querySelectorAll(".m-aichat-error button")].find((b) => b.textContent.includes("Tekrar")).click();
  await wait();
  assert.equal([...el.querySelectorAll(".m-aichat-md")].pop().textContent, "ok");
  dispose();
  const [el2, d2] = mount(() => h(AiChat, { respond: () => "x", actions: false, initial: [{ id: "a", role: "assistant", content: "Hello" }] }));
  assert.equal(el2.querySelector(".m-aichat-actions"), null);
  d2();
});

test("AiChat: api controls and a live disabled flag", async () => {
  let api;
  const off = signal(false);
  const [el, dispose] = mount(() => h(AiChat, { respond: () => "pong", motion: false, disabled: off, api: (a) => { api = a; } }));
  api.send("ping");
  await wait();
  assert.deepEqual(api.messages().map((m) => m.content), ["ping", "pong"]);
  off.set(true);
  assert.equal(el.querySelector(".m-aichat-input").disabled, true);
  api.clear();
  assert.equal(api.messages().length, 0);
  assert.ok(el.querySelector(".m-aichat-empty"));
  dispose();
});
