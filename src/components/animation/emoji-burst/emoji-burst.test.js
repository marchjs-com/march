import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { EmojiBurst, emojiBurst } = await import("./index.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };

test("emojiBurst: pieces in the fx layer, taken in turn, gone when done; nothing under reduced motion", async () => {
  setReducedMotion(false);
  const done = emojiBurst({ x: 10, y: 20 }, { emoji: ["❤️", "💕"], count: 4, duration: 60 });
  const layer = document.querySelector(".m-eburst-layer");
  assert.ok(layer.closest("[data-layer=fx]"), "in the fx layer");
  assert.equal(layer.getAttribute("aria-hidden"), "true");
  assert.deepEqual([...layer.querySelectorAll(".m-eburst-piece")].map((p) => p.textContent), ["❤️", "💕", "❤️", "💕"]);
  await done;
  assert.equal(document.querySelector(".m-eburst-layer"), null, "cleaned up");
  setReducedMotion(true);
  await emojiBurst({ x: 0, y: 0 });
  assert.equal(document.querySelector(".m-eburst-layer"), null);
  setReducedMotion(null);
});

test("EmojiBurst: pressing the child bursts (stickers too); manual bursts when the value changes; the child's click still runs", async () => {
  setReducedMotion(false);
  const clicks = [];
  const m = mount(() => h(EmojiBurst, { emoji: ["🎉"], stickers: ["star.png"], count: 4, duration: 40 }, h("button", { onClick: () => clicks.push(1) }, "Like")));
  m.el.querySelector("button").click();
  assert.deepEqual(clicks, [1]);
  const layer = document.querySelector(".m-eburst-layer");
  assert.ok(layer);
  assert.equal(layer.querySelectorAll("img.is-sticker").length, 2);
  await tick(150);
  m.dispose();
  const level = signal(0);
  const k = mount(() => h(EmojiBurst, { trigger: "manual", get burst() { return level(); }, count: 2, duration: 40 }, h("span", null, "A")));
  k.el.querySelector(".m-eburst").click();
  assert.equal(document.querySelector(".m-eburst-layer"), null, "manual: a press does nothing");
  level.set(1);
  assert.ok(document.querySelector(".m-eburst-layer"), "bursts when the value changes");
  await tick(150);
  k.dispose();
  setReducedMotion(null);
});
