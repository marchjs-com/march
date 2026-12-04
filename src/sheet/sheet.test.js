import { test } from "node:test";
import assert from "node:assert/strict";
const S = await import("./index.ts");

test("sheet addresses: letters, A1, absolute parts, ranges", () => {
  assert.equal(S.colName(0), "A");
  assert.equal(S.colName(25), "Z");
  assert.equal(S.colName(26), "AA");
  assert.equal(S.colIndex("AB"), 27);
  assert.deepEqual(S.parseRef("$B$3"), { r: 2, c: 1, absCol: true, absRow: true });
  assert.equal(S.parseRef("3B"), null);
  assert.deepEqual(S.parseRange("B5:A1"), { r1: 0, c1: 0, r2: 4, c2: 1 });
  assert.equal(S.rangeText({ r1: 0, c1: 0, r2: 4, c2: 1 }), "A1:B5");
});

test("sheet formula: tokens, precedence, functions, errors", () => {
  assert.deepEqual(S.tokenize("=SUM(A1:B2)*2").map((t) => t.kind), ["name", "lp", "ref", "colon", "ref", "rp", "op", "num"]);
  assert.equal(S.tokenize("LOG10(1)")[0].kind, "name");
  const e = S.createEngine();
  e.load({ A1: { v: 2 }, A2: { v: 3 }, A3: { f: "=A1+A2*2^2" }, A4: { f: "-2^2" }, A5: { f: "50%*A2" }, A6: { f: "\"a\"&\"b\"&A1" } });
  assert.equal(e.value("A3"), 14);
  assert.equal(e.value("A4"), 4);
  assert.equal(e.value("A5"), 1.5);
  assert.equal(e.value("A6"), "ab2");
  e.setMany([["B1", { f: "SUM(A1:A2)" }], ["B2", { f: "AVERAGE(A1:A2)" }], ["B3", { f: "MIN(A1:A2)+MAX(A1:A2)" }], ["B4", { f: "COUNT(A1:A6)" }], ["B5", { f: "COUNTA(A1:A6)" }],
    ["B6", { f: "IF(A1>1;\"big\";\"small\")" }], ["B7", { f: "AND(TRUE,A1=2)" }], ["B8", { f: "OR(FALSE,NOT(TRUE))" }], ["B9", { f: "ROUND(2.345,2)" }], ["B10", { f: "ABS(-4)" }],
    ["B11", { f: "CONCAT(\"x\",A1:A2)" }], ["B12", { f: "LEN(\"hello\")" }], ["B13", { f: "UPPER(\"abc\")" }], ["B14", { f: "LOWER(\"ABC\")" }], ["B15", { f: "TODAY()" }]]);
  assert.deepEqual(["B1", "B2", "B3", "B4", "B5", "B6", "B7", "B8", "B9", "B10", "B11", "B12", "B13", "B14"].map((a) => e.value(a)),
    [5, 2.5, 5, 5, 6, "big", true, false, 2.35, 4, "x23", 5, "ABC", "abc"]);
  assert.ok(typeof e.value("B15") === "number" && e.value("B15") > 46000);
  e.setMany([["C1", { f: "1/0" }], ["C2", { f: "NOPE(1)" }], ["C3", { f: "\"a\"+1" }], ["C4", { f: "#REF!+1" }], ["C5", { f: "C1+1" }], ["C6", { f: "IFERROR(C1,0)" }], ["C7", { f: "SUM(" }]]);
  assert.deepEqual(["C1", "C2", "C3", "C4", "C5", "C6"].map((a) => { const v = e.value(a); return S.isError(v) ? v.error : v; }), ["#DIV/0!", "#NAME?", "#VALUE!", "#REF!", "#DIV/0!", 0]);
  assert.ok(S.isError(e.value("C7")));
});

