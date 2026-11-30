// march/designer: the JSX scanner (ranges, attributes, slots, strings / templates / regexes / generics that are not
// markup, source marks), the text edits (every byte outside the touched range stays), imports, and the design model
// (selection by path, undo / redo, a hand edit ending the history).
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  parseJsx, nodeAt, nodeAtOffset, readMark, pathOf, atPath, attrOf, literalOf, isTextOnly, textOf,
  setAttr, setText, insert, remove, duplicate, move, wrap, unwrap, ensureImport, codeOf, indentUnit,
  createDesignDoc, propsFromTable, importsOfItem, searchPalette, literalValue,
} from "./core.ts";
import { signal } from "../core/reactive.ts";

const PAGE = `// A page: comments and code around the markup stay as written.
import "./styles.css";
import { Button, Stack } from "march/ui";
import { arrowRight } from "march/icons";

const RE = /<div>/g; // not markup
const cmp = (a: number, b: number) => a < b && b > a;
const id = <T,>(x: T): T => x;
const tpl = \`<p>\${"x"}</p>\`;

function Card(props: { title: string }) {
  return <div class="card"><h3>{props.title}</h3></div>;
}

export default function App() {
  const items: Array<string> = ["a", "b"];
  return <Stack gap="md">
    {/* the hero */}
    <h1 class="title">Merhaba</h1>
    <Button variant="ghost" icon={arrowRight} disabled>Başla</Button>
    {items.map((x) => <Card title={x} />)}
    <Card title="Tek" />
  </Stack>;
}
`;

test("parseJsx: elements with exact ranges; strings, regexes, templates, comparisons and generics are not markup", () => {
  const d = parseJsx(PAGE);
  assert.equal(d.error, null);
  assert.equal(d.main, "App");
  assert.deepEqual(d.roots.map((r) => r.name), ["div", "Stack"]);
  assert.deepEqual([...d.owners.values()], ["Card", "App"]);
  const stack = d.roots[1];
  assert.equal(PAGE.slice(stack.start, stack.start + 16), "<Stack gap=\"md\">");
  assert.ok(PAGE.slice(stack.closeStart, stack.end) === "</Stack>");
  assert.deepEqual(stack.items.map((x) => x.name), ["h1", "Button", "Card", "Card"]);
  assert.equal(stack.items[2].slot, "expr", "the Card inside .map() is shown under the Stack");
  const btn = stack.items[1];
  assert.deepEqual(btn.attrs.map((a) => [a.name, a.value.kind]), [["variant", "string"], ["icon", "expr"], ["disabled", "bool"]]);
  assert.equal(literalOf(attrOf(btn, "variant")), "ghost");
  assert.equal(literalOf(attrOf(btn, "disabled")), true);
  assert.equal(literalOf(attrOf(btn, "icon")), undefined, "an expression is not a literal");
  assert.ok(isTextOnly(btn));
  assert.equal(textOf(btn), "Başla");
  assert.ok(stack.children.some((c) => c.kind === "expr" && c.comment), "a comment child is marked");
});

test("parseJsx: slots (JSX in attribute values), fragments, generic components, nested braces in strings", () => {
  const src = `export const A = () => <Nav actions={<><Button>a</Button><Button size="sm">b</Button></>} brand={{ name: "x}" }} />;\nconst L = () => <List<User> items={[]} render={(u) => <Row u={u} />} />;`;
  const d = parseJsx(src);
  assert.equal(d.error, null);
  const nav = d.roots[0];
  assert.equal(nav.items[0].kind, "fragment");
  assert.equal(nav.items[0].slot, "actions");
  assert.deepEqual(nav.items[0].items.map((x) => x.name), ["Button", "Button"]);
  assert.equal(attrOf(nav, "brand").value.code, "{ name: \"x}\" }");
  const list = d.roots[1];
  assert.equal(list.name, "List");
  assert.equal(list.items[0].name, "Row");
  assert.equal(list.items[0].slot, "render");
});

