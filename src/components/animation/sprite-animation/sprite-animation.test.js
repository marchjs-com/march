import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { SpriteAnimation } = await import("./index.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
const { manualClock, step } = await import("../../../motion/engine/clock.ts");
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const tf = (el) => el.style.getPropertyValue("transform");

test("SpriteAnimation: a frame-sized window over the sheet; bind:frame moves the sheet to that cell", async () => {
  const frame = signal(0);
  const m = mount(() => h(SpriteAnimation, { src: "sheet.png", frameWidth: 10, frameHeight: 20, frames: 6, columns: 3, scale: 2, trigger: "manual", label: "Coin", get frame() { return frame(); }, setFrame: (v) => frame.set(v) }));
  const box = m.el.querySelector(".m-sprite"), img = box.querySelector("img");
  assert.equal(box.getAttribute("role"), "img");
  assert.equal(box.style.getPropertyValue("inline-size"), "20px");
  assert.equal(img.style.getPropertyValue("inline-size"), "60px");
  assert.equal(img.style.getPropertyValue("block-size"), "80px");
  assert.equal(tf(img), "translate(0px, 0px)");
  frame.set(4);
  await tick();
  assert.equal(tf(img), "translate(-20px, -40px)", "frame 4: column 1, row 1");
  m.dispose();
});

test("SpriteAnimation: plays on the motion clock (manual), once ends with onEnd; ping-pong turns at the ends", async () => {
  setReducedMotion(false);
  manualClock(true);
  const playing = signal(false), frames = [], ends = [];
  const m = mount(() => h(SpriteAnimation, { src: "s.png", frameWidth: 8, frameHeight: 8, frames: 4, fps: 25, mode: "once", trigger: "manual",
    get playing() { return playing(); }, setPlaying: (v) => playing.set(v), setFrame: (i) => frames.push(i), onEnd: () => ends.push(1) }));
  playing.set(true);
  for (let i = 0; i < 8; i++) step(40);
  assert.deepEqual(frames.slice(0, 3), [1, 2, 3]);
  assert.deepEqual(ends, [1]);
  assert.equal(playing(), false);
  m.dispose();
  const seen = [];
  const p = mount(() => h(SpriteAnimation, { src: "s.png", frameWidth: 8, frameHeight: 8, frames: 3, fps: 25, mode: "pingpong", trigger: "manual", playing: true, setFrame: (i) => seen.push(i) }));
  await tick();
  for (let i = 0; i < 6; i++) step(40);
  assert.deepEqual(seen.slice(0, 5), [1, 2, 1, 0, 1]);
  p.dispose();
  manualClock(false);
  setReducedMotion(null);
});
