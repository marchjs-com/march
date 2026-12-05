import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { FilePreview, fileKind, codeLang, splitCsv } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
locale.set("en");
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const until = async (fn, ms = 1000) => { const end = Date.now() + ms; while (!fn()) { if (Date.now() > end) throw new Error("timeout"); await tick(5); } };

test("fileKind / codeLang / splitCsv", () => {
  assert.equal(fileKind({ name: "a.PNG" }), "image");
  assert.equal(fileKind({ name: "x", type: "application/pdf" }), "pdf");
  assert.equal(fileKind({ name: "data.xlsx" }), "archive");
  assert.equal(fileKind({ name: "a", folder: true }), "folder");
  assert.equal(codeLang("app.tsx"), "tsx");
  assert.deepEqual(splitCsv('a,b\n"x, y","say ""hi"""\n1,2'), [["a", "b"], ["x, y", 'say "hi"'], ["1", "2"]]);
  assert.deepEqual(splitCsv("a\tb\n1\t2"), [["a", "b"], ["1", "2"]]);
});

test("FilePreview: head with name, size, type; text in CodeView; JSON as a tree; CSV as a table", async () => {
  const file = signal({ name: "notes.ts", text: "const a = 1;\n" });
  const m = mount(() => h(FilePreview, { get file() { return file(); } }));
  await until(() => m.el.querySelector(".m-fp-text"));
  assert.equal(m.el.querySelector(".m-fp-name").textContent, "notes.ts");
  assert.ok(m.el.querySelector(".m-fp-meta").textContent.includes("13 B"));
  assert.ok(m.el.querySelector(".m-fp-text").textContent.includes("const a = 1;"));
  file.set({ name: "data.json", text: '{"alpha":{"b":[1,2]}}' });
  await until(() => m.el.querySelector(".m-fp-json"));
  assert.ok(m.el.querySelector(".m-fp-json").textContent.includes("alpha"));
  file.set({ name: "t.csv", text: "name,age\nAda,36\nAlan,41\n" });
  await until(() => m.el.querySelector("[role=table]"));
  assert.equal(m.el.querySelectorAll("[role=columnheader]").length, 2);
  assert.equal(m.el.querySelectorAll("[role=row]").length, 3);
  m.dispose();
});

test("FilePreview: unknown bytes in hex; own previewer first; no file; header off", async () => {
  const m = mount(() => h(FilePreview, { file: { name: "blob.bin", bytes: new Uint8Array([0, 65, 66, 255]) } }));
  await until(() => m.el.querySelector(".m-fp-hex"));
  assert.ok(m.el.querySelector(".m-fp-hex").textContent.includes("00 41 42 ff"));
  m.dispose();
  const own = mount(() => h(FilePreview, { header: false, file: { name: "route.gpx", text: "<gpx/>" },
    previewers: [{ match: (f) => f.name.endsWith(".gpx"), render: async (f, ctx) => h("p", { class: "mine" }, `${ctx.kind}:${await ctx.text()}`) }] }));
  await until(() => own.el.querySelector(".mine"));
  assert.equal(own.el.querySelector(".mine").textContent, "other:<gpx/>");
  assert.equal(own.el.querySelector(".m-fp-head"), null);
  own.dispose();
  const none = mount(() => h(FilePreview, { file: null }));
  await tick();
  assert.ok(none.el.textContent.includes("No file"));
  none.dispose();
});
