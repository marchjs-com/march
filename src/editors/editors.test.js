// march/editors: the registry (match, priority, fall-through, `</>` toggle, new-file entries), the document model
// (undo / redo, outside edits read again), stable JSON, and march.editor/1 form editors (rows, defaults, hadi adapter).
import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../testing/dom.ts";

const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal, flush } = await import("../index.ts");
const { createAppKit } = await import("../components/composite/app-ui/kit.ts");
const E = await import("./index.ts");
const F = await import("./form.ts");
const tick = () => new Promise((r) => setTimeout(r, 0));
const fileOf = (path, text) => { const s = signal(text); return { path, text: () => s(), set: (v) => s.set(v), s }; };
/** Polls `test` (flushing effects between tries) until it returns something truthy; fails after `ms`. */
const until = async (test, ms = 5000, what = "the editor") => {
  const end = Date.now() + ms;
  for (;;) { flush?.(); const v = test(); if (v) return v; if (Date.now() > end) assert.fail(`${what} did not appear within ${ms} ms`); await new Promise((r) => setTimeout(r, 10)); }
};
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };

test("matcher: suffixes (case-insensitive, not the bare suffix), exact names, patterns, tests", () => {
  const m = E.matcher({ suffix: [".theme.json"], names: [".env"], regex: "\\.srt$" });
  assert.ok(m("/a/x.theme.json") && m("/A/X.THEME.JSON") && m("/.env") && m("/sub/.env") && m("/c/s.srt"));
  assert.ok(!m("/.theme.json") && !m("/x.json") && !m("/x.env"));
  assert.ok(E.matcher(/\.vtt$/)("/a.vtt") && E.matcher((p) => p === "/x")("/x"));
});

test("stableJson: two spaces, short plain lists on one line, key order, final newline, same value same text", () => {
  const v = { b: 1, a: { list: [1, 2, 3], deep: [{ x: 1 }] }, gone: undefined };
  const s = E.stableJson(v);
  assert.equal(s, '{\n  "b": 1,\n  "a": {\n    "list": [1, 2, 3],\n    "deep": [\n      {\n        "x": 1\n      }\n    ]\n  }\n}\n');
  assert.equal(E.stableJson(JSON.parse(s)), s);
  assert.ok(E.stableJson({ b: 1, a: 2 }, { order: ["a"] }).startsWith('{\n  "a"'));
  assert.ok(E.stableJson({ l: Array.from({ length: 40 }, (_, i) => `item-${i}`) }).includes('[\n    "item-0",'), "long lists wrap");
});

test("kit: types by priority, a null mount passes the file on, skip leaves a type out, plain text when none", () => {
  const kit = createAppKit([]);
  kit.add({ id: "p", activate(ctx) {
    ctx.fileType({ id: "code", match: /\.json$/, mount: (f) => `code:${f.path}` });
    ctx.fileType({ id: "picky", priority: 30, match: /\.json$/, mount: (f) => (f.text().startsWith("{") ? "picky" : null) });
  } });
  assert.deepEqual(kit.typesOf("/a.json").map((t) => t.id), ["picky", "code"]);
  assert.equal(kit.mount({ path: "/a.json", text: () => "{}" }), "picky");
  assert.equal(kit.mount({ path: "/a.json", text: () => "[]" }), "code:/a.json", "fall-through");
  assert.equal(kit.mount({ path: "/a.json", text: () => "{}" }, { skip: ["picky"] }), "code:/a.json");
  assert.equal(kit.mount({ path: "/a.txt", text: () => "" }), null);
  kit.dispose();
});

