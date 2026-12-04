// `march mcp` (cli/mcp/): the protocol over stdio and every tool's answer. The answers are tools/ai-docs.mjs's pages and
// the functions behind `march why|check|fix`: the tests compare with those, so the server never grows a second copy.
// The API reference normally comes from cdn.marchjs.com; a small copy is put in the cache so the test needs no network.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const VERSION = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")).version;
const cache = mkdtempSync(join(tmpdir(), "march-mcp-"));
process.env.MARCH_MCP_CACHE = cache;
process.env.MARCH_CDN = "http://127.0.0.1:9"; // never reached: the cache below is fresh
const put = (rel, text) => { mkdirSync(join(cache, VERSION, rel, ".."), { recursive: true }); writeFileSync(join(cache, VERSION, rel), text); };
put("data/api/index.en.json", JSON.stringify({ icons: 0, subpaths: [
  { subpath: "march", slug: "core", items: [["signal", "function", "A reactive value: read with s(), write with s.set(v).", "stable", 1], ["_tpl", "function", "Compiler output", "stable", 1]] },
  { subpath: "march/router", slug: "router", items: [["navigate", "function", "Go to a path.", "stable", 1]] },
] }));
put("ai/api/core.md", "# march\n\n> 1 exports.\n\n## signal\n\n*function · since 0.1.0*\n\n```ts\nfunction signal<T>(value: T): Signal<T>\n```\n\nA reactive value.\n\n## When to use\n\nAlways.\n");
put("ai/api/router.md", "# march/router\n\n> 1 exports.\n\n## navigate\n\n*function*\n\nGo to a path.\n");
test.after(() => rmSync(cache, { recursive: true, force: true }));

const { marchMcp } = await import("../cli/mcp/index.js");
const { TOOLS } = await import("../cli/mcp/tools.js");
const data = await import("../cli/mcp/data.js");
const docs = await import("../tools/ai-docs.mjs");
const server = marchMcp({ cwd: ROOT });
let id = 0;
const call = async (name, args) => {
  const r = await server.handle({ jsonrpc: "2.0", id: ++id, method: "tools/call", params: { name, arguments: args } });
  assert.ok(r.result, JSON.stringify(r));
  return { text: r.result.content.map((c) => c.text).join("\n"), isError: !!r.result.isError, json() { return JSON.parse(this.text); } };
};

test("every tool has a name, a description and an object input schema", () => {
  assert.ok(TOOLS.length >= 11);
  for (const t of TOOLS) {
    assert.match(t.name, /^[a-z_]+$/);
    assert.ok(t.description.length > 40, t.name);
    assert.equal(t.inputSchema.type, "object", t.name);
    for (const r of t.inputSchema.required ?? []) assert.ok(t.inputSchema.properties[r], `${t.name}.${r}`);
  }
  // docs/mcp.md lists every tool
  const md = readFileSync(join(ROOT, "docs", "mcp.md"), "utf8");
  for (const t of TOOLS) assert.ok(md.includes(`| \`${t.name}\` |`), `${t.name} missing from docs/mcp.md`);
});

