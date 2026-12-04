import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render } = await import("../../../index.ts");
const { schema } = await import("../../../schema/index.ts");
const { BulkEditTable, parseTable, toTSV, parseCellNumber: parseNumber, parseCellDate: parseDate, parseCellBool: parseBool, series, coerceCell } = await import("./index.ts");

const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const key = (el, k, o = {}) => el.dispatchEvent(new Event("keydown", { bubbles: true, cancelable: true, key: k, ...o }));
const tick = () => new Promise((r) => setTimeout(r, 5));

const Product = schema({
  name: { type: "text", required: true, max: 20 },
  price: { type: "money", currency: "TRY", min: 0 },
  stock: "int",
  status: { type: "pick", options: [{ value: "draft", label: "Taslak" }, { value: "live", label: "Yayında" }] },
  launch: "date",
  featured: "bool",
});
const seed = () => [
  { name: "Kalem", price: 12.5, stock: 40, status: "live", launch: "2026-01-05", featured: true },
  { name: "Defter", price: 30, stock: 12, status: "draft", launch: "2026-02-01", featured: false },
  { name: "Silgi", price: 4, stock: 100, status: "live", launch: null, featured: false },
];

test("coerce: numbers in Turkish and English form, dates, yes / no, picks by label", () => {
  assert.equal(parseNumber("1.234,56", ","), 1234.56);
  assert.equal(parseNumber("1,234.56", ","), 1234.56);
  assert.equal(parseNumber("12,5", "."), 12.5);
  assert.equal(parseNumber("1.234", ","), 1234);
  assert.equal(parseNumber("1.234", "."), 1.234);
  assert.equal(parseNumber("₺1.250", ","), 1250);
  assert.equal(parseNumber("(12)", "."), -12);
  assert.equal(parseNumber("", "."), null);
  assert.ok(Number.isNaN(parseNumber("abc", ".")));
  assert.equal(parseDate("25.11.2026", "dmy"), "2026-11-25");
  assert.equal(parseDate("11/25/2026", "dmy"), "2026-11-25", "the 25 cannot be a month");
  assert.equal(parseDate("03/04/2026", "mdy"), "2026-03-04");
  assert.equal(parseDate("03/04/2026", "dmy"), "2026-04-03");
  assert.equal(parseDate("46000"), "2025-12-09");
  assert.equal(parseDate("31.02.2026"), "31.02.2026", "not a day: kept as text");
  assert.equal(parseBool("Evet"), true);
  assert.equal(parseBool("hayır"), false);
  assert.equal(parseBool("✓"), true);
  assert.equal(parseBool("belki"), "belki");
  const f = Product.field("status");
  assert.equal(coerceCell(f, "yayinda"), "live", "label match ignores case and accents");
  assert.equal(coerceCell(f, "draft"), "draft");
  assert.equal(coerceCell(Product.field("price"), "1.250,00", { decimal: "," }), 1250);
  assert.equal(coerceCell(Product.field("featured"), ""), false);
});

test("coerce: TSV and CSV tables, quoted cells, TSV out, series", () => {
  assert.deepEqual(parseTable("a\tb\r\nc\td\r\n"), [["a", "b"], ["c", "d"]]);
  assert.deepEqual(parseTable("\"x\ty\"\t\"say \"\"hi\"\"\"\n\"two\nlines\"\tz"), [["x\ty", "say \"hi\""], ["two\nlines", "z"]]);
  assert.deepEqual(parseTable("1,5"), [["1,5"]], "one line without a tab stays one cell");
  assert.deepEqual(parseTable("ad;fiyat\nKalem;12,5"), [["ad", "fiyat"], ["Kalem", "12,5"]]);
  assert.deepEqual(parseTable("a,b\nc,d", "tsv"), [["a,b"], ["c,d"]]);
  assert.equal(toTSV([["a", "b\tc"], ["d\"e", ""]]), "a\t\"b\tc\"\n\"d\"\"e\"\t");
  assert.deepEqual(series([1, 2], 3), [3, 4, 5]);
  assert.deepEqual(series(["2026-01-01", "2026-01-08"], 2), ["2026-01-15", "2026-01-22"]);
  assert.deepEqual(series(["a", "b"], 3), ["a", "b", "a"]);
  assert.deepEqual(series([5], 2), [5, 5]);
});

