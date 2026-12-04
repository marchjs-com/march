import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { locale } = await import("../../../core/i18n.ts");
locale.set("en");
const { MediaBins, CLIP_MIME, ITEMS_MIME } = await import("./index.ts");

const MEDIA = [
  { id: "m1", src: "a.mp4", kind: "video", duration: 10, fps: 25, name: "Interview A" },
  { id: "m2", src: "b.mp4", kind: "video", duration: 4, fps: 25, name: "Drone sunset", meta: { thumb: "b.jpg" } },
  { id: "m3", src: "c.wav", kind: "audio", duration: 60, fps: 25, name: "Music bed" },
];
const STATE = () => ({
  bins: [{ id: "root", name: "Project", items: ["m1", "m2", "m3"] }, { id: "b1", name: "Selects", parent: "root", items: [] }],
  items: [
    { id: "m1", kind: "media", ref: "m1", label: "cat-2", tags: ["interview"], rating: 4, meta: { camera: "A", scene: 12 } },
    { id: "m2", kind: "media", ref: "m2", tags: ["broll"] },
    { id: "m3", kind: "media", ref: "m3" },
  ],
  smart: [{ id: "sc1", name: "Camera A", match: "all", rules: [{ field: "meta.camera", op: "is", value: "A" }] }],
});
const mount = (view) => { const el = document.createElement("div"); document.body.appendChild(el); return [el, render(view, el)]; };
const key = (el, k, more = {}) => el.dispatchEvent(Object.assign(new Event("keydown", { bubbles: true, cancelable: true }), { key: k, ...more }));
const click = (el, more = {}) => el.dispatchEvent(Object.assign(new Event("click", { bubbles: true, cancelable: true }), more));
const cards = (el) => el.querySelectorAll(".m-mb-card");

test("MediaBins: tree with smart heading, path, cards with timecode, kind, label stripe, stars", () => {
  const [el, dispose] = mount(() => h(MediaBins, { value: STATE(), media: MEDIA }));
  const rows = el.querySelectorAll(".m-mb-side [role=treeitem]").map((r) => r.getAttribute("data-id"));
  assert.deepEqual(rows, ["root", "b1", "§smart", "sc1"]);
  assert.equal(el.querySelector(".m-mb-crumb-here").textContent, "Project");
  assert.equal(cards(el).length, 3);
  assert.equal(cards(el)[0].getAttribute("aria-label"), "Interview A, Media, 00:00:10:00, Label 2");
  assert.equal(cards(el)[0].querySelector(".m-mb-dur").textContent, "00:00:10:00");
  assert.match(cards(el)[0].style.getPropertyValue("--m-mb-c"), /--m-cat-2/);
  assert.equal(cards(el)[0].querySelector(".m-mb-stars").getAttribute("aria-label"), "4 of 5 stars");
  assert.equal(cards(el)[1].querySelector("img").getAttribute("src"), "b.jpg");
  assert.equal(cards(el)[0].getAttribute("tabindex"), "0");
  assert.equal(el.querySelector(".m-mb-info-hint").textContent, "Select an item to see and edit its metadata.");
  dispose();
});

test("MediaBins: click / Shift / Ctrl selection, Enter opens, F2 renames, Delete asks the app, info strip edits", () => {
  const v = signal(STATE()), sel = signal([]);
  const opened = [], removed = [];
  const [el, dispose] = mount(() => h(MediaBins, { "bind:value": v, "bind:selected": sel, media: MEDIA, onOpen: (it, m) => opened.push([it.id, m?.name]), onRemove: (ids, bin) => removed.push([ids, bin]) }));
  click(cards(el)[0]);
  click(cards(el)[2], { shiftKey: true });
  assert.deepEqual(sel(), ["m1", "m2", "m3"]);
  click(cards(el)[1], { ctrlKey: true });
  assert.deepEqual(sel(), ["m1", "m3"]);
  key(cards(el)[0], "Enter");
  assert.deepEqual(opened, [["m1", "Interview A"]]);
  key(cards(el)[0], "Delete");
  assert.deepEqual(removed, [[["m1", "m3"], "root"]]);
  click(cards(el)[0]);
  key(cards(el)[0], "F2");
  const input = cards(el)[0].querySelector(".m-mb-rename");
  assert.ok(input, "rename field");
  input.value = "Interview A (final)";
  key(input, "Enter");
  assert.equal(v().items[0].name, "Interview A (final)");
  assert.equal(cards(el)[0].querySelector(".m-mb-rename"), null);
  // the info strip: the selected item's metadata, edited in place
  const scene = el.querySelector(".m-mb-info input[aria-label=scene]");
  assert.equal(scene.value, "12");
  scene.value = "14";
  key(scene, "Enter");
  assert.equal(v().items[0].meta.scene, 14, "a number stays a number");
  click(el.querySelectorAll(".m-mb-rate-star")[1]);
  assert.equal(v().items[0].rating, 2);
  dispose();
});

