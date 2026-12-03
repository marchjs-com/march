// A stand-in AudioContext for node tests (not shipped: no package export). Nodes record their connections and
// params record their last value, so a test can check an effect's graph and what set() wrote.
//   const ctx = fakeAudioContext(); const n = await compressor.def.create(ctx, compressor.def.defaults);
//   ctx.edges() → [["DynamicsCompressor#1", "Gain#2"], …]
let ids = 0;
class FakeParam {
  constructor(v = 0) { this.value = v; this.defaultValue = v; this.events = []; }
  setValueAtTime(v, t) { this.value = v; this.events.push(["set", v, t]); return this; }
  linearRampToValueAtTime(v, t) { this.value = v; this.events.push(["lin", v, t]); return this; }
  exponentialRampToValueAtTime(v, t) { this.value = v; this.events.push(["exp", v, t]); return this; }
  setTargetAtTime(v, t, k) { this.value = v; this.events.push(["target", v, t, k]); return this; }
  setValueCurveAtTime(c, t, d) { this.value = c[c.length - 1]; this.events.push(["curve", c, t, d]); return this; }
  cancelScheduledValues() { return this; }
  cancelAndHoldAtTime() { return this; }
}
/** Worklet params exist once asked for (the fake does not know the processor's descriptors). */
class AutoParams extends Map { get(k) { if (!super.has(k)) super.set(k, new FakeParam(0)); return super.get(k); } }
class FakeNode {
  constructor(ctx, kind, params = {}) {
    this.context = ctx; this.kind = kind; this.id = `${kind}#${++ids}`; this.out = new Set();
    this.numberOfInputs = 1; this.numberOfOutputs = 1; this.channelCount = 2;
    for (const [k, v] of Object.entries(params)) this[k] = new FakeParam(v);
    ctx._nodes.push(this);
  }
  connect(to, output = 0, input = 0) { this.out.add({ to, output, input }); return to; }
  disconnect(to) { if (to === undefined) this.out.clear(); else for (const e of [...this.out]) if (e.to === to) this.out.delete(e); }
  start() { this.started = true; } stop() { this.stopped = true; }
}
export function fakeAudioContext({ sampleRate = 48000 } = {}) {
  const ctx = {
    sampleRate, currentTime: 0, state: "running", _nodes: [], destination: null,
    createGain: () => new FakeNode(ctx, "Gain", { gain: 1 }),
    createBiquadFilter: () => Object.assign(new FakeNode(ctx, "Biquad", { frequency: 350, Q: 1, gain: 0, detune: 0 }), { type: "lowpass" }),
    createDelay: (max = 1) => Object.assign(new FakeNode(ctx, "Delay", { delayTime: 0 }), { maxDelayTime: max }),
    createConvolver: () => Object.assign(new FakeNode(ctx, "Convolver"), { buffer: null, normalize: true }),
    createDynamicsCompressor: () => Object.assign(new FakeNode(ctx, "DynamicsCompressor", { threshold: -24, knee: 30, ratio: 12, attack: 0.003, release: 0.25 }), { reduction: 0 }),
    createWaveShaper: () => Object.assign(new FakeNode(ctx, "WaveShaper"), { curve: null, oversample: "none" }),
    createStereoPanner: () => new FakeNode(ctx, "StereoPanner", { pan: 0 }),
    createPanner: () => Object.assign(new FakeNode(ctx, "Panner", { positionX: 0, positionY: 0, positionZ: 0, orientationX: 1, orientationY: 0, orientationZ: 0 }), { panningModel: "equalpower", distanceModel: "inverse" }),
    createChannelSplitter: (n = 6) => Object.assign(new FakeNode(ctx, "Splitter"), { numberOfOutputs: n }),
    createChannelMerger: (n = 6) => Object.assign(new FakeNode(ctx, "Merger"), { numberOfInputs: n }),
    createOscillator: () => Object.assign(new FakeNode(ctx, "Oscillator", { frequency: 440, detune: 0 }), { type: "sine", setPeriodicWave() {} }),
    createConstantSource: () => new FakeNode(ctx, "ConstantSource", { offset: 1 }),
    createBufferSource: () => Object.assign(new FakeNode(ctx, "BufferSource", { playbackRate: 1, detune: 0 }), { buffer: null, loop: false }),
    createAnalyser: () => Object.assign(new FakeNode(ctx, "Analyser"), { fftSize: 2048, frequencyBinCount: 1024, smoothingTimeConstant: 0.8, getFloatTimeDomainData(a) { a.fill(0); }, getFloatFrequencyData(a) { a.fill(-100); }, getByteFrequencyData(a) { a.fill(0); } }),
    createIIRFilter: (ff, fb) => Object.assign(new FakeNode(ctx, "IIR"), { feedforward: ff, feedback: fb }),
    createPeriodicWave: () => ({}),
    createBuffer: (channels, length, rate) => {
      const data = Array.from({ length: channels }, () => new Float32Array(length));
      return { numberOfChannels: channels, length, sampleRate: rate, duration: length / rate, getChannelData: (c) => data[c], copyToChannel: (src, c) => data[c].set(src) };
    },
    audioWorklet: { addModule: async () => {} },
    edges: () => ctx._nodes.flatMap((n) => [...n.out].map((e) => [n.id, e.to.id ?? String(e.to)])),
    nodes: (kind) => ctx._nodes.filter((n) => !kind || n.kind === kind),
  };
  ctx.destination = new FakeNode(ctx, "Destination");
  globalThis.AudioWorkletNode ??= class extends FakeNode {
    constructor(c, name, opts = {}) {
      super(c, "Worklet");
      this.name = name; this.options = opts; this.port = { postMessage: (m) => { this.port.sent.push(m); }, sent: [], onmessage: null };
      this.parameters = new AutoParams();
    }
  };
  return ctx;
}
