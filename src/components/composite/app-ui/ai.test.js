// march-app-ui's vault and AI plugins: the services and panels they add, the commands; the panels' helpers (passphrase
// strength, an answer's code blocks, inline marks).
import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";

installDom();
const { createAppKit } = await import("./kit.ts");
const { vaultPlugin, aiPlugin } = await import("./ai.ts");
const { passStrength, passRules, answerParts, inline } = await import("./ai-panels.tsx");
const { _resetVaults } = await import("../../../vault/index.ts");

test("vaultPlugin + aiPlugin: services, panels, ai waits for the vault", () => {
  _resetVaults();
  const opened = [];
  const kit = createAppKit([aiPlugin({ open: (id) => opened.push(id) }), vaultPlugin({ name: "kit-t", memory: true, iterations: 1000, autoLock: 0 })]);
  assert.ok(kit.has("march.vault") && kit.has("march.ai"), "ai starts once the vault is there");
  assert.deepEqual(kit.panels().map((p) => p.id), ["ai-keys", "ai"]);
  const v = kit.service("vault");
  assert.equal(typeof v.vault.unlock, "function");
  kit.service("ai").ask("hi", "Hi");
  assert.deepEqual(opened, ["ai"]);
  kit.remove("march.vault");
  assert.ok(!kit.has("march.ai"), "removing the vault removes the AI too");
  kit.dispose();
});

test("passStrength, answerParts, inline", () => {
  assert.equal(passStrength("short"), 0);
  assert.ok(passStrength("Mavi kedi 7 kez zıpladı!") >= 3);
  assert.ok(passStrength("aaaaaaaaaaaa") < passStrength("aaaaaaaaaaaA1"));
  const parts = answerParts("Intro\n```tsx\nconst a = 1\n```\nAfter\n```\nopen");
  assert.deepEqual(parts.map((p) => [p.code, p.text.trim(), p.lang]), [[false, "Intro", ""], [true, "const a = 1", "tsx"], [false, "After", ""], [true, "open", "tsx"]], "an unclosed block (still streaming) is code too");
  const nodes = inline("a **b** `c` d");
  assert.equal(nodes.length, 5);
  assert.equal(nodes[1].tagName, "STRONG");
  assert.equal(nodes[3].tagName, "CODE");
});

test("passRules: 10+ characters, and two kinds or 16+ (the button waits for both)", () => {
  assert.deepEqual(passRules("short1"), { long: false, varied: true });
  assert.deepEqual(passRules("denemekasasi"), { long: true, varied: false }, "one kind, under 16");
  assert.deepEqual(passRules("denemekasasi7"), { long: true, varied: true });
  assert.deepEqual(passRules("bir uzun cumle yazdim"), { long: true, varied: true }, "16+ is enough");
});

test("workspaceTools: paths checked; creating a file is free, replacing the user's file is dangerous; check runs the host's", async () => {
  const { workspaceTools } = await import("./ai-panels.tsx");
  const files = new Map([["src/App.tsx", "old"]]);
  const ws = { files: () => [...files.keys()], read: (p) => files.get(p), write: (p, c) => files.set(p, c), problems: async () => [] };
  const [list, read, write, check] = workspaceTools(ws);
  assert.deepEqual(list.run({}), ["src/App.tsx"]);
  assert.match(read.check({ path: "../etc/passwd" }), /not a workspace file path/);
  assert.equal(read.check({ path: "src/App.tsx" }), null);
  assert.equal(write.danger({ path: "src/New.tsx", code: "x" }), false, "a new file");
  assert.equal(write.danger({ path: "src/App.tsx", code: "new" }), true, "the user's file");
  assert.equal(write.danger({ path: "src/App.tsx", code: "old" }), false, "the same text");
  assert.deepEqual(await check.run({}), []);
});

test("AI panel, Create: the agent writes files; replacing one waits for an ActionApproval with the diff; approve writes it", async () => {
  const { h, render, setLocale } = await import("../../../index.ts");
  const { AiChatPanel } = await import("./ai-panels.tsx");
  const { createVault } = await import("../../../vault/index.ts");
  const { aiKeys } = await import("../../../ai/index.ts");
  setLocale("en");
  _resetVaults();
  const vault = createVault({ name: "create-t", memory: true, iterations: 1000, autoLock: 0 });
  await vault.create("a long passphrase 1");
  const keys = aiKeys(vault);
  await keys.add("anthropic", "sk-ant-test");
  await keys.saveSettings({ consent: { anthropic: true }, models: { anthropic: "m" } });
  const files = new Map([["src/App.tsx", "export const App = () => <p>old</p>;"]]);
  const ws = { files: () => [...files.keys()], read: (p) => files.get(p), write: (p, c) => files.set(p, c) };
  // two model turns over SSE (no network): write src/App.tsx, then a short answer
  const sse = (events) => new Response(events.map((e) => `data: ${JSON.stringify(e)}\n\n`).join(""), { headers: { "content-type": "text/event-stream" } });
  const code = "export const App = () => <p>new</p>;";
  const turns = [
    [{ type: "message_start", message: { model: "m", usage: { input_tokens: 3 } } },
      { type: "content_block_start", index: 0, content_block: { type: "tool_use", id: "w1", name: "write_file", input: {} } },
      { type: "content_block_delta", index: 0, delta: { type: "input_json_delta", partial_json: JSON.stringify({ path: "src/App.tsx", code }) } },
      { type: "message_delta", delta: { stop_reason: "tool_use" }, usage: { output_tokens: 5 } }],
    [{ type: "message_start", message: { model: "m", usage: { input_tokens: 4 } } },
      { type: "content_block_delta", index: 0, delta: { type: "text_delta", text: "Made App." } },
      { type: "message_delta", delta: { stop_reason: "end_turn" }, usage: { output_tokens: 2 } }],
  ];
  const fetched = [];
  const was = globalThis.fetch;
  globalThis.fetch = async (url, init) => { fetched.push(JSON.parse(init.body)); return sse(turns.shift()); };
  const el = document.createElement("div");
  document.body.appendChild(el);
  const { signal } = await import("../../../core/reactive.ts");
  const create = signal(null);
  const dispose = render(() => h(AiChatPanel, { vault, keys, workspace: ws, create: () => create() }), el);
  const until = async (ok, ms = 3000) => { const end = Date.now() + ms; while (!ok() && Date.now() < end) await new Promise((r) => setTimeout(r, 10)); };
  await until(() => el.querySelector(".m-ai-mode"));
  assert.ok(el.querySelector(".m-ai-mode"), "Ask | Create shows with a workspace");
  create.set({ text: "Make the app say new", n: 1 });
  await until(() => el.querySelector(".m-ai-approval"));
  assert.ok(el.querySelector(".m-ai-approval.m-approval-high"), "replacing the user's file asks first");
  assert.ok(el.querySelector(".m-ai-approval").textContent.includes("<p>new</p>"), "the card shows the new text (line diff)");
  assert.equal(files.get("src/App.tsx"), "export const App = () => <p>old</p>;", "not written before the yes");
  assert.deepEqual(fetched[0].tools.map((t) => t.name), ["list_files", "read_file", "write_file"]);
  el.querySelector(".m-approval-approve").click();
  await until(() => el.textContent.includes("Made App."));
  assert.equal(files.get("src/App.tsx"), code);
  assert.match(el.querySelector(".m-ai-steps").textContent, /Replace src\/App\.tsx/);
  assert.equal(el.querySelector(".m-ai-approval"), null, "the card goes once decided");
  dispose();
  globalThis.fetch = was;
});
