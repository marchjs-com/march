// march/ai for agents in an app: tool calls in the three request formats, structured output, retry and stop;
// commands and forms as tools (schema → JSON Schema, input checks); the agent loop with permissions (can), approval of
// dangerous actions, an audit entry per call with personal data masked; createAgent's pending approval.
import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../testing/dom.ts";

installDom();
const { chat, AiError } = await import("./index.ts");
const { toJsonSchema, checkJson, commandTools, commandTool, formTool, defineTool, toolName } = await import("./tools.ts");
const { runAgent, createAgent } = await import("./agent.ts");
const { auditLog } = await import("./audit.ts");
const { maskText, maskData } = await import("./mask.ts");
const { schema } = await import("../schema/index.ts");
const { command, disposeCommands } = await import("../managers/command/index.ts");
const { setAccess } = await import("../access/index.ts");
const { useForm } = await import("../forms/form.ts");
const { createRoot } = await import("../core/reactive.ts");

const sse = (events) => new Response(events.map((e) => `data: ${typeof e === "string" ? e : JSON.stringify(e)}\n\n`).join(""), { headers: { "content-type": "text/event-stream" } });
let calls = [];
const serve = (...responses) => { calls = []; globalThis.fetch = async (url, init) => { calls.push({ url, body: init.body ? JSON.parse(init.body) : null }); const r = responses.length > 1 ? responses.shift() : responses[0]; return typeof r === "function" ? r() : r; }; };
const TOOLS = [{ name: "add_task", description: "Adds a task", inputSchema: { type: "object", properties: { title: { type: "string" } }, required: ["title"] } }];

test("anthropic: tools and tool_choice sent; a streamed tool_use comes back as a call and in the message", async () => {
  serve(sse([
    { type: "message_start", message: { model: "m", usage: { input_tokens: 5 } } },
    { type: "content_block_start", index: 0, content_block: { type: "text", text: "" } },
    { type: "content_block_delta", index: 0, delta: { type: "text_delta", text: "Adding." } },
    { type: "content_block_start", index: 1, content_block: { type: "tool_use", id: "tu_1", name: "add_task", input: {} } },
    { type: "content_block_delta", index: 1, delta: { type: "input_json_delta", partial_json: "{\"title\":" } },
    { type: "content_block_delta", index: 1, delta: { type: "input_json_delta", partial_json: "\"milk\"}" } },
    { type: "message_delta", delta: { stop_reason: "tool_use" }, usage: { output_tokens: 9 } },
  ]));
  const r = await chat({ provider: "anthropic", key: "sk-ant-X", model: "m", tools: TOOLS, toolChoice: "any", messages: [
    { role: "user", content: "hi" },
    { role: "assistant", content: [{ type: "tool_call", id: "tu_0", name: "add_task", input: { title: "a" } }] },
    { role: "user", content: [{ type: "tool_result", id: "tu_0", content: { ok: 1 } }, { type: "text", text: "next" }] },
  ] });
  assert.deepEqual(r.toolCalls, [{ id: "tu_1", name: "add_task", input: { title: "milk" } }]);
  assert.equal(r.text, "Adding.");
  assert.deepEqual(r.message, { role: "assistant", content: [{ type: "text", text: "Adding." }, { type: "tool_call", id: "tu_1", name: "add_task", input: { title: "milk" } }] });
  const b = calls[0].body;
  assert.deepEqual(b.tools[0], { name: "add_task", description: "Adds a task", input_schema: TOOLS[0].inputSchema });
  assert.deepEqual(b.tool_choice, { type: "any" });
  assert.deepEqual(b.messages[1].content[0], { type: "tool_use", id: "tu_0", name: "add_task", input: { title: "a" } });
  assert.deepEqual(b.messages[2].content, [{ type: "tool_result", tool_use_id: "tu_0", content: "{\"ok\":1}" }, { type: "text", text: "next" }]);
});

