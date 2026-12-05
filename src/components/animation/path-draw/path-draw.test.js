import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { PathDraw } = await import("./index.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };

test("PathDraw: strokes from data with theme colours; drawn on mount on the motion engine; onDone; label", async () => {
  setReducedMotion(false);
  const done = [];
  const m = mount(() => h(PathDraw, { paths: ["M0 0L10 10", { d: "M5 5L9 9", stroke: "cat-3", width: 4 }], stroke: "accent", trigger: "mount", duration: 60, stagger: 10, label: "Route", onDone: () => done.push(1) }));
  const box = m.el.querySelector(".m-draw");
  assert.equal(box.getAttribute("role"), "img");
  assert.equal(box.getAttribute("aria-label"), "Route");
  const [a, b] = box.querySelectorAll("path");
  assert.equal(a.style.getPropertyValue("stroke"), "var(--m-accent, var(--m-primary))");
  assert.equal(b.style.getPropertyValue("stroke"), "var(--m-cat-3)");
  assert.equal(b.getAttribute("stroke-width"), "4");
  await tick(20);
  assert.equal(a.getAttribute("pathLength"), "1", "drawPath normalizes the length");
  await tick(300);
  assert.deepEqual(done, [1]);
  m.dispose();
  setReducedMotion(null);
});

test("PathDraw: own svg children; reduced motion shows it drawn at once; play draws again", async () => {
  setReducedMotion(true);
  const step = signal(0), done = [];
  const m = mount(() => h(PathDraw, { trigger: "manual", get play() { return step(); }, onDone: () => done.push(step()) },
    h("svg", { viewBox: "0 0 10 10" }, h("circle", { cx: "5", cy: "5", r: "4" }), h("line", { x1: "0", y1: "0", x2: "10", y2: "10" }))));
  assert.equal(m.el.querySelector(".m-draw").getAttribute("aria-hidden"), "true");
  step.set(1);
  await tick(5);
  assert.deepEqual(done, [1]);
  assert.equal(m.el.querySelector("circle").getAttribute("pathLength"), "1");
  step.set(2);
  await tick(5);
  assert.deepEqual(done, [1, 2]);
  m.dispose();
  setReducedMotion(null);
});
