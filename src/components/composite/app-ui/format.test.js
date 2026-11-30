import { test } from "node:test";
import assert from "node:assert/strict";
const { formatCss, formatJson, formatterFor } = await import("./format.ts");

test("formatCss: one declaration per line, nested at-rules indented, comments and strings kept", () => {
  const out = formatCss('.a{color:red;background:url("x;y.png")} /* note */ @media (max-width:40rem){.b{margin:0 auto}}');
  assert.equal(out, '.a {\n  color: red;\n  background: url("x;y.png");\n}\n\n/* note */ @media (max-width:40rem) {\n  .b {\n    margin: 0 auto;\n  }\n}\n');
  assert.equal(formatCss(out), out, "formatting twice changes nothing");
});

test("formatJson and formatterFor: JSON two-space indent; no edit when already formatted or for other files", () => {
  assert.equal(formatJson('{"a":[1,2]}'), '{\n  "a": [\n    1,\n    2\n  ]\n}\n');
  assert.equal(formatJson("{nope"), null, "invalid JSON is left alone");
  const css = formatterFor("src/styles.css");
  assert.equal(css(".a{b:c}").length, 1);
  assert.deepEqual(css(formatCss(".a{b:c}")), [], "already formatted: no edit");
  assert.equal(formatterFor("src/main.tsx"), null, "scripts use TypeScript's formatter");
});
