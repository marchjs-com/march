// The PhotoEditor's dialogs: each one opens, its controls change values, OK changes the document in one history step and
// Cancel (or Escape) leaves none. Runs headless (installDom); English is pinned.
import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
installDom({ url: "http://localhost/" });
const { locale, messages } = await import("../../../core/i18n.ts");
locale.set("en");
const { Editor } = await import("./editor.ts");
const { coreCommands } = await import("./commands.ts");
const { openDialog } = await import("./dialogs/index.ts");
const { select, Mask } = await import("../../../image/doc/index.ts");
await import("../../../image/ops/brightness.ts");

const tick = async (n = 12) => { for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 2)); };
const editor = (o = {}) => {
  const ed = new Editor();
  // installTools(ed) starts the airbrush clock (it keeps the process alive): the dialogs need no tools
  ed.addCommand(...coreCommands());
  const e = ed.newDoc({ width: 40, height: 30, background: o.background ?? "white" });
  if (o.layer !== false) e.doc.change("Setup", () => {
    const l = e.doc.add(e.doc.newPixelLayer("Paint"));
    l.raster.fill({ x: 10, y: 8, w: 16, h: 12 }, [0.9, 0.2, 0.1, 1]);
    e.doc.activeId = l.id; e.doc.selected = [l.id];
  });
  e.doc.history.clear();
  return { ed, doc: e.doc };
};
const host = () => [...document.querySelectorAll(".m-pe-dlg")].pop();
const frame = () => host()?.closest(".m-dialog") ?? host()?.parentElement?.parentElement;
const all = (sel) => [...(frame() ?? document).querySelectorAll(sel)];
/** Open a dialog and wait for its module and first render: { p } holds the dialog's promise. */
async function open(ed, what, data, ctx) {
  const DLG = ".m-pe-dlg, .m-dialog, [data-ok], [data-cancel]";
  const before = new Set(document.querySelectorAll(DLG));
  const p = openDialog(ed, what, data, ctx);
  let settled = false;
  Promise.resolve(p).then(() => { settled = true; }, () => { settled = true; });
  await tick();
  // the dialog's module loads on demand: on a loaded CI runner that can take longer than the ticks above (at most 3 s)
  for (let i = 0; i < 150 && !settled && [...document.querySelectorAll(DLG)].every((d) => before.has(d)); i++) await tick(10);
  await tick();
  return { p };
}
const ok = async (d) => { frame().querySelector("[data-ok]").click(); await tick(); return d.p; };
const cancel = async (d) => { frame().querySelector("[data-cancel]").click(); await tick(); return d.p; };
const escape = async (d) => { (document.activeElement ?? host()).dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); await tick(); return d.p; };

/** The control a label names: aria-label, or the Field label's `for` (a segmented control: its radiogroup). */
function control(label) {
  const named = all("[aria-label]").filter((el) => el.getAttribute("aria-label") === label && (/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName) || el.getAttribute("role") === "radiogroup"));
  const byAria = named.find((el) => el.classList.contains("m-number")) ?? named[0];
  if (byAria) return byAria;
  const lab = all("label").find((l) => l.textContent.trim() === label);
  const id = lab?.getAttribute("for");
  let el = id ? document.getElementById(id) : lab?.querySelector("input,select,textarea");
  if (!el) throw new Error(`no control "${label}"`);
  if (el.getAttribute("role") === "radio") el = el.closest("[role=radiogroup]");
  return el;
}
const nudge = (label, times = 1, key = "ArrowUp") => { const el = control(label); for (let i = 0; i < times; i++) el.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true })); };
function choose(label, text) {
  const el = control(label);
  if (el.getAttribute("role") === "radiogroup") {
    const b = [...el.querySelectorAll("[role=radio]")].find((x) => x.textContent.trim() === text);
    assert.ok(b, `option "${text}" in "${label}"`);
    b.click();
    return;
  }
  const i = [...el.querySelectorAll("option")].findIndex((o) => o.textContent.trim() === text);
  assert.ok(i >= 0, `option "${text}" in "${label}"`);
  el.selectedIndex = i;
  el.dispatchEvent(new Event("change", { bubbles: true }));
}
function checkBox(label, on = true) { const el = control(label); el.checked = on; el.dispatchEvent(new Event("change", { bubbles: true })); }
function type(label, text) { const el = control(label); el.value = text; el.dispatchEvent(new Event("input", { bubbles: true })); }
const steps = (doc) => doc.history.index;
const px = (doc, x, y) => { const l = doc.active; return [...l.raster.read(x, y, 1, 1)].map((v) => Math.round(v * 100) / 100); };
const selectRect = (doc, x, y, w, h) => doc.change("Select", () => select.combine(doc, select.rectMask(doc, { x, y, w, h }), "new"));

