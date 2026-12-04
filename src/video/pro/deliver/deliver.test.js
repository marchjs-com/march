import { test } from "node:test";
import assert from "node:assert/strict";
const P = await import("./presets.ts");
const M = await import("../../../media-out/mp4.ts");
const E = await import("./encode.ts");
const Q = await import("./queue.ts");
const { concatBytes } = M;

// ---------------------------------------------------------------------------------------------------------------
// Minimal readers for our own output

const CONTAINERS = new Set(["moov", "trak", "mdia", "minf", "stbl", "edts", "dinf", "mvex", "moof", "traf"]);
function boxes(buf, start = 0, end = buf.length) {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const out = [];
  let p = start;
  while (p + 8 <= end) {
    let size = dv.getUint32(p);
    const type = String.fromCharCode(...buf.subarray(p + 4, p + 8));
    let head = 8;
    if (size === 1) { size = Number(dv.getBigUint64(p + 8)); head = 16; }
    assert.ok(size >= head && p + size <= end, `box ${type} size ${size} fits`);
    const b = { type, start: p, size, body: p + head, end: p + size, children: [] };
    if (CONTAINERS.has(type)) b.children = boxes(buf, p + head, p + size);
    out.push(b);
    p += size;
  }
  assert.equal(p, end, "boxes fill their parent exactly");
  return out;
}
const find = (list, path) => {
  let cur = list;
  let b;
  for (const t of path.split("/")) { b = cur.find((x) => x.type === t); if (!b) return undefined; cur = b.children; }
  return b;
};
const all = (list, type) => list.filter((x) => x.type === type);
const u32 = (buf, at) => new DataView(buf.buffer, buf.byteOffset).getUint32(at);
const i32 = (buf, at) => new DataView(buf.buffer, buf.byteOffset).getInt32(at);
const fullTable = (buf, b, width = 1, skip = 0) => {
  const n = u32(buf, b.body + 4 + skip);
  const rows = [];
  for (let i = 0; i < n; i++) {
    const row = [];
    for (let k = 0; k < width; k++) row.push(u32(buf, b.body + 8 + skip + (i * width + k) * 4));
    rows.push(width === 1 ? row[0] : row);
  }
  return rows;
};
function sampleTable(buf, stbl) {
  const stsz = find(stbl.children, "stsz");
  const fixed = u32(buf, stsz.body + 4), count = u32(buf, stsz.body + 8);
  const sizes = fixed ? Array(count).fill(fixed) : Array.from({ length: count }, (_, i) => u32(buf, stsz.body + 12 + i * 4));
  const stco = find(stbl.children, "stco");
  const co64 = find(stbl.children, "co64");
  const offsets = stco ? fullTable(buf, stco) : (() => {
    const n = u32(buf, co64.body + 4);
    const dv = new DataView(buf.buffer, buf.byteOffset);
    return Array.from({ length: n }, (_, i) => Number(dv.getBigUint64(co64.body + 8 + i * 8)));
  })();
  const stsc = fullTable(buf, find(stbl.children, "stsc"), 3);
  const per = offsets.map((_, ci) => { let n = 0; for (const [first, spc] of stsc) if (ci + 1 >= first) n = spc; return n; });
  const samples = [];
  let s = 0;
  offsets.forEach((off, ci) => { let o = off; for (let k = 0; k < per[ci]; k++) { samples.push(buf.subarray(o, o + sizes[s])); o += sizes[s]; s++; } });
  return { sizes, samples, co64: !!co64, stts: fullTable(buf, find(stbl.children, "stts"), 2) };
}

// Fake encoded streams: H.264 25 fps, keyframes at 0 and 5; AAC 1024-sample frames at 48 kHz.
const bytes = (n, fill) => new Uint8Array(n).fill(fill & 0xff);
const h264 = (n = 10) => Array.from({ length: n }, (_, i) => ({ type: i % 5 === 0 ? "key" : "delta", timestamp: i * 40000, duration: 40000, data: bytes(100 + i, i) }));
const aac = (n = 20) => Array.from({ length: n }, (_, i) => ({ type: "key", timestamp: Math.round(i * 1024 * 1e6 / 48000), duration: 21333, data: bytes(50 + i, 200 + i) }));
const AVCC = new Uint8Array([1, 0x64, 0, 0x28, 0xff, 0xe1, 0, 4, 0x67, 0x64, 0, 0x28, 1, 0, 2, 0x68, 0xee]);
const tracks = () => [
  { kind: "video", codec: "h264", width: 1920, height: 1080, description: AVCC, chunks: h264() },
  { kind: "audio", codec: "aac", sampleRate: 48000, channels: 2, bitrate: 128000, chunks: aac() },
];

