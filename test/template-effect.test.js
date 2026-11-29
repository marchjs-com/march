// One effect per template clone (compiler/index.js › emitTemplate, dom/tpl.ts › _txt / _st): a text part draws its value
// as a region would (text in place; a node or a list between the text node and an end marker), and a part changing does
// not rewrite the others.
import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../src/testing/dom.ts";

installDom();
const { signal, effect, createRoot, _st, _scls } = await import("../src/index.ts");

test("a template's text part shows text, then a node, a list, nothing and text again, in place", () => {
  const td = document.createElement("td"), tail = document.createElement("b");
  td.appendChild(tail);
  const v = signal("a");
  createRoot(() => { let t = null; effect(() => { t = _st(t, td, tail, v()); }); });
  assert.equal(td.textContent, "a");
  assert.ok(td.lastChild === tail);
  v.set(7); assert.equal(td.textContent, "7");
  const i = document.createElement("i");
  v.set(i); assert.equal(td.querySelector("i"), i, "a node is drawn");
  assert.ok(td.lastChild === tail, "before the next sibling");
  v.set(["x", "y"]); assert.equal(td.textContent, "xy");
  v.set(null); assert.equal(td.textContent, "");
  v.set("back"); assert.equal(td.textContent, "back");
});

test("in one effect, a part writes only when its own value changes", () => {
  const tr = document.createElement("tr"), td = document.createElement("td");
  tr.appendChild(td);
  const cls = signal(""), label = signal("x");
  let writes = 0;
  createRoot(() => {
    let t = null;
    effect(() => {
      _scls(tr, cls());
      const was = t;
      t = _st(t, td, null, label());
      if (!was) { let d = t.data; Object.defineProperty(t, "data", { configurable: true, get: () => d, set: (x) => { writes++; d = x; } }); }
    });
  });
  const first = writes;
  cls.set("danger");
  assert.equal(tr.getAttribute("class"), "danger");
  assert.equal(writes, first, "the label is not rewritten when only the class changes");
  label.set("y");
  assert.equal(writes, first + 1);
});

test("an f() text part joins the template's effect when f is a signal or computed; any other function keeps a region", async () => {
  const { compile } = await import("../compiler/index.js");
  const out = compile(`const v = (f, view) => <p>{f()} | {view()}</p>`, { runtime: "march" }).code;
  assert.match(out, /_\$acc\(f\)/, "f() is decided at runtime");
  assert.match(out, /_\$acc\(view\)/, "so is view()");
  const { signal, computed, createRoot: root, _acc } = await import("../src/index.ts");
  assert.ok(_acc(signal(1)) && _acc(computed(() => 2)), "signals and computeds join");
  assert.equal(_acc(() => document.createElement("i")), null, "a plain function keeps its own region");
  void root;
});

test("a part that reads nothing on the effect's first run is not run again when another part changes", async () => {
  const { compile } = await import("../compiler/index.js");
  const { writeFileSync, mkdtempSync, rmSync } = await import("node:fs");
  const { join } = await import("node:path");
  const { tmpdir } = await import("node:os");
  const { pathToFileURL } = await import("node:url");
  const RT = new URL("../src/index.ts", import.meta.url).href;
  const src = `export const Card = (props) => { const c = props.c; return <div><h3>{c.title}</h3><p>{c.n()}</p><span class={props.cls()}>x</span></div> }`;
  const code = compile(src, { runtime: RT }).code;
  assert.match(code, /_\$rd\(\)/, "the parts are guarded");
  const dir = mkdtempSync(join(tmpdir(), "tfx-"));
  try {
    const f = join(dir, "card.mjs");
    writeFileSync(f, code);
    const { Card } = await import(pathToFileURL(f).href);
    const { render, signal } = await import(RT);
    const cls = signal("a"), n = signal(1);
    let titleReads = 0;
    const c = { get title() { titleReads++; return "T"; }, n };
    const host = document.createElement("div");
    const dispose = render(() => Card({ c, cls }), host);
    assert.equal(titleReads, 1);
    cls.set("b");
    assert.equal(host.querySelector("span").getAttribute("class"), "b");
    assert.equal(titleReads, 1, "the constant text is not read again");
    n.set(2);
    assert.equal(host.querySelector("p").textContent, "2", "a part that read a signal stays live");
    cls.set("c");
    assert.equal(host.querySelector("span").getAttribute("class"), "c");
    assert.equal(host.querySelector("h3").textContent, "T");
    assert.equal(titleReads, 1);
    dispose();
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
