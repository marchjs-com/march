// SizeTarget: presets by kind, the gauge meter, compress with a fake compressor (progress, result, library), custom size,
// cancel and errors.
import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
if (!globalThis.URL.createObjectURL) { globalThis.URL.createObjectURL = () => "blob:x"; globalThis.URL.revokeObjectURL = () => {}; }
const { h, render } = await import("../../../index.ts");
const { locale } = await import("../../../core/i18n.ts");
locale.set("en");
const { SizeTarget } = await import("./index.ts");
const wait = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const photo = () => new File([new Uint8Array(3_000_000)], "beach.png", { type: "image/png" });
const clip = () => new File([new Uint8Array(40_000_000)], "trip.mp4", { type: "video/mp4" });

const fake = (calls, o = {}) => async (blob, opts) => {
  calls.push(opts);
  opts.onProgress(0.5);
  if (o.fail) throw new Error("Nope");
  if (o.hang) await new Promise((res, rej) => opts.signal.addEventListener("abort", () => rej(Object.assign(new Error("a"), { name: "AbortError" }))));
  const bytes = Math.round(opts.targetBytes * 0.9);
  return { blob: new Blob([new Uint8Array(bytes)], { type: "image/webp" }), bytes, original: blob.size, width: 800, height: 600, quality: 0.8, ratio: bytes / blob.size, passes: 4, fits: true, type: "image/webp" };
};

test("image file: image presets offered, the first one under the file chosen; the gauge is a meter over the target", () => {
  const { el, dispose } = mount(() => h(SizeTarget, { file: photo(), motion: false, compress: fake([]) }));
  const labels = [...el.querySelectorAll(".m-sizet-presets label, .m-sizet-presets [role=radio]")].map((x) => x.textContent);
  assert.ok(labels.some((x) => x.startsWith("Chat image")));
  const meter = el.querySelector("[role=meter]");
  assert.equal(meter.getAttribute("aria-valuenow"), "3000000");
  assert.ok(meter.classList.contains("is-over"));
  assert.match(meter.getAttribute("aria-valuetext"), /\//);
  assert.equal(el.querySelector(".m-sizet-state").textContent, "Over the target");
  dispose();
});

test("video file: image-only presets hidden", () => {
  const { el, dispose } = mount(() => h(SizeTarget, { file: clip(), motion: false, compress: fake([]) }));
  const text = el.querySelector(".m-sizet-presets").textContent;
  assert.ok(!text.includes("Chat image") && text.includes("Messaging") && text.includes("E-mail"));
  dispose();
});

test("compress: target passed, result card with saving, gauge fits, library save, onDone", async () => {
  const calls = [], added = [];
  let done = null;
  const library = { add: async (blob, meta) => { added.push({ blob, meta }); } };
  const { el, dispose } = mount(() => h(SizeTarget, { file: photo(), target: "chat-image", motion: false, compress: fake(calls), library, prefer: "speed", maxWidth: 1600, onDone: (r) => { done = r; } }));
  el.querySelector(".m-sizet-go").click();
  await wait(5);
  assert.equal(calls[0].targetBytes, 1_000_000);
  assert.equal(calls[0].prefer, "speed");
  assert.equal(calls[0].maxWidth, 1600);
  assert.ok(done);
  assert.ok(el.querySelector(".m-sizet-gauge").classList.contains("is-fit"));
  assert.equal(el.querySelector("[role=meter]").getAttribute("aria-valuenow"), "900000");
  assert.equal(el.querySelector(".m-sizet-ratio").textContent, "70% smaller");
  assert.ok(el.querySelector(".m-sizet-result .m-ba"));
  assert.match(el.querySelector(".m-sizet-go").textContent, /Compress again/);
  el.querySelector(".m-sizet-save").click();
  await wait(5);
  assert.equal(added.length, 1);
  assert.match(added[0].meta.name, /^beach-.*\.webp$/);
  assert.equal(added[0].meta.source.from, "size-target");
  assert.equal(el.querySelector(".m-sizet-save").textContent.trim(), "Saved");
  dispose();
});

test("custom size, own labels, parts off", async () => {
  const calls = [];
  const { el, dispose } = mount(() => h(SizeTarget, { file: photo(), target: "custom", customBytes: 2_500_000, motion: false, compare: false, download: false, compress: fake(calls), labels: { compress: "Küçült", smaller: (p) => `-%${p}` } }));
  assert.ok(el.querySelector(".m-sizet-custom input"));
  const go = el.querySelector(".m-sizet-go");
  assert.equal(go.textContent.trim(), "Küçült");
  go.click();
  await wait(5);
  assert.equal(calls[0].targetBytes, 2_500_000);
  assert.equal(el.querySelector(".m-sizet-result .m-ba"), null);
  assert.equal(el.querySelector(".m-sizet-download"), null);
  assert.equal(el.querySelector(".m-sizet-ratio").textContent, "-%25");
  dispose();
});

test("progress ring while working; cancel aborts; errors are alerts", async () => {
  const calls = [];
  const a = mount(() => h(SizeTarget, { file: photo(), motion: false, compress: fake(calls, { hang: true }) }));
  a.el.querySelector(".m-sizet-go").click();
  await wait(5);
  assert.ok(a.el.querySelector(".m-sizet-run svg.m-ring, .m-sizet-run .m-ring"));
  a.el.querySelector(".m-sizet-cancel").click();
  await wait(5);
  assert.equal(calls[0].signal.aborted, true);
  assert.ok(a.el.querySelector(".m-sizet-go"));
  a.dispose();
  let err = null;
  const b = mount(() => h(SizeTarget, { file: photo(), motion: false, compress: fake([], { fail: true }), onError: (e) => { err = e; } }));
  b.el.querySelector(".m-sizet-go").click();
  await wait(5);
  assert.equal(b.el.querySelector(".m-sizet-error").textContent, "Nope");
  assert.equal(err.message, "Nope");
  b.dispose();
});

test("no file: compress disabled, meter says so", () => {
  const { el, dispose } = mount(() => h(SizeTarget, { motion: false }));
  assert.equal(el.querySelector(".m-sizet-go").disabled, true);
  assert.equal(el.querySelector("[role=meter]").getAttribute("aria-valuetext"), "No file");
  dispose();
});