// ---------------------------------------------------------------------------------------------------------------
// presets

test("recommended bitrates follow resolution, fps, codec and quality", () => {
  const b = (o) => P.recommendedBitrate({ width: 1920, height: 1080, fps: 30, codec: "h264", ...o });
  assert.equal(b({}), 8_000_000);
  assert.equal(b({ codec: "vp9" }), 5_200_000);
  assert.equal(b({ codec: "av1" }), 4_000_000);
  assert.ok(Math.abs(b({ fps: 60 }) - 8e6 * 2 ** 0.75) < 1000);
  assert.ok(b({ width: 3840, height: 2160 }) > 25e6 && b({ width: 3840, height: 2160 }) < 30e6);
  assert.ok(b({ quality: "draft" }) < b({}) && b({ quality: "best" }) > b({}));
  assert.ok(b({ motion: "high" }) > b({ motion: "low" }));
  assert.equal(P.recommendedBitrate({ width: 16, height: 16, fps: 1, codec: "av1" }), P.MIN_VIDEO_BITRATE);
  assert.equal(b({ width: NaN, height: -1 }), 8_000_000, "bad sizes fall back to 1080p");
});

test("smartBitrate hits a target size minus audio and overhead, clamped", () => {
  const base = { width: 1920, height: 1080, fps: 30, codec: "h264", durationSec: 60, audioBitrate: 128000, container: "mp4" };
  const r = P.smartBitrate({ ...base, targetSizeMB: 50 });
  const over = P.containerOverhead("mp4", 60, 30, true);
  assert.equal(r.overheadBytes, over);
  assert.equal(r.video, Math.floor((50e6 * 8 - over * 8 - 128000 * 60) / 60));
  assert.equal(r.clamped, null);
  assert.ok(Math.abs(r.sizeBytes - 50e6) < 100, `size ${r.sizeBytes} ≈ 50 MB`);
  const tiny = P.smartBitrate({ ...base, targetSizeMB: 1 });
  assert.equal(tiny.clamped, "floor");
  assert.equal(tiny.fits, false);
  assert.equal(tiny.video, P.floorBitrate(base));
  assert.ok(tiny.video >= P.MIN_VIDEO_BITRATE);
  const huge = P.smartBitrate({ ...base, targetSizeMB: 10000 });
  assert.equal(huge.clamped, "ceiling");
  assert.equal(huge.video, P.recommendedBitrate({ ...base, quality: "best" }));
  const none = P.smartBitrate({ ...base, quality: "good" });
  assert.equal(none.video, 8_000_000);
  const silent = P.smartBitrate({ ...base, audioBitrate: 0, targetSizeMB: 50 });
  assert.ok(silent.video > r.video, "no audio leaves more for video");
});

test("codec strings by level", () => {
  assert.equal(P.videoCodecString("h264", 1920, 1080, 30), "avc1.640028");
  assert.equal(P.videoCodecString("h264", 1920, 1080, 60), "avc1.64002A");
  assert.equal(P.videoCodecString("h264", 1280, 720, 30), "avc1.64001F");
  assert.equal(P.videoCodecString("h264", 3840, 2160, 30), "avc1.640033");
  assert.equal(P.videoCodecString("h264", 1920, 1080, 30, 40_000_000), "avc1.640029", "bitrate pushes to 4.1");
  assert.equal(P.videoCodecString("vp9", 1920, 1080, 30), "vp09.00.40.08");
  assert.equal(P.videoCodecString("vp9", 3840, 2160, 60), "vp09.00.51.08");
  assert.equal(P.videoCodecString("av1", 1920, 1080, 30), "av01.0.08M.08");
  assert.equal(P.videoCodecString("av1", 3840, 2160, 30), "av01.0.12M.08");
  assert.equal(P.videoCodecString("av1", 1280, 720, 30), "av01.0.05M.08");
  assert.equal(P.audioCodecString("aac"), "mp4a.40.2");
  assert.equal(P.audioCodecString("opus"), "opus");
});

