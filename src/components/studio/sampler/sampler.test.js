import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom, Event } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { locale } = await import("../../../core/i18n.ts");
locale.set("en");
const { Sampler, DEFAULT_PADS } = await import("./index.ts");

const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const fire = (el, type, init = {}) => { const e = new Event(type, { bubbles: true, cancelable: true }); Object.assign(e, init); el.dispatchEvent(e); return e; };
const key = (el, k, more = {}) => fire(el, "keydown", { key: k, ...more });
const ptr = (el, type, x, y) => fire(el, type, { clientX: x, clientY: y, pointerId: 1, pointerType: "mouse", button: 0 });
const box = (el, w, hgt) => { el.getBoundingClientRect = () => ({ x: 0, y: 0, left: 0, top: 0, right: w, bottom: hgt, width: w, height: hgt }); };
const buf = (duration = 1) => ({ duration, length: duration * 100, sampleRate: 100, numberOfChannels: 1, getChannelData: () => Float32Array.from({ length: duration * 100 }, (_, i) => Math.sin(i / 3)) });
const fakeEngine = () => {
  const calls = [];
  let zones = [];
  return { calls, zones: () => zones, setZones: (z) => { zones = z; calls.push(["zones", z.length]); }, output: {}, activeNotes: () => [],
    noteOn: (n, v) => calls.push(["on", n, v]), noteOff: (n) => calls.push(["off", n]), allOff: () => {}, dispose: () => {}, load: async () => buf(), connect: () => {} };
};
const pads = (el) => [...el.querySelectorAll(".m-sampler-pad")];

test("Sampler: 16 named pads with key hints, one tab stop, an editor; no crash without Web Audio", () => {
  const { el } = mount(() => h(Sampler, {}));
  const root = el.querySelector(".m-sampler");
  assert.equal(root.getAttribute("role"), "group");
  assert.equal(root.getAttribute("aria-label"), "Sampler");
  const p = pads(el);
  assert.equal(p.length, 16);
  assert.equal(p[0].getAttribute("aria-label"), "Kick");
  assert.equal(p[0].querySelector(".m-sampler-pad-key").textContent, "1");
  assert.equal(p[4].querySelector(".m-sampler-pad-key").textContent, "Q");
  assert.equal(p.filter((x) => x.getAttribute("tabindex") === "0").length, 1);
  assert.equal(p[0].getAttribute("aria-current"), "true");
  assert.ok(el.querySelector(".m-sampler-editor .m-wave"));
  assert.equal(el.querySelectorAll(".m-sampler-trim-handle[role=slider]").length, 2);
  key(p[1], "Enter"); fire(p[1], "keyup", { key: "Enter" });
  assert.equal(p[1].getAttribute("aria-current"), "true", "playing selects the pad");
});

test("Sampler: pointer hits (velocity from the centre), computer keys, Enter, 2-D arrows; zones for the engine", () => {
  const eng = fakeEngine(), hits = [];
  const { el } = mount(() => h(Sampler, { engine: eng, buffers: { kick: buf(), snare: buf(), hat: buf(0.2), openHat: buf() }, onHit: (i, v) => hits.push([i, v]) }));
  assert.equal(eng.zones().length, 4);
  const kick = eng.zones().find((z) => z.root === 36);
  assert.equal(kick.lo, 36); assert.equal(kick.oneShot, true);
  assert.equal(eng.zones().find((z) => z.root === 39).choke, 1, "the hats share a choke group");
  const [p0, p1] = pads(el);
  box(p0, 100, 100);
  ptr(p0, "pointerdown", 50, 50);
  ptr(document, "pointerup", 50, 50);
  assert.deepEqual(eng.calls.filter((c) => c[0] !== "zones"), [["on", 36, 1], ["off", 36]]);
  box(p1, 100, 100);
  ptr(p1, "pointerdown", 0, 0);
  ptr(document, "pointerup", 0, 0);
  assert.deepEqual(hits.at(-1), [1, 0.5], "a corner hit is softer");
  fire(p0, "keydown", { code: "KeyQ", key: "q" });
  fire(p0, "keyup", { code: "KeyQ", key: "q" });
  assert.deepEqual(eng.calls.slice(-2), [["on", 40, 0.8], ["off", 40]]);
  p0.focus();
  key(p0, "ArrowDown");
  assert.equal(document.activeElement, pads(el)[4]);
  key(pads(el)[4], "End");
  assert.equal(document.activeElement, pads(el)[7]);
  key(pads(el)[7], " ");
  assert.deepEqual(eng.calls.at(-1), ["on", 43, 0.8]);
});

