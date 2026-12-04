import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom, Event } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
// numbers and texts are Turkish: pin the language (CI runs in English)
const { locale } = await import("../../../core/i18n.ts");
locale.set("tr");
const { h, render, signal } = await import("../../../index.ts");
const { Spreadsheet } = await import("./index.ts");
const { createCollab, memoryRoom } = await import("../../../collab/index.ts");

const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const key = (el, k, o = {}) => el.dispatchEvent(new Event("keydown", { bubbles: true, cancelable: true, key: k, ...o }));
const tick = () => new Promise((r) => setTimeout(r, 0));
const cells = {
  A1: { v: "Gider", s: { b: true } }, B1: { v: "Tutar", s: { b: true } },
  A2: { v: "Kira" }, B2: { v: 18000 },
  A3: { v: "Market" }, B3: { v: 6400.5 },
  A4: { v: "Toplam" }, B4: { f: "SUM(B2:B3)", s: { fmt: "currency" } },
};
const shown = (el, a) => el.querySelector(`.m-ss-v[data-a="${a}"]`)?.textContent;

test("Spreadsheet: values, formulas and formats on DataGrid; api set recalculates", async () => {
  const out = signal(cells);
  let api;
  const m = mount(() => h(Spreadsheet, { cells: out, rows: 20, cols: 6, motion: false, api: (a) => { api = a; } }));
  await tick();
  assert.equal(shown(m.el, "A2"), "Kira");
  assert.equal(shown(m.el, "B3"), "6400,5", "Turkish decimal comma");
  assert.match(shown(m.el, "B4"), /24\.400,50/);
  assert.ok(m.el.querySelector('.m-ss-v[data-a="A1"]').classList.contains("is-b"));
  assert.equal(m.el.querySelectorAll(".m-dg-th").length >= 6, true, "column letters");
  api.set({ B2: "20.000" });
  assert.equal(api.value("B2"), 20000, "typed with a thousands dot");
  assert.equal(api.value("B4"), 26400.5);
  assert.equal(out().B2.v, 20000, "bind:cells gets the new cells");
  api.set({ C1: "=B4*2", C2: "=C1/0", C3: "=C3+1" });
  assert.equal(api.value("C1"), 52801);
  assert.equal(api.text("C2"), "#DIV/0!");
  assert.equal(api.text("C3"), "#CYCLE!");
  api.undo();
  await tick();
  assert.equal(api.value("C1"), null);
  m.dispose();
});

test("Spreadsheet: keys move and extend the selection, typing edits, Enter commits and moves down", async () => {
  let api, picked = "";
  const m = mount(() => h(Spreadsheet, { cells, rows: 20, cols: 6, motion: false, onSelect: (r) => { picked = r; }, api: (a) => { api = a; } }));
  await tick();
  const grid = m.el.querySelector(".m-dg-scroll");
  api.select("B2");
  key(grid, "ArrowDown");
  assert.equal(api.selection(), "B3");
  key(grid, "ArrowRight", { shiftKey: true });
  key(grid, "ArrowDown", { shiftKey: true });
  assert.equal(api.selection(), "B3:C4");
  assert.equal(picked, "B3:C4");
  assert.match(m.el.querySelector(".m-ss-status").textContent, /Toplam/);
  key(grid, "Escape");
  assert.equal(api.selection(), "C4");
  key(grid, "7");
  const input = m.el.querySelector(".m-ss-editor input");
  assert.ok(m.el.querySelector(".m-ss.is-editing"));
  input.value = "=B4+1";
  input.dispatchEvent(new Event("input", { bubbles: true }));
  key(input, "Enter");
  assert.equal(api.value("C4"), 24401.5);
  assert.equal(api.selection(), "C5", "Enter moves down");
  key(grid, "Delete");
  api.select("C4");
  key(grid, "Delete");
  assert.equal(api.value("C4"), null);
  key(grid, "b", { ctrlKey: true });
  assert.equal(api.cells().C4?.s?.b, true);
  m.dispose();
});

test("Spreadsheet: copy text, readonly, labels", async () => {
  let api;
  const m = mount(() => h(Spreadsheet, { cells, rows: 10, cols: 4, readonly: true, motion: false, labels: { sheet: "Bütçe", nameBox: "Adres" }, api: (a) => { api = a; } }));
  await tick();
  api.select("A1:B2");
  assert.equal(api.copyText(), "Gider\tTutar\r\nKira\t18000");
  assert.ok(m.el.querySelector(".m-ss.is-readonly"));
  api.set({ A1: "değişmez" });
  assert.equal(api.value("A1"), "Gider", "read only");
  assert.equal(m.el.querySelector(".m-dg-scroll").getAttribute("aria-label"), "Bütçe");
  assert.ok(m.el.querySelector('.m-ss-fx [aria-label="Adres"]'), "the name box is named by labels");
  m.dispose();
});

test("Spreadsheet: two people on one sheet through march/collab", async () => {
  const room = memoryRoom();
  const a = createCollab({ actor: "A", name: "Ada", base: { cells: {} }, transport: room.join() });
  const b = createCollab({ actor: "B", name: "Can", base: { cells: {} }, transport: room.join() });
  let one, two;
  const m = mount(() => [
    h(Spreadsheet, { cells, collab: a, rows: 10, cols: 4, motion: false, api: (x) => { one = x; } }),
    h(Spreadsheet, { collab: b, rows: 10, cols: 4, motion: false, api: (x) => { two = x; } }),
  ]);
  await tick(); await tick();
  assert.equal(two.text("A2"), "Kira", "the second gets the first one's cells");
  two.set({ B2: 1000 });
  await tick();
  assert.equal(one.value("B4"), 7400.5, "the formula recalculates on the other side");
  two.select("A3");
  await tick();
  assert.deepEqual(a.peers().map((p) => [p.name, p.selection]), [["Can", ["A3"]]]);
  assert.ok(m.el.querySelector(".m-ss-peer"), "the other person's selection is drawn");
  one.undo();
  await tick();
  assert.equal(two.value("B2"), 1000, "undo takes back only one's own edits");
  m.dispose();
});

// Rule "data changes animate": a recalculated value ticks, the frame glides to a new range; motion={false} does neither
test("Spreadsheet: changed values tick and the frame glides through the motion hook; motion off is still", async () => {
  const seen = [];
  let api, still;
  const m = mount(() => [
    h(Spreadsheet, { cells, rows: 10, cols: 4, motion: (el, kind) => { seen.push(`${kind}:${el.dataset?.a ?? ""}`); }, api: (a) => { api = a; } }),
    h(Spreadsheet, { cells, rows: 10, cols: 4, motion: false, api: (a) => { still = a; } }),
  ]);
  await tick();
  api.set({ B2: 100 });
  await tick();
  assert.ok(seen.includes("tick:B2") && seen.includes("tick:B4"), `the edited cell and its dependent tick (${seen.join(", ")})`);
  api.select("C3");
  assert.ok(seen.some((s) => s.startsWith("frame:")), "the frame glides");
  still.set({ B2: 100 });
  await tick();
  assert.equal(still.value("B4"), 6500.5);
  m.dispose();
});