test("openai-compatible: function tools, streamed tool_calls by index, tool messages after the assistant's", async () => {
  serve(sse([
    { choices: [{ delta: { tool_calls: [{ index: 0, id: "c1", function: { name: "add_task", arguments: "{\"ti" } }] } }] },
    { choices: [{ delta: { tool_calls: [{ index: 0, function: { arguments: "tle\":\"x\"}" } }] }, finish_reason: "tool_calls" }] },
    "[DONE]",
  ]));
  const r = await chat({ provider: "openai", key: "sk-1", model: "gpt", tools: TOOLS, toolChoice: { name: "add_task" }, messages: [
    { role: "assistant", content: [{ type: "text", text: "ok" }, { type: "tool_call", id: "c0", name: "add_task", input: {} }] },
    { role: "user", content: [{ type: "tool_result", id: "c0", content: "done", error: true }] },
  ] });
  assert.deepEqual(r.toolCalls, [{ id: "c1", name: "add_task", input: { title: "x" } }]);
  const b = calls[0].body;
  assert.deepEqual(b.tools[0], { type: "function", function: { name: "add_task", description: "Adds a task", parameters: TOOLS[0].inputSchema } });
  assert.deepEqual(b.tool_choice, { type: "function", function: { name: "add_task" } });
  assert.deepEqual(b.messages, [
    { role: "assistant", content: "ok", tool_calls: [{ id: "c0", type: "function", function: { name: "add_task", arguments: "{}" } }] },
    { role: "tool", tool_call_id: "c0", content: "done" },
  ]);
});

test("gemini: functionDeclarations (schema without additionalProperties), functionCall parts, functionResponse", async () => {
  serve(sse([{ candidates: [{ content: { parts: [{ functionCall: { name: "add_task", args: { title: "y" } } }] }, finishReason: "STOP" }] }]));
  const r = await chat({ provider: "gemini", key: "AIza", model: "gemini-x", tools: [{ ...TOOLS[0], inputSchema: { ...TOOLS[0].inputSchema, additionalProperties: false } }, { name: "now" }], toolChoice: "any", messages: [
    { role: "user", content: [{ type: "tool_result", id: "g0", name: "now", content: { t: 1 } }] },
  ] });
  assert.deepEqual(r.toolCalls, [{ id: "call_1", name: "add_task", input: { title: "y" } }]);
  const b = calls[0].body;
  assert.equal(b.tools[0].functionDeclarations[0].parameters.additionalProperties, undefined);
  assert.equal(b.tools[0].functionDeclarations[1].parameters, undefined, "a tool without input sends no parameters");
  assert.deepEqual(b.toolConfig, { functionCallingConfig: { mode: "ANY" } });
  assert.deepEqual(b.contents[0].parts[0], { functionResponse: { name: "now", response: { result: { t: 1 } } } });
});

test("structured output: a forced 'answer' tool; data holds it, toolCalls stay empty", async () => {
  serve(sse([
    { type: "content_block_start", index: 0, content_block: { type: "tool_use", id: "a1", name: "answer" } },
    { type: "content_block_delta", index: 0, delta: { type: "input_json_delta", partial_json: "{\"mood\":\"good\"}" } },
  ]));
  const out = { type: "object", properties: { mood: { enum: ["good", "bad"] } }, required: ["mood"] };
  const r = await chat({ provider: "anthropic", key: "k", model: "m", output: out, messages: [{ role: "user", content: "?" }] });
  assert.deepEqual(r.data, { mood: "good" });
  assert.deepEqual(r.toolCalls, []);
  assert.deepEqual(calls[0].body.tool_choice, { type: "tool", name: "answer" });
});

test("retry: a 429 (retry-after) then an answer; no retry after a 401; a stop ends the wait", async () => {
  const rate = () => new Response(JSON.stringify({ error: { message: "slow down" } }), { status: 429, headers: { "retry-after": "0.01" } });
  serve(rate, sse([{ choices: [{ delta: { content: "ok" } }] }, "[DONE]"]));
  const seen = [];
  const r = await chat({ provider: "deepseek", key: "k", model: "m", messages: [{ role: "user", content: "x" }], retry: 2, onRetry: (e, n) => seen.push([e.code, n]) });
  assert.equal(r.text, "ok");
  assert.deepEqual(seen, [["rate", 1]]);
  serve(() => new Response("{}", { status: 401 }));
  await assert.rejects(chat({ provider: "deepseek", key: "k", model: "m", messages: [], retry: 3 }), (e) => e instanceof AiError && e.code === "auth");
  assert.equal(calls.length, 1);
  serve(() => new Response("{}", { status: 503 }));
  const stop = new AbortController();
  const p = chat({ provider: "deepseek", key: "k", model: "m", messages: [], retry: { attempts: 3, delay: 5000 }, signal: stop.signal });
  setTimeout(() => stop.abort(), 20);
  await assert.rejects(p, (e) => e.code === "abort");
});

