import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom, Event } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { configureAudio, disposeAudio } = await import("../../../managers/audio/index.ts");
configureAudio({ visible: () => true, key: "test.sound-pad-audio" });
test.after(() => disposeAudio());
locale.set("en");
const { SoundPad } = await import("./index.ts");
const { uiSounds } = await import("../../../studio/ui-sounds.ts");

class Param { constructor(v = 1) { this.value = v; } }
class Node { constructor() { this.out = []; } connect(n) { this.out.push(n); return n; } }
function fakeCtx() {
  const ctx = {
    sampleRate: 8000, currentTime: 0, state: "running", played: [], destination: new Node(),
    createBuffer: (ch, len, r) => { const d = new Float32Array(len); return { length: len, sampleRate: r, getChannelData: () => d }; },
    createBufferSource: () => { const s = Object.assign(new Node(), { buffer: null, start: () => ctx.played.push(s) }); return s; },
    createGain: () => Object.assign(new Node(), { gain: new Param(1) }),
  };
  return ctx;
}
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); return { el, dispose: render(fn, el) }; };
const click = (el) => { if (el.type === "radio") { el.checked = true; el.dispatchEvent(new Event("change", { bubbles: true })); } else el.dispatchEvent(new Event("click", { bubbles: true, cancelable: true })); };
const key = (el, k) => el.dispatchEvent(Object.assign(new Event("keydown", { bubbles: true, cancelable: true }), { key: k }));
const pad = (el, text) => [...el.querySelectorAll(".m-sound-pad-pad")].find((b) => b.textContent.trim() === text);

test("SoundPad: nine pads (pressed = chosen), a parameter panel with knobs and a preview", () => {
  const { el, dispose } = mount(() => h(SoundPad, { context: () => null }));
  assert.equal(el.querySelectorAll(".m-sound-pad-pad").length, 9);
  assert.equal(pad(el, "Whoosh").getAttribute("aria-pressed"), "true");
  assert.equal(el.querySelector(".m-sound-pad-pads").getAttribute("role"), "group");
  const knobs = el.querySelectorAll(".m-sound-pad-knobs [role=slider]");
  assert.deepEqual([...el.querySelectorAll(".m-knob-label")].map((l) => l.textContent), ["Length", "Brightness", "Volume"]);
  assert.equal(knobs[0].getAttribute("aria-valuenow"), "450", "the whoosh's default length in ms");
  assert.ok(el.querySelector(".m-sound-pad-wave"), "preview");
  assert.ok(el.querySelector(".m-sound-pad-knobs").textContent.includes("Up"), "direction");
  dispose();
});

test("SoundPad: a pad press chooses and plays it (bind:value, onPlay); knobs and direction write bind:params", () => {
  const ctx = fakeCtx(), value = signal("whoosh"), params = signal({}), seen = [];
  const { el, dispose } = mount(() => h(SoundPad, { "bind:value": value, "bind:params": params, context: () => ctx, onPlay: (n, o) => seen.push([n, o]) }));
  click(pad(el, "Pop"));
  assert.equal(value(), "pop");
  assert.equal(ctx.played.length, 1, "played after the press");
  assert.deepEqual(seen, [["pop", {}]]);
  assert.equal(pad(el, "Pop").getAttribute("aria-pressed"), "true");
  assert.deepEqual([...el.querySelectorAll(".m-knob-label")].map((l) => l.textContent), ["Pitch", "Length", "Brightness", "Volume"]);
  const pitch = el.querySelector(".m-sound-pad-knobs [role=slider]");
  key(pitch, "End");
  assert.equal(params().pop.pitch, 1500);
  click(pad(el, "Swipe"));
  const down = [...el.querySelectorAll(".m-sound-pad-knobs input, .m-sound-pad-knobs button")].find((b) => (b.closest("label")?.textContent ?? b.textContent).trim() === "Down");
  click(down);
  assert.equal(params().swipe.direction, "down");
  click([...el.querySelectorAll(".m-sound-pad-actions button")][0]);
  assert.deepEqual(seen.at(-1), ["swipe", { direction: "down" }]);
  dispose();
});

test("SoundPad: download hands a WAV file to onExport and announces it", async () => {
  const files = [];
  const { el, dispose } = mount(() => h(SoundPad, { value: "tick", context: () => null, sampleRate: 8000, onExport: (blob, name) => files.push([blob, name]) }));
  const dl = [...el.querySelectorAll(".m-sound-pad-actions button")].find((b) => b.textContent.includes("Download WAV"));
  click(dl);
  assert.equal(files.length, 1);
  assert.equal(files[0][1], "tick.wav");
  assert.equal(files[0][0].type, "audio/wav");
  const bytes = new Uint8Array(await files[0][0].arrayBuffer());
  assert.equal(String.fromCharCode(...bytes.subarray(0, 4)), "RIFF");
  assert.equal(el.querySelector("[role=status]").textContent, "tick.wav ready");
  dispose();
});

test("SoundPad: the UI sounds switch drives the global kit; parts off and own labels", () => {
  const ui = uiSounds(); ui.disable();
  const { el, dispose } = mount(() => h(SoundPad, { context: () => null }));
  const sw = el.querySelector(".m-sound-pad-ui [role=switch]");
  assert.equal(sw.getAttribute("aria-checked"), "false");
  click(sw);
  assert.equal(ui.enabled(), true);
  assert.equal(sw.getAttribute("aria-checked"), "true");
  ui.disable();
  assert.equal(sw.getAttribute("aria-checked"), "false", "follows the kit");
  dispose();
  const b = mount(() => h(SoundPad, { context: () => null, sounds: ["success", "error"], uiToggle: false, download: false, preview: false, motion: false,
    labels: { title: "Bleeps", sounds: { success: "Yay" }, knobs: { pitch: "Tone" }, play: "Hear" } }));
  assert.equal(b.el.querySelectorAll(".m-sound-pad-pad").length, 2);
  assert.equal(b.el.querySelector(".m-sound-pad-ui"), null);
  assert.equal(b.el.querySelector(".m-sound-pad-wave"), null);
  assert.equal(b.el.querySelectorAll(".m-sound-pad-actions button").length, 1);
  assert.equal(b.el.querySelector(".m-sound-pad-actions button").textContent.trim(), "Hear");
  assert.equal(b.el.querySelector(".m-sound-pad-title").textContent, "Bleeps");
  assert.ok(pad(b.el, "Yay"));
  assert.equal(b.el.querySelector(".m-knob-label").textContent, "Tone");
  b.dispose();
});