test("MediaBins: search, smart collections, drop on a bin moves, drag data for a timeline", async () => {
  const v = signal(STATE()), bin = signal("root");
  const moved = [];
  const [el, dispose] = mount(() => h(MediaBins, { "bind:value": v, "bind:bin": bin, media: MEDIA, onMove: (ids, to) => moved.push([ids, to]) }));
  const search = el.querySelector(".m-mb-search input");
  search.value = "dron";
  search.dispatchEvent(new Event("input", { bubbles: true }));
  key(search, "Enter");
  assert.deepEqual(cards(el).map((c) => c.getAttribute("data-id")), ["m2"]);
  assert.equal(el.querySelector(".m-mb-crumb-here").textContent, "Results for “dron”");
  search.value = "intervew"; // one typo
  search.dispatchEvent(new Event("input", { bubbles: true }));
  key(search, "Enter");
  assert.deepEqual(cards(el).map((c) => c.getAttribute("data-id")), ["m1"]);
  search.value = "";
  search.dispatchEvent(new Event("input", { bubbles: true }));
  key(search, "Enter");
  bin.set("sc1");
  assert.deepEqual(cards(el).map((c) => c.getAttribute("data-id")), ["m1"], "smart collection: camera A");
  bin.set("root");
  // a card carries the clip for a timeline and the ids for a bin
  const data = new Map();
  const dt = { types: [], setData: (k, x) => { data.set(k, x); dt.types.push(k); }, getData: (k) => data.get(k) ?? "", effectAllowed: "" };
  cards(el)[1].dispatchEvent(Object.assign(new Event("dragstart", { bubbles: true }), { dataTransfer: dt }));
  assert.deepEqual(JSON.parse(data.get(CLIP_MIME)), { kind: "media", ref: "m2" });
  assert.deepEqual(JSON.parse(data.get(ITEMS_MIME)), ["m2"]);
  const row = el.querySelector(".m-mb-side [data-id=b1]");
  row.dispatchEvent(Object.assign(new Event("drop", { bubbles: true, cancelable: true }), { dataTransfer: dt }));
  assert.deepEqual(v().bins.find((b) => b.id === "b1").items, ["m2"]);
  assert.deepEqual(v().bins.find((b) => b.id === "root").items, ["m1", "m3"]);
  assert.deepEqual(moved, [[["m2"], "b1"]]);
  assert.equal(cards(el).length, 2);
  // new bin: created under the open bin and opened
  click(el.querySelector(".m-mb-new-bin"));
  assert.equal(v().bins.length, 3);
  assert.equal(bin(), v().bins[2].id);
  assert.equal(el.querySelector(".m-mb-empty") != null, true);
  dispose();
});

test("MediaBins: label menu on right-click sets a color label", async () => {
  const v = signal(STATE());
  const [el, dispose] = mount(() => h(MediaBins, { "bind:value": v, media: MEDIA }));
  cards(el)[1].dispatchEvent(Object.assign(new Event("contextmenu", { bubbles: true, cancelable: true }), {}));
  await new Promise((r) => setTimeout(r, 0));
  const items = document.querySelectorAll(".m-mb-menu [role=menuitemradio]");
  assert.equal(items.length, 8);
  click(items[4]);
  assert.equal(v().items[1].label, "cat-5");
  dispose();
});

test("MediaBins: parts off, list view, own texts", () => {
  const [el, dispose] = mount(() => [
    h(MediaBins, { value: STATE(), media: MEDIA, tree: false, breadcrumb: false, info: false, rating: false, scrub: false, smartEditor: false, toolbar: ["search"], class: "mine",
      labels: { search: "Find", panel: "Pool", colorName: (c, i) => `Color ${i}`, empty: "Nothing here" } }),
    h(MediaBins, { value: STATE(), media: MEDIA, toolbar: false, view: "list", smart: false }),
  ]);
  const [a, b] = el.querySelectorAll(".m-mb");
  assert.ok(a.classList.contains("mine"));
  assert.equal(a.getAttribute("aria-label"), "Pool");
  assert.equal(a.querySelector(".m-mb-side"), null);
  assert.equal(a.querySelector(".m-mb-crumbs"), null);
  assert.equal(a.querySelector(".m-mb-info"), null);
  assert.equal(a.querySelector(".m-mb-stars"), null);
  assert.equal(a.querySelector(".m-mb-scrub"), null);
  assert.equal(a.querySelector(".m-mb-view"), null);
  assert.equal(a.querySelector(".m-mb-new-bin"), null);
  assert.equal(a.querySelector(".m-mb-search input").getAttribute("placeholder"), "Find");
  assert.equal(a.querySelector(".m-mb-card").getAttribute("aria-label"), "Interview A, Media, 00:00:10:00, Color 1");
  assert.equal(b.querySelector(".m-mb-toolbar"), null);
  assert.ok(b.classList.contains("is-list"));
  assert.ok(b.querySelector(".m-mb-list"));
  assert.ok(b.querySelector(".m-mb-items [role=listbox]"));
  assert.deepEqual(b.querySelectorAll(".m-mb-side [role=treeitem]").map((r) => r.getAttribute("data-id")), ["root", "b1"], "no smart heading");
  dispose();
});

test("MediaBins: motion is named and replaceable; false turns it off", async () => {
  const calls = [];
  const [el, dispose] = mount(() => [
    h(MediaBins, { value: STATE(), media: MEDIA, motion: { items: (node, o) => { calls.push(["items", o.index]); } } }),
    h(MediaBins, { value: STATE(), media: MEDIA, motion: false, class: "off" }),
  ]);
  await new Promise((r) => setTimeout(r, 0));
  assert.deepEqual(calls, [["items", 0], ["items", 1], ["items", 2]], "only the first panel animates, with its own function");
  assert.equal(el.querySelectorAll(".m-mb-card").length, 6);
  dispose();
});
