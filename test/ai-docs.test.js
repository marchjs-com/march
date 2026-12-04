// March for AI agents: the generated pages (tools/ai-docs.mjs), the short rules (docs/ai-rules.md) and the files
// `march create` / `march init-ai` write (cli/ai-files.js). The rules may only name sections, modules and functions
// that exist; the generated files may not drift from their sources.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync, mkdtempSync, rmSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { aiFiles, repoFiles, componentPage, importOf, apiPage, guides, recipes, pageNames } from "../tools/ai-docs.mjs";
import { writeAiFiles, aiFileText, AI_TOOLS, BEGIN, END } from "../cli/ai-files.js";
import { projectFiles } from "../cli/templates.js";
import { compile } from "../compiler/index.js";
import { components, categories, OUTSIDE_UI } from "../tools/gen-registry.js";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const CLI = join(ROOT, "cli", "march.js");
const read = (rel) => readFileSync(join(ROOT, rel), "utf8").replace(/\r\n/g, "\n");
const RULES = read("docs/ai-rules.md");

test("llms.txt and cli/ai-rules.gen.js are generated from their sources (node tools/ai-docs.mjs)", async () => {
  for (const [rel, text] of Object.entries(await repoFiles(ROOT))) assert.equal(read(rel), text, `${rel} is out of date: run node tools/ai-docs.mjs`);
});

test("the short rules: 30 rules, 20 mistakes, every § is a section of AI_INSTRUCTIONS.md", () => {
  assert.equal([...RULES.matchAll(/^\d+\. \*\*/gm)].length, 30);
  assert.equal([...RULES.matchAll(/^\| \d+ \|/gm)].length, 20);
  const sections = new Set([...read("AI_INSTRUCTIONS.md").matchAll(/^#{2,3} (\d+[a-z]?\d*)\./gm)].map((m) => m[1]));
  const cited = new Set([...RULES.matchAll(/§(\d+[a-z]?\d*)/g)].map((m) => m[1]));
  assert.ok(cited.size > 15);
  assert.deepEqual([...cited].filter((s) => !sections.has(s)), [], "§ that AI_INSTRUCTIONS.md does not have");
});

/** Names the package exports (declarations and export lists under src/). */
function exportedNames() {
  const walk = (d) => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : /\.(ts|tsx|js)$/.test(n) ? [p] : []; });
  const names = new Set();
  for (const f of walk(join(ROOT, "src"))) {
    const src = readFileSync(f, "utf8");
    for (const m of src.matchAll(/^export\s+(?:declare\s+)?(?:async\s+)?(?:function\*?|const|let|class)\s+([A-Za-z_$][\w$]*)/gm)) names.add(m[1]);
    for (const m of src.matchAll(/^export\s+\{([^}]*)\}/gm)) for (const p of m[1].split(",")) { const n = p.trim().split(/\s+as\s+/).pop(); if (n) names.add(n.replace(/^type\s+/, "")); }
  }
  return names;
}

