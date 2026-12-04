// march check (source rules, JSON shape), march fix, march why, march session — on small throwaway projects.
// The type-check and size parts run TypeScript and a release build: they are in test/check.test.js (release-only).
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, existsSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { execFileSync, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { checkProject } from "../cli/check-project.js";
import { fix } from "../cli/fix.js";
import { lintSource, scanTags, styleObject, maskComments } from "../cli/lint.js";
import { unifiedDiff, applyEdits } from "../cli/diff.js";
import * as session from "../cli/session.js";
import { ERRORS } from "../errors/catalog.js";

const CLI = fileURLToPath(new URL("../cli/march.js", import.meta.url));
const RULES = ["lint", "a11y", "csp"];
function project(files) {
  const dir = mkdtempSync(join(tmpdir(), "march-checkp-"));
  for (const [f, text] of Object.entries(files)) { mkdirSync(join(dir, f, ".."), { recursive: true }); writeFileSync(join(dir, f), text); }
  return dir;
}
const codes = (r) => r.diagnostics.map((d) => d.code).sort();

test("lint: the tag scanner reads attributes, braces, spreads and self-closing tags", () => {
  const [t] = scanTags(maskComments('const x = <a href="/x" on:click={() => go({ a: { b: 1 } })} {...rest} disabled />'));
  assert.equal(t.name, "a");
  assert.equal(t.selfClosing, true);
  assert.deepEqual(t.attrs.map((a) => [a.name, a.kind]), [["href", "string"], ["on:click", "expr"], ["...", "spread"], ["disabled", "bool"]]);
  assert.equal(t.attrs[1].value, "() => go({ a: { b: 1 } })");
  assert.equal(scanTags("if (a < b && c > d) x()").length, 0, "a comparison is not a tag");
  assert.equal(scanTags("const y: Array<string> = []; if (i < n) f(x > 1);").length, 0, "a generic is not a tag");
  assert.deepEqual(scanTags('<legend>Rating <img src="/stars.png" /></legend>').map((x) => x.name), ["legend", "img"], "a tag after text on the same line");
  assert.equal(styleObject("color: red; font-size: 12px; --gap: 4px"), '{ color: "red", fontSize: "12px", "--gap": "4px" }');
  assert.equal(styleObject("nonsense"), null);
});

test("lint: each rule fires on its bad code and not on the good one", () => {
  const jsx = (s) => lintSource(`export const A = () => ${s}`, "jsx").map((f) => f.code);
  assert.deepEqual(jsx('<p style="color: red">x</p>'), ["M4301"]);
  assert.deepEqual(jsx('<p style={{ color: "red" }}>x</p>'), []);
  assert.deepEqual(jsx("<img src={a} />"), ["M4201"]);
  assert.deepEqual(jsx('<img src={a} alt="" />'), []);
  assert.deepEqual(jsx("<div on:click={go}>Open</div>"), ["M4203"]);
  assert.deepEqual(jsx('<div role="button" tabindex="0" on:click={go}>Open</div>'), []);
  assert.deepEqual(jsx('<button on:click={go}><Icon name="x" /></button>').sort(), ["M4101", "M4202"]);
  assert.deepEqual(jsx("<IconButton icon={x} />"), ["M4207"]);
  assert.deepEqual(jsx('<IconButton icon={x} label="Close" />'), []);
  assert.deepEqual(jsx('<a href="javascript:void(0)">x</a>'), ["M4306"]);
  assert.deepEqual(jsx('<button onclick="save()">Save</button>').sort(), ["M4101", "M4304"]);
  assert.deepEqual(jsx('<input placeholder="Email" />'), ["M4205"]);
  assert.deepEqual(jsx('<label>Email <input /></label>'), []);
  assert.deepEqual(jsx('<div tabindex="2">x</div>'), ["M4204"]);
  assert.deepEqual(lintSource("el.innerHTML = s; eval(x); setTimeout(\"f()\", 1); requestAnimationFrame(t)", "js").map((f) => f.code), ["M4302", "M4303", "M4303", "M4102"]);
  assert.deepEqual(lintSource("// el.innerHTML = s\n/* eval(x) */ const s = \"x\"", "js"), [], "comments are not code");
  assert.deepEqual(lintSource("@keyframes spin { to { opacity: 0 } }", "css").map((f) => f.code), ["M4103"]);
  assert.deepEqual(lintSource('<script>a()</script><script type="module" src="/m.js"></script><div onclick="x()"></div>', "html").map((f) => f.code).sort(), ["M4304", "M4305"]);
  assert.deepEqual(jsx("<p>Don't <b>stop</b></p>"), [], "an apostrophe in JSX text is not a string");
});

test("march check --only lint,a11y,csp: JSON shape, catalog fields, march-ignore and config ignore", async () => {
  const dir = project({
    "src/App.tsx": [
      'export const A = () => <div on:click={go} style="color: red">x</div>',
      "// march-ignore M4201",
      "export const B = () => <img src={a} />",
      "export const C = () => <button>Go</button>",
    ].join("\n"),
    "src/x.css": ".a { color: red }",
    "march.config.js": 'export default { check: { ignore: ["M4101"] } };',
  });
  try {
    const r = await checkProject({ cwd: dir, only: RULES });
    assert.deepEqual(codes(r), ["M4203", "M4301"]);
    assert.equal(r.ok, false);
    assert.deepEqual(r.summary, { errors: 2, warnings: 0, fixable: 1, files: 2 });
    const d = r.diagnostics.find((x) => x.code === "M4301");
    assert.equal(d.file, "src/App.tsx");
    assert.equal(d.line, 1);
    assert.equal(d.category, "csp");
    assert.equal(d.fix, ERRORS.M4301.fix);
    assert.equal(d.docs, "https://marchjs.com/e/M4301");
    assert.equal(d.fixable, true);
    const cli = spawnSync(process.execPath, [CLI, "check", "--only", "lint,a11y,csp", "--json"], { cwd: dir, encoding: "utf8" });
    assert.equal(cli.status, 1);
    assert.deepEqual(codes(JSON.parse(cli.stdout)), ["M4203", "M4301"], "stdout is exactly one JSON object");
    const bad = spawnSync(process.execPath, [CLI, "check", "--only", "typos", "--json"], { cwd: dir, encoding: "utf8" });
    assert.equal(bad.status, 2);
    assert.equal(JSON.parse(bad.stdout).code, "M6001");
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("march fix: string style → object (dry run first), then nothing left to fix", async () => {
  const src = 'export const A = () => <p style="color: red; font-size: 12px">x</p>\n';
  const dir = project({ "src/App.tsx": src });
  try {
    const dry = await fix({ cwd: dir, dryRun: true });
    assert.equal(readFileSync(join(dir, "src/App.tsx"), "utf8"), src, "dry run writes nothing");
    assert.match(dry.diff, /^-export const A = \(\) => <p style="color: red; font-size: 12px">x<\/p>$/m);
    assert.match(dry.diff, /^\+export const A = \(\) => <p style=\{\{ color: "red", fontSize: "12px" \}\}>x<\/p>$/m);
    const r = await fix({ cwd: dir });
    assert.deepEqual(r.applied.map((a) => a.code), ["M4301"]);
    assert.equal(readFileSync(join(dir, "src/App.tsx"), "utf8"), 'export const A = () => <p style={{ color: "red", fontSize: "12px" }}>x</p>\n');
    assert.equal((await checkProject({ cwd: dir, only: RULES })).summary.fixable, 0);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("diff and edits", () => {
  assert.equal(unifiedDiff("a.txt", "x\ny\n", "x\ny\n"), "");
  assert.equal(unifiedDiff("a.txt", "1\n2\n3\n", "1\nTWO\n3\n"), "--- a/a.txt\n+++ b/a.txt\n@@ -1,4 +1,4 @@\n 1\n-2\n+TWO\n 3\n \n");
  assert.deepEqual(applyEdits("abcdef", [{ start: 4, end: 5, text: "E" }, { start: 0, end: 1, text: "A" }, { start: 0, end: 2, text: "zz" }]), { text: "AbcdEf", applied: 2, dropped: 1 });
});

test("march why: a code, a number, a pasted message, --json, an unknown code", () => {
  const out = execFileSync(process.execPath, [CLI, "why", "M4301"], { encoding: "utf8" });
  assert.match(out, /M4301 String style/);
  assert.match(out, /Fix/);
  assert.match(out, /marchjs\.com\/e\/M4301/);
  const j = JSON.parse(execFileSync(process.execPath, [CLI, "why", "March M4301: style is a string", "--json"], { encoding: "utf8" }));
  assert.deepEqual(j.errors.map((e) => e.code), ["M4301"]);
  assert.equal(j.errors[0].bad, ERRORS.M4301.bad);
  const all = JSON.parse(execFileSync(process.execPath, [CLI, "why", "--all", "--json"], { encoding: "utf8" }));
  assert.equal(all.count, Object.keys(ERRORS).length);
  assert.equal(spawnSync(process.execPath, [CLI, "why", "M4999"], { encoding: "utf8" }).status, 1);
});

test("march session: steps from march fix and from own edits, undo one, undo all", async () => {
  const dir = project({ "src/App.tsx": 'export const A = () => <p style="color: red">x</p>\n', "src/b.ts": "export const b = 1;\n" });
  const read = (f) => readFileSync(join(dir, f), "utf8");
  try {
    const s = session.start(dir, "demo");
    assert.equal(s.files, 2);
    assert.throws(() => session.start(dir), (e) => e.code === "M6010");
    spawnSync(process.execPath, [CLI, "fix", "--json"], { cwd: dir, encoding: "utf8" });
    assert.match(read("src/App.tsx"), /style=\{\{ color: "red" \}\}/);
    writeFileSync(join(dir, "src/b.ts"), "export const b = 2;\n");
    writeFileSync(join(dir, "src/new.ts"), "export const n = 0;\n");
    const st = session.status(dir);
    assert.deepEqual(st.steps.map((x) => x.label), ["march fix"]);
    assert.deepEqual(st.unrecorded.sort(), ["src/b.ts", "src/new.ts"]);
    assert.match(session.diff(dir), /\+export const b = 2;/);
    const u = session.undo(dir);   // the unrecorded edits become a step first, and that step is undone
    assert.deepEqual(u.files.sort(), ["src/b.ts", "src/new.ts"]);
    assert.equal(read("src/b.ts"), "export const b = 1;\n");
    assert.ok(!existsSync(join(dir, "src/new.ts")), "a file created in the step is removed");
    assert.match(read("src/App.tsx"), /style=\{\{/, "the fix is still there");
    writeFileSync(join(dir, "src/App.tsx"), "changed by hand\n");
    session.undo(dir);   // the hand edit is recorded first, then undone: back to the fixed file
    assert.match(read("src/App.tsx"), /style=\{\{/);
    session.undo(dir, { all: true });
    assert.equal(read("src/App.tsx"), 'export const A = () => <p style="color: red">x</p>\n');
    assert.deepEqual(session.end(dir), { ended: s.id, steps: 0 });
    assert.throws(() => session.undo(dir), (e) => e.code === "M6011");
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
