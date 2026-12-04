import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render } = await import("../../../index.ts");
const { locale } = await import("../../../core/i18n.ts");
locale.set("en");
const { studio, transport, emptyProject, addTrack, addClip } = await import("../../../studio/index.ts");
const { VideoViewer } = await import("./index.ts");

const mount = (view) => { const el = document.createElement("div"); document.body.appendChild(el); return [el, render(view, el)]; };
const key = (el, k, more = {}) => el.dispatchEvent(Object.assign(new Event("keydown", { bubbles: true, cancelable: true }), { key: k, ...more }));
const make = () => {
  let p = emptyProject({ name: "Demo", fps: 30 });
  p = addTrack(p, { id: "v", kind: "video" });
  p = addClip(p, { track: "v", start: 0, in: 0, out: 10, src: "a.mp4" });
  return studio(p);
};
const label = (el, cls) => el.querySelector(`.${cls}`)?.getAttribute("aria-label");

test("VideoViewer: a labelled region with the picture, timecode, guides and the transport bar; onReady gets the api", () => {
  const s = make();
  let api = null;
  const [el, dispose] = mount(() => h(VideoViewer, { studio: s, onReady: (a) => { api = a; } }));
  const root = el.querySelector(".m-vv");
  assert.equal(root.getAttribute("role"), "region");
  assert.equal(root.getAttribute("aria-label"), "Program monitor");
  assert.match(root.getAttribute("aria-keyshortcuts"), /Space J K L/);
  assert.equal(root.style.getPropertyValue("--m-vv-stage-aspect"), String(1920 / 1080));
  assert.equal(root.querySelector("canvas").getAttribute("role"), "img");
  assert.equal(root.querySelector("canvas").getAttribute("aria-label"), "Demo");
  assert.equal(root.querySelector(".m-vv-tc").textContent, "00:00:00:00");
  assert.ok(root.querySelector(".m-vv-guides").hidden, "guides start hidden");
  assert.equal(root.querySelector(".m-vv-bar").getAttribute("role"), "toolbar");
  assert.deepEqual(["m-vv-start", "m-vv-back", "m-vv-play", "m-vv-fwd", "m-vv-end", "m-vv-loop", "m-vv-guides-btn", "m-vv-quality", "m-vv-zoom"].map((c) => label(root, c)),
    ["Go to start", "Previous frame", "Play", "Next frame", "Go to end", "Loop", "Guides", "Proxy playback", "Zoom to 100%"]);
  assert.equal(root.querySelector(".m-vv-fs"), null, "no fullscreen button where the browser has none");
  assert.equal(root.querySelector(".m-vv-time").textContent, "00:00:00:00 / 00:00:10:00");
  assert.equal(root.querySelector(".m-sr-only").getAttribute("aria-live"), "polite");
  assert.ok(api && api.renderer && api.transport && api.canvas === root.querySelector("canvas") && typeof api.drawAt === "function");
  dispose();
});

test("VideoViewer: keyboard: Space plays / pauses, arrows step frames (Shift: 1 s), Home / End, J / K / L shuttle", () => {
  const s = make(), tp = transport({ duration: () => s.duration() });
  const [el, dispose] = mount(() => h(VideoViewer, { studio: s, transport: tp }));
  const root = el.querySelector(".m-vv");
  key(root, " "); assert.equal(tp.playing(), true);
  assert.equal(label(root, "m-vv-play"), "Pause");
  key(root, " "); assert.equal(tp.playing(), false);
  tp.seek(0);
  key(root, "ArrowRight"); assert.ok(Math.abs(tp.time() - 1 / 30) < 1e-9);
  assert.ok(Math.abs(s.playhead() - 1 / 30) < 1e-9, "the studio's playhead follows");
  key(root, "ArrowRight", { shiftKey: true }); assert.ok(Math.abs(tp.time() - 31 / 30) < 1e-9);
  key(root, "ArrowLeft"); assert.ok(Math.abs(tp.time() - 1) < 1e-9);
  key(root, "End"); assert.equal(tp.time(), 10);
  key(root, "Home"); assert.equal(tp.time(), 0);
  key(root, "l"); assert.deepEqual([tp.playing(), tp.rate()], [true, 1]);
  key(root, "l"); assert.equal(tp.rate(), 2);
  assert.equal(root.querySelector(".m-vv-rate").textContent, "2×");
  key(root, "j"); assert.equal(tp.rate(), -1);
  key(root, "k"); assert.deepEqual([tp.playing(), tp.rate()], [false, 1]);
  const prevented = !key(root, "x");
  assert.equal(prevented, false, "other keys pass through");
  dispose();
});

