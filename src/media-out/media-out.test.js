import { test } from "node:test";
import assert from "node:assert/strict";
import { encodeWav, decodeWav } from "./wav.ts";
import { webmMuxer, opusHead } from "./webm.ts";
import { encodeGif } from "./gif.ts";
import { coverScore, coverMetrics, bestCover, loopPoints } from "./frames.ts";

// ---------- WAV ----------
const sine = (n, f, sr, a = 0.8) => Float32Array.from({ length: n }, (_, i) => a * Math.sin((2 * Math.PI * f * i) / sr));

test("wav: 16, 24 and 32-bit float round trip", () => {
  const sr = 44100, L = sine(1001, 440, sr), R = sine(1001, 660, sr, -0.5);
  R[3] = 1; R[4] = -1; R[5] = 1.5; // clipped on integer formats
  for (const [bits, tol] of [[16, 1 / 32767], [24, 1 / 8388607], [32, 0]]) {
    const buf = encodeWav({ channels: [L, R], sampleRate: sr }, { bits });
    assert.ok(buf instanceof ArrayBuffer);
    const view = new DataView(buf);
    assert.equal(String.fromCharCode(...new Uint8Array(buf, 0, 4)), "RIFF");
    assert.equal(view.getUint32(4, true), buf.byteLength - 8);
    const d = decodeWav(buf);
    assert.equal(d.sampleRate, sr); assert.equal(d.bits, bits); assert.equal(d.float, bits === 32);
    assert.equal(d.channels.length, 2); assert.equal(d.channels[0].length, 1001);
    for (let c = 0; c < 2; c++) {
      const src = [L, R][c];
      for (let i = 0; i < src.length; i++) {
        const want = bits === 32 ? Math.fround(src[i]) : Math.max(-1, Math.min(1, src[i]));
        assert.ok(Math.abs(d.channels[c][i] - want) <= tol + 1e-9, `bits ${bits} ch ${c} i ${i}: ${d.channels[c][i]} vs ${want}`);
      }
    }
  }
});

test("wav: AudioBuffer-like input, mono, odd byte length padded", () => {
  const data = sine(3, 100, 8000);
  const buf = encodeWav({ numberOfChannels: 1, sampleRate: 8000, getChannelData: () => data }, { bits: 24 });
  assert.equal(buf.byteLength % 2, 0);
  const d = decodeWav(new Uint8Array(buf));
  assert.equal(d.channels.length, 1); assert.equal(d.channels[0].length, 3);
  assert.throws(() => decodeWav(new ArrayBuffer(16)), /RIFF/);
});

// ---------- WebM (a tiny EBML reader) ----------
function readVint(b, at, keepMarker) {
  const first = b[at];
  let len = 1;
  while (len <= 8 && !(first & (0x80 >> (len - 1)))) len++;
  let v = keepMarker ? first : first & (0xff >> len);
  for (let i = 1; i < len; i++) v = v * 256 + b[at + i];
  return { v, len };
}
const MASTER = new Set([0x1a45dfa3, 0x18538067, 0x1549a966, 0x1654ae6b, 0xae, 0xe0, 0xe1, 0x1f43b675, 0x1c53bb6b, 0xbb, 0xb7]);
function parse(b, start = 0, end = b.length) {
  const out = [];
  let at = start;
  while (at < end) {
    const id = readVint(b, at, true), size = readVint(b, at + id.len, false);
    const body = at + id.len + size.len;
    assert.ok(body + size.v <= end, `element 0x${id.v.toString(16)} overruns its parent`);
    const e = { id: id.v, at, body, size: size.v, bytes: b.subarray(body, body + size.v) };
    if (MASTER.has(id.v)) e.kids = parse(b, body, body + size.v);
    out.push(e);
    at = body + size.v;
  }
  assert.equal(at, end);
  return out;
}
const kid = (e, id) => e.kids.find((k) => k.id === id);
const kids = (e, id) => e.kids.filter((k) => k.id === id);
const uintOf = (e) => e.bytes.reduce((n, x) => n * 256 + x, 0);
const strOf = (e) => String.fromCharCode(...e.bytes);
const floatOf = (e) => new DataView(e.bytes.buffer, e.bytes.byteOffset, e.bytes.byteLength).getFloat64(0);

