import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom, Event } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { FileExplorer, sortFiles } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
setReducedMotion(true);
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const key = (el, k, more = {}) => { const e = new Event("keydown", { bubbles: true, cancelable: true }); Object.assign(e, { key: k, ...more }); el.dispatchEvent(e); };
const FILES = [
  { id: "docs", name: "Documents", folder: true },
  { id: "f10", name: "file10.txt", size: 10 },
  { id: "f2", name: "file2.txt", size: 2000 },
  { id: "cv", name: "cv.pdf", parent: "docs", size: 1200 },
  { id: "deep", name: "Deep", folder: true, parent: "docs" },
];
const names = (el) => [...el.querySelectorAll(".m-fx-item")].map((x) => x.querySelector(".m-fx-label").textContent);

test("sortFiles: folders first, numbers by value, then by size", () => {
  assert.deepEqual(sortFiles(FILES.filter((x) => !x.parent)).map((x) => x.id), ["docs", "f2", "f10"]);
  assert.deepEqual(sortFiles(FILES.filter((x) => !x.parent), "size").map((x) => x.id), ["docs", "f2", "f10"]);
});

test("FileExplorer: the root folder as a listbox; Enter opens a folder, the path grows, Backspace goes up", async () => {
  const folder = signal(null), opened = [];
  const m = mount(() => h(FileExplorer, { items: FILES, get folder() { return folder(); }, setFolder: (v) => folder.set(v), onOpen: (f) => opened.push(f.id) }));
  const box = m.el.querySelector("[role=listbox]");
  assert.equal(box.getAttribute("aria-multiselectable"), "true");
  assert.deepEqual(names(m.el), ["Documents", "file2.txt", "file10.txt"]);
  assert.equal(m.el.querySelector(".m-fx-count").textContent, "3 items");
  const first = m.el.querySelector(".m-fx-item");
  assert.equal(first.getAttribute("tabindex"), "0");
  key(first, "Enter");
  await tick();
  assert.equal(folder(), "docs");
  assert.deepEqual(names(m.el), ["Deep", "cv.pdf"]);
  assert.ok(m.el.querySelector(".m-fx-path").textContent.includes("Documents"));
  key(m.el.querySelectorAll(".m-fx-item")[1], "Enter");
  assert.deepEqual(opened, ["cv"], "a file is opened through onOpen");
  key(m.el.querySelector(".m-fx-item"), "Backspace");
  await tick();
  assert.equal(folder(), null);
  m.dispose();
});

test("FileExplorer: selection with arrows, Shift, Ctrl+A; Delete; Escape clears; list view rows", async () => {
  const deleted = [];
  const m = mount(() => h(FileExplorer, { items: FILES, view: "list", onDelete: (ids) => deleted.push(...ids) }));
  assert.ok(m.el.querySelector(".m-fx-body.is-list .m-fx-head"));
  assert.ok(m.el.querySelector(".m-fx-item .m-fx-size").textContent.includes("—"), "a folder has no size");
  const items = () => [...m.el.querySelectorAll(".m-fx-item")];
  key(items()[0], "ArrowDown");
  assert.equal(items()[1].getAttribute("aria-selected"), "true");
  key(items()[1], "ArrowDown", { shiftKey: true });
  assert.deepEqual(items().map((x) => x.getAttribute("aria-selected")), ["false", "true", "true"]);
  assert.equal(m.el.querySelector(".m-fx-count").textContent, "2 of 3 selected");
  key(items()[2], "Delete");
  assert.deepEqual(deleted, ["f2", "f10"]);
  key(items()[2], "a", { ctrlKey: true });
  assert.equal(m.el.querySelectorAll("[aria-selected=true]").length, 3);
  key(items()[2], "Escape");
  assert.equal(m.el.querySelectorAll("[aria-selected=true]").length, 0);
  m.dispose();
});

test("FileExplorer: F2 renames in place with InlineEdit and calls onRename; the view switch writes bind:view", async () => {
  const renamed = [], view = signal("grid");
  const m = mount(() => h(FileExplorer, { items: FILES, get view() { return view(); }, setView: (v) => view.set(v), onRename: (f, n) => renamed.push([f.id, n]) }));
  key(m.el.querySelector(".m-fx-item"), "ArrowDown");
  const second = m.el.querySelectorAll(".m-fx-item")[1];
  key(second, "F2");
  await tick();
  const input = second.querySelector("input");
  assert.ok(input, "the name became a text field");
  input.value = "notes.txt";
  input.dispatchEvent(new Event("input", { bubbles: true }));
  key(input, "Enter");
  await tick();
  assert.deepEqual(renamed, [["f2", "notes.txt"]]);
  const list = [...m.el.querySelectorAll(".m-fx-views button")].find((b) => (b.getAttribute("title") ?? b.getAttribute("aria-label")) === "List");
  list.click();
  assert.equal(view(), "list");
  m.dispose();
});
