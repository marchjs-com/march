import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { TransferList } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
const tick = () => new Promise((r) => setTimeout(r, 0));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const key = (k, o = {}) => new globalThis.KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true, ...o });
const ITEMS = [
  { key: "ist", label: "İstanbul" }, { key: "ank", label: "Ankara" }, { key: "izm", label: "İzmir" },
  { key: "brs", label: "Bursa" }, { key: "ant", label: "Antalya", disabled: true },
];
const rows = (el, side) => [...el.querySelectorAll(`.m-tfl-${side} .m-option-list-row`)];
const texts = (el, side) => rows(el, side).map((r) => r.querySelector(".m-listrow-title").textContent);

test("TransferList: two named listbox lists with counts; checking and moving with the buttons; value and onMove", async () => {
  setReducedMotion(true);
  const value = signal(["izm"]), moved = [];
  const m = mount(() => h(TransferList, { items: ITEMS, value, onMove: (k, to) => moved.push(`${k.join("+")}>${to}`) }));
  const lists = m.el.querySelectorAll("[role=listbox]");
  assert.equal(lists.length, 2);
  assert.equal(lists[0].getAttribute("aria-label"), "Available");
  assert.equal(lists[0].getAttribute("aria-multiselectable"), "true");
  assert.equal(lists[1].getAttribute("aria-label"), "Chosen");
  assert.deepEqual(texts(m.el, "available"), ["İstanbul", "Ankara", "Bursa", "Antalya"]);
  assert.deepEqual(texts(m.el, "chosen"), ["İzmir"]);
  assert.equal(m.el.querySelector(".m-tfl-available .m-tfl-count").textContent, "4 items");
  const toChosen = m.el.querySelector(".m-tfl-in");
  assert.equal(toChosen.getAttribute("aria-label"), "Move checked to Chosen");
  assert.equal(toChosen.disabled, true, "nothing checked: the button is off");
  rows(m.el, "available")[0].click();
  rows(m.el, "available")[2].click();
  await tick();
  assert.equal(rows(m.el, "available")[0].getAttribute("aria-selected"), "true");
  assert.equal(m.el.querySelector(".m-tfl-available .m-tfl-count").textContent, "2 of 4 selected");
  assert.equal(toChosen.disabled, false);
  toChosen.click();
  await tick();
  assert.deepEqual(value(), ["izm", "ist", "brs"]);
  assert.deepEqual(texts(m.el, "chosen"), ["İzmir", "İstanbul", "Bursa"]);
  assert.deepEqual(moved, ["ist+brs>chosen"]);
  assert.equal(m.el.querySelector("[role=status]").textContent, "2 moved to Chosen");
  // the disabled item stays: "move all" takes only the enabled ones
  m.el.querySelector(".m-tfl-all-in").click();
  await tick();
  assert.deepEqual(value(), ["izm", "ist", "brs", "ank"]);
  assert.deepEqual(texts(m.el, "available"), ["Antalya"]);
  assert.equal(rows(m.el, "available")[0].disabled, true);
  m.el.querySelector(".m-tfl-all-out").click();
  await tick();
  assert.deepEqual(value(), []);
  assert.ok(m.el.querySelector(".m-tfl-chosen .m-tfl-empty").textContent.includes("Nothing chosen yet"));
  m.dispose();
  setReducedMotion(null);
});

test("TransferList: Enter and a double click move one; Alt + arrows reorder the chosen list; search filters", async () => {
  setReducedMotion(true);
  const v = signal(["ist", "ank"]);
  const m = mount(() => h(TransferList, { items: ITEMS, value: v }));
  rows(m.el, "available")[0].dispatchEvent(key("Enter")); // İzmir
  await tick();
  assert.deepEqual(v(), ["ist", "ank", "izm"]);
  const first = rows(m.el, "chosen")[0];
  first.dispatchEvent(key("ArrowDown", { altKey: true }));
  await tick();
  assert.deepEqual(v(), ["ank", "ist", "izm"]);
  assert.match(m.el.querySelector("[role=status]").textContent, /İstanbul, position 2 of 3/);
  rows(m.el, "chosen")[2].dispatchEvent(new globalThis.MouseEvent("dblclick", { bubbles: true, cancelable: true }));
  await tick();
  assert.deepEqual(v(), ["ank", "ist"]);
  const search = m.el.querySelector(".m-tfl-available .m-search-input");
  search.value = "bur";
  search.dispatchEvent(new globalThis.Event("input", { bubbles: true }));
  await tick();
  assert.deepEqual(texts(m.el, "available"), ["Bursa"]);
  search.value = "zzz";
  search.dispatchEvent(new globalThis.Event("input", { bubbles: true }));
  await tick();
  assert.ok(m.el.querySelector(".m-tfl-available .m-tfl-empty").textContent.includes('Nothing matches "zzz"'));
  m.dispose();
  setReducedMotion(null);
});

