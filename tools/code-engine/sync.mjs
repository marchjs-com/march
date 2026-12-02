#!/usr/bin/env node
// Brings the code editor engine (the upstream "march-editor" project) into March as TypeScript sources.
//
//   node tools/code-engine/sync.mjs [path-to-upstream]      (default: $MARCH_EDITOR or D:/march-editor)
//   node tools/code-engine/sync.mjs --check                 (verifies the vendored copy, changes nothing)
//
// What it does, in order:
//   1. copies <upstream>/src/** to src/vendor/code-engine/src/ (the old copy is removed first; nothing else is kept)
//      and the upstream tsconfig.json to src/vendor/code-engine/tsconfig.json (its own, stricter-in-other-ways rules);
//   2. applies March's patches (PATCHES below + march-csp.ts): only what March's Content Security Policy and Trusted
//      Types need. Every patch must match exactly as often as it says, or the sync stops: when the upstream changes a
//      patched line, the patch is updated (or dropped, once the upstream has the same fix) instead of silently missing;
//   3. type-checks the engine with its own tsconfig and writes its declarations to src/vendor/code-engine/types/
//      (March's tsconfig excludes src/vendor: the wrapper sees the engine only through these, via "#code-engine");
//   4. writes src/vendor/code-engine/manifest.json: the upstream path, the time, a digest of the upstream sources and
//      a digest of the vendored copy. test/code-engine.test.js checks that the copy still has that digest, so the
//      vendored files are never edited by hand: change the upstream (or a patch here) and sync again.
import { readFileSync, writeFileSync, readdirSync, statSync, mkdirSync, rmSync, copyFileSync, existsSync } from "node:fs";
import { join, relative, dirname, posix } from "node:path";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const HERE = fileURLToPath(new URL(".", import.meta.url));
export const VENDOR = join(ROOT, "src", "vendor", "code-engine");
const SRC = join(VENDOR, "src");

