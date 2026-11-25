import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { locale } = await import("../../../core/i18n.ts");
locale.set("en");
const { raster } = await import("../../../image/raster.ts");
const { exposure } = await import("../../../image/ops/exposure.ts");
const { saturation } = await import("../../../image/ops/saturation.ts");
const { vignette } = await import("../../../image/ops/vignette.ts");
const { ImageView, splitOps } = await import("./index.ts");

const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const photo = (w = 40, ht = 30) => { const r = raster(w, ht); for (let i = 0; i < r.data.length; i += 4) { r.data[i] = 0.2; r.data[i + 1] = 0.4; r.data[i + 2] = 0.6; r.data[i + 3] = 1; } return r; };

test("splitOps: CPU prefix up to the last non-colour op, colour ops after it as the GPU suffix, inert ops dropped", () => {
  const a = exposure(0.5), v = vignette(-30), s = saturation(20), off = { ...saturation(10), on: false };
  const { prefix, suffix } = splitOps([a, v, s, off, exposure(0)]);
  assert.deepEqual(prefix.map((o) => o.type), ["exposure", "vignette"]);
  assert.deepEqual(suffix.map((o) => o.type), ["saturation"]);
  assert.deepEqual(splitOps([a, s]).prefix, [], "colour only: everything goes to the LUT");
});

test("ImageView: labelled view, renders an edit list (onRender), api renders and keeps the original", async () => {
  const ops = signal([exposure(1)]);
  const renders = [];
  let api;
  const el = document.createElement("div");
  document.body.appendChild(el);
  const dispose = render(() => h(ImageView, { src: photo(), ops, alt: "Blue wall", onRender: (i) => renders.push(i), api: (a) => (api = a), crossfade: 0 }), el);
  await tick(); await tick();
  const root = el.querySelector(".m-iv");
  assert.equal(root.getAttribute("aria-label"), "Blue wall");
  assert.equal(el.querySelector(".m-iv-stack").getAttribute("role"), "img");
  assert.ok(renders.length >= 1, "a render was drawn");
  assert.equal(renders.at(-1).renderer, "canvas", "no WebGL2 here: the Canvas 2D path");
  assert.equal(api.original().width, 40);
  const out = api.render();
  assert.ok(out.data[0] > 0.2 * 1.9, "exposure +1 EV doubles linear light");
  ops.set([exposure(1), vignette(-50)]);
  await tick(); await tick(); await tick();
  assert.equal(renders.at(-1).width, 40, "the CPU prefix (vignette) rendered and drawn");
  dispose();
});

test("ImageView: hold \\ shows the original; dragging renders the preview raster; maxSide caps the base", async () => {
  const drag = signal(false);
  const renders = [];
  const el = document.createElement("div");
  document.body.appendChild(el);
  const dispose = render(() => h(ImageView, { src: photo(200, 100), ops: [exposure(0.5), vignette(-20)], dragging: drag, previewSide: 50, maxSide: 100, onRender: (i) => renders.push(i), crossfade: 0 }), el);
  await tick(); await tick(); await tick();
  const root = el.querySelector(".m-iv");
  assert.equal(renders.at(-1).width, 100, "capped by maxSide");
  root.dispatchEvent(new globalThis.KeyboardEvent("keydown", { key: "\\", bubbles: true }));
  assert.ok(root.className.includes("is-original"));
  root.dispatchEvent(new globalThis.KeyboardEvent("keyup", { key: "\\", bubbles: true }));
  assert.ok(!root.className.includes("is-original"));
  drag.set(true);
  await tick(); await tick(); await tick();
  assert.deepEqual([renders.at(-1).width, renders.at(-1).preview], [50, true], "preview raster while dragging");
  drag.set(false);
  await tick(); await tick(); await tick();
  assert.deepEqual([renders.at(-1).width, renders.at(-1).preview], [100, false], "full raster on release");
  dispose();
});

test("ImageView: compare split composes BeforeAfter, side shows two labelled panes, own labels", async () => {
  const mode = signal("split");
  const el = document.createElement("div");
  document.body.appendChild(el);
  const dispose = render(() => h(ImageView, { src: photo(), compare: mode, motion: false, labels: { original: "Before", edited: "After" } }), el);
  await tick();
  assert.ok(el.querySelector(".m-ba"), "BeforeAfter");
  assert.equal(el.querySelector(".m-ba-handle").getAttribute("aria-label"), "Before");
  mode.set("side");
  await tick();
  assert.equal(el.querySelector(".m-ba"), null);
  assert.deepEqual(el.querySelectorAll(".m-iv-chip").map((c) => c.textContent), ["Before", "After"]);
  dispose();
});

test("ImageView: zoom composes ZoomPan (the image's size); a press pans, a long still press or \\ shows the original", async () => {
  const zoom = signal(false);
  const zooms = [];
  const el = document.createElement("div");
  document.body.appendChild(el);
  const dispose = render(() => h(ImageView, { src: photo(), get zoom() { return zoom() && { onZoom: (z) => zooms.push(z), controls: ["fit"] }; }, motion: false, crossfade: 0 }), el);
  await tick(); await tick();
  assert.equal(el.querySelector(".m-zp"), null, "off by default");
  zoom.set(true);
  await tick(); await tick();
  const root = el.querySelector(".m-iv");
  assert.ok(el.querySelector(".m-zp .m-iv-stack") && el.querySelector(".m-zp .m-iv-orig"), "edit and original inside ZoomPan");
  assert.equal(root.getAttribute("tabindex"), null, "ZoomPan's view is the tab stop");
  const PE = globalThis.PointerEvent ?? globalThis.MouseEvent ?? globalThis.Event;
  const down = (x) => { const e = new PE("pointerdown", { bubbles: true }); Object.assign(e, { button: 0, clientX: x, clientY: 0 }); el.querySelector(".m-iv-stack").dispatchEvent(e); };
  down(10);
  assert.ok(!root.className.includes("is-original"), "a press alone does not hold (it may be a pan)");
  const mv = new PE("pointermove", { bubbles: true }); Object.assign(mv, { clientX: 40, clientY: 0 });
  el.querySelector(".m-iv-stack").dispatchEvent(mv);
  await tick(500);
  assert.ok(!root.className.includes("is-original"), "a moving press pans");
  root.dispatchEvent(new globalThis.Event("pointerup"));
  down(10);
  await tick(500);
  assert.ok(root.className.includes("is-original"), "a long still press shows the original");
  root.dispatchEvent(new globalThis.Event("pointerup"));
  assert.ok(!root.className.includes("is-original"));
  root.dispatchEvent(new globalThis.KeyboardEvent("keydown", { key: "\\", bubbles: true }));
  assert.ok(root.className.includes("is-original"), "\\ still works");
  dispose();
});