test("presets: containers, codecs, mime, fit to size, support in Node", async () => {
  const yt = P.presetById("youtube-1080p");
  assert.equal(yt.container, "mp4");
  assert.equal(yt.video.codecString, "avc1.640028");
  assert.equal(P.mimeFor(yt), 'video/mp4; codecs="avc1.640028,mp4a.40.2"');
  const vp9 = P.withCodecs(yt, "vp9", "opus");
  assert.equal(vp9.container, "webm");
  assert.equal(vp9.video.codecString, "vp09.00.40.08");
  assert.equal(vp9.video.bitrate, Math.round(yt.video.bitrate * 0.65 / 1000) * 1000);
  assert.equal(P.withCodecs(yt, "av1").container, "mp4");
  assert.equal(P.withCodecs(yt, "av1", "opus").container, "webm");
  const v = P.presetById("vertical-1080");
  assert.deepEqual([v.video.width, v.video.height], [1080, 1920]);
  assert.equal(P.presetById("square-1080").video.width, P.presetById("square-1080").video.height);
  assert.equal(P.presetById("audio-opus").video, undefined);
  assert.equal(P.presetById("audio-opus").container, "webm");
  assert.equal(P.presetById("preview-webm").container, "webm");
  assert.equal(P.mimeFor(P.presetById("audio-aac")), 'audio/mp4; codecs="mp4a.40.2"');
  const fit = P.fitToSize(yt, 120, 25);
  assert.ok(fit.preset.video.bitrate < yt.video.bitrate);
  assert.equal(P.videoEncoderConfig(yt).avc.format, "avc");
  assert.equal(P.audioEncoderConfig(yt).codec, "mp4a.40.2");
  const s = await P.supported(yt, {});
  assert.equal(s.supported, false);
  assert.match(s.reason, /VideoEncoder/);
  const ok = await P.supported(yt, {
    VideoEncoder: { isConfigSupported: async (c) => ({ supported: c.codec.startsWith("avc1") }) },
    AudioEncoder: { isConfigSupported: async () => ({ supported: true }) },
  });
  assert.equal(ok.supported, true);
  const no = await P.supported(vp9, { VideoEncoder: { isConfigSupported: async () => ({ supported: false }) }, AudioEncoder: { isConfigSupported: async () => ({ supported: true }) } });
  assert.equal(no.supported, false);
  assert.match(no.reason, /vp09/);
});

// ---------------------------------------------------------------------------------------------------------------
// mp4

test("progressive MP4 (faststart): box tree, sample tables, data offsets", () => {
  const written = [];
  const parts = M.muxMp4(tracks(), { write: (p) => written.push(p) });
  assert.equal(written.length, parts.length);
  const buf = concatBytes(parts);
  const top = boxes(buf);
  assert.deepEqual(top.map((b) => b.type), ["ftyp", "moov", "mdat"], "moov before mdat");
  const moov = top[1];
  const traks = all(moov.children, "trak");
  assert.equal(traks.length, 2);
  for (const t of traks) for (const path of ["mdia/minf/stbl/stsd", "mdia/minf/stbl/stts", "mdia/minf/stbl/stsz", "mdia/minf/stbl/stco", "mdia/minf/stbl/stsc"]) assert.ok(find(t.children, path), path);
  const vs = find(traks[0].children, "mdia/minf/stbl");
  const vt = sampleTable(buf, vs);
  const v = h264();
  assert.deepEqual(vt.sizes, v.map((c) => c.data.length));
  vt.samples.forEach((s, i) => assert.deepEqual(s, v[i].data, `video sample ${i}`));
  assert.deepEqual(vt.stts, [[10, 3600]], "25 fps at 90 kHz");
  assert.deepEqual(fullTable(buf, find(vs.children, "stss")), [1, 6]);
  assert.equal(find(vs.children, "ctts"), undefined);
  const stsd = find(vs.children, "stsd");
  assert.equal(String.fromCharCode(...buf.subarray(stsd.body + 12, stsd.body + 16)), "avc1");
  const s = new TextDecoder("latin1").decode(buf.subarray(stsd.body, stsd.end));
  assert.ok(s.includes("avcC"));
  const avcC = s.indexOf("avcC") + stsd.body + 4;
  assert.deepEqual(buf.subarray(avcC, avcC + AVCC.length), AVCC, "avcC is the encoder description");
  const as = find(traks[1].children, "mdia/minf/stbl");
  const at = sampleTable(buf, as);
  const a = aac();
  assert.equal(at.sizes.length, 20);
  at.samples.forEach((x, i) => assert.deepEqual(x, a[i].data, `audio sample ${i}`));
  assert.equal(find(as.children, "stss"), undefined, "audio: every sample syncs");
  assert.ok(new TextDecoder().decode(buf.subarray(as.start, as.end)).includes("esds"));
  // mdhd timescales and durations
  const mdhd = find(traks[0].children, "mdia/mdhd");
  assert.equal(u32(buf, mdhd.body + 12), 90000);
  assert.equal(u32(buf, mdhd.body + 16), 36000);
  const amdhd = find(traks[1].children, "mdia/mdhd");
  assert.equal(u32(buf, amdhd.body + 12), 48000);
  const mvhd = find(moov.children, "mvhd");
  assert.equal(u32(buf, mvhd.body + 12), 1000);
  assert.equal(u32(buf, mvhd.body + 16), 427, "longest track: 20 × 1024 / 48000 s");
  assert.equal(top[2].end, buf.length);
});

