// An agent in the app's own UI: agentRespond streams into AiChat (text, a tool card per call), a dangerous call waits
// for an ActionApproval card drawn inside the answer, and its decision (approve, deny, always) goes back to the agent.
// screenContext reads what the user sees, masked.
import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, setLocale } = await import("../index.ts");
const { AiChat } = await import("../components/app/ai-chat/index.ts");
const { approvalCard } = await import("../components/app/action-approval/index.ts");
const { agentRespond } = await import("./agent.ts");
const { defineTool } = await import("./tools.ts");
const { auditLog } = await import("./audit.ts");
const { screenContext } = await import("./context.ts");

setLocale("en");
const tick = (ms = 5) => new Promise((r) => setTimeout(r, ms));
const until = async (ok, ms = 3000) => { const end = Date.now() + ms; while (!ok() && Date.now() < end) await tick(10); };
const mount = (view) => { const el = document.createElement("div"); document.body.appendChild(el); return [el, render(view, el)]; };
const ask = (el, text) => {
  const f = el.querySelector(".m-aichat-input");
  f.value = text; f.dispatchEvent(new Event("input", { bubbles: true }));
  f.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
};
// a stand-in model: each turn says something and may call tools (no network)
const model = (turns) => async (r) => {
  const t = turns.shift();
  r.onText?.(t.text, t.text);
  const content = [...(t.text ? [{ type: "text", text: t.text }] : []), ...t.calls.map((c) => ({ type: "tool_call", ...c }))];
  return { text: t.text, usage: { input: 1, output: 1 }, model: "m", toolCalls: t.calls, message: { role: "assistant", content: t.calls.length ? content : t.text } };
};

test("agentRespond in AiChat: tool cards, an approval card in the answer, approve runs it, the answer goes on", async () => {
  const tasks = ["a", "b"], audit = auditLog();
  const tools = [
    defineTool({ name: "list_tasks", description: "The tasks", run: () => tasks }),
    defineTool({ name: "clear_tasks", title: "Delete every task", danger: true, run: () => { tasks.length = 0; return "cleared"; } }),
  ];
  const chat = model([
    { text: "Looking.", calls: [{ id: "c1", name: "list_tasks", input: {} }] },
    { text: "Clearing.", calls: [{ id: "c2", name: "clear_tasks", input: {} }] },
    { text: "Done: the list is empty.", calls: [] },
  ]);
  const respond = agentRespond({ provider: "x", key: "k", model: "m", tools, audit, chat, card: (req) => approvalCard(req, { motion: false }) });
  const [el, dispose] = mount(() => h(AiChat, { respond, motion: false }));
  ask(el, "clear my tasks");
  await until(() => el.querySelector(".m-approval"));
  const card = el.querySelector(".m-aichat-views .m-approval");
  assert.ok(card, "the approval card is drawn inside the answer");
  assert.ok(card.classList.contains("m-approval-high"), "an agent's dangerous call is high risk");
  assert.equal(el.querySelectorAll(".m-aichat-tool").length, 2, "a card per tool call");
  assert.deepEqual(tasks, ["a", "b"], "nothing ran before the yes");
  el.querySelector(".m-approval-approve").click();
  await until(() => el.querySelector(".m-aichat-msg.is-assistant")?.getAttribute("aria-busy") !== "true");
  assert.deepEqual(tasks, []);
  assert.match(el.querySelector(".m-aichat-md").textContent, /Looking\.[\s\S]*Clearing\.[\s\S]*Done: the list is empty\./);
  assert.equal(el.querySelectorAll(".m-aichat-tool.is-done").length, 2);
  assert.deepEqual(audit.entries().map((e) => e.decision), ["allowed", "approved"]);
  dispose();
});

test("agentRespond: Deny is told to the model; Always allow skips the next approval of that tool", async () => {
  let ran = 0;
  const tools = [defineTool({ name: "pay", danger: true, run: () => ++ran })];
  const sent = [];
  const turns = [
    { text: "", calls: [{ id: "p1", name: "pay", input: {} }] }, { text: "Not paid.", calls: [] },
    { text: "", calls: [{ id: "p2", name: "pay", input: {} }] }, { text: "", calls: [{ id: "p3", name: "pay", input: {} }] }, { text: "Paid twice.", calls: [] },
  ];
  const chat = model(turns), spy = async (r) => { sent.push(r.messages.at(-1)); return chat(r); };
  const respond = agentRespond({ provider: "x", key: "k", model: "m", tools, chat: spy, card: (req) => approvalCard(req, { motion: false }) });
  const [el, dispose] = mount(() => h(AiChat, { respond, motion: false }));
  ask(el, "pay");
  await until(() => el.querySelector(".m-approval-deny"));
  el.querySelector(".m-approval-deny").click();
  await until(() => el.querySelector(".m-aichat-msg.is-assistant")?.getAttribute("aria-busy") !== "true");
  assert.equal(ran, 0);
  assert.match(JSON.stringify(sent[1].content), /The user declined/);
  assert.ok(el.querySelector(".m-aichat-tool.is-error"), "the declined call's card shows it");
  ask(el, "pay again");
  await until(() => el.querySelectorAll(".m-approval-always").length === 1 && !el.querySelectorAll(".m-aichat-msg.is-assistant")[1]?.querySelector(".m-approval-receipt"));
  [...el.querySelectorAll(".m-approval-always")].at(-1).click();
  await until(() => [...el.querySelectorAll(".m-aichat-msg.is-assistant")].at(-1)?.getAttribute("aria-busy") !== "true");
  assert.equal(ran, 2, "approved once with 'always', the second call ran without a card");
  assert.equal([...el.querySelectorAll(".m-aichat-msg.is-assistant")].at(-1).querySelectorAll(".m-approval, .m-approval-receipt").length, 1);
  dispose();
});

test("screenContext: headings, controls with names and values, focus, selection; masked; passwords and data-ai=off never read", () => {
  const root = h("div", null,
    h("h1", null, "Orders"), h("nav", { "aria-label": "Main" }, h("a", { href: "/a" }, "All orders")),
    h("label", { for: "q" }, "Search orders"), h("input", { id: "q", type: "search", value: "ali@example.com" }),
    h("label", null, "Password ", h("input", { type: "password", value: "s3cret" })),
    h("label", null, h("input", { type: "checkbox", checked: true }), " Paid only"),
    h("button", { disabled: true }, "Export"), h("p", null, "Call 0532 123 45 67 today"),
    h("div", { "data-ai": "off" }, h("p", null, "Secret note")), h("div", { "data-ai": "private" }, h("input", { "aria-label": "Card", value: "4111 1111 1111 1111" })),
    h("div", { hidden: true }, "gone"));
  document.body.appendChild(root);
  root.querySelector("#q").focus();
  const s = screenContext(root, { selection: false });
  assert.match(s, /^# Orders$/m);
  assert.match(s, /\[navigation "Main"\]\n\[link\] All orders/);
  assert.match(s, /\[search "Search orders"\] = "\[email\]" \(focused\)/);
  assert.match(s, /\[textbox "Password"\] = "\[hidden\]"/);
  assert.match(s, /\[checkbox "Paid only"\] = "on"/);
  assert.match(s, /\[button\] Export \(disabled\)/);
  assert.match(s, /Call \[phone\] today/);
  assert.match(s, /\[textbox "Card"\] = "\[hidden\]"/);
  assert.ok(!/s3cret|Secret note|gone|4111/.test(s), s);
  assert.ok(screenContext(root, { max: 20 }).length <= 20);
  assert.match(screenContext(root, { mask: false, selection: false }), /ali@example\.com/);
  root.remove();
});
