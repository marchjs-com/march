// codecs: probe with fake APIs, pickCodec fallback chain, describeCodec names.
import { test } from "node:test";
import assert from "node:assert/strict";
import { codecSupport, pickCodec, describeCodec, codecChain, codecReportText, codecOf } from "./codecs.ts";

// a fake device: hardware H.264 + VP9, software AV1 encode is missing, Opus / AAC audio
const fakeEnv = (o = {}) => {
  const calls = [];
  const checker = (ok) => ({ isConfigSupported: async (cfg) => { calls.push(cfg); return { supported: ok(cfg), config: cfg }; } });
  return {
    calls,
    VideoEncoder: checker((c) => (c.codec.startsWith("avc1") || c.codec.startsWith("vp09")) && (c.hardwareAcceleration === "prefer-hardware" ? c.codec.startsWith("avc1") : true) && (o.maxWidth ? c.width <= o.maxWidth : true)),
    VideoDecoder: checker((c) => !c.codec.startsWith("hvc1")),
    AudioEncoder: checker((c) => c.codec === "opus"),
    AudioDecoder: checker((c) => c.codec !== "flac"),
    MediaRecorder: { isTypeSupported: (m) => m === "video/webm;codecs=vp8" || m === "audio/webm;codecs=opus" },
    mediaCapabilities: { decodingInfo: async (cfg) => ({ supported: !(cfg.video?.contentType ?? "").includes("hvc1"), smooth: true, powerEfficient: (cfg.video?.contentType ?? "").includes("avc1") }) },
    canPlayType: (m) => (m.includes("hvc1") ? "" : m.includes("flac") ? "maybe" : "probably"),
  };
};

test("codecSupport: four answers per codec, hardware marked, missing APIs read as no", async () => {
  const r = await codecSupport({ env: fakeEnv() });
  const by = Object.fromEntries(r.all.map((c) => [c.id, c]));
  assert.equal(r.video.length + r.audio.length, r.all.length);
  assert.deepEqual(by["h264-high"].encode, { ok: true, hardware: true });
  assert.deepEqual(by["vp9"].encode, { ok: true, hardware: false });
  assert.equal(by["av1"].encode.ok, false);
  assert.equal(by["hevc"].play.ok, false);
  assert.equal(by["h264-high"].play.hardware, true);
  assert.equal(by["flac"].play.maybe, true);
  assert.deepEqual(by["vp8"].record, { ok: true, mime: "video/webm;codecs=vp8" });
  assert.equal(by["opus"].encode.ok, true);
  assert.equal(by["h264-high"].label, "H.264 High 4.0");
  const none = await codecSupport({ env: {} });
  assert.ok(none.all.every((c) => !c.play.ok && !c.decode.ok && !c.encode.ok && !c.record.ok));
  assert.equal(none.apis.webcodecs, false);
});

test("codecSupport: cached without env; refresh probes again", async () => {
  const a = codecSupport(), b = codecSupport();
  assert.equal(a, b);
  assert.notEqual(codecSupport({ refresh: true }), b);
  const r = await a;
  assert.ok(r.all.length > 5);
});

test("pickCodec: walks AV1 → VP9 → H.264, prefer goes first, container and size are checked", async () => {
  const env = fakeEnv();
  const size = await pickCodec({ kind: "video", use: "encode", width: 1280, height: 720, bitrate: 2e6, env });
  assert.equal(size.id, "vp9");
  assert.equal(size.container, "webm");
  assert.equal(size.config.width, 1280);
  const compat = await pickCodec({ kind: "video", use: "encode", prefer: ["h264"], width: 640, height: 360, env });
  assert.equal(compat.id, "h264-high");
  assert.equal(compat.hardware, true);
  assert.equal(compat.config.hardwareAcceleration, "prefer-hardware");
  assert.equal(await pickCodec({ kind: "video", use: "encode", container: "webm", prefer: ["h264"], strict: true, env }), null);
  // too big for every encoder → null
  assert.equal(await pickCodec({ kind: "video", use: "encode", width: 4000, height: 3000, env: fakeEnv({ maxWidth: 1920 }) }), null);
  const rec = await pickCodec({ kind: "video", use: "record", bitrate: 1e6, env });
  assert.deepEqual([rec.id, rec.mime, rec.config.videoBitsPerSecond], ["vp8", "video/webm;codecs=vp8", 1e6]);
  const audio = await pickCodec({ kind: "audio", use: "encode", env });
  assert.equal(audio.id, "opus");
  const play = await pickCodec({ kind: "audio", use: "play", prefer: ["aac"], env });
  assert.equal(play.id, "aac");
});

test("codecChain: default order and prefer", () => {
  assert.deepEqual(codecChain({ kind: "video", container: "webm" }).map((c) => c.id), ["av1", "vp9", "vp8"]);
  assert.equal(codecChain({ kind: "video", prefer: ["vp8"] })[0].id, "vp8");
  assert.deepEqual(codecChain({ kind: "audio" }).map((c) => c.id), ["opus", "aac", "mp3", "flac"]);
});

test("describeCodec: human names", () => {
  assert.equal(describeCodec("avc1.640028"), "H.264 High 4.0");
  assert.equal(describeCodec("avc1.42E01E"), "H.264 Constrained Baseline 3.0");
  assert.equal(describeCodec("avc1.4D401F"), "H.264 Main 3.1");
  assert.equal(describeCodec('video/mp4; codecs="avc1.640028, mp4a.40.2"'), "H.264 High 4.0");
  assert.equal(describeCodec("hvc1.1.6.L93.B0"), "HEVC Main 3.1");
  assert.equal(describeCodec("vp09.00.10.08"), "VP9 Profile 0 8-bit");
  assert.equal(describeCodec("av01.0.04M.08"), "AV1 Main 3.0 8-bit");
  assert.equal(describeCodec("mp4a.40.2"), "AAC-LC");
  assert.equal(describeCodec("mp4a.40.5"), "HE-AAC");
  assert.equal(describeCodec("opus"), "Opus");
  assert.equal(describeCodec("vp8"), "VP8");
  assert.equal(describeCodec("audio/mpeg"), "MP3");
  assert.equal(describeCodec("weird.1"), "weird.1");
  assert.equal(codecOf("audio/flac"), "flac");
});

test("codecReportText: one line per codec", async () => {
  const r = await codecSupport({ env: fakeEnv(), only: ["h264-high", "opus"] });
  const txt = codecReportText(r);
  assert.equal(txt.split("\n").length, 2);
  assert.match(txt, /H\.264 High 4\.0 \[avc1\.640028\] · play: yes \(hardware\)/);
});
