import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { schema } = await import("../../../schema/index.ts");
const W = await import("./index.ts");
const { readXlsx, columnIndex, sheetRows } = await import("./xlsx.ts");
const { writeXlsx } = await import("../export-dialog/xlsx-write.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
setReducedMotion(true);
const tick = () => new Promise((r) => setTimeout(r, 0));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const Contact = schema({
  name: { type: "text", label: "Name", required: true },
  email: { type: "email", label: "E-mail", required: true },
  age: { type: "int", label: "Age", min: 0 },
});

test("ImportWizard: pure helpers — separator, header guess, auto matching, typed records", () => {
  assert.equal(W.detectSeparator("a;b\n1;2"), ";");
  assert.equal(W.detectSeparator("a\tb"), "\t");
  assert.equal(W.detectSeparator("a,b\n1,2"), ",");
  const f = Contact.fields;
  assert.equal(W.matchScore("E-Mail", f[1]), 1, "folded label");
  assert.ok(W.matchScore("Nmae", f[0]) > 0.5, "near spelling");
  assert.deepEqual(W.autoMap(["Full name", "e mail", "Age (years)", "Notes"], f), ["name", "email", "age", null]);
  assert.equal(W.guessHeader([["Name", "Age"], ["Ada", "36"]], f), true);
  assert.equal(W.guessHeader([["Ada", "36"], ["Lin", "40"]], f), false);
  assert.equal(W.guessHeader([["city", "pop"], ["Izmir", "4,4"]], []), true, "no numbers above numbers");
  const recs = W.rowsToRecords([["Ada", "ada@x.io", "36"], ["Lin", "nope", "x"]], ["name", "email", "age"], Contact);
  assert.equal(recs[0].age, 36);
  assert.equal(Contact.validate(recs[0]).ok, true);
  assert.equal(Contact.validate(recs[1]).ok, false);
});

test("ImportWizard: the Excel reader reads a stored workbook; column letters; gaps filled", async () => {
  const rows = await readXlsx(writeXlsx([["Name", "Age"], ["Ayşe & Can", 31]], { header: true }));
  assert.deepEqual(rows, [["Name", "Age"], ["Ayşe & Can", "31"]]);
  assert.equal(columnIndex("A1"), 0);
  assert.equal(columnIndex("AB12"), 27);
  assert.deepEqual(sheetRows(`<row r="1"><c r="C1" t="inlineStr"><is><t>x</t></is></c></row><row r="2"><c r="A2"><v>1</v></c></row>`, []), [["", "", "x"], ["1", "", ""]]);
});

test("ImportWizard: paste → matched columns → review → import with progress and a summary", async () => {
  const got = [], done = [];
  const m = mount(() => h(W.ImportWizard, {
    schema: Contact,
    onImport: async (rows, ctx) => { ctx.onProgress(1, 2); got.push(rows, ctx.skipped); },
    onDone: (a, s) => done.push(a, s),
  }));
  const root = m.el.querySelector(".m-import");
  const next = () => root.querySelector(".m-import-next");
  assert.equal(root.querySelector(".m-import-title").textContent, "Upload");
  assert.ok(next().disabled, "nothing read yet");
  const ta = root.querySelector("textarea");
  ta.value = "Name;E-mail;Age\nAda;ada@x.io;36\nLin;lin@x.io;40\nBad;not-an-email;3";
  ta.dispatchEvent(new globalThis.Event("input", { bubbles: true }));
  await tick();
  assert.match(root.querySelector(".m-import-stat").textContent, /3 rows · 3 columns · semicolon/);
  assert.equal(root.querySelector("[role=switch]").getAttribute("aria-checked"), "true", "header row found");
  next().click();
  await tick();
  assert.equal(root.querySelector(".m-import-title").textContent, "Match columns");
  const selects = root.querySelectorAll(".m-import-select");
  assert.equal(selects.length, 3);
  assert.equal(root.querySelectorAll(".m-import-map-row.is-skipped").length, 0, "all matched by name");
  next().click();
  await tick();
  assert.equal(root.querySelector(".m-import-title").textContent, "Review");
  assert.match(root.textContent, /1 rows have errors/);
  next().click();
  await tick();
  assert.match(root.querySelector(".m-import-summary").textContent, /2 rows are ready; 1 with errors will be skipped/);
  root.querySelector(".m-import-go").click();
  await tick(); await tick();
  assert.equal(got[0].length, 2);
  assert.equal(got[0][1].age, 40);
  assert.equal(got[1], 1);
  assert.deepEqual(done, [2, 1]);
  assert.match(root.textContent, /2 rows imported, 1 skipped/);
  root.querySelector(".m-import-again").click();
  await tick();
  assert.equal(root.querySelector(".m-import-title").textContent, "Upload");
  m.dispose();
});

test("ImportWizard: required field without a column blocks Next; own labels; bind:step; skipped column", async () => {
  const step = signal("upload");
  const m = mount(() => h(W.ImportWizard, {
    schema: Contact, onImport: () => {}, header: true, paste: true,
    step, setStep: (s) => step.set(s),
    labels: { steps: { upload: "Dosya" }, next: "İleri", skip: "Atla" },
  }));
  const root = m.el.querySelector(".m-import");
  assert.equal(root.querySelector(".m-import-title").textContent, "Dosya");
  assert.equal(root.querySelector(".m-import-next").textContent, "İleri");
  const ta = root.querySelector("textarea");
  ta.value = "Name,Phone\nAda,555";
  ta.dispatchEvent(new globalThis.Event("input", { bubbles: true }));
  await tick();
  root.querySelector(".m-import-next").click();
  await tick();
  assert.equal(step(), "map", "bind:step written");
  assert.equal(root.querySelectorAll(".m-import-map-row.is-skipped").length, 1, "Phone has no field");
  assert.match(root.querySelector(".m-import-alert").textContent, /Required fields without a column: E-mail/);
  assert.ok(root.querySelector(".m-import-next").disabled);
  assert.equal(root.querySelector(".m-import-select option").textContent, "Atla");
  m.dispose();
  // data: rows given by the app are read as if pasted, and again when they change
  const data = signal("Name\tE-mail\nAda\tada@x.io");
  const m3 = mount(() => h(W.ImportWizard, { schema: Contact, onImport: () => {}, data }));
  await tick();
  assert.match(m3.el.querySelector(".m-import-stat").textContent, /1 rows · 2 columns · tab/);
  data.set([["Name"], ["Ada"], ["Lin"]]);
  await tick();
  assert.match(m3.el.querySelector(".m-import-stat").textContent, /2 rows · 1 columns/);
  m3.dispose();
  // controlled: render again at the map step
  const m2 = mount(() => h(W.ImportWizard, { schema: Contact, onImport: () => {}, step: "map", labels: { skip: "Atla" } }));
  assert.equal(m2.el.querySelector(".m-import-title").textContent, "Match columns");
  m2.dispose();
});
