// `march check`: everything an agent (or a person) needs to know before shipping, in one pass with stable codes.
//   build  every .tsx compiles (M1xxx: the compiler's own codes; M4001 anything else)
//   types  TypeScript on the March syntax (M4002; M4003 a missing import, M4004 a misspelt prop — both fixable)
//   lint   M41xx   a11y  M42xx   csp  M43xx   (cli/lint.js; `// march-ignore M4101` silences one)
//   size   the release build's budgets (M44xx) and suggestions such as "make X lazy()"
// JSON (--json): { ok, summary: { errors, warnings, fixable, files }, diagnostics: [{ code, severity, category, file, line,
// column, message, fix, fixable, docs, tsCode?, edits? }], suggestions: [{ code, message, file?, bytes? }] }.
// `march fix` applies the edits of fixable diagnostics (cli/fix.js).
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { join, resolve, relative, sep } from "node:path";
import { spawnSync } from "node:child_process";
import { pathToFileURL, fileURLToPath } from "node:url";
import { ERRORS, DOCS } from "../errors/catalog.js";
import { typeDiagnostics, walk } from "./check.js";
import { lintSource, applyIgnores, lineIndex } from "./lint.js";

export const CATEGORIES = ["build", "types", "lint", "a11y", "csp", "size"];
const MARCH_ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));
const categoryOf = (code) => (code[1] === "1" ? "build" : code.startsWith("M40") ? (code === "M4001" ? "build" : "types") : { 41: "lint", 42: "a11y", 43: "csp", 44: "size", 45: "a11y" }[code.slice(1, 3)] ?? "build");

/** A diagnostic with what the catalog knows about its code. */
export function diagnostic(code, { file = null, line = 0, column = 0, message, fix, edits, ...extra } = {}) {
  const e = ERRORS[code] ?? ERRORS.M4001;
  return {
    code, severity: e.severity, category: categoryOf(code), file, line, column,
    message: message ?? e.what, fix: fix ?? e.fix, fixable: !!edits?.length, docs: DOCS + code, ...extra, ...(edits?.length ? { edits } : {}),
  };
}

let namesCache = null;
/** Every name a March entry exports → the shortest entry that exports it (for the missing-import fix). */
export function marchNames() {
  if (namesCache) return namesCache;
  const pkg = JSON.parse(readFileSync(join(MARCH_ROOT, "package.json"), "utf8"));
  const map = new Map();
  const entries = Object.entries(pkg.exports ?? {}).filter(([k, v]) => typeof v === "string" && !k.includes("*") && /\.tsx?$/.test(v)).map(([k, v]) => [k === "." ? "march" : `march/${k.slice(2)}`, v]).sort((a, b) => a[0].length - b[0].length);
  for (const [spec, file] of entries) {
    let text;
    try { text = readFileSync(join(MARCH_ROOT, file), "utf8"); } catch { continue; }
    const names = [...text.matchAll(/export\s+(?:declare\s+)?(?:async\s+)?(?:function\*?|const|let|class|enum)\s+([A-Za-z_$][\w$]*)/g)].map((m) => m[1]);
    for (const m of text.matchAll(/export\s*(?:type\s*)?\{([^}]*)\}/g)) for (const part of m[1].split(",")) { const n = part.trim().replace(/^type\s+/, "").split(/\s+as\s+/).pop()?.trim(); if (n) names.push(n); }
    for (const n of names) if (!map.has(n) && /^[A-Za-z]/.test(n)) map.set(n, spec);
  }
  return (namesCache = map);
}

/** The edit that adds `import { name } from "spec"` (into an existing import from spec when there is one). */
export function importEdit(text, name, spec) {
  const re = new RegExp(`import\\s*\\{([^}]*)\\}\\s*from\\s*["']${spec.replace(/[/]/g, "\\/")}["'];?`);
  const m = re.exec(text);
  if (m) { const at = m.index + m[0].indexOf("}"); const inner = m[1].trimEnd(); return { start: m.index + m[0].indexOf("{") + 1 + inner.length, end: at, text: `${inner.endsWith(",") || !inner.trim() ? "" : ","} ${name} ` }; }
  // after the last import line, else at the top
  const imports = [...text.matchAll(/^import[^\n]*(?:\n(?!import)[^\n]*)*?from\s*["'][^"']+["'];?[^\n]*$|^import\s*["'][^"']+["'];?[^\n]*$/gm)];
  const at = imports.length ? imports[imports.length - 1].index + imports[imports.length - 1][0].length + 1 : 0;
  return { start: at, end: at, text: `import { ${name} } from "${spec}";\n` };
}

/** Byte offset of (line, column) in a text (1-based). */
const offsetOf = (text, line, column = 1) => { let i = 0; for (let l = 1; l < line; l++) i = text.indexOf("\n", i) + 1; return i + column - 1; };