test("the short rules name only real modules and functions", () => {
  const pkg = JSON.parse(read("package.json"));
  const mods = [...new Set([...RULES.matchAll(/["`](march(?:\/[\w./-]+)?)["`]/g)].map((m) => m[1]))];
  assert.deepEqual(mods.filter((m) => !pkg.exports[m === "march" ? "." : `./${m.slice("march/".length)}`]), [], "not a package export");
  // what the rules tell agents to call (the "Wrong" column and the things never to use are not March's)
  // (nor are the example's own variables: n, item, r)
  const NOT_MARCH = new Set(["useState", "useEffect", "setX", "fetch", "requestAnimationFrame", "import", "n", "item", "r", "A", "SmallButton"]);
  const names = exportedNames();
  const spans = [...RULES.matchAll(/`([^`\n]+)`/g)].map((m) => m[1]);
  const calls = [...new Set(spans.flatMap((s) => [...s.matchAll(/(?<![.\w$])([A-Za-z_$][\w$]*)\(/g)].map((m) => m[1])))];
  const tags = [...new Set(spans.flatMap((s) => [...s.matchAll(/<([A-Z]\w*)[\s/>]/g)].map((m) => m[1])))];
  assert.ok(calls.length > 20 && tags.length > 10, `${calls.length} calls, ${tags.length} tags`);
  assert.deepEqual([...calls, ...tags].filter((n) => !NOT_MARCH.has(n) && !names.has(n)), [], "named in docs/ai-rules.md but not exported by March");
});

test("the short rules: the families they say are outside march/ui are", () => {
  const named = [...RULES.matchAll(/`march\/([a-z-]+)`/g)].map((m) => m[1]);
  const rule = RULES.split("\n17. ")[1].split(/\n\d+\. /)[0];
  const outside = [...rule.matchAll(/`march\/([a-z-]+)`/g)].map((m) => m[1]).filter((m) => m !== "ui");
  assert.ok(outside.length >= 3 && named.length > outside.length);
  assert.deepEqual(outside.filter((m) => !OUTSIDE_UI.has(m)), [], "named as outside march/ui but in its barrel");
});

test("recipes: a task, code and a test next to the README; every code marker resolves; each is an ai/ page", async () => {
  const dir = join(ROOT, "docs", "recipes");
  const list = recipes(ROOT);
  assert.ok(Object.keys(list).length >= 1);
  for (const [n, r] of Object.entries(list)) {
    const own = readdirSync(join(dir, n));
    assert.ok(own.some((f) => f.endsWith(".test.js")), `${n}: no test`);
    assert.ok(r.task.length > 20, `${n}: no "> Task:" line`);
    assert.doesNotMatch(r.md, /<!-- code:/, `${n}: a code marker names a file that is not there`);
    for (const f of own.filter((f) => /\.(tsx?|js)$/.test(f))) assert.ok(r.md.includes(`// ${f}\n`),`${n}: ${f} is not shown in the README`);
  }
  const files = aiFiles({ version: "9.9.9", rules: RULES, instructions: "", guides: {}, recipes: list, categories: [], components: [] }, { base: "https://x/" });
  for (const n of Object.keys(list)) {
    assert.ok(files[`recipes/${n}.md`], n);
    assert.ok(files["llms.txt"].includes(`(https://x/recipes/${n}.md)`), `${n} not in llms.txt`);
    assert.ok(files["llms-full.txt"].includes(`<!-- recipes/${n}.md -->`), `${n} not in llms-full.txt`);
  }
});

test("component pages: import line, status, parts, then the component's own docs", () => {
  const c = { folder: "actions/button", category: "actions", name: "button", meta: { name: "Button", status: "stable", since: "0.1.0", summary: "A button.", composedOf: ["Spinner"] }, docs: "# Button\n\nThe button.\n\n## Props\n\n| Prop | Type |\n|---|---|\n" };
  const page = componentPage(c, { version: "1.2.3" });
  assert.match(page, /^# Button\n\n> A button\.\n/);
  assert.match(page, /import \{ Button \} from "march\/actions"`.*march\/ui/);
  assert.match(page, /Composed of: Spinner/);
  assert.match(page, /## Props/);
  assert.doesNotMatch(page, /^# Button[\s\S]*^# Button/m);
  assert.equal(importOf({ ...c, meta: { name: "FlowCanvas", entry: "march/flow" } }).from, "march/flow");
  assert.equal(importOf({ ...c, folder: "data/data-grid", meta: { name: "DataGrid", barrel: false } }).from, "march/components/data/data-grid");
  assert.equal(importOf({ ...c, category: "landing", meta: { name: "Hero" } }).ui, false);
  for (const cat of OUTSIDE_UI) assert.equal(importOf({ ...c, category: cat }).ui, false, `${cat} is not in march/ui`);
  assert.deepEqual([...pageNames([{ folder: "a/card", name: "card", category: "a" }, { folder: "b/card", name: "card", category: "b" }]).values()], ["a-card", "b-card"]);
});

test("API pages: every public export with its signature", () => {
  const md = apiPage({ subpath: "march/x" }, [
    { name: "_internal", kind: "function", doc: "" },
    { name: "go", kind: "function", status: "stable", since: "0.1.0", signature: "function go(to: string): void", doc: "Goes.", params: [{ name: "to", doc: "Where." }], returns: { doc: "" } },
  ]);
  assert.match(md, /^# march\/x\n\n> 1 exports/);
  assert.match(md, /## go\n\n\*function · since 0\.1\.0\*\n\n```ts\nfunction go\(to: string\): void\n```\n\nGoes\.\n\n- `to`: Where\./);
  assert.doesNotMatch(md, /_internal/);
});

test("ai/: llms.txt links only to pages that exist; every component has one; llms-full holds them", async () => {
  const list = await components(ROOT);
  const input = { version: "9.9.9", rules: RULES, instructions: read("AI_INSTRUCTIONS.md"), guides: guides(ROOT), categories: await categories(ROOT), components: list.map((c) => ({ ...c, files: undefined })), api: [{ subpath: "march/router", slug: "router", docs: [{ name: "navigate", kind: "function", doc: "Go." }] }] };
  const base = "https://cdn.marchjs.com/9.9.9/ai/";
  const files = aiFiles(input, { base });
  const llms = files["llms.txt"];
  assert.match(llms, /^# March\n\n> .+\n\n/);
  const links = [...llms.matchAll(/\]\((https:\/\/cdn\.marchjs\.com\/9\.9\.9\/ai\/[^)]+)\)/g)].map((m) => m[1].slice(base.length));
  assert.deepEqual(links.filter((l) => !(l in files)), [], "links in llms.txt without a page");
  assert.equal(Object.keys(files).filter((f) => f.startsWith("components/")).length, list.length);
  for (const c of list) assert.ok(files["llms-full.txt"].includes(`# ${c.meta?.name ?? c.name}\n`), `${c.folder} missing from llms-full.txt`);
  assert.ok(files["llms-full.txt"].includes("## 30 rules"));
  assert.match(files["rules.md"], /\]\(instructions\.md\)/);
  assert.deepEqual(JSON.parse(files["index.json"]).files, Object.keys(files).filter((f) => f !== "index.json").sort());
});

test("init-ai: a marked block in shared files, the project's own text kept, a second run only updates the block", () => {
  const dir = mkdtempSync(join(tmpdir(), "march-ai-"));
  try {
    writeFileSync(join(dir, "AGENTS.md"), "# My app\n\nOur own rules.\n");
    mkdirSync(join(dir, ".cursor", "rules"), { recursive: true });
    writeFileSync(join(dir, ".cursor", "rules", "march.mdc"), "mine");
    const first = writeAiFiles(dir, "1.0.0");
    assert.deepEqual(first.map((r) => r.file), Object.values(AI_TOOLS).map((t) => t.file));
    const agents = readFileSync(join(dir, "AGENTS.md"), "utf8");
    assert.ok(agents.startsWith("# My app\n\nOur own rules.\n\n<!-- march:begin v1.0.0"));
    assert.match(agents, /https:\/\/cdn\.marchjs\.com\/1\.0\.0\/ai\/rules\.md/);
    assert.match(agents, /1\. \*\*A component runs once\.\*\*/);
    assert.equal(readFileSync(join(dir, ".cursor", "rules", "march.mdc"), "utf8"), "mine", "a file March did not write is kept");
    assert.match(readFileSync(join(dir, "CLAUDE.md"), "utf8"), /^<!-- march:begin v1\.0\.0 -->\n@AGENTS\.md/);
    assert.ok(writeAiFiles(dir, "1.0.0").every((r) => r.action !== "created" && r.action !== "updated"));
    writeAiFiles(dir, "1.1.0", { force: true });
    const next = readFileSync(join(dir, "AGENTS.md"), "utf8");
    assert.equal(next.split(BEGIN).length, 2, "one block");
    assert.ok(next.startsWith("# My app\n\nOur own rules.\n") && next.includes("1.1.0") && !next.includes("cdn.marchjs.com/1.0.0"));
    assert.match(readFileSync(join(dir, ".cursor", "rules", "march.mdc"), "utf8"), /^---\ndescription: March 1\.1\.0[\s\S]*alwaysApply: true/);
    assert.match(aiFileText("windsurf", "1.1.0"), /^---\ntrigger: always_on/);
    assert.ok(aiFileText("agents", "1.1.0").endsWith(END));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("march create: a pinned app whose pages and test compile, with the AI files; never into a full folder", () => {
  const files = projectFiles("Demo App", "1.2.3");
  assert.equal(JSON.parse(files["package.json"]).dependencies.march, "github:marchjs-com/march#v1.2.3");
  assert.equal(JSON.parse(files["package.json"]).name, "demo-app");
  for (const [rel, src] of Object.entries(files)) if (rel.endsWith(".tsx")) compile(src, { runtime: "march", filename: rel });
  const dir = mkdtempSync(join(tmpdir(), "march-create-"));
  try {
    execFileSync(process.execPath, [CLI, "create", "app", "--ai", "agents,cursor"], { cwd: dir, stdio: "pipe" });
    for (const f of ["package.json", "index.html", "src/main.tsx", "src/pages/index.tsx", "AGENTS.md", ".cursor/rules/march.mdc"]) assert.ok(existsSync(join(dir, "app", f)), f);
    assert.ok(!existsSync(join(dir, "app", "CLAUDE.md")));
    assert.throws(() => execFileSync(process.execPath, [CLI, "create", "app"], { cwd: dir, stdio: "pipe" }));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