test("Kit: Enter runs OK, Escape cancels, a preview leaves no step", async () => {
  const { ed, doc } = editor();
  selectRect(doc, 10, 8, 16, 12);
  const before = steps(doc);
  let p = await open(ed, "modify", "expand");
  assert.ok(doc.selection.get(9, 8) > 0, "the preview expands the selection on the canvas");
  assert.equal(doc.history.busy, true, "the preview is an open transaction");
  await escape(p);
  assert.equal(steps(doc), before, "Escape: no step");
  assert.equal(doc.selection.get(5, 8), 0);
  p = await open(ed, "modify", "expand");
  nudge("Expand By", 2);
  host().dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
  await tick();
  assert.equal(await p.p, true);
  assert.equal(steps(doc), before + 1, "Enter = OK: one step");
  assert.ok(doc.selection.get(4, 8) > 0, "expanded by 6");
});

test("Select › Modify: every kind, one step each, Cancel none", async () => {
  for (const how of ["expand", "contract", "border", "smooth", "feather"]) {
    const { ed, doc } = editor();
    selectRect(doc, 10, 8, 16, 12);
    const sel0 = doc.selection.clone(), n = steps(doc);
    await cancel(await open(ed, "modify", how));
    assert.equal(steps(doc), n, `${how}: cancel`);
    assert.deepEqual([...doc.selection.data], [...sel0.data], `${how}: selection back`);
    await ok(await open(ed, "modify", how));
    assert.equal(steps(doc), n + 1, `${how}: one step`);
    assert.notDeepEqual([...(doc.selection?.data ?? [])], [...sel0.data], `${how}: changed`);
  }
});

test("Image Size, Canvas Size, Rotate, Trim", async () => {
  let { ed, doc } = editor();
  let p = await open(ed, "imageSize");
  const w = control("Width");
  nudge("Width", 10);
  await ok(p);
  assert.equal(doc.width, 50);
  assert.equal(doc.height, 38, "proportions kept");
  assert.equal(steps(doc), 1);
  ({ ed, doc } = editor());
  p = await open(ed, "imageSize");
  nudge("Width", 3);
  await cancel(p);
  assert.equal(doc.width, 40);
  assert.equal(steps(doc), 0);
  void w;

  ({ ed, doc } = editor());
  p = await open(ed, "canvasSize");
  nudge("Width", 4); nudge("Height", 2);
  all("button").find((b) => b.getAttribute("aria-label") === "Anchor top left").click();
  await ok(p);
  assert.deepEqual([doc.width, doc.height], [44, 32]);
  assert.equal(steps(doc), 1);
  assert.deepEqual(px(doc, 10, 8).slice(0, 3), [0.9, 0.2, 0.1], "anchored top left: pixels stay");

  ({ ed, doc } = editor());
  p = await open(ed, "rotateAny");
  choose("Direction", "° Clockwise");
  nudge("Angle", 75);
  await ok(p);
  assert.deepEqual([doc.width, doc.height], [30, 40], "90° clockwise swaps the sides");
  assert.equal(steps(doc), 1);

  ({ ed, doc } = editor({ background: "transparent" }));
  p = await open(ed, "trim");
  await ok(p);
  assert.deepEqual([doc.width, doc.height], [16, 12]);
  assert.equal(steps(doc), 1);
});