test("MP4 moov at the end, forced co64, B-frames (ctts + edit list), audio priming", () => {
  const end = concatBytes(M.muxMp4(tracks(), { faststart: false, co64: true }));
  const top = boxes(end);
  assert.deepEqual(top.map((b) => b.type), ["ftyp", "mdat", "moov"]);
  const st = sampleTable(end, find(all(top[2].children, "trak")[0].children, "mdia/minf/stbl"));
  assert.equal(st.co64, true);
  st.samples.forEach((s, i) => assert.deepEqual(s, h264()[i].data));
  // decode order I0 P3 B1 B2 (timestamps in presentation time)
  const bf = [0, 3, 1, 2].map((f, i) => ({ type: i ? "delta" : "key", timestamp: f * 40000, duration: 40000, data: bytes(10, f) }));
  const buf = concatBytes(M.muxMp4([{ kind: "video", codec: "h264", width: 64, height: 64, chunks: bf }, { kind: "audio", codec: "aac", sampleRate: 48000, channels: 2, primingSamples: 1024, chunks: aac(4) }]));
  const t = boxes(buf);
  const [vt, atr] = all(t[1].children, "trak");
  const ctts = fullTable(buf, find(vt.children, "mdia/minf/stbl/ctts"), 2);
  // dts = 0,1,2,3 frames shifted by 1: cts offsets 1,3,0,0 frames (3600 ticks each)
  assert.deepEqual(ctts, [[1, 3600], [1, 10800], [2, 0]]);
  const elst = find(vt.children, "edts").children.find((b) => b.type === "elst");
  assert.equal(u32(buf, elst.body + 4), 1);
  assert.equal(i32(buf, elst.body + 12), 3600, "edit skips the composition shift");
  const aelst = find(atr.children, "edts").children.find((b) => b.type === "elst");
  assert.equal(i32(buf, aelst.body + 12), 1024, "audio priming");
});

test("AV1, VP9 and Opus sample entries", () => {
  const buf = concatBytes(M.muxMp4([
    { kind: "video", codec: "av1", width: 64, height: 64, codecString: "av01.0.08M.10", chunks: h264(2) },
    { kind: "audio", codec: "opus", sampleRate: 48000, channels: 2, chunks: aac(2) },
  ]));
  const s = new TextDecoder("latin1").decode(buf);
  assert.ok(s.includes("av01") && s.includes("av1C") && s.includes("Opus") && s.includes("dOps"));
  const av1c = buf.subarray(s.indexOf("av1C") + 4);
  assert.equal(av1c[0], 0x81);
  assert.equal(av1c[1], 8, "profile 0, level 8");
  assert.equal(av1c[2] & 0x40, 0x40, "high bit depth for 10-bit");
  const dops = s.indexOf("dOps") + 4;
  assert.equal(buf[dops + 1], 2);
  assert.equal((buf[dops + 2] << 8) | buf[dops + 3], 312, "pre-skip, big-endian");
  const vp = concatBytes(M.muxMp4([{ kind: "video", codec: "vp9", width: 64, height: 64, codecString: "vp09.00.40.08", chunks: h264(2) }]));
  const vs = new TextDecoder("latin1").decode(vp);
  const at = vs.indexOf("vpcC") + 4;
  assert.deepEqual([...vp.subarray(at + 4, at + 7)], [0, 40, 0x82], "profile, level, depth 8 | 4:2:0");
  assert.throws(() => M.muxMp4([]), /no tracks/);
});

