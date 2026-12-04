import { test } from "node:test";
import assert from "node:assert/strict";
import { writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { pathToFileURL } from "node:url";
import { compile, isStaticCode, textSafe } from "../compiler/index.js";
import { loadAutoImports } from "../compiler/autoimports.js";
import { installDom } from "../src/testing/dom.ts";

const RT = new URL("../src/index.ts", import.meta.url).href;
const c = (src, o = {}) => compile(src, { runtime: RT, ...o }).code;
// the h() form (templates: false) keeps these structural checks readable; templates have their own test
const NOTPL = { templates: false };
const body = (src, o) => c(src, o).replace(/^import[^\n]*?;\s*(import[^\n]*?;\s*)*/, "");

test("$ variables: declaration, read, write, compound, ++, computed", () => {
  const out = body("let $n = 0\nconst $d = $n * 2\n$n = 5\n$n += 2\n$n++\n--$n\nconsole.log($n, obj.$n, { $n: 1 })");
  assert.match(out, /const \$n = _\$signal\(0\)/);
  assert.match(out, /const \$d = _\$computed\(\(\) => \(\$n\(\) \* 2\)\)/);
  assert.match(out, /\$n\.set\(5\)/);
  assert.match(out, /\$n\.set\(\$n\(\) \+ \(2\)\)/);
  assert.match(out, /\$n\.set\(\$n\(\) \+ 1\)/);
  assert.match(out, /\$n\.set\(\$n\(\) - 1\)/);
  assert.match(out, /console\.log\(\$n\(\), obj\.\$n, \{ \$n: 1 \}\)/);
});

test("$ variables: explicit API, strings and comments untouched, mixed declarations rejected", () => {
  const out = body("let $a = 1\n$a.set(2); const s = '$a'; // $a\nconst r = /\\$a/g");
  assert.match(out, /\$a\.set\(2\)/);
  assert.match(out, /'\$a'/);
  assert.match(out, /\/\/ \$a/);
  assert.throws(() => c("let $a = 1, b = 2"), /own let\/const/);
});

test("const without $ dependencies is a signal, with them a computed", () => {
  assert.match(body("const $x = 3"), /_\$signal\(3\)/);
  assert.match(body("let $y = 1\nconst $x = $y + 1"), /_\$computed/);
});

test("JSX elements, text whitespace, entities, fragments", () => {
  const out = body(`const a = <div class="x" id={id}>
    Hello &amp; welcome
    <b>bold</b>
  </div>; const f = <><i/><i/></>`, NOTPL);
  assert.match(out, /_\$h\("div", \{class: "x", id: id\}, "Hello & welcome", _\$h\("b", null, "bold"\)\)/);
  assert.match(out, /\[_\$h\("i", null\), _\$h\("i", null\)\]/);
});

test("dynamic expressions become live bindings; static ones do not", () => {
  const out = body("let $n = 0\nconst v = <p title={props.t} data-x={1} onClick={() => go()} ref={el}>{$n} {name} {fmt(x)}</p>", NOTPL);
  assert.match(out, /title: _\$r\(\(\) => \(props\.t\)\)/);
  assert.match(out, /"data-x": 1/);
  assert.match(out, /onClick: \(\) => go\(\)/);
  assert.match(out, /ref: el/);
  assert.match(out, /\(\) => \(\$n\(\)\)/);
  assert.match(out, /, name,|, name\)/);
  assert.match(out, /\(\) => \(fmt\(x\)\)/);
  assert.ok(isStaticCode("'a'") && isStaticCode("(a, b) => a") && !isStaticCode("a.b") && !isStaticCode("f()"));
});

test("directives, shorthand attributes, bind needs a $variable", () => {
  const out = body("let $v = ''\nconst e = <input bind:value={$v} on:input|stop={h} class:on={$v} use:focus={1} transition:fade />; const r = <Row {user} {$v} />", NOTPL);
  assert.match(out, /"bind:value": \$v[,}]/);
  assert.match(out, /"on:input\|stop": h/);
  assert.match(out, /"class:on": _\$r\(\(\) => \(\$v\(\)\)\)/);
  assert.match(out, /"use:focus": \[focus, 1\]/);
  assert.match(out, /"transition:fade": true/);
  assert.match(out, /_\$cp\(Row, \{user: user, get v\(\) \{ return \(\$v\(\)\); \}\}\)/, "a live component prop is a getter in the props object");
  assert.throws(() => c("const e = <input bind:value={x} />"), /needs a \$variable/);
});

