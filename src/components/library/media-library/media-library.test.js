import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedOverride } = await import("../../../motion/engine/prefs.ts");
const { toast } = await import("../../../components/overlays/toast/index.ts");
locale.set("en");
setReducedOverride(true);
const { createMediaLibrary } = await import("../../../media-lib/index.ts");
const { MediaLibrary, openMediaPicker } = await import("./index.ts");

const tick = () => new Promise((r) => setTimeout(r, 0));
const day = 86400000;
// a memory library filled without decoding files: assets are written as they are (seed), the rest is the real library
// a PNG header (signature + IHDR) is enough for the library to read the size without decoding
const png = (w, h) => { const b = new Uint8Array(33); b.set([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82]); const v = new DataView(b.buffer); v.setUint32(16, w); v.setUint32(20, h); return b; };
async function seeded(list) {
  const lib = createMediaLibrary({ store: "memory", name: `t${Math.random()}` });
  await Promise.all(list.map((a) => lib.add(new Blob([a.kind === "image" ? png(a.width ?? 1, a.height ?? 1) : a.id], { type: a.type }), a)));
  return lib;
}
const A = (id, kind, name, extra = {}) => ({ id, kind, name, type: kind === "image" ? "image/png" : kind === "video" ? "video/webm" : "audio/wav", size: 1000, created: Date.UTC(2026, 0, 1) + Number(id.slice(1)) * day, folder: "/", tags: [], ...extra });
const LIST = [
  A("a1", "image", "Sunset.png", { width: 1600, height: 900, folder: "/Trips", tags: ["sea"] }),
  A("a2", "image", "Beach.png", { width: 800, height: 800, folder: "/Trips/2026", tags: ["sea", "summer"] }),
  A("a3", "video", "Waves.webm", { duration: 12, width: 640, height: 360, folder: "/Trips" }),
  A("a4", "audio", "Bell.wav", { duration: 3.5 }),
  A("a5", "image", "Logo.png", { width: 400, height: 400, starred: true, source: { from: "photo-editor", id: "x1" } }),
  A("a6", "image", "Logo copy.png", { width: 200, height: 200, hash: "ffff0000ffff0000" }),
];
LIST[4].hash = "ffff0000ffff0000";
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const key = (el, k, o = {}) => el.dispatchEvent(new globalThis.KeyboardEvent("keydown", { key: k, bubbles: true, ...o }));
const tiles = (el) => [...el.querySelectorAll(".m-ml-tile[data-id]")];
const names = (el) => tiles(el).map((x) => x.getAttribute("data-id"));

test("MediaLibrary: a grid of the library (newest first), live count, one tile in the Tab order; kind, search and tag filters", async () => {
  const lib = await seeded(LIST);
  const { el, dispose } = mount(() => h(MediaLibrary, { library: lib, details: false }));
  await tick(); await tick();
  const grid = el.querySelector("[role=grid]");
  assert.ok(grid, "a grid");
  assert.equal(grid.getAttribute("aria-multiselectable"), "true");
  assert.deepEqual(names(el), ["a6", "a5", "a4", "a3", "a2", "a1"]);
  assert.equal(tiles(el).filter((x) => x.getAttribute("tabindex") === "0").length, 1);
  assert.equal(el.querySelector("[role=status]").textContent, "6 items");
  assert.equal(el.querySelector('[data-id="a3"]').getAttribute("aria-label"), "Waves.webm, video, 640 × 360, 0:12");
  assert.ok(el.querySelector('[data-id="a4"] .m-ml-dur'), "a duration badge on sounds and videos");
  // kind switch
  const kinds = [...el.querySelectorAll(".m-ml-kinds [role=radio]")];
  assert.deepEqual(kinds.map((b) => b.textContent.trim()), ["All", "Images", "Videos", "Sounds"]);
  kinds[2].click(); await tick();
  assert.deepEqual(names(el), ["a3"]);
  kinds[0].click(); await tick();
  // tag chips (and the starred chip)
  const chips = [...el.querySelectorAll(".m-ml-tags button")];
  assert.deepEqual(chips.map((b) => b.textContent.trim()), ["Starred", "#sea", "#summer"]);
  chips[2].click(); await tick();
  assert.deepEqual(names(el), ["a2"]);
  el.querySelector(".m-ml-clear").click(); await tick();
  assert.equal(names(el).length, 6);
  dispose();
});

test("MediaLibrary: keys move the cursor by columns, Space / Shift select, Ctrl+A, Escape, Enter opens; bind:value follows", async () => {
  const lib = await seeded(LIST);
  const ids = signal([]);
  let opened = null, picked = null;
  const { el, dispose } = mount(() => h(MediaLibrary, { library: lib, "bind:value": ids, details: false, onOpen: (a) => { opened = a.id; }, onPick: (as) => { picked = as.map((a) => a.id); } }));
  await tick(); await tick();
  const wrap = el.querySelector(".m-ml-gridwrap");
  const cur = () => el.querySelector('.m-ml-tile[tabindex="0"]').getAttribute("data-id");
  assert.equal(cur(), "a6");
  key(wrap, "ArrowRight"); assert.equal(cur(), "a5");
  key(wrap, " ");
  assert.deepEqual(ids(), ["a5"]);
  assert.deepEqual(picked, ["a5"]);
  key(wrap, "ArrowRight", { shiftKey: true });
  assert.deepEqual([...ids()].sort(), ["a4", "a5"]);
  key(wrap, "End", { ctrlKey: true }); assert.equal(cur(), "a1");
  key(wrap, "Home", { ctrlKey: true }); assert.equal(cur(), "a6");
  key(wrap, "a", { ctrlKey: true });
  assert.equal(ids().length, 6);
  assert.match(el.querySelector("[role=status]").textContent, /6 items, 6 selected/);
  assert.ok(el.querySelector(".m-ml-selbar"), "the selection bar shows");
  key(wrap, "Escape");
  assert.deepEqual(ids(), []);
  key(wrap, "Enter");
  assert.equal(opened, "a6");
  ids.set(["a2"]); await tick();
  assert.equal(el.querySelector('[data-id="a2"]').getAttribute("aria-selected"), "true");
  dispose();
});