test("editorsPlugin: lazy editor in a frame with the `</>` toggle to the text view and back; new-file entries; removal", async () => {
  let loads = 0;
  const spec = E.defineFileType({
    id: "demo", title: "Demo", match: { suffix: [".demo.json"] }, load: async () => { loads++; return { Body: (f) => h("p", { class: "demo-body" }, () => f.text()) }; },
    mount: (f, m) => m.Body(f), newFile: [{ title: "Demo", name: "a.demo.json", text: () => "{}\n" }],
  });
  const kit = createAppKit([]);
  kit.add({ id: "code", activate(ctx) { ctx.fileType({ id: "code", match: /\.json$/, mount: (f) => h("pre", { class: "code-view" }, () => f.text()) }); } });
  kit.add(E.editorsPlugin([spec]));
  const file = fileOf("/x.demo.json", '{"a":1}');
  const { el, dispose } = mount(() => kit.mount(file));
  try {
  assert.ok(el.querySelector(".m-ed-loading"), "loading first");
  await until(() => el.querySelector(".demo-body"), 5000, "the demo editor");
  assert.equal(loads, 1);
  assert.equal(el.querySelector(".demo-body")?.textContent, '{"a":1}');
  const raw = el.querySelector(".m-ed-raw");
  assert.ok(raw, "the </> button");
  raw.click(); flush?.();
  assert.ok(el.querySelector(".code-view"), "text view = the next type (code editor)");
  assert.ok(!el.querySelector(".demo-body"));
  assert.equal(raw.getAttribute("aria-pressed"), "true");
  raw.click(); flush?.();
  assert.ok(el.querySelector(".demo-body"));
  const svc = kit.service("editors");
  assert.deepEqual(svc.newFiles().map((n) => [n.type, n.name]), [["demo", "a.demo.json"]]);
  } finally { dispose(); }
  kit.remove("march.editors");
  assert.deepEqual(kit.typesOf("/x.demo.json").map((t) => t.id), ["code"], "everything it registered is gone");
  kit.dispose();
});

test("editorsPlugin: a type whose mount returns null shows the text view with the reason", async () => {
  const kit = createAppKit([]);
  kit.add({ id: "code", activate(ctx) { ctx.fileType({ id: "code", match: /\.json$/, mount: () => h("pre", { class: "code-view" }, "text") }); } });
  kit.add(E.editorsPlugin([E.defineFileType({ id: "never", title: "Never", match: { suffix: [".n.json"] }, invalid: "Not mine", mount: () => null })]));
  const { el, dispose } = mount(() => kit.mount(fileOf("/a.n.json", "{}")));
  try {
    await until(() => el.querySelector(".code-view"), 5000, "the text view");
    assert.match(el.textContent, /Not mine/);
  } finally { dispose(); kit.dispose(); }
});

test("createEditorDoc: value, undo / redo, merged typing, outside edits read again, broken text keeps the last value", () => {
  const file = fileOf("/a.json", '{"n":1}');
  let doc;
  const { dispose } = mount(() => { doc = E.createEditorDoc(file, E.jsonFormat()); return null; });
  assert.deepEqual(doc.value(), { n: 1 });
  doc.set({ n: 2 });
  assert.equal(file.text(), '{\n  "n": 2\n}\n');
  doc.set({ n: 3 }, { merge: "n" }); doc.set({ n: 4 }, { merge: "n" });
  assert.ok(doc.changed());
  doc.undo(); flush?.();
  assert.deepEqual(doc.value(), { n: 2 }, "the merged steps undo together");
  doc.redo();
  assert.deepEqual(doc.value(), { n: 4 });
  file.s.set('{"n": 9}'); flush?.();
  assert.deepEqual(doc.value(), { n: 9 }, "an outside edit is read");
  file.s.set('{"n": '); flush?.();
  assert.ok(doc.error());
  assert.deepEqual(doc.value(), { n: 9 }, "the last valid value stays");
  dispose();
});

const DEF = {
  format: "march.editor/1", title: "SEO", "x-tr": "Arama", match: { suffix: [".seo.json"] },
  schema: { type: "object", required: ["title"], properties: {
    title: { type: "string", title: "Title", "x-tr": "Başlık", default: "Home", maxLength: 60 },
    kind: { type: "string", enum: ["page", "post"], default: "page" },
    color: { type: "string", format: "color", default: "#f2801f" },
    social: { type: "object", title: "Social", properties: { image: { type: "string", widget: "asset" }, card: { type: "boolean", default: true } } },
    links: { type: "array", items: { type: "object", properties: { href: { type: "string" } } } },
    tags: { type: "array", items: { type: "string" } },
    easing: { type: "string", widget: "curve" },
  } },
  ui: { order: ["kind", "title"] },
};

