import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom, Event } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { ShapeMorph, SHAPES, shapePolygon } = await import("./index.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };

test("ShapeMorph: starts clipped to its shape; a controlled shape changes it (at once under reduced motion); onShape", async () => {
  setReducedMotion(true);
  const shape = signal("circle"), seen = [];
  const m = mount(() => h(ShapeMorph, { get shape() { return shape(); }, color: "brand-gold", label: "Badge", onShape: (s) => seen.push(s) }));
  const el = m.el.querySelector(".m-shape");
  assert.equal(el.getAttribute("data-m-shape"), "circle");
  assert.equal(el.style.getPropertyValue("clip-path"), shapePolygon("circle"));
  assert.equal(el.getAttribute("role"), "img");
  assert.equal(el.getAttribute("data-m-color"), "brand-gold");
  shape.set("star");
  await tick();
  assert.equal(el.getAttribute("data-m-shape"), "star");
  assert.equal(el.style.getPropertyValue("clip-path"), shapePolygon("star"));
  assert.deepEqual(seen, ["star"]);
  m.dispose();
  setReducedMotion(null);
});

test("ShapeMorph: hover takes the hover shape and gives it back; it cycles on screen with motion", async () => {
  setReducedMotion(true);
  const m = mount(() => h(ShapeMorph, { shape: "circle", hover: "flower" }, h("span", null, "A")));
  const el = m.el.querySelector(".m-shape");
  assert.ok(!el.classList.contains("is-fill"), "children: no colour field");
  el.dispatchEvent(new Event("pointerenter"));
  await tick();
  assert.equal(el.getAttribute("data-m-shape"), "flower");
  el.dispatchEvent(new Event("pointerleave"));
  await tick();
  assert.equal(el.getAttribute("data-m-shape"), "circle");
  m.dispose();
  setReducedMotion(false);
  const seen = [];
  const c = mount(() => h(ShapeMorph, { shapes: ["circle", "square"], interval: 20, onShape: (s) => seen.push(s) }));
  await tick(120);
  assert.ok(seen.length >= 2 && seen[0] === "square" && seen[1] === "circle", JSON.stringify(seen));
  c.dispose();
  assert.equal(SHAPES.length, 8);
  setReducedMotion(null);
});