test("Edit › Fill and Stroke: blend mode and opacity, live preview, one step", async () => {
  let { ed, doc } = editor();
  selectRect(doc, 0, 0, 8, 8);
  let n = steps(doc);
  let p = await open(ed, "fill");
  choose("Contents", "Black");
  assert.deepEqual(px(doc, 2, 2), [0, 0, 0, 1], "preview on the canvas");
  await cancel(p);
  assert.equal(steps(doc), n);
  assert.equal(px(doc, 2, 2)[3], 0, "cancel puts the pixels back");
  p = await open(ed, "fill");
  choose("Contents", "White");
  nudge("Opacity", 50, "ArrowDown");
  await ok(p);
  assert.equal(steps(doc), n + 1);
  assert.equal(px(doc, 2, 2)[3], 0.5, "50 % white");
  assert.equal(px(doc, 20, 20)[3], 0, "outside the selection untouched");

  ({ ed, doc } = editor());
  doc.change("Select", () => { doc.selection = null; });
  n = steps(doc);
  p = await open(ed, "stroke");
  choose("Location", "Outside");
  await ok(p);
  assert.equal(steps(doc), n + 1);
  assert.equal(px(doc, 8, 10)[3], 1, "a stroke outside the layer's pixels");
  assert.equal(px(doc, 0, 0)[3], 0);
});

test("Edit › Fade, Content-Aware Fill, Generative Fill without a plug-in", async () => {
  let { ed, doc } = editor();
  selectRect(doc, 0, 0, 8, 8);
  ed.fillSelection([0, 0, 1, 1]);
  const n = steps(doc);
  let p = await open(ed, "fade");
  nudge("Opacity", 50, "ArrowDown");
  await ok(p);
  assert.equal(steps(doc), n + 1);
  assert.equal(px(doc, 2, 2)[3], 0.5, "the fill faded to 50 %");
  doc.undo();
  assert.equal(px(doc, 2, 2)[3], 1);

  ({ ed, doc } = editor());
  selectRect(doc, 14, 10, 4, 4);
  const m = steps(doc);
  p = await open(ed, "contentFill");
  checkBox("Sample all layers");
  await ok(p);
  assert.equal(steps(doc), m + 1);

  ({ ed, doc } = editor());
  selectRect(doc, 14, 10, 4, 4);
  p = await open(ed, "generativeFill");
  assert.match(host().textContent, /plug-in/);
  const go = all("button").find((b) => b.textContent.includes("Content-Aware Fill"));
  go.click();
  await tick(20);
  assert.ok(all("[data-ok]").length, "content-aware fill opened instead");
  await cancel({ p: Promise.resolve() });
});

test("Edit › Define Pattern / Brush, Pattern Fill layer", async () => {
  const { ed, doc } = editor();
  selectRect(doc, 10, 8, 8, 8);
  let p = await open(ed, "definePattern");
  type("Name", "Red block");
  await ok(p);
  const pat = ed.shared.patterns.at(-1);
  assert.equal(pat.name, "Red block");
  assert.deepEqual([pat.width, pat.height], [8, 8]);
  p = await open(ed, "defineBrush");
  await ok(p);
  assert.equal(ed.shared.brushPresets.at(-1).tip.type, "image");
  const n = steps(doc), layers = doc.all().length;
  p = await open(ed, "patternFill");
  choose("Pattern", "Red block");
  assert.equal(doc.all().length, layers + 1, "preview layer");
  await cancel(p);
  assert.equal(doc.all().length, layers);
  assert.equal(steps(doc), n);
  p = await open(ed, "patternFill");
  await ok(p);
  assert.equal(doc.all().at(-1).kind, "fill");
  assert.equal(steps(doc), n + 1);
});

test("Edit › Content-Aware Scale, Auto-Align, Auto-Blend", async () => {
  let { ed, doc } = editor();
  let p = await open(ed, "contentScale");
  nudge("Width", 25, "ArrowDown");
  await ok(p);
  assert.equal(doc.active.raster.bounds().w, 12);
  assert.equal(steps(doc), 1);

  ({ ed, doc } = editor());
  doc.change("Second", () => { const l = doc.add(doc.newPixelLayer("B")); l.raster.fill({ x: 12, y: 9, w: 16, h: 12 }, [0.9, 0.2, 0.1, 1]); doc.selected = doc.layers.slice(1).map((x) => x.id); });
  doc.history.clear();
  p = await open(ed, "autoAlign");
  choose("Projection", "Reposition");
  await ok(p);
  assert.equal(steps(doc), 1);
  p = await open(ed, "autoBlend");
  await ok(p);
  assert.equal(steps(doc), 2);
  assert.ok(doc.layers.slice(1).some((l) => l.mask), "masks made");
});

