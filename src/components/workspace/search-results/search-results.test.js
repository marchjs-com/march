import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { SearchResults, highlight, didYouMean } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
locale.set("en");
const tick = () => new Promise((r) => setTimeout(r, 0));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const RESULTS = [
  { id: "1", title: "İstanbul guide", snippet: "Things to see in istanbul and around", type: "page", group: "Guides" },
  { id: "2", title: "Ankara notes", snippet: "A short istanbul trip", type: "file", group: "Notes", meta: "2 MB" },
];

test("SearchResults: highlight folds case, accents and Turkish i; didYouMean from a vocabulary", () => {
  const parts = highlight("İstanbul'da gece", "istanbul");
  assert.equal(parts[0].tagName, "MARK");
  assert.equal(parts[0].textContent, "İstanbul");
  assert.equal(parts[1], "'da gece");
  assert.equal(highlight("abc", "").length, 1);
  assert.equal(didYouMean("istnbul gece", ["İstanbul", "gece", "Ankara"]), "İstanbul gece");
  assert.equal(didYouMean("ankara", ["Ankara"]), null, "a known word stays");
  assert.equal(didYouMean("zzzzzz", ["Ankara"]), null);
});

test("SearchResults: marked results, count line with time, suggestion, type tabs filter, open", async () => {
  const q = signal("istanbul"), opened = [], searched = [];
  const m = mount(() => h(SearchResults, { query: q, setQuery: (v) => q.set(v), onSearch: (v) => searched.push(v), results: RESULTS, took: 320, motion: false,
    types: [{ value: "page", label: "Pages" }, { value: "file", label: "Files" }], vocabulary: ["istanbul", "ankara"], onOpen: (r) => opened.push(r.id) }));
  assert.equal(m.el.querySelectorAll(".m-sres-item").length, 2);
  assert.equal(m.el.querySelectorAll(".m-search-hit").length, 3, "title and both snippets");
  assert.equal(m.el.querySelector(".m-sres-count").textContent, "2 results (0.32 s)");
  assert.equal(m.el.querySelector(".m-sres-results").getAttribute("aria-label"), "Search results");
  m.el.querySelector(".m-sres-row").click();
  assert.deepEqual(opened, ["1"]);
  const tab = [...m.el.querySelectorAll(".m-chip2-hit")].find((b) => b.textContent.startsWith("Files"));
  tab.click(); await tick();
  assert.equal(m.el.querySelectorAll(".m-sres-item").length, 1, "filtered by type here");
  q.set("ankra"); await tick();
  const sug = m.el.querySelector(".m-sres-suggest-btn");
  assert.equal(sug.textContent, "ankara");
  sug.click(); await tick();
  assert.equal(q(), "ankara");
  assert.deepEqual(searched, ["ankara"]);
  m.dispose();
});

test("SearchResults: loading skeleton, empty state with tips, saved searches, grouped, load more, own labels", async () => {
  const loading = signal(true), saved = signal(["gece"]), log = [];
  const m = mount(() => h(SearchResults, { query: "kedi", results: () => (loading() ? [] : RESULTS), loading, grouped: true, motion: false,
    saved, onSave: (s) => { log.push(`save ${s}`); saved.set([...saved(), s]); }, onRemoveSaved: (s) => log.push(`remove ${s}`), hasMore: true, onMore: () => log.push("more"),
    labels: { count: (n) => `${n} sonuç`, more: "Devamı" }, tips: "Try fewer words" }));
  assert.ok(m.el.querySelector(".m-sres-loading"));
  assert.equal(m.el.querySelector(".m-sres-more"), null, "no load more while loading");
  loading.set(false); await tick();
  assert.deepEqual([...m.el.querySelectorAll(".m-sres-group-title")].map((x) => x.textContent), ["Guides", "Notes"]);
  assert.equal(m.el.querySelector(".m-sres-count").textContent, "2 sonuç");
  const save = m.el.querySelector(".m-sres-save");
  save.click(); await tick();
  assert.equal(m.el.querySelectorAll(".m-sres-saved .m-chip2").length, 2);
  m.el.querySelector(".m-sres-saved .m-chip2-x").click();
  const more = m.el.querySelector(".m-sres-more");
  assert.equal(more.textContent, "Devamı");
  more.click();
  assert.deepEqual(log, ["save kedi", "remove gece", "more"]);
  m.dispose();
  const e = mount(() => h(SearchResults, { query: "zz", results: [], tips: h("span", { class: "tip" }, "Try fewer words") }));
  assert.equal(e.el.querySelector(".m-empty-title").textContent, "No results for “zz”");
  assert.ok(e.el.querySelector(".tip"));
  e.dispose();
});
