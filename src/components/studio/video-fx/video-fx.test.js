import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom, Event } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
// the expected texts are English: pin the language (a machine in another language would translate them)
const { locale: testLocale } = await import("../../../core/i18n.ts");
testLocale.set("en");
const { h, render, signal } = await import("../../../index.ts");
const { VideoFx } = await import("./index.ts");
const { vhs } = await import("../../../vfx/filters/vhs.ts");
const { flashGuard } = await import("../../../vfx/analysis.ts");

const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const tick = () => new Promise((r) => setTimeout(r, 0));

test("VideoFx: its own muted looping video behind a named canvas, a play button, the ratio", async () => {
  let ready = null;
  const { el } = mount(() => h(VideoFx, { src: "/media/clip.webm", filters: [vhs()], ratio: "4 / 3", onReady: (fx, video) => { ready = { fx, video }; } }));
  const root = el.querySelector(".m-video-fx");
  assert.equal(root.tagName, "FIGURE");
  const video = root.querySelector("video");
  const on = (k) => !!video[k] || video.hasAttribute(k);
  assert.ok(on("muted") && on("loop") && on("autoplay"), "muted, looping, autoplay by default");
  assert.equal(video.getAttribute("aria-hidden"), "true");
  const canvas = root.querySelector("canvas");
  assert.equal(canvas.getAttribute("role"), "img");
  assert.equal(canvas.getAttribute("aria-label"), "Video with filters");
  assert.equal(root.querySelector(".m-vfx-play").getAttribute("aria-label"), "Play");
  assert.equal(root.style.getPropertyValue("--m-vfx-ratio"), "4 / 3");
  await tick();
  assert.ok(ready && ready.video === video, "onReady gets the renderer and the video");
});

test("VideoFx: without WebGL 2 it says so (own text), the video plays plain", () => {
  const { el } = mount(() => h(VideoFx, { src: "/media/clip.webm", labels: { noGl: "No GPU here" } }));
  const note = el.querySelector(".m-vfx-nogl");
  assert.ok(note, "the test DOM has no WebGL 2");
  assert.equal(note.textContent, "No GPU here");
});

test("VideoFx: compare puts the video and the filtered stage in a BeforeAfter; controls can be off", () => {
  const compare = signal(true);
  const { el } = mount(() => h(VideoFx, { src: "/media/clip.webm", compare, controls: false, labels: { before: "Original" } }));
  const ba = el.querySelector(".m-before-after, .m-ba");
  assert.ok(ba, "BeforeAfter");
  assert.equal(ba.getAttribute("aria-label"), "Compare before and after");
  assert.ok(ba.textContent.includes("Original"));
  assert.equal(el.querySelector(".m-vfx-play"), null);
  compare.set(false);
  assert.equal(el.querySelector(".m-ba"), null);
  assert.ok(el.querySelector(".m-vfx-stage canvas"));
});

test("VideoFx: an outside source has no own video or play button", () => {
  const source = document.createElement("canvas");
  const { el } = mount(() => h(VideoFx, { source, filters: () => [] }));
  const root = el.querySelector(".m-video-fx");
  assert.ok(root.classList.contains("is-external"));
  assert.equal(root.querySelector("video"), null);
  assert.equal(root.querySelector(".m-vfx-play"), null);
});

test("flashGuard (the guard VideoFx runs): calm footage is safe, a 10 Hz full-frame flash is risky and softened", () => {
  const frame = (v) => new Uint8Array(32 * 18 * 4).fill(v);
  const calm = flashGuard();
  let r;
  for (let i = 0; i < 60; i++) r = calm(frame(120), i / 30);
  assert.equal(r.risky, false);
  assert.equal(r.safe, 1);
  const g = flashGuard();
  for (let i = 0; i < 60; i++) r = g(frame(Math.floor(i / 1.5) % 2 ? 250 : 10), i / 30);
  assert.equal(r.risky, true);
  assert.ok(r.flashes > 3 && r.safe < 1);
});
