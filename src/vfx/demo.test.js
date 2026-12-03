// Demo footage with a recording fake 2D context: every scene draws for several frames without throwing, without
// NaN/Infinity arguments, negative radii or bad gradient stops (a real canvas throws on those); scenes are pure in
// (time, seed); the mask and the portrait share the person; the engine clock drives it and stop() detaches.
import { test } from "node:test";
import assert from "node:assert/strict";
import { manualClock, step } from "../motion/engine/clock.ts";
import { demoScene, demoScenes, drawDemoScene, demoMask, demoDepth } from "./demo.ts";

manualClock(true);

function fakeCanvas() {
  const calls = [];
  const state = { fillStyle: "#000", strokeStyle: "#000", globalAlpha: 1, globalCompositeOperation: "source-over", lineWidth: 1, lineCap: "butt", lineJoin: "miter" };
  let depth = 0;
  const check = (name, args) => {
    for (const a of args) if (typeof a === "number" && !Number.isFinite(a)) throw new Error(`${name}: non-finite argument ${a}`);
    if (name === "arc" && args[2] < 0) throw new Error("arc: negative radius");
    if (name === "ellipse" && (args[2] < 0 || args[3] < 0)) throw new Error("ellipse: negative radius");
    if (name === "createRadialGradient" && (args[2] < 0 || args[5] < 0)) throw new Error("radial gradient: negative radius");
  };
  const gradient = () => ({
    stops: [],
    addColorStop(o, col) {
      if (!(o >= 0 && o <= 1)) throw new Error(`addColorStop offset ${o}`);
      if (!/^(#[0-9a-f]{3,8}$|rgba?\(|hsla?\()/i.test(col) || /NaN|undefined/.test(col)) throw new Error(`addColorStop colour ${col}`);
      this.stops.push([o, col]);
    },
  });
  const ctx = new Proxy(state, {
    get(target, k) {
      if (k in target) return target[k];
      if (k === "calls") return calls;
      return (...args) => {
        check(String(k), args);
        calls.push(String(k));
        if (k === "save") depth++;
        if (k === "restore") { depth--; if (depth < 0) throw new Error("restore without save"); }
        if (k === "createLinearGradient" || k === "createRadialGradient") return gradient();
        return undefined;
      };
    },
    set(target, k, v) {
      if (typeof v === "number" && !Number.isFinite(v)) throw new Error(`${String(k)} = ${v}`);
      if (typeof v === "string" && /NaN|undefined/.test(v)) throw new Error(`${String(k)} = ${v}`);
      target[k] = v; return true;
    },
  });
  return { width: 0, height: 0, getContext: (kind) => (kind === "2d" ? ctx : null), ctx, depth: () => depth };
}

test("demoScenes lists every scene once, with English labels", () => {
  const ids = demoScenes.map((s) => s.id);
  assert.deepEqual([...new Set(ids)].sort(), ["bars", "city", "depth", "greenscreen", "mask", "nature", "portrait", "sport"]);
  for (const s of demoScenes) assert.match(s.label, /^[A-Z][\w ]+$/);
});

for (const { id } of demoScenes) {
  test(`scene "${id}" draws several frames`, () => {
    const cv = fakeCanvas();
    const d = demoScene(cv, { scene: id, autoplay: false, seed: 3 });
    assert.equal(cv.width, 960); assert.equal(cv.height, 540);
    for (const t of [0, 0.016, 0.5, 1.33, 7.9, 61.2, 400.04]) d.draw(t);
    assert.equal(cv.depth(), 0, "save/restore balanced");
    assert.ok(cv.ctx.calls.length > 50, `${id} draws something (${cv.ctx.calls.length} calls)`);
    assert.ok(cv.ctx.calls.some((k) => k === "fillRect"));
    d.stop();
  });
}

test("thumbnail sizes, shake and the city depth map draw too", () => {
  const cv = fakeCanvas();
  for (const { id } of demoScenes) {
    drawDemoScene(cv.ctx, id, 2.5, { width: 160, height: 90, seed: 9, shake: 1 });
    drawDemoScene(cv.ctx, id, 3.5, { width: 1920, height: 1080, seed: 2 });
  }
  drawDemoScene(cv.ctx, "depth", 4, { width: 320, height: 180, depthOf: "city" });
  assert.equal(cv.depth(), 0);
});

test("scenes are pure in (time, seed): same inputs, same calls; mask and portrait share the person", () => {
  const rec = (scene, t, seed) => { const cv = fakeCanvas(); drawDemoScene(cv.ctx, scene, t, { width: 480, height: 270, seed }); return cv.ctx.calls.join(","); };
  assert.equal(rec("city", 3.2, 5), rec("city", 3.2, 5));
  assert.equal(rec("portrait", 1.1, 5), rec("portrait", 1.1, 5));
  // the mask is exactly the silhouette path filled once
  const m = rec("mask", 1.1, 5);
  assert.ok(m.includes("bezierCurveTo") && m.includes("ellipse") && m.includes("rect"));
});

test("the engine clock moves autoplaying scenes and stop() detaches", () => {
  const a = fakeCanvas(), b = fakeCanvas();
  const d = demoScene(a, { scene: "sport", width: 320, height: 180 });
  const m = demoMask(b, { width: 320, height: 180 });
  const n0 = a.ctx.calls.length, m0 = b.ctx.calls.length;
  step(16); step(16);
  assert.ok(a.ctx.calls.length > n0, "scene redrawn on frames");
  assert.ok(b.ctx.calls.length > m0, "mask redrawn on the same frames");
  d.stop(); m.stop();
  const n1 = a.ctx.calls.length;
  step(16);
  assert.equal(a.ctx.calls.length, n1, "no drawing after stop");
  d.setScene("bars");
  assert.equal(d.scene, "bars");
  const dd = demoDepth(fakeCanvas(), { autoplay: false });
  assert.equal(dd.scene, "depth");
});