test("toJsonSchema: March field types, required, options; no passwords, files, read-only fields", () => {
  const s = schema({
    title: { type: "text", required: true, max: 80, label: "Title" },
    price: { type: "money", min: 0 }, qty: "int", done: "bool", due: "date",
    status: { type: "pick", options: ["draft", "live"] }, tags: "list", email: "email",
    secret: "password", photo: "file", id: { type: "text", readonly: true },
  });
  const j = toJsonSchema(s);
  assert.deepEqual(Object.keys(j.properties), ["title", "price", "qty", "done", "due", "status", "tags", "email"]);
  assert.deepEqual(j.required, ["title"]);
  assert.deepEqual(j.properties.title, { type: "string", maxLength: 80 });
  assert.deepEqual(j.properties.price, { type: "number", minimum: 0 });
  assert.deepEqual(j.properties.status, { enum: ["draft", "live"] });
  assert.equal(j.properties.qty.type, "integer");
  assert.equal(j.properties.email.format, "email");
  assert.equal(checkJson(j, { title: "a", qty: 1.5 }), "input.qty must be integer");
  assert.equal(checkJson(j, { price: 1 }), "input.title is required");
  assert.match(checkJson(j, { title: "a", nope: 1 }), /nope is not a field/);
  assert.equal(checkJson(j, { title: "a", status: "live" }), null);
  assert.equal(toolName("doc.save as"), "doc_save_as");
});

test("commands as tools: input schema, can() hides and blocks, danger asks, when → not available", async () => {
  disposeCommands();
  setAccess({ user: { id: 1 }, perms: ["tasks.view"] });
  const tasks = [];
  let open = true;
  createRoot(() => {
    command({ id: "task.add", title: "Add a task", group: "Tasks", input: { title: { type: "text", required: true } }, run: (_c, v) => { tasks.push(v.title); return { count: tasks.length }; } });
    command({ id: "task.clear", title: "Delete all tasks", group: "Tasks", danger: true, run: () => { tasks.length = 0; return "cleared"; } });
    command({ id: "task.export", title: "Export", group: "Tasks", can: "tasks.export", run: () => "file" });
    command({ id: "task.secret", title: "Hidden", group: "Tasks", agent: false, run: () => 1 });
    command({ id: "task.close", title: "Close", group: "Tasks", when: () => open, run: () => { open = false; } });
  });
  const tools = commandTools({ group: "Tasks" });
  assert.deepEqual(tools.map((t) => t.name), ["task_add", "task_clear", "task_close"], "not permitted and agent:false ones are left out");
  assert.deepEqual(tools[0].inputSchema.required, ["title"]);
  assert.equal(tools[1].danger, true);
  assert.equal(await tools[0].run({ title: "milk" }, { signal: new AbortController().signal }).then((r) => r.count), 1);
  assert.deepEqual(tasks, ["milk"]);
  // a command that is visible to this list now but not permitted at call time is blocked by the agent (below)
  const exp = commandTool("task.export");
  assert.equal(exp.can, "tasks.export");
  disposeCommands();
  setAccess(null);
});

