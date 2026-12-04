import { test, mock } from "node:test";
import assert from "node:assert/strict";
import { installDom, Event } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedOverride } = await import("../../../motion/engine/prefs.ts");
const { configureAudio, disposeAudio, audio } = await import("../../../managers/audio/index.ts");
configureAudio({ visible: () => true, key: "test.ambient-audio" });
test.after(() => disposeAudio());
locale.set("en");
const { AmbientMixer, MIXER_KINDS, MIX_PRESETS } = await import("./index.ts");

// a tiny fake Web Audio context: records sources and gains
class Param { constructor(v = 1) { this.value = v; this.events = []; } setValueAtTime(v, t) { this.events.push(["set", v, t]); this.value = v; } linearRampToValueAtTime(v, t) { this.events.push(["ramp", v, t]); } cancelScheduledValues() {} setValueCurveAtTime() {} }
class Node { constructor() { this.out = []; } connect(n) { this.out.push(n); return n; } disconnect() {} }
function fakeCtx() {
  const ctx = {
    sampleRate: 4000, currentTime: 0, state: "running", sources: [], gains: [], destination: new Node(),
    createBuffer: (ch, len, r) => { const d = Array.from({ length: ch }, () => new Float32Array(len)); return { length: len, sampleRate: r, duration: len / r, getChannelData: (i) => d[i] }; },
    createBufferSource: () => { const s = Object.assign(new Node(), { buffer: null, loop: false, started: null, stopped: null, start(t) { s.started = t; }, stop(t) { s.stopped = t; } }); ctx.sources.push(s); return s; },
    createOscillator: () => { const s = Object.assign(new Node(), { frequency: new Param(440), start() { s.started = 0; }, stop(t) { s.stopped = t; } }); ctx.sources.push(s); return s; },
    createGain: () => { const g = Object.assign(new Node(), { gain: new Param(1), context: ctx }); ctx.gains.push(g); return g; },
    createBiquadFilter: () => Object.assign(new Node(), { type: "", frequency: new Param(350) }),
    createChannelMerger: () => new Node(),
  };
  return ctx;
}
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); return { el, dispose: render(fn, el) }; };
const click = (el) => { if (el.type === "radio") { el.checked = true; el.dispatchEvent(new Event("change", { bubbles: true })); } else el.dispatchEvent(new Event("click", { bubbles: true, cancelable: true })); };
const tileOf = (el, kind) => el.querySelector(`.m-ambient-tile[data-kind="${kind}"]`);
const live = (s) => s.filter((x) => x.stopped == null);

test("AmbientMixer: ten tiles, each a named group with a pressed switch, a drawing and a volume slider", () => {
  const { el, dispose } = mount(() => h(AmbientMixer, { context: () => null }));
  const tiles = el.querySelectorAll(".m-ambient-tile");
  assert.equal(tiles.length, MIXER_KINDS.length);
  const rain = tileOf(el, "rain");
  assert.equal(rain.getAttribute("role"), "group");
  assert.equal(rain.getAttribute("aria-label"), "Rain");
  assert.equal(rain.querySelector("button").getAttribute("aria-pressed"), "false");
  assert.ok(rain.querySelector("svg.m-ambient-icon .m-ambient-drop"));
  assert.equal(rain.querySelector("input[type=range]").getAttribute("aria-label"), "Volume of Rain");
  assert.equal(el.querySelector("section.m-ambient").getAttribute("aria-label"), "Soundscapes");
  assert.ok(el.querySelector("[role=status]"));
  dispose();
});

test("AmbientMixer: a tile click turns its layer on (bind:mix), starts the sound after the click; the slider sets its level", () => {
  const ctx = fakeCtx(), mix = signal({ master: 0.8, layers: {} }), seen = [];
  const { el, dispose } = mount(() => h(AmbientMixer, { "bind:mix": mix, context: () => ctx, kinds: ["rain", "pink", "binaural"], onPlay: () => seen.push("play"), onStop: () => seen.push("stop") }));
  assert.equal(ctx.sources.length, 0, "nothing before a click");
  const btn = tileOf(el, "pink").querySelector("button");
  click(btn);
  assert.deepEqual(mix().layers.pink, { on: true, volume: 0.5 });
  assert.equal(btn.getAttribute("aria-pressed"), "true");
  assert.ok(tileOf(el, "pink").classList.contains("is-sounding"));
  assert.equal(live(ctx.sources).length, 1, "the pink noise loop plays");
  assert.equal(el.querySelector("[role=status]").textContent, "Pink noise on");
  const range = tileOf(el, "pink").querySelector("input[type=range]");
  range.value = "20"; range.dispatchEvent(new Event("input", { bubbles: true }));
  assert.equal(mix().layers.pink.volume, 0.2);
  click(tileOf(el, "binaural").querySelector("button"));
  assert.equal(live(ctx.sources).length, 3, "two oscillators for the binaural beat");
  click(tileOf(el, "binaural").querySelector("button"));
  click(btn);
  assert.equal(live(ctx.sources).length, 0, "all stopped (on the audio clock)");
  assert.deepEqual(seen, ["play", "stop"]);
  dispose();
});

