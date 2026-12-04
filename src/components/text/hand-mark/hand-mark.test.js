import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { HandMark, handMarkPaths } = await import("./index.ts");
const tick = () => new Promise((r) => setTimeout(r, 0));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };

test("handMarkPaths: one stroke per line for underlines, one shape around all lines for a circle; seeded", () => {
  const rects = [{ x: 0, y: 0, w: 120, h: 20 }, { x: 0, y: 24, w: 60, h: 20 }];
  assert.equal(handMarkPaths("underline", rects).length, 2);
  assert.equal(handMarkPaths("wavy", rects).length, 2);
  assert.equal(handMarkPaths("circle", rects).length, 2, "two passes by default");
  assert.equal(handMarkPaths("circle", rects, { passes: 1 }).length, 1);
  assert.equal(handMarkPaths("cross", rects).length, 2);
  assert.equal(handMarkPaths("bracket", rects).length, 2);
  assert.deepEqual(handMarkPaths("box", rects, { seed: 7 }), handMarkPaths("box", rects, { seed: 7 }));
  assert.notDeepEqual(handMarkPaths("box", rects, { seed: 7 }), handMarkPaths("box", rects, { seed: 8 }));
  assert.equal(handMarkPaths("underline", rects, { roughness: 0 })[0], "M-2.0 21.5 Q60.0 21.5 122.0 21.5");
  assert.deepEqual(handMarkPaths("underline", []), []);
});

test("HandMark: text stays plain, the drawing is aria-hidden, a label is said; manual show draws and erases", async () => {
  const show = signal(false), drawn = [];
  const m = mount(() => h(HandMark, { kind: "circle", trigger: "manual", show, label: "önemli", motion: false, onDrawn: () => drawn.push(1) }, "hızlı"));
  await tick(); await tick();
  const root = m.el.querySelector(".m-hmark");
  assert.equal(root.querySelector(".m-hmark-text").textContent, "hızlı");
  assert.equal(root.querySelector("svg").getAttribute("aria-hidden"), "true");
  assert.match(root.querySelector(".m-sr-only").textContent, /önemli/);
  const path = root.querySelector("path.m-hmark-stroke");
  assert.ok(path, "strokes are made");
  assert.equal(path.style.getPropertyValue("stroke-dashoffset"), "1", "hidden before it is shown");
  show.set(true);
  await tick(); await tick();
  assert.ok(root.classList.contains("is-drawn"));
  assert.equal(root.querySelector("path").style.getPropertyValue("stroke-dashoffset"), "", "shown at once without motion");
  assert.deepEqual(drawn, [1]);
  show.set(false);
  await tick(); await tick();
  assert.equal(root.querySelector("path").style.getPropertyValue("stroke-dashoffset"), "1");
  m.dispose();
});

test("HandMark: the marker takes the warning colour scope; own colour, width and drawing", async () => {
  const calls = [];
  const kind = signal("marker");
  const m = mount(() => h(HandMark, { kind, trigger: "mount", strokeWidth: 3, draw: (paths, o) => { calls.push([paths.length, o.on]); } }, "x"));
  await tick(); await tick();
  const root = m.el.querySelector(".m-hmark");
  assert.equal(root.getAttribute("data-m-color"), "warning");
  assert.equal(root.style.getPropertyValue("--m-hmark-w"), "3px");
  assert.deepEqual(calls[0], [1, true]);
  kind.set("box");
  await tick();
  assert.equal(root.getAttribute("data-m-color"), null);
  assert.ok(root.classList.contains("m-hmark-box"));
  m.dispose();
  const m2 = mount(() => h(HandMark, { color: "brand-blue" }, "y"));
  assert.equal(m2.el.querySelector(".m-hmark").getAttribute("data-m-color"), "brand-blue");
  m2.dispose();
});