test("pipes", () => {
  const out = body("const e = <p>{price | money('TRY') | upper} {a || b} {(x | 1)}</p>");
  assert.match(out, /_\$pipe\("upper", _\$pipe\("money", price, 'TRY'\)\)/);
  assert.match(out, /a \|\| b/);
  assert.match(out, /x \| 1/);
});

test("sx literal resolves at build time; invalid sx fails the build", () => {
  assert.match(body("const e = <div sx={{ p: 2, cols: 3 }} />", NOTPL), /sx: "m-p-2 m-cols-3"/);
  assert.throws(() => c("const e = <div sx={{ p: 42 }} />"), /out of range/);
  assert.match(body("const e = <div sx={dyn} />", NOTPL), /sx: _\$r\(\(\) => \(_\$sx\(dyn\)\)\)/);
});

test("components get lazy children; If/Else split", () => {
  const out = body("const e = <Card title='x'><p>a</p>{b}</Card>; const f = <If when={ok}>yes<Else>no</Else></If>", NOTPL);
  assert.match(out, /_\$cp\(Card, \{title: "x", get children\(\) \{ return \[_\$h\("p", null, "a"\), b\]; \}\}\)/, "children are a getter of the props object");
  assert.match(out, /_\$cp\(If, \{when: ok, else: \(\) => \["no"\], get children\(\) \{ return "yes"; \}\}\)/);

  assert.throws(() => c("const g = <If when={ok}>yes<Else>no</Else><Else>never</Else></If>"), /one <Else>/, "a second <Else> is an error, not content of the true branch");
});