test("webm: EBML header, tracks, clusters, monotonic block times, cues, duration", () => {
  const mux = webmMuxer({ video: { codec: "V_VP9", width: 320, height: 240 }, audio: { codec: "A_OPUS", sampleRate: 48000, channels: 2 } });
  const fps = 30;
  // audio arrives after the video (as from a separate encoder); frames 0 and 60 are key frames
  for (let i = 0; i < 90; i++) mux.addVideo({ data: new Uint8Array([i, 1, 2, 3]), timestamp: Math.round((i * 1e6) / fps), key: i % 60 === 0 });
  for (let i = 0; i < 150; i++) mux.addAudio({ data: new Uint8Array([9, i]), timestamp: i * 20000, key: true, duration: 20000 });
  const file = mux.finish();
  const top = parse(file);
  assert.equal(top.length, 2);
  const [ebml, seg] = top;
  assert.equal(ebml.id, 0x1a45dfa3); assert.equal(strOf(kid(ebml, 0x4282)), "webm");
  assert.equal(seg.id, 0x18538067);
  const info = kid(seg, 0x1549a966);
  assert.equal(uintOf(kid(info, 0x2ad7b1)), 1e6);
  assert.ok(Math.abs(floatOf(kid(info, 0x4489)) - 3000) < 1, `duration ${floatOf(kid(info, 0x4489))}`);
  const tracks = kids(kid(seg, 0x1654ae6b), 0xae);
  assert.equal(tracks.length, 2);
  assert.equal(strOf(kid(tracks[0], 0x86)), "V_VP9");
  assert.equal(uintOf(kid(kid(tracks[0], 0xe0), 0xb0)), 320);
  assert.equal(strOf(kid(tracks[1], 0x86)), "A_OPUS");
  assert.equal(strOf({ bytes: kid(tracks[1], 0x63a2).bytes.subarray(0, 8) }), "OpusHead");
  assert.equal(floatOf(kid(kid(tracks[1], 0xe1), 0xb5)), 48000);

  const clusters = kids(seg, 0x1f43b675);
  assert.equal(clusters.length, 2, "a new cluster at the second key frame");
  let last = -1, blocks = 0, video = 0, audio = 0;
  for (const c of clusters) {
    const ct = uintOf(kid(c, 0xe7));
    for (const sb of kids(c, 0xa3)) {
      const tn = readVint(sb.bytes, 0, false);
      const rel = new DataView(sb.bytes.buffer, sb.bytes.byteOffset + tn.len, 2).getInt16(0);
      assert.ok(rel >= 0);
      const t = ct + rel;
      assert.ok(t >= last, `block time ${t} after ${last}`);
      last = t; blocks++;
      if (tn.v === 1) video++; else audio++;
      if (tn.v === 1 && blocks === 1) assert.equal(sb.bytes[tn.len + 2] & 0x80, 0x80, "first block is a key frame");
    }
  }
  assert.equal(video, 90); assert.equal(audio, 150);
  // cues point at the clusters (positions relative to the segment's data)
  const cues = kids(kid(seg, 0x1c53bb6b), 0xbb);
  assert.equal(cues.length, 2);
  cues.forEach((cp, i) => {
    const pos = uintOf(kid(kid(cp, 0xb7), 0xf1));
    assert.equal(seg.body + pos, clusters[i].at);
    assert.equal(uintOf(kid(cp, 0xb3)), uintOf(kid(clusters[i], 0xe7)));
  });
  assert.throws(() => mux.addVideo({ data: new Uint8Array(1), timestamp: 0, key: true }), /finished/);
});

test("webm: audio only, long clips split clusters, codec private, opusHead", () => {
  const mux = webmMuxer({ audio: { codec: "A_OPUS", sampleRate: 48000, channels: 1 } });
  mux.setCodecPrivate("audio", opusHead(1, 44100, 100));
  for (let i = 0; i < 700; i++) mux.addAudio({ data: new Uint8Array(3), timestamp: i * 20000, key: true });
  const [, seg] = parse(mux.finish());
  const tr = kid(kid(seg, 0x1654ae6b), 0xae);
  assert.equal(kid(tr, 0x63a2).bytes[9], 1);
  assert.equal(uintOf(kid(tr, 0x56aa)), Math.round((100 / 48000) * 1e9));
  const clusters = kids(seg, 0x1f43b675);
  assert.equal(clusters.length, 3); // 14 s in clusters of 5 s
  assert.throws(() => mux.addVideo({ data: new Uint8Array(1), timestamp: 0, key: true }));
  assert.throws(() => webmMuxer({}));
});