test("TransferList: max cuts a move and says so; select all; disabled locks everything", async () => {
  setReducedMotion(true);
  const value = signal([]);
  const m = mount(() => h(TransferList, { items: ITEMS, value, max: 2 }));
  const all = m.el.querySelector(".m-tfl-available .m-tfl-all input");
  all.checked = true;
  all.dispatchEvent(new globalThis.Event("change", { bubbles: true }));
  await tick();
  assert.equal(rows(m.el, "available").filter((r) => r.getAttribute("aria-selected") === "true").length, 4, "every enabled row checked");
  m.el.querySelector(".m-tfl-in").click();
  await tick();
  assert.deepEqual(value(), ["ist", "ank"]);
  assert.match(m.el.querySelector("[role=status]").textContent, /Up to 2 can be chosen/);
  assert.ok(m.el.querySelector(".m-tfl-chosen").classList.contains("is-full"));
  assert.equal(m.el.querySelector(".m-tfl-all-in").disabled, true);
  m.dispose();
  const off = mount(() => h(TransferList, { items: ITEMS, value: ["ist"], disabled: true }));
  assert.ok(rows(off.el, "available").every((r) => r.disabled));
  assert.ok(off.el.querySelector(".m-tfl").classList.contains("is-locked"));
  off.dispose();
  setReducedMotion(null);
});

test("TransferList: own labels, own row drawing, no search / move all, own empty state, own motion and motion off", async () => {
  const played = [];
  const value = signal([]);
  const m = mount(() => h(TransferList, {
    items: ITEMS.slice(0, 2), value, search: false, moveAll: false,
    labels: { available: "Şehirler", chosen: "Rota", toChosen: "Ekle", count: (c, n) => `${c}/${n}` },
    renderItem: (it, st) => h("b", { class: "own" }, `${it.label}#${st.index}`),
    empty: (side) => h("i", { class: "own-empty" }, side),
    motion: (el, from) => { played.push(from === null ? "new" : "glide"); },
  }));
  assert.equal(m.el.querySelector(".m-tfl-available .m-tfl-title").textContent, "Şehirler");
  assert.equal(m.el.querySelector(".m-tfl-available .m-tfl-count").textContent, "0/2");
  assert.equal(m.el.querySelector("input[type=search], .m-tfl-search"), null, "no search");
  assert.equal(m.el.querySelector(".m-tfl-all-in"), null, "no move all");
  assert.equal(m.el.querySelector(".m-tfl-in").getAttribute("aria-label"), "Ekle");
  assert.equal(m.el.querySelector(".m-tfl-available .own").textContent, "İstanbul#0");
  assert.equal(m.el.querySelector(".m-tfl-chosen .own-empty").textContent, "chosen");
  rows(m.el, "available")[0].dispatchEvent(key("Enter"));
  await tick();
  await tick();
  assert.deepEqual(value(), ["ist"]);
  assert.ok(played.includes("glide"), "own motion gets the moved row with its old box");
  m.dispose();
  setReducedMotion(true);
  const still = mount(() => h(TransferList, { items: ITEMS.slice(0, 2), value: [], motion: (el) => { played.length = 0; played.push("ran"); } }));
  played.length = 0;
  rows(still.el, "available")[0].dispatchEvent(key("Enter"));
  await tick();
  assert.deepEqual(played, [], "reduced motion: no animation at all");
  still.dispose();
  setReducedMotion(null);
});