test("async functions keep their owner across await", () => {
  const out = body("async function P() { const a = await load(x).then(f); return a }\nconst q = async () => { await y }");
  assert.match(out, /async function P\(\) \{const _\$o=_\$getOwner\(\); const a = _\$enter\(_\$o, await _\$leave\(load\(x\)\.then\(f\)\)\)/);
  assert.match(out, /async \(\) => \{const _\$o=_\$getOwner\(\); _\$enter\(_\$o, await _\$leave\(y\)\)/);
});

test("await takes TypeScript's non-null mark as part of its operand", () => {
  const out = body("async function P() { const m = (await L[k]!()).default; const n = await a!.b!; return m !== n && await c !== d }");
  assert.match(out, /\(_\$enter\(_\$o, await _\$leave\(L\[k\]!\(\)\)\)\)\.default/);
  assert.match(out, /_\$enter\(_\$o, await _\$leave\(a!\.b!\)\)/);
  assert.match(out, /_\$enter\(_\$o, await _\$leave\(c\)\) !== d/);
  assert.match(body("async function Q() { await e\n!f && g() }"), /_\$enter\(_\$o, await _\$leave\(e\)\)\n!f/);
});

test("await takes a call's TypeScript type arguments as part of its operand (the call is awaited, not the callee)", () => {
  const out = body("async function P() { const a = await open<\"save\" | \"cancel\">(() => 1, { d: \"cancel\" }); const b = await f<Map<string, number[]>>(x); const c = await o.m<T>(1).then(g); return a < b && await x < y }");
  assert.match(out, /_\$enter\(_\$o, await _\$leave\(open<"save" \| "cancel">\(\(\) => 1, \{ d: "cancel" \}\)\)\)/);
  assert.match(out, /_\$enter\(_\$o, await _\$leave\(f<Map<string, number\[\]>>\(x\)\)\)/);
  assert.match(out, /_\$enter\(_\$o, await _\$leave\(o\.m<T>\(1\)\.then\(g\)\)\)/);
  // a comparison after an await is no type argument
  assert.match(out, /_\$enter\(_\$o, await _\$leave\(x\)\) < y/);
});

test("css extraction, t keys, line numbers preserved", () => {
  const r = compile("const s = css`.a{color:red}`\nconst m = t`Hi ${name}!`\nconst e = <div>\n<b/>\n</div>\nconst after = 1", { runtime: RT });
  assert.equal(r.css, ".a{color:red}");
  assert.deepEqual(r.keys, ["Hi {0}!"]);
  const lines = r.code.split("\n");
  assert.equal(lines.findIndex((l) => l.includes("const after")), 5);
});

test("auto imports: runtime names and components; declared names are not imported", async () => {
  const auto = await loadAutoImports();
  const out = compile("const x = signal(1); const e = <For each={a}>{(i) => i}</For>; function effect() {}", { autoImports: { ...auto, MyBox: "./MyBox.jsx" }, runtime: "march" }).code;
  assert.match(out, /import \{ For, signal \} from "march";/);
  assert.doesNotMatch(out, /import \{[^}]*effect/);
  assert.match(compile("const e = <MyBox/>", { autoImports: { MyBox: "./MyBox.jsx" } }).code, /import \{ MyBox \} from "\.\/MyBox\.jsx"/);
});

test("compile errors point at the source", () => {
  try { c("const a = 1\nconst e = <div><b></div>"); assert.fail("should throw"); }
  catch (e) {
    assert.match(e.message, /expected <\/b>/); assert.match(e.message, /:2:/); assert.ok(e.frame.includes(">    2 |"));
    // a stable code, what went wrong, the fix and the docs link
    assert.equal(e.code, "M1020");
    assert.match(e.message, /^March compile error in input:2:\d+: M1020: expected <\/b>, found <\/div> \(2:\d+\)\. Fix: close <b> with <\/b>.* → marchjs\.com\/e\/M1020$/);
    assert.match(e.fix, /close <b> with <\/b>/);
    assert.equal(e.line, 2);
  }
});

test("templates: one effect per clone for its classes, attributes and text parts that cannot create nodes", () => {
  const out = c(`const r = (row) => <tr class={sel() === row().id ? "on" : ""} title={row().label}><td>{row().id}</td><td>{view()}</td><td>{$n}</td></tr>`);
  // each part is guarded: one that reads nothing on the effect's first run is not run again (a live bit per part)
  const g = (b, part) => String.raw`if \(_m\d+ & ${b}\) \{ if \(_n\d+ < 0\) _q\d+ = _\$rd\(\); ${part}; if \(_n\d+ < 0 && _q\d+ === _\$rd\(\)\) _m\d+ \^= ${b}; \}`;
  assert.match(out, new RegExp(String.raw`_\$fx\(\(\) => \{ const _n\d+ = _m\d+; ${g(1, String.raw`_k\d+ = _\$scl\(_r, sel\(\) === row\(\)\.id \? "on" : "", _k\d+\)`)}; ${g(2, String.raw`_\$sattr\(_r, "tr", "title", row\(\)\.label\)`)}; ${g(4, String.raw`_x\d+ = _\$st\(_x\d+, _\d+, null, row\(\)\.id\)`)}; if \(_a\d+\) _x\d+ = _\$st\(_x\d+, _\d+, null, _a\d+\(\)\); ${g(8, String.raw`_x\d+ = _\$st\(_x\d+, _\d+, null, \$n\)`)}; if \(_n\d+ < 0\) _m\d+ &= 0x7fffffff; \}\)`), "class, attribute and text parts in one effect");
  assert.match(out, /let _x\d+ = null;/, "a text part's node is made by the effect, with its first value");
  assert.match(c(`const e = <td>{a()} {view()}</td>`.replace("a()", "$a")), /let _x\d+ = _\$txt\(/, "next to a region, a text part is placed up front (order)");
  assert.match(out, /const _a\d+ = _\$acc\(view\); let _x\d+ = _a\d+ \? _\$txt\(_\d+, null\) : \(_\$ins\(_\d+, \(\) => \(view\(\)\), null, 1\), null\);/, "{view()} joins the effect only if view is a signal or computed; else it keeps its own region");
  assert.doesNotMatch(c(`const e = <p>{a()}</p>`, { templateEffect: false }), /_\$fx/, "templateEffect: false keeps one region per part");
});

test("textSafe: only expressions that cannot create nodes join a template's effect", () => {
  for (const e of ["row().id", "a + b", "user()?.name", "price().toFixed(2)", "_$tr(\"x\")", "Math.round(x)", "$count()"]) assert.ok(textSafe(e), e);
  for (const e of ["view()", "f(x)", "items.map((x) => x)", "obj.render()", "x()()", "_$c(Foo, {})", "`${a}`"]) assert.ok(!textSafe(e), e);
});

test("templates: a native subtree is built once and cloned; only its dynamic parts are wired", () => {
  const out = c(`const e = <tr class="row"><td class="c1">{id}</td><td><a class={$sel} onClick={go} href="/x">{label} !</a></td><td hidden /></tr>
const s = <svg viewBox="0 0 1 1"><path d="M0 0" /></svg>; const sp = <div {...p}><b>x</b></div>`);
  const decl = out.match(/const _\$t\d+ = _\$tpl\(/g) ?? [];
  assert.equal(decl.length, 2, "one template for the row (inner cells taken in) and one for <b> inside the spread <div>");
  assert.match(out, /_\$tpl\(\["tr",\[\["class","row"\]\],\["td",\[\["class","c1"\]\]\],\["td",\[\],\["a",\[\]," !"\]\],\["td",\[\["hidden",""\]\]\]\]\)/);
  assert.match(out, /_\$fx\(\(\) => \{ _k\d+ = _\$scl\(_\d+, \$sel, _k\d+\); \}\)/, "a bound class joins the template's one effect (compared with the class last written)");
  assert.match(out, /_\$on\(_\d+, "click", go\)/, "a plain event is wired with _on, not a template attribute");
  assert.match(out, /_\$attr\(_\d+, "a", "href", "\/x"\)/, "URL attributes keep their runtime check (_attr)");
  assert.match(out, /_\$ins\(_\d+, label, _\d+, 1\)/, "a child before static text is inserted before it (owned by the clone: no cleanup)");
  assert.match(out, /_\$h\("svg"/, "SVG keeps h() (namespace)");
  assert.match(out, /_\$h\("div", \{\.\.\.p\}/, "spreads keep h()");
  assert.ok(isStaticCode("_$t3((_r) => { _$p(_r, \"a\", \"x\", 1); })") && isStaticCode("_$t1()"));
  assert.doesNotMatch(c("const e = <p>{a}</p>", { templates: false }), /_\$tpl/);
});

test("end to end: compiled component renders and reacts in the DOM", async () => {
  const { document } = installDom();
  const dir = mkdtempSync(join(tmpdir(), "march-"));
  try {
    const auto = await loadAutoImports({ specifier: (_s, file) => pathToFileURL(file).href });
    const src = `
let $count = 0
let $name = "Ada"
const $double = $count * 2
export function App() {
  return <div>
    <button on:click={() => $count++}>+</button>
    <p>{$count} × 2 = {$double}</p>
    <input bind:value={$name} />
    <If when={$count > 1}>many<Else>few</Else></If>
    <ul><For each={[{ id: 1, n: "x" }, { id: 2, n: "y" }]} key="id">{(it) => <li>{it().n | upper}</li>}</For></ul>
    <span>{$name}</span>
  </div>
}`;
    const f = join(dir, "app.mjs");
    writeFileSync(f, compile(src, { runtime: RT, autoImports: auto }).code);
    const { App } = await import(pathToFileURL(f).href);
    const { render, setLocale } = await import(RT);
    setLocale("en");
    const root = document.createElement("div");
    render(() => App(), root);
    const p = root.querySelector("p");
    assert.equal(p.textContent, "0 × 2 = 0");
    assert.equal(root.textContent.includes("few"), true);
    root.querySelector("button").click();
    root.querySelector("button").click();
    assert.equal(p.textContent, "2 × 2 = 4");
    assert.equal(root.textContent.includes("many"), true);
    assert.deepEqual(root.querySelectorAll("li").map((l) => l.textContent), ["X", "Y"]);
    const input = root.querySelector("input");
    input.value = "Grace"; input.dispatchEvent(new Event("input", { bubbles: true }));
    assert.equal(root.querySelector("span").textContent, "Grace");
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("esbuild plugin bundles .jsx with css and resolves march", async () => {
  const esbuild = await import("esbuild");
  const { march } = await import("../compiler/esbuild.js");
  const dir = mkdtempSync(join(tmpdir(), "march-eb-"));
  try {
    writeFileSync(join(dir, "Hello.jsx"), "export default function Hello(p) { return <b>{p.name}</b> }\nconst s = css`.hello{font-weight:700}`\n");
    writeFileSync(join(dir, "main.jsx"), "import Hello from './Hello.jsx'\nlet $n = 1\nrender(() => <Hello name={t`Hi ${$n}`} />, document.body)\n");
    let keys = [];
    const r = await esbuild.build({ entryPoints: [join(dir, "main.jsx")], bundle: true, write: false, outdir: join(dir, "out"), format: "esm", plugins: [march({ onKeys: (k) => { keys = k; } })], logLevel: "silent" });
    const js = r.outputFiles.find((f) => f.path.endsWith(".js")).text;
    const cssOut = r.outputFiles.find((f) => f.path.endsWith(".css"))?.text ?? "";
    assert.match(js, /function signal\(/);
    assert.doesNotMatch(js, /\.innerHTML\s*=|new Function\(|\beval\(/);
    assert.match(cssOut, /\.hello/);
    assert.deepEqual(keys, ["Hi {0}"]);
    await assert.rejects(esbuild.build({ stdin: { contents: "const a = <div>", loader: "jsx" }, entryPoints: [], write: false, logLevel: "silent" }).catch(() => { throw new Error("x"); }));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("trailing comments after a $ declaration or assignment stay comments", () => {
  const out = body("let $a = null   // { x, y }\nlet $b = 1 /* note */\n$a = 2 // set\nconst z = 1");
  assert.match(out, /const \$a = _\$signal\(null\)   \/\/ \{ x, y \}/);
  assert.match(out, /const \$b = _\$signal\(1\) \/\* note \*\//);
  assert.match(out, /\$a\.set\(2\) \/\/ set/);
});

test("$ variable as a call argument after a comma is a read, not an object shorthand", () => {
  const out = body("let $a = 1\nf(x, $a); g($a, y); const o = { $a, b }; const arr = [1, $a]");
  assert.match(out, /f\(x, \$a\(\)\)/);
  assert.match(out, /g\(\$a\(\), y\)/);
  assert.match(out, /\{ a: \$a\(\), b \}/);
  assert.match(out, /\[1, \$a\(\)\]/);
});

test("auto import of project components: named or default export", () => {
  const out = compile("const a = <Named/>; const b = <Def/>", { autoImports: { Named: "./Named.jsx", Def: "./Def.jsx#default" } }).code;
  assert.match(out, /import \{ Named \} from "\.\/Named\.jsx";/);
  assert.match(out, /import Def from "\.\/Def\.jsx";/);
});

test("texts: the words people read (JSX text and text attributes) are collected for the locale file", () => {
  const r = compile(`export default () => <Button title="Kaydet" placeholder="Ara…" data-id="x1" onClick={go}>Tıklandı: {n} <b> </b>42</Button>`, { filename: "a.tsx" });
  // the inline <b> is a value of the sentence ({1}), like {n}; no text of its own (no letters in it)
  assert.deepEqual([...r.texts].sort(), ["Ara…", "Kaydet", "Tıklandı: {0}  {1}42"], "no data attributes, no text without letters");
});

test("texts: text written around {expressions} is one text, each expression a numbered placeholder", () => {
  const r = compile(`export default () => <div>
    <Button>Gönder ({$sent})</Button>
    <p>{a} / {b} öğe seçili</p>
    <p>Merhaba <b>dünya</b>, {name}!</p>
    <i>{count}</i>
  </div>`, { filename: "a.tsx" });
  assert.deepEqual([...r.texts].sort(), ["dünya", "Gönder ({0})", "Merhaba {0}, {1}!", "{0} / {1} öğe seçili"].sort(),
    "an inline element is a value of the sentence ({0}), its own words a text of their own; no letters around an expression (`{count}`): no text");
});

test("texts: strings people read in code: t(\"…\") keys, text fields of objects, toast / alert / confirm messages; not ids, icons, classes or URLs", () => {
  const r = compile(`const moods = [{ id: "sun", label: "Enerjik", icon: "lucide:sun" }, { id: "x", label: 'Sakin "çok"', hint: "Yavaş" }]
export default () => { const save = () => { toast("Kaydedildi"); toast.error("Hata oldu"); confirm('Silinsin mi?'); go("/home"); el.classList.add("is-on") }
  return <a class="m-box" href="https://x.com">{t("Gönder")}{moods.map((m) => m.label)}</a> }`, { filename: "a.tsx" });
  assert.deepEqual([...r.texts].sort(), ["Enerjik", "Hata oldu", "Kaydedildi", "Sakin \"çok\"", "Silinsin mi?", "Yavaş"].sort());
  assert.deepEqual([...r.keys], ["Gönder"], "t(\"…\") is a key like t`…`");
});

test("texts: a string a JSX expression shows as a whole value (a branch of ?: / && / ??) is a text; others are not", () => {
  const r = compile(`export default () => <button title={$open ? "Kapat" : "Aç"} class={$on ? "is-on" : "is-off"}>
    {$liked ? "Beğenildi" : 'Beğen'}{$err && "Hata oldu"}{$name ?? "Adsız"}{icon("lucide:x")}{$a ? "lucide:sun" : "x"}{f("b c")}</button>`, { filename: "a.tsx" });
  assert.deepEqual([...r.texts].sort(), ["Adsız", "Aç", "Beğen", "Beğenildi", "Hata oldu", "Kapat"].sort(), "not classes, icon names or a function's argument");
});

test("compiler: a component's type arguments (<List<User> …>, <Pick<{ a: () => void }> …>) are erased like other types", () => {
  const out = c(`export const A = () => <div><List<string> items={[]} /><Pick<{ from: number; f: () => void }> open={() => true}>x</Pick></div>`);
  assert.match(out, /_\$cp\(List, \{get items\(\) \{ return \(\[\]\); \}\}\)/);
  assert.match(out, /_\$cp\(Pick, \{open:/);
  assert.doesNotMatch(out, /List</);
});

test("compiler: sourceMarks writes where each element is (data-m-src=\"file:line:col\"); a component gets it through m:src; flow and plain builds get none", () => {
  const src = `export const A = () => <div class="x">\n  <span>hi</span><b>!</b>\n  <If when={1}><Card /></If>\n</div>`;
  const out = compile(src, { filename: "A.tsx", sourceMarks: true }).code;
  assert.match(out, /\["data-m-src","A\.tsx:1:24"\]/);
  assert.match(out, /\["data-m-src","A\.tsx:2:3"\]/);
  assert.match(out, /\["data-m-src","A\.tsx:2:18"\]/, "two elements on one line: each its own column");
  assert.match(out, /\{"src": "A\.tsx:3:16"\}/, "the Card's usage line and column");
  assert.doesNotMatch(out, /If, \{[^}]*src/, "no mark on If");
  assert.doesNotMatch(compile(src, { filename: "A.tsx" }).code, /data-m-src|"src"/);
});

test("compiler: a type list that holds an object type with generics of its own (Record<string, { a: Set<number> }>) is copied whole", () => {
  for (const src of [
    "const P: Record<string, { icons: Record<string, unknown> }> = {}",
    "const M: Map<string, { kids: Set<number>; at: Array<Date> }> = new Map()",
    "type T = Record<string, { icons: Record<string, unknown> }>",
    "function f(p: Record<string, { a: Set<number> }>) { return p }",
    "const g = <T, U>(a: T, b: U): Map<T, { u: U; l: Array<U> }> => new Map()",
    "const s: Record<string, { k: \"a>\" | 'b' }> = {}",
  ]) {
    const out = c(`${src}\nexport const X = () => <p>x</p>\n`);
    assert.ok(out.includes(src.replace(/^export /, "")), `kept as written: ${src}`);
  }
});

test("compiler: a function named of called with type arguments is a call, not JSX; for…of still works", () => {
  const out = c("type S = { n: number }\nconst of = <T,>(o?: object) => o as T\nconst ch = { a: of<S>({ sticky: true }), b: of<number>() }\nfor (const x of [1]) console.log(x)\nfor (const [k] of [[1]]) console.log(k)\nexport const X = () => <p>{String(ch.a)}</p>\n");
  assert.ok(out.includes("a: of<S>({ sticky: true }), b: of<number>()"), "the calls are left as they are");
  assert.ok(out.includes("for (const x of [1])") && out.includes("for (const [k] of [[1]])"), "for…of is kept");
});

test("compiler: a $ declaration ending in TypeScript's non-null ! ends at the line break", () => {
  const out = c("let $who = 'a'\nconst $p = [1, 2].find((x) => x === 1)!\nconst m = new Map<string, number>()\nconst k = !$who\nexport const X = () => <p>{$p}</p>\n");
  assert.match(out, /const \$p = _\$signal\(\[1, 2\]\.find\(\(x\) => x === 1\)!\)/);
  assert.ok(out.includes("const m = new Map<string, number>()"), "the next line stays its own statement");
});
