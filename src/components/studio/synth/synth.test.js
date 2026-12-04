import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom, Event } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { locale } = await import("../../../core/i18n.ts");
locale.set("en");
const { Synth } = await import("./index.ts");
const { normalizePatch, PRESETS } = await import("../../../studio/synth.ts");

const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const fire = (el, type, init = {}) => { const e = new Event(type, { bubbles: true, cancelable: true }); Object.assign(e, init); el.dispatchEvent(e); return e; };
const key = (el, k, more = {}) => fire(el, "keydown", { key: k, ...more });
// an engine that records what the panel asks of it (Web Audio is absent here)
const fakeEngine = (p = PRESETS["Pluck"]) => {
  const calls = [];
  let patch = normalizePatch(p);
  return {
    calls, output: { fake: true }, activeNotes: () => [],
    set: (x) => { patch = normalizePatch(x, patch); calls.push(["set", x]); }, patch: () => patch,
    noteOn: (n, v) => calls.push(["on", n, v]), noteOff: (n) => calls.push(["off", n]), allOff: () => calls.push(["allOff"]), dispose: () => calls.push(["dispose"]),
  };
};
const knobNamed = (el, name) => [...el.querySelectorAll(".m-knob")].find((k) => k.querySelector(".m-knob-label")?.textContent === name)?.querySelector("[role=slider]");

test("Synth: a group of sections, a preset picker, knobs and envelope sliders; no crash without Web Audio", () => {
  const { el } = mount(() => h(Synth, {}));
  const root = el.querySelector(".m-synth");
  assert.equal(root.getAttribute("role"), "group");
  assert.equal(root.getAttribute("aria-label"), "Synth");
  assert.deepEqual([...el.querySelectorAll(".m-synth-title")].map((x) => x.textContent), ["Oscillators", "Filter", "Amp envelope · Filter envelope", "LFO", "Master"]);
  assert.equal(el.querySelectorAll(".m-synth-presets input[type=radio]").length, 6);
  assert.ok(knobNamed(el, "Cutoff"));
  assert.equal(el.querySelectorAll(".m-adsr-handle[role=slider]").length, 6);
  assert.ok(el.querySelector(".m-synth-keys .m-piano-keys"));
  // playing without an AudioContext does nothing (and does not throw)
  fire(el.querySelector('[data-note="60"]'), "keydown", { key: "Enter" });
});

test("Synth: knobs and presets change bind:patch, onPatchChange and the engine", () => {
  const eng = fakeEngine(), patch = signal(normalizePatch(PRESETS["Pluck"])), changes = [];
  const { el } = mount(() => h(Synth, { "bind:patch": patch, engine: eng, onPatchChange: (p) => changes.push(p) }));
  const gain = knobNamed(el, "Gain");
  const before = patch().gain;
  key(gain, "ArrowUp");
  assert.equal(patch().gain, Math.round(before * 100 + 1) / 100);
  assert.equal(changes.at(-1).gain, patch().gain);
  assert.equal(eng.patch().gain, patch().gain, "the engine follows");
  const radio = [...el.querySelectorAll(".m-synth-presets input[type=radio]")].find((r) => r.value === "Warm Pad" || r.closest("label")?.textContent.includes("Warm Pad"));
  radio.checked = true;
  fire(radio, "change");
  assert.equal(patch().name, "Warm Pad");
  assert.equal(patch().filter.cutoff, 1400);
  // the oscillators: add one, remove one
  const n = patch().oscillators.length;
  el.querySelector(".m-synth-add").click();
  assert.equal(patch().oscillators.length, n + 1);
  const remove = [...el.querySelectorAll(".m-synth-osc-head button")].find((b) => (b.getAttribute("aria-label") ?? b.getAttribute("title") ?? "").startsWith("Remove"));
  remove.click();
  assert.equal(patch().oscillators.length, n);
});

test("Synth: envelope handles are sliders (time, and sustain on the decay handle)", () => {
  const patch = signal(normalizePatch({ ampEnv: { attack: 0.1, decay: 0.2, sustain: 0.5, release: 0.3 } }));
  const { el } = mount(() => h(Synth, { "bind:patch": patch, presets: false }));
  const [a, d, r] = el.querySelectorAll(".m-adsr-handle");
  assert.equal(a.getAttribute("aria-label"), "Amp envelope: Attack");
  assert.equal(a.getAttribute("aria-valuenow"), "100");
  assert.equal(a.getAttribute("aria-valuetext"), "100 ms");
  key(a, "ArrowRight");
  assert.equal(patch().ampEnv.attack, 0.11);
  key(d, "ArrowUp");
  assert.equal(patch().ampEnv.sustain, 0.55);
  assert.match(d.getAttribute("aria-valuetext"), /200 ms, Sustain 55%/);
  key(r, "End");
  assert.equal(patch().ampEnv.release, 4);
  assert.equal(el.querySelector(".m-synth-presets"), null, "presets={false}: no picker");
});

test("Synth: the keyboard plays the engine; parts and own labels; readonly does not edit", () => {
  const eng = fakeEngine(), played = [];
  const { el } = mount(() => [
    h(Synth, { class: "a", engine: eng, parts: ["keys"], onNoteOn: (n) => played.push(n), keys: { from: 60, to: 72, computerKeys: false } }),
    h(Synth, { class: "b", readonly: true, labels: { synth: "Synth A", filter: "Süzgeç", cutoff: "Kesim" }, keys: false }),
  ]);
  const a = el.querySelector(".a");
  assert.equal(a.querySelectorAll(".m-synth-section").length, 0);
  assert.equal(a.querySelector(".m-synth-presets"), null);
  const k = a.querySelector('[data-note="64"]');
  fire(k, "keydown", { key: "Enter" });
  fire(k, "keyup", { key: "Enter" });
  assert.deepEqual(eng.calls.filter((c) => c[0] !== "set"), [["on", 64, 0.8], ["off", 64]]);
  assert.deepEqual(played, [64]);
  const b = el.querySelector(".b");
  assert.equal(b.getAttribute("aria-label"), "Synth A");
  assert.ok([...b.querySelectorAll(".m-synth-title")].some((x) => x.textContent === "Süzgeç"));
  assert.equal(b.querySelector(".m-synth-keys"), null);
  const cut = knobNamed(b, "Kesim");
  const now = cut.getAttribute("aria-valuenow");
  key(cut, "ArrowUp");
  assert.equal(cut.getAttribute("aria-valuenow"), now, "readonly");
});

test("Synth: midi on without Web MIDI says so; motion off reaches the keys; scope slot gets the output", async () => {
  const eng = fakeEngine();
  const { el } = mount(() => h(Synth, { engine: eng, midi: true, motion: false, scope: (out) => h("i", { class: "scope" }, out?.fake ? "out" : "none") }));
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(el.querySelector(".m-synth-midi").textContent, "MIDI unavailable");
  assert.ok(el.querySelector(".m-piano-keys").classList.contains("is-still"));
  assert.equal(el.querySelector(".m-synth-scope .scope").textContent, "out");
});
