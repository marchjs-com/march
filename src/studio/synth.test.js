import { test } from "node:test";
import assert from "node:assert/strict";
import { midiToHz as midiToFreq } from "../av/pitch.ts";
import {
  normalizePatch, syncRate, PRESETS, DEFAULT_PATCH,
  synth, sampler, kitBuffers, KIT_SOUNDS, midiInput, parseMidi,
} from "./synth.ts";

// ------------------------------------------------------------------ a tiny fake Web Audio context (records automation)
class Param {
  constructor(v = 0) { this.value = v; this.events = []; }
  setValueAtTime(v, t) { this.events.push(["set", v, t]); this.value = v; return this; }
  linearRampToValueAtTime(v, t) { this.events.push(["lin", v, t]); return this; }
  exponentialRampToValueAtTime(v, t) { if (!(v > 0)) throw new RangeError("exponential ramp to 0"); this.events.push(["exp", v, t]); return this; }
  setTargetAtTime(v, t, c) { this.events.push(["target", v, t, c]); return this; }
  cancelScheduledValues(t) { this.events.push(["cancel", t]); return this; }
}
class Node {
  constructor(ctx, kind) { this.ctx = ctx; this.kind = kind; this.outs = new Set(); ctx.nodes.push(this); }
  connect(n) { this.outs.add(n); return n; }
  disconnect() { this.outs.clear(); }
}
class Source extends Node {
  start(t, ...rest) { this.started = [t, ...rest]; }
  stop(t) { this.stopped = t; }
}
function fakeCtx(more = {}) {
  const ctx = {
    currentTime: 0, sampleRate: 8000, nodes: [],
    createOscillator() { return Object.assign(new Source(ctx, "osc"), { type: "sine", frequency: new Param(440), detune: new Param(0) }); },
    createGain() { return Object.assign(new Node(ctx, "gain"), { gain: new Param(1) }); },
    createBiquadFilter() { return Object.assign(new Node(ctx, "filter"), { type: "lowpass", frequency: new Param(350), Q: new Param(1), detune: new Param(0) }); },
    createStereoPanner() { return Object.assign(new Node(ctx, "pan"), { pan: new Param(0) }); },
    createBufferSource() { return Object.assign(new Source(ctx, "buffer"), { buffer: null, loop: false, loopStart: 0, loopEnd: 0, playbackRate: new Param(1), detune: new Param(0) }); },
    createBuffer(ch, len, rate) { return { numberOfChannels: ch, length: len, sampleRate: rate, duration: len / rate, getChannelData: () => new Float32Array(len) }; },
    decodeAudioData: async () => ctx.createBuffer(1, 8000, 8000),
    ...more,
  };
  ctx.destination = new Node(ctx, "dest");
  return ctx;
}
const of = (ctx, kind) => ctx.nodes.filter((n) => n.kind === kind);


test("patch: normalized and clamped; every preset is a valid patch; tempo sync", () => {
  const p = normalizePatch({ oscillators: [{ wave: "noise", unison: 12 }, {}, {}, {}], filter: { cutoff: 1e6, type: "nope" }, voices: 0, lfo: { sync: "1/8" } });
  assert.equal(p.oscillators.length, 3, "at most three oscillators");
  assert.equal(p.oscillators[0].unison, 7);
  assert.equal(p.oscillators[0].wave, "noise");
  assert.equal(p.filter.cutoff, 20000);
  assert.equal(p.filter.type, "lowpass");
  assert.equal(p.voices, 1);
  assert.equal(p.lfo.sync, "1/8");
  assert.equal(normalizePatch({ lfo: { sync: null } }, p).lfo.sync, null);
  assert.deepEqual(normalizePatch({}).oscillators, DEFAULT_PATCH.oscillators);
  for (const [name, pre] of Object.entries(PRESETS)) {
    const n = normalizePatch(pre);
    assert.ok(n.oscillators.length >= 1 && n.oscillators.length <= 3, name);
    assert.equal(JSON.stringify(JSON.parse(JSON.stringify(n))), JSON.stringify(n), `${name} is plain JSON`);
  }
  assert.equal(syncRate("1/4", 120), 2);
  assert.equal(syncRate("1/16", 120), 8);
});