test("fragmented MP4: moov with mvex, moof/mdat per fragment, data offsets", () => {
  const v = h264(20);
  const buf = concatBytes(M.muxMp4([{ ...tracks()[0], chunks: v }, tracks()[1]], { fragmented: true, fragmentSec: 0.2 }));
  const top = boxes(buf);
  assert.deepEqual(top.slice(0, 2).map((b) => b.type), ["ftyp", "moov"]);
  assert.ok(find(top[1].children, "mvex"));
  assert.equal(all(find(top[1].children, "mvex").children, "trex").length, 2);
  const moofs = all(top, "moof");
  assert.equal(moofs.length, 4, "keyframes every 5 frames = 0.2 s");
  assert.equal(all(top, "mdat").length, moofs.length);
  let seen = 0, seq = 0;
  for (const moof of moofs) {
    assert.equal(u32(buf, find(moof.children, "mfhd").body + 4), ++seq);
    for (const traf of all(moof.children, "traf")) {
      const id = u32(buf, find(traf.children, "tfhd").body + 4);
      const trun = find(traf.children, "trun");
      const flags = u32(buf, trun.body) & 0xffffff;
      const n = u32(buf, trun.body + 4);
      const off = i32(buf, trun.body + 8);
      const stride = (flags & 0x800) ? 16 : 12;
      if (id !== 1) continue;
      let p = moof.start + off;
      for (let k = 0; k < n; k++) {
        const size = u32(buf, trun.body + 12 + k * stride + 4);
        const sflags = u32(buf, trun.body + 12 + k * stride + 8);
        assert.deepEqual(buf.subarray(p, p + size), v[seen].data, `fragment sample ${seen}`);
        assert.equal(sflags, seen % 5 === 0 ? 0x02000000 : 0x01010000);
        p += size; seen++;
      }
      assert.equal(k0(buf, traf), Math.round(v[seen - n].timestamp * 0.09));
    }
  }
  assert.equal(seen, 20);
  function k0(b, traf) { const t = find(traf.children, "tfdt"); return Number(new DataView(b.buffer, b.byteOffset).getBigUint64(t.body + 4)); }
});

test("fragment writer streams to a writer as fragments close", () => {
  const out = [];
  const fw = new M.Mp4FragmentWriter([{ kind: "video", codec: "h264", width: 64, height: 64 }], { fragmentSec: 0.2, write: (p) => out.push(p) });
  fw.setDescription(0, AVCC);
  const v = h264(10);
  for (let i = 0; i < 5; i++) fw.add(0, v[i]);
  assert.equal(out.length, 0, "nothing before the first cut");
  fw.add(0, v[5]);
  assert.ok(out.length >= 4, "header + first fragment written at the keyframe");
  for (let i = 6; i < 10; i++) fw.add(0, v[i]);
  assert.deepEqual(fw.finish(), []);
  const top = boxes(concatBytes(out));
  assert.deepEqual(top.map((b) => b.type), ["ftyp", "moov", "moof", "mdat", "moof", "mdat"]);
});

// ---------------------------------------------------------------------------------------------------------------
// queue

const deferred = () => { let resolve, reject; const promise = new Promise((a, b) => { resolve = a; reject = b; }); return { promise, resolve, reject }; };
const tick = () => new Promise((r) => setImmediate(r));
const preset = P.presetById("youtube-720p");

test("queue: one at a time, order, progress and ETA, done", async () => {
  let t = 0;
  const runs = new Map();
  const q = Q.createExportQueue({ now: () => t, run: (job, signal, onProgress) => { const d = deferred(); runs.set(job.name, { d, onProgress, signal }); return d.promise; } });
  const events = [];
  q.subscribe((jobs) => events.push(jobs.map((j) => j.status).join(",")));
  const a = q.add({ name: "A", sequenceId: "s", preset });
  q.add({ name: "B", sequenceId: "s", preset });
  q.add({ name: "C", sequenceId: "s", preset });
  assert.deepEqual(q.jobs().map((j) => j.status), ["running", "queued", "queued"]);
  q.reorder(q.jobs()[2].id, 1);
  assert.deepEqual(q.jobs().map((j) => j.name), ["A", "C", "B"]);
  q.reorder(a.id, 2);
  assert.equal(q.jobs()[0].name, "A", "a running job does not move");
  t = 10_000; runs.get("A").onProgress(0.25);
  assert.equal(q.get(a.id).eta, 30, "0.25 in 10 s → 30 s left");
  t = 20_000; runs.get("A").onProgress(0.75);
  // rate samples 0.025 then 0.05; average 0.025 + 0.3 × 0.025 = 0.0325 → 0.25 / 0.0325
  assert.ok(Math.abs(q.get(a.id).eta - 0.25 / 0.0325) < 1e-9);
  runs.get("A").d.resolve({ size: 1 });
  await tick();
  assert.equal(q.get(a.id).status, "done");
  assert.deepEqual(q.get(a.id).result, { size: 1 });
  assert.equal(q.jobs()[1].status, "running", "C runs next (reordered)");
  assert.ok(runs.has("C") && !runs.has("B"));
  assert.ok(events.length > 3);
  q.clearDone();
  assert.deepEqual(q.jobs().map((j) => j.name), ["C", "B"]);
});

