// The .css editor: the lossless model (parse ⇄ format keeps comments, unknown parts, nesting and at-rules), edits,
// value helpers, the Turkish checks, and the visual editor writing the file and the live preview service.
import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../testing/dom.ts";

const { document } = installDom({ url: "http://localhost/" });
const { render, signal, flush } = await import("../index.ts");
const { createAppKit } = await import("../components/composite/app-ui/kit.ts");
const E = await import("./index.ts");
const T = await import("./types.ts");
const C = await import("./css-model.ts");
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
/** Polls `test` (flushing effects between tries) until it returns something truthy; fails after `ms`. */
const until = async (test, ms = 5000, what = "the editor") => {
  const end = Date.now() + ms;
  for (;;) { flush?.(); const v = test(); if (v) return v; if (Date.now() > end) assert.fail(`${what} did not appear within ${ms} ms`); await new Promise((r) => setTimeout(r, 10)); }
};


const SRC = `/* brand */
:root{--brand:#f2801f}
.card , .tile{padding:8px 12px;color:red !important;
  /* keep me */
  weird stuff here;
  &:hover{color:blue}}
@media (max-width:40rem){.card{padding:4px}}
@keyframes pop{from{opacity:0}to{opacity:1}}
@import url("x.css");
`;

test("parse ⇄ format: clean output, nothing lost, stable", () => {
  const { nodes, problems } = C.parseCss(SRC);
  assert.deepEqual(problems, []);
  const out = C.formatCss(nodes);
  assert.equal(out, `/* brand */
:root {
  --brand: #f2801f;
}

.card,
.tile {
  padding: 8px 12px;
  color: red !important;
  /* keep me */
  weird stuff here;
  &:hover {
    color: blue;
  }
}

@media (max-width:40rem) {
  .card {
    padding: 4px;
  }
}

@keyframes pop {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}
@import url("x.css");
`);
  assert.equal(C.formatCss(C.parseCss(out).nodes), out, "formatting the formatted text changes nothing");
  assert.ok(C.parseCss(".a{color:red").problems.length, "an unclosed block is a problem (the text view opens)");
  assert.ok(C.parseCss(".a{} }").problems.length);
});

test("outline, edits and value helpers", () => {
  const { nodes } = C.parseCss(SRC);
  const o = C.outline(nodes);
  assert.deepEqual(o.map((b) => [b.kind, b.label, b.depth]), [["rule", ":root", 0], ["rule", ".card, .tile", 0], ["rule", "&:hover", 1], ["media", "@media (max-width:40rem)", 0], ["rule", ".card", 1], ["keyframes", "@keyframes pop", 0]]);
  const card = C.nodeAt(nodes, [2]);
  assert.equal(C.getDecl(card, "color").value, "red");
  const next = C.updateAt(nodes, [2], (n) => C.setDecl(C.setDecl(n, "color", "var(--m-accent)"), "gap", "var(--m-space-2)"));
  const c2 = C.nodeAt(next, [2]);
  assert.equal(C.getDecl(c2, "color").value, "var(--m-accent)");
  assert.equal(C.getDecl(c2, "color").imp, true, "!important kept");
  assert.equal(c2.body.findIndex((x) => x.prop === "gap") < c2.body.findIndex((x) => x.t === "rule"), true, "a new property goes before nested rules");
  assert.equal(C.getDecl(C.setDecl(c2, "gap", ""), "gap"), undefined, "an empty value removes it");
  assert.deepEqual(C.sides("1px 2px"), ["1px", "2px", "1px", "2px"]);
  assert.equal(C.sidesText(["4px", "8px", "4px", "8px"]), "4px 8px");
  assert.equal(C.sidesText(["1px", "1px", "1px", "1px"]), "1px");
  assert.deepEqual(C.splitTop("a, rgb(1, 2, 3), 'x, y'", ","), ["a", "rgb(1, 2, 3)", "'x, y'"]);
  const sh = C.parseShadows("0 4px 12px rgba(0,0,0,.2), inset 0 0 0 1px var(--m-border)");
  assert.deepEqual(sh.map((s) => [s.inset, s.y, s.color]), [[false, "4px", "rgba(0,0,0,.2)"], [true, "0", "var(--m-border)"]]);
  assert.equal(C.shadowsText(sh), "0 4px 12px 0 rgba(0,0,0,.2), inset 0 0 0 1px var(--m-border)");
  assert.deepEqual(C.parseTransitions("opacity 200ms ease-out, transform .3s cubic-bezier(.2,.8,.2,1) 50ms").map((x) => [x.prop, x.dur, x.ease, x.delay]), [["opacity", "200ms", "ease-out", ""], ["transform", ".3s", "cubic-bezier(.2,.8,.2,1)", "50ms"]]);
});

