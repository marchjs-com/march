import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { VectorPlayer, validateVector, sampleLayer, sampleKeys, vectorColor } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };

const DOC = {
  format: "march.vector/v1", width: 100, height: 100, duration: 1000,
  markers: [{ name: "intro", start: 0, end: 400 }],
  layers: [
    { id: "ring", shape: "circle", cx: 50, cy: 50, r: 40, fill: "none", stroke: "accent", strokeWidth: 6, keys: { draw: [[0, 0], [1000, 1, "linear"]] } },
    { id: "dot", shape: "circle", cx: 50, cy: 50, r: 6, fill: "cat-2", keys: { x: [[0, 0], [1000, 40, "linear"]], opacity: [[0, 0], [500, 1, "linear"]] } },
    { id: "g", shape: "group", children: [{ id: "bar", shape: "rect", x: 10, y: 10, width: 20, height: 4, keys: { rotate: [[0, 0], [1000, 90, "linear"]] } }] },
  ],
};

test("format: validate, sample keys with easing and holds, colours from theme tokens", () => {
  assert.deepEqual(validateVector(DOC), []);
  assert.deepEqual(validateVector({ format: "x", width: 0, height: 1, duration: 1, layers: [{ shape: "blob" }, { shape: "path" }, { shape: "circle", keys: { x: [[100, 1], [50, 2]] } }] }),
    ['format: expected "march.vector/v1"', "width: a positive number", "layers[0].shape: one of path, circle, ellipse, rect, line, text, group", "layers[1].d: a path", "layers[2].keys.x[1]: time goes back"]);
  assert.equal(sampleKeys([[0, 0], [100, 10, "linear"]], 50), 5);
  assert.equal(sampleKeys([[100, 3], [200, 6]], 0), 3, "held before the first key");
  assert.equal(sampleKeys([[100, 3], [200, 6]], 900), 6, "held after the last");
  const f = sampleLayer(DOC.layers[1], 500);
  assert.deepEqual([f.x, f.opacity, f.scale, f.draw], [20, 1, 1, null]);
  assert.equal(vectorColor("accent"), "var(--m-accent, var(--m-primary))");
  assert.equal(vectorColor("cat-2"), "var(--m-cat-2)");
  assert.equal(vectorColor("#ff0"), "#ff0");
});

test("VectorPlayer: builds the SVG once; bind:time draws that frame; layers carry transforms, opacity and the drawn stroke", async () => {
  setReducedMotion(true);
  const time = signal(0);
  const m = mount(() => h(VectorPlayer, { src: DOC, label: "Loading ring", get time() { return time(); }, setTime: (v) => time.set(v) }));
  await tick();
  const svg = m.el.querySelector("svg.m-vec-svg");
  assert.equal(svg.getAttribute("aria-label"), "Loading ring");
  assert.equal(svg.getAttribute("viewBox"), "0 0 100 100");
  const ring = svg.querySelector("[data-id=ring]"), dot = svg.querySelector("[data-id=dot]"), bar = svg.querySelector("[data-id=bar]");
  assert.equal(ring.getAttribute("pathLength"), "1");
  assert.equal(ring.style.getPropertyValue("stroke"), "var(--m-accent, var(--m-primary))");
  assert.equal(bar.parentNode.tagName.toLowerCase(), "g", "groups nest");
  time.set(500);
  await tick();
  assert.equal(ring.style.getPropertyValue("stroke-dashoffset"), "0.5");
  assert.equal(dot.getAttribute("transform"), "translate(20 0)");
  assert.equal(dot.style.getPropertyValue("opacity"), "1");
  assert.ok(bar.getAttribute("transform").includes("rotate(45)"));
  m.dispose();
  setReducedMotion(null);
});

test("VectorPlayer: plays on the motion clock with controls and reaches the end; markers; an invalid document says why", async () => {
  setReducedMotion(false);
  const playing = signal(false), done = [], marks = [];
  const m = mount(() => h(VectorPlayer, { src: { ...DOC, duration: 200, markers: [{ name: "a", start: 0, end: 100 }] }, controls: true, autoplay: false,
    get playing() { return playing(); }, setPlaying: (v) => playing.set(v), onComplete: () => done.push("end"), onMarker: (n) => marks.push(n) }));
  const play = m.el.querySelector(".m-vec-play");
  assert.equal(play.getAttribute("aria-label"), "Play");
  play.click();
  assert.equal(playing(), true);
  assert.equal(play.getAttribute("aria-label"), "Pause");
  await tick(500);
  assert.deepEqual(done, ["end"]);
  assert.equal(playing(), false);
  assert.ok(m.el.querySelector(".m-vec-time").textContent.startsWith("0.2 s / 0.2 s"));
  assert.ok(m.el.querySelector(".m-vec-seek input, .m-vec-seek [role=slider]"), "a scrub bar");
  m.dispose();
  const bad = mount(() => h(VectorPlayer, { src: { format: "march.vector/v1", width: 10, height: 10, duration: 10, layers: [{ shape: "blob" }] } }));
  assert.ok(bad.el.querySelector("[role=alert]").textContent.startsWith("This animation cannot be played: layers[0].shape"));
  bad.dispose();
  setReducedMotion(null);
});
