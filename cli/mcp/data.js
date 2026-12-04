// Where `march mcp` reads its answers. Nothing here writes docs: the pages are the ones tools/ai-docs.mjs makes (the same
// files the CDN publishes under <version>/ai/), so an agent reads exactly what llms.txt points to.
//   pages        in a March checkout (tools/ai-docs.mjs exists): aiFiles(inputFromSources()), this checkout's sources;
//                where March is installed as a package, or when a tool asks for a `version`:
//                cdn.marchjs.com/<version>/ai/<page> (rules.md, components/<name>.md, recipes/<name>.md, guides/…)
//   components   the same input (checkout) or <version>/data/components.json
//   API          <version>/data/api/index.en.json (search) and <version>/ai/api/<module>.md (one export's section);
//                the API reference is made by tools/api-docs.js at release time, so it always comes from the CDN
//   icons        src/icons/catalog.ts (March's set) and src/icons/packs/<pack>/ (index.d.ts names, pack.json)
//   tokens       src/css/tokens.css + themes/hadi.css (custom properties), src/theme (color prop values, themes)
// The only network reads are cdn.marchjs.com's public files, cached in ~/.cache/march/mcp for a day (MARCH_MCP_CACHE).
import { readFileSync, existsSync, readdirSync, statSync, mkdirSync, writeFileSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { homedir } from "node:os";
import { pathToFileURL, fileURLToPath } from "node:url";

export const MARCH_ROOT = resolve(fileURLToPath(new URL("../..", import.meta.url)));
export const CDN = process.env.MARCH_CDN ?? "https://cdn.marchjs.com";
const read = (f) => readFileSync(f, "utf8").replace(/\r\n/g, "\n");
export const marchVersion = () => JSON.parse(read(join(MARCH_ROOT, "package.json"))).version;
/** A March checkout (not the package: tools/ and docs/ are not shipped) answers from its own sources. */
export const isCheckout = () => existsSync(join(MARCH_ROOT, "tools", "ai-docs.mjs")) && existsSync(join(MARCH_ROOT, "docs", "ai-rules.md"));
export const kebab = (s) => s.replace(/([a-z0-9])([A-Z])/g, "$1-$2").replace(/([A-Z])([A-Z][a-z])/g, "$1-$2").replace(/([a-z])(\d)/g, "$1-$2").toLowerCase();

const memo = new Map();
const once = (key, make) => {
  if (!memo.has(key)) memo.set(key, Promise.resolve().then(make).catch((e) => { memo.delete(key); throw e; }));
  return memo.get(key);
};

// ---- cdn.marchjs.com, cached on disk

const cacheDir = () => process.env.MARCH_MCP_CACHE ?? join(homedir(), ".cache", "march", "mcp");
const safeVersion = (v) => { if (!/^(latest|\d+\.\d+(\.\d+)?([\w.-]*)?)$/.test(v)) throw new Error(`not a March version: "${v}" (e.g. "0.3.98" or "latest")`); return v; };

/** A text file of a CDN version (fresh for a day; offline: the cached copy, however old). */
export async function cdnText(version, path) {
  const file = join(cacheDir(), safeVersion(version), path);
  if (existsSync(file) && Date.now() - statSync(file).mtimeMs < 86_400_000) return read(file);
  try {
    const r = await fetch(`${CDN}/${version}/${path}`, { signal: AbortSignal.timeout(20_000) });
    if (!r.ok) throw new Error(`${CDN}/${version}/${path}: HTTP ${r.status}`);
    const text = await r.text();
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, text);
    return text;
  } catch (e) {
    if (existsSync(file)) return read(file);
    throw new Error(`cannot read ${path} of March ${version} from ${CDN} (${e.message})`);
  }
}
const cdnJson = (version, path) => once(`json:${version}:${path}`, async () => JSON.parse(await cdnText(version, path)));

// ---- the AI pages

/** Which pages a call reads: this checkout's sources (no version asked, in a checkout) or a CDN version. */
export const where = (version) => (version ? { local: false, version } : isCheckout() ? { local: true, version: marchVersion() } : { local: false, version: marchVersion() });

