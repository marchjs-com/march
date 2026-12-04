// The tools `march mcp` offers. Each answers from March's own pages (cli/mcp/data.js: the ai/ files tools/ai-docs.mjs
// makes, in a checkout or on the CDN) or runs March's own commands (the compiler; why / check / fix: cli/why.js,
// cli/check-project.js, cli/fix.js, the same functions `march why|check|fix --json` print), so an agent sees what a
// person sees in the docs and the CLI. Answers are short Markdown or compact JSON: agents pay per token.
import { resolve, join } from "node:path";
import { existsSync } from "node:fs";
import { pathToFileURL } from "node:url";
import * as data from "./data.js";

const str = (description, extra = {}) => ({ type: "string", description, ...extra });
const int = (description, extra = {}) => ({ type: "integer", description, ...extra });
const VERSION = str('A March version ("0.3.98", "latest"): read that release\'s pages from cdn.marchjs.com. Default: the March this server runs from');
const schema = (properties, required = []) => ({ type: "object", properties, required, additionalProperties: false });
const RO = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
const NET = { ...RO, openWorldHint: true };
const clip = (s, n) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
const firstPara = (md) => md.split(/\n\s*\n/).map((b) => b.trim()).find((b) => b && !/^(#|```|\||<!--|>)/.test(b))?.replace(/\s+/g, " ") ?? "";

// ---------------------------------------------------------------- search_components

async function searchComponents({ query, category, limit = 10, api = true, version }) {
  const { list } = await data.components(version);
  const hits = list.filter((c) => !category || c.category === category).map((c) => ({
    s: data.score(query, c.name, [
      { text: `${c.name} ${data.kebab(c.name)} ${c.folder.split("/").pop()}`, weight: 12 }, { text: c.meta.summary ?? "", weight: 6 },
      { text: firstPara(c.docs.replace(/^#\s+.*\n+/, "")), weight: 3 }, { text: `${c.category} ${(c.meta.behaviors ?? []).join(" ")} ${(c.meta.composedOf ?? []).join(" ")}`, weight: 2 },
    ]),
    hit: { name: c.name, kind: "component", import: c.import, status: c.meta.status, summary: clip(c.meta.summary ?? firstPara(c.docs), 200) },
  }));
  let note;
  if (api && !category) {
    try {
      const names = new Set(list.map((c) => c.name));
      for (const x of await data.apiIndex(version)) {
        if (names.has(x.name)) continue;
        hits.push({ s: data.score(query, x.name, [{ text: `${x.name} ${data.kebab(x.name)}`, weight: 10 }, { text: x.summary, weight: 4 }, { text: x.subpath, weight: 2 }]) * 0.85,
          hit: { name: x.name, kind: x.kind, import: x.subpath, status: x.status, summary: clip(x.summary, 200) } });
      }
    } catch (e) { note = `only components searched: ${e.message}`; }
  }
  const seen = new Set();
  const top = hits.filter((h) => h.s > 0).sort((a, b) => b.s - a.s)
    .filter((h) => { const k = `${h.hit.name}|${h.hit.import}`; return !seen.has(k) && seen.add(k); }).slice(0, Math.min(50, limit)).map((h) => h.hit);
  return { query, results: top, next: top.length ? "get_component(name): import, props, examples, accessibility" : "no match: try fewer or other words, or a category", ...(note ? { note } : {}) };
}

// ---------------------------------------------------------------- get_component

async function findComponent(name, version) {
  const { list } = await data.components(version);
  const q = String(name).trim().replace(/^<|\/?>$/g, "");
  const low = q.toLowerCase();
  return list.find((c) => c.name === q) ?? list.find((c) => c.name.toLowerCase() === low || c.folder === low || c.folder.endsWith(`/${low}`) || c.folder.endsWith(`/${data.kebab(q)}`)) ?? null;
}

async function getComponent({ name, section, version }) {
  const c = await findComponent(name, version);
  if (c) {
    const text = await data.page(c.page, version);
    if (!text) throw new Error(`${c.page} is missing from March ${data.where(version).version}'s pages`);
    if (!section) return text;
    const all = data.sections(text, c.page);
    const s = all.find((x) => x.title.toLowerCase().startsWith(section.toLowerCase()));
    const head = text.split(/\n## /)[0].trim();
    return `${head}\n\n## ${s ? `${s.title}\n\n${s.body}` : `${section}\n\n(no such section; sections: ${all.filter((x) => x.level === 2).map((x) => x.title).join(", ")})`}`;
  }
  // not a component: any other export (signal, lazy, navigate, useForm…), its section of the module's API page
  let e = null, why = "";
  try { e = await data.apiSection(String(name).trim(), version); } catch (x) { why = ` (the API reference: ${x.message})`; }
  if (!e) {
    const s = await searchComponents({ query: name, limit: 5, api: !why, version }).catch(() => ({ results: [] }));
    throw new Error(`no component or export named "${name}"${why}.${s.results.length ? ` Did you mean: ${s.results.map((r) => r.name).join(", ")}?` : ""}`);
  }
  return `${e.text.replace(/^## /, "# ")}\n\nimport { ${e.name} } from "${e.subpath}";${e.alsoIn.length ? `   // also exported by ${e.alsoIn.join(", ")}` : ""}`;
}

// ---------------------------------------------------------------- get_rules / get_recipe / get_page

async function getRules({ topic, version }) {
  if (!topic) {
    let rules = await data.page("rules.md", version).catch(() => null);
    if (!rules) rules = (await import("../ai-rules.gen.js")).RULES; // offline in an installed March: the copy the CLI ships
    return `${rules.replace(/^<!--[^\n]*-->\n/, "").trim()}\n\n---\nMore by topic: get_rules with a topic ("routing", "forms", "motion", "i18n", "testing", "csp"…); every page: get_page("llms.txt").`;
  }
  const rels = (await data.pages(version)).filter((r) => r === "instructions.md" || r.startsWith("guides/"));
  const all = (await Promise.all(rels.map(async (r) => data.sections((await data.page(r, version)) ?? "", r)))).flat();
  const t = topic.toLowerCase();
  const scored = all.map((s) => ({ s, n: s.title.toLowerCase().includes(t) ? 100 + (s.file === "instructions.md" ? 10 : 0) + (s.level === 2 ? 5 : 0) : data.score(topic, s.title, [{ text: s.title, weight: 10 }, { text: s.body, weight: 1 }]) }))
    .filter((x) => x.n > 2).sort((a, b) => b.n - a.n).slice(0, 3);
  if (!scored.length) return `No rule section matches "${topic}". Guides: ${rels.join(", ")} (get_page reads one).`;
  return scored.map(({ s }) => `## ${s.title}  (${s.file})\n\n${clip(s.body, 6000)}`).join("\n\n");
}

/** The recipes llms.txt lists: [{ title, rel, task }]. */
async function recipeList(version) {
  const llms = (await data.page("llms.txt", version)) ?? "";
  return [...llms.matchAll(/^- \[([^\]]+)\]\((?:[^)]*\/)?(recipes\/[\w.-]+\.md)\): (.*)$/gm)].map((m) => ({ title: m[1], rel: m[2], task: m[3] }));
}

async function getRecipe({ task, version }) {
  const list = await recipeList(version);
  const r = list.map((x) => ({ x, n: data.score(task, x.title, [{ text: `${x.title} ${x.rel}`, weight: 10 }, { text: x.task, weight: 3 }]) })).filter((y) => y.n > 0).sort((a, b) => b.n - a.n);
  if (r.length && r[0].n >= 10) {
    const text = await data.page(r[0].x.rel, version);
    return `${text.replace(/^<!--[^\n]*-->\n/, "")}${r.length > 1 ? `\n\n(related recipes: ${r.slice(1, 4).map((y) => y.x.title).join(", ")})` : ""}`;
  }
  const comps = await searchComponents({ query: task, limit: 6, api: false, version });
  return [`No recipe for "${task}" yet.${list.length ? ` Recipes: ${list.map((x) => `${x.title} (${x.task})`).join("; ")}.` : ""}`,
    comps.results.length ? `Components that fit: ${comps.results.map((x) => `${x.name} (${x.import})`).join(", ")}. get_component for each, get_rules with a topic for the patterns.` : "get_rules for the basics, search_components to find the parts."].join("\n");
}

async function getPage({ path = "llms.txt", version }) {
  const rel = path.replace(/^\/+/, "").replace(/^(https?:\/\/[^/]+\/)?([\w.-]+\/)?ai\//, "");
  const text = await data.page(rel, version);
  if (text != null) return text;
  const near = (await data.pages(version)).filter((p) => p.includes(rel.replace(/\.md$/, "").split("/").pop())).slice(0, 8);
  throw new Error(`no page "${rel}"${near.length ? `; close: ${near.join(", ")}` : ""} (llms.txt lists them all)`);
}

// ---------------------------------------------------------------- find_icon

const SYNONYMS = { delete: "trash", remove: "trash x", close: "x", cancel: "x", add: "plus", new: "plus", settings: "settings cog gear", edit: "pencil edit", search: "search",
  user: "user person", profile: "user", home: "home house", email: "mail", warning: "alert triangle", error: "alert circle", success: "check circle",
  more: "more ellipsis dots", like: "heart", favorite: "heart star", time: "clock", logout: "log out", login: "log in", visible: "eye", hidden: "eye off",
  sort: "arrow up down", filter: "filter funnel", copy: "copy clipboard" };

async function findIcon({ query, pack, limit = 12 }) {
  const { icons, packs } = await data.icons();
  const q = query.toLowerCase().trim().replace(/[\s_]+/g, "-");
  // the words asked for and their usual icon names (delete → trash): each counts as much as the literal query
  const terms = [q, ...q.split("-").flatMap((w) => (SYNONYMS[w] ?? "").split(" ").filter(Boolean))];
  const scored = icons.filter((i) => !pack || i.pack === pack).map((i) => {
    let s = 0;
    const parts = i.name.split("-");
    for (const t of terms) {
      const v = i.name === t ? 100 : parts[0] === t ? 45 - parts.length * 3 : parts.includes(t) ? 30 - parts.length * 2 : t.length > 3 && i.name.includes(t) ? 12 : 0;
      if (v > s) s = v;
    }
    if (i.pack === "march") s *= 1.5; // March's own set: no pack import, drawn in the house style
    else if (i.pack === "lucide") s *= 1.1;
    return { i, s };
  }).filter((x) => x.s > 0).sort((a, b) => b.s - a.s || a.i.name.length - b.i.name.length).slice(0, Math.min(60, limit));
  return {
    query, results: scored.map(({ i }) => ({ use: i.use, pack: i.pack, import: `import { ${i.exportName} } from "march/icons${i.pack === "march" ? "" : `/${i.pack}`}"` })),
    how: 'In an icon prop the name is enough: <Button icon="chevron-down"> (March set) or icon="lucide:heart" (a pack); the compiler adds the import. Elsewhere: <Icon of={heart} label="Like" />.',
    packs: packs.map((p) => `${p.id} (${p.count ?? "?"} icons, ${p.license ?? "?"})`).join(", "),
  };
}

// ---------------------------------------------------------------- get_tokens

const GROUPS = { color: /^--m-(bg|surface|text$|text-(muted|faint|strong)|muted|faint|border|primary|accent|info|success|warn|danger|special|cat|brand|on-|focus|ring|link|selection|scrim|highlight)/, space: /^--m-space/, radius: /^--m-radius/,
  type: /^--m-(font|text-(\d|2xs|xs|sm|md|lg|xl)|leading|tracking|weight)/, motion: /^--m-(ease|dur)/, shadow: /^--m-shadow/, layer: /^--m-z-/, size: /^--m-(control|sidebar|topbar)/ };

async function getTokens({ query, group }) {
  const t = await data.tokens();
  let vars = t.vars;
  const g = (group ?? "").toLowerCase();
  if (g && !GROUPS[g]) throw new Error(`unknown group "${group}" (${Object.keys(GROUPS).join(", ")})`);
  if (g) vars = vars.filter((v) => GROUPS[g].test(v.name));
  if (query) vars = vars.filter((v) => `${v.name} ${v.group}`.toLowerCase().includes(query.toLowerCase()));
  const max = g || query ? 200 : 120;
  return {
    rule: "Style only with these tokens (var(--m-…)) and the color prop; no hex/rgb literals, no style strings (CSP). Light/dark and the theme come from the tokens.",
    colorProp: { values: t.colorTokens, use: 'color="success" on any component; m:color="brand-blue" on any element (march/props)' },
    themes: t.themes, switchTheme: 'setColorTheme("night") (march/ui) or <html data-m-theme="night">; mode: data-theme="light|dark"',
    groups: Object.keys(GROUPS),
    vars: vars.slice(0, max).map((v) => [v.name, clip(v.value, 70)]),
    ...(vars.length > max ? { more: `${vars.length - max} more: ask with a group or a query` } : {}),
  };
}

// ---------------------------------------------------------------- compile

const autoImportsFor = new Map();
async function compileCode({ code, filename = "App.tsx" }, ctx) {
  const { compile } = await import(pathToFileURL(join(data.MARCH_ROOT, "compiler", "index.js")).href);
  const { loadAutoImports } = await import(pathToFileURL(join(data.MARCH_ROOT, "compiler", "autoimports.js")).href);
  const comps = resolve(ctx.cwd, "src", "components");
  if (!autoImportsFor.has(comps)) autoImportsFor.set(comps, loadAutoImports({ components: existsSync(comps) ? comps : [] }));
  try {
    const out = compile(code, { filename, autoImports: await autoImportsFor.get(comps) });
    return { ok: true, warnings: out.warnings?.length ? out.warnings : undefined, code: out.code };
  } catch (e) {
    if (!e.marchCompile && !(e instanceof SyntaxError) && !e.code) throw e;
    return { ok: false, code: e.code, error: e.message, line: e.line, column: e.column, fix: e.fix, frame: e.frame || undefined, next: e.code ? `why("${e.code}") explains it` : 'get_rules("syntax")' };
  }
}

// ---------------------------------------------------------------- why / check / fix (ai-verify: the functions behind `march why|check|fix --json`)

async function whyCode({ code }) {
  const { lookup } = await import("../why.js");
  if (code === "all") { const { ERRORS, explain } = await import("../../errors/catalog.js"); return { count: Object.keys(ERRORS).length, errors: Object.keys(ERRORS).map((c) => { const e = explain(c); return { code: c, title: e.title, area: e.area }; }) }; }
  const r = lookup([code]);
  if (!r.found.length) throw new Error(`no March error code in "${clip(code, 80)}"${r.unknown.length ? ` (${r.unknown.join(", ")}: not a March code)` : ""}; why("all") lists them`);
  return { errors: r.found, unknown: r.unknown };
}

const CATS = ["build", "types", "lint", "a11y", "csp", "size"];
async function checkCode({ only, files, src }, ctx) {
  const { checkProject } = await import("../check-project.js");
  const list = (only ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  const bad = list.filter((c) => !CATS.includes(c));
  if (bad.length) throw new Error(`unknown category ${bad.join(", ")} (${CATS.join(", ")})`);
  // size runs the release build: only when asked for
  const r = await checkProject({ cwd: ctx.cwd, src, only: list.length ? list : CATS.filter((c) => c !== "size"), files: files ?? [] });
  // edits are what fix applies: the agent does not need them
  return { ...r, diagnostics: r.diagnostics.map(({ edits, detail, ...d }) => d), ...(r.summary.fixable ? { next: "fix applies the fixable ones" } : {}) };
}

async function fixCode({ dry_run = false, only, files, src }, ctx) {
  const { fix } = await import("../fix.js");
  const codes = (only ?? "").split(",").map((s) => s.trim().toUpperCase()).filter(Boolean);
  return fix({ cwd: ctx.cwd, dryRun: dry_run, only: codes.length ? codes : null, files: files ?? [], src });
}

// ---------------------------------------------------------------- the list

const FILES = { type: "array", items: { type: "string" }, description: "Only these files (relative to the project)" };
export const TOOLS = [
  { name: "search_components", title: "Search March components and APIs", annotations: NET,
    description: "Find March components (and other exports: signals, router, forms, net, motion…) for a need, e.g. \"date range picker\", \"toast\", \"sortable table\", \"page transition\". Returns names, import paths, status and one-line summaries. Use before writing UI: March probably has it.",
    inputSchema: schema({ query: str("What you need, in plain words or a name"), category: str("Only this component category (layout, typography, actions, forms, data, feedback, overlays, navigation, media, motion…)"), limit: int("Max results (default 10)", { minimum: 1, maximum: 50 }), api: { type: "boolean", description: "Also search the other exports (default true; reads the API index from cdn.marchjs.com)" }, version: VERSION }, ["query"]),
    run: searchComponents },
  { name: "get_component", title: "A component's page", annotations: NET,
    description: "One March component's page: import line, status, parts, props (type, default, meaning), examples, accessibility. For any other export (signal, lazy, navigate…): its signature and docs. Read it before using a component you have not used in this task.",
    inputSchema: schema({ name: str("Component or export name, e.g. \"DatePicker\", \"signal\""), section: str("Only one section, e.g. \"Props\", \"Accessibility\""), version: VERSION }, ["name"]),
    run: getComponent },
  { name: "get_rules", title: "March rules for agents", annotations: NET,
    description: "Without a topic: March's 30 rules and 20 common mistakes (two pages) — read them once before writing March code. With a topic (\"routing\", \"forms\", \"motion\", \"i18n\", \"testing\", \"store\", \"csp\"…): the matching sections of the full guide and the guides.",
    inputSchema: schema({ topic: str("A topic or keyword; omit for the rules"), version: VERSION }),
    run: getRules },
  { name: "get_recipe", title: "Recipe for a task", annotations: NET,
    description: "A common task done the March way (\"login form\"…): the code and the test that checks it. Without a match: the recipes there are and the components that fit.",
    inputSchema: schema({ task: str("What you are building"), version: VERSION }, ["task"]),
    run: getRecipe },
  { name: "get_page", title: "Any page of the AI docs", annotations: NET,
    description: "Any page of March's docs for agents by path: \"llms.txt\" (the index of every page), \"errors.md\", \"instructions.md\" (the full guide), \"guides/forms.md\", \"api/router.md\", \"components/button.md\".",
    inputSchema: schema({ path: str("The page, as llms.txt lists it (default llms.txt)"), version: VERSION }),
    run: getPage },
  { name: "find_icon", title: "Find an icon", annotations: RO,
    description: "Icon names in March's own set and the bundled open-source packs (lucide, tabler, phosphor…), with the exact value for an icon prop (icon=\"lucide:heart\") and the import.",
    inputSchema: schema({ query: str("What the icon shows: \"trash\", \"settings\", \"arrow right\""), pack: str("Only this pack (\"march\" is March's set)"), limit: int("Max results (default 12)", { minimum: 1, maximum: 60 }) }, ["query"]),
    run: findIcon },
  { name: "get_tokens", title: "Design tokens", annotations: RO,
    description: "March's design tokens: CSS custom properties (color, space, radius, type, motion, shadow, layer, size), the color prop values (primary, success, brand-blue, cat-1…) and the themes. Use them instead of literal colors or sizes.",
    inputSchema: schema({ group: str(`One group: ${Object.keys(GROUPS).join(" | ")}`), query: str("Filter by name or comment, e.g. \"surface\"") }),
    run: getTokens },
  { name: "compile", title: "Compile March JSX", annotations: RO,
    description: "Compile one March .tsx module with March's compiler (the project's components auto-imported): the output, or the error with its code (M1xxx), line, column, fix and a code frame. A fast first check of code you wrote; check runs the whole project.",
    inputSchema: schema({ code: str("The module source"), filename: str("File name, decides TS or JS (default App.tsx)") }, ["code"]),
    run: compileCode },
  { name: "why", title: "Explain a March error code", annotations: RO,
    description: "What a March error code (M1xxx compiler … M6xxx tools) means, why March has the rule, the exact fix, and bad / good code. Pass the code or the whole error message (\"March M2003: …\"); \"all\" lists every code. Same as `march why <code> --json`.",
    inputSchema: schema({ code: str("An error code (M2003), or a message that contains one, or \"all\"") }, ["code"]),
    run: whyCode },
  { name: "check", title: "Check the project", annotations: { ...RO, idempotentHint: true },
    description: "`march check --json` on the project: build, types, lint, a11y, CSP (size too when asked: it runs the release build). Diagnostics with a stable code, file, line, message, fix, docs link and whether fix can apply it. Run it before you finish.",
    inputSchema: schema({ only: str(`Comma-separated categories: ${CATS.join(", ")} (default all but size)`), files: FILES, src: str("Source folder (default src)") }),
    run: checkCode },
  { name: "fix", title: "Apply March's safe fixes", annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    description: "`march fix --json`: applies the fixes check marks fixable (a missing import, a misspelt prop, a style string → object) and checks again. Writes the files (undoable with `march session undo` inside a session); dry_run shows the diff without writing.",
    inputSchema: schema({ dry_run: { type: "boolean", description: "Only show the diff (default false)" }, only: str("Comma-separated codes, e.g. \"M4003,M4301\""), files: FILES, src: str("Source folder (default src)") }),
    run: fixCode },
];

export const INSTRUCTIONS = `March (marchjs.com) is a small fine-grained reactive TypeScript framework: signals instead of a virtual DOM, JSX compiled by March's compiler, hundreds of accessible animated components, CSP safe. It is not React: no hooks, no re-render.
Before writing March code: get_rules once (30 rules, 20 mistakes); search_components for anything UI (March usually has it) and get_component before using one; find_icon and get_tokens instead of guessing names or colors; compile to check a module; check before finishing, fix for what it marks fixable, why for any M-code. March is not on the npm registry: it comes from GitHub or cdn.marchjs.com.`;