test("MediaLibrary: Delete hides at once with an Undo toast; Undo brings it back; F2 renames in place", async () => {
  const lib = await seeded(LIST);
  const { el, dispose } = mount(() => h(MediaLibrary, { library: lib, details: false }));
  await tick(); await tick();
  const wrap = el.querySelector(".m-ml-gridwrap");
  key(wrap, "Delete"); await tick();
  assert.ok(!names(el).includes("a6"), "hidden while Undo is offered");
  assert.equal(lib.items().length, 6, "not removed from the library yet");
  const last = toast.list().at(-1);
  assert.equal(last.message, "1 item deleted");
  last.action.run(); await tick();
  assert.ok(names(el).includes("a6"), "Undo brings it back");
  key(wrap, "F2"); await tick();
  const input = el.querySelector("input.m-ml-rename");
  const target = input.closest(".m-ml-tile").getAttribute("data-id");
  assert.ok(input, "an inline name field");
  input.value = "Renamed.png";
  input.dispatchEvent(new globalThis.Event("input", { bubbles: true }));
  key(input, "Enter"); await tick(); await tick();
  assert.equal(lib.get(target).name, "Renamed.png");
  assert.equal(el.querySelector("input.m-ml-rename"), null, "the field closes");
  dispose();
  await tick();
});

test("MediaLibrary: details pane (name, info, source), folders tree, duplicates finder", async () => {
  const lib = await seeded(LIST);
  const ids = signal(["a5"]);
  const { el, dispose } = mount(() => h(MediaLibrary, { library: lib, "bind:value": ids }));
  await tick(); await tick();
  const pane = el.querySelector(".m-ml-details");
  assert.equal(pane.querySelector("input.m-ml-namein").value, "Logo.png");
  assert.match(pane.querySelector(".m-ml-info").textContent, /400 × 400/);
  assert.match(pane.querySelector(".m-ml-info").textContent, /Remix of photo-editor · x1/);
  const tree = el.querySelector(".m-ml-side [role=tree]");
  assert.ok(tree, "a folder tree");
  assert.match(tree.textContent, /All media/);
  assert.match(tree.textContent, /Trips/);
  // duplicates: Logo.png and Logo copy.png share a hash
  el.querySelector(".m-ml-dup-toggle").click(); await tick();
  const group = el.querySelector(".m-ml-dupgroup");
  assert.ok(group);
  assert.equal(group.querySelector(".is-best .m-ml-name").textContent, "Logo.png", "the larger one is best");
  group.querySelector(".m-ml-keep").click(); await tick();
  assert.equal(el.querySelector(".m-ml-dupgroup"), null, "resolved");
  dispose();
  await tick();
});

test("MediaLibrary: parts off, own texts, list and masonry views, actions kept or replaced", async () => {
  const lib = await seeded(LIST);
  let ran = null;
  const { el, dispose } = mount(() => [
    h(MediaLibrary, { library: lib, class: "a", view: "list", folders: false, tags: false, search: false, sort: false, duplicates: false, details: false, import: false, select: "none",
      labels: { count: (n) => `${n} files`, library: "Files" } }),
    h(MediaLibrary, { library: lib, class: "b", view: "masonry", kind: ["image", "audio"], details: false,
      actions: ["star", { id: "delete", label: "Archive", run: (as) => { ran = as.map((a) => a.id); } }] }),
  ]);
  await tick(); await tick();
  const a = el.querySelector(".m-ml.a"), b = el.querySelector(".m-ml.b");
  assert.ok(a.querySelector("[role=listbox]"));
  assert.equal(a.getAttribute("aria-label"), "Files");
  assert.equal(a.querySelector("[role=status]").textContent, "6 files");
  assert.equal(a.querySelector(".m-ml-side, .m-ml-tags, .m-ml-search, .m-ml-sort, .m-ml-dup-toggle, .m-ml-import"), null);
  assert.equal(a.querySelector(".m-ml-tile").getAttribute("aria-selected"), null, "select none: no selection state");
  assert.ok(b.querySelector(".m-ml-masonry[role=listbox]"));
  assert.deepEqual([...b.querySelectorAll(".m-ml-kinds [role=radio]")].map((x) => x.textContent.trim()), ["All", "Images", "Sounds"]);
  assert.ok(!names(b).includes("a3"), "videos left out");
  key(b.querySelector(".m-ml-gridwrap"), "Delete");
  assert.deepEqual(ran, ["a6"], "the own action replaces delete (and its key)");
  dispose();
});

test("openMediaPicker: Cancel resolves [], Choose resolves the selection", async () => {
  const lib = await seeded(LIST);
  const p1 = openMediaPicker(lib, { kind: "image" });
  await tick(); await tick();
  document.querySelector(".m-ml-pick-cancel").click();
  assert.deepEqual(await p1, []);
  const p2 = openMediaPicker(lib, { multiple: true });
  await tick(); await tick();
  const dlg = document.querySelector(".m-ml-picker");
  dlg.querySelector('[data-id="a2"]').click();
  await tick();
  const choose = document.querySelector(".m-ml-pick-choose");
  assert.equal(choose.textContent.trim(), "Choose (1)");
  choose.click();
  assert.deepEqual((await p2).map((a) => a.id), ["a2"]);
});