test("sheet engine: incremental recalculation, cycles, custom functions", () => {
  let calls = 0;
  const e = S.createEngine({ functions: { twice: (args) => { calls++; return S.toNumber(args[0]) * 2; } } });
  e.load({ A1: { v: 1 }, A2: { f: "TWICE(A1)" }, A3: { f: "A2+1" }, B1: { v: 10 }, B2: { f: "TWICE(B1)" } });
  assert.equal(e.value("A3"), 3);
  calls = 0;
  const changed = e.set("A1", { v: 5 });
  assert.deepEqual([...changed].sort(), ["A1", "A2", "A3"]);
  assert.equal(calls, 1, "only the formulas that read A1 run again");
  assert.equal(e.value("A3"), 11);
  // a range dependency
  e.set("C1", { f: "SUM(A1:A3)" });
  assert.equal(e.value("C1"), 26);
  assert.ok(e.set("A1", { v: 0 }).has("C1"));
  // cycle → #CYCLE! in every cell of the loop, fixed again when the loop is broken
  e.setMany([["D1", { f: "D2+1" }], ["D2", { f: "D1+1" }]]);
  assert.equal(e.value("D1").error, "#CYCLE!");
  assert.equal(e.value("D2").error, "#CYCLE!");
  e.set("D2", { v: 4 });
  assert.equal(e.value("D1"), 5);
  // self reference
  e.set("E1", { f: "E1" });
  assert.equal(e.value("E1").error, "#CYCLE!");
  assert.deepEqual(e.precedents("C1"), ["A1:A3"]);
  assert.equal(e.formula("A2"), "TWICE(A1)");
});

test("sheet refs: fill shift keeps $ parts, insert and delete move or break refs", () => {
  assert.equal(S.shiftFormula("A1+$B$1+B$2+$C3", 2, 1), "B3+$B$1+C$2+$C5");
  assert.equal(S.shiftFormula("SUM(A1:A3)", 1, 0), "SUM(A2:A4)");
  assert.equal(S.shiftFormula("A1", -1, 0), "#REF!");
  assert.equal(S.moveRefs("SUM(A1:A5)+B6", "row", 2, 1), "SUM(A1:A6)+B7");
  assert.equal(S.moveRefs("SUM(A1:A5)+B6", "row", 0, 2), "SUM(A3:A7)+B8");
  assert.equal(S.moveRefs("A3+A5", "row", 2, -1), "#REF!+A4");
  assert.equal(S.moveRefs("SUM(A1:A5)", "row", 1, -2), "SUM(A1:A3)");
  assert.equal(S.moveRefs("SUM(B1:B2)", "col", 1, -1), "SUM(#REF!)");
  assert.equal(S.moveRefs("C1*2", "col", 0, 1), "D1*2");
});

test("sheet format: Turkish numbers, percent, currency, dates; typed input", () => {
  assert.equal(S.display(1234.5, undefined, { locale: "tr" }), "1234,5");
  assert.equal(S.display(1234.5, { fmt: "number" }, { locale: "tr" }), "1.234,50");
  assert.match(S.display(0.125, { fmt: "percent", dec: 1 }, { locale: "tr" }), /%12,5/);
  assert.match(S.display(1500, { fmt: "currency" }, { locale: "tr", currency: "TRY" }), /1\.500,00/);
  assert.equal(S.display(1234.5, { fmt: "number", dec: 1 }, { locale: "en" }), "1,234.5");
  assert.equal(S.display(true, undefined, { locale: "tr", bools: ["DOĞRU", "YANLIŞ"] }), "DOĞRU");
  assert.deepEqual(S.parseInput("1.234,5", "tr"), { v: 1234.5 });
  assert.deepEqual(S.parseInput("12,5", "tr"), { v: 12.5 });
  assert.deepEqual(S.parseInput("12.5", "tr"), { v: 12.5 });
  assert.deepEqual(S.parseInput("15%", "tr"), { v: 0.15, fmt: "percent" });
  assert.deepEqual(S.parseInput("₺250", "tr"), { v: 250, fmt: "currency" });
  assert.deepEqual(S.parseInput("=A1*2", "tr"), { f: "A1*2" });
  assert.deepEqual(S.parseInput("Kira", "tr"), { v: "Kira" });
  const d = S.parseInput("25.11.2026", "tr");
  assert.equal(d.fmt, "date");
  assert.equal(S.serialDate(d.v).getDate(), 25);
  assert.equal(S.editText({ f: "SUM(A1:A2)" }, undefined, "tr"), "=SUM(A1:A2)");
  assert.equal(S.editText({ v: 0.15 }, { fmt: "percent" }, "tr"), "15%");
});

test("sheet delimited: TSV / CSV round trip with quotes and line breaks", () => {
  const rows = [["Ad", "Not"], ["Çay", "sıcak, şekersiz"], ["Kek", "\"ev\" yapımı\nçikolatalı"]];
  assert.deepEqual(S.parseDelimited(S.toDelimited(rows, ","), ","), rows);
  assert.deepEqual(S.parseDelimited("a\tb\r\n1\t2\r\n"), [["a", "b"], ["1", "2"]]);
});