// ------------------------------------------------------------------ synth
test("synth (poly): voices with unison, envelopes, held notes, release, voice stealing", () => {
  const ctx = fakeCtx();
  const s = synth(ctx, { oscillators: [{ wave: "sawtooth", unison: 3, spread: 20 }, { wave: "square", octave: 1 }], voices: 2, filter: { cutoff: 1000, envAmount: 2, keyTrack: 0 } });
  s.noteOn("C4", 0.5);
  const oscs = of(ctx, "osc").filter((o) => o.started);
  assert.equal(oscs.length, 1 + 4, "the LFO plus 3 unison + 1 oscillators");
  const sq = oscs.find((o) => o.type === "square");
  assert.ok(Math.abs(sq.frequency.value - midiToFreq(72)) < 0.01, "octave up");
  const saws = oscs.filter((o) => o.type === "sawtooth").map((o) => o.detune.value);
  assert.deepEqual(saws, [-20, 0, 20], "unison spread in cents");
  const filter = of(ctx, "filter")[0];
  assert.deepEqual(filter.frequency.events.find((e) => e[0] === "exp"), ["exp", 4000, 0.01], "the filter envelope opens two octaves, exponentially");
  const amp = of(ctx, "gain").find((g) => g.gain.events.some((e) => e[0] === "lin" && e[1] === 0.5));
  assert.ok(amp, "velocity is the amp envelope's peak");
  assert.deepEqual(s.activeNotes(), [60]);
  s.noteOn(64); s.noteOn(67);
  assert.deepEqual(s.activeNotes(), [64, 67], "voice limit 2: the oldest voice was stolen");
  s.noteOff(64);
  assert.deepEqual(s.activeNotes(), [67]);
  assert.ok(oscs.filter((o) => o.type === "sawtooth").every((o) => o.stopped > 0), "stolen voice stops");
  s.allOff();
  assert.deepEqual(s.activeNotes(), []);
  s.dispose();
  assert.equal(s.output.outs.size, 0);
});

test("synth (mono): legato glide, the last held key comes back, release when all are up", () => {
  const ctx = fakeCtx();
  const s = synth(ctx, { mode: "mono", glide: 0.1, oscillators: [{ wave: "sine" }] });
  s.noteOn(60); s.noteOn(64);
  const voices = of(ctx, "osc").filter((o) => o !== of(ctx, "osc")[0]);
  assert.equal(voices.length, 1, "one voice: no new attack while legato");
  assert.ok(voices[0].frequency.events.some((e) => e[0] === "exp" && Math.abs(e[1] - midiToFreq(64)) < 0.01), "glides to E4");
  assert.deepEqual(s.activeNotes(), [60, 64]);
  s.noteOff(64);
  assert.ok(voices[0].frequency.events.filter((e) => e[0] === "exp").some((e) => Math.abs(e[1] - midiToFreq(60)) < 0.01), "back to C4");
  s.noteOff(60);
  assert.deepEqual(s.activeNotes(), []);
  assert.ok(voices[0].stopped > 0);
});

test("synth: set() changes gain, LFO (tempo sync, target) live; notes as names; bad notes ignored", () => {
  const ctx = fakeCtx();
  const s = synth(ctx, {}, { destination: null });
  assert.equal(s.output.outs.size, 0, "destination null: not connected");
  const lfo = of(ctx, "osc")[0];
  s.noteOn("A4");
  s.set({ gain: 0.2, bpm: 120, lfo: { sync: "1/4", depth: 1, target: "pan", wave: "triangle" } });
  assert.equal(s.patch().gain, 0.2);
  assert.equal(lfo.type, "triangle");
  assert.equal(lfo.frequency.value, 2);
  const lfoAmt = [...lfo.outs][0];
  const pan = of(ctx, "pan").at(-1);
  assert.ok(lfoAmt.outs.has(pan.pan), "the LFO now moves the voice's pan");
  s.noteOn("nope"); s.noteOff("nope");
  assert.deepEqual(s.activeNotes(), [69]);
  const dest = new Node(ctx, "x");
  s.connect(dest);
  assert.ok(s.output.outs.has(dest));
});