test("runAgent: allowed, blocked, wrong input, approved and declined calls; results go back; audit masks personal data", async () => {
  setAccess({ user: { id: 1 }, perms: ["notes.write"] });
  const notes = [];
  const tools = [
    defineTool({ name: "add_note", description: "Adds a note", inputSchema: { type: "object", properties: { text: { type: "string" } }, required: ["text"], additionalProperties: false }, can: "notes.write", run: ({ text }) => { notes.push(text); return { saved: true }; } }),
    defineTool({ name: "wipe", title: "Delete every note", danger: true, run: () => { notes.length = 0; return "wiped"; } }),
    defineTool({ name: "send_mail", danger: (i) => i.to !== "me", run: (i) => `sent to ${i.to}` }),
    defineTool({ name: "admin", can: "admin", run: () => "x" }),
  ];
  const turns = [
    { text: "Saving.", toolCalls: [{ id: "1", name: "add_note", input: { text: "call ali@example.com" } }, { id: "2", name: "add_note", input: {} }, { id: "3", name: "admin", input: {} }] },
    { text: "", toolCalls: [{ id: "4", name: "wipe", input: {} }, { id: "5", name: "send_mail", input: { to: "boss" } }, { id: "6", name: "send_mail", input: { to: "me" } }] },
    { text: "All done.", toolCalls: [] },
  ];
  const sent = [];
  const fake = async (r) => {
    sent.push({ ...r, messages: [...r.messages] });
    const t = turns.shift();
    const content = [...(t.text ? [{ type: "text", text: t.text }] : []), ...t.toolCalls.map((c) => ({ type: "tool_call", ...c }))];
    return { text: t.text, usage: { input: 10, output: 2 }, model: "m", toolCalls: t.toolCalls, message: { role: "assistant", content: t.toolCalls.length ? content : t.text } };
  };
  const audit = auditLog(), asked = [];
  const r = await runAgent({ provider: "anthropic", key: "k", model: "m", prompt: "go", tools, audit, chat: fake,
    approve: (req) => { asked.push(req.title); return req.tool === "wipe" ? { ok: false, note: "keep them" } : true; } });
  assert.equal(r.stop, "done");
  assert.equal(r.text, "All done.");
  assert.deepEqual(notes, ["call ali@example.com"], "the app got the real input; the declined wipe did not run");
  assert.deepEqual(asked, ["Delete every note", "send_mail"], "approval only for dangerous calls (send_mail to 'me' is not)");
  assert.deepEqual(r.steps.map((s) => [s.tool, s.decision]), [["add_note", "allowed"], ["add_note", "failed"], ["admin", "blocked"], ["wipe", "denied"], ["send_mail", "approved"], ["send_mail", "allowed"]]);
  assert.deepEqual(sent[0].tools.map((t) => t.name), ["add_note", "wipe", "send_mail"], "a tool the user may not use is not offered");
  const back = sent[1].messages.at(-1).content;
  assert.equal(back[1].error, true);
  assert.match(back[1].content, /text is required/);
  assert.match(sent[2].messages.at(-1).content[0].content, /declined: keep them/);
  assert.deepEqual(r.usage, { input: 30, output: 6 });
  const e = audit.entries();
  assert.equal(e.length, 6);
  assert.deepEqual(e[0].input, { text: "call [email]" }, "the audit log keeps masked input");
  assert.equal(e[3].reason, "keep them");
  assert.ok(e.every((x) => x.actor === "agent" && x.run === r.id));
  setAccess(null);
});

test("runAgent: without approve a dangerous tool is declined, never run; a stop ends the run as 'aborted'", async () => {
  let ran = false;
  const tools = [defineTool({ name: "pay", danger: true, run: () => { ran = true; } })];
  const once = [{ text: "", toolCalls: [{ id: "1", name: "pay", input: {} }] }, { text: "ok", toolCalls: [] }];
  const fake = async () => { const t = once.shift(); return { ...t, usage: { input: 0, output: 0 }, model: "m", message: { role: "assistant", content: t.text } }; };
  const r = await runAgent({ provider: "x", key: "k", model: "m", prompt: "pay", tools, chat: fake });
  assert.equal(ran, false);
  assert.equal(r.steps[0].decision, "denied");
  const stop = new AbortController();
  const slow = (req) => new Promise((_, no) => req.signal.addEventListener("abort", () => no(new AiError("abort", "stop"))));
  const p = runAgent({ provider: "x", key: "k", model: "m", prompt: "?", tools, chat: slow, signal: stop.signal });
  stop.abort();
  assert.equal((await p).stop, "aborted");
});