test("parseJsx: a broken file gives what it read before the error, never throws", () => {
  const d = parseJsx(`const a = <div><span>x</div>;`);
  assert.ok(d.error);
  assert.doesNotThrow(() => parseJsx("const s = \"unclosed"));
});

test("source marks: readMark (with and without a column), nodeAt, nodeAtOffset, paths", () => {
  assert.deepEqual(readMark("src/main.tsx:12:5"), { file: "src/main.tsx", line: 12, col: 5 });
  assert.deepEqual(readMark("A.tsx:3"), { file: "A.tsx", line: 3, col: 0 });
  const d = parseJsx(PAGE);
  const btn = d.roots[1].items[1];
  assert.equal(nodeAt(d, btn.line, btn.col), btn);
  assert.equal(nodeAtOffset(d, btn.start + 3), btn);
  assert.deepEqual(pathOf(d, btn), [1, 1]);
  assert.equal(atPath(d, [1, 1]), btn);
  assert.equal(atPath(d, [1, 9]), null);
});

test("setAttr: replaces in place, adds after the last attribute, removes with its space; the rest stays byte for byte", () => {
  const d = parseJsx(PAGE), btn = d.roots[1].items[1];
  let r = setAttr(PAGE, btn, "variant", "primary");
  assert.ok(r.source.includes(`<Button variant="primary" icon={arrowRight} disabled>`));
  assert.equal(r.source.replace(`variant="primary"`, `variant="ghost"`), PAGE);
  r = setAttr(PAGE, btn, "size", "sm");
  assert.ok(r.source.includes(`disabled size="sm">`));
  r = setAttr(PAGE, btn, "disabled", null);
  assert.ok(r.source.includes(`icon={arrowRight}>Başla`));
  r = setAttr(PAGE, btn, "count", 3);
  assert.ok(r.source.includes(`count={3}`));
  r = setAttr(PAGE, btn, "label", "a \"b\"");
  assert.ok(r.source.includes(`label={"a \\"b\\""}`));
  r = setAttr(PAGE, btn, "onClick", { code: "() => go()" });
  assert.ok(r.source.includes(`onClick={() => go()}`));
  r = setAttr(PAGE, btn, "disabled", false);
  assert.ok(r.source.includes(`disabled={false}`));
});

test("setAttr: a tag with one attribute per line gets the new one on its own line", () => {
  const src = `const A = () => <Hero\n  title="x"\n  lead="y"\n/>;`;
  const r = setAttr(src, parseJsx(src).roots[0], "size", "lg");
  assert.equal(r.source, `const A = () => <Hero\n  title="x"\n  lead="y"\n  size="lg"\n/>;`);
});

test("setText: plain text, escaped braces, a self-closing element gets a closing tag", () => {
  const d = parseJsx(PAGE), h1 = d.roots[1].items[0];
  assert.ok(setText(PAGE, h1, "Hoş geldin").source.includes(`<h1 class="title">Hoş geldin</h1>`));
  assert.ok(setText(PAGE, h1, "a {b}").source.includes(`<h1 class="title">{"a {b}"}</h1>`));
  const card = d.roots[1].items[3];
  assert.ok(setText(PAGE, card, "x").source.includes(`<Card title="Tek">x</Card>`));
});

test("insert: inside a multi-line parent on its own line with its indentation; before / after a sibling; into a self-closing one", () => {
  const d = parseJsx(PAGE), stack = d.roots[1];
  let r = insert(PAGE, stack, "inside", `<Button>Yeni</Button>`);
  assert.ok(r.source.includes(`    <Card title="Tek" />\n    <Button>Yeni</Button>\n  </Stack>`), r.source);
  assert.equal(r.source.slice(r.at, r.at + 8), "<Button>");
  r = insert(PAGE, stack, "first", `<p>ilk</p>`);
  assert.ok(r.source.includes(`<Stack gap="md">\n    <p>ilk</p>\n    {/* the hero */}`));
  r = insert(PAGE, stack.items[0], "before", `<p>önce</p>`);
  assert.ok(r.source.includes(`    <p>önce</p>\n    <h1 class="title">`));
  r = insert(PAGE, stack.items[0], "after", `<p>sonra</p>`);
  assert.ok(r.source.includes(`Merhaba</h1>\n    <p>sonra</p>\n`));
  assert.equal(r.source.slice(r.at, r.at + 3), "<p>");
  r = insert(PAGE, stack.items[3], "inside", `<b>x</b>`);
  assert.ok(r.source.includes(`<Card title="Tek">\n      <b>x</b>\n    </Card>`));
  // a multi-line snippet is indented as a block
  r = insert(PAGE, stack, "inside", `<Stack>\n  <Button>a</Button>\n</Stack>`);
  assert.ok(r.source.includes(`    <Stack>\n      <Button>a</Button>\n    </Stack>\n  </Stack>`));
});