test("Layer Style: effects switch on, live preview, one step; Cancel restores", async () => {
  const { ed, doc } = editor();
  let p = await open(ed, "layerStyle");
  checkBox("Drop Shadow enabled");
  await tick();
  assert.ok(doc.active.styles?.dropShadow?.[0]?.enabled, "the preview draws the shadow");
  await cancel(p);
  assert.equal(doc.active.styles, undefined);
  assert.equal(steps(doc), 0);
  p = await open(ed, "layerStyle");
  const tab = all("[role=tab]").find((b) => b.textContent.trim() === "Stroke");
  tab.click();
  await tick();
  assert.equal(frame().querySelector("[data-page]").getAttribute("data-page"), "stroke");
  nudge("Size", 2);
  choose("Position", "Inside");
  await ok(p);
  const s = doc.active.styles.stroke[0];
  assert.equal(s.enabled, true);
  assert.equal(s.size, 5);
  assert.equal(s.position, "inside");
  assert.equal(steps(doc), 1);
  assert.equal(all("[role=tab]").length, 0, "closed");
});

test("Select › Color Range, Select and Mask, Load Selection, Find Layers", async () => {
  let { ed, doc } = editor();
  ed.setColor("fg", [0.9, 0.2, 0.1, 1]);
  let p = await open(ed, "colorRange");
  assert.ok(doc.selection?.get(12, 10) > 200, "preview selects the red block");
  nudge("Fuzziness", 5);
  await ok(p);
  assert.equal(steps(doc), 1);
  assert.equal(doc.selection.get(2, 2), 0);

  ({ ed, doc } = editor());
  selectRect(doc, 10, 8, 16, 12);
  let n = steps(doc);
  p = await open(ed, "selectAndMask");
  nudge("Feather", 2);
  choose("Output To", "New Layer");
  const layers = doc.all().length;
  await ok(p);
  assert.equal(steps(doc), n + 1);
  assert.equal(doc.all().length, layers + 1, "a new layer");

  ({ ed, doc } = editor());
  selectRect(doc, 0, 0, 5, 5);
  doc.change("Save", () => select.saveToChannel(doc));
  doc.change("Deselect", () => select.deselect(doc));
  n = steps(doc);
  p = await open(ed, "loadSelection");
  checkBox("Invert");
  await ok(p);
  assert.equal(steps(doc), n + 1);
  assert.equal(doc.selection.get(1, 1), 0);
  assert.equal(doc.selection.get(30, 20), 255);

  ({ ed, doc } = editor());
  p = await open(ed, "findLayers");
  type("Name", "pai");
  await tick();
  assert.match(host().textContent, /1 found/);
  await ok(p);
  assert.deepEqual(doc.selected, [doc.layers[1].id]);
});

test("Image › Mode, Depth, Profiles", async () => {
  let { ed, doc } = editor();
  await open(ed, "mode", "gray");
  assert.equal(doc.mode, "gray");
  assert.equal(steps(doc), 1);
  await open(ed, "depth", 16);
  assert.equal(doc.depth, 16);
  assert.equal(steps(doc), 2);

  ({ ed, doc } = editor());
  let p = await open(ed, "mode", "indexed");
  nudge("Colors", 10, "ArrowDown");
  await cancel(p);
  assert.equal(doc.mode, "rgb");
  p = await open(ed, "mode", "indexed");
  await ok(p);
  assert.equal(doc.mode, "indexed");
  assert.equal(steps(doc), 1);

  ({ ed, doc } = editor());
  p = await open(ed, "assignProfile");
  choose("Profile", "Display P3");
  await ok(p);
  assert.equal(doc.profile, "Display P3");
  assert.equal(steps(doc), 1);
  p = await open(ed, "convertProfile");
  choose("Profile", "sRGB IEC61966-2.1");
  await ok(p);
  assert.equal(doc.profile, "sRGB IEC61966-2.1");
  assert.equal(steps(doc), 2);
});