test("queue: cancel, fail, retry, persistence, idle", async () => {
  const saved = [];
  const runs = [];
  const q = Q.createExportQueue({
    run: (job, signal) => { const d = deferred(); runs.push({ job, d, signal }); signal.addEventListener("abort", () => d.reject(new Error("aborted"))); return d.promise; },
    persist: { save: (jobs) => saved.push(jobs), load: () => [{ id: "old", name: "Old", sequenceId: "s", preset, status: "running", progress: 0.5, eta: 3 }] },
    concurrency: 1,
  });
  assert.equal(q.get("old").status, "running", "a job that was running restarts");
  assert.equal(q.get("old").progress, 0);
  const b = q.add({ name: "B", sequenceId: "s", preset });
  q.cancel(b.id);
  assert.equal(q.get(b.id).status, "canceled");
  q.cancel("old");
  assert.equal(runs[0].signal.aborted, true);
  assert.equal(q.get("old").status, "canceled");
  await tick();
  assert.equal(q.get("old").status, "canceled", "the aborted run's rejection does not turn it into failed");
  q.retry("old");
  assert.equal(q.get("old").status, "running");
  runs[1].d.reject(new Error("disk full"));
  await tick();
  assert.equal(q.get("old").status, "failed");
  assert.equal(q.get("old").error, "disk full");
  q.retry(b.id);
  assert.equal(q.get(b.id).status, "running");
  runs[2].d.resolve("ok");
  await q.idle();
  assert.equal(q.get(b.id).status, "done");
  assert.ok(saved.length > 4);
  assert.equal(saved[saved.length - 1].find((j) => j.id === b.id).status, "done");
  q.remove("old");
  assert.equal(q.get("old"), undefined);
  q.retry("nope"); q.cancel("nope"); q.reorder("nope", 0);
  const p = Q.createExportQueue({ autoStart: false, run: async () => 1 });
  p.add({ name: "X", sequenceId: "s", preset });
  assert.equal(p.jobs()[0].status, "queued");
  p.start();
  await p.idle();
  assert.equal(p.jobs()[0].status, "done");
  assert.equal(Q.etaFrom(0.5, 0), null);
});

// ---------------------------------------------------------------------------------------------------------------
// encode

function fakeEnv(log = []) {
  class Enc {
    constructor({ output, error }) { this.output = output; this.error = error; this.q = []; this.closed = false; this.n = 0; this.listeners = []; }
    get encodeQueueSize() { return this.q.length; }
    configure(c) { this.config = c; log.push(["configure", c.codec]); }
    encode(input, opts) {
      if (this.closed) throw new Error("closed");
      this.q.push([input.timestamp, opts?.keyFrame, input.numberOfFrames]);
      queueMicrotask(() => this.drain(1));
    }
    drain(k) {
      for (let i = 0; i < k && this.q.length; i++) {
        const [ts, key, nf] = this.q.shift();
        const isKey = nf !== undefined || !!key;
        const data = new Uint8Array([ts & 0xff, (ts >> 8) & 0xff, 1, 2]);
        const meta = this.n++ === 0 ? { decoderConfig: { description: new Uint8Array([9, 9, 9]) } } : undefined;
        this.output({ type: isKey ? "key" : "delta", timestamp: ts, duration: nf ? Math.round(nf * 1e6 / 48000) : 40000, byteLength: 4, copyTo: (d) => d.set(data) }, meta);
        for (const l of this.listeners.splice(0)) l();
      }
    }
    addEventListener(_t, fn) { this.listeners.push(fn); }
    async flush() { this.drain(Infinity); }
    close() { this.closed = true; log.push(["close"]); }
  }
  class Frame { constructor(src, init) { this.src = src; this.timestamp = init.timestamp; this.duration = init.duration; } close() { this.closedFrame = true; } }
  class Data { constructor(init) { Object.assign(this, init); } close() {} }
  return { VideoEncoder: Enc, AudioEncoder: Enc, VideoFrame: Frame, AudioData: Data };
}

