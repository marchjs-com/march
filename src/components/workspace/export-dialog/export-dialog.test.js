import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const X = await import("./index.ts");
const { readXlsx } = await import("../import-wizard/xlsx.ts");
const { crc32 } = await import("./xlsx-write.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
setReducedMotion(true);
const tick = () => new Promise((r) => setTimeout(r, 0));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const key = (k) => new globalThis.KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true });

const ROWS = [{ id: 1, name: "Kalem, mavi", price: 12.5, tags: ["a", "b"] }, { id: 2, name: "=SUM(A1)", price: 3, tags: [] }];
const COLS = [{ key: "id", label: "No" }, { key: "name", label: "Name" }, { key: "price", label: "Price" }, { key: "tags", label: "Tags", on: false }];

test("ExportDialog: exportText — CSV formula-safe and quoted, decimal mark, TSV, JSON; crc32", () => {
  const csv = X.exportText(ROWS, COLS.slice(0, 3), { format: "csv", header: true, delimiter: ",", decimal: "." });
  assert.equal(csv, "No,Name,Price\r\n1,\"Kalem, mavi\",12.5\r\n2,'=SUM(A1),3");
  const semi = X.exportText(ROWS, COLS.slice(2, 3), { format: "csv", header: false, delimiter: ";", decimal: "," });
  assert.equal(semi, "12,5\r\n3");
  assert.equal(X.exportText(ROWS.slice(0, 1), COLS, { format: "tsv", header: false, delimiter: ",", decimal: "." }), "1\tKalem, mavi\t12.5\ta; b");
  assert.deepEqual(JSON.parse(X.exportText(ROWS.slice(0, 1), [{ key: "name" }, { key: "double", value: (r) => r.price * 2 }], { format: "json", header: true, delimiter: ",", decimal: "." })), [{ name: "Kalem, mavi", double: 25 }]);
  assert.equal(crc32(new TextEncoder().encode("123456789")), 0xcbf43926);
});

test("ExportDialog: exportFile writes CSV with a BOM and a real .xlsx", async () => {
  const s = { format: "csv", columns: [], scope: "all", filename: "urunler", header: true, delimiter: ",", decimal: "." };
  const csv = await X.exportFile(ROWS, COLS.slice(0, 2), s);
  assert.equal(csv.name, "urunler.csv");
  assert.ok(csv.data.startsWith("﻿No,Name"));
  const xlsx = await X.exportFile(ROWS, COLS.slice(0, 3), { ...s, format: "xlsx" });
  assert.equal(xlsx.name, "urunler.xlsx");
  assert.ok(xlsx.data instanceof Uint8Array);
  assert.deepEqual(await readXlsx(xlsx.data), [["No", "Name", "Price"], ["1", "Kalem, mavi", "12.5"], ["2", "=SUM(A1)", "3"]]);
});

test("ExportDialog: choices, scope, column ticks and order, preview, export through onExport", async () => {
  const open = signal(true), files = [];
  const m = mount(() => h(X.ExportDialog, {
    open, onClose: () => open.set(false), rows: ROWS, selected: [ROWS[1]], columns: COLS, download: false,
    defaults: { filename: "liste" }, onExport: (f) => { files.push(f); },
  }));
  await tick();
  const dlg = document.querySelector(".m-export");
  assert.ok(dlg, "the dialog is open");
  assert.match(dlg.textContent, /2 rows × 3 columns/);
  const items = () => [...dlg.querySelectorAll(".m-export-col")];
  assert.deepEqual(items().map((x) => x.dataset.key), ["id", "name", "price", "tags"]);
  assert.ok(items()[3].classList.contains("is-off"), "on: false starts unticked");
  assert.equal(items()[0].getAttribute("tabindex"), "0", "sortable makes the rows focusable");
  // keyboard reorder: lift "price", move it up twice, drop
  const price = items()[2];
  price.dispatchEvent(key(" ")); price.dispatchEvent(key("ArrowUp")); price.dispatchEvent(key("ArrowUp")); price.dispatchEvent(key(" "));
  await tick();
  assert.deepEqual(items().map((x) => x.dataset.key), ["price", "id", "name", "tags"]);
  assert.match(dlg.querySelector(".m-export-code").textContent, /^Price,No,Name/, "the preview follows the order");
  // the "Selected" scope
  const selBtn = [...dlg.querySelectorAll("button, [role=radio]")].find((b) => b.textContent === "Selected");
  assert.ok(selBtn, "the selected scope is offered");
  selBtn.click();
  await tick();
  assert.match(dlg.textContent, /1 rows × 3 columns/);
  dlg.querySelector(".m-export-go").click();
  await tick(); await tick();
  assert.equal(files.length, 1);
  assert.equal(files[0].name, "liste.csv");
  assert.equal(files[0].rows, 1);
  assert.deepEqual(files[0].settings.columns, ["price", "id", "name"]);
  assert.equal(open(), false, "closes after the export");
  m.dispose();
});

test("ExportDialog: own labels, formats, preview off, select none disables Download", async () => {
  const m = mount(() => h(X.ExportDialog, { open: true, onClose: () => {}, rows: ROWS, formats: ["json"], preview: false,
    labels: { title: "Dışa ver", export: "Kaydet", none: "Hiçbiri" } }));
  await tick();
  const dlg = document.querySelector(".m-export");
  assert.match(dlg.textContent, /Dışa ver/);
  assert.equal(dlg.querySelector(".m-export-code"), null);
  assert.equal(dlg.querySelectorAll(".m-export-col").length, 4, "columns from the first row's keys");
  [...dlg.querySelectorAll("button")].find((b) => b.textContent === "Hiçbiri").click();
  await tick();
  assert.ok(dlg.querySelector(".m-export-go").disabled);
  assert.equal(dlg.querySelector(".m-export-go").textContent.trim(), "Kaydet");
  m.dispose();
});