test("Image › Apply Image, Calculations, New Adjustment Layer, Color Picker", async () => {
  let { ed, doc } = editor();
  let p = await open(ed, "applyImage");
  choose("Blending", "Normal");
  choose("Channel", "Green");
  await ok(p);
  assert.equal(steps(doc), 1);
  assert.deepEqual(px(doc, 12, 10).slice(0, 3), [0.2, 0.2, 0.2], "the green channel of the composite");

  ({ ed, doc } = editor());
  p = await open(ed, "calculations");
  await ok(p);
  assert.equal(doc.channels.length, 1);
  assert.equal(steps(doc), 1);

  ({ ed, doc } = editor());
  p = await open(ed, "adjustmentLayer", "brightness");
  assert.equal(doc.all().at(-1).kind, "adjustment", "previewed");
  await cancel(p);
  assert.equal(doc.all().some((l) => l.kind === "adjustment"), false);
  p = await open(ed, "adjustmentLayer", "brightness");
  nudge("Amount", 3);
  await ok(p);
  const adj = doc.all().at(-1);
  assert.equal(adj.adjust.id, "brightness");
  assert.ok(adj.adjust.params.amount > 0);
  assert.equal(steps(doc), 1);

  p = await open(ed, "picker", "bg");
  assert.ok(frame().querySelector(".m-cp-area"), "March's ColorPicker");
  all("[data-add-swatch]")[0].click();
  await cancel(p);
  assert.deepEqual(ed.bg(), [1, 1, 1, 1], "cancel keeps the color");
  assert.equal(ed.swatches().length > 0, true);
});

test("Automation: variables, data sets, batch", async () => {
  const { ed, doc } = editor();
  let p = await open(ed, "variables");
  choose("Variable", "Visibility");
  type("Name", "showPaint");
  await ok(p);
  assert.deepEqual(doc.layers[1].variable, { name: "showPaint", kind: "visibility" });
  assert.equal(steps(doc), 1);

  p = await open(ed, "dataSets");
  type("CSV text", "name,showPaint\nHidden,false\nShown,true\n");
  await tick();
  choose("Data set", "Hidden");
  await cancel(p);
  assert.equal(doc.dataSets.length, 0, "cancel imports nothing");
  p = await open(ed, "dataSets");
  type("CSV text", "name,showPaint\nHidden,false\nShown,true\n");
  await tick();
  choose("Data set", "Hidden");
  await ok(p);
  assert.equal(doc.dataSets.length, 2);
  assert.equal(doc.layers[1].visible, false, "the set is applied");
  assert.equal(steps(doc), 2, "import and apply: one step");

  const { builtinActions, newAction, newActionSet, commandStep } = await import("../../../image/doc/actions.ts");
  void builtinActions;
  ed.shared.actionSets = [newActionSet("Test", [newAction("Add layer", [commandStep("layer.new", { name: "Batched" })])])];
  const before = doc.all().length;
  p = await open(ed, "batch");
  await ok(p);
  assert.equal(doc.all().length, before + 1, "the action ran on the open document");
});

