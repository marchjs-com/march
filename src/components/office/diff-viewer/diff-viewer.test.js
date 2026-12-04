import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom, Event } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
// the expected texts are Turkish: pin the language (CI runs in English)
const { locale } = await import("../../../core/i18n.ts");
locale.set("tr");
const { h, render, signal } = await import("../../../index.ts");
const { DiffViewer, stableJson, applyDecisions } = await import("./index.ts");
const { diffLines, hunks } = await import("../../../diff/core.ts");

const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const key = (el, k, o = {}) => el.dispatchEvent(new Event("keydown", { bubbles: true, cancelable: true, key: k, ...o }));
const lines = (n, f = (i) => `satır ${i}`) => Array.from({ length: n }, (_, i) => f(i + 1)).join("\n") + "\n";

const before = lines(30);
const after = lines(30, (i) => (i === 3 ? "satır üç değişti" : i === 25 ? "satır 25 yeni" : `satır ${i}`)) + "son satır\n";

test("DiffViewer: split rows, word marks, spoken prefixes, stats and folded runs", () => {
  const m = mount(() => h(DiffViewer, { before, after, motion: false }));
  const rows = m.el.querySelectorAll(".m-dv-row");
  assert.ok(rows.length > 0 && rows.length < 31, "unchanged runs are folded");
  assert.ok(m.el.querySelector(".m-dv-row.is-change .m-dv-text.is-del"), "a changed line has its old side");
  assert.ok(m.el.querySelector(".m-dv-row.is-change .m-dv-mark"), "changed words are marked");
  assert.match(m.el.querySelector(".m-dv-text.is-add .m-sr-only").textContent, /eklenen satır/);
  assert.equal(m.el.querySelector(".m-dv-stat-add").textContent, "+3");
  assert.equal(m.el.querySelector(".m-dv-stat-del").textContent, "−2");
  const gap = m.el.querySelector(".m-dv-gap-btn");
  assert.match(gap.textContent, /gizli satırı göster/);
  const n = m.el.querySelectorAll(".m-dv-row").length;
  gap.click();
  assert.ok(m.el.querySelectorAll(".m-dv-row").length > n, "the run unfolds");
  m.dispose();
});

test("DiffViewer: inline view, navigation keys, labels", () => {
  const view = signal("inline");
  const m = mount(() => h(DiffViewer, { before, after, view, motion: false, labels: { before: "Dün", after: "Bugün", counter: (i, n) => `${i} of ${n}` } }));
  assert.ok(m.el.querySelector(".m-dv.is-inline"));
  assert.equal(m.el.querySelector(".m-dv-title.is-before").textContent, "Dün");
  const scroller = m.el.querySelector(".m-dv-scroll");
  key(scroller, "n");
  assert.equal(m.el.querySelector(".m-dv-count").textContent, "1 of 2");
  key(scroller, "n");
  key(scroller, "n");
  assert.equal(m.el.querySelector(".m-dv-count").textContent, "1 of 2", "wraps around");
  assert.ok(m.el.querySelector(".m-dv-row.is-current"));
  view.set("split");
  assert.ok(m.el.querySelector(".m-dv.is-split"));
  m.dispose();
});

test("DiffViewer: review mode accepts and rejects changes and hands back the text", () => {
  let got = null;
  const m = mount(() => h(DiffViewer, { before, after, review: true, motion: false, onReview: (d, text) => { got = { d, text }; } }));
  const bars = m.el.querySelectorAll(".m-dv-review");
  assert.equal(bars.length, 2);
  bars[0].querySelector(".m-dv-accept").click();
  assert.deepEqual(got.d, { 0: "accept" });
  assert.match(got.text, /satır üç değişti/);
  assert.doesNotMatch(got.text, /satır 25 yeni/, "an undecided change keeps the old lines");
  m.el.querySelectorAll(".m-dv-review")[1].querySelector(".m-dv-reject").click();
  assert.deepEqual(got.d, { 0: "accept", 1: "reject" });
  assert.ok(m.el.querySelector(".m-dv-verdict.is-accept"));
  m.dispose();
});

test("DiffViewer: JSON values compare with sorted keys; equal sides show the note", () => {
  assert.equal(stableJson({ b: 1, a: [2, { d: 1, c: 2 }] }), '{\n  "a": [\n    2,\n    {\n      "c": 2,\n      "d": 1\n    }\n  ],\n  "b": 1\n}');
  const m = mount(() => h(DiffViewer, { before: { a: 1, b: 2 }, after: { b: 2, a: 1 }, motion: false }));
  assert.ok(m.el.querySelector(".m-dv-empty"), "same keys in another order: no changes");
  m.dispose();
  const ls = diffLines("a\nb\n", "a\nc\n"), hs = hunks(ls);
  assert.equal(applyDecisions(ls, hs, { 0: "accept" }), "a\nc\n");
  assert.equal(applyDecisions(ls, hs, {}), "a\nb\n");
});

test("DiffViewer: motion on plays rows on the engine; changed inputs recompute", async () => {
  const { manualClock } = await import("../../../motion/engine/clock.ts");
  manualClock(true);
  const b = signal("a\nb\n");
  const m = mount(() => h(DiffViewer, { before: "a\nb\n", after: b }));
  assert.ok(m.el.querySelector(".m-dv-empty"));
  b.set("a\nb\nc\n");
  assert.equal(m.el.querySelector(".m-dv-stat-add").textContent, "+1");
  assert.ok(m.el.querySelector(".m-dv-row.is-add"));
  m.dispose();
  manualClock(false);
});

// Rule "data changes animate": new rows enter, kept rows glide, a decision settles; the hook gets every effect
test("DiffViewer: a change of the inputs plays enter on the new rows through the motion hook", () => {
  const seen = [];
  const b = signal("a\nb\n");
  const m = mount(() => h(DiffViewer, { before: "a\nb\n", after: b, review: true, motion: (_el, fx) => { seen.push(fx.kind); } }));
  b.set("a\nb\nc\n");
  assert.ok(seen.includes("enter"), seen.join(","));
  m.el.querySelector(".m-dv-accept").click();
  assert.ok(seen.includes("settle"));
  m.dispose();
});