function typeFinding(d, read) {
  const at = { file: d.file, line: d.line, column: d.column, tsCode: d.tsCode };
  // Cannot find name 'X' (2304; 2552 "Did you mean"): a March export → missing import
  const missing = /^Cannot find name '([\w$]+)'/.exec(d.message);
  if (missing && d.file) {
    const spec = marchNames().get(missing[1]);
    if (spec) return diagnostic("M4003", { ...at, message: `${missing[1]} is used but not imported (it is in ${spec})`, fix: `import { ${missing[1]} } from "${spec}"`, edits: [{ file: d.file, ...importEdit(read(d.file), missing[1], spec) }] });
  }
  // a prop that does not exist, with TypeScript's suggestion
  const prop = /'([\w$-]+)' does not exist in type [\s\S]*?Did you mean to write '([\w$-]+)'\?|Property '([\w$-]+)' does not exist on type '[^']*'\. Did you mean '([\w$-]+)'\?/.exec(d.message);
  if (prop && d.file) {
    const [wrong, right] = prop[1] ? [prop[1], prop[2]] : [prop[3], prop[4]];
    const text = read(d.file), start = offsetOf(text, d.line), lineEnd = text.indexOf("\n", start);
    const line = text.slice(start, lineEnd < 0 ? text.length : lineEnd);
    const m = new RegExp(`(?<![\\w$.-])${wrong.replace(/[$]/g, "\\$")}(?=\\s*[=:])`).exec(line);
    return diagnostic("M4004", { ...at, message: `unknown prop "${wrong}" (did you mean "${right}"?)`, fix: `rename ${wrong} to ${right}`, ...(m ? { edits: [{ file: d.file, start: start + m.index, end: start + m.index + wrong.length, text: right }] } : {}) });
  }
  return diagnostic("M4002", { ...at, message: d.message.split("\n")[0], ...(d.message.includes("\n") ? { detail: d.message } : {}) });
}

/** The release build and its size report (M44xx) with suggestions for what is over budget. */
function sizeFindings(cwd, cfg) {
  const r = spawnSync(process.execPath, [join(MARCH_ROOT, "cli", "march.js"), "build"], { cwd, encoding: "utf8", env: { ...process.env, NO_COLOR: "1" } });
  const report = join(cwd, cfg.outdir ?? "dist", "march-report.json");
  if (r.status !== 0 && !existsSync(report)) return { diagnostics: [diagnostic("M4001", { message: `march build failed: ${(r.stderr || r.stdout).trim().split("\n").filter(Boolean).slice(-3).join(" | ").slice(0, 300)}` })], suggestions: [] };
  const rep = JSON.parse(readFileSync(report, "utf8"));
  const rows = [{ kind: "entry", ...rep.entry }, ...(rep.boot ? [{ kind: "boot", ...rep.boot }] : []), ...rep.routes.map((x) => ({ kind: "route", ...x })), ...rep.parts];
  const diagnostics = [], suggestions = [];
  const kb = (n) => `${(n / 1024).toFixed(1)} KB`;
  for (const row of rows.filter((x) => x.over)) {
    const code = { entry: "M4401", route: "M4402", boot: "M4404" }[row.kind] ?? "M4403";
    diagnostics.push(diagnostic(code, { message: `${row.name ?? "(entry)"}: ${kb(row.js)} JS gzip > budget ${kb(row.limit)}`, bytes: row.js, limit: row.limit }));
    for (const t of row.top ?? []) {
      const file = t.file.split(sep).join("/");
      const lib = /node_modules\/march\/|^\.\.\/|march\/src\//.test(file) || file.includes(MARCH_ROOT.split(sep).join("/"));
      const name = /\/components\/[\w-]+\/([\w-]+)\/index\.ts$/.exec(file)?.[1];
      const pascal = name && name.split("-").map((w) => w[0].toUpperCase() + w.slice(1)).join("");
      const message = lib
        ? pascal ? `make ${pascal} lazy(): const ${pascal} = lazy(() => import("march/ui").then((m) => ({ default: m.${pascal} })))  (${kb(t.bytes)} in ${row.name ?? "the entry"})` : `${file}: ${kb(t.bytes)} of March code in ${row.name ?? "the entry"}; import it inside a lazy() page or part`
        : `load ${file} lazily: lazy(() => import("./${file.replace(/^src\//, "").replace(/\.[jt]sx?$/, "")}"))  (${kb(t.bytes)} in ${row.name ?? "the entry"})`;
      suggestions.push({ code: "M4410", message, file, bytes: t.bytes });
    }
  }
  return { diagnostics, suggestions: suggestions.sort((a, b) => b.bytes - a.bytes).slice(0, 10) };
}

async function loadConfig(cwd) {
  const f = join(cwd, "march.config.js");
  return existsSync(f) ? (await import(pathToFileURL(f).href)).default ?? {} : {};
}

/**
 * @param {{ cwd?: string, src?: string, only?: string[], files?: string[], components?: string, tsconfig?: string }} [o]
 */
