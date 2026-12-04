#!/usr/bin/env node
// March for AI agents: the guide, the rules, every component and every module's API as Markdown, plus llms.txt and
// llms-full.txt, all generated from March's own sources (AI_INSTRUCTIONS.md, docs/ai-rules.md, docs/*.md, each
// component's meta.ts and docs.md, the API reference that tools/api-docs.js makes from the JSDoc). Nothing here is
// written by hand, so nothing drifts.
//   <version>/ai/ on cdn.marchjs.com (tools/build-cdn.js calls writeAi(out) after writeData(out)):
//     llms.txt                the index (llmstxt.org): what March is, then links to everything below
//     llms-full.txt           rules + guide + guides + every component in one file
//     rules.md                docs/ai-rules.md: 30 rules and 20 mistakes, two pages
//     errors.md               every error code (errors/catalog.js): what, why, the fix, bad and good code
//     instructions.md         AI_INSTRUCTIONS.md, the full guide
//     guides/<name>.md        docs/<name>.md (core, ui, forms, table, motion, net, seo…)
//     recipes/<name>.md       docs/recipes/<name>/: one task done the March way, its code and the test that checks it
//     components/<name>.md    one page per component: import line, status, parts, then its docs.md
//     api/<module>.md         one page per module (march/ui → api/ui.md): every export with signature and summary
//     index.json              { version, files }
//   in this repository (`node tools/ai-docs.mjs`, `--check` exits 1 when one is out of date; test/ai-docs.test.js):
//     llms.txt                the same index with links to the files in this repository
//     cli/ai-rules.gen.js     the rules for `march create` / `march init-ai` (docs/ is not part of the package)
//   node tools/ai-docs.mjs --out <dir> [--base <url>]   the ai/ folder from a version folder's data (<dir>/data/)
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { OUTSIDE_UI } from "./gen-registry.js";
import { errorsPage } from "../errors/catalog.js";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CDN = "https://cdn.marchjs.com";
const SITE = "https://marchjs.com";
/** docs/*.md that are not guides for app authors (the component checklist and freeze list are for March's own work). */
const NOT_GUIDES = new Set(["ai-rules.md", "component-checklist.md", "freeze.md"]);
/** The one-line summary of March, the blockquote of every llms.txt (`count`: the number of components, rounded down). */
export const summary = (count) => `March is a small, fine-grained reactive TypeScript framework for web apps and sites: components run once, signals bind straight to DOM nodes (no virtual DOM), JSX is compiled by an esbuild plugin, and it ships ${Math.floor(count / 10) * 10}+ accessible, animated components, a router, data, forms, tables, charts, motion, i18n and testing, all CSP and Trusted Types safe, with zero runtime dependencies.`;

