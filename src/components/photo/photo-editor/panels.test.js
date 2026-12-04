// The PhotoEditor's document panels: each is drawn for an editor holding a small document, then driven by clicks and
// keys; the document changes, one undo step each, and the ARIA names are checked.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { render } = await import("../../../index.ts");
const { createRoot } = await import("../../../core/reactive.ts");
const { locale } = await import("../../../core/i18n.ts");
locale.set("en");
const { Editor } = await import("./editor.ts");
const { coreCommands } = await import("./commands.ts");
const { installTools } = await import("./install.ts");
const { flushLater } = await import("./panels/common.ts");
const { select, pathFromSelection, renderRegion, hasRaster } = await import("../../../image/doc/index.ts");
await import("../../../image/ops/brightness.ts");

const tick = () => new Promise((r) => setTimeout(r, 0));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const key = (el, k, o = {}) => el.dispatchEvent(new globalThis.KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true, ...o }));
const click = (el, o = {}) => el.dispatchEvent(new globalThis.MouseEvent("click", { bubbles: true, cancelable: true, detail: 1, ...o }));
const byLabel = (root, label, tag = "*") => [...root.querySelectorAll(tag)].find((n) => n.getAttribute?.("aria-label") === label) ?? null;

// installTools puts the airbrush tick on the motion clock until its owner goes: own it, and let it go at the end
const roots = [];
after(() => { for (const d of roots) d(); });
const editor = (w = 24, h = 16) => {
  const ed = new Editor();
  createRoot((dispose) => { roots.push(dispose); installTools(ed); });
  ed.addCommand(...coreCommands());
  const e = ed.newDoc({ width: w, height: h });
  return { ed, e, doc: e.doc };
};
const mount = (Panel, ed) => {
  const el = document.createElement("div");
  document.body.appendChild(el);
  const dispose = render(() => Panel(ed), el);
  return { el, dispose: () => { dispose(); el.remove(); } };
};
const load = async (id) => (await import(`./panels/${id}.ts`)).default;

test("Layers: rows, visibility with undo, new layer, rename, ARIA tree", async () => {
  const { ed, doc } = editor();
  const { el, dispose } = mount(await load("layers"), ed);
  const tree = el.querySelector("[role=tree]");
  assert.equal(tree.getAttribute("aria-label"), "Layers");
  assert.equal(el.querySelectorAll(".m-pe-lrow[data-id]").length, 1);
  click(byLabel(el, "New layer"));
  await tick();
  assert.equal(doc.layers.length, 2);
  assert.equal(el.querySelectorAll(".m-pe-lrow[data-id]").length, 2);
  const row = el.querySelector(`[data-id="${doc.activeId}"]`);
  assert.match(row.getAttribute("aria-label"), /^Layer 1, Pixel layer/);
  key(tree, " ");
  assert.equal(doc.active.visible, false, "Space hides the active layer");
  doc.undo();
  assert.equal(doc.active.visible, true);
  key(tree, "F2");
  await tick();
  const input = el.querySelector(".m-pe-lrename input, input.m-pe-lrename");
  assert.ok(input, "rename field");
  input.value = "Sky";
  key(input, "Enter");
  assert.equal(doc.active.name, "Sky");
  dispose();
});

test("Channels: composite rows, save selection as a channel and load it back", async () => {
  const { ed, doc } = editor();
  const { el, dispose } = mount(await load("channels"), ed);
  assert.deepEqual([...el.querySelectorAll("[data-ch]")].map((r) => r.getAttribute("aria-label")), ["RGB", "Red", "Green", "Blue"]);
  ed.change("Rect", (d) => select.combine(d, select.rectMask(d, { x: 2, y: 2, w: 6, h: 4 }), "new"));
  await tick();
  click(byLabel(el, "Save selection as channel"));
  await tick();
  assert.equal(doc.channels.length, 1);
  assert.equal(el.querySelectorAll("[data-ch]").length, 5);
  ed.change("Deselect", (d) => select.deselect(d));
  click(byLabel(el, "Load channel as selection"));
  assert.deepEqual(doc.selection.bounds(), { x: 2, y: 2, w: 6, h: 4 });
  dispose();
});

