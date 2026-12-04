// The runtime core's errors carry a stable code (errors/core.js), a concrete fix and the link to its page.
import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../src/testing/dom.ts";
import { ERRORS } from "../errors/catalog.js";
const { document } = installDom();
const M = await import("../src/index.ts");
const { readonly } = await import("../src/core/store.ts");
const { signal, effect, h, render, For, provide, context, store, applyPipe, sx, inside, defineExtension, define, createRoot, DEV } = M;

const coded = (code, Type = Error) => (e) => {
  assert.ok(e instanceof Type, `${code}: ${e}`);
  assert.equal(e.code, code);
  assert.match(e.message, new RegExp(`^March ${code}: `));
  assert.match(e.message, /\. Fix: \S/);
  assert.ok(e.message.endsWith(`marchjs.com/e/${code}`), e.message);
  assert.ok(code in ERRORS, `${code} is in the catalog`);
  return true;
};

test("security and CSP errors: forbidden tag, HTML prop, string style", () => {
  assert.throws(() => h("script", {}), coded("M2001"));
  assert.throws(() => h("div", { innerHTML: "<b>x</b>" }), coded("M2002"));
  assert.throws(() => h("div", { style: "color:red" }), coded("M2003"));
});

test("element props: h() type, bind:, modifiers, handlers, actions, sx, transitions", () => {
  assert.throws(() => h(undefined, null), coded("M2005", TypeError));
  createRoot(() => {
    assert.throws(() => h("input", { "bind:value": "x" }), coded("M2006", TypeError));
    assert.throws(() => h("input", { "bind:text": signal("") }), coded("M2007"));
    assert.throws(() => h("button", { "on:click|preventDefault": () => {} }), coded("M2008"));
    assert.throws(() => h("button", { onClick: "save()" }), coded("M2009", TypeError));
    assert.throws(() => h("div", { "use:tip": "hi" }), coded("M2010", TypeError));
    assert.throws(() => h("div", { sx: { p: 2 } }), coded("M2011", TypeError));
    assert.throws(() => h("div", { "transition:nope": true }), coded("M2012"));
  });
});

test("sx, pipes, store", () => {
  assert.throws(() => sx({ padding: 2 }), coded("M2014"));
  assert.throws(() => sx({ p: 99 }), coded("M2015"));
  assert.throws(() => applyPipe("nope", 1), coded("M2021"));
  assert.throws(() => store(new Map()), coded("M2023", TypeError));
  assert.throws(() => { readonly(store({ a: 1 })).a = 2; }, coded("M2024", TypeError));
});

test("reactivity and ownership: effect loop, provide outside an owner", () => {
  const n = signal(0);
  assert.throws(() => createRoot(() => effect(() => n.set(n() + 1))), coded("M2016"));
  assert.throws(() => provide(context(1), 2), coded("M2019"));
});

test("render, <For>, define, extensions", () => {
  assert.throws(() => render(() => null, null), coded("M2032", TypeError));
  assert.throws(() => render(h("div", null), document.body), coded("M2033", TypeError));
  assert.throws(() => createRoot(() => For({ each: [1], children: "row" })), coded("M2035", TypeError));
  assert.throws(() => define("Counter", () => null), coded("M2025"));
  assert.throws(() => inside(() => null), coded("M2026", TypeError));
  assert.throws(() => defineExtension({}), coded("M2027", TypeError));
});

test("development warnings carry their code and fix", () => {
  const warns = [];
  const warn = DEV.warn;
  DEV.warn = (...a) => warns.push(a[0]);
  try {
    h("a", { href: "javascript:alert(1)" });
    createRoot(() => h("p", null, { a: 1 }));
  } finally { DEV.warn = warn; }
  assert.match(warns[0], /^M2004: blocked unsafe URL .*\. Fix: .* marchjs\.com\/e\/M2004$/);
  assert.match(warns[1], /^M2013: cannot render value\. Fix: .* marchjs\.com\/e\/M2013/);
});

test("production build: the core keeps the codes and drops the texts (the core's size budget)", async () => {
  const esbuild = await import("esbuild");
  const r = await esbuild.build({ entryPoints: [new URL("../src/index.ts", import.meta.url).pathname.replace(/^\/(\w:)/, "$1")], bundle: true, minify: true, format: "esm", write: false, logLevel: "silent",
    define: { "process.env.NODE_ENV": '"production"', "globalThis.__MARCH_DEV__": "false" } });
  const code = r.outputFiles[0].text;
  for (const c of ["M2002", "M2003", "M2023"]) assert.ok(code.includes(`"${c}"`), `${c} stays in production`);
  assert.doesNotMatch(code, /Fix: /, "no development text in the production core");
  // what such an error says in production: the code and its page
  const { merr } = await import("../src/core/err.ts");
  assert.equal(merr("M2003", false).message, "March M2003 → marchjs.com/e/M2003");
});