test("VideoViewer: guides, quality and zoom toggles report their changes", () => {
  const s = make(), seen = [];
  const [el, dispose] = mount(() => h(VideoViewer, { studio: s, onGuideModeChange: (m) => seen.push(m), onProxyChange: (v) => seen.push(v), onScaleChange: (v) => seen.push(v) }));
  const root = el.querySelector(".m-vv");
  assert.equal(root.querySelector(".m-vv-quality").getAttribute("aria-pressed"), "true");
  root.querySelector(".m-vv-guides-btn").click();
  assert.ok(!root.querySelector(".m-vv-guides").hidden);
  assert.ok(root.querySelector(".m-vv-guides").classList.contains("is-both"));
  root.querySelector(".m-vv-quality").click();
  assert.equal(root.querySelector(".m-vv-quality").getAttribute("aria-pressed"), "false");
  root.querySelector(".m-vv-zoom").click();
  assert.ok(root.querySelector(".m-vv-stage").classList.contains("is-actual"));
  assert.equal(label(root, "m-vv-zoom"), "Zoom to fit");
  root.querySelector(".m-vv-loop").click();
  assert.equal(root.querySelector(".m-vv-loop").getAttribute("aria-pressed"), "true");
  assert.deepEqual(seen, ["both", false, 1]);
  dispose();
});

test("VideoViewer: parts off, own labels, own controls and an overlay slot; aspect override", () => {
  const s = make();
  const [el, dispose] = mount(() => [
    h(VideoViewer, { class: "one", studio: s, timecode: false, guides: false, quality: false, zoom: false, loop: false, aspect: "9:16", labels: { region: "Monitor", play: "Go", stepForward: "Next" } }),
    h(VideoViewer, { class: "two", studio: s, controls: false }),
    h(VideoViewer, { class: "three", studio: s, controls: (api) => h("button", { class: "mine", onClick: () => api.step(5) }, "own"), overlay: (api) => h("i", { class: "boxes" }, String(api.fps())) }),
  ]);
  const one = el.querySelector(".one");
  assert.equal(one.getAttribute("aria-label"), "Monitor");
  assert.equal(label(one, "m-vv-play"), "Go");
  assert.equal(label(one, "m-vv-fwd"), "Next");
  assert.equal(one.querySelector(".m-vv-tc"), null);
  for (const c of ["m-vv-guides-btn", "m-vv-quality", "m-vv-zoom", "m-vv-loop"]) assert.equal(one.querySelector(`.${c}`), null, c);
  assert.equal(one.style.getPropertyValue("--m-vv-stage-aspect"), "0.5625");
  assert.equal(el.querySelector(".two .m-vv-bar"), null);
  const three = el.querySelector(".three");
  assert.ok(three.querySelector(".m-vv-bar.is-own .mine"));
  assert.equal(three.querySelector(".m-vv-frame .m-vv-overlay .boxes").textContent, "30");
  three.querySelector(".mine").click();
  assert.ok(Math.abs(s.playhead() - 5 / 30) < 1e-9);
  dispose();
});

test("VideoViewer: motion off: no nudge, no transitions; with motion a frame step shows the nudge", () => {
  const s = make();
  const [el, dispose] = mount(() => [h(VideoViewer, { class: "still", studio: s, motion: false }), h(VideoViewer, { class: "moving", studio: make() })]);
  const still = el.querySelector(".still"), moving = el.querySelector(".moving");
  assert.ok(still.classList.contains("is-still"));
  key(still, "ArrowRight");
  assert.equal(still.querySelector(".m-vv-nudge").textContent, "");
  assert.ok(!moving.classList.contains("is-still"));
  key(moving, "ArrowRight", { shiftKey: true });
  assert.equal(moving.querySelector(".m-vv-nudge").textContent, "+1 s");
  key(moving, "ArrowLeft");
  assert.equal(moving.querySelector(".m-vv-nudge").textContent, "−1");
  dispose();
});