test("splitSegments cuts on keyframe multiples", () => {
  assert.deepEqual(E.splitSegments(100, 3, 25), [{ from: 0, to: 50 }, { from: 50, to: 100 }]);
  assert.deepEqual(E.splitSegments(100, 4, 10), [{ from: 0, to: 30 }, { from: 30, to: 60 }, { from: 60, to: 90 }, { from: 90, to: 100 }]);
  assert.deepEqual(E.splitSegments(7, 1, 3), [{ from: 0, to: 7 }]);
  assert.deepEqual(E.splitSegments(0, 4, 3), []);
  for (const s of E.splitSegments(1000, 7, 48)) assert.equal(s.from % 48, 0);
});

test("exportSequence: single thread, keyframes, audio, MP4 out, progress", async () => {
  const log = [];
  const prog = [];
  const p = { ...P.presetById("youtube-720p"), video: { ...P.presetById("youtube-720p").video, fps: 25, keyframeSec: 0.2 } };
  const r = await E.exportSequence({
    preset: p, durationSec: 1, env: fakeEnv(log),
    frames: async (i) => ({ frame: i }),
    audio: async (from, to) => ({ sampleRate: 48000, numberOfChannels: 2, planar: [new Float32Array(Math.round((to - from) * 48000)), new Float32Array(Math.round((to - from) * 48000))] }),
    onProgress: (x) => prog.push(x.fraction),
    maxQueue: 2,
  });
  assert.equal(r.container, "mp4");
  assert.equal(r.mime, P.mimeFor(p));
  assert.equal(r.size, r.bytes.reduce((a, b) => a + b.length, 0));
  const buf = concatBytes(r.bytes);
  const top = boxes(buf);
  assert.deepEqual(top.map((b) => b.type), ["ftyp", "moov", "mdat"]);
  const [vt] = all(top[1].children, "trak");
  const st = sampleTable(buf, find(vt.children, "mdia/minf/stbl"));
  assert.equal(st.sizes.length, 25);
  assert.deepEqual(fullTable(buf, find(vt.children, "mdia/minf/stbl/stss")), [1, 6, 11, 16, 21]);
  assert.equal(prog[prog.length - 1], 1);
  assert.ok(prog.every((x, i) => i === 0 || x >= prog[i - 1]), "progress never goes back");
  assert.equal(log.filter((x) => x[0] === "close").length, 2, "both encoders closed");
});

// a minimal EBML reader to check the WebM that march/media-out/webm writes
function ebml(buf, start = 0, end = buf.length, depth = 0) {
  const out = [];
  let p = start;
  const vint = (keep) => {
    const b0 = buf[p];
    let len = 1;
    while (len <= 8 && !(b0 & (0x80 >> (len - 1)))) len++;
    let v = keep ? b0 : b0 & (0xff >> len);
    let allOnes = v === (0xff >> len);
    for (let i = 1; i < len; i++) { v = v * 256 + buf[p + i]; if (buf[p + i] !== 0xff) allOnes = false; }
    p += len;
    return { v, len, unknown: !keep && allOnes };
  };
  const MASTERS = new Set([0x18538067, 0x114d9b74, 0x4dbb, 0x1549a966, 0x1654ae6b, 0xae, 0xe0, 0xe1, 0x1f43b675, 0x1c53bb6b, 0xbb, 0xb7, 0x1a45dfa3]);
  while (p < end) {
    const at = p;
    const id = vint(true).v;
    const s = vint(false);
    const body = p;
    const size = s.unknown ? end - body : s.v;
    assert.ok(body + size <= end, `element ${id.toString(16)} fits`);
    const e = { id, at, body, size, end: body + size, unknown: s.unknown, children: [] };
    if (MASTERS.has(id) && depth < 8) e.children = ebml(buf, body, body + size, depth + 1);
    out.push(e);
    p = body + size;
  }
  assert.equal(p, end);
  return out;
}
const X = { EBML: 0x1a45dfa3, Segment: 0x18538067, Cluster: 0x1f43b675, Timestamp: 0xe7, SimpleBlock: 0xa3 };
const uint = (buf, e) => { let v = 0; for (let i = e.body; i < e.end; i++) v = v * 256 + buf[i]; return v; };

