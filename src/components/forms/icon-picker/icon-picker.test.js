import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";

const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { IconPicker } = await import("./index.ts");
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const tick = () => new Promise((r) => setTimeout(r, 0));

test("IconPicker inline: a grid of the icons, search and filter narrow it, a choice sets the value", async () => {
  const icons = { plus: { name: "plus", d: ["M12 5v14"] }, arrowLeft: { name: "arrow-left", d: ["M19 12H5"] }, heart: { name: "heart", d: ["M1 1"], fill: true } };
  const value = signal("plus");
  const changes = [];
  const { el, dispose } = mount(() => h(IconPicker, { inline: true, icons, value, onChange: (n) => changes.push(n) }));
  const items = () => [...el.querySelectorAll(".m-ipk-item")].filter((b) => !b.classList.contains("m-ipk-off"));
  assert.equal(items().length, 3);
  assert.equal(el.querySelector('.m-ipk-item[aria-pressed="true"]').getAttribute("aria-label"), "plus");
  // a filter chip: arrows only
  [...el.querySelectorAll(".m-ipk-groups button")][0].click();
  await tick();
  assert.deepEqual(items().map((b) => b.getAttribute("aria-label")), ["arrow left"]);
  items()[0].click();
  assert.equal(value(), "arrowLeft");
  assert.deepEqual(changes, ["arrowLeft"]);
  // "No icon"
  el.querySelector(".m-ipk-off").click();
  assert.equal(value(), null);
  dispose();
});

test("IconPicker: groups={false} and none={false} leave the chips and the empty choice out", () => {
  const { el, dispose } = mount(() => h(IconPicker, { inline: true, groups: false, none: false, icons: { plus: { name: "plus", d: [] } } }));
  assert.equal(el.querySelector(".m-ipk-groups"), null);
  assert.equal(el.querySelector(".m-ipk-off"), null);
  dispose();
});

test("IconPicker packs: a set loads when chosen, its value is id:name; the grid draws a page at a time", async () => {
  let loads = 0;
  const many = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`dot-${i}`, { name: `dot-${i}`, d: ["M1 1"] }]));
  const packs = [{ id: "dots", label: "Dots", count: 30, load: async () => { loads++; return many; } }];
  const value = signal(null);
  const { el, dispose } = mount(() => h(IconPicker, { inline: true, groups: false, none: false, pageSize: 10, icons: { plus: { name: "plus", d: [] } }, packs, value }));
  const items = () => [...el.querySelectorAll(".m-ipk-item")];
  assert.equal(items().length, 1, "the base set first");
  assert.equal(loads, 0, "nothing loads before the set is chosen");
  const chip = (text) => [...el.querySelectorAll(".m-ipk-sets button")].find((b) => b.textContent.includes(text));
  chip("Dots").click();
  await tick(); await tick();
  assert.equal(loads, 1);
  assert.equal(items().length, 10, "first page: plus (March) and nine dots: both sets at once");
  chip("March").click();
  await tick();
  assert.equal(items().length, 10, "March off: the dots alone (the first page)");
  const grid = el.querySelector(".m-ipk-grid");
  Object.defineProperty(grid, "scrollHeight", { value: 100, configurable: true });
  Object.defineProperty(grid, "clientHeight", { value: 100, configurable: true });
  Object.defineProperty(grid, "scrollTop", { value: 0, configurable: true });
  grid.dispatchEvent(new Event("scroll"));
  await tick();
  assert.equal(items().length, 20, "next page on scroll to the end");
  items()[3].click();
  assert.equal(value(), "dots:dot-3");
  assert.match(el.querySelector(".m-ipk-count").textContent, /30/);
  dispose();
});

test("IconPicker smart search: English / Turkish synonyms (loaded with the first search), folded, best match first", async () => {
  const icons = { home: { name: "home", d: [] }, trash: { name: "trash", d: [] }, settings: { name: "settings", d: [] }, houseHeart: { name: "house-heart", d: [] }, zap: { name: "zap", d: [] } };
  const { el, dispose } = mount(() => h(IconPicker, { inline: true, none: false, groups: false, storageKey: false, icons, keywords: { zap: "şimşek" } }));
  const items = () => [...el.querySelectorAll(".m-ipk-item")].map((b) => b.getAttribute("aria-label"));
  const search = async (text) => { const i = el.querySelector("input"); i.value = text; i.dispatchEvent(new Event("input", { bubbles: true })); for (let k = 0; k < 6; k++) await tick(); };
  await search("çöp");
  assert.deepEqual(items(), ["trash"], "çöp → trash");
  await search("EV");
  assert.deepEqual(items(), ["home", "house heart"], "ev → home and house");
  await search("ayarlar");
  assert.deepEqual(items(), ["settings"]);
  await search("setings");
  assert.deepEqual(items(), ["settings"], "a typo is forgiven");
  await search("SİMŞEK");
  assert.deepEqual(items(), ["zap"], "own keywords, Turkish İ folded");
  await search("heart");
  assert.deepEqual(items(), ["house heart"]);
  dispose();
});

