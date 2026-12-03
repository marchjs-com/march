import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render } = await import("../../../index.ts");
const { locale } = await import("../../../core/i18n.ts");
locale.set("en");
const { raster } = await import("../../../image/raster.ts");
const { ImageEditor, editorOps, formatFileSize, QUICK_ADJUSTMENTS } = await import("./index.ts");

const tick = () => new Promise((r) => setTimeout(r, 0));

test("editorOps: crop first, then the look at its strength, then the adjustments; nothing for a fresh state", () => {
  const fresh = { crop: { x: 0, y: 0, w: 1, h: 1, angle: 0 }, look: null, strength: 100, adjust: {} };
  assert.deepEqual(editorOps(fresh, { width: 100, height: 100 }), []);
  const ops = editorOps({ ...fresh, crop: { x: 0.1, y: 0.1, w: 0.5, h: 0.5, angle: 0 }, look: "warm", strength: 50, adjust: { exposure: 0.5, contrast: 0 } }, { width: 100, height: 100 });
  assert.equal(ops[0].type, "crop");
  assert.ok(Math.abs(ops[0].params.w - 0.5) < 1e-9);
  assert.equal(ops.at(-1).type, "exposure");
  assert.equal(ops.at(-1).params.amount, 0.5);
  const lookOps = ops.slice(1, -1);
  assert.ok(lookOps.length > 0 && lookOps.every((o) => o.mix != null && o.mix <= 0.5 + 1e-9), "the look at half strength");
  assert.equal(ops.some((o) => o.type === "contrast"), false, "zero adjustments are left out");
});

test("formatFileSize: kilobytes and megabytes in the page's language", () => {
  assert.equal(formatFileSize(240 * 1024, "en"), "240 kB");
  assert.equal(formatFileSize(2.5 * 1048576, "en"), "2.5 MB");
});

test("ImageEditor: labelled region, steps as a toolbar, the adjust step's slider changes the edit, undo walks it back", async () => {
  const el = document.createElement("div");
  document.body.appendChild(el);
  const seen = [];
  const dispose = render(() => h(ImageEditor, { src: raster(40, 30), start: "adjust", motion: false, size: false, onChange: (ops) => seen.push(ops), onCancel: () => {} }), el);
  await tick();
  const root = el.querySelector(".m-ied");
  assert.equal(root.getAttribute("aria-label"), "Photo editor");
  const tools = el.querySelectorAll(".m-ied-rail button");
  assert.deepEqual(tools.map((b) => b.getAttribute("aria-label") ?? b.textContent), ["Crop", "Filter", "Adjust"]);
  assert.equal(el.querySelector(".m-ied-title").textContent, "Adjust");
  assert.equal(el.querySelectorAll(".m-ied-chips button").length, QUICK_ADJUSTMENTS.length);
  const input = el.querySelector(".m-ied-panel input[type=range]");
  assert.ok(input, "one slider for the picked adjustment");
  input.value = "1";
  input.dispatchEvent(new globalThis.Event("input", { bubbles: true }));
  await tick();
  assert.equal(seen.at(-1).at(-1).type, "exposure");
  const undo = el.querySelectorAll("button").find((b) => /undo/i.test(b.getAttribute("aria-label") ?? ""));
  assert.ok(undo);
  undo.click();
  await tick(); await tick();
  assert.deepEqual(seen.at(-1), [], "undone");
  assert.ok(el.querySelectorAll("button").some((b) => b.textContent === "Cancel"));
  dispose();
});

test("ImageEditor: every text can be replaced; Cancel hides without onCancel; a single step hides the rail", async () => {
  const el = document.createElement("div");
  document.body.appendChild(el);
  const dispose = render(() => h(ImageEditor, { src: raster(10, 10), tools: ["filter"], size: false, motion: false, labels: { editor: "Studio", done: "Save" } }), el);
  await tick();
  assert.equal(el.querySelector(".m-ied").getAttribute("aria-label"), "Studio");
  assert.ok(el.querySelectorAll("button").some((b) => b.textContent === "Save"));
  assert.equal(el.querySelectorAll("button").some((b) => b.textContent === "Cancel"), false);
  assert.equal(el.querySelector(".m-ied-rail"), null);
  dispose();
});