test("BulkEditTable: paste spreads and types cells, grows rows, marks errors; undo / redo; changes", async () => {
  let api;
  const changed = [];
  const m = mount(() => h(BulkEditTable, { schema: Product, rows: seed(), decimal: ",", dateOrder: "dmy", api: (a) => { api = a; }, onChange: (rows) => changed.push(rows.length), motion: false }));
  const grid = m.el.querySelector("[role=grid]");
  assert.ok(grid, "the DataGrid");
  assert.equal(m.el.querySelectorAll(".m-dg-th").length, 6, "schema columns");
  // paste a 3×3 block at row 1, column "price": the third line is a new row
  api.select(1, 1);
  api.paste("1.250,50\t7\tYayında\nabc\t3\tdraft\n9\t1\tTaslak");
  let rows = api.rows();
  assert.equal(rows.length, 4, "one row added");
  assert.equal(rows[1].price, 1250.5);
  assert.equal(rows[1].stock, 7);
  assert.equal(rows[1].status, "live");
  assert.equal(rows[2].price, "abc", "unreadable text kept");
  assert.equal(rows[3].status, "draft");
  assert.equal(api.errorCount(), 2, "row 2: price is text; row 3: new row without a name");
  assert.ok(m.el.querySelector(".m-bet-val.is-invalid"), "an error cell is marked");
  assert.match(m.el.querySelector(".m-bet-errors").textContent, /2 (rows have errors|satırda hata var)/);
  assert.ok(m.el.querySelector(".m-bet-val.is-changed"), "changed cells are marked");
  assert.equal(api.changes().added.length, 1);
  assert.deepEqual(api.changes().updated.map((u) => u.keys.sort()), [["price", "status", "stock"], ["price", "status", "stock"]]);
  // next error moves the cursor to the first error after it
  assert.equal(api.nextError(), true);
  assert.deepEqual(api.grid().cursor(), { r: 2, c: 1 });
  // undo takes the whole paste back as one step; redo brings it again
  await api.undo();
  rows = api.rows();
  assert.equal(rows.length, 3);
  assert.equal(rows[1].price, 30);
  assert.equal(api.errorCount(), 0);
  await api.redo();
  assert.equal(api.rows().length, 4);
  assert.ok(changed.length >= 3, "onChange after paste, undo and redo");
  m.dispose();
});