test("Adjustments: a button adds an adjustment layer (one undo step)", async () => {
  const { ed, doc } = editor();
  const { el, dispose } = mount(await load("adjustments"), ed);
  const btn = byLabel(el, "Brightness");
  assert.ok(btn && !btn.disabled);
  click(btn);
  await wait(10);
  assert.equal(doc.active.kind, "adjustment");
  assert.equal(doc.active.adjust.id, "brightness");
  doc.undo();
  assert.equal(doc.layers.length, 1);
  dispose();
});

test("Paths: work path from the selection, select, save by renaming, new / delete with undo, fill", async () => {
  const { ed, doc } = editor();
  ed.change("Rect", (d) => select.combine(d, select.rectMask(d, { x: 4, y: 4, w: 8, h: 6 }), "new"));
  const { el, dispose } = mount(await load("paths"), ed);
  assert.equal(el.querySelector("[role=listbox]").getAttribute("aria-label"), "Paths");
  click(byLabel(el, "Make work path from selection"));
  await tick();
  assert.equal(doc.paths.length, 1);
  const row = el.querySelector("[data-path]");
  assert.match(row.getAttribute("aria-label"), /work path/);
  assert.equal(ed.shared.activePathId, doc.paths[0].id, "the new work path is the one the tools edit");
  // fill with the foreground (black) into the white background
  const before = renderRegion(doc, { x: 6, y: 6, w: 1, h: 1 })[0];
  click(byLabel(el, "Fill path with foreground color"));
  assert.ok(before > 0.9 && renderRegion(doc, { x: 6, y: 6, w: 1, h: 1 })[0] < 0.1, "filled");
  // rename the work path → saved path
  key(el.querySelector("[role=listbox]"), "F2");
  await tick();
  const input = el.querySelector("input.m-pe-lrename, .m-pe-lrename input");
  input.value = "Outline";
  key(input, "Enter");
  assert.equal(doc.paths[0].name, "Outline");
  assert.ok(!doc.paths[0].work);
  click(byLabel(el, "New path"));
  await tick();
  assert.equal(doc.paths.length, 2);
  assert.equal(el.querySelectorAll("[data-path]").length, 2);
  doc.undo();
  assert.equal(doc.paths.length, 1);
  await tick();
  click(el.querySelector("[data-path]"));
  click(byLabel(el, "Clipping path"));
  assert.equal(doc.meta.clippingPath.id, doc.paths[0].id);
  click(byLabel(el, "Delete path"));
  assert.equal(doc.paths.length, 0);
  assert.equal(doc.meta.clippingPath, undefined, "deleting the clipping path clears the mark");
  dispose();
});

test("History: steps and the opening state, jump, snapshot, brush source, delete", async () => {
  const { ed, doc } = editor();
  ed.run("layer.new");
  ed.run("layer.new");
  const { el, dispose } = mount(await load("history"), ed);
  const rows = () => [...el.querySelectorAll(".m-pe-hrow")];
  assert.equal(rows().length, 3, "opening state + 2 steps");
  assert.equal(rows()[2].getAttribute("aria-selected"), "true");
  click(rows()[0]);
  await tick();
  assert.equal(doc.history.index, 0);
  assert.equal(doc.layers.length, 1);
  assert.match(rows()[2].getAttribute("aria-label"), /undone/);
  click(rows()[2]);
  await tick();
  assert.equal(doc.layers.length, 3);
  click(byLabel(el, "New snapshot"));
  await tick();
  assert.equal(doc.history.snapshots.length, 1);
  assert.equal(rows().length, 4);
  const snapRow = el.querySelector(".m-pe-hrow.is-snap");
  click(byLabel(snapRow, "Set the history brush source"));
  assert.equal(doc.history.brushSource.snapshot, doc.history.snapshots[0].id);
  assert.match(snapRow.getAttribute("aria-label"), /history brush source/);
  // delete the last step (keyboard on the row)
  const last = rows()[rows().length - 1];
  key(last, "Delete");
  await tick();
  assert.equal(doc.history.steps.length, 1);
  assert.equal(doc.layers.length, 2);
  dispose();
});