const walk = (dir) => readdirSync(dir).flatMap((f) => { const p = join(dir, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const rel = (base, p) => relative(base, p).replace(/\\/g, "/");
const norm = (s) => s.replace(/\r\n/g, "\n");

/** Digest of a source tree: every file's path and text (line endings normalised), in path order. */
export function digest(dir) {
  const h = createHash("sha256");
  for (const p of walk(dir).map((p) => rel(dir, p)).sort()) { h.update(p + "\0"); h.update(norm(readFileSync(join(dir, p), "utf8")) + "\0"); }
  return h.digest("hex");
}

// ---- patches -------------------------------------------------------------------------------------------------------
// Each: file (under src/), find (string or RegExp), replace, count (how many matches are expected; default 1).
// `imports` lists the helpers of march-csp.ts the file needs afterwards.
const PATCHES = [
  // <style> elements → adopted stylesheets (CSP style-src without 'unsafe-inline')
  { file: "view/styles.ts", why: "engine stylesheet",
    find: "  const s = document.createElement('style');\n  s.dataset.ce = '';\n  s.textContent = ",
    replace: "  liveSheet(", imports: ["liveSheet"] },
  { file: "view/styles.ts", why: "engine stylesheet (end)",
    find: " + CPREV_CSS + BLOCKS_CSS;\n  document.head.prepend(s);", replace: " + CPREV_CSS + BLOCKS_CSS);" },
  { file: "features/complete/controller.ts", why: "completion stylesheet",
    find: "const st = document.createElement('style'); st.textContent = COMPLETE_CSS; document.head.append(st);",
    replace: "liveSheet(COMPLETE_CSS);", imports: ["liveSheet"] },
  { file: "diff/diff-view.ts", why: "diff stylesheet",
    find: "      const st = document.createElement('style');\n      st.textContent = DIFF_CSS;\n      document.head.append(st);",
    replace: "      liveSheet(DIFF_CSS);", imports: ["liveSheet"] },
  { file: "lsp/client.ts", why: "language server stylesheet",
    find: "      const s = document.createElement('style');\n      s.textContent = MARKDOWN_CSS + LSP_CSS;\n      document.head.append(s);",
    replace: "      liveSheet(MARKDOWN_CSS + LSP_CSS);", imports: ["liveSheet"] },
  { file: "features/values/controller.ts", why: "value editor stylesheet",
    find: "      const s = document.createElement('style');\n      s.textContent = POPUP_CSS + PICKER_CSS + COLORPICKER_CSS + MORE_CSS;\n      document.head.append(s);",
    replace: "      liveSheet(POPUP_CSS + PICKER_CSS + COLORPICKER_CSS + MORE_CSS);", imports: ["liveSheet"] },
  { file: "features/plugins.ts", why: "a plugin's own CSS",
    find: "      const st = document.createElement('style');\n      st.textContent = p.css;\n      ed.host.append(st);",
    replace: "      const st = liveSheet(p.css);", imports: ["liveSheet"] },
  { file: "features/remote.ts", why: "remote cursor colours (type)", find: "  style: HTMLStyleElement;", replace: "  style: LiveSheet;", imports: ["liveSheet", "type LiveSheet"] },
  { file: "features/remote.ts", why: "remote cursor colours",
    find: "    this.style = document.createElement('style');\n    ed.host.append(this.style);", replace: "    this.style = liveSheet();" },
  // style attribute → CSSOM
  { file: "features/values/types-extra.ts", why: "style attribute", find: "c.setAttribute('style', 'cursor:grab');", replace: "(c as SVGElement).style.cursor = 'grab';" },
  // innerHTML (Trusted Types): clearing → replaceChildren(); markup → setHtml() (DOM calls only)
  { file: "*", why: "clearing with innerHTML", find: /(\b[\w.]+)\.innerHTML = '';/g, replace: "$1.replaceChildren();", count: -1 },
  { file: "*", why: "markup through innerHTML", find: /(\b[\w.]+)\.innerHTML = ([^;]+);/g, replace: "setHtml($1, $2);", count: -1, imports: ["setHtml"] },
];

function applyPatches() {
  const files = walk(SRC).filter((p) => p.endsWith(".ts"));
  const report = [];
  for (const patch of PATCHES) {
    const targets = patch.file === "*" ? files : [join(SRC, patch.file)];
    let total = 0;
    for (const f of targets) {
      if (!existsSync(f)) throw new Error(`patch "${patch.why}": ${patch.file} is missing upstream`);
      const before = norm(readFileSync(f, "utf8"));
      let n = 0;
      const after = typeof patch.find === "string"
        ? before.split(patch.find).join(patch.replace)
        : before.replace(patch.find, (...a) => { n++; return patch.replace.replace(/\$(\d)/g, (_, i) => a[+i]); });
      if (typeof patch.find === "string") n = before.split(patch.find).length - 1;
      if (!n) continue;
      total += n;
      let text = after;
      for (const name of patch.imports ?? []) text = addImport(text, f, name);
      writeFileSync(f, text);
    }
    const want = patch.count ?? 1;
    if (want >= 0 && total !== want) throw new Error(`patch "${patch.why}" (${patch.file}): expected ${want} match(es), found ${total}. Update tools/code-engine/sync.mjs.`);
    report.push(`${patch.why}: ${total}`);
  }
  return report;
}

function addImport(text, file, name) {
  const spec = posix.normalize(rel(dirname(file), join(SRC, "march-csp.ts")));
  const from = spec.startsWith(".") ? spec : "./" + spec;
  const bare = name.replace(/^type /, "");
  const line = new RegExp(`^import \\{([^}]*)\\} from '${from.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")}';$`, "m");
  const m = line.exec(text);
  if (m) {
    const names = m[1].split(",").map((s) => s.trim()).filter(Boolean);
    if (names.some((n) => n.replace(/^type /, "") === bare)) return text;
    return text.replace(line, `import { ${[...names, name].join(", ")} } from '${from}';`);
  }
  // after the last top-level import (or at the top)
  const imports = [...text.matchAll(/^import [^;]*;$/gm)];
  const at = imports.length ? imports[imports.length - 1].index + imports[imports.length - 1][0].length : 0;
  const stmt = `import { ${name} } from '${from}';`;
  return at ? text.slice(0, at) + "\n" + stmt + text.slice(at) : stmt + "\n" + text;
}

function tsc(args) {
  const bin = join(ROOT, "node_modules", "typescript", "bin", "tsc");
  execFileSync(process.execPath, [bin, ...args], { cwd: VENDOR, stdio: "inherit" });
}

// ---- main ----------------------------------------------------------------------------------------------------------
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const check = process.argv.includes("--check");
  const manifestPath = join(VENDOR, "manifest.json");
  if (check) {
    const m = JSON.parse(readFileSync(manifestPath, "utf8"));
    const now = digest(SRC);
    if (now !== m.vendored) { console.error(`✖ src/vendor/code-engine/src differs from its sync (${now.slice(0, 12)} ≠ ${m.vendored.slice(0, 12)}): edit the upstream or a patch, then sync`); process.exit(1); }
    console.log(`✓ code engine: vendored copy matches its sync of ${m.synced}`);
    process.exit(0);
  }
  const upstream = process.argv.slice(2).find((a) => !a.startsWith("--")) ?? process.env.MARCH_EDITOR ?? "D:/march-editor";
  if (!existsSync(join(upstream, "src", "index.ts"))) { console.error(`✖ no engine at ${upstream} (src/index.ts)`); process.exit(1); }
  rmSync(SRC, { recursive: true, force: true });
  rmSync(join(VENDOR, "types"), { recursive: true, force: true });
  for (const p of walk(join(upstream, "src"))) {
    const out = join(SRC, rel(join(upstream, "src"), p));
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, norm(readFileSync(p, "utf8")));
  }
  const upstreamDigest = digest(SRC);
  copyFileSync(join(HERE, "march-csp.ts"), join(SRC, "march-csp.ts"));
  const tsconfig = JSON.parse(readFileSync(join(upstream, "tsconfig.json"), "utf8"));
  tsconfig.compilerOptions = { ...tsconfig.compilerOptions, noEmit: false, declaration: true, emitDeclarationOnly: true, outDir: "types", rootDir: "src" };
  writeFileSync(join(VENDOR, "tsconfig.json"), `${JSON.stringify(tsconfig, null, 2)}\n`);
  const report = applyPatches();
  tsc(["-p", "tsconfig.json"]);
  for (const f of walk(join(VENDOR, "types"))) writeFileSync(f, norm(readFileSync(f, "utf8")));
  const manifest = { upstream: "march-editor (standalone engine; not a git repository)", path: upstream.replace(/\\/g, "/"), synced: new Date().toISOString(), upstreamDigest, vendored: digest(SRC), patches: report };
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`✓ code engine synced from ${upstream}: ${walk(SRC).length} files\n  ${report.join("\n  ")}`);
}
