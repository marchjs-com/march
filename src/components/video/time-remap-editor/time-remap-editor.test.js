import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { locale } = await import("../../../core/i18n.ts");
locale.set("en");
const { setReducedMotion } = await import("../../../motion/env.ts");
setReducedMotion(false);
const { TimeRemapEditor, remapPresets } = await import("./index.ts");
const R = await import("../../../video/pro/remap.ts");

const key = (el, k, o = {}) => el.dispatchEvent(new globalThis.KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true, ...o }));
const click = (el) => (el.querySelector("button") ?? el).dispatchEvent(new globalThis.MouseEvent("click", { bubbles: true }));
const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} ≈ ${b}`);
const base = () => ({ id: "c", track: "v1", source: { media: "m" }, start: 10, in: 0, out: 4 });
const mount = (props) => {
  const el = document.createElement("div");
  document.body.appendChild(el);
  const dispose = render(() => h(TimeRemapEditor, props), el);
  return { el, root: el.querySelector(".m-tr"), dispose };
};

test("TimeRemapEditor: graph, one segment at 100 %, duration readout, presets as chips", () => {
  const { el, root, dispose } = mount({ clip: base(), fps: 25 });
  assert.equal(root.getAttribute("role"), "group");
  assert.equal(root.getAttribute("aria-label"), "Speed and time remapping");
  const segs = el.querySelectorAll(".m-tr-seg");
  assert.equal(segs.length, 1);
  assert.equal(segs[0].getAttribute("role"), "slider");
  assert.equal(segs[0].getAttribute("aria-valuetext"), "100 %");
  assert.equal(el.querySelectorAll(".m-tr-key").length, 2);
  assert.equal(el.querySelector(".m-tr-new").textContent, "00:00:04:00");
  assert.deepEqual(el.querySelectorAll(".m-tr-preset").map((c) => c.textContent), Object.keys(remapPresets()));
  dispose();
});

test("TimeRemapEditor: keys change a segment's speed, presets and freeze write the clip back", () => {
  const clip = signal(base());
  const { el, dispose } = mount({ "bind:clip": clip, fps: 25, time: 11 });
  key(el.querySelector(".m-tr-seg"), "ArrowDown");
  near(R.speedAt(R.remapOf(clip()), 1), 0.95, 1e-3);
  near(R.lengthOf(clip()), 4 / 0.95, 1e-6);
  const chips = el.querySelectorAll(".m-tr-preset");
  click(chips.find((c) => c.textContent === "Slow 50%"));
  assert.equal(clip().speed, 0.5);
  assert.equal(R.remapOf(clip()), undefined, "constant speed drops the curve");
  click(chips.find((c) => c.textContent === "Reverse"));
  assert.equal(clip().timeMap, "remap");
  near(R.clipSourceAt(clip(), 10), 4);
  clip.set(base());
  click(el.querySelector(".m-tr-freeze-btn"));
  near(R.lengthOf(clip()), 5, 1e-6);
  near(R.clipSourceAt(clip(), 11.5), 1, 1e-6);
  dispose();
});

test("TimeRemapEditor: parts off, own texts, readonly", () => {
  const changes = [];
  const { el, root, dispose } = mount({
    clip: base(), readonly: true, graph: false, presets: false, freeze: false, pitch: false, frames: false, curve: false, duration: false, speedField: false, reverse: false,
    labels: { panel: "Tempo" }, onChange: (c) => changes.push(c), class: "mine",
  });
  assert.equal(root.getAttribute("aria-label"), "Tempo");
  assert.ok(root.classList.contains("mine"));
  assert.ok(root.classList.contains("is-readonly"));
  for (const sel of [".m-tr-graph", ".m-tr-presets", ".m-tr-freeze", ".m-tr-pitch", ".m-tr-duration", ".m-tr-mode", ".m-tr-reverse"]) assert.equal(el.querySelector(sel), null, sel);
  dispose();
  const own = mount({ clip: base(), labels: { speedMode: "Tempo", segmentSpeed: (n) => `Part ${n}` }, presets: { Half: (c) => R.setSpeed(c, 0.5) } });
  assert.equal(own.el.querySelector(".m-tr-seg").getAttribute("aria-label"), "Part 1");
  assert.deepEqual(own.el.querySelectorAll(".m-tr-preset").map((c) => c.textContent), ["Half"]);
  own.dispose();
  const ro = signal(base());
  const r = mount({ "bind:clip": ro, readonly: true });
  key(r.el.querySelector(".m-tr-seg"), "ArrowUp");
  assert.equal(ro().ext, undefined, "readonly: no change");
  r.dispose();
});

test("TimeRemapEditor: motion replaced and off", () => {
  const seen = [];
  const clip = signal(base());
  const a = mount({ "bind:clip": clip, motion: { curve: (el, o) => seen.push(["curve", o.from.length === o.to.length]), preset: (el) => seen.push(["preset"]) } });
  click(a.el.querySelectorAll(".m-tr-preset")[0]);
  assert.deepEqual(seen, [["preset"], ["curve", true]]);
  a.dispose();
  const proto = Object.getPrototypeOf(document.createElement("div"));
  let native = 0;
  proto.animate = function () { native++; return { finished: Promise.resolve(), playState: "finished", playbackRate: 1, cancel() {}, finish() {}, pause() {}, play() {}, addEventListener() {} }; };
  try {
    const off = mount({ "bind:clip": signal(base()), motion: false });
    click(off.el.querySelectorAll(".m-tr-preset")[0]);
    assert.equal(native, 0, "motion={false}: nothing animates");
    off.dispose();
  } finally { delete proto.animate; }
});