test("BulkEditTable: keyboard range, fill down, clear, copy, Tab, row commands", async () => {
  let api;
  const m = mount(() => h(BulkEditTable, { schema: Product, rows: seed(), api: (a) => { api = a; }, motion: false }));
  const grid = m.el.querySelector("[role=grid]");
  // Shift+Down twice from the first stock cell: a 3-row range; Ctrl+D copies its first row down
  api.select(0, 2);
  key(grid, "ArrowDown", { shiftKey: true });
  key(grid, "ArrowDown", { shiftKey: true });
  assert.equal(m.el.querySelectorAll(".m-bet-val.is-in-range").length, 3);
  key(grid, "d", { ctrlKey: true });
  assert.deepEqual(api.rows().map((r) => r.stock), [40, 40, 40]);
  // Ctrl+Z undoes it
  key(grid, "z", { ctrlKey: true });
  await tick();
  assert.deepEqual(api.rows().map((r) => r.stock), [40, 12, 100]);
  // copy the range as TSV, clear it with Delete
  api.select(0, 0, 1, 1);
  assert.match(await api.copy(), /^Kalem\t12[.,]5\nDefter\t30$/);
  key(grid, "Delete");
  assert.equal(api.rows()[0].name, "");
  assert.equal(api.rows()[1].price, null);
  assert.equal(api.errorCount(), 2, "names are required");
  key(grid, "z", { ctrlKey: true });
  await tick();
  // Tab moves along the row and wraps to the next one
  api.select(0, 5);
  key(grid, "Tab");
  assert.deepEqual(api.grid().cursor(), { r: 1, c: 0 });
  // add (blank, not validated), duplicate, delete
  api.addRow();
  assert.equal(api.rows().length, 3, "a blank new row is not a record yet");
  assert.equal(api.errorCount(), 0);
  api.select(0, 0);
  key(grid, "D", { ctrlKey: true, shiftKey: true });
  assert.equal(api.rows().length, 4);
  assert.equal(api.rows()[1].name, "Kalem");
  api.select(1, 0, 2, 0);
  await api.remove();
  assert.deepEqual(api.rows().map((r) => r.name), ["Kalem", "Silgi"]);
  assert.equal(api.changes().removed.length, 1, "Defter was deleted");
  m.dispose();
});

test("BulkEditTable: rows as a signal: own changes do not reload, a new array does; paste at the end appends", async () => {
  const { signal } = await import("../../../index.ts");
  let api;
  const data = signal(seed());
  const m = mount(() => h(BulkEditTable, { schema: Product, rows: data, api: (a) => { api = a; }, onChange: (rows) => data.set(rows), motion: false }));
  api.paste("Cetvel\t22", { r: 3, c: 0 });
  assert.equal(api.rows().length, 4, "appended");
  assert.equal(api.changes().added.length, 1, "the onChange round trip kept the change");
  await api.undo();
  assert.equal(api.rows().length, 3);
  data.set([]);
  assert.equal(api.rows().length, 0);
  data.set(seed().slice(0, 2));
  assert.equal(api.rows().length, 2, "a new array reloads");
  assert.equal(api.changes().added.length + api.changes().updated.length, 0);
  m.dispose();
});

test("BulkEditTable: save refuses errors, sends changes, rebases; labels, tools and empty state", async () => {
  let api;
  const saves = [];
  const m = mount(() => h(BulkEditTable, {
    schema: Product, rows: seed(), api: (a) => { api = a; }, motion: false, tools: { fill: false, duplicate: false },
    labels: { save: "Kaydet!", errors: (n) => `${n} hatalı` },
    onSave: (rows, ch) => { saves.push([rows.length, ch.updated.length, ch.added.length]); },
  }));
  const saveBtn = [...m.el.querySelectorAll(".m-bet-bar button")].find((b) => b.textContent.includes("Kaydet!"));
  assert.ok(saveBtn, "own label");
  assert.equal(saveBtn.disabled, true, "nothing changed yet");
  assert.equal([...m.el.querySelectorAll(".m-bet-bar button")].some((b) => /Fill down|Duplicate/.test(b.textContent)), false, "tools turned off");
  api.select(0, 1);
  api.paste("-5");
  assert.match(m.el.querySelector(".m-bet-errors").textContent, /1 hatalı/);
  assert.equal(await api.save(), false, "min 0");
  assert.equal(saves.length, 0);
  api.paste("15");
  assert.equal(await api.save(), true);
  assert.deepEqual(saves, [[1, 1, 0]]);
  assert.equal(api.changes().updated.length, 0, "saved values are the new base");
  assert.equal(m.el.querySelector(".m-bet-val.is-changed"), null);
  m.dispose();
  const e = mount(() => h(BulkEditTable, { schema: Product, rows: [], tools: false, labels: { empty: "Boş" } }));
  assert.equal(e.el.querySelector(".m-bet-bar"), null);
  assert.match(e.el.querySelector(".m-bet-empty").textContent, /Boş/);
  e.dispose();
});