test("createAgent: pending approval for the UI, answer(), steps and messages kept between runs", async () => {
  const done = [];
  const turns = [
    { text: "", toolCalls: [{ id: "1", name: "del", input: { id: 7 } }] }, { text: "Deleted.", toolCalls: [] },
    { text: "Hi again", toolCalls: [] },
  ];
  const fake = async () => { const t = turns.shift(); return { ...t, usage: { input: 1, output: 1 }, model: "m", message: { role: "assistant", content: t.toolCalls.length ? t.toolCalls.map((c) => ({ type: "tool_call", ...c })) : t.text } }; };
  const agent = createAgent({ provider: "x", key: "k", model: "m", chat: fake, tools: [defineTool({ name: "del", title: (i) => `Delete #${i.id}`, danger: true, run: (i) => { done.push(i.id); return "ok"; } })] });
  const p = agent.run("delete 7");
  await new Promise((r) => setTimeout(r, 5));
  assert.equal(agent.busy(), true);
  assert.equal(agent.pending().title, "Delete #7");
  agent.answer({ ok: true, input: { id: 8 } });
  const r = await p;
  assert.deepEqual(done, [8], "the user's changed input is used");
  assert.equal(r.text, "Deleted.");
  assert.equal(agent.pending(), null);
  assert.equal(agent.busy(), false);
  await agent.run("hello");
  assert.equal(agent.messages().length, 6, "the conversation goes on");
  assert.equal(agent.steps().length, 1);
});

test("formTool: fills the form on screen (the user sends it); submit:true sends and is dangerous", async () => {
  await createRoot(async () => {
    let sent = null;
    const form = useForm({ name: { type: "text", required: true }, email: "email", password: "password" }, {}, { onSubmit: (v) => { sent = v; return "ok"; } });
    const fill = formTool(form, { name: "fill_signup" });
    assert.deepEqual(Object.keys(fill.inputSchema.properties), ["name", "email"], "never a password field");
    assert.equal(fill.danger, false);
    const r = await fill.run({ name: "Ada", email: "ada@example.com", age: 3 });
    assert.deepEqual(r.filled, ["name", "email"]);
    assert.deepEqual(r.skipped, ["age"]);
    assert.equal(form.values.name, "Ada");
    assert.equal(sent, null, "not sent");
    const send = formTool(form, { name: "send_signup", submit: true });
    assert.equal(send.danger, true);
    const s = await send.run({});
    assert.equal(s.sent, true);
    assert.equal(sent.name, "Ada");
  });
});

test("mask: e-mail, phone, card (Luhn), IBAN, Turkish id (checksum); secrets by field name; input unchanged", () => {
  assert.equal(maskText("a@b.co, +90 532 123 45 67, 4111 1111 1111 1111, TR33 0006 1005 1978 6457 8413 26, 10000000146"),
    "[email], [phone], [card], [iban], [id]");
  assert.equal(maskText("order 1234567890123 total 25"), "order [phone] total 25", "13 digits failing Luhn look like a phone number");
  assert.equal(maskText("year 2026, 12 items"), "year 2026, 12 items");
  assert.equal(maskText("a@b.co", { keep: ["email"] }), "a@b.co");
  const v = { user: { name: "Ada", apiKey: "sk-1", password: "p", author: "x" }, notes: ["mail a@b.co"] };
  assert.deepEqual(maskData(v), { user: { name: "Ada", apiKey: "[hidden]", password: "[hidden]", author: "x" }, notes: ["mail [email]"] });
  assert.equal(v.user.password, "p");
});

test("runAgent: a tool name the providers refuse (M3061) or used twice (M3062) stops before any request", async () => {
  let asked = 0;
  const fake = async () => { asked++; return { text: "", usage: { input: 0, output: 0 }, model: "m", toolCalls: [], message: { role: "assistant", content: "" } }; };
  await assert.rejects(runAgent({ provider: "x", key: "k", model: "m", prompt: "?", chat: fake, tools: [defineTool({ name: "doc.save", run: () => 1 })] }), (e) => e.code === "M3061" && /toolName/.test(e.message));
  await assert.rejects(runAgent({ provider: "x", key: "k", model: "m", prompt: "?", chat: fake, tools: [defineTool({ name: "a", run: () => 1 }), defineTool({ name: "a", run: () => 2 })] }), (e) => e.code === "M3062");
  assert.equal(asked, 0);
  assert.throws(() => commandTool("nope"), (e) => e.code === "M3031");
});