test("stdio: initialize, tools/list, ping, errors; stdout holds only protocol lines", async () => {
  const child = spawn(process.execPath, [join(ROOT, "cli", "march.js"), "mcp", "--cwd", ROOT], { env: process.env, stdio: ["pipe", "pipe", "pipe"] });
  let out = "";
  child.stdout.on("data", (d) => { out += d; });
  const send = (m) => child.stdin.write(`${JSON.stringify(m)}\n`);
  send({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "test", version: "1" } } });
  send({ jsonrpc: "2.0", method: "notifications/initialized" });
  send({ jsonrpc: "2.0", id: 2, method: "tools/list" });
  send({ jsonrpc: "2.0", id: 3, method: "ping" });
  send({ jsonrpc: "2.0", id: 4, method: "nope" });
  send({ jsonrpc: "2.0", id: 5, method: "tools/call", params: { name: "compile", arguments: { code: "export const A = () => <b>hi</b>;\n" } } });
  send({ jsonrpc: "2.0", id: 6, method: "tools/call", params: { name: "why", arguments: { code: "M4003" } } });
  child.stdin.write("{not json\n");
  child.stdin.end();
  const code = await new Promise((done) => child.on("close", done));
  assert.equal(code, 0);
  const msgs = out.trim().split("\n").map((l) => JSON.parse(l)); // every stdout line is JSON
  const byId = Object.fromEntries(msgs.filter((m) => m.id != null).map((m) => [m.id, m]));
  assert.equal(byId[1].result.protocolVersion, "2025-06-18");
  assert.equal(byId[1].result.serverInfo.name, "march");
  assert.equal(byId[1].result.serverInfo.version, VERSION);
  assert.ok(byId[1].result.capabilities.tools);
  assert.match(byId[1].result.instructions, /get_rules/);
  assert.deepEqual(byId[2].result.tools.map((t) => t.name), TOOLS.map((t) => t.name));
  assert.deepEqual(byId[3].result, {});
  assert.equal(byId[4].error.code, -32601);
  assert.equal(JSON.parse(byId[5].result.content[0].text).ok, true);
  assert.equal(JSON.parse(byId[6].result.content[0].text).errors[0].code, "M4003");
  assert.ok(msgs.some((m) => m.error?.code === -32700), "parse error answered");
});

test("unknown tool, bad arguments, an unknown protocol version", async () => {
  const r = await server.handle({ jsonrpc: "2.0", id: 99, method: "tools/call", params: { name: "nope", arguments: {} } });
  assert.equal(r.error.code, -32602);
  const bad = await call("search_components", {});
  assert.ok(bad.isError);
  assert.match(bad.text, /missing argument "query"/);
  assert.ok((await call("find_icon", { query: 3 })).isError);
  assert.ok((await call("get_page", { path: "x.md", version: "../../etc" })).isError, "a version is a version, not a path");
  const init = await server.handle({ jsonrpc: "2.0", id: 98, method: "initialize", params: { protocolVersion: "1999-01-01" } });
  assert.match(init.result.protocolVersion, /^\d{4}-\d{2}-\d{2}$/);
});

test("pages: the ones tools/ai-docs.mjs makes from this checkout (no second copy)", async () => {
  const input = await docs.inputFromSources(ROOT);
  const files = docs.aiFiles(input);
  const date = input.components.find((c) => (c.meta?.name ?? c.name) === "DatePicker");
  assert.equal((await call("get_component", { name: "DatePicker" })).text, docs.componentPage(date, { version: VERSION }));
  assert.equal((await call("get_page", { path: "llms.txt" })).text, files["llms.txt"]);
  assert.equal((await call("get_page", { path: "https://cdn.marchjs.com/0.3.0/ai/errors.md" })).text, files["errors.md"]);
  assert.ok((await call("get_rules", {})).text.startsWith(files["rules.md"].replace(/^<!--[^\n]*-->\n/, "").trim()));
  // where March is installed as a package, data.js reads the CDN with its own pageNames / importOf: the same answers
  const names = docs.pageNames(input.components);
  assert.deepEqual([...data.pageNamesOf(input.components)], [...names]);
  for (const c of input.components) assert.equal(data.importFrom(c), docs.importOf(c).from, c.folder);
});

test("search_components finds components and other exports for a need", async () => {
  const r = (await call("search_components", { query: "date range picker", api: false })).json();
  assert.equal(r.results[0].name, "DateRangePicker");
  assert.equal(r.results[0].import, "march/forms");
  const s = (await call("search_components", { query: "signal" })).json();
  assert.ok(s.results.some((x) => x.name === "signal" && x.import === "march"));
  assert.ok(!s.results.some((x) => x.name.startsWith("_")), "compiler internals are not offered");
  const only = (await call("search_components", { query: "button", category: "actions" })).json();
  assert.ok(only.results.length && only.results.every((x) => x.import === "march/actions"));
});

