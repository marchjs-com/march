// march/captions/sbv: YouTube SBV blocks; write → parse gives the same track.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const { parse, write, default: codec } = await import("./sbv.ts");
const fx = (n) => readFileSync(new URL(`../../../test/fixtures/captions/${n}`, import.meta.url), "utf8");

test("sbv: times and multi-line text", () => {
  const t = parse(fx("sample.sbv"));
  assert.equal(t.format, "sbv");
  assert.deepEqual(t.cues, [
    { start: 0.5, end: 2, text: "Merhaba, bu bir deneme." },
    { start: 2.5, end: 5.25, text: "İki satırlık\nbir altyazı." },
    { start: 60, end: 62, text: "Son söz." },
  ]);
  assert.equal(codec.write, write);
});

test("sbv: CRLF, BOM, stray text warns", () => {
  const t = parse("﻿oops\r\n\r\n0:00:01.000,0:00:02.000\r\nBir\r\n");
  assert.deepEqual(t.cues, [{ start: 1, end: 2, text: "Bir" }]);
  assert.equal(t.warnings[0].line, 1);
});

test("sbv: round trip", () => {
  const t = parse(fx("sample.sbv"));
  const out = write(t);
  assert.match(out, /^0:00:00\.500,0:00:02\.000\nMerhaba/);
  assert.deepEqual(parse(out), t);
});