test("View: guides, guide layout, file info, presentation, about, reset, palette", async () => {
  const { ed, doc } = editor();
  let p = await open(ed, "newGuide");
  choose("Orientation", "Vertical");
  assert.equal(doc.guides.length, 1, "preview guide");
  await cancel(p);
  assert.equal(doc.guides.length, 0);
  p = await open(ed, "newGuide");
  choose("Orientation", "Vertical");
  await ok(p);
  assert.equal(doc.guides[0].axis, "x");
  assert.equal(steps(doc), 1);

  p = await open(ed, "guideLayout");
  nudge("Number", 6, "ArrowDown");
  await ok(p);
  assert.deepEqual(doc.guides.map((g) => g.pos), [0, 10, 30, 40], "2 columns of 10 px with a 20 px gutter");
  assert.equal(steps(doc), 2);

  p = await open(ed, "fileInfo");
  type("Author", "Ada");
  type("Copyright notice", "© Ada");
  await ok(p);
  assert.equal(doc.meta.info.author, "Ada");
  assert.equal(steps(doc), 3);
  p = await open(ed, "fileInfo");
  await ok(p);
  assert.equal(steps(doc), 3, "unchanged info: no step");

  p = await open(ed, "presentation");
  assert.ok(frame().querySelector("canvas"));
  await cancel(p);
  p = await open(ed, "about");
  assert.match(host().textContent, /commands/);
  await ok(p);
  p = await open(ed, "resetWorkspace");
  all("button").find((b) => b.textContent.trim() === "Reset").click();
  await tick();
  assert.equal(await p.p, true);

  p = await open(ed, "palette");
  const input = frame().querySelector("input");
  input.value = "select all";
  input.dispatchEvent(new Event("input", { bubbles: true }));
  // the search runs after a short pause: wait for it (a loaded CI runner is slower than 20 ms), at most 2 s
  for (let i = 0; i < 100 && !all("[role=option]")[0]?.textContent.includes("All"); i++) await tick(20);
  assert.ok(all("[role=option]").length > 0);
  assert.equal(all("[role=option]")[0].textContent.includes("All"), true);
  input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
  await tick();
  assert.equal(await p.p, "select.all");
  assert.ok(doc.selection, "the command ran");
});

test("File: New, Export, Quick Export, Save As, Duplicate, Close; Preferences", async () => {
  const { ed, doc } = editor();
  let p = await open(ed, "new");
  nudge("Height", 4, "ArrowDown");
  await ok(p);
  assert.equal(ed.docs().length, 2);
  assert.deepEqual([ed.doc.width, ed.doc.height], [1920, 1076]);
  ed.activate(ed.docs()[0].id);

  const files = [];
  const ctx = { export: (blob, name) => files.push([name, blob.type]), save: (bytes) => files.push(["saved", bytes.length]) };
  p = await open(ed, "export", undefined, ctx);
  await ok(p);
  assert.deepEqual(files.at(-1), ["Untitled-1.png", "image/png"]);
  await open(ed, "quickExport", undefined, ctx);
  await tick(20);
  assert.equal(files.at(-1)[0], "Untitled-1.png");
  p = await open(ed, "saveAs", undefined, ctx);
  choose("Format", "TIFF");
  await ok(p);
  await tick(20);
  assert.deepEqual(files.at(-1), ["Untitled-1.tif", "image/tiff"]);

  p = await open(ed, "duplicateDoc", doc);
  await ok(p);
  await tick(20);
  assert.equal(ed.docs().length, 3);
  ed.activate(ed.docs()[0].id);
  doc.dirtySinceSave = true;
  p = await open(ed, "close", ed.docs()[0].id);
  all("button").find((b) => b.textContent.trim() === "Don't Save").click();
  await tick();
  assert.equal(await p.p, "discard");
  assert.equal(ed.docs().length, 2);

  const hc = ed.prefs().highContrast;
  p = await open(ed, "prefs", "interface");
  checkBox("High contrast", !hc);
  assert.equal(ed.prefs().highContrast, !hc, "applies live");
  await cancel(p);
  assert.equal(ed.prefs().highContrast, hc, "cancel restores");
});

test("Turkish: every dialog string has a translation", async () => {
  const tr = (await import("./dialogs/tr-dialogs.ts")).default;
  const fs = await import("node:fs");
  const dir = new URL("./dialogs/", import.meta.url);
  const missing = [];
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".ts") && x !== "tr-dialogs.ts")) {
    const src = fs.readFileSync(new URL(f, dir), "utf8");
    for (const m of src.matchAll(/\bt`((?:[^`\\]|\\.)*)`/g)) {
      let i = 0;
      const key = m[1].replace(/\$\{(?:[^{}]|\{[^{}]*\})*\}/g, () => `{${i++}}`);
      if (!(key in tr)) missing.push(`${f}: ${key}`);
    }
  }
  assert.deepEqual(missing, []);
  void messages;
});