test("Properties: transform fields move the layer; an adjustment's sliders edit it in one undo step", async () => {
  const { ed, doc } = editor();
  ed.run("layer.new");
  const l = doc.active;
  ed.change("Paint", () => l.raster.fill({ x: 2, y: 3, w: 5, h: 4 }, [1, 0, 0, 1]));
  const { el, dispose } = mount(await load("properties"), ed);
  assert.equal(el.querySelector(".m-pe-properties").getAttribute("aria-label"), "Properties");
  const x = byLabel(el, "X", "input");
  assert.equal(x.value, "2");
  const steps = doc.history.steps.length;
  key(x, "ArrowUp");
  assert.deepEqual(l.raster.bounds(), { x: 3, y: 3, w: 5, h: 4 });
  assert.equal(doc.history.steps.length, steps + 1);
  doc.undo();
  assert.equal(l.raster.bounds().x, 2);
  click(byLabel(el, "Flip horizontal"));
  assert.equal(doc.history.steps.at(-1).label, "Flip Horizontal");
  // an adjustment layer
  const { addAdjustment } = await import("./panels/adjustments.ts");
  await addAdjustment(ed, "brightness");
  await tick();
  const range = el.querySelector("input[type=range]");
  assert.ok(range, "a slider per parameter");
  const n = doc.history.steps.length;
  range.value = "20";
  range.dispatchEvent(new globalThis.Event("input", { bubbles: true }));
  range.value = "30";
  range.dispatchEvent(new globalThis.Event("input", { bubbles: true }));
  range.dispatchEvent(new globalThis.Event("change", { bubbles: true }));
  assert.equal(doc.active.adjust.params.amount, 30);
  assert.equal(doc.history.steps.length, n + 1, "the drag is one step");
  dispose();
});

test("Histogram: march/image's histogram of the composite, statistics, source picker", async () => {
  const { ed, doc } = editor(16, 16);
  const { statsOf, docHistogram } = await import("./panels/histogram.ts");
  const bins = new Uint32Array(256); bins[10] = 2; bins[20] = 2;
  const s = statsOf(bins);
  assert.equal(s.mean, 15); assert.equal(s.std, 5); assert.equal(s.pixels, 4);
  const hg = docHistogram(ed.entry(), "image");
  assert.equal(hg.l[255], hg.total, "a white document is all at 255");
  const { el, dispose } = mount(await load("histogram"), ed);
  assert.ok(el.querySelector("[role=img]"), "ImageHistogram draws");
  const dl = el.querySelector("dl[aria-label=Statistics]");
  assert.match(dl.textContent, /Mean255\.00/);
  assert.ok(byLabel(el, "Source"), "source picker");
  void doc;
  dispose();
});

test("Navigator: the view rectangle, keyboard pan, zoom buttons", async () => {
  const { ed, e } = editor(400, 300);
  e.view.set({ ...e.view(), zoom: 2, panX: 0, panY: 0 });
  const { el, dispose } = mount(await load("navigator"), ed);
  const stage = byLabel(el, "View position");
  assert.match(stage.getAttribute("aria-valuetext"), /^Showing 0, 0 to 400, 300/);
  const before = e.view().panX;
  key(stage, "ArrowRight");
  assert.ok(e.view().panX < before, "panned right (the document moves left)");
  const z = e.view().zoom;
  click(byLabel(el, "Zoom in"));
  assert.ok(e.view().zoom > z);
  assert.match(ed.said(), /^Zoom \d/);
  dispose();
});