test("insert into an inline parent stays inline; into an empty one opens lines", () => {
  const src = `const A = () => <p><b>a</b></p>;\nconst B = () => <div></div>;`;
  const d = parseJsx(src);
  assert.ok(insert(src, d.roots[0], "inside", "<i>b</i>").source.includes("<p><b>a</b><i>b</i></p>"));
  assert.ok(insert(src, d.roots[1], "inside", "<i>b</i>").source.includes("<div>\n  <i>b</i>\n</div>"));
});

test("remove, duplicate, move, wrap, unwrap", () => {
  const d = parseJsx(PAGE), stack = d.roots[1], h1 = stack.items[0], last = stack.items[3];
  let r = remove(PAGE, h1);
  assert.ok(!r.source.includes("Merhaba"));
  assert.ok(r.source.includes(`{/* the hero */}\n    <Button`), "the whole line goes");
  r = duplicate(PAGE, h1);
  assert.equal(r.source.split("Merhaba").length, 3);
  r = move(PAGE, last, h1, "before");
  assert.ok(r.source.indexOf(`<Card title="Tek" />`) < r.source.indexOf("Merhaba"));
  assert.equal(r.source.split(`<Card title="Tek" />`).length, 2, "moved, not copied");
  r = move(PAGE, stack, h1, "inside");
  assert.equal(r.source, PAGE, "an element never moves into itself");
  r = wrap(PAGE, h1, `Card title="x"`);
  assert.ok(r.source.includes(`    <Card title="x">\n      <h1 class="title">Merhaba</h1>\n    </Card>`));
  const w = parseJsx(r.source).roots[1].items[0];
  assert.equal(unwrap(r.source, w).source, PAGE);
  // a slot's only element: the attribute goes
  const s2 = `const A = () => <Nav actions={<Button>a</Button>} x="1" />;`;
  assert.equal(remove(s2, parseJsx(s2).roots[0].items[0]).source, `const A = () => <Nav x="1" />;`);
});

test("codeOf: an element's code without its indentation; indentUnit", () => {
  const d = parseJsx(PAGE);
  assert.equal(codeOf(PAGE, d.roots[1].items[0]), `<h1 class="title">Merhaba</h1>`);
  assert.equal(indentUnit(PAGE), "  ");
  assert.equal(indentUnit("a\n\tb"), "\t");
});

test("ensureImport: into the existing import, a new line after the last import, nothing twice", () => {
  let r = ensureImport(PAGE, ["Badge", "Button", "Card"], "march/ui");
  assert.ok(r.source.includes(`import { Button, Stack, Badge } from "march/ui";`));
  r = ensureImport(PAGE, ["Hero"], "march/landing");
  assert.ok(r.source.includes(`import { arrowRight } from "march/icons";\nimport { Hero } from "march/landing";\n`));
  assert.equal(r.added, `import { Hero } from "march/landing";\n`.length);
  r = ensureImport(PAGE, ["App"], "march/ui");
  assert.equal(r.source, PAGE, "a name the file declares is not imported");
  r = ensureImport(`export default () => <div />;`, ["Button"], "march/ui");
  assert.ok(r.source.startsWith(`import { Button } from "march/ui";\n`));
});

