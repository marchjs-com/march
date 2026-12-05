import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { SceneTiles } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
setReducedMotion(true);
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const SCENES = [{ id: "morning", name: "Good morning", detail: "4 devices" }, { id: "movie", name: "Movie night" }, { id: "away", name: "Away" }];

test("SceneTiles: pressing runs the hook, then marks the scene active (one at a time)", async () => {
  const active = signal(null), ran = [];
  const m = mount(() => h(SceneTiles, { scenes: SCENES, get active() { return active(); }, setActive: (v) => active.set(v), onActivate: async (s, on) => { ran.push([s.id, on]); } }));
  await tick();
  const tiles = () => [...m.el.querySelectorAll(".m-scene")];
  tiles()[1].click();
  await tick(5);
  assert.deepEqual(ran, [["movie", true]]);
  assert.equal(active(), "movie");
  assert.equal(tiles()[1].getAttribute("aria-pressed"), "true");
  tiles()[0].click();
  await tick(5);
  assert.equal(active(), "morning");
  assert.equal(tiles()[1].getAttribute("aria-pressed"), "false");
  m.dispose();
});

test("SceneTiles: multiple toggles off; a failure keeps the state and says why", async () => {
  const active = signal(["away"]);
  const m = mount(() => h(SceneTiles, { scenes: SCENES, multiple: true, get active() { return active(); }, setActive: (v) => active.set(v),
    onActivate: async (s) => { if (s.id === "movie") throw new Error("TV is offline"); } }));
  await tick();
  const tiles = () => [...m.el.querySelectorAll(".m-scene")];
  tiles()[2].click();
  await tick(5);
  assert.deepEqual(active(), []);
  tiles()[1].click();
  await tick(5);
  assert.deepEqual(active(), []);
  assert.ok(tiles()[1].classList.contains("is-failed"));
  assert.match(tiles()[1].textContent, /TV is offline/);
  m.dispose();
});
