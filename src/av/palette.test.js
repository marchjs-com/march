// march/av/palette: colours from pixels, contrast guarantees, fallbacks (no image, tainted canvas), CSS variables.
import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../testing/dom.ts";

installDom({ url: "http://localhost/" });
const { paletteFromPixels, coverPalette, paletteVars, FALLBACK_PALETTE } = await import("./palette.ts");
const { contrast } = await import("../theme/contrast.ts");

const pixels = (parts) => { const out = []; for (const [n, rgb] of parts) for (let i = 0; i < n; i++) out.push(...rgb, 255); return Uint8ClampedArray.from(out); };
const checks = (p) => {
  assert.ok(contrast(p.fg, p.bg) >= 4.5, `fg ${p.fg} on ${p.bg}`);
  assert.ok(contrast(p.muted, p.bg) >= 4.5, `muted ${p.muted} on ${p.bg}`);
  assert.ok(contrast(p.accent, p.bg) >= 3, `accent ${p.accent} on ${p.bg}`);
  assert.ok(contrast(p.onAccent, p.accent) >= 4.5, `onAccent ${p.onAccent} on ${p.accent}`);
  for (const k of ["bg", "fg", "accent", "muted", "onAccent"]) assert.match(p[k], /^#[0-9a-f]{6}$/);
};

test("a dark blue cover with an orange spot: dark bg, orange accent, readable text", () => {
  const p = paletteFromPixels(pixels([[400, [20, 30, 70]], [80, [240, 120, 20]], [96, [30, 40, 90]]]));
  assert.equal(p.dark, true);
  const [r, , b] = [1, 3, 5].map((i) => parseInt(p.accent.slice(i, i + 2), 16));
  assert.ok(r > b, `orange accent: ${p.accent}`);
  checks(p);
});

test("light, grey and mid-tone covers keep every contrast", () => {
  for (const rgb of [[245, 240, 230], [128, 128, 128], [200, 60, 60], [90, 200, 120], [255, 255, 255], [0, 0, 0]]) {
    const p = paletteFromPixels(pixels([[300, rgb], [20, [rgb[2], rgb[0], rgb[1]]]]));
    checks(p);
  }
  assert.equal(paletteFromPixels(pixels([[100, [250, 250, 245]]])).dark, false);
});

test("no opaque pixels → fallback (merged with the given one)", () => {
  assert.deepEqual(paletteFromPixels(new Uint8ClampedArray(16)), FALLBACK_PALETTE);
  assert.equal(paletteFromPixels(new Uint8ClampedArray(0), { fallback: { accent: "#ff0000" } }).accent, "#ff0000");
});

test("coverPalette: no Image → fallback; a tainted canvas → fallback; a readable one → its colours (cached)", async () => {
  assert.deepEqual(await coverPalette("x.png"), FALLBACK_PALETTE);
  globalThis.Image = class { set src(v) { this._src = v; queueMicrotask(() => this.onload()); } get src() { return this._src; } };
  let taint = true, reads = 0;
  globalThis.OffscreenCanvas = class {
    getContext() {
      return { drawImage() {}, getImageData: () => { reads++; if (taint) throw new Error("SecurityError"); return { data: pixels([[576, [20, 30, 70]]]) }; } };
    }
  };
  try {
    assert.deepEqual(await coverPalette("https://other.test/a.png", { size: 8 }), FALLBACK_PALETTE);
    taint = false;
    const p = await coverPalette("/b.png");
    assert.equal(p.dark, true);
    checks(p);
    assert.equal(await coverPalette("/b.png"), await coverPalette("/b.png"));
    assert.equal(reads, 2, "cached per URL");
  } finally { delete globalThis.Image; delete globalThis.OffscreenCanvas; }
});

test("paletteVars: the five custom properties", () => {
  assert.deepEqual(Object.keys(paletteVars(FALLBACK_PALETTE)), ["--m-cover-bg", "--m-cover-fg", "--m-cover-accent", "--m-cover-muted", "--m-cover-on-accent"]);
});