/** The ai/ files made from this checkout's sources: path → text (tools/ai-docs.mjs, the generator the CDN build runs). */
const localFiles = () => once("local", async () => {
  const docs = await import(pathToFileURL(join(MARCH_ROOT, "tools", "ai-docs.mjs")).href);
  const input = await docs.inputFromSources(MARCH_ROOT);
  return { input, files: docs.aiFiles(input), pageNames: docs.pageNames, importOf: (c) => docs.importOf(c).from };
});

/** One ai/ page ("rules.md", "components/button.md", "recipes/login-form.md", "llms.txt"…), or null when there is none. */
export async function page(rel, version) {
  const w = where(version);
  if (w.local) return (await localFiles()).files[rel] ?? null;
  try { return await cdnText(w.version, `ai/${rel}`); } catch (e) { if (/HTTP 404/.test(e.message)) return null; throw e; }
}

/** Every ai/ page's path. */
export async function pages(version) {
  const w = where(version);
  if (w.local) return Object.keys((await localFiles()).files);
  return (await cdnJson(w.version, "ai/index.json")).files;
}

// Where March is installed as a package, tools/ai-docs.mjs is not there: these two mirror its pageNames() and importOf()
// for the CDN's components.json (test/mcp.test.js keeps them equal to the originals for every component).
/** Folder → page name (components/<name>.md): the folder's last part, or <category>-<name> when two share it. */
export function pageNamesOf(list) {
  const count = new Map();
  for (const c of list) count.set(c.name, (count.get(c.name) ?? 0) + 1);
  return new Map(list.map((c) => [c.folder, count.get(c.name) > 1 ? `${c.category}-${c.name}` : c.name]));
}
/** Where a component is imported from (its own entry, its own module, or its category). */
export const importFrom = (c) => (c.meta?.entry ? c.meta.entry : c.meta?.barrel === false ? `march/components/${c.folder}` : `march/${c.category}`);

/** The components: { version, categories, list: [{ name, folder, category, import, page, meta, docs }] }. */
export const components = (version) => {
  const w = where(version);
  return once(`components:${w.local ? "local" : w.version}`, async () => {
    let categories, list, names, imp = importFrom;
    if (w.local) {
      const l = await localFiles();
      ({ categories, components: list } = l.input);
      names = l.pageNames(list);
      imp = l.importOf;
    } else {
      ({ categories, components: list } = await cdnJson(w.version, "data/components.json"));
      names = pageNamesOf(list);
    }
    return { version: w.version, categories, list: list.map((c) => ({ name: c.meta?.name ?? c.name, folder: c.folder, category: c.category, import: imp(c), page: `components/${names.get(c.folder)}.md`, meta: c.meta ?? {}, docs: c.docs ?? "" })) };
  });
};

// ---- the API reference (every export of every module), from the CDN