test("Info: the color and position under the pointer, readouts, document line", async () => {
  const { ed, doc } = editor(10, 10);
  const { sampleAt, readout } = await import("./panels/info.ts");
  assert.deepEqual(sampleAt(doc, 3, 3).map((v) => Math.round(v * 255)), [255, 255, 255, 255]);
  assert.deepEqual(readout([1, 0, 0, 1], "rgb"), [["R", "255"], ["G", "0"], ["B", "0"]]);
  assert.equal(readout([1, 0, 0, 1], "hsb")[0][1], "0°");
  assert.equal(readout([0, 0, 0, 1], "cmyk").length, 4);
  const { el, dispose } = mount(await load("info"), ed);
  ed.shared.pointer = [4, 5];
  ed.emit("doc:change", { entry: ed.entry(), pointer: [4, 5] });
  flushLater();
  await tick();
  const pos = el.querySelector("dl[aria-label=Position]");
  assert.match(pos.textContent, /X4 pxY5 px/);
  assert.match(byLabel(el, "First color readout").textContent, /R255G255B255/);
  assert.match(el.querySelector(".m-pe-idoc").textContent, /10 × 10 px/);
  dispose();
});

test("Actions: record editor commands into an action, play it back, switch a step off, export / import", async () => {
  const { ed, doc } = editor();
  const { el, dispose } = mount(await load("actions"), ed);
  const tree = el.querySelector("[role=tree]");
  assert.equal(tree.getAttribute("aria-label"), "Actions");
  assert.ok(el.querySelector(".m-pe-arow.is-set"), "the Default Actions set");
  click(byLabel(el, "Create new action"));
  await tick();
  assert.ok(el.querySelector(".m-pe-arow.is-recording"), "recording into the new action");
  ed.run("layer.new");
  click(byLabel(el, "Stop recording"));
  await tick();
  const sets = ed.shared.actionSets();
  const action = sets[0].actions.at(-1);
  assert.equal(action.steps.length, 1);
  assert.equal(action.steps[0].command, "layer.new");
  assert.equal(doc.layers.length, 2);
  click(byLabel(el, "Play selection"));
  await wait(10);
  assert.equal(doc.layers.length, 3, "played: one more layer");
  // the step row: switch it off, playing does nothing
  const stepRow = el.querySelector(".m-pe-arow.is-step");
  assert.ok(stepRow);
  click(stepRow);
  key(stepRow, " ");
  await tick();
  assert.equal(ed.shared.actionSets()[0].actions.at(-1).steps[0].enabled, false);
  // export / import (ids renewed)
  const { exportActionSets } = await import("../../../image/doc/index.ts");
  const n = ed.shared.actionSets().length;
  assert.equal(ed.shared.importActions(exportActionSets([ed.shared.actionSets()[0]])), 1);
  assert.equal(ed.shared.actionSets().length, n + 1);
  assert.notEqual(ed.shared.actionSets()[n].id, ed.shared.actionSets()[0].id);
  dispose();
});

test("Comments: write on the active layer, resolve, show resolved, undo", async () => {
  const { ed, doc } = editor();
  const { el, dispose } = mount(await load("comments"), ed);
  assert.ok(el.textContent.includes("No open comments"));
  const box = el.querySelector("textarea");
  box.value = "Brighter sky";
  box.dispatchEvent(new globalThis.Event("input", { bubbles: true }));
  await tick();
  click([...el.querySelectorAll("button")].find((b) => b.textContent === "Comment"));
  await tick();
  assert.equal(doc.layers[0].comments.length, 1);
  const row = el.querySelector(".m-pe-cmrow");
  assert.match(row.getAttribute("aria-label"), /Background: Brighter sky/);
  click(row.querySelector("[aria-label=Resolve]"));
  await tick();
  assert.equal(doc.layers[0].comments[0].resolved, true);
  assert.equal(el.querySelectorAll(".m-pe-cmrow").length, 0, "resolved ones are hidden");
  doc.undo();
  await tick();
  assert.equal(el.querySelectorAll(".m-pe-cmrow").length, 1);
  doc.undo();
  assert.equal(doc.layers[0].comments?.length ?? 0, 0);
  void hasRaster; void pathFromSelection;
  dispose();
});
