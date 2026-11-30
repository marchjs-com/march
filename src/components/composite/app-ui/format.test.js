// march-app-ui's formatters for what TypeScript does not format: CSS one declaration per line, JSON 2 spaces (left
// alone while it does not parse), HTML a tag per line indented, Markdown tidy; formatterFor picks by extension.
import { test } from "node:test";
import assert from "node:assert/strict";
const { formatCss, formatJson, formatHtml, formatMarkdown, formatterFor } = await import("./format.ts");

test("CSS: a one-line rule becomes one declaration per line; @media nests; strings and comments kept", () => {
  assert.equal(formatCss(".a{color:red;margin:0 auto}.b , .c{padding:1px}"), ".a {\n  color: red;\n  margin: 0 auto;\n}\n\n.b, .c {\n  padding: 1px;\n}\n");
  assert.equal(formatCss("@media (min-width:600px){.x{display:grid}}"), "@media (min-width:600px) {\n  .x {\n    display: grid;\n  }\n}\n");
  assert.match(formatCss('.q{content:"a;b{c}"}/* note */'), /content: "a;b\{c\}";/);
  assert.match(formatCss(".q{x:1}/* note */"), /\/\* note \*\//);
});

test("JSON: 2 spaces; text that does not parse is not touched", () => {
  assert.equal(formatJson('{"a":[1,2],"b":{"c":true}}'), '{\n  "a": [\n    1,\n    2\n  ],\n  "b": {\n    "c": true\n  }\n}\n');
  assert.equal(formatJson("{nope"), null);
  assert.deepEqual(formatterFor("x.json")("{nope"), []);
});

test("HTML: a tag per line, nested ones indented, void tags do not open", () => {
  assert.equal(formatHtml("<div><p>Hi <b>there</b></p><br><img src=x></div>"), "<div>\n  <p>\n    Hi\n    <b>\n      there\n    </b>\n  </p>\n  <br>\n  <img src=x>\n</div>\n");
});

test("Markdown: trailing spaces off (a hard break kept), one blank line, a final newline", () => {
  assert.equal(formatMarkdown("# T   \n\n\n\ntext  \nmore \n"), "# T\n\ntext  \nmore\n");
});

test("formatterFor: by extension; code files have none here (TypeScript's); an edit only when something changes", () => {
  assert.equal(formatterFor("a.tsx"), null);
  assert.equal(formatterFor("a.ts"), null);
  const f = formatterFor("style.css");
  assert.deepEqual(f(".a {\n  color: red;\n}\n"), []);
  assert.equal(f(".a{color:red}")[0].text, ".a {\n  color: red;\n}\n");
});
