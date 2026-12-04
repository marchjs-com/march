// Every compiler error code (errors/compiler.js) is real: its `bad` snippet throws that code and its `good` one compiles.
import { test } from "node:test";
import assert from "node:assert/strict";
import { compile } from "../compiler/index.js";
import { COMPILER } from "../errors/compiler.js";

const RT = new URL("../src/index.ts", import.meta.url).href;
const opts = { runtime: RT, filename: "App.tsx" };

for (const [code, e] of Object.entries(COMPILER)) {
  if (e.retired) continue;
  test(`${code}: ${e.title}`, () => {
    assert.ok(e.bad && e.good, `${code} has a bad and a good example`);
    let err;
    try { compile(e.bad, opts); } catch (x) { err = x; }
    assert.ok(err, `${code}: the bad example compiles`);
    // the sx error keeps the runtime's own code (M2xxx) once it has one
    const ok = err.code === code || (code === "M1018" && /^M2\d{3}$/.test(err.code ?? ""));
    assert.ok(ok, `${code}: the bad example threw ${err.code ?? "no code"}: ${err.message}`);
    assert.ok(err.marchCompile);
    assert.match(err.message, new RegExp(`^March compile error in App\\.tsx:\\d+:\\d+: ${err.code}: .+ \\(\\d+:\\d+\\)\\. Fix: .+ → marchjs\\.com/e/${err.code}$`, "s"));
    assert.ok(err.what && err.fix, `${code}: what and fix`);
    assert.doesNotThrow(() => compile(e.good, opts), `${code}: the good example compiles`);
  });
}
