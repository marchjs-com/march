import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom, Event } from "../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render } = await import("../index.ts");
const U = await import("./ui-sounds.ts");
const { Button } = await import("../components/actions/button/index.ts");
const { IconButton } = await import("../components/actions/icon-button/index.ts");
const { Toggle } = await import("../components/forms/toggle/index.ts");
const { audio, configureAudio, disposeAudio } = await import("../managers/audio/index.ts");
configureAudio({ visible: () => true, key: "test.ui-audio" });
test.after(() => disposeAudio());

class Param { constructor(v = 0) { this.value = v; } setValueAtTime() {} linearRampToValueAtTime() {} cancelScheduledValues() {} }
class Node { constructor() { this.out = []; } connect(n) { this.out.push(n); return n; } disconnect() {} }
function fakeCtx() {
  const ctx = {
    sampleRate: 8000, currentTime: 0, state: "running", played: [], destination: new Node(),
    createBuffer: (ch, len, r) => { const d = new Float32Array(len); return { length: len, sampleRate: r, duration: len / r, getChannelData: () => d }; },
    createBufferSource: () => { const s = Object.assign(new Node(), { buffer: null, start: () => ctx.played.push(s) }); return s; },
    createGain: () => Object.assign(new Node(), { gain: new Param(1) }),
  };
  return ctx;
}
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); return { el, dispose: render(fn, el) }; };
const gesture = () => document.dispatchEvent(new Event("pointerdown", { bubbles: true }));
const volumeOf = (ctx) => ctx.played.at(-1).out[0].gain.value;

test("uiSounds: off by default and remembered; no context before a gesture; plays the kit at the kit × manager volume", () => {
  U._resetUiSounds();
  let made = 0;
  const ctx = fakeCtx();
  const ui = U.uiSounds({ context: () => { made++; return ctx; }, volume: 0.5 });
  assert.equal(ui.enabled(), false);
  assert.equal(U.playUi("click"), false, "off");
  ui.enable();
  assert.equal(ui.enabled(), true);
  assert.equal(localStorage.getItem("m.uiSounds") != null, true, "the switch is persisted");
  assert.equal(U.playUi("click"), false, "no gesture yet");
  assert.equal(made, 0, "no context before a gesture");
  gesture();
  assert.equal(U.playUi("success"), true);
  assert.equal(made, 1);
  assert.equal(volumeOf(ctx), 0.5);
  audio().setVolume(0.5);
  ctx.currentTime = 1;
  U.playUi("pop");
  assert.equal(volumeOf(ctx), 0.25, "the AudioManager's volume scales it");
  audio().setMuted(true);
  ctx.currentTime = 2;
  assert.equal(U.playUi("pop"), false, "muted");
  audio().setMuted(false); audio().setVolume(1);
  ui.disable();
  assert.equal(U.playUi("pop"), false);
});

test("uiSounds: a hidden tab is silent; kits (own kit, false = silent); one sound per name per 40 ms", () => {
  U._resetUiSounds();
  const ctx = fakeCtx();
  const ui = U.uiSounds({ context: () => ctx, kit: "crisp" });
  ui.enable(); gesture();
  Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
  assert.equal(U.playUi("click"), false, "hidden");
  Object.defineProperty(document, "hidden", { configurable: true, get: () => false });
  assert.equal(U.playUi("click"), true);
  assert.equal(U.playUi("click"), false, "debounced");
  ctx.currentTime = 0.1;
  assert.equal(U.playUi("click"), true);
  ui.setKit({ click: false, error: { sound: "tick" } });
  ctx.currentTime = 0.2;
  assert.equal(U.playUi("click"), false);
  assert.equal(U.playUi("error"), true);
  assert.equal(U.playUi("success"), false, "not in the kit");
  ui.setKit("soft");
  assert.deepEqual(Object.keys(U.UI_KITS), ["soft", "crisp", "bubbly"]);
  for (const k of Object.values(U.UI_KITS)) assert.deepEqual(Object.keys(k).sort(), [...U.UI_SOUNDS].sort());
  ui.disable();
});

test("useUiSounds: Button / IconButton clicks and Toggle changes sound; m:extend={false} opts out; removable", () => {
  U._resetUiSounds();
  const ctx = fakeCtx();
  const ui = U.uiSounds({ context: () => ctx });
  ui.enable(); gesture();
  const remove = U.useUiSounds();
  let clicked = 0;
  const { el, dispose } = mount(() => [
    h(Button, { class: "a", onClick: () => clicked++ }, "Save"),
    h(IconButton, { class: "b", label: "Close", icon: "x" }),
    h(Toggle, { class: "c", label: "Wi-Fi" }),
    h(Button, { class: "d", "m:extend": false }, "Quiet"),
  ]);
  const tap = (sel) => { ctx.currentTime += 0.1; el.querySelector(sel).dispatchEvent(new Event("click", { bubbles: true })); };
  tap(".a");
  assert.equal(clicked, 1, "the original handler still runs");
  assert.equal(ctx.played.length, 1);
  tap(".b"); assert.equal(ctx.played.length, 2);
  tap(".c button"); assert.equal(ctx.played.length, 3, "toggle");
  tap(".d"); assert.equal(ctx.played.length, 3, "opted out");
  dispose();
  remove();
  const again = mount(() => h(Button, { class: "e" }, "x"));
  ctx.currentTime += 0.1;
  again.el.querySelector(".e").dispatchEvent(new Event("click", { bubbles: true }));
  assert.equal(ctx.played.length, 3, "removed");
  again.dispose();
  ui.disable();
});