test("form: definitions are checked, hadi.editor/1 is adapted, defaults make the starter file", () => {
  assert.equal(F.readEditorDef(DEF).errors.length, 0);
  assert.ok(F.readEditorDef({ format: "x", title: "", schema: {} }).errors.length >= 2);
  assert.ok(F.readEditorDef("{ nope").errors.length === 1);
  const hadi = F.readEditorDef({ format: "hadi.editor/1", title: "Ayar", suffix: ".ayar.json", schema: { type: "object", properties: { heading: { type: "string", title: "Başlık", default: "x" } } } });
  assert.equal(hadi.def.format, "march.editor/1");
  assert.deepEqual(hadi.def.match, { suffix: [".ayar.json"] });
  assert.equal(hadi.def.schema.properties.heading["x-tr"], "Başlık");
  assert.deepEqual(F.defaultsOf(DEF.schema), { title: "Home", kind: "page", color: "#f2801f", social: { card: true }, links: [], tags: [] });
});

test("form: widgets are guessed from the schema or named; nested objects are groups with dotted keys", () => {
  const rows = F.rowsOf(DEF);
  assert.deepEqual(rows.map((r) => r.key), ["kind", "title", "color", "social.image", "social.card", "links", "tags", "easing"]);
  const by = Object.fromEntries(rows.map((r) => [r.key, r]));
  assert.equal(by.kind.type, "segmented");
  assert.equal(by.color.type, "color");
  assert.equal(by["social.card"].type, "switch");
  assert.equal(by["social.card"].group, "Social");
  assert.equal(typeof by.links.control, "function", "a list of objects");
  assert.equal(by.easing.control, F.WIDGETS.curve);
  assert.ok(["Required", "Zorunlu"].includes(by.title.validate("")));
  assert.match(by.title.validate("x".repeat(61)) ?? "", /60/);
  assert.equal(F.widgetOf({ type: "integer", minimum: 0, maximum: 10 }), "slider");
  assert.equal(F.widgetOf({ type: "string", format: "date" }), "date");
  assert.equal(F.widgetOf({ type: "object", additionalProperties: { type: "string" } }), "map");
});

test("form: a .seo.json file edits through the form; the file stays stable JSON in schema order", async () => {
  const type = F.editorJsonType(F.readEditorDef(DEF).def);
  assert.equal(type.newFile[0].name, "new.seo.json");
  assert.deepEqual(JSON.parse(type.newFile[0].text()), F.defaultsOf(DEF.schema));
  const kit = createAppKit([]);
  kit.add(E.editorsPlugin([type]));
  const file = fileOf("/site.seo.json", '{"title":"Hi","kind":"post"}');
  const { el, dispose } = mount(() => kit.mount(file));
  try {
    // the form loads its chunk (and its widgets) first: wait for the field, fail fast if it never comes
    const input = await until(() => [...el.querySelectorAll("input")].find((i) => i.value === "Hi"), 5000, "the title field with the file's value");
    input.value = "Hello"; input.dispatchEvent(new Event("input", { bubbles: true })); flush?.();
    assert.deepEqual(JSON.parse(file.text()), { title: "Hello", kind: "post" });
    assert.ok(file.text().indexOf('"kind"') < file.text().indexOf('"title"'), "ui.order first");
  } finally { dispose(); kit.dispose(); }
});

test("form: the project's own *.editor.json files become file types while they parse", () => {
  const src = signal({ "/editors/seo.editor.json": JSON.stringify(DEF), "/bad.editor.json": "{" });
  const list = F.projectEditorTypes(() => src());
  assert.deepEqual(list().map((t) => t.id), ["project.editors-seo-editor-json"]);
  const first = list()[0];
  assert.equal(list()[0], first, "cached while the text is the same");
  src.set({});
  assert.equal(list().length, 0);
});