test("checks (Turkish): unknown properties, refused values, raw colours, duplicates, missing keyframes, unused selectors", () => {
  const { nodes } = C.parseCss(".a{colr:red;color:#fff;color:#000;animation:spin 1s linear infinite;width:wide}.b{}.used{gap:1px}");
  const f = C.lintCss(nodes, { supports: (p, v) => !(p === "width" && v === "wide"), tokens: () => "var(--m-text)", usedNames: new Set(["used"]) });
  const msgs = f.map((x) => x.message).join("\n");
  assert.match(msgs, /"colr" tanınmayan bir özellik; "color" mı demek istedin\?/);
  assert.match(msgs, /iki kez var/);
  assert.match(msgs, /sabit bir renk.*var\(--m-text\)/);
  assert.match(msgs, /"spin" adlı bir @keyframes bu dosyada yok/);
  assert.match(msgs, /"width: wide" geçerli bir değer değil/);
  assert.match(msgs, /"\.b" kuralı boş/);
  assert.match(msgs, /"\.a" projede hiçbir öğeye uymuyor/);
  assert.ok(!/"\.used" projede/.test(msgs));
  assert.ok(f.find((x) => /sabit bir renk/.test(x.message)).fix === "var(--m-text)");
  assert.deepEqual([...C.usedNames(['<div class="card is-on">', 'h("a", { class: "pj-item" })', 'const x = "m-ed-css"'])].sort(), ["card", "is-on", "m-ed-css", "pj-item"]);
});

test(".css editor: rule list, a token chip writes var(--m-…) to the file, the preview gets every change, hover highlights", async () => {
  const kit = createAppKit([]);
  const calls = { update: [], highlight: [] };
  kit.add({ id: "pv", activate(ctx) { ctx.provide("css-preview", { update: (p, t) => calls.update.push([p, t]), highlight: (s) => calls.highlight.push(s), names: () => new Set(["card"]) }); } });
  kit.add({ id: "code", activate(ctx) { ctx.fileType({ id: "code", match: /\.css$/, mount: (f) => { const p = document.createElement("pre"); p.className = "code-view"; p.textContent = f.text(); return p; } }); } });
  kit.add(E.editorsPlugin(T.builtinTypes));
  const s = signal(".card { color: red; }\n.other { padding: 4px; }\n");
  const file = { path: "/src/app.css", text: () => s(), set: (v) => s.set(v) };
  const el = document.createElement("div"); document.body.appendChild(el);
  const dispose = render(() => kit.mount(file), el);
  try {
  await until(() => el.querySelector(".m-ed-css-item"), 8000, "the CSS editor's rule list");
  const items = [...el.querySelectorAll(".m-ed-css-item code")].map((c) => c.textContent);
  assert.deepEqual(items, [".card", ".other"]);
  assert.equal(calls.update.at(-1)?.[0], "/src/app.css");
  const tok = el.querySelector('.m-ed-css-row[data-prop="color"] .m-ed-css-tok[aria-label="--m-accent"]');
  assert.ok(tok, "the colour row offers theme tokens");
  tok.click(); flush?.();
  assert.match(s(), /\.card \{\n {2}color: var\(--m-accent\);\n\}/);
  assert.equal(calls.update.at(-1)[1], s(), "the preview got the new text");
  el.querySelectorAll(".m-ed-css-item")[1].dispatchEvent(new Event("pointerenter")); flush?.();
  assert.equal(calls.highlight.at(-1), ".other");
  } finally { dispose(); el.remove(); kit.dispose(); }
});