const read = (root, rel) => readFileSync(join(root, rel), "utf8").replace(/\r\n/g, "\n");
const flat = (s) => s.replace(/\s+/g, " ").trim();
/** The first paragraph of a Markdown text (no heading, no code, no table), as one line of at most `max` characters. */
export function firstPara(md, max = 200) {
  const p = md.split(/\n\s*\n/).map((b) => b.trim()).find((b) => b && !/^(#|```|\||<!--|>|- |\* |\d+\. )/.test(b)) ?? "";
  const t = flat(p.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1"));
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("; "));
  return end > max / 2 ? cut.slice(0, end + 1) : `${cut.slice(0, cut.lastIndexOf(" "))}…`;
}
const title = (md, fallback) => /^#\s+(.+)$/m.exec(md)?.[1].trim() ?? fallback;
const withoutH1 = (md) => md.replace(/^#\s+.+\n+/, "");

/** The guides: docs/*.md for app authors, name → text. */
export function guides(root = ROOT) {
  const dir = join(root, "docs");
  return Object.fromEntries(readdirSync(dir).filter((f) => f.endsWith(".md") && !NOT_GUIDES.has(f)).sort().map((f) => [f.slice(0, -3), read(root, `docs/${f}`)]));
}

/** The recipes: docs/recipes/<name>/README.md with each `<!-- code: <file> -->` replaced by that file as a code block,
 *  name → { md, task }. A recipe's code and test sit next to its README; the test runs with the others. */
export function recipes(root = ROOT) {
  const dir = join(root, "docs", "recipes");
  if (!existsSync(dir)) return {};
  const fence = "```";
  const lang = (f) => (/\.tsx?$/.test(f) ? "tsx" : /\.[cm]?js$/.test(f) ? "js" : "");
  return Object.fromEntries(readdirSync(dir).filter((n) => existsSync(join(dir, n, "README.md"))).sort().map((n) => {
    const md = read(root, `docs/recipes/${n}/README.md`)
      .replace(/<!-- code: ([\w.-]+) -->/g, (_, f) => `${fence}${lang(f)}\n// ${f}\n${read(root, `docs/recipes/${n}/${f}`).trim()}\n${fence}`);
    return [n, { md, task: flat(/^> Task: (.+)$/m.exec(md)?.[1] ?? firstPara(md, 160)).replace(/^"|"$/g, "") }];
  }));
}

/** Component page names: the folder name, or <category>-<name> when two categories share one. */
export function pageNames(components) {
  const count = new Map();
  for (const c of components) count.set(c.name, (count.get(c.name) ?? 0) + 1);
  return new Map(components.map((c) => [c.folder, count.get(c.name) > 1 ? `${c.category}-${c.name}` : c.name]));
}

/** Where a component is imported from: its own entry (meta.entry), its own module (a large one outside the barrels) or its
 *  category barrel (also re-exported by march/ui, except the categories outside it: tools/gen-registry.js › OUTSIDE_UI). */
export function importOf(c) {
  const name = c.meta?.name ?? c.name;
  if (c.meta?.entry) return { name, from: c.meta.entry };
  if (c.meta?.barrel === false) return { name, from: `march/components/${c.folder}` };
  return { name, from: `march/${c.category}`, ui: !OUTSIDE_UI.has(c.category) };
}

/** One component's page. */
export function componentPage(c, { version } = {}) {
  const imp = importOf(c);
  const m = c.meta ?? {};
  const facts = [
    `- Import: \`import { ${imp.name} } from "${imp.from}"\`${imp.ui ? " (also from `march/ui`)" : ""}; its own CDN module: \`march/components/${c.folder}\``,
    `- Status: ${m.status ?? "unknown"}${m.since ? `, since ${m.since}` : ""}${version ? ` (this page: March ${version})` : ""}`,
    m.composedOf?.length ? `- Composed of: ${m.composedOf.join(", ")}` : "",
    m.behaviors?.length ? `- Behaviors: ${m.behaviors.join(", ")}` : "",
  ].filter(Boolean).join("\n");
  const docs = c.docs ? withoutH1(c.docs.replace(/\r\n/g, "\n")).trim() : "";
  return `# ${imp.name}\n\n> ${flat(m.summary ?? firstPara(c.docs ?? ""))}\n\n${facts}\n\n${docs}\n`;
}

const KIND = { function: "function", class: "class", const: "constant", type: "type", interface: "interface", component: "component", variable: "constant", enum: "enum" };
/** One module's API page from the API reference (data/api: index.en.json and docs-<n>.json). */
export function apiPage(sub, docs) {
  const items = docs.filter((d) => !d.name.startsWith("_")).sort((a, b) => a.name.localeCompare(b.name, "en"));
  const out = [`# ${sub.subpath}`, "", `> ${items.length} exports. \`import { … } from "${sub.subpath}"\`.`, ""];
  for (const d of items) {
    out.push(`## ${d.name}`, "");
    const tags = [KIND[d.kind] ?? d.kind, d.status && d.status !== "stable" ? d.status : "", d.since ? `since ${d.since}` : "", d.deprecated ? `deprecated: ${d.deprecated}` : ""].filter(Boolean);
    out.push(`*${tags.join(" · ")}*`, "");
    if (d.signature) out.push("```ts", d.signature.trim(), "```", "");
    if (d.doc) out.push(d.doc, "");
    const params = (d.params ?? []).filter((p) => p.doc);
    if (params.length) out.push(...params.map((p) => `- \`${p.name}\`${p.optional ? " (optional)" : ""}: ${p.doc}`), "");
    if (d.returns?.doc) out.push(`Returns: ${d.returns.doc}`, "");
    for (const m of (d.members ?? []).filter((x) => x.doc && !x.name.startsWith("_"))) out.push(`- \`${m.name}\`: ${flat(m.doc)}`);
    if ((d.members ?? []).some((x) => x.doc && !x.name.startsWith("_"))) out.push("");
    if (d.md) out.push(d.md.trim(), "");
  }
  return `${out.join("\n").trimEnd()}\n`;
}

/**
 * Everything under ai/, path → text. `input`: { version, rules, instructions, errors?, guides, recipes?, categories, components, api }
 * (errors: the error-code page, errors/catalog.js › errorsPage)
 * (api: [{ subpath, slug, docs: [...] }], optional). `base`: the absolute URL of the folder (links in llms.txt).
 */
export function aiFiles(input, { base = "" } = {}) {
  const { version, categories, components } = input;
  const names = pageNames(components);
  const files = {};
  const head = (what) => `<!-- March ${version}: ${what}. Generated from March's sources; ${base ? `${base}llms.txt` : "llms.txt"} lists every page. -->\n`;
  files["rules.md"] = head("rules and mistakes") + input.rules.replace(/\]\(\.\.\/AI_INSTRUCTIONS\.md\)/g, "](instructions.md)");
  files["instructions.md"] = head("the full guide for AI assistants") + input.instructions;
  for (const [n, md] of Object.entries(input.guides)) files[`guides/${n}.md`] = head(`guide: ${n}`) + md;
  const recipeList = Object.entries(input.recipes ?? {});
  for (const [n, r] of recipeList) files[`recipes/${n}.md`] = head(`recipe: ${n}`) + r.md;
  for (const c of components) files[`components/${names.get(c.folder)}.md`] = componentPage(c, { version });
  for (const a of input.api ?? []) files[`api/${a.slug}.md`] = apiPage(a, a.docs);
  if (input.errors) files["errors.md"] = head("error codes") + input.errors;
  const link = (rel, text, note) => `- [${text}](${base}${rel})${note ? `: ${note}` : ""}`;
  const lines = [
    "# March", "", `> ${summary(components.length)}`, "",
    `This index is for March ${version}; every link below is pinned to it. The site: ${SITE}. Source: https://github.com/marchjs-com/march (MIT). March is not on the npm registry: install it from GitHub (\`npm i github:marchjs-com/march#v${version}\`) or load it from ${CDN}/${version}/. Start a project with \`march create <dir>\`; \`march init-ai\` writes AGENTS.md and editor rule files into an existing one.`, "",
    "## Start here", "",
    link("rules.md", "30 rules and 20 mistakes", "the two pages to read before writing March code"),
    link("instructions.md", "Full guide for AI assistants", "syntax, data, actions, forms, routing, motion, network, managers, do and don't"),
    link("llms-full.txt", "Everything in one file", "rules, guide, guides and every component page"),
    ...(input.errors ? [link("errors.md", "Error codes", "every March error code (M1xxx–M6xxx): what, why, the fix, bad and good code; `march why <code>`")] : []),
    ...(input.guides.mcp ? [link("guides/mcp.md", "MCP server", "`march mcp`: these pages, the compiler and `march why / check / fix` as tools for coding agents (any MCP client)")] : []), "",
    "## Guides", "",
    ...Object.entries(input.guides).map(([n, md]) => link(`guides/${n}.md`, title(md, n), firstPara(md, 160))), "",
  ];
  if (recipeList.length) lines.push("## Recipes", "", ...recipeList.map(([n, r]) => link(`recipes/${n}.md`, title(r.md, n), r.task)), "");
  for (const cat of categories) {
    const list = components.filter((c) => c.category === cat.id);
    if (!list.length) continue;
    lines.push(`## Components: ${cat.title} (march/${cat.id})`, "", ...list.map((c) => link(`components/${names.get(c.folder)}.md`, c.meta?.name ?? c.name, flat(c.meta?.summary ?? firstPara(c.docs ?? "", 160)))), "");
  }
  if (input.api?.length) lines.push("## API", "", ...input.api.map((a) => link(`api/${a.slug}.md`, a.subpath, `${a.docs.filter((d) => !d.name.startsWith("_")).length} exports`)), "");
  lines.push("## Optional", "", link("index.json", "File list", "every file of this folder, with the version"), `- [Changelog](https://github.com/marchjs-com/march/blob/v${version}/CHANGELOG.md)`, "");
  files["llms.txt"] = lines.join("\n");
  const page = (rel) => `\n\n<!-- ${rel} -->\n\n${files[rel].replace(/^<!-- March [^\n]*-->\n/, "")}`;
  files["llms-full.txt"] = `# March ${version}: everything for AI agents in one file\n\n> ${summary(components.length)}` +
    ["rules.md", "instructions.md", ...(input.errors ? ["errors.md"] : []), ...Object.keys(input.guides).map((n) => `guides/${n}.md`), ...recipeList.map(([n]) => `recipes/${n}.md`),...components.map((c) => `components/${names.get(c.folder)}.md`)].map(page).join("");
  files["index.json"] = `${JSON.stringify({ version, files: Object.keys(files).filter((f) => f !== "index.json").sort() }, null, 2)}\n`;
  return files;
}

/** The input from a version folder's data (data/components.json, data/api/) and this repository's Markdown. */
export function inputFromData(out, root = ROOT) {
  const data = join(out, "data");
  const pkg = JSON.parse(read(root, "package.json"));
  const { categories, components } = JSON.parse(readFileSync(join(data, "components.json"), "utf8"));
  const index = JSON.parse(readFileSync(join(data, "api", "index.en.json"), "utf8"));
  const all = {};
  for (const f of readdirSync(join(data, "api")).filter((f) => /^docs-\d+\.json$/.test(f))) Object.assign(all, JSON.parse(readFileSync(join(data, "api", f), "utf8")));
  const bySub = new Map();
  for (const d of Object.values(all)) (bySub.get(d.subpath) ?? bySub.set(d.subpath, []).get(d.subpath)).push(d);
  const api = index.subpaths.filter((s) => bySub.has(s.subpath)).map((s) => ({ subpath: s.subpath, slug: s.slug.replace(/\//g, "-"), docs: bySub.get(s.subpath) }));
  return { version: pkg.version, rules: read(root, "docs/ai-rules.md"), instructions: read(root, "AI_INSTRUCTIONS.md"), errors: errorsPage(pkg.version), guides: guides(root), recipes: recipes(root), categories, components, api };
}

/** The same input straight from this repository's sources (no API reference: that is tools/api-docs.js's heavier job).
 *  `march mcp` (cli/mcp/) uses it in a checkout, so its answers are the pages the next release publishes. */
export async function inputFromSources(root = ROOT) {
  const reg = await import(pathToFileURL(join(root, "tools", "gen-registry.js")).href);
  const [list, categories] = await Promise.all([reg.components(root), reg.categories(root)]);
  const pkg = JSON.parse(read(root, "package.json"));
  return { version: pkg.version, rules: read(root, "docs/ai-rules.md"), instructions: read(root, "AI_INSTRUCTIONS.md"), errors: errorsPage(pkg.version), guides: guides(root), recipes: recipes(root), categories, components: list.map((c) => ({ ...c, files: undefined })) };
}

/** Write <out>/ai/ (out: a CDN version folder whose data/ is written). Returns the number of files. */
export function writeAi(out, { base = "", root = ROOT } = {}) {
  const files = aiFiles(inputFromData(out, root), { base });
  for (const [rel, text] of Object.entries(files)) {
    const to = join(out, "ai", rel);
    mkdirSync(dirname(to), { recursive: true });
    writeFileSync(to, text);
  }
  return Object.keys(files).length;
}

/** This repository's generated files: llms.txt (links into the repository) and cli/ai-rules.gen.js. */
export async function repoFiles(root = ROOT) {
  const { components, categories } = await import(pathToFileURL(join(root, "tools", "gen-registry.js")).href);
  const list = await components(root);
  const cats = await categories(root);
  const pkg = JSON.parse(read(root, "package.json"));
  const g = guides(root);
  const rs = Object.entries(recipes(root));
  const link = (rel, text, note) => `- [${text}](${rel})${note ? `: ${note}` : ""}`;
  const lines = [
    "# March", "", `> ${summary(list.length)}`, "",
    `Version ${pkg.version} of this repository. The same pages, pinned to each release, are on the CDN: ${CDN}/<version>/ai/llms.txt (also ${CDN}/latest/ai/llms.txt), and on the site: ${SITE}/llms.txt. March is not on the npm registry: install it from GitHub or load it from the CDN.`, "",
    "## Start here", "",
    link("docs/ai-rules.md", "30 rules and 20 mistakes", "the two pages to read before writing March code"),
    link("AI_INSTRUCTIONS.md", "Full guide for AI assistants", "syntax, data, actions, forms, routing, motion, network, managers, do and don't"),
    link("README.md", "README", "overview, getting started, the language table"),
    link("AGENTS.md", "Working on March itself", "tests, types and size before finishing"),
    link("errors/catalog.js", "Error codes", "every March error code (M1xxx–M6xxx): what, why, the fix, bad and good code; `march why <code>`"),
    ...(g.mcp ? [link("docs/mcp.md", "MCP server", "`march mcp`: these pages, the compiler and `march why / check / fix` as tools for coding agents (any MCP client)")] : []), "",
    "## Guides", "",
    ...Object.entries(g).map(([n, md]) => link(`docs/${n}.md`, title(md, n), firstPara(md, 160))), "",
  ];
  if (rs.length) lines.push("## Recipes", "", ...rs.map(([n, r]) => link(`docs/recipes/${n}/README.md`, title(r.md, n), r.task)), "");
  for (const cat of cats) {
    const own = list.filter((c) => c.category === cat.id);
    if (!own.length) continue;
    lines.push(`## Components: ${cat.title} (march/${cat.id})`, "", ...own.map((c) => link(`src/components/${c.folder}/docs.md`, c.meta?.name ?? c.name, flat(c.meta?.summary ?? firstPara(c.docs ?? "", 160)))), "");
  }
  lines.push("## Optional", "", link("CHANGELOG.md", "Changelog"), link("https://github.com/marchjs-com/examples", "Examples", "every component page's examples"), link(SITE, "Site", "the component pages, MarchIDE, the API reference"), "");
  const rules = read(root, "docs/ai-rules.md");
  return {
    "llms.txt": lines.join("\n"),
    "cli/ai-rules.gen.js": `// GENERATED by tools/ai-docs.mjs from docs/ai-rules.md — do not edit. The rules \`march create\` and \`march init-ai\`\n// write into a project's AGENTS.md and editor rule files (cli/ai-files.js).\nexport const RULES = ${JSON.stringify(rules)};\n`,
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const argv = process.argv.slice(2);
  const opt = (k) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : undefined);
  if (opt("--out")) {
    const n = writeAi(resolve(opt("--out")), { base: opt("--base") ?? "" });
    console.log(`✔ ${join(opt("--out"), "ai")}: ${n} files`);
  } else {
    const files = await repoFiles();
    const stale = Object.entries(files).filter(([rel, text]) => !existsSync(join(ROOT, rel)) || read(ROOT, rel) !== text).map(([rel]) => rel);
    if (argv.includes("--check")) {
      if (stale.length) { console.error(`✖ out of date: ${stale.join(", ")} — run node tools/ai-docs.mjs`); process.exit(1); }
      console.log("✔ llms.txt and cli/ai-rules.gen.js are up to date");
    } else {
      for (const rel of stale) writeFileSync(join(ROOT, rel), files[rel]);
      console.log(stale.length ? `✔ wrote ${stale.join(", ")}` : "✔ up to date");
    }
  }
}
