import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
// the expected texts are English: pin the language (a machine in another language would translate them)
(await import("../../../core/i18n.ts")).locale.set("en");
const { h, render, signal } = await import("../../../index.ts");
const { TitleSearch } = await import("./index.ts");
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const tick = () => new Promise((r) => setTimeout(r, 0));
const titles = [
  { id: "1", title: "Işıklar Şehri", image: "a.jpg", tags: ["Drama"] },
  { id: "2", title: "Space Ranchers", image: "b.jpg", tags: ["Comedy", "Sci-fi"] },
  { id: "3", title: "Deep Space Nine Lives", image: "c.jpg", tags: ["Sci-fi"] },
  { id: "4", title: "Kitchen Wars", image: "d.jpg", tags: ["Reality"] },
];
const ids = (el) => [...el.querySelectorAll(".m-tsearch-grid .m-tcard")].map((c) => c.getAttribute("data-id"));

test("TitleSearch: suggestions while empty; a query ranks the titles (Turkish folding); count is said", () => {
  const value = signal("");
  const m = mount(() => h(TitleSearch, { titles, value, setValue: (v) => value.set(v), suggestions: ["Space", "Drama"], motion: false }));
  assert.equal(m.el.querySelector(".m-tsearch-heading").textContent, "Top searches");
  assert.equal(ids(m.el).length, 0);
  value.set("space");
  assert.deepEqual(ids(m.el), ["2", "3"]);
  assert.equal(m.el.querySelector(".m-tsearch-top"), null, "suggestions go while searching");
  assert.equal(m.el.querySelector(".m-tsearch-count").textContent, "2 titles");
  assert.equal(m.el.querySelector(".m-tsearch-count").getAttribute("role"), "status");
  value.set("isiklar");
  assert.deepEqual(ids(m.el), ["1"], "ı / ş folded");
  m.dispose();
});

test("TitleSearch: a suggestion chip searches it; no results shows Empty with suggestions; genre chips narrow", () => {
  const value = signal("");
  const m = mount(() => h(TitleSearch, { titles, value, setValue: (v) => value.set(v), suggestions: ["Space"], genres: ["Sci-fi", "Comedy"], motion: false }));
  m.el.querySelector(".m-tsearch-suggest button").click();
  assert.equal(value(), "Space");
  assert.deepEqual(ids(m.el), ["2", "3"]);
  const genres = m.el.querySelectorAll(".m-tsearch-genre button");
  assert.equal(genres[0].textContent.trim(), "All");
  genres[2].click(); // Comedy
  assert.deepEqual(ids(m.el), ["2"]);
  assert.equal(genres[2].getAttribute("aria-pressed"), "true");
  value.set("zzzqqq");
  const empty = m.el.querySelector(".m-tsearch-empty");
  assert.ok(empty);
  assert.equal(empty.querySelector(".m-empty-title").textContent, "No results for “zzzqqq”");
  assert.ok(empty.querySelector(".m-tsearch-suggest"));
  assert.ok(m.el.querySelector(".m-tsearch-count").classList.contains("m-sr-only"));
  m.dispose();
});

test("TitleSearch: remote search aborts the older request; skeleton while loading", async () => {
  const value = signal(""), calls = [];
  const search = (q, sig) => new Promise((res) => { calls.push({ q, sig, res }); });
  const m = mount(() => h(TitleSearch, { search, value, setValue: (v) => value.set(v), motion: false, minChars: 2 }));
  value.set("s");
  assert.equal(calls.length, 0, "under minChars");
  value.set("sp");
  assert.ok(m.el.querySelector(".m-tsearch-loading"));
  value.set("spa");
  assert.equal(calls.length, 2);
  assert.equal(calls[0].sig.aborted, true);
  calls[0].res([titles[3]]);
  calls[1].res([titles[1]]);
  await tick();
  assert.deepEqual(ids(m.el), ["2"]);
  assert.equal(m.el.querySelector(".m-tsearch-loading"), null);
  m.dispose();
  assert.equal(calls[1].sig.aborted, true, "aborted on dispose");
});

test("TitleSearch: card events pass through; own labels; poster grid; class", () => {
  const value = signal("kitchen"), got = [];
  const m = mount(() => h(TitleSearch, { titles, value, variant: "poster", class: "mine", motion: false, count: false,
    labels: { placeholder: "Dizi, film ara", count: (n) => `${n} sonuç` },
    onPick: (x) => got.push(["pick", x.id]), onInfo: (x) => got.push(["info", x.id]), onPlay: (x) => got.push(["play", x.id]) }));
  assert.ok(m.el.querySelector(".m-tsearch").classList.contains("mine"));
  assert.ok(m.el.querySelector(".m-tsearch-grid").classList.contains("m-tsearch-poster"));
  assert.equal(m.el.querySelector(".m-tsearch-box input").getAttribute("placeholder"), "Dizi, film ara");
  const count = m.el.querySelector(".m-tsearch-count");
  assert.equal(count.textContent, "1 sonuç");
  assert.ok(count.classList.contains("m-sr-only"), "count={false}: only read");
  m.el.querySelector(".m-tcard").click();
  assert.deepEqual(got, [["pick", "4"], ["info", "4"]]);
  m.dispose();
});