test("exportSequence: workers encode keyframe-aligned segments, chunks concatenated in order", async () => {
  const env = fakeEnv();
  const jobs = [];
  let terminated = 0;
  const factory = (index) => ({
    async encode(job, onProgress, signal) {
      jobs.push(job);
      // later segments finish first
      await new Promise((r) => setTimeout(r, (3 - index) * 5));
      return E.encodeSegment(job, async (i) => ({ i }), env, signal, onProgress);
    },
    terminate() { terminated++; },
  });
  const p = { ...P.withCodecs(P.presetById("youtube-720p"), "vp9", "opus"), audio: undefined };
  p.video = { ...p.video, fps: 10, keyframeSec: 1 };
  p.container = "webm";
  const r = await E.exportSequence({ preset: p, durationSec: 3, frames: async () => ({}), env, workers: 3, workerFactory: factory });
  assert.equal(jobs.length, 3);
  assert.deepEqual(jobs.map((j) => [j.from, j.to]).sort((a, b) => a[0] - b[0]), [[0, 10], [10, 20], [20, 30]]);
  assert.equal(terminated, 3);
  const buf = concatBytes(r.bytes);
  const seg = ebml(buf)[1];
  const times = [];
  for (const c of seg.children.filter((e) => e.id === X.Cluster)) {
    const base = uint(buf, c.children.find((e) => e.id === X.Timestamp));
    for (const b of c.children.filter((e) => e.id === X.SimpleBlock)) times.push(base + ((buf[b.body + 1] << 8) | buf[b.body + 2]));
  }
  assert.deepEqual(times, Array.from({ length: 30 }, (_, i) => i * 100), "frames in order across segments");
  assert.equal(r.container, "webm");
});

test("exportSequence: abort stops the encoders and the workers", async () => {
  const abort = new AbortController();
  const log = [];
  const env = fakeEnv(log);
  const p = P.presetById("youtube-720p");
  const single = E.exportSequence({ preset: p, durationSec: 10, env, signal: abort.signal, frames: async (i) => { if (i === 3) abort.abort(); return {}; } });
  await assert.rejects(single, { name: "AbortError" });
  assert.ok(log.some((x) => x[0] === "close"));
  const ac2 = new AbortController();
  let terminated = 0;
  const factory = () => ({
    encode: (job, onProgress, signal) => new Promise((_r, reject) => signal.addEventListener("abort", () => reject(new Error("stopped")))),
    terminate() { terminated++; },
  });
  assert.equal(E.splitSegments(16 * 30, 4, 60).length, 4);
  const multi = E.exportSequence({ preset: p, durationSec: 16, env, signal: ac2.signal, frames: async () => ({}), workers: 4, workerFactory: factory });
  setTimeout(() => ac2.abort(), 5);
  await assert.rejects(multi, { name: "AbortError" });
  assert.equal(terminated, 4);
  const pre = new AbortController(); pre.abort();
  await assert.rejects(E.exportSequence({ preset: p, durationSec: 1, env, signal: pre.signal, frames: async () => ({}) }), { name: "AbortError" });
  await assert.rejects(E.exportSequence({ preset: p, durationSec: 1, env: {}, frames: async () => ({}) }), { name: "NotSupportedError" });
  const failing = () => ({ encode: async () => { throw new Error("gpu lost"); } });
  await assert.rejects(E.exportSequence({ preset: p, durationSec: 4, env, frames: async () => ({}), workers: 2, workerFactory: failing }), /gpu lost/);
});

test("postMessageWorker ↔ serveSegments over a MessageChannel", async () => {
  const { port1, port2 } = new MessageChannel();
  port1.start(); port2.start();
  E.serveSegments(port2, async (i) => ({ i }), fakeEnv());
  const w = E.postMessageWorker(port1);
  const done = [];
  const cfg = P.videoEncoderConfig(P.presetById("youtube-720p"));
  const r = await w.encode({ index: 2, from: 10, to: 15, fps: 25, keyEvery: 5, config: cfg }, (n) => done.push(n), new AbortController().signal);
  assert.equal(r.index, 2);
  assert.equal(r.chunks.length, 5);
  assert.equal(r.chunks[0].type, "key");
  assert.equal(r.chunks[0].timestamp, 400000);
  assert.deepEqual([...r.description], [9, 9, 9]);
  assert.equal(done[done.length - 1], 5);
  port1.close(); port2.close();
});
