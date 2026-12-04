import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render } = await import("../../../index.ts");
const { locale } = await import("../../../core/i18n.ts");
locale.set("en");
const { QualityCompare, meterPosition } = await import("./index.ts");
const { VERDICT_THRESHOLDS } = await import("../../../media-tools/quality.ts");

const mount = (props) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(() => h(QualityCompare, props), el); return { el, dispose }; };
const tick = () => new Promise((r) => setTimeout(r, 0));
const png = (n) => new Blob([new Uint8Array(n)], { type: "image/png" });

test("meterPosition: five equal zones split at the verdict thresholds", () => {
  const th = VERDICT_THRESHOLDS.ssim;
  assert.equal(meterPosition(1, th, 1), 100);
  assert.equal(meterPosition(0.995, th, 1), 80);
  assert.equal(meterPosition(0.98, th, 1), 60);
  assert.equal(meterPosition(0.95, th, 1), 40);
  assert.equal(meterPosition(0.88, th, 1), 20);
  assert.equal(meterPosition(0.1, th, 1), 0);
  assert.equal(meterPosition(Infinity, VERDICT_THRESHOLDS.snr, 80), 100);
  const mid = meterPosition(0.9, th, 1);
  assert.ok(mid > 20 && mid < 40);
});

test("QualityCompare: labelled group, four views, the split slider first; picking flicker reports it and Enter swaps", async () => {
  const seen = [];
  const { el, dispose } = mount({ a: png(400), b: png(100), onViewChange: (v) => seen.push(v), motion: false });
  assert.equal(el.querySelector(".m-qc").getAttribute("aria-label"), "Quality comparison");
  const radios = el.querySelectorAll(".m-qc-controls [role=radio]");
  assert.deepEqual(radios.map((r) => r.textContent), ["Split", "Side by side", "Difference", "Flicker"]);
  await tick(); await tick();
  assert.ok(el.querySelector(".m-qc-stage .m-ba"), "split view is a BeforeAfter");
  assert.equal(el.querySelector(".m-ba-handle").getAttribute("aria-label"), "Compare A and B");
  radios.find((r) => r.textContent === "Flicker").click();
  assert.deepEqual(seen, ["flicker"]);
  const stage = el.querySelector(".m-qc-flicker");
  assert.equal(stage.getAttribute("role"), "button");
  assert.equal(stage.getAttribute("aria-pressed"), "false");
  stage.dispatchEvent(new globalThis.KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  assert.equal(stage.getAttribute("aria-pressed"), "true");
  assert.equal(el.querySelector(".m-qc-which").textContent, "Copy (B)");
  el.querySelectorAll(".m-qc-controls [role=radio]").find((r) => r.textContent === "Side by side").click();
  assert.equal(el.querySelectorAll(".m-qc-side figure").length, 2);
  dispose();
});

test("QualityCompare: own labels and views; views={false} hides the switch; a status line while comparing", async () => {
  const { el, dispose } = mount({ a: png(10), b: png(10), views: ["diff", "split"], labels: { a: "PNG", b: "WebP", diff: "Heat", analyzing: "Working" } });
  assert.deepEqual(el.querySelectorAll(".m-qc-controls [role=radio]").map((r) => r.textContent), ["Heat", "Split"]);
  await tick(); await tick();
  assert.ok(el.querySelector(".m-qc-diff"), "the first offered view is shown");
  assert.equal(el.querySelector(".m-qc-status").textContent, "Working");
  dispose();
  const b = mount({ a: png(10), b: png(10), views: false, scores: false });
  assert.equal(b.el.querySelectorAll("[role=radio]").length, 0);
  assert.equal(b.el.querySelector(".m-qc-scores"), null);
  b.dispose();
});

test("QualityCompare audio: play button and A / B switch, no picture stage", async () => {
  const wav = (n) => new Blob([new Uint8Array(n)], { type: "audio/wav" });
  const { el, dispose } = mount({ a: wav(100), b: wav(50), labels: { a: "WAV", b: "Opus" } });
  await tick();
  assert.equal(el.querySelector(".m-qc-stage"), null);
  assert.deepEqual(el.querySelectorAll("[role=radio]").map((r) => r.textContent), ["WAV", "Opus"]);
  assert.equal(el.querySelectorAll("audio").length, 2);
  assert.ok(el.querySelectorAll("button").find((b) => b.textContent.includes("Play")));
  el.querySelectorAll("[role=radio]")[1].click();
  assert.equal(el.querySelectorAll("[role=radio]")[1].getAttribute("aria-checked"), "true");
  dispose();
});
