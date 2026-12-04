// `march convert`: React, Vue and Svelte components → March components, by rule (rules.js). Each converted file gets
// a header listing the notes (what was converted with doubt, or not at all, with the original line and the rule id);
// `--json` prints them as a report. The parsers are loaded only for the kinds of files being converted (parsers.js).
//
//   march convert src/components [--out march-src] [--from react|vue|svelte] [--dry-run] [--json] [--force]
//   march convert --table [react|vue|svelte] [--json]      the mapping table (Markdown or JSON)
import { readFileSync, writeFileSync, mkdirSync, existsSync, statSync, readdirSync } from "node:fs";
import { join, relative, resolve, dirname, extname, basename, sep } from "node:path";
import { notesHeader } from "./shared.js";
import { RULES, rulesMarkdown } from "./rules.js";

export { RULES, rulesMarkdown };

/** @typedef {import("./shared.js").Note} Note */
/** @typedef {{ code: string, notes: Note[], rules: string[], from: string, files?: Record<string, string> }} Converted */

const EXT = /\.(jsx|tsx|js|ts|vue|svelte)$/;

/** Which framework a file is written for. */
export function detect(code, filename = "") {
  if (filename.endsWith(".vue")) return "vue";
  if (filename.endsWith(".svelte")) return "svelte";
  if (/from\s+["'](react|react-dom|preact)(\/[\w-]+)?["']|<\w[^>]*className=|\buse(State|Effect|Memo|Ref)\(/.test(code)) return "react";
  if (/from\s+["']vue["']/.test(code)) return "vue";
  if (/from\s+["']svelte(\/\w+)?["']/.test(code)) return "svelte";
  return /\.(jsx|tsx)$/.test(filename) ? "react" : null;
}

/**
 * Convert one component file.
 * @param {string} code
 * @param {{ filename?: string, from?: "react" | "vue" | "svelte", cwd?: string, header?: boolean }} [opts]
 * @returns {Promise<Converted>}
 */
export async function convert(code, { filename = "Component.jsx", from, cwd = process.cwd(), header = true } = {}) {
  const fw = from ?? detect(code, filename);
  if (!fw) return { code, notes: [{ line: null, rule: "all/not-a-component", message: "not a React, Vue or Svelte file: left as is" }], rules: [], from: "unknown" };
  let r;
  if (fw === "react") r = await (await import("./react.js")).convertReact(code, { filename, cwd });
  else if (fw === "vue") r = await (await import("./vue.js")).convertVue(code, { filename, cwd });
  else if (fw === "svelte") r = await (await import("./svelte.js")).convertSvelte(code, { filename, cwd });
  else throw new Error(`march convert: unknown framework "${fw}" (react, vue or svelte)`);
  const out = header ? `${notesHeader(r.notes, fw)}${r.code}` : r.code;
  return { ...r, code: out, from: fw };
}

/** The output file name of a converted file: .vue/.svelte become .tsx (TypeScript script) or .jsx. */
export function outName(file, code) {
  const ext = extname(file);
  if (ext === ".vue") return file.slice(0, -4) + (/<script[^>]*\blang=["']ts["']/.test(code) ? ".tsx" : ".jsx");
  if (ext === ".svelte") return file.slice(0, -7) + (/<script[^>]*\blang=["']ts["']/.test(code) ? ".tsx" : ".jsx");
  return file;
}

const walk = (d) => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? (n === "node_modules" || n.startsWith(".") ? [] : walk(p)) : [p]; });

/**
 * Convert files or folders into an output folder (same layout).
 * @param {string[]} inputs
 * @param {{ out?: string, from?: "react" | "vue" | "svelte", cwd?: string, dryRun?: boolean, force?: boolean, log?: (s: string) => void }} [opts]
 * @returns {Promise<{ files: { input: string, output: string, from: string, notes: Note[], rules: string[] }[] }>}
 */
export async function convertFiles(inputs, { out = "march-src", from, cwd = process.cwd(), dryRun = false, force = false, log = console.log } = {}) {
  const files = [];
  for (const i of inputs) {
    const p = resolve(cwd, i);
    if (!existsSync(p)) throw new Error(`march convert: ${i} does not exist`);
    const base = statSync(p).isDirectory() ? p : dirname(p);
    // a folder: its components are converted, its other files (stylesheets, images, .d.ts) copied; tests and stories of
    // the old framework are left out (listed in the report)
    for (const f of statSync(p).isDirectory() ? walk(p) : [p]) files.push({ f, base, kind: /\.(test|spec)\.[jt]sx?$|\.stories\.[jt]sx?$/.test(f) ? "skip" : EXT.test(f) && !/\.d\.[cm]?ts$/.test(f) ? "convert" : "copy" });
  }
  const outDir = resolve(cwd, out);
  const report = [];
  for (const { f, base, kind } of files) {
    if (kind !== "convert") {
      const target = join(outDir, relative(base, f));
      if (kind === "copy" && !dryRun && resolve(target) !== resolve(f)) { mkdirSync(dirname(target), { recursive: true }); writeFileSync(target, readFileSync(f)); }
      report.push({ input: posix(relative(cwd, f)), output: kind === "copy" ? posix(relative(cwd, target)) : null, from: kind, notes: kind === "skip" ? [{ line: null, rule: "all/test-files", message: "a test or story of the old framework: not converted (write a March test with march/testing)" }] : [], rules: [] });
      continue;
    }
    const code = readFileSync(f, "utf8");
    const fw = from ?? detect(code, f);
    const rel = relative(base, f);
    if (!fw) { report.push({ input: posix(relative(cwd, f)), output: null, from: "none", notes: [], rules: [] }); if (!dryRun) write(join(outDir, rel), code); continue; }
    const r = await convert(code, { filename: f, from: fw, cwd });
    const target = join(outDir, outName(rel, code));
    if (!dryRun) {
      if (existsSync(target) && !force && resolve(target) !== resolve(f)) throw new Error(`march convert: ${posix(relative(cwd, target))} exists (--force overwrites)`);
      write(target, r.code);
      for (const [name, text] of Object.entries(r.files ?? {})) write(join(dirname(target), name), text);
    }
    report.push({ input: posix(relative(cwd, f)), output: posix(relative(cwd, target)), from: fw, notes: r.notes, rules: r.rules });
    log(`${r.notes.length ? "\x1b[33m!\x1b[0m" : "\x1b[32m✔\x1b[0m"} ${posix(relative(cwd, f))} → ${posix(relative(cwd, target))}${r.notes.length ? ` (${r.notes.length} note${r.notes.length === 1 ? "" : "s"})` : ""}`);
  }
  return { files: report };
}
const posix = (p) => p.split(sep).join("/");
function write(file, text) { mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, text); }

/** The CLI: `march convert …` (argv after "convert"). */
export async function main(argv, { cwd = process.cwd(), log = console.log } = {}) {
  const flag = (k) => { const i = argv.indexOf(k); return i >= 0 ? (argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[i + 1] : true) : undefined; };
  if (argv.includes("--table")) {
    const fw = typeof flag("--table") === "string" ? flag("--table") : undefined;
    log(argv.includes("--json") ? JSON.stringify(RULES.filter((r) => !fw || r.framework === fw), null, 2) : rulesMarkdown(fw));
    return 0;
  }
  const inputs = argv.filter((a, i) => !a.startsWith("--") && !(i > 0 && ["--out", "--from"].includes(argv[i - 1])));
  if (!inputs.length) { log("usage: march convert <file|folder…> [--out march-src] [--from react|vue|svelte] [--dry-run] [--json] [--force]\n       march convert --table [react|vue|svelte] [--json]"); return 2; }
  const json = argv.includes("--json");
  const r = await convertFiles(inputs, { out: typeof flag("--out") === "string" ? flag("--out") : "march-src", from: flag("--from"), cwd, dryRun: argv.includes("--dry-run"), force: argv.includes("--force"), log: json ? () => {} : log });
  const notes = r.files.reduce((n, f) => n + f.notes.length, 0);
  if (json) log(JSON.stringify(r, null, 2));
  else log(`\n${r.files.length} file(s) converted, ${notes} note(s). Next: read the notes at the top of each file, then march check.`);
  return 0;
}