test("createDesignDoc: selection by path survives a hand edit; undo / redo; a hand edit ends the history", () => {
  const text = signal(PAGE);
  const d = createDesignDoc({ path: "/src/main.tsx", text, set: (t) => text.set(t) });
  const btn = d.doc().roots[1].items[1];
  d.select(btn);
  assert.equal(d.selected()[0].name, "Button");
  d.setAttr(btn, "variant", "primary");
  assert.ok(text().includes(`variant="primary"`));
  assert.equal(d.selected()[0].name, "Button", "still selected after the edit");
  assert.ok(d.canUndo());
  d.undo();
  assert.equal(text(), PAGE);
  assert.ok(d.canRedo());
  d.redo();
  assert.ok(text().includes(`variant="primary"`));
  // a hand edit above the button: the selection (by path) stays on it
  text.set(text().replace("const RE", "// typed by hand\nconst RE"));
  assert.equal(d.selected()[0].name, "Button");
  assert.equal(d.canUndo(), false, "the hand edit ended the designer's history");
  d.insert(d.doc().roots[1], "inside", `<Hero title="x" />`, { "march/landing": ["Hero"] });
  assert.ok(text().includes(`import { Hero } from "march/landing";`));
  assert.ok(text().includes(`    <Hero title="x" />\n  </Stack>`));
  assert.equal(d.selected()[0].name, "Hero", "the inserted element is selected");
  d.copy(); d.paste();
  assert.equal(text().split(`<Hero title="x" />`).length, 3);
  d.remove();
  assert.equal(text().split(`<Hero title="x" />`).length, 2);
  d.undo(); d.undo(); d.undo();
  assert.ok(!text().includes("Hero"));
});

test("propsFromTable: booleans, numbers, choices, nodes, functions, several names in one row", () => {
  const p = propsFromTable([
    ["`before`, `after`", "node", "—", "the two layers"],
    ["`value`", "number / accessor", "`50`", ""],
    ["`orientation`", "`horizontal` `vertical`", "`horizontal`", ""],
    ["`follow`", "boolean", "`false`", ""],
    ["`onChange`", "`(v) => void`", "—", ""],
    ["`label`", "string", "\"Before\"", ""],
    ["`grip`", "boolean / node", "`true`", ""],
  ]);
  assert.deepEqual(p.map((x) => [x.name, x.kind]), [["before", "node"], ["after", "node"], ["value", "number"], ["orientation", "enum"], ["follow", "boolean"], ["onChange", "function"], ["label", "string"], ["grip", "other"]]);
  assert.deepEqual(p.find((x) => x.name === "orientation").options, ["horizontal", "vertical"]);
  assert.equal(p.find((x) => x.name === "value").default, "50");
});

test("palette: imports of an item (every tag of its code), search in Turkish", () => {
  assert.deepEqual(importsOfItem({ name: "Features", category: "landing", from: "march/landing", code: `<SiteSection title="x"><FeatureGrid items={[]} /></SiteSection>`, imports: { "march/icons": ["zap"] } }),
    { "march/landing": ["SiteSection", "FeatureGrid"], "march/icons": ["zap"] });
  const items = [{ name: "Button", title: "Düğme", category: "actions", from: "march/ui" }, { name: "Stack", title: "Yığın", category: "layout", from: "march/ui" }];
  assert.deepEqual(searchPalette(items, "DÜĞ").map((x) => x.name), ["Button"]);
  assert.deepEqual(searchPalette(items, "layout").map((x) => x.name), ["Stack"]);
});

test("literalValue: strings, numbers, booleans, arrays and objects; code that would have to run is refused", () => {
  assert.deepEqual(literalValue(`{ label: "Kaydet", n: -1.5, ok: true, list: [1, 'a', null], "x-y": { z: undefined } }`),
    { ok: true, value: { label: "Kaydet", n: -1.5, ok: true, list: [1, "a", null], "x-y": { z: undefined } } });
  assert.deepEqual(literalValue(String.raw`"a\nb"`), { ok: true, value: "a\nb" });
  assert.deepEqual(literalValue("`düz`"), { ok: true, value: "düz" });
  for (const code of ["items", "f()", "() => 1", "[a]", "`${x}`", "{ a: b }", "1 + 2", "{...x}"]) assert.equal(literalValue(code).ok, false, code);
});