export async function checkProject(o = {}) {
  const cwd = resolve(o.cwd ?? process.cwd());
  const cfg = await loadConfig(cwd);
  const only = new Set(o.only?.length ? o.only : CATEGORIES.filter((c) => c !== "size" || o.size !== false));
  const ignore = new Set(cfg.check?.ignore ?? []);
  const srcDir = o.src ?? "src";
  const posix = (f) => relative(cwd, f).split(sep).join("/");
  const texts = new Map();
  const read = (f) => { if (!texts.has(f)) texts.set(f, readFileSync(join(cwd, f), "utf8")); return texts.get(f); };
  const want = o.files?.length ? new Set(o.files.map((f) => posix(resolve(cwd, f)))) : null;
  const diagnostics = [];
  let suggestions = [];
  let files = [];

  if (only.has("build") || only.has("types")) {
    const r = await typeDiagnostics({ cwd, srcDir, components: o.components ?? cfg.components ?? "src/components", tsconfig: o.tsconfig ?? "tsconfig.json", types: only.has("types") });
    files = r.files;
    if (only.has("build")) for (const { file, error: e } of r.compile) {
      const code = /^M1\d{3}$/.test(e.code ?? "") && ERRORS[e.code] ? e.code : "M4001";
      diagnostics.push(diagnostic(code, { file, line: e.line ?? 0, column: e.column ?? 0, message: (e.what ?? e.message).replace(/^March compile error in [^:]+(?::\d+:\d+)?: /, "").replace(/ → marchjs\.com\/e\/M\d{4}$/, ""), ...(e.fix ? { fix: e.fix } : {}) }));
    }
    if (only.has("types")) for (const d of r.types) diagnostics.push(typeFinding(d, read));
  }
  const rules = ["lint", "a11y", "csp"].filter((c) => only.has(c));
  if (rules.length) {
    const src = resolve(cwd, srcDir);
    const sources = existsSync(src) ? walk(src).filter((f) => /\.(tsx|jsx|ts|js|mjs|css)$/.test(f) && !/\.d\.ts$|\.test\.|\.gen\./.test(f)) : [];
    if (existsSync(join(cwd, "index.html"))) sources.push(join(cwd, "index.html"));
    if (!files.length) files = sources.map(posix);
    for (const abs of sources) {
      const f = posix(abs), text = read(f);
      const kind = /\.(tsx|jsx)$/.test(f) ? "jsx" : f.endsWith(".css") ? "css" : f.endsWith(".html") ? "html" : "js";
      const at = lineIndex(text);
      for (const x of applyIgnores(text, lintSource(text, kind), at)) {
        if (!rules.includes(categoryOf(x.code))) continue;
        const { line, column } = at(x.offset);
        diagnostics.push(diagnostic(x.code, { file: f, line, column, message: x.message, ...(x.edits ? { edits: x.edits.map((e) => ({ file: f, ...e })) } : {}) }));
      }
    }
  }
  if (only.has("size")) { const s = sizeFindings(cwd, cfg); diagnostics.push(...s.diagnostics); suggestions = s.suggestions; }

  const kept = diagnostics.filter((d) => !ignore.has(d.code) && (!want || !d.file || want.has(d.file)))
    .sort((a, b) => (a.file ?? "").localeCompare(b.file ?? "") || a.line - b.line || a.column - b.column);
  const errors = kept.filter((d) => d.severity === "error").length;
  return { ok: errors === 0, summary: { errors, warnings: kept.length - errors, fixable: kept.filter((d) => d.fixable).length, files: files.length }, diagnostics: kept, suggestions };
}

const C = process.stdout.isTTY && !process.env.NO_COLOR ? { r: "\x1b[31m", y: "\x1b[33m", g: "\x1b[32m", d: "\x1b[90m", b: "\x1b[1m", x: "\x1b[0m" } : { r: "", y: "", g: "", d: "", b: "", x: "" };
/** Human output: one block per diagnostic (file:line:col code message / fix / link), then the summary. */
export function printProject(r, log = console.log) {
  for (const d of r.diagnostics) {
    const where = d.file ? `${d.file}${d.line ? `:${d.line}:${d.column}` : ""}` : "(project)";
    log(`${d.severity === "error" ? `${C.r}✖` : `${C.y}!`}${C.x} ${where} ${C.b}${d.code}${C.x} ${d.message}`);
    log(`  ${C.d}fix:${C.x} ${d.fix}${d.fixable ? ` ${C.g}(march fix)${C.x}` : ""}  ${C.d}${d.docs}${C.x}`);
  }
  for (const s of r.suggestions) log(`${C.d}→${C.x} ${s.message}`);
  const { errors, warnings, fixable, files } = r.summary;
  log(`${errors ? `${C.r}✖` : `${C.g}✔`}${C.x} ${files} file(s): ${errors} error(s), ${warnings} warning(s)${fixable ? `, ${fixable} fixable with march fix` : ""}${r.diagnostics.length ? `  ${C.d}(march why <code> explains one)${C.x}` : ""}`);
}
