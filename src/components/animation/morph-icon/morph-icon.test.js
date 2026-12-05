import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { MorphIcon, MORPH_ICONS, morphShape } = await import("./index.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };

test("morphShape: own icons, then MORPH_ICONS, else a d as given; every built-in shape has the same commands", () => {
  assert.equal(morphShape("menu"), MORPH_ICONS.menu);
  assert.equal(morphShape("dot", { dot: "M1 1L2 2L3 3L4 4Z" }), "M1 1L2 2L3 3L4 4Z");
  assert.equal(morphShape("M0 0Z"), "M0 0Z");
  const sig = (d) => d.replace(/[^MLZ]/g, "");
  for (const [n, d] of Object.entries(MORPH_ICONS)) assert.equal(sig(d), sig(MORPH_ICONS.play), n);
});

test("MorphIcon: draws the shape; a new name morphs on the engine (or lands at once under reduced motion); label makes it an image", async () => {
  const name = signal("menu");
  setReducedMotion(true);
  const m = mount(() => h(MorphIcon, { get name() { return name(); } }));
  const svg = m.el.querySelector("svg"), path = svg.querySelector("path");
  assert.equal(svg.getAttribute("aria-hidden"), "true");
  assert.equal(path.getAttribute("d"), MORPH_ICONS.menu);
  name.set("close");
  await tick();
  assert.equal(path.getAttribute("d"), MORPH_ICONS.close, "reduced motion: at once");
  setReducedMotion(false);
  name.set("menu");
  await tick(30);
  const mid = path.getAttribute("d");
  assert.notEqual(mid, MORPH_ICONS.close, "the morph has started");
  await tick(600);
  assert.equal(path.getAttribute("d"), MORPH_ICONS.menu, "and ends exactly on the shape");
  m.dispose();
  const l = mount(() => h(MorphIcon, { name: "play", label: "Play", size: 32 }));
  const s = l.el.querySelector("svg");
  assert.equal(s.getAttribute("role"), "img");
  assert.equal(s.getAttribute("aria-label"), "Play");
  assert.equal(s.style.getPropertyValue("inline-size"), "32px");
  l.dispose();
  setReducedMotion(null);
});
