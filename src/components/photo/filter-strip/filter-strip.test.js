import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { locale } = await import("../../../core/i18n.ts");
locale.set("en");
const { raster } = await import("../../../image/raster.ts");
const { LOOKS } = await import("../../../image/looks.ts");
const { FilterStrip, thumbOf, swatch } = await import("./index.ts");

const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const key = (el, k) => el.dispatchEvent(new globalThis.KeyboardEvent("keydown", { key: k, bubbles: true }));

test("thumbnails: a centred square cut at the thumbnail size; the swatch when there is no photo", () => {
  const r = raster(60, 30);
  for (let x = 0; x < 60; x++) r.data[(0 * 60 + x) * 4] = x / 60;
  const t = thumbOf(r, 100);
  assert.deepEqual([t.width, t.height], [30, 30], "square, not upscaled");
  assert.ok(Math.abs(t.data[0] - 15 / 60) < 1e-6, "cut from the centre");
  assert.deepEqual([thumbOf(raster(400, 300), 64).width, swatch(32).height], [64, 32]);
});

test("FilterStrip: a listbox of Original + every look; press picks, hover previews, leaving clears the preview", async () => {
  const v = signal(null);
  const previews = [];
  const el = document.createElement("div");
  document.body.appendChild(el);
  const dispose = render(() => h(FilterStrip, { "bind:value": v, onPreview: (l) => previews.push(l ? l.id : null), motion: false }), el);
  const list = el.querySelector("[role=listbox]");
  assert.equal(list.getAttribute("aria-label"), "Filters");
  const opts = el.querySelectorAll("[role=option]");
  assert.equal(opts.length, LOOKS.length + 1);
  assert.equal(opts[0].textContent, "Original");
  assert.equal(opts[1].textContent, LOOKS[0].label);
  assert.equal(opts[0].getAttribute("aria-selected"), "true", "nothing picked: Original");
  opts[2].dispatchEvent(new globalThis.Event("pointerenter"));
  assert.equal(previews.at(-1), LOOKS[1].id);
  list.dispatchEvent(new globalThis.Event("pointerleave"));
  assert.equal(previews.at(-1), null);
  opts[2].click();
  assert.equal(v(), LOOKS[1].id);
  assert.equal(opts[2].getAttribute("aria-selected"), "true");
  assert.equal(opts[2].getAttribute("tabindex"), "0", "one tab stop: the picked one");
  await tick(5);
  assert.ok(el.querySelector(".m-fs-canvas.is-ready"), "thumbnails drawn lazily");
  dispose();
});

test("FilterStrip: arrows move focus, Enter picks; the strength slider shows once a look is picked", async () => {
  const v = signal(null), s = signal(100);
  const el = document.createElement("div");
  document.body.appendChild(el);
  const dispose = render(() => h(FilterStrip, { "bind:value": v, "bind:strength": s, labels: { strength: "Amount", looks: { film: "Analog" } } }), el);
  assert.equal(el.querySelector(".m-fs-strength"), null, "no slider for Original");
  const opts = el.querySelectorAll("[role=option]");
  opts[0].focus();
  key(opts[0], "ArrowRight");
  assert.equal(document.activeElement, opts[1]);
  key(opts[1], "Enter");
  assert.equal(v(), LOOKS[0].id);
  await tick();
  assert.ok(el.querySelector(".m-fs-strength"), "strength slider");
  assert.ok(el.querySelector(".m-fs-strength").textContent.includes("Amount"));
  assert.ok(el.querySelectorAll("[role=option]").some((o) => o.textContent === "Analog"), "own look name");
  dispose();
});

test("FilterStrip: own looks, no Original, grid layout, readonly does not pick", () => {
  const v = signal("a");
  const looks = [{ id: "a", label: "Alpha", ops: [] }, { id: "b", label: "Beta", ops: [] }];
  const el = document.createElement("div");
  const dispose = render(() => h(FilterStrip, { looks, original: false, layout: "grid", readonly: true, "bind:value": v, slider: false }), el);
  const opts = el.querySelectorAll("[role=option]");
  assert.deepEqual(opts.map((o) => o.textContent), ["Alpha", "Beta"]);
  assert.ok(el.querySelector(".m-fs").className.includes("m-fs-grid"));
  opts[1].click();
  assert.equal(v(), "a", "readonly");
  assert.equal(el.querySelector(".m-fs-strength"), null, "slider={false}");
  dispose();
});
