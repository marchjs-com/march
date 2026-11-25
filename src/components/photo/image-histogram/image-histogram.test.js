import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { locale } = await import("../../../core/i18n.ts");
locale.set("en");
const { raster } = await import("../../../image/raster.ts");
const { histogram } = await import("../../../image/analysis.ts");
const { ImageHistogram, histogramOf, summarizeHistogram } = await import("./index.ts");

/** 100 px: `white` of them pure white, the rest a linear 0.2 grey (a midtone once encoded). */
function picture(white) {
  const r = raster(10, 10);
  for (let p = 0; p < 100; p++) { const v = p < white ? 1 : 0.2; r.data.set([v, v, v, 1], p * 4); }
  return r;
}
const mount = (props) => {
  const el = document.createElement("div");
  document.body.appendChild(el);
  const dispose = render(() => h(ImageHistogram, { motion: false, ...props }), el);
  return { el, dispose };
};

test("histogramOf reads a Raster, a Histogram and ImageData alike; summarizeHistogram gives tone shares", () => {
  const r = picture(5), hg = histogramOf(r);
  assert.equal(hg.total, 100);
  assert.equal(histogramOf(hg), hg, "a Histogram passes through");
  const px = { width: 2, height: 1, data: new Uint8ClampedArray([255, 255, 255, 255, 0, 0, 0, 255]) };
  const hi = histogramOf(px);
  assert.equal(hi.l[255], 1);
  assert.equal(hi.l[0], 1);
  const s = summarizeHistogram(hg);
  assert.ok(Math.abs(s.midtones - 0.95) < 1e-9 && Math.abs(s.highlights - 0.05) < 1e-9);
  assert.ok(Math.abs(s.clipHigh - 0.05) < 1e-9);
  assert.equal(summarizeHistogram(null).empty, true);
});

test("ImageHistogram: an image with a spoken summary; clipping markers are toggle buttons that call onClip", () => {
  const src = signal(picture(5));
  const calls = [];
  const { el, dispose } = mount({ source: src, onClip: (side, on) => calls.push([side, on]) });
  const img = el.querySelector("[role=img]");
  assert.equal(img.getAttribute("aria-label"), "Histogram: mostly midtones; 5% highlights clipped");
  const [low, high] = el.querySelectorAll(".m-ih-clip");
  assert.equal(low.tagName, "BUTTON");
  assert.equal(low.getAttribute("aria-pressed"), "false");
  assert.ok(high.classList.contains("is-clipped"), "the highlight end clips");
  assert.ok(!low.classList.contains("is-clipped"));
  assert.match(high.getAttribute("aria-label"), /^Show clipped highlights \(5%\)$/);
  high.click();
  assert.equal(high.getAttribute("aria-pressed"), "true");
  low.click();
  high.click();
  assert.deepEqual(calls, [["high", true], ["low", true], ["high", false]]);
  dispose();
});

test("ImageHistogram: a new source is counted again (throttled), Histogram sources too", async () => {
  const src = signal(picture(0));
  const { el, dispose } = mount({ source: src });
  const label = () => el.querySelector("[role=img]").getAttribute("aria-label");
  assert.equal(label(), "Histogram: mostly midtones");
  src.set(histogram(picture(60)));
  await new Promise((r) => setTimeout(r, 200));
  assert.equal(label(), "Histogram: mostly highlights; 60% highlights clipped");
  dispose();
});

test("ImageHistogram: mode, height, own texts, clipping off, controlled clip state", () => {
  const { el, dispose } = mount({
    source: picture(5), mode: "channels", height: 120, label: "Tones", class: "mine", clip: { low: true },
    labels: { clipLow: "Dark ends", clipHigh: "Bright ends", summary: (s) => `${Math.round(s.midtones * 100)} mid` },
  });
  const root = el.querySelector(".m-ih");
  assert.ok(root.classList.contains("mine") && root.classList.contains("m-ih-channels"));
  assert.equal(root.style.getPropertyValue("--m-ih-height"), "120px");
  assert.equal(el.querySelector("[role=img]").getAttribute("aria-label"), "Tones: 95 mid");
  const [low] = el.querySelectorAll(".m-ih-clip");
  assert.equal(low.getAttribute("aria-pressed"), "true");
  assert.match(low.getAttribute("aria-label"), /^Dark ends/);
  const off = mount({ source: picture(5), clipping: false });
  assert.equal(off.el.querySelectorAll(".m-ih-clip").length, 0);
  const none = mount({ source: null });
  assert.equal(none.el.querySelector("[role=img]").getAttribute("aria-label"), "Histogram: no image");
  off.dispose(); none.dispose(); dispose();
});
