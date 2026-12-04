// compress: presets, bitrate budget, image quality / size search (fake codec), media passes and makeProxy (fake
// transcoder), suggest with an injected quality check.
import { test } from "node:test";
import assert from "node:assert/strict";
import { TARGETS, estimateBitrate, compressTo, makeProxy, proxyPlan, suggest, fitSize, kindOf } from "./compress.ts";

// a fake image codec: bytes grow with pixels and quality; webp only (avif refused)
const fakeImage = (o = {}) => {
  const calls = [];
  return {
    calls,
    decode: async (blob) => ({ width: o.width ?? 2000, height: o.height ?? 1500, source: { blob }, close() {} }),
    encode: async (_src, w, h, type, q) => {
      calls.push({ w, h, type, q });
      if (type === "image/avif") return null;
      return new Blob([new Uint8Array(Math.round(w * h * q * (o.k ?? 0.5)))], { type });
    },
    pixels: async (_src, w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
  };
};
const imageBlob = (n = 3_000_000, type = "image/png") => new Blob([new Uint8Array(n)], { type });

test("TARGETS: the generic presets", () => {
  assert.deepEqual(TARGETS.map((t) => t.id), ["messaging", "email", "chat-image", "web-image", "custom"]);
  assert.equal(TARGETS.find((t) => t.id === "messaging").bytes, 16_000_000);
  assert.equal(TARGETS.find((t) => t.id === "custom").bytes, null);
});

test("estimateBitrate: overhead kept back, audio share, video floor", () => {
  const b = estimateBitrate(16_000_000, 60, { audioKbps: 128 });
  assert.equal(b.total, Math.floor((16_000_000 * 8 * 0.98) / 60));
  assert.equal(b.audio, 128_000);
  assert.equal(b.video, b.total - 128_000);
  assert.equal(estimateBitrate(1000, 600).video, 64_000);
  assert.equal(estimateBitrate(1_000_000, 10, { audio: false }).audio, 0);
});

test("fitSize and kindOf", () => {
  assert.deepEqual(fitSize(4000, 2000, 1000, 1000), { width: 1000, height: 500, scale: 0.25 });
  assert.equal(fitSize(100, 100, 1000, 1000).scale, 1);
  assert.equal(kindOf(new Blob([], { type: "audio/ogg" })), "audio");
  assert.equal(kindOf(new File([], "a.JPG")), "image");
});

test("image: binary search on quality fits the target at full size; never upscales", async () => {
  const image = fakeImage();
  const progress = [];
  const r = await compressTo(imageBlob(), { targetBytes: 1_000_000, image, onProgress: (p) => progress.push(p) });
  assert.equal(r.type, "image/webp");
  assert.ok(r.bytes <= 1_000_000);
  assert.ok(r.bytes > 900_000, `close to the target: ${r.bytes}`);
  assert.equal(r.width, 2000);
  assert.ok(r.quality > 0.4 && r.quality < 0.92);
  assert.equal(r.fits, true);
  assert.ok(r.ratio < 0.34);
  assert.equal(progress.at(-1), 1);
  assert.ok(image.calls.every((c) => c.w <= 2000 && c.h <= 1500));
});

test("image: downscale steps when even the lowest quality is too big; maxWidth honoured", async () => {
  const r = await compressTo(imageBlob(), { targetBytes: 100_000, image: fakeImage(), maxWidth: 1600 });
  assert.ok(r.bytes <= 100_000);
  assert.ok(r.width < 1600 && r.width / r.height > 1.3 && r.width / r.height < 1.37);
  assert.ok(r.passes > 3);
});

test("image: a file already under the target is kept as it is", async () => {
  const blob = imageBlob(50_000, "image/jpeg");
  const r = await compressTo(blob, { targetBytes: 200_000, image: fakeImage() });
  assert.equal(r.blob, blob);
  assert.deepEqual([r.passes, r.ratio, r.quality], [0, 1, 1]);
});

test("image: an aborted signal stops it", async () => {
  const c = new AbortController();
  c.abort();
  await assert.rejects(compressTo(imageBlob(), { targetBytes: 1000, image: fakeImage(), signal: c.signal }), { name: "AbortError" });
});

// a fake device for video: VP9 encode only
const env = {
  VideoEncoder: { isConfigSupported: async (c) => ({ supported: c.codec.startsWith("vp09") && c.hardwareAcceleration !== "prefer-hardware" }) },
  MediaRecorder: { isTypeSupported: (m) => m === "audio/webm;codecs=opus" },
};
const probe = async () => ({ duration: 60, width: 1920, height: 1080, hasVideo: true });

test("video: bitrate from duration, VP9 picked, a second pass corrects an overshoot", async () => {
  const plans = [];
  // the first pass comes out 30 % too big; the file size follows the bitrate
  const transcoder = async (_b, plan, ctx) => {
    plans.push({ ...plan });
    ctx.onProgress(0.5);
    const k = plans.length === 1 ? 1.3 : 1;
    return new Blob([new Uint8Array(Math.round(((plan.videoBitrate + plan.audioBitrate) / 8) * 60 * k))], { type: "video/webm" });
  };
  const r = await compressTo(new Blob([new Uint8Array(40_000_000)], { type: "video/mp4" }), { targetBytes: 16_000_000, transcoder, probe, env });
  assert.equal(plans[0].video.id, "vp9");
  assert.equal(plans[0].keyInterval, 60);
  assert.ok(plans[0].width <= 1920 && plans[0].width % 2 === 0);
  assert.ok(plans.length >= 2);
  assert.ok(plans[1].videoBitrate < plans[0].videoBitrate);
  assert.equal(r.fits, true);
  assert.ok(r.bytes <= 16_000_000);
  assert.match(r.codec, /^VP9/);
  assert.ok(r.bitrate > 0);
});

test("video: low bitrate steps the size down; never above the source", async () => {
  const transcoder = async (_b, plan) => new Blob([new Uint8Array(10)], { type: "video/webm" });
  const r = await compressTo(new Blob([new Uint8Array(30_000_000)], { type: "video/mp4" }), { targetBytes: 2_000_000, transcoder, probe, env, prefer: "speed" });
  assert.ok(r.height < 1080 && r.height >= 240);
});

test("audio: whole budget to sound; MediaRecorder type when WebCodecs is missing", async () => {
  let seen;
  const transcoder = async (_b, plan) => { seen = plan; return new Blob([new Uint8Array(Math.round((plan.audioBitrate / 8) * 60))], { type: "audio/webm" }); };
  const r = await compressTo(new Blob([new Uint8Array(10_000_000)], { type: "audio/wav" }), { targetBytes: 1_000_000, transcoder, probe, env });
  assert.equal(seen.kind, "audio");
  assert.equal(seen.recordMime, "audio/webm;codecs=opus");
  assert.ok(seen.audioBitrate > 100_000 && seen.audioBitrate <= 256_000);
  assert.ok(r.fits);
});

test("makeProxy: 540p, even sizes, short GOP, ~2 Mbps, sound kept, same transcoder path", async () => {
  const plan = await proxyPlan({ duration: 10, width: 1920, height: 1080, hasVideo: true }, { env });
  assert.deepEqual([plan.width, plan.height, plan.keyInterval, plan.latency, plan.audioBitrate], [960, 540, 15, "realtime", 128_000]);
  assert.equal(plan.videoBitrate, 2_000_000);
  assert.equal(plan.video.id, "vp9");
  const small = await proxyPlan({ duration: 10, width: 641, height: 361, hasVideo: true }, { env });
  assert.deepEqual([small.width % 2, small.height % 2, small.height], [0, 0, 360]);
  let used;
  const out = await makeProxy(new Blob([new Uint8Array(100)], { type: "video/mp4" }), { probe, env, height: 360, transcoder: async (_b, p) => { used = p; return new Blob(["x"], { type: "video/webm" }); } });
  assert.equal(out.type, "video/webm");
  assert.deepEqual([used.width, used.height], [640, 360]);
});

test("suggest: 40 % by default; with a quality check, smaller savings until the score holds", async () => {
  const blob = imageBlob(1_000_000);
  const plain = await suggest(blob);
  assert.deepEqual([plain.targetBytes, plain.saving, plain.note], [600_000, 0.4, "Same quality, 40% smaller"]);
  const scores = [0.9, 0.97];
  const checked = await suggest(blob, { image: fakeImage({ width: 800, height: 600 }), quality: () => scores.shift() });
  assert.equal(checked.saving, 0.24);
  assert.equal(checked.score, 0.97);
  assert.equal(checked.note, "Same quality, 24% smaller");
});
