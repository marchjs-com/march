// `march convert` (cli/convert/): React, Vue and Svelte components → March. The bar is March's own check: every
// converted fixture passes `march check` (build, types, lint, a11y, CSP) in the project `march create` makes. A small
// React app is compared with its expected conversion; the rules table, the notes and the CLI are checked too.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync, statSync, rmSync } from "node:fs";
import { join, relative } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { convert, convertFiles, detect, RULES, rulesMarkdown } from "../cli/convert/index.js";
import { checkProject } from "../cli/check-project.js";
import { projectFiles } from "../cli/templates.js";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const FIX = join(ROOT, "test", "fixtures", "convert");
const walk = (d) => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : [p]; });

/** Converts a fixture folder into a fresh `march create` project and runs march check there. */
async function convertAndCheck(folder) {
  const dir = mkdtempSync(join(tmpdir(), "march-convert-"));
  try {
    const files = projectFiles("converted", "0.0.0");
    for (const f of ["tsconfig.json", "march.config.js"]) writeFileSync(join(dir, f), files[f]);
    mkdirSync(join(dir, "src"));
    const r = await convertFiles([join(FIX, folder)], { out: join(dir, "src"), cwd: dir, log: () => {} });
    const check = await checkProject({ cwd: dir, size: false });
    const outputs = Object.fromEntries(walk(join(dir, "src")).map((f) => [relative(join(dir, "src"), f).split("\\").join("/"), readFileSync(f, "utf8")]));
    return { report: r.files, check, outputs };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
const errorsOf = (check) => check.diagnostics.filter((d) => d.severity === "error").map((d) => `${d.file}:${d.line} ${d.code} ${d.message}`);

for (const [folder, from, min] of [["react", "react", 5], ["vue", "vue", 6], ["svelte", "svelte", 6]]) {
  test(`convert ${from}: every fixture converts and the result passes march check`, async () => {
    const { report, check, outputs } = await convertAndCheck(folder);
    const converted = report.filter((f) => f.from === from);
    assert.ok(converted.length >= min, `${converted.length} ${from} files converted`);
    assert.deepEqual(errorsOf(check), [], "march check finds no error in the converted files");
    for (const f of converted) {
      const text = outputs[f.output.split("/src/").pop()] ?? Object.entries(outputs).find(([k]) => f.output.endsWith(k))?.[1];
      assert.ok(text, `${f.input}: output written`);
      for (const rule of f.rules) assert.ok(RULES.some((r) => r.id === rule), `${f.input}: ${rule} is in the rules table`);
      if (f.notes.length) assert.match(text, /^\/\/ march convert \(\w+ → March\): \d+ notes? to check/, `${f.input}: the notes are listed at the top`);
      assert.doesNotMatch(text, /from\s+["'](react|vue|svelte)(\/[\w-]+)?["']/, `${f.input}: no import of the old framework is left`);
    }
  });
}

test("convert react: a small app converts exactly to its expected March version", async () => {
  const dir = mkdtempSync(join(tmpdir(), "march-convert-app-"));
  try {
    await convertFiles([join(FIX, "react-app", "src")], { out: join(dir, "src"), cwd: dir, log: () => {} });
    const want = join(FIX, "react-app.march", "src");
    const got = Object.fromEntries(walk(join(dir, "src")).map((f) => [relative(join(dir, "src"), f).split("\\").join("/"), readFileSync(f, "utf8")]));
    const expected = Object.fromEntries(walk(want).map((f) => [relative(want, f).split("\\").join("/"), readFileSync(f, "utf8")]));
    assert.deepEqual(Object.keys(got).sort(), Object.keys(expected).sort());
    for (const k of Object.keys(expected)) assert.equal(got[k], expected[k], k);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("convert: framework detection, one-file conversion, notes for what is unsure", async () => {
  assert.equal(detect(`import { useState } from "react";`, "a.jsx"), "react");
  assert.equal(detect("<template><p/></template>", "a.vue"), "vue");
  assert.equal(detect("<p>{x}</p>", "a.svelte"), "svelte");
  assert.equal(detect("export const x = 1;", "a.js"), null);
  const r = await convert(`import { useState } from "react";\nexport default function C() {\n  const [n, setN] = useState(0);\n  return <button onClick={() => setN(n + 1)}>{n}</button>;\n}\n`, { filename: "C.jsx" });
  assert.equal(r.from, "react");
  assert.match(r.code, /let \$n = 0/);
  assert.match(r.code, /\$n = \$n \+ 1|\$n\.update/);
  assert.ok(r.rules.includes("react/state-useState"));
  const html = await convert(`export default function C({ html }) { return <div dangerouslySetInnerHTML={{ __html: html }} />; }\n`, { filename: "C.jsx" });
  assert.ok(html.notes.some((n) => n.rule === "react/jsx-dangerous-html"), "raw HTML is converted with a note");
  const none = await convert("export const x = 1;\n", { filename: "x.js" });
  assert.equal(none.from, "unknown");
});

test("convert: the mapping table has one section per framework and unique rule ids", () => {
  assert.equal(new Set(RULES.map((r) => r.id)).size, RULES.length);
  const md = rulesMarkdown();
  for (const h of ["## React → March", "## Vue → March", "## Svelte → March"]) assert.ok(md.includes(h), h);
});

test("march convert: a CLI command next to the others (usage exit 2, --json, --table)", () => {
  const cli = (...a) => spawnSync(process.execPath, [join(ROOT, "cli", "march.js"), ...a], { encoding: "utf8", cwd: ROOT });
  assert.equal(cli("convert").status, 2);
  const table = cli("convert", "--table", "vue", "--json");
  assert.equal(table.status, 0);
  assert.ok(JSON.parse(table.stdout).every((r) => r.framework === "vue"));
  const out = mkdtempSync(join(tmpdir(), "march-convert-cli-"));
  try {
    const r = cli("convert", join(FIX, "svelte"), "--out", out, "--json");
    assert.equal(r.status, 0, r.stderr);
    const files = JSON.parse(r.stdout).files;
    assert.ok(files.some((f) => f.from === "svelte" && f.output));
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
  const help = cli("nope");
  for (const c of ["march create", "march init-ai", "march why", "march check", "march fix", "march session", "march mcp", "march convert"]) assert.ok(help.stdout.includes(c), c);
});