// ---------- GIF (header/block reader + LZW decoder) ----------
function lzwDecode(data, minCode, count) {
  const out = new Uint8Array(count);
  let pos = 0, acc = 0, nbits = 0, bi = 0;
  const clear = 1 << minCode, eoi = clear + 1;
  let size = minCode + 1, dict = [], prev = -1;
  const reset = () => { dict = []; for (let i = 0; i < clear; i++) dict[i] = [i]; dict[clear] = []; dict[eoi] = []; size = minCode + 1; prev = -1; };
  reset();
  for (;;) {
    while (nbits < size) { acc |= data[bi++] << nbits; nbits += 8; }
    const code = acc & ((1 << size) - 1); acc >>>= size; nbits -= size;
    if (code === clear) { reset(); continue; }
    if (code === eoi) break;
    let entry;
    if (code < dict.length) entry = dict[code];
    else if (code === dict.length && prev >= 0) entry = [...dict[prev], dict[prev][0]];
    else throw new Error(`bad code ${code}`);
    for (const v of entry) out[pos++] = v;
    if (prev >= 0 && dict.length < 4096) dict.push([...dict[prev], entry[0]]);
    if (dict.length === 1 << size && size < 12) size++;
    prev = code;
  }
  assert.equal(pos, count);
  return out;
}
function readGif(b) {
  assert.equal(String.fromCharCode(...b.subarray(0, 6)), "GIF89a");
  const u16 = (at) => b[at] | (b[at + 1] << 8);
  const W = u16(6), H = u16(8), packed = b[10];
  let at = 13, global = null, loop = null;
  if (packed & 0x80) { const n = 3 << ((packed & 7) + 1); global = b.subarray(at, at + n); at += n; }
  const frames = [];
  let delay = 0;
  const subBlocks = () => { const parts = []; while (b[at]) { parts.push(...b.subarray(at + 1, at + 1 + b[at])); at += b[at] + 1; } at++; return parts; };
  for (;;) {
    const t = b[at++];
    if (t === 0x3b) break;
    if (t === 0x21) {
      const label = b[at++];
      if (label === 0xf9) { delay = u16(at + 2) * 10; at += 6; }
      else if (label === 0xff) {
        const name = String.fromCharCode(...b.subarray(at + 1, at + 12));
        at += 12;
        const data = subBlocks();
        if (name === "NETSCAPE2.0") loop = data[1] | (data[2] << 8);
      } else subBlocks();
    } else if (t === 0x2c) {
      const w = u16(at + 4), h = u16(at + 6), p = b[at + 8];
      at += 9;
      let table = global;
      if (p & 0x80) { const n = 3 << ((p & 7) + 1); table = b.subarray(at, at + n); at += n; }
      const minCode = b[at++];
      const idx = lzwDecode(subBlocks(), minCode, w * h);
      frames.push({ w, h, delay, idx, table });
    } else throw new Error(`unknown block 0x${t.toString(16)} at ${at - 1}`);
  }
  return { W, H, global, loop, frames };
}
const frame = (w, h, fn, delay) => {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const [r, g, b] = fn(x, y); data.set([r, g, b, 255], (y * w + x) * 4); }
  return { data, width: w, height: h, delay };
};

test("gif: few colours are exact; size, frame count, loop, delays, pixels round trip", () => {
  const cols = [[255, 0, 0], [0, 128, 255], [20, 200, 40], [250, 250, 250], [0, 0, 0]];
  const frames = [0, 1, 2].map((k) => frame(37, 23, (x, y) => cols[(x + y * 3 + k) % 5], 80 + k * 10));
  const gif = encodeGif(frames, { loop: 0 });
  const g = readGif(gif);
  assert.equal(g.W, 37); assert.equal(g.H, 23);
  assert.equal(g.frames.length, 3); assert.equal(g.loop, 0);
  assert.deepEqual(g.frames.map((f) => f.delay), [80, 90, 100]);
  for (let k = 0; k < 3; k++) {
    const f = g.frames[k];
    for (let p = 0; p < 37 * 23; p++) {
      const i = f.idx[p] * 3, want = frames[k].data.subarray(p * 4, p * 4 + 3);
      assert.deepEqual([...f.table.subarray(i, i + 3)], [...want], `frame ${k} px ${p}`);
    }
  }
});