test("Sampler: the editor edits the selected pad (gain, pitch, mode, choke, trim) through bind:pads", () => {
  const eng = fakeEngine(), list = signal(DEFAULT_PADS.map((p) => ({ ...p }))), changes = [];
  const { el } = mount(() => h(Sampler, { "bind:pads": list, engine: eng, buffers: { kick: buf(2) }, onPadsChange: (p) => changes.push(p) }));
  const knob = (name) => [...el.querySelectorAll(".m-knob")].find((k) => k.querySelector(".m-knob-label")?.textContent === name).querySelector("[role=slider]");
  key(knob("Pitch"), "ArrowUp");
  assert.equal(list()[0].pitch, 1);
  assert.equal(eng.zones()[0].tune, 1, "the engine's zone follows");
  key(knob("Gain"), "ArrowDown");
  assert.equal(list()[0].gain, 0.99);
  const [start, end] = el.querySelectorAll(".m-sampler-trim-handle");
  assert.equal(end.getAttribute("aria-valuenow"), "2000");
  key(start, "ArrowRight", { shiftKey: true });
  assert.equal(list()[0].start, 0.1);
  assert.equal(start.getAttribute("aria-valuetext"), "0.10 s");
  key(end, "Home");
  assert.equal(list()[0].end, 0.105, "the end stays after the start");
  assert.equal(eng.zones()[0].start, 0.1);
  const loop = [...el.querySelectorAll(".m-sampler-choices button, .m-sampler-choices [role=radio]")].find((r) => r.textContent.includes("Loop"));
  loop.click();
  assert.equal(list()[0].mode, "loop");
  assert.equal(eng.zones()[0].loop, true);
  assert.ok(changes.length >= 5);
});

test("Sampler: a dropped audio file is decoded into the pad and announced", async () => {
  const decoded = buf(0.5);
  globalThis.AudioContext = class { constructor() { this.state = "running"; this.sampleRate = 100; } async decodeAudioData() { return decoded; } };
  const eng = fakeEngine(), list = signal(DEFAULT_PADS.map((p) => ({ ...p })));
  const { el } = mount(() => h(Sampler, { "bind:pads": list, engine: eng, kit: false }));
  const pad = pads(el)[2];
  const file = { name: "my-clap.wav", type: "audio/wav", arrayBuffer: async () => new ArrayBuffer(4) };
  const dt = { types: ["Files"], files: [file], dropEffect: "" };
  fire(pad, "dragenter", { dataTransfer: dt });
  assert.ok(pad.classList.contains("is-over"));
  fire(pad, "drop", { dataTransfer: dt });
  await new Promise((r) => setTimeout(r, 0));
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(list()[2].label, "my-clap");
  assert.equal(pads(el)[2].getAttribute("aria-label"), "my-clap");
  assert.equal([...el.querySelectorAll(".m-sr-only")].at(-1).textContent, "my-clap.wav loaded");
  assert.ok(eng.zones().some((z) => z.root === 38 && z.buffer === decoded));
  delete globalThis.AudioContext;
});

test("Sampler: keys mode plays the selected pad chromatically on PianoKeys", () => {
  const eng = fakeEngine(), mode = signal("pads");
  const { el } = mount(() => h(Sampler, { engine: eng, mode, buffers: { snare: buf() } }));
  key(pads(el)[1], "Enter"); fire(pads(el)[1], "keyup", { key: "Enter" });
  mode.set("keys");
  assert.equal(el.querySelector(".m-sampler-pads"), null);
  const k = el.querySelector('.m-sampler-keys [data-note="64"]');
  assert.ok(k);
  assert.deepEqual([eng.zones()[0].lo, eng.zones()[0].hi, eng.zones()[0].root], [0, 127, 60]);
  fire(k, "keydown", { key: "Enter" });
  assert.deepEqual(eng.calls.at(-1), ["on", 64, 0.8]);
});

test("Sampler: mode sets the view, the Pads/Keys switch still changes it and reports onModeChange", () => {
  const seen = [];
  const { el } = mount(() => h(Sampler, { engine: fakeEngine(), mode: "keys", onModeChange: (m) => seen.push(m) }));
  assert.ok(el.querySelector(".m-sampler-keys"), "starts in keys mode");
  const padsBtn = [...el.querySelectorAll(".m-sampler-head [role=radio]")].find((b) => b.textContent.includes("Pads"));
  padsBtn.click();
  assert.equal(el.querySelector(".m-sampler-keys"), null, "the switch is not locked by the prop");
  assert.ok(el.querySelector(".m-sampler-pads"));
  assert.deepEqual(seen, ["pads"]);
});

test("Sampler: own labels, parts off, no key hints; motion off; own hit motion", () => {
  const seen = [];
  const { el } = mount(() => [
    h(Sampler, { class: "a", parts: false, keyHints: false, labels: { sampler: "Davul makinesi", sounds: { kick: "Bum" } }, motion: false }),
    h(Sampler, { class: "b", parts: ["mode"], engine: fakeEngine(), hitMotion: (pad, v) => seen.push([pad.getAttribute("data-pad"), v]) }),
  ]);
  const a = el.querySelector(".a");
  assert.equal(a.getAttribute("aria-label"), "Davul makinesi");
  assert.equal(a.querySelector(".m-sampler-pad").getAttribute("aria-label"), "Bum");
  assert.equal(a.querySelector(".m-sampler-editor"), null);
  assert.equal(a.querySelector(".m-sampler-head"), null);
  assert.equal(a.querySelector(".m-sampler-pad-key").textContent, "");
  const b = el.querySelector(".b");
  assert.ok(b.querySelector(".m-sampler-head [role=radiogroup], .m-sampler-head .m-seg, .m-sampler-head *"));
  key(b.querySelectorAll(".m-sampler-pad")[3], "Enter");
  assert.deepEqual(seen, [["3", 0.8]]);
});