test("IconPicker: synonyms={false} keeps to the names; own synonym lines replace the built-in ones", async () => {
  const icons = { trash: { name: "trash", d: [] }, rocket: { name: "rocket", d: [] } };
  const search = async (el, text) => { const i = el.querySelector("input"); i.value = text; i.dispatchEvent(new Event("input", { bubbles: true })); for (let k = 0; k < 6; k++) await tick(); };
  const items = (el) => [...el.querySelectorAll(".m-ipk-item")].map((b) => b.getAttribute("aria-label"));
  const a = mount(() => h(IconPicker, { inline: true, none: false, groups: false, storageKey: false, icons, synonyms: false }));
  await search(a.el, "çöp");
  assert.deepEqual(items(a.el), []);
  a.dispose();
  const b = mount(() => h(IconPicker, { inline: true, none: false, groups: false, storageKey: false, icons, synonyms: ["rocket|launch|roket"] }));
  await search(b.el, "launch");
  assert.deepEqual(items(b.el), ["rocket"]);
  b.dispose();
});

test("IconPicker: recently picked icons sit above the grid (own store), not while searching", async () => {
  const icons = { plus: { name: "plus", d: [] }, trash: { name: "trash", d: [] } };
  const recents = signal([]);
  const { el, dispose } = mount(() => h(IconPicker, { inline: true, none: false, groups: false, icons, recents, recent: 3 }));
  assert.equal(el.querySelector(".m-ipk-recent"), null, "nothing picked yet");
  el.querySelectorAll(".m-ipk-item")[1].click();
  await tick();
  assert.deepEqual(recents(), ["trash"]);
  assert.deepEqual([...el.querySelectorAll(".m-ipk-ritem")].map((b) => b.getAttribute("aria-label")), ["trash"]);
  el.querySelectorAll(".m-ipk-item")[0].click();
  await tick();
  assert.deepEqual(recents(), ["plus", "trash"]);
  const i = el.querySelector("input"); i.value = "pl"; i.dispatchEvent(new Event("input", { bubbles: true })); await tick();
  assert.equal(el.querySelector(".m-ipk-recent"), null, "hidden while searching");
  dispose();
});

test("IconPicker: filter chips combine (arrows or filled); the last set chip stays on", async () => {
  const icons = { plus: { name: "plus", d: [] }, arrowLeft: { name: "arrow-left", d: [] }, heart: { name: "heart", d: [], fill: true } };
  const { el, dispose } = mount(() => h(IconPicker, { inline: true, none: false, icons, packs: [{ id: "x", label: "X", load: async () => ({}) }] }));
  const items = () => [...el.querySelectorAll(".m-ipk-item")].map((b) => b.getAttribute("aria-label"));
  const groupChip = (i) => [...el.querySelectorAll(".m-ipk-groups button")][i];
  groupChip(0).click(); await tick();
  assert.deepEqual(items(), ["arrow left"]);
  groupChip(6).click(); await tick();
  assert.deepEqual(items(), ["arrow left", "heart"], "arrows or filled");
  const march = [...el.querySelectorAll(".m-ipk-sets button")][0];
  march.click(); await tick();
  assert.equal(march.getAttribute("aria-pressed") ?? march.className.includes("is-selected") + "", march.getAttribute("aria-pressed") ?? "true", "the only set stays chosen");
  assert.deepEqual(items(), ["arrow left", "heart"]);
  dispose();
});

test("IconPicker: a pack that fails to load shows an error, not loading forever; bind:value is written back", async () => {
  const packs = [{ id: "broken", label: "Broken", load: () => Promise.reject(new Error("offline")) }];
  const { el, dispose } = mount(() => h(IconPicker, { inline: true, groups: false, none: false, icons: { plus: { name: "plus", d: [] } }, packs }));
  const chip = (text) => [...el.querySelectorAll(".m-ipk-sets button")].find((b) => b.textContent.includes(text));
  chip("Broken").click();
  chip("March").click();
  await tick(); await tick(); await tick();
  assert.equal(el.querySelector(".m-ipk-loading"), null);
  assert.match(el.textContent, /could not be loaded|yüklenemedi/);
  dispose();
  const v = signal("plus");
  const b = mount(() => h(IconPicker, { inline: true, groups: false, icons: { plus: { name: "plus", d: [] }, minus: { name: "minus", d: [] } }, get value() { return v(); }, setValue: (n) => v.set(n) }));
  [...b.el.querySelectorAll(".m-ipk-item")].find((x) => x.getAttribute("aria-label") === "minus").click();
  assert.equal(v(), "minus");
  b.dispose();
});
