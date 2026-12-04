import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom, Event } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { AddressAutocomplete, highlightText, addressKey } = await import("./index.ts");

const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const fire = (el, type, init = {}) => { const e = new Event(type, { bubbles: true, cancelable: true, ...init }); el.dispatchEvent(e); return e; };
const type = (el, v) => { el.value = v; fire(el, "input"); };
const key = (el, k) => fire(el, "keydown", { key: k });
const until = async (fn, ms = 3000) => { const end = Date.now() + ms; while (!fn() && Date.now() < end) await tick(5); };
const titles = () => document.querySelectorAll("[role=option] .m-addr-title").map((r) => r.textContent);

const PLACES = [
  { id: 1, title: "Kadıköy İskelesi", subtitle: "Kadıköy, İstanbul", lat: 40.991, lng: 29.023 },
  { id: 2, title: "Kordon Boyu", subtitle: "Alsancak, Konak, İzmir", lat: 38.437, lng: 27.142 },
  { id: 3, title: "Kızılay Meydanı", subtitle: "Çankaya, Ankara", lat: 39.92, lng: 32.854 },
];
const fake = (log, ms = 0) => (q, { signal }) => new Promise((resolve, reject) => {
  log.push(q);
  const id = setTimeout(() => resolve(PLACES.filter((p) => `${p.title} ${p.subtitle}`.toLocaleLowerCase("tr").includes(q.toLocaleLowerCase("tr")))), ms);
  signal.addEventListener("abort", () => { clearTimeout(id); log.push(`abort:${q}`); reject(new DOMException("aborted", "AbortError")); });
});

test("highlightText marks folded hits; addressKey prefers the id", () => {
  const parts = highlightText("Kadıköy İskelesi", "kadi");
  assert.equal(parts[0].tagName, "MARK");
  assert.equal(parts[0].textContent, "Kadı");
  assert.equal(parts[1], "köy İskelesi");
  assert.deepEqual(highlightText("Moda", ""), ["Moda"]);
  assert.equal(addressKey({ id: 7, title: "x" }), "#7");
  assert.equal(addressKey({ title: "A", subtitle: "B", lat: 1, lng: 2 }), "A|B|1,2");
});

test("AddressAutocomplete: debounced search, highlight, pick sets value and calls onPick; ARIA", async () => {
  const log = [], picked = [];
  const v = signal(null);
  const { el, dispose } = mount(() => h(AddressAutocomplete, { "bind:value": v, search: fake(log), debounce: 10, "aria-label": "Adres", onPick: (s) => picked.push(s.id), motion: false }));
  const input = el.querySelector("input[role=combobox]");
  assert.equal(input.getAttribute("aria-label"), "Adres");
  assert.equal(input.getAttribute("placeholder"), "Search for an address");
  assert.ok(el.querySelector(".m-addr-icon"));
  input.focus(); type(input, "k"); type(input, "ko"); type(input, "kor");
  await tick(40);
  assert.deepEqual(log, ["kor"]);
  const opts = document.querySelectorAll("[role=option]");
  assert.equal(opts.length, 1);
  assert.equal(opts[0].querySelector(".m-addr-hit").textContent, "Kor");
  assert.equal(opts[0].querySelector(".m-addr-sub").textContent, "Alsancak, Konak, İzmir");
  key(input, "Enter");
  assert.equal(v().id, 2);
  assert.equal(input.value, "Kordon Boyu");
  assert.deepEqual(picked, [2]);
  dispose();
});

test("AddressAutocomplete: a newer query aborts the stale request; loading state while waiting", async () => {
  const log = [];
  const { el, dispose } = mount(() => h(AddressAutocomplete, { search: fake(log, 30), debounce: 5, motion: false }));
  const input = el.querySelector("input");
  input.focus(); type(input, "kad");
  await tick(15);
  const root = el.querySelector(".m-addr");
  assert.equal(root.getAttribute("aria-busy"), "true");
  assert.ok(el.querySelector(".m-addr-spin"));
  type(input, "kız");
  await tick(15);
  assert.deepEqual(log.slice(0, 3), ["kad", "abort:kad", "kız"]);
  await tick(50);
  assert.equal(root.getAttribute("aria-busy"), null);
  assert.deepEqual(document.querySelectorAll("[role=option] .m-addr-title").map((o) => o.textContent), ["Kızılay Meydanı"]);
  dispose();
});

test("AddressAutocomplete: recent picks while empty, own texts, no results, recent off", async () => {
  const log = [];
  const { el, dispose } = mount(() => h(AddressAutocomplete, {
    search: fake(log), debounce: 5, motion: false, recent: [PLACES[2]],
    labels: { recent: "Son", noResults: "Adres yok" }, placeholder: "Nereye?",
  }));
  const input = el.querySelector("input");
  assert.equal(input.getAttribute("placeholder"), "Nereye?");
  input.focus(); input.click();
  await until(() => titles().length === 1);
  let rows = document.querySelectorAll("[role=option] .m-addr-row");
  assert.equal(rows.length, 1);
  assert.ok(rows[0].classList.contains("is-recent"));
  assert.equal(rows[0].querySelector(".m-addr-tag").textContent, "Son");
  type(input, "kad"); await until(() => titles()[0] === "Kadıköy İskelesi");
  key(input, "Enter");
  type(input, ""); await until(() => titles().length === 2);
  assert.deepEqual(titles(), ["Kadıköy İskelesi", "Kızılay Meydanı"]);
  type(input, "zzzz"); await until(() => document.querySelector(".m-listbox-status"));
  assert.equal(document.querySelector(".m-listbox-status").textContent, "Adres yok");
  assert.deepEqual(log, ["kad", "zzzz"]);
  dispose();
  const b = mount(() => h(AddressAutocomplete, { search: fake([]), recent: false, icon: false, highlight: false, motion: false, debounce: 5 }));
  const i2 = b.el.querySelector("input");
  assert.equal(b.el.querySelector(".m-addr-icon"), null);
  i2.focus(); i2.click(); await tick(20);
  assert.equal(document.querySelectorAll("[role=option]").length, 0);
  type(i2, "kordon"); await until(() => titles().length === 1);
  assert.equal(document.querySelector("[role=option] .m-addr-hit"), null);
  b.dispose();
});

test("AddressAutocomplete: renderSuggestion, disabled, a failing service shows its error", async () => {
  const { el, dispose } = mount(() => h(AddressAutocomplete, {
    search: fake([]), debounce: 5, motion: false, recent: false,
    renderSuggestion: (s, { query }) => h("b", { class: "own-row" }, `${s.title} (${query})`),
  }));
  const input = el.querySelector("input");
  input.focus(); type(input, "kord"); await tick(20);
  assert.equal(document.querySelector(".own-row").textContent, "Kordon Boyu (kord)");
  dispose();
  const bad = mount(() => h(AddressAutocomplete, { search: async () => { throw new Error("kota doldu"); }, debounce: 5, motion: false, labels: { searchFailed: (m) => `Olmadı: ${m}` } }));
  const i2 = bad.el.querySelector("input");
  i2.focus(); type(i2, "abc"); await tick(20);
  assert.equal(document.querySelector(".m-listbox-status").textContent, "Olmadı: kota doldu");
  bad.dispose();
  const off = mount(() => h(AddressAutocomplete, { search: fake([]), disabled: true }));
  assert.equal(off.el.querySelector("input").disabled, true);
  off.dispose();
});
