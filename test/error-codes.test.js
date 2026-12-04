// Every error March throws carries a stable code from errors/catalog.js, and every catalog entry is complete.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { ERRORS, explain, codesIn, AREAS } from "../errors/catalog.js";

const ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));
const walk = (d) => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : [p]; });
const source = (dir, ext) => walk(join(ROOT, dir)).filter((f) => ext.test(f) && !/\.test\.|\.gen\.|[\\/]testing[\\/]dom\.ts$/.test(f));
const rel = (f) => relative(ROOT, f).split("\\").join("/");

test("catalog: every entry is complete, in its range, and explainable", () => {
  for (const [code, e] of Object.entries(ERRORS)) {
    assert.match(code, /^M[1-6]\d{3}$/, code);
    for (const k of ["title", "what", "why", "fix", "since"]) assert.ok(typeof e[k] === "string" && e[k].trim().length > 2, `${code}: ${k}`);
    assert.ok(e.severity === "error" || e.severity === "warning", `${code}: severity`);
    assert.ok(!/\.$/.test(e.title), `${code}: a title has no full stop`);
    assert.equal(explain(code).area, AREAS[code[1]]);
    assert.equal(explain(code.slice(1)).code, code, "march why 2003 = M2003");
  }
  assert.deepEqual(codesIn("March M2003: x → marchjs.com/e/M2003; M9999"), "M2003" in ERRORS ? ["M2003"] : []);
});

test("source: every code used is in the catalog", () => {
  const files = [...source("src", /\.tsx?$/), ...source("compiler", /\.js$/), ...source("cli", /\.js$/)];
  const missing = [];
  for (const f of files) for (const m of readFileSync(f, "utf8").matchAll(/["'`](M[1-6]\d{3})["'`]/g)) if (!(m[1] in ERRORS)) missing.push(`${rel(f)}: ${m[1]}`);
  assert.deepEqual(missing, []);
});

test("source: no developer error or dev warning without a code", () => {
  const bad = [];
  for (const f of source("src", /\.tsx?$/)) {
    const text = readFileSync(f, "utf8");
    // a message for the developer starts with the library's name: "March: …", "march/db: …", "march-app-ui: …"
    for (const m of text.matchAll(/new (?:Type|Range)?Error\(\s*[`"'](?:March|march)\b[^`"']{0,30}?[:(]/g)) bad.push(`${rel(f)}: ${m[0]}`);
    for (const m of text.matchAll(/DEV\.warn\((?!mwarn\()[^)]{0,40}/g)) bad.push(`${rel(f)}: ${m[0]}`);
    for (const m of text.matchAll(/console\.(?:warn|error)\(\s*[`"'](?:March|march)\b[^`"']{0,30}/g)) bad.push(`${rel(f)}: ${m[0]}`);
  }
  assert.deepEqual(bad, []);
});

test("compiler: every syntax error has a code", () => {
  const bad = [];
  for (const f of source("compiler", /\.js$/)) {
    const text = readFileSync(f, "utf8");
    for (const m of text.matchAll(/\b(?:fail|syntax)\(([^;]*)/g)) {
      // fail() with no arguments is pack-chunks' own "give up" helper, not a syntax error
      if (/^\s*src, i, msg|^\s*src, i, code|^\)/.test(m[1]) || /function (?:fail|syntax)/.test(text.slice(m.index - 16, m.index + 8))) continue;
      if (!/^[^,]+,[^,]+,\s*"M1\d{3}"/.test(m[1])) bad.push(`${rel(f)}: ${m[0].slice(0, 90)}`);
    }
  }
  assert.deepEqual(bad, []);
});