/** [{ subpath, slug, name, kind, summary, status }] (slug: the page, ai/api/<slug>.md). */
export const apiIndex = (version) => {
  const v = where(version).version;
  return once(`api:${v}`, async () => {
    const idx = await cdnJson(v, "data/api/index.en.json");
    return idx.subpaths.flatMap((s) => s.items.map(([name, kind, summary, status]) => ({ subpath: s.subpath, slug: s.slug.replace(/\//g, "-"), name, kind, summary, status })))
      .filter((x) => !x.name.startsWith("_"));
  });
};

/** One export's section of its module page (ai/api/<slug>.md): from its "## name" heading with the "*kind …*" line to
 *  the next export's. Null when no module exports `name`. */
export async function apiSection(name, version) {
  const all = await apiIndex(version);
  const hits = all.filter((x) => x.name === name);
  const hit = hits.find((x) => x.subpath === "march") ?? hits[0] ?? all.find((x) => x.name.toLowerCase() === String(name).toLowerCase());
  if (!hit) return null;
  const md = await cdnText(where(version).version, `ai/api/${hit.slug}.md`);
  const heads = [...md.matchAll(/^## (\S+)\n\n\*[^*\n]+\*$/gm)];
  const i = heads.findIndex((m) => m[1] === hit.name);
  if (i < 0) return null;
  const text = md.slice(heads[i].index, heads[i + 1]?.index ?? md.length).trim();
  return { ...hit, alsoIn: hits.filter((x) => x !== hit).map((x) => x.subpath), text };
}

// ---- Markdown sections (the guide and the guides, for a topic)

/** Markdown split at "## " / "### " headings outside code fences: [{ title, level, body, file }]. */
export function sections(text, file) {
  const out = [];
  let cur = null, fence = false;
  for (const line of text.split("\n")) {
    if (/^```/.test(line)) fence = !fence;
    const m = !fence && /^(#{2,3})\s+(.*)$/.exec(line);
    if (m) { cur = { title: m[2].trim(), level: m[1].length, body: "", file }; out.push(cur); continue; }
    if (cur) cur.body += `${line}\n`;
  }
  for (const s of out) s.body = s.body.trim();
  return out;
}

// ---- icons

/** Every icon: { name (kebab), pack ("march" or a pack id), exportName, use } (use: the value of an icon prop). */
export const icons = () => once("icons", () => {
  const out = [];
  const cat = read(join(MARCH_ROOT, "src", "icons", "catalog.ts"));
  for (const m of cat.matchAll(/^\s+([\w$]+): \{ name: "([^"]+)"/gm)) out.push({ name: m[2], pack: "march", exportName: m[1], use: m[2] });
  const packs = join(MARCH_ROOT, "src", "icons", "packs");
  const info = [];
  for (const id of existsSync(packs) ? readdirSync(packs).sort() : []) {
    const dts = join(packs, id, "index.d.ts"), meta = join(packs, id, "pack.json");
    if (!existsSync(dts)) continue;
    const p = existsSync(meta) ? JSON.parse(read(meta)) : { id };
    info.push({ id, license: p.license, count: p.count });
    for (const m of read(dts).matchAll(/^export declare const ([\w$]+)/gm)) out.push({ name: kebab(m[1]), pack: id, exportName: m[1], use: `${id}:${kebab(m[1])}` });
  }
  return { icons: out, packs: info };
});

// ---- design tokens

/** The custom properties of a stylesheet: [{ name, value, group }] (group: the last comment before it). */
function cssVars(text) {
  const out = [];
  let note = "";
  for (const line of text.split("\n")) {
    const c = /\/\*\s*-*\s*(.*?)\s*\*\//.exec(line);
    if (c && !line.includes("--m-")) note = c[1];
    for (const m of line.matchAll(/(--m-[\w-]+)\s*:\s*([^;]+);/g)) out.push({ name: m[1], value: m[2].trim(), group: note });
  }
  return out;
}

export const tokens = () => once("tokens", async () => {
  const css = join(MARCH_ROOT, "src", "css");
  const seen = new Map();
  for (const f of ["tokens.css", "themes/hadi.css"]) {
    if (!existsSync(join(css, f))) continue;
    for (const v of cssVars(read(join(css, f)))) if (!seen.has(v.name)) seen.set(v.name, v);
  }
  const { importTs } = await import(pathToFileURL(join(MARCH_ROOT, "compiler", "load-ts.js")).href);
  const colors = await importTs(pathToFileURL(join(MARCH_ROOT, "src", "theme", "colors.ts")));
  let themes = [];
  try { themes = (await importTs(pathToFileURL(join(MARCH_ROOT, "src", "theme", "presets.ts")))).THEMES.map((t) => t.id); } catch { /* optional */ }
  return { vars: [...seen.values()], colorTokens: [...(colors.COLOR_TOKENS ?? [])], themes };
});

// ---- a small text search shared by the tools

const words = (s) => String(s ?? "").toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").split(/[^a-z0-9]+/).filter((w) => w.length > 1);
/** Score of `fields` ({ text, weight }[]) for a query: exact name ≫ prefix ≫ word hits. */
export function score(query, name, fields) {
  const q = String(query).trim().toLowerCase();
  const n = String(name).toLowerCase();
  let s = n === q || kebab(name) === q.replace(/\s+/g, "-") ? 100 : n.startsWith(q) ? 40 : n.includes(q.replace(/\s+/g, "")) ? 25 : 0;
  const qs = words(q);
  for (const { text, weight } of fields) {
    const ws = new Set(words(text));
    for (const w of qs) if (ws.has(w)) s += weight; else if (w.length > 3 && [...ws].some((x) => x.startsWith(w) || (w.startsWith(x) && x.length > 3))) s += weight / 2;
  }
  return s;
}