// ------------------------------------------------------------------ sampler
test("sampler: zones by key and velocity, pitch by playbackRate, trim, choke groups, one-shots, load()", async () => {
  const ctx = fakeCtx();
  const buf = ctx.createBuffer(1, 8000, 8000);
  const s = sampler(ctx, { zones: [
    { buffer: buf, root: 60, lo: 48, hi: 72, velHi: 0.5, start: 0.1, end: 0.6 },
    { buffer: buf, root: 60, lo: 48, hi: 72, velLo: 0.5, gain: 0.5 },
    { buffer: buf, root: 42, lo: 42, hi: 42, oneShot: true, choke: "hat" },
    { buffer: buf, root: 46, lo: 46, hi: 46, oneShot: true, choke: "hat" },
  ] });
  s.noteOn(72, 0.3);
  let src = of(ctx, "buffer").at(-1);
  assert.equal(src.playbackRate.value, 2, "an octave up");
  assert.deepEqual(src.started, [0, 0.1, 0.5], "trimmed start and length");
  s.noteOn(60, 0.9);
  assert.equal(of(ctx, "buffer").length, 2, "only the loud zone");
  assert.deepEqual(s.activeNotes(), [60, 72]);
  s.noteOff(72);
  assert.deepEqual(s.activeNotes(), [60]);
  s.noteOn(46);
  const open = of(ctx, "buffer").at(-1);
  s.noteOn(42);
  assert.ok(open.stopped !== undefined && open.stopped < 0.1, "the closed hat chokes the open one");
  s.noteOff(42);
  assert.equal(of(ctx, "buffer").at(-1).stopped, undefined, "a one-shot ignores note-off");
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) });
  try {
    const b = await s.load("/kick.wav", { root: 36, lo: 36, hi: 36 });
    assert.equal(b.duration, 1);
    assert.equal(s.zones().length, 5);
  } finally { globalThis.fetch = realFetch; }
  s.dispose();
});

// ------------------------------------------------------------------ kit
test("kitBuffers: every sound rendered offline (synth ones too); {} without OfflineAudioContext", async () => {
  const made = [];
  const kit = await kitBuffers({ sampleRate: 8000 }, {
    offline: (ch, len, rate) => { const c = fakeCtx({ sampleRate: rate, startRendering: async () => c.createBuffer(ch, len, rate) }); made.push(c); return c; },
  });
  assert.deepEqual(Object.keys(kit), [...KIT_SOUNDS]);
  assert.equal(KIT_SOUNDS.length, 16, "one per pad");
  assert.ok(kit.kick.duration > 0.4 && kit.hat.duration < 0.2);
  assert.ok(made[KIT_SOUNDS.indexOf("stab")].nodes.filter((n) => n.kind === "osc").length > 4, "the stab is a chord played on the synth");
  assert.deepEqual(await kitBuffers({ sampleRate: 8000 }), {});
});

// ------------------------------------------------------------------ MIDI
test("midiInput: unsupported, refused, and notes / CC from a device; stop", async () => {
  assert.deepEqual(parseMidi([0x91, 60, 100]), { type: "on", channel: 2, a: 60, b: 100 });
  assert.equal(parseMidi([0x90, 60, 0]).type, "off");
  assert.equal(parseMidi([0x80, 60, 0]).type, "off");
  assert.equal(parseMidi([0xb0, 64, 127]).type, "cc");

  const none = midiInput({ navigator: {} });
  await none.ready;
  assert.equal(none.error(), "unsupported");
  const refused = midiInput({ navigator: { requestMIDIAccess: async () => { throw Object.assign(new Error("no"), { name: "SecurityError" }); } } });
  await refused.ready;
  assert.equal(refused.error(), "denied");

  const port = Object.assign(new EventTarget(), { id: "k1", name: "Keys", manufacturer: "HADİ", state: "connected" });
  const access = Object.assign(new EventTarget(), { inputs: new Map([["k1", port]]) });
  const seen = [];
  const m = midiInput({
    navigator: { requestMIDIAccess: async () => access },
    onNoteOn: (n, v, ch) => seen.push(["on", n, Math.round(v * 127), ch]), onNoteOff: (n) => seen.push(["off", n]), onCC: (c, v) => seen.push(["cc", c, v]),
  });
  await m.ready;
  assert.equal(m.error(), null);
  assert.deepEqual(m.devices(), [{ id: "k1", name: "Keys", manufacturer: "HADİ" }]);
  const send = (data) => port.dispatchEvent(Object.assign(new Event("midimessage"), { data: new Uint8Array(data) }));
  send([0x90, 60, 127]); send([0x90, 60, 0]); send([0xb0, 1, 127]);
  assert.deepEqual(seen, [["on", 60, 127, 1], ["off", 60], ["cc", 1, 1]]);
  m.stop();
  send([0x90, 62, 100]);
  assert.equal(seen.length, 3, "stopped");
  const other = midiInput({ navigator: { requestMIDIAccess: async () => access }, device: "Other", onNoteOn: () => seen.push("x") });
  await other.ready;
  send([0x90, 62, 100]);
  assert.equal(seen.length, 3, "another device only");
  other.stop();
});
