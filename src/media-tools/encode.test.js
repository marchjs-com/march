// encode: encoder() with fake WebCodecs classes: codec pick, WebM and MP4 output, the MP4 → WebM fallback,
// back-pressure, audio, cancel; encodeAudioFile. The files are muxed by march/media-out.
import { test } from "node:test";
import assert from "node:assert/strict";
import { encoder, encodeAudioFile } from "./encode.ts";

// the files come from march/media-out's muxers: a few byte-level looks are enough here
const ascii = (bytes) => String.fromCharCode(...bytes);
const count = (bytes, seq) => { let n = 0; for (let i = 0; i + seq.length <= bytes.length; i++) if (seq.every((b, j) => bytes[i + j] === b)) n++; return n; };
const CLUSTER = [0x1f, 0x43, 0xb6, 0x75];
// top-level MP4 boxes: size (4 bytes) + type (4)
const boxes = (b) => { const out = []; const v = new DataView(b.buffer, b.byteOffset, b.byteLength); for (let at = 0; at + 8 <= b.length;) { const size = v.getUint32(at); out.push(ascii(b.subarray(at + 4, at + 8))); if (size < 8) break; at += size; } return out; };

const tick = () => new Promise((r) => setTimeout(r, 0));
const AVCC = Uint8Array.of(1, 0x64, 0, 0x28, 0xff, 0xe1, 0, 4, 0x67, 0x64, 0, 0x28, 1, 0, 2, 0x68, 0xee);
const OPUS_HEAD = Uint8Array.of(...[..."OpusHead"].map((c) => c.charCodeAt(0)), 1, 2, 0x38, 1, 0x80, 0xbb, 0, 0, 0, 0, 0);

// a fake encoder family: `supports(codec)`; outputs each input as a chunk; `manual` keeps the queue until drain()
const fakeCodecs = (supports, o = {}) => {
  const made = [];
  class FakeEncoder {
    static async isConfigSupported(c) { return { supported: supports(c.codec) && c.hardwareAcceleration !== "prefer-hardware" }; }
    constructor(init) { this.init = init; this.queue = []; this.state = "unconfigured"; this.listeners = []; made.push(this); this.first = true; }
    configure(c) { this.config = c; this.state = "configured"; }
    get encodeQueueSize() { return this.queue.length; }
    encode(input, opts) { this.queue.push({ ts: input.timestamp, key: !!opts?.keyFrame || this.audio }); if (!o.manual) queueMicrotask(() => this.drain()); }
    drain() {
      while (this.queue.length) {
        const q = this.queue.shift();
        const data = Uint8Array.of(this.audio ? 0xaa : 0xbb, q.key ? 1 : 0, (q.ts / 1000) & 0xff);
        const meta = this.first ? { decoderConfig: { description: this.audio ? (this.config.codec === "opus" ? OPUS_HEAD : Uint8Array.of(0x11, 0x90)) : AVCC } } : undefined;
        this.first = false;
        this.init.output({ byteLength: data.length, timestamp: q.ts, type: q.key ? "key" : "delta", copyTo: (d) => d.set(data) }, meta);
        for (const l of this.listeners.splice(0)) l();
      }
    }
    addEventListener(type, fn) { if (type === "dequeue") this.listeners.push(fn); }
    async flush() { this.drain(); }
    close() { this.state = "closed"; }
  }
  class FakeAudioEncoder extends FakeEncoder { constructor(init) { super(init); this.audio = true; } static async isConfigSupported(c) { return { supported: (o.audio ?? ["opus"]).includes(c.codec) }; } }
  class FakeFrame { constructor(f, init) { this.timestamp = init?.timestamp ?? f.timestamp; } close() { this.closed = true; } }
  class FakeAudioData { constructor(init) { this.init = init; this.timestamp = init.timestamp; } close() {} }
  return { made, env: { VideoEncoderClass: FakeEncoder, AudioEncoderClass: FakeAudioEncoder, VideoFrameClass: FakeFrame, AudioDataClass: FakeAudioData } };
};
const sound = (seconds = 2, rate = 48000) => ({ numberOfChannels: 2, length: seconds * rate, sampleRate: rate, getChannelData: () => new Float32Array(seconds * rate) });
const frame = (ts = 0) => ({ timestamp: ts, close() {} });