test("AmbientMixer: presets apply a mix and show as chosen; master volume follows the AudioManager", () => {
  const ctx = fakeCtx(), mix = signal({ master: 0.8, layers: {} });
  const { el, dispose } = mount(() => h(AmbientMixer, { "bind:mix": mix, context: () => ctx }));
  const chips = [...el.querySelectorAll(".m-ambient-presets input, .m-ambient-presets button, .m-ambient-presets [role=radio]")];
  assert.ok(el.querySelector(".m-ambient-presets").textContent.includes("Rainy café"));
  const sleep = chips.find((c) => (c.closest("label")?.textContent ?? c.textContent).includes("Sleep"));
  click(sleep);
  assert.deepEqual(Object.keys(mix().layers).sort(), Object.keys(MIX_PRESETS.sleep.mix.layers).sort());
  assert.ok(live(ctx.sources).length >= 3, "the preset plays");
  assert.equal(tileOf(el, "waves").querySelector("button").getAttribute("aria-pressed"), "true");
  const master = ctx.gains.find((g) => g.out.length && g.out[0].out?.[0] === ctx.destination);
  assert.ok(master, "master → timer gain → speakers");
  assert.deepEqual(master.gain.events.at(-1).slice(0, 2), ["ramp", 0.6]);
  audio().setVolume(0.5);
  assert.deepEqual(master.gain.events.at(-1).slice(0, 2), ["ramp", 0.3]);
  audio().setMuted(true);
  assert.deepEqual(master.gain.events.at(-1).slice(0, 2), ["ramp", 0]);
  audio().setMuted(false); audio().setVolume(1);
  dispose();
});

test("AmbientMixer: sleep timer counts down on a ring, fades the timer gain, then stops (events); Off cancels", () => {
  mock.timers.enable({ apis: ["setTimeout", "Date"], now: 0 });
  try {
    const ctx = fakeCtx(), seen = [];
    const mix = signal({ master: 1, layers: { rain: { on: true, volume: 0.5 } } });
    const { el, dispose } = mount(() => h(AmbientMixer, { "bind:mix": mix, context: () => ctx, kinds: ["rain"], presets: false, timer: [1, 15], fade: 10,
      onTimerStart: (m) => seen.push(`start ${m}`), onTimerEnd: () => seen.push("end"), onTimerCancel: () => seen.push("cancel") }));
    const opts = () => [...el.querySelectorAll(".m-ambient-timer [role=radio], .m-ambient-timer button, .m-ambient-timer input")];
    const pick = (text) => click(opts().find((o) => (o.closest("label")?.textContent ?? o.textContent).trim() === text));
    pick("1 min");
    assert.deepEqual(seen, ["start 1"]);
    assert.ok(live(ctx.sources).length > 0, "choosing a timer starts the mix");
    assert.ok(el.querySelector(".m-ambient-countdown"), "the ring shows");
    assert.ok(el.querySelector(".m-ambient-countdown").textContent.includes("1:00"));
    const timerGain = ctx.gains.find((g) => g.out[0] === ctx.destination);
    assert.deepEqual(timerGain.gain.events.filter((e) => e[0] === "ramp").at(-1), ["ramp", 0, 60]);
    mock.timers.tick(30_000);
    assert.ok(el.querySelector(".m-ambient-countdown").textContent.includes("0:30"));
    mock.timers.tick(30_000);
    assert.deepEqual(seen, ["start 1", "end"]);
    assert.equal(el.querySelector(".m-ambient-countdown"), null);
    assert.equal(live(ctx.sources).length, 0, "stopped");
    assert.equal(el.querySelector("[role=status]").textContent, "Sleep timer ended");
    pick("15 min"); pick("Off");
    assert.deepEqual(seen.slice(2), ["start 15", "cancel"]);
    dispose();
  } finally { mock.timers.reset(); }
});

test("AmbientMixer: parts off, own labels and drawings; motion off and reduced motion keep the drawings still", () => {
  const own = h("i", { class: "own-art" });
  let started = 0;
  const { el, dispose } = mount(() => h(AmbientMixer, {
    context: () => fakeCtx(), kinds: ["fire", "night"], presets: false, master: false, timer: false, motion: false,
    icons: { night: own, fire: false }, animations: { night: () => { started++; return () => {}; } },
    labels: { title: "Calm", kinds: { fire: "Hearth" }, volumeOf: (n) => `${n} level` },
  }));
  assert.equal(el.querySelector(".m-ambient-presets"), null);
  assert.equal(el.querySelector(".m-ambient-master"), null);
  assert.equal(el.querySelector(".m-ambient-timer"), null);
  assert.equal(el.querySelector(".m-ambient-title").textContent, "Calm");
  assert.equal(tileOf(el, "fire").getAttribute("aria-label"), "Hearth");
  assert.equal(tileOf(el, "fire").querySelector(".m-ambient-art"), null, "drawing off");
  assert.ok(tileOf(el, "night").querySelector(".own-art"));
  assert.equal(tileOf(el, "fire").querySelector("input").getAttribute("aria-label"), "Hearth level");
  click(tileOf(el, "night").querySelector("button"));
  assert.equal(started, 0, "motion off: no animation");
  dispose();
  // motion on: the own animation starts while the tile sounds and stops when it does not; reduced motion: still
  let runs = 0, stops = 0;
  const b = mount(() => h(AmbientMixer, { context: () => fakeCtx(), kinds: ["night"], icons: { night: h("svg") }, animations: { night: () => { runs++; return () => stops++; } } }));
  click(tileOf(b.el, "night").querySelector("button"));
  assert.equal(runs, 1);
  click(tileOf(b.el, "night").querySelector("button"));
  assert.equal(stops, 1);
  setReducedOverride(true);
  click(tileOf(b.el, "night").querySelector("button"));
  assert.equal(runs, 1, "reduced motion");
  setReducedOverride(null);
  b.dispose();
});
