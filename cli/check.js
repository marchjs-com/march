// `march check` types: type-check a March app, including the syntax TypeScript cannot parse (pipes, event modifiers,
// shorthand attributes). Every .tsx is compiled in "typecheck" mode (component props stay plain values so they are
// checked against the component's parameter type; bind: becomes value + setter) into .march/check/, .ts files are
// copied, and tsc runs there. Line numbers are preserved by the compiler, so errors point at the original source.
// The whole `march check` (build, types, lint, a11y, CSP, size; JSON output) is cli/check-project.js.
import { readdirSync, statSync, readFileSync, writeFileSync, mkdirSync, rmSync, existsSync } from "node:fs";
import { join, relative, resolve, dirname, sep } from "node:path";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { compile } from "../compiler/index.js";
import { loadAutoImports, MARCH_ROOT } from "../compiler/autoimports.js";

export const walk = (d) => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? (n === "node_modules" || n.startsWith(".") ? [] : walk(p)) : [p]; });

export async function loadTs(cwd) {
  for (const base of [join(cwd, "package.json"), join(MARCH_ROOT, "package.json")]) {
    try { const req = createRequire(base); return await import(pathToFileURL(req.resolve("typescript")).href).then((m) => m.default ?? m); } catch { /* next */ }
  }
  throw new Error("typescript is required for march check: npm i -D typescript");
}

/**
 * Compile errors and type errors of an app's sources, as data.
 * @returns {Promise<{ files: string[], compile: { file: string, error: Error & { code?: string, fix?: string, line?: number, column?: number } }[],
 *   types: { file: string | null, line: number, column: number, message: string, tsCode: number }[] }>}  file: relative, "/" separators
 */
export async function typeDiagnostics({ cwd = process.cwd(), srcDir = "src", components = "src/components", tsconfig = "tsconfig.json", types = true } = {}) {
  const src = resolve(cwd, srcDir), out = resolve(cwd, ".march", "check");
  const posix = (f) => relative(cwd, f).split(sep).join("/");
  const result = { files: [], compile: [], types: [] };
  if (!existsSync(src)) return result;
  rmSync(out, { recursive: true, force: true });
  const auto = await loadAutoImports({ components: resolve(cwd, components) });
  const all = walk(src);
  const files = all.filter((f) => /\.(tsx|ts)$/.test(f) && !f.endsWith(".d.ts"));
  result.files = files.map(posix);
  // the app's own declarations, and what March's build gives every app: a stylesheet import (`import "./card.css"`)
  const decls = [join(out, "march-env.d.ts")];
  mkdirSync(out, { recursive: true });
  writeFileSync(decls[0], `declare module "*.css";\n`);
  for (const f of all.filter((x) => x.endsWith(".d.ts"))) { const t = join(out, relative(src, f)); mkdirSync(dirname(t), { recursive: true }); writeFileSync(t, readFileSync(f)); decls.push(t); }
  const map = new Map();
  for (const f of files) {
    const target = join(out, relative(src, f));
    mkdirSync(dirname(target), { recursive: true });
    const text = readFileSync(f, "utf8");
    if (f.endsWith(".tsx")) {
      try { writeFileSync(target, compile(text, { filename: f, autoImports: auto, typecheck: true }).code); }
      catch (e) { result.compile.push({ file: posix(f), error: e }); continue; }
    } else writeFileSync(target, text);
    map.set(resolve(target), f);
  }
  if (!types) return result;
  const ts = await loadTs(cwd);
  const base = existsSync(resolve(cwd, tsconfig)) ? ts.readConfigFile(resolve(cwd, tsconfig), ts.sys.readFile).config ?? {} : {};
  const options = ts.convertCompilerOptionsFromJson({ ...(base.compilerOptions ?? {}), noEmit: true, jsx: "preserve", allowJs: true, rootDir: undefined }, cwd).options;
  options.paths = { "march": [join(MARCH_ROOT, "src", "index.js")], "march/*": [join(MARCH_ROOT, "src", "*")] };
  const program = ts.createProgram([...map.keys(), ...decls], options);
  for (const d of ts.getPreEmitDiagnostics(program)) {
    if (d.file && !map.has(resolve(d.file.fileName))) continue;
    const message = ts.flattenDiagnosticMessageText(d.messageText, "\n");
    if (!d.file) { result.types.push({ file: null, line: 0, column: 0, message, tsCode: d.code }); continue; }
    const { line, character } = d.file.getLineAndCharacterOfPosition(d.start ?? 0);
    result.types.push({ file: posix(map.get(resolve(d.file.fileName))), line: line + 1, column: character + 1, message, tsCode: d.code });
  }
  return result;
}

/** @returns {Promise<number>} number of errors */
export async function check({ cwd = process.cwd(), srcDir = "src", components = "src/components", tsconfig = "tsconfig.json", log = console.log } = {}) {
  const r = await typeDiagnostics({ cwd, srcDir, components, tsconfig });
  if (r.compile.length) { const { file, error } = r.compile[0]; log(`${file}: ${error.message}`); return 1; }
  for (const d of r.types) log(d.file ? `${d.file}:${d.line}:${d.column} - ${d.message}` : `error: ${d.message}`);
  log(r.types.length ? `\n${r.types.length} type error(s)` : `✔ ${r.files.length} files type-checked`);
  return r.types.length;
}