test("get_component: one section, any other export, a miss with suggestions", async () => {
  const props = await call("get_component", { name: "date-picker", section: "props" });
  assert.match(props.text, /^# DatePicker\n/);
  assert.match(props.text, /## Props/);
  assert.doesNotMatch(props.text, /## Accessibility/);
  const sig = await call("get_component", { name: "signal" });
  assert.match(sig.text, /^# signal\n/);
  assert.match(sig.text, /function signal<T>/);
  assert.match(sig.text, /## When to use/, "an export's own sub-sections stay with it");
  assert.match(sig.text, /import \{ signal \} from "march";/);
  assert.match((await call("get_component", { name: "navigate" })).text, /from "march\/router"/);
  const miss = await call("get_component", { name: "DatePickr" });
  assert.ok(miss.isError);
  assert.match(miss.text, /Did you mean: .*DatePicker/);
});

test("get_rules with a topic, get_recipe, get_page misses", async () => {
  assert.match((await call("get_rules", { topic: "routing" })).text, /^## .*Routing/m);
  const r = await call("get_recipe", { task: "login form" });
  assert.match(r.text, /^# Login form/m);
  assert.match(r.text, /```tsx/);
  const none = await call("get_recipe", { task: "kanban board with swimlanes" });
  assert.match(none.text, /No recipe/);
  const miss = await call("get_page", { path: "components/date-pickr.md" });
  assert.ok(miss.isError);
});

test("find_icon: March's set first, packs with their prop value", async () => {
  const r = (await call("find_icon", { query: "delete" })).json();
  assert.ok(r.results.some((x) => /trash/.test(x.use)));
  const l = (await call("find_icon", { query: "heart", pack: "lucide", limit: 3 })).json();
  assert.equal(l.results[0].use, "lucide:heart");
  assert.equal(l.results[0].import, 'import { heart } from "march/icons/lucide"');
});

test("get_tokens: groups, color prop values, themes", async () => {
  const t = (await call("get_tokens", { group: "space" })).json();
  assert.ok(t.vars.length && t.vars.every(([n]) => n.startsWith("--m-space")));
  assert.ok(t.colorProp.values.includes("primary"));
  assert.ok(t.themes.includes("night"));
  assert.ok((await call("get_tokens", { group: "nope" })).isError);
});

test("compile: output, or the coded error with a frame", async () => {
  const good = (await call("compile", { code: "let $n = 0;\nexport const C = () => <button onClick={() => $n++}>{$n}</button>;\n" })).json();
  assert.equal(good.ok, true);
  const bad = (await call("compile", { code: "export const C = () => <div><span></div>;\n" })).json();
  assert.equal(bad.ok, false);
  assert.match(bad.code, /^M1\d{3}$/);
  assert.ok(bad.line >= 1 && bad.fix);
});

test("why / check / fix: the functions behind march why|check|fix --json", async () => {
  const { explain } = await import("../errors/catalog.js");
  assert.deepEqual((await call("why", { code: "March M4003: x → marchjs.com/e/M4003" })).json().errors, [explain("M4003")]);
  assert.ok((await call("why", { code: "nothing here" })).isError);
  assert.ok((await call("why", { code: "all" })).json().count > 50);
  const dir = mkdtempSync(join(tmpdir(), "march-mcp-p-"));
  const src = 'export const A = () => <p style="color: red">x</p>;\n';
  mkdirSync(join(dir, "src"));
  writeFileSync(join(dir, "src", "App.tsx"), src);
  try {
    const p = marchMcp({ cwd: dir });
    const run = async (name, args) => JSON.parse((await p.handle({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } })).result.content[0].text);
    const c = await run("check", { only: "lint,a11y,csp" });
    assert.deepEqual(c.diagnostics.map((d) => [d.code, d.file, d.fixable]), [["M4301", "src/App.tsx", true]]);
    assert.ok(!("edits" in c.diagnostics[0]));
    assert.ok((await p.handle({ jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "check", arguments: { only: "nope" } } })).result.isError);
    const dry = await run("fix", { dry_run: true, only: "M4301" });
    assert.match(dry.diff, /style=\{\{ color: "red" \}\}/);
    assert.equal(readFileSync(join(dir, "src", "App.tsx"), "utf8"), src, "dry run writes nothing");
    const done = await run("fix", { only: "M4301" });
    assert.deepEqual(done.applied.map((a) => a.code), ["M4301"]);
    assert.equal(readFileSync(join(dir, "src", "App.tsx"), "utf8"), 'export const A = () => <p style={{ color: "red" }}>x</p>;\n');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