test("gif: photo-like frames, palette size, dither, local palettes, large LZW (code-table reset), no loop", () => {
  const W = 160, H = 120;
  const frames = [0, 1].map((k) => frame(W, H, (x, y) => [(x * 255) / W, (y * 255) / H, ((x * y + k * 999) * 7) % 256], 50));
  for (const o of [{ colors: 64, dither: true }, { colors: 16, dither: false, palette: "local", loop: false }, { colors: 256 }]) {
    const g = readGif(encodeGif(frames, o));
    assert.equal(g.frames.length, 2);
    assert.equal(g.loop, o.loop === false ? null : 0);
    g.frames.forEach((f, fi) => {
      assert.ok(f.table.length / 3 <= 256);
      assert.ok(Math.max(...f.idx) < (o.colors ?? 256));
      // mean error stays small: the palette follows the picture
      let err = 0, n = 0;
      for (let p = 0; p < W * H; p += 7) for (let c = 0; c < 3; c++) { err += Math.abs(f.table[f.idx[p] * 3 + c] - frames[fi].data[p * 4 + c]); n++; }
      assert.ok(err / n < (o.colors === 16 ? 50 : 30), `mean error ${err / n}`);
    });
    assert.equal(g.global === null, o.palette === "local");
  }
  assert.throws(() => encodeGif([]), /no frames/);
  assert.throws(() => encodeGif([frames[0], frame(2, 2, () => [0, 0, 0])]), /size/);
});

// ---------- cover score and loop points ----------
const rand = (seed) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
test("coverScore: sharp, well exposed, colourful beats blurred, dark, blown out and grey", () => {
  const W = 96, H = 64, r = rand(7);
  const noise = Array.from({ length: W * H }, () => r());
  const detail = frame(W, H, (x, y) => { const n = noise[y * W + x]; return [60 + 140 * n, 90 + 80 * ((x >> 3) & 1), 40 + 160 * (1 - n)]; });
  const blur = frame(W, H, (x) => [120 + x * 0.3, 120 + x * 0.3, 110]);
  const dark = frame(W, H, (x, y) => { const n = noise[y * W + x]; return [6 * n, 6 * n, 6 * n]; });
  const white = frame(W, H, () => [255, 255, 255]);
  const grey = frame(W, H, (x, y) => { const v = 60 + 140 * noise[y * W + x]; return [v, v, v]; });
  const s = (f) => coverScore(f.data, f.width, f.height);
  assert.ok(s(detail) > s(blur), "sharper");
  assert.ok(s(detail) > s(dark) && s(detail) > s(white), "exposure");
  assert.ok(s(detail) > s(grey), "colour");
  const m = coverMetrics(detail.data, W, H);
  for (const k of ["sharpness", "exposure", "colorfulness", "contrast", "subject", "clipped", "score"]) assert.ok(m[k] >= 0 && m[k] <= 1, k);
  assert.ok(coverMetrics(blur.data, W, H).sharpness < 0.05);
  assert.ok(coverMetrics(white.data, W, H).clipped === 1);
  assert.deepEqual(bestCover([blur, dark, detail, white]).slice(0, 1), [2]);
});

test("loopPoints: finds the frame that returns to the start", () => {
  // a dot circling with period 10 frames, 23 frames long: frame i ≈ frame i + 10
  const W = 40, H = 40;
  const frames = Array.from({ length: 23 }, (_, i) => {
    const a = (i / 10) * 2 * Math.PI, cx = 20 + 12 * Math.cos(a), cy = 20 + 12 * Math.sin(a);
    return frame(W, H, (x, y) => ((x - cx) ** 2 + (y - cy) ** 2 < 25 ? [255, 200, 40] : [10, 30, 60]));
  });
  const best = loopPoints(frames, { minLength: 5 });
  assert.ok(best.length >= 1);
  assert.equal((best[0].end - best[0].start) % 10, 0, JSON.stringify(best[0]));
  assert.ok(best[0].distance < 0.01);
  assert.ok(best.slice(0, 3).every((p) => (p.end - p.start) % 10 === 0));
  for (const p of best) assert.ok(p.end - p.start >= 5);
});
