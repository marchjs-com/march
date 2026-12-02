// The code editor engine vendored for SourceEditor (src/vendor/code-engine, tools/code-engine/sync.mjs).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const VENDOR = join(ROOT, "src", "vendor", "code-engine");
const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });

test("the vendored engine is exactly what the last sync wrote (never edited by hand)", async () => {
  const { digest } = await import("../tools/code-engine/sync.mjs");
  const m = JSON.parse(readFileSync(join(VENDOR, "manifest.json"), "utf8"));
  assert.equal(digest(join(VENDOR, "src")), m.vendored, "change the upstream or a patch in tools/code-engine/sync.mjs, then sync");
});

test("the vendored engine keeps March's CSP and Trusted Types rules (no <style>, no style attribute, no innerHTML)", () => {
  const bad = [];
  for (const f of walk(join(VENDOR, "src"))) {
    if (f.endsWith("march-csp.ts")) continue;
    readFileSync(f, "latin1").split("\n").forEach((line, i) => {
      if (/\.innerHTML\s*=|\.outerHTML\s*=|insertAdjacentHTML|createElement\('style'\)|setAttribute\('style'|\beval\(|new Function\(/.test(line)) bad.push(`${f.slice(VENDOR.length)}:${i + 1}: ${line.trim().slice(0, 120)}`);
    });
  }
  assert.deepEqual(bad, []);
});

test("the vendored engine type-checks with its own tsconfig", () => {
  const tsc = join(ROOT, "node_modules", "typescript", "bin", "tsc");
  execFileSync(process.execPath, [tsc, "-p", "tsconfig.json", "--noEmit", "--declaration", "false", "--emitDeclarationOnly", "false"], { cwd: VENDOR, stdio: "pipe" });
});