test("WebM: VP9 picked, keyframes every N frames, audio encoded at finish into the same file", async () => {
  const { env, made } = fakeCodecs((c) => c.startsWith("vp09") || c === "vp8");
  const enc = encoder({ width: 320, height: 180, fps: 30, keyframeEvery: 30, audio: sound(2), env });
  assert.equal(enc.container, "webm");
  for (let i = 0; i < 60; i++) await enc.add(frame(), i / 30);
  assert.equal(enc.codec.id, "vp9");
  assert.equal(made[0].config.bitrate, 320 * 180 * 30 * 0.1);
  assert.equal(made[0].config.latencyMode, "quality");
  const blob = await enc.finish();
  assert.equal(blob.type, "video/webm");
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const text = ascii(bytes);
  assert.ok(text.includes("V_VP9") && text.includes("A_OPUS"), "a VP9 and an Opus track");
  assert.equal(count(bytes, CLUSTER), 2, "a cluster at each of the two keyframes");
  assert.equal(enc.frames, 60);
});

test("MP4: H.264 in AVC format + AAC, moov first; frames re-stamped to the given time", async () => {
  const { env, made } = fakeCodecs((c) => c.startsWith("avc1") || c.startsWith("vp09"), { audio: ["mp4a.40.2", "opus"] });
  const enc = encoder({ width: 640, height: 360, fps: 25, mimeType: "video/mp4", audio: sound(1), env });
  for (let i = 0; i < 25; i++) await enc.add(frame(999), i / 25);
  const blob = await enc.finish();
  assert.equal(enc.container, "mp4");
  assert.equal(enc.codec.id, "h264-high");
  assert.deepEqual(made[0].config.avc, { format: "avc" });
  assert.equal(blob.type, "video/mp4");
  const bytes = new Uint8Array(await blob.arrayBuffer());
  assert.deepEqual(boxes(bytes), ["ftyp", "moov", "mdat"]);
  const text = ascii(bytes);
  assert.equal(text.split("trak").length - 1, 2, "two tracks");
  assert.ok(text.includes("avc1") && text.includes("mp4a"), "H.264 and AAC sample entries");
});

test("MP4 without an H.264 encoder falls back to WebM; strict refuses", async () => {
  const { env } = fakeCodecs((c) => c === "vp8");
  const enc = encoder({ width: 64, height: 64, mimeType: "video/mp4", env });
  await enc.add(frame(), 0);
  assert.equal(enc.container, "webm");
  assert.equal((await enc.finish()).type, "video/webm");
  const strict = encoder({ width: 64, height: 64, mimeType: "video/mp4", strict: true, env });
  await assert.rejects(strict.add(frame(), 0), /H\.264/);
});

test("back-pressure: add() waits while the queue is above maxQueue; cancel makes finish reject", async () => {
  const { env, made } = fakeCodecs((c) => c === "vp8", { manual: true });
  const enc = encoder({ width: 64, height: 64, maxQueue: 2, env, codec: "vp8" });
  await enc.add(frame(), 0); await enc.add(frame(), 0.04); await enc.add(frame(), 0.08);
  let done = false;
  const p = enc.add(frame(), 0.12).then(() => { done = true; });
  await tick(); await tick();
  assert.equal(done, false);
  made[0].drain();
  await p;
  assert.equal(done, true);
  enc.cancel();
  await assert.rejects(enc.finish(), /Cancelled/);
});

test("encodeAudioFile: Opus in WebM, AAC in MP4", async () => {
  const { env } = fakeCodecs(() => false, { audio: ["opus", "mp4a.40.2"] });
  const webm = await encodeAudioFile(sound(3), { env });
  assert.equal(webm.type, "audio/webm");
  const text = ascii(new Uint8Array(await webm.arrayBuffer()));
  assert.ok(text.includes("A_OPUS") && !text.includes("V_VP"), "one Opus track");
  const mp4 = await encodeAudioFile(sound(1), { env, mimeType: "audio/mp4" });
  assert.equal(mp4.type, "audio/mp4");
});
