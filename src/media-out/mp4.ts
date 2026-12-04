// MP4 muxer (march/media-out/mp4): ISO-BMFF from encoded chunks, written by hand. Progressive (moov at the
// start with `faststart`, or at the end) and fragmented (moov + moof/mdat per fragment, streamable). H.264 (avcC),
// AV1 (av1C), VP9 (vpcC), AAC (esds) and Opus (dOps); stts/ctts/stss/stsz/stsc/stco (co64 past 4 GB); edit lists for
// audio priming, B-frame composition offsets and tracks that start late.
//
// Pseudocode (semantic-map vocabulary):
//   READ prop tracks|chunks|faststart|fragmented|write
//   DERIVE decode times (sorted presentation times) → composition offsets (ctts / trun cts)
//   DERIVE chunks (≈0.5 s per track, interleaved by time) → stsc, stco|co64
//   DERIVE moov (size first, offsets after: faststart puts it before mdat)
//   DERIVE fragments (cut at a video keyframe after fragmentSec) → moof + mdat
//   EMIT parts (Uint8Array[], or each part to write() as it is ready)
// The byte writer below is this muxer's own (march/media-out/webm writes EBML its own way).
import { clamp } from "../core/util.ts";
const TWO32 = 0x1_0000_0000;

/** A growable big-endian byte buffer. */
class ByteWriter {
  buf: Uint8Array;
  n = 0;
  constructor(size = 256) { this.buf = new Uint8Array(size); }
  need(k: number): void {
    if (this.n + k <= this.buf.length) return;
    let len = this.buf.length * 2;
    while (len < this.n + k) len *= 2;
    const b = new Uint8Array(len);
    b.set(this.buf.subarray(0, this.n));
    this.buf = b;
  }
  u8(v: number): this { this.need(1); this.buf[this.n++] = v & 0xff; return this; }
  u16(v: number): this { this.need(2); const b = this.buf; b[this.n++] = (v >>> 8) & 0xff; b[this.n++] = v & 0xff; return this; }
  u24(v: number): this { this.u8(v >>> 16); return this.u16(v & 0xffff); }
  u32(v: number): this { this.need(4); this.set32(this.n, v); this.n += 4; return this; }
  i16(v: number): this { return this.u16(v < 0 ? v + 0x10000 : v); }
  i32(v: number): this { return this.u32(v < 0 ? v + TWO32 : v); }
  u64(v: number): this { const x = Math.max(0, Math.floor(v)); this.u32(Math.floor(x / TWO32)); return this.u32(x % TWO32); }
  f64(v: number): this { this.need(8); new DataView(this.buf.buffer, this.buf.byteOffset + this.n, 8).setFloat64(0, v); this.n += 8; return this; }
  f32(v: number): this { this.need(4); new DataView(this.buf.buffer, this.buf.byteOffset + this.n, 4).setFloat32(0, v); this.n += 4; return this; }
  /** ASCII text (four-character codes, codec ids). */
  str(s: string): this { this.need(s.length); for (let i = 0; i < s.length; i++) this.buf[this.n++] = s.charCodeAt(i) & 0xff; return this; }
  bytes(a: Uint8Array): this { this.need(a.length); this.buf.set(a, this.n); this.n += a.length; return this; }
  zeros(k: number): this { this.need(k); this.buf.fill(0, this.n, this.n + k); this.n += k; return this; }
  set32(at: number, v: number): void {
    const b = this.buf;
    b[at] = (v >>> 24) & 0xff; b[at + 1] = (v >>> 16) & 0xff; b[at + 2] = (v >>> 8) & 0xff; b[at + 3] = v & 0xff;
  }
  /** An ISO-BMFF box: 32-bit size (patched), type, body. */
  box(type: string, body: () => void): this {
    const at = this.n;
    this.u32(0).str(type);
    body();
    this.set32(at, this.n - at);
    return this;
  }
  /** A full box: box + version (8) + flags (24). */
  full(type: string, version: number, flags: number, body: () => void): this {
    return this.box(type, () => { this.u8(version).u24(flags); body(); });
  }
  /** The written bytes (a copy, so the writer can be reused). */
  done(): Uint8Array { return this.buf.slice(0, this.n); }
}

/** Concatenates parts into one array. */
export function concatBytes(parts: readonly Uint8Array[]): Uint8Array {
  let len = 0;
  for (const p of parts) len += p.length;
  const out = new Uint8Array(len);
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

/** One encoded chunk, as WebCodecs gives it (timestamps in microseconds). */
export interface EncodedChunk {
  type: "key" | "delta";
  /** Presentation time, µs. */
  timestamp: number;
  /** µs. */
  duration: number;
  data: Uint8Array;
}

export interface Mp4VideoTrack {
  kind: "video";
  codec: "h264" | "av1" | "vp9";
  width: number;
  height: number;
  /** `decoderConfig.description` from the encoder (avcC record for H.264, av1C for AV1). */
  description?: Uint8Array | undefined;
  /** Full codec string (avc1.640028, av01.0.08M.08, vp09.00.40.08) for the config boxes when no description. */
  codecString?: string | undefined;
  /** Media timescale (default 90000). */
  timescale?: number | undefined;
}

export interface Mp4AudioTrack {
  kind: "audio";
  codec: "aac" | "opus";
  sampleRate: number;
  channels: number;
  /** AudioSpecificConfig for AAC; OpusHead for Opus. */
  description?: Uint8Array | undefined;
  /** Samples the decoder drops at the start (AAC priming; Opus pre-skip is read from the OpusHead). */
  primingSamples?: number | undefined;
  bitrate?: number | undefined;
  /** Media timescale (default: the sample rate). */
  timescale?: number | undefined;
}

export type Mp4TrackConfig = Mp4VideoTrack | Mp4AudioTrack;
export type Mp4Input = Mp4TrackConfig & { chunks: readonly EncodedChunk[] };

/** Anything with write(chunk): a FileSystemWritableFileStream, a stream writer, an array collector. */
export type PartWriter = (part: Uint8Array) => unknown;

export interface Mp4Options {
  /** moof/mdat fragments instead of one moov with full tables. */
  fragmented?: boolean | undefined;
  /** Progressive only: moov before mdat (default true). */
  faststart?: boolean | undefined;
  /** Seconds per fragment (default 2); cut at the next video keyframe. */
  fragmentSec?: number | undefined;
  /** Seconds per interleaved chunk in progressive files (default 0.5). */
  chunkSec?: number | undefined;
  /** Force 64-bit chunk offsets (automatic past 4 GB). */
  co64?: boolean | undefined;
  /** Receives each part as it is ready (streaming). */
  write?: PartWriter | undefined;
}

const MOVIE_TS = 1000;
const U32 = 0xffffffff;
const SYNC = 0x02000000;
const NON_SYNC = 0x01010000;
const ticks = (us: number, ts: number): number => Math.round((us * ts) / 1e6);
const timescaleOf = (t: Mp4TrackConfig): number =>
  t.timescale && t.timescale > 0 ? Math.round(t.timescale) : t.kind === "video" ? 90000 : Math.round(t.sampleRate) || 48000;

// ---------------------------------------------------------------------------------------------------------------
// Codec configuration boxes

function descriptor(tag: number, body: readonly number[]): number[] {
  const n = body.length;
  const len = n < 0x80 ? [n] : [0x80 | ((n >> 21) & 0x7f), 0x80 | ((n >> 14) & 0x7f), 0x80 | ((n >> 7) & 0x7f), n & 0x7f];
  return [tag, ...len, ...body];
}

const AAC_RATES = [96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000, 7350];

/** A two-byte AAC-LC AudioSpecificConfig. */
export function aacConfig(sampleRate: number, channels: number): Uint8Array {
  let f = AAC_RATES.indexOf(sampleRate);
  if (f < 0) f = 3;
  const ch = clamp(channels | 0, 1, 7);
  return new Uint8Array([(2 << 3) | (f >> 1), ((f & 1) << 7) | (ch << 3)]);
}

function writeEsds(w: ByteWriter, t: Mp4AudioTrack): void {
  const asc = t.description && t.description.length ? t.description : aacConfig(t.sampleRate, t.channels);
  const br = Math.max(0, Math.round(t.bitrate ?? 0));
  const u32 = (v: number) => [(v >>> 24) & 0xff, (v >>> 16) & 0xff, (v >>> 8) & 0xff, v & 0xff];
  const dcd = descriptor(4, [0x40, 0x15, 0, 0, 0, ...u32(br), ...u32(br), ...descriptor(5, [...asc])]);
  const es = descriptor(3, [0, 1, 0, ...dcd, ...descriptor(6, [2])]);
  w.full("esds", 0, 0, () => { w.bytes(new Uint8Array(es)); });
}

interface OpusInfo { channels: number; preSkip: number; rate: number; gain: number; family: number; mapping: Uint8Array }

/** Reads an OpusHead (little-endian), or the defaults when there is none. */
export function opusInfo(t: Mp4AudioTrack): OpusInfo {
  const d = t.description;
  if (d && d.length >= 19 && String.fromCharCode(...d.subarray(0, 8)) === "OpusHead") {
    const channels = d[9] ?? t.channels;
    const family = d[18] ?? 0;
    return {
      channels, family,
      preSkip: (d[10] ?? 0) | ((d[11] ?? 0) << 8),
      rate: ((d[12] ?? 0) | ((d[13] ?? 0) << 8) | ((d[14] ?? 0) << 16) | ((d[15] ?? 0) << 24)) >>> 0,
      gain: (((d[16] ?? 0) | ((d[17] ?? 0) << 8)) << 16) >> 16,
      mapping: family !== 0 ? d.slice(19, 21 + channels) : new Uint8Array(0),
    };
  }
  return { channels: t.channels, preSkip: 312, rate: t.sampleRate, gain: 0, family: 0, mapping: new Uint8Array(0) };
}

function writeDops(w: ByteWriter, t: Mp4AudioTrack): void {
  const o = opusInfo(t);
  w.box("dOps", () => {
    w.u8(0).u8(o.channels).u16(o.preSkip).u32(o.rate).i16(o.gain).u8(o.family);
    if (o.family !== 0) w.bytes(o.mapping);
  });
}

const parts = (s: string | undefined, prefix: string): string[] | null =>
  s && s.startsWith(prefix) ? s.slice(prefix.length).split(".") : null;

function writeAvcC(w: ByteWriter, t: Mp4VideoTrack): void {
  w.box("avcC", () => {
    if (t.description && t.description.length) { w.bytes(t.description); return; }
    // No encoder record: a structural record from the codec string (no SPS/PPS; players need the real one).
    const h = /^avc[13]\.([0-9a-f]{6})$/i.exec(t.codecString ?? "")?.[1] ?? "640028";
    w.u8(1).u8(parseInt(h.slice(0, 2), 16)).u8(parseInt(h.slice(2, 4), 16)).u8(parseInt(h.slice(4, 6), 16)).u8(0xff).u8(0xe0).u8(0);
  });
}

/** The AV1CodecConfigurationRecord (av1C payload): the encoder's record, or one built from the codec string with the
 *  description (if any) as its config OBUs. Shared by MP4 (av1C) and WebM (CodecPrivate). */
export function av1ConfigRecord(codecString: string | undefined, description?: Uint8Array | undefined): Uint8Array {
  const d = description;
  if (d && d.length >= 4 && (d[0] ?? 0) === 0x81) return d;
  const p = parts(codecString, "av01.") ?? ["0", "08M", "08"];
  const profile = parseInt(p[0] ?? "0", 10) & 7;
  const level = parseInt(p[1] ?? "08", 10) & 31;
  const tier = (p[1] ?? "").endsWith("H") ? 1 : 0;
  const depth = parseInt(p[2] ?? "08", 10);
  const mono = p[3] === "1" ? 1 : 0;
  const w = new ByteWriter(16);
  w.u8(0x81).u8((profile << 5) | level)
    .u8((tier << 7) | ((depth > 8 ? 1 : 0) << 6) | ((depth === 12 ? 1 : 0) << 5) | (mono << 4) | (1 << 3) | (1 << 2)).u8(0);
  if (d && d.length) w.bytes(d);
  return w.done();
}

function writeAv1C(w: ByteWriter, t: Mp4VideoTrack): void {
  w.box("av1C", () => { w.bytes(av1ConfigRecord(t.codecString, t.description)); });
}

function writeVpcC(w: ByteWriter, t: Mp4VideoTrack): void {
  const p = parts(t.codecString, "vp09.") ?? ["00", "40", "08"];
  const n = (i: number, d: number) => { const v = parseInt(p[i] ?? "", 10); return Number.isFinite(v) ? v : d; };
  w.full("vpcC", 1, 0, () => {
    w.u8(n(0, 0)).u8(n(1, 40)).u8((n(2, 8) << 4) | (n(3, 1) << 1) | (n(7, 0) & 1)).u8(n(4, 1)).u8(n(5, 1)).u8(n(6, 1)).u16(0);
  });
}

function writeSampleEntry(w: ByteWriter, t: Mp4TrackConfig): void {
  if (t.kind === "video") {
    w.box(t.codec === "h264" ? "avc1" : t.codec === "av1" ? "av01" : "vp09", () => {
      w.zeros(6).u16(1).u16(0).u16(0).zeros(12)
        .u16(t.width).u16(t.height).u32(0x00480000).u32(0x00480000).u32(0).u16(1)
        .zeros(32).u16(0x18).i16(-1);
      if (t.codec === "h264") writeAvcC(w, t);
      else if (t.codec === "av1") writeAv1C(w, t);
      else writeVpcC(w, t);
      // BT.709, limited range: what browsers assume for SDR.
      w.box("colr", () => { w.str("nclx").u16(1).u16(1).u16(1).u8(0); });
      w.box("pasp", () => { w.u32(1).u32(1); });
    });
    return;
  }
  const opus = t.codec === "opus";
  w.box(opus ? "Opus" : "mp4a", () => {
    w.zeros(6).u16(1).zeros(8).u16(t.channels).u16(16).u16(0).u16(0)
      .u32((opus ? 48000 : Math.min(65535, Math.round(t.sampleRate))) * 65536);
    if (opus) writeDops(w, t); else writeEsds(w, t);
  });
}

// ---------------------------------------------------------------------------------------------------------------
// Sample tables

interface Table {
  ts: number;
  sizes: number[];
  /** Per-sample decode duration (ticks). */
  durations: number[];
  /** Per-sample composition offset (ticks), null when all are zero. */
  ctts: number[] | null;
  /** 1-based sync sample numbers, null when every sample is a sync sample. */
  sync: number[] | null;
  /** Decode time of each sample from 0 (ticks). */
  dts: number[];
  mediaDuration: number;
  /** Edit list media_time (ticks): composition shift + priming. */
  mediaTime: number;
  /** Empty edit before the track (movie timescale). */
  delay: number;
}

function buildTable(t: Mp4Input): Table {
  const ts = timescaleOf(t);
  const c = t.chunks;
  const n = c.length;
  const pts = c.map((x) => ticks(x.timestamp, ts));
  const sortedPts = [...pts].sort((a, b) => a - b);
  let shift = 0;
  for (let i = 0; i < n; i++) shift = Math.max(shift, (sortedPts[i] ?? 0) - (pts[i] ?? 0));
  const first = sortedPts[0] ?? 0;
  const dts = sortedPts.map((d) => d - first);
  const durations: number[] = new Array(n);
  for (let i = 0; i < n; i++) {
    const next = dts[i + 1];
    const own = Math.max(0, ticks(c[i]?.duration ?? 0, ts));
    durations[i] = next !== undefined ? Math.max(0, next - (dts[i] ?? 0)) : own || (i > 0 ? durations[i - 1] ?? 0 : 0);
  }
  let anyCtts = false;
  const ctts = pts.map((p, i) => { const v = p - (sortedPts[i] ?? 0) + shift; if (v) anyCtts = true; return v; });
  const sync: number[] = [];
  let allSync = true;
  for (let i = 0; i < n; i++) { if (t.kind === "audio" || c[i]?.type === "key") sync.push(i + 1); else allSync = false; }
  const mediaDuration = durations.reduce((a, b) => a + b, 0);
  const priming = t.kind === "audio" ? Math.round(t.codec === "opus" && t.primingSamples === undefined ? opusInfo(t).preSkip : t.primingSamples ?? 0) : 0;
  const lead = first < 0 ? -first : 0;
  const mediaTime = shift + priming * (ts / (t.kind === "audio" ? (t.codec === "opus" ? 48000 : t.sampleRate) : ts)) + lead;
  return {
    ts, sizes: c.map((x) => x.data.length), durations, ctts: anyCtts ? ctts : null, sync: allSync ? null : sync, dts,
    mediaDuration, mediaTime: Math.round(mediaTime), delay: first > 0 ? Math.round((first / ts) * MOVIE_TS) : 0,
  };
}

const presentation = (tb: Table): number => Math.max(0, Math.round(((tb.mediaDuration - tb.mediaTime) / tb.ts) * MOVIE_TS));

function rle(values: readonly number[]): [number, number][] {
  const out: [number, number][] = [];
  for (const v of values) {
    const last = out[out.length - 1];
    if (last && last[1] === v) last[0]++; else out.push([1, v]);
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------------------
// Common boxes

const MATRIX = [0x00010000, 0, 0, 0, 0x00010000, 0, 0, 0, 0x40000000];

function writeMvhd(w: ByteWriter, duration: number, nextTrack: number): void {
  const v1 = duration > U32;
  w.full("mvhd", v1 ? 1 : 0, 0, () => {
    if (v1) w.u64(0).u64(0).u32(MOVIE_TS).u64(duration); else w.u32(0).u32(0).u32(MOVIE_TS).u32(duration);
    w.u32(0x00010000).u16(0x0100).zeros(10);
    for (const m of MATRIX) w.u32(m);
    w.zeros(24).u32(nextTrack);
  });
}

function writeTkhd(w: ByteWriter, t: Mp4TrackConfig, id: number, duration: number): void {
  const v1 = duration > U32;
  w.full("tkhd", v1 ? 1 : 0, 3, () => {
    if (v1) w.u64(0).u64(0).u32(id).u32(0).u64(duration); else w.u32(0).u32(0).u32(id).u32(0).u32(duration);
    w.zeros(8).u16(0).u16(t.kind === "audio" ? 1 : 0).u16(t.kind === "audio" ? 0x0100 : 0).u16(0);
    for (const m of MATRIX) w.u32(m);
    w.u32(t.kind === "video" ? t.width * 65536 : 0).u32(t.kind === "video" ? t.height * 65536 : 0);
  });
}

function writeEdts(w: ByteWriter, delay: number, mediaTime: number, duration: number): void {
  if (!delay && !mediaTime) return;
  const v1 = duration > U32 || mediaTime > 0x7fffffff;
  const entry = (d: number, m: number) => {
    if (v1) w.u64(d).u32(m < 0 ? U32 : Math.floor(m / 0x100000000)).u32(m < 0 ? U32 : m % 0x100000000);
    else w.u32(d).i32(m);
    w.u16(1).u16(0);
  };
  w.box("edts", () => {
    w.full("elst", v1 ? 1 : 0, 0, () => {
      w.u32(delay ? 2 : 1);
      if (delay) entry(delay, -1);
      entry(duration, mediaTime);
    });
  });
}

function writeMdhdHdlr(w: ByteWriter, t: Mp4TrackConfig, ts: number, duration: number): void {
  const v1 = duration > U32;
  w.full("mdhd", v1 ? 1 : 0, 0, () => {
    if (v1) w.u64(0).u64(0).u32(ts).u64(duration); else w.u32(0).u32(0).u32(ts).u32(duration);
    w.u16(0x55c4).u16(0); // "und"
  });
  const video = t.kind === "video";
  w.full("hdlr", 0, 0, () => { w.u32(0).str(video ? "vide" : "soun").zeros(12).str(video ? "VideoHandler" : "SoundHandler").u8(0); });
}

function writeMinfHead(w: ByteWriter, t: Mp4TrackConfig): void {
  if (t.kind === "video") w.full("vmhd", 0, 1, () => { w.u16(0).zeros(6); });
  else w.full("smhd", 0, 0, () => { w.u16(0).u16(0); });
  w.box("dinf", () => { w.full("dref", 0, 0, () => { w.u32(1).full("url ", 0, 1, () => {}); }); });
}

function writeStsd(w: ByteWriter, t: Mp4TrackConfig): void {
  w.full("stsd", 0, 0, () => { w.u32(1); writeSampleEntry(w, t); });
}

// ---------------------------------------------------------------------------------------------------------------
// Progressive

interface Chunk { track: number; first: number; count: number; time: number; bytes: number }

function planChunks(inputs: readonly Mp4Input[], tables: readonly Table[], chunkSec: number): Chunk[] {
  const all: Chunk[] = [];
  inputs.forEach((t, ti) => {
    const tb = tables[ti] as Table;
    const limit = Math.max(1, Math.round(chunkSec * tb.ts));
    let cur: Chunk | null = null;
    for (let i = 0; i < t.chunks.length; i++) {
      const d = tb.dts[i] ?? 0;
      if (!cur || d - (tb.dts[cur.first] ?? 0) >= limit) {
        cur = { track: ti, first: i, count: 0, time: d / tb.ts + tb.delay / MOVIE_TS, bytes: 0 };
        all.push(cur);
      }
      cur.count++;
      cur.bytes += tb.sizes[i] ?? 0;
    }
  });
  return all.sort((a, b) => a.time - b.time || a.track - b.track);
}

function writeStbl(w: ByteWriter, t: Mp4TrackConfig, tb: Table, chunks: readonly Chunk[], offsets: readonly number[], co64: boolean): void {
  w.box("stbl", () => {
    writeStsd(w, t);
    const stts = rle(tb.durations);
    w.full("stts", 0, 0, () => { w.u32(stts.length); for (const [n, d] of stts) w.u32(n).u32(d); });
    if (tb.ctts) {
      const ctts = rle(tb.ctts);
      w.full("ctts", 0, 0, () => { w.u32(ctts.length); for (const [n, d] of ctts) w.u32(n).u32(d); });
    }
    if (tb.sync) { const s = tb.sync; w.full("stss", 0, 0, () => { w.u32(s.length); for (const x of s) w.u32(x); }); }
    const stsc: [number, number][] = [];
    chunks.forEach((c, i) => { const last = stsc[stsc.length - 1]; if (!last || last[1] !== c.count) stsc.push([i + 1, c.count]); });
    w.full("stsc", 0, 0, () => { w.u32(stsc.length); for (const [f, n] of stsc) w.u32(f).u32(n).u32(1); });
    const same = tb.sizes.length > 0 && tb.sizes.every((s) => s === tb.sizes[0]);
    w.full("stsz", 0, 0, () => {
      if (same) w.u32(tb.sizes[0] ?? 0).u32(tb.sizes.length);
      else { w.u32(0).u32(tb.sizes.length); for (const s of tb.sizes) w.u32(s); }
    });
    if (co64) w.full("co64", 0, 0, () => { w.u32(offsets.length); for (const o of offsets) w.u64(o); });
    else w.full("stco", 0, 0, () => { w.u32(offsets.length); for (const o of offsets) w.u32(o); });
  });
}

function buildMoov(inputs: readonly Mp4Input[], tables: readonly Table[], chunks: readonly Chunk[], base: number, co64: boolean): Uint8Array {
  const offsets: number[][] = inputs.map(() => []);
  let pos = base;
  for (const c of chunks) { (offsets[c.track] as number[]).push(pos); pos += c.bytes; }
  const w = new ByteWriter(4096);
  const dur = Math.max(0, ...tables.map((tb) => tb.delay + presentation(tb)));
  w.box("moov", () => {
    writeMvhd(w, dur, inputs.length + 1);
    inputs.forEach((t, i) => {
      const tb = tables[i] as Table;
      const pres = presentation(tb);
      w.box("trak", () => {
        writeTkhd(w, t, i + 1, tb.delay + pres);
        writeEdts(w, tb.delay, tb.mediaTime, pres);
        w.box("mdia", () => {
          writeMdhdHdlr(w, t, tb.ts, tb.mediaDuration);
          w.box("minf", () => {
            writeMinfHead(w, t);
            writeStbl(w, t, tb, chunks.filter((c) => c.track === i), offsets[i] as number[], co64);
          });
        });
      });
    });
  });
  return w.done();
}

function ftyp(inputs: readonly Mp4TrackConfig[], fragmented: boolean): Uint8Array {
  const brands = fragmented ? ["iso5", "iso6", "mp41"] : ["isom", "iso2", "mp41"];
  for (const t of inputs) {
    if (t.kind === "video" && t.codec === "h264" && !brands.includes("avc1")) brands.push("avc1");
    if (t.kind === "video" && t.codec === "av1" && !brands.includes("av01")) brands.push("av01");
  }
  const w = new ByteWriter(64);
  w.box("ftyp", () => { w.str(fragmented ? "iso5" : "isom").u32(0x200); for (const b of brands) w.str(b); });
  return w.done();
}

function mdatHeader(payload: number): Uint8Array {
  const w = new ByteWriter(16);
  if (payload + 8 > U32) w.u32(1).str("mdat").u64(payload + 16); else w.u32(payload + 8).str("mdat");
  return w.done();
}

/**
 * Muxes encoded tracks into an MP4 file. Progressive by default (moov first: `faststart`), or fragmented. Returns the
 * file as parts in order (and passes each to `write` when given). The input chunk data is not copied.
 */
export function muxMp4(inputs: readonly Mp4Input[], o: Mp4Options = {}): Uint8Array[] {
  if (!inputs.length) throw new Error("muxMp4: no tracks");
  const out: Uint8Array[] = [];
  const emit = (p: Uint8Array) => { out.push(p); o.write?.(p); };
  if (o.fragmented) {
    const fw = new Mp4FragmentWriter(inputs, { fragmentSec: o.fragmentSec, write: emit });
    // Merge the tracks by time, keeping each track's decode order (a sort by timestamp would reorder B-frames).
    const queues = inputs.map((t) => [...t.chunks]);
    const heads = inputs.map(() => 0);
    for (;;) {
      let best = -1;
      for (let i = 0; i < queues.length; i++) {
        const c = (queues[i] as EncodedChunk[])[heads[i] as number];
        const b = best >= 0 ? (queues[best] as EncodedChunk[])[heads[best] as number] : undefined;
        if (c && (!b || c.timestamp < b.timestamp)) best = i;
      }
      if (best < 0) break;
      fw.add(best, (queues[best] as EncodedChunk[])[heads[best] as number] as EncodedChunk);
      heads[best] = (heads[best] as number) + 1;
    }
    fw.finish();
    return out;
  }
  const tables = inputs.map(buildTable);
  const chunks = planChunks(inputs, tables, o.chunkSec ?? 0.5);
  const payload = chunks.reduce((a, c) => a + c.bytes, 0);
  const head = ftyp(inputs, false);
  const mh = mdatHeader(payload);
  const faststart = o.faststart !== false;
  let co64 = !!o.co64;
  let moov = buildMoov(inputs, tables, chunks, 0, co64);
  if (!co64 && head.length + moov.length + mh.length + payload > U32) { co64 = true; moov = buildMoov(inputs, tables, chunks, 0, co64); }
  const base = head.length + (faststart ? moov.length : 0) + mh.length;
  moov = buildMoov(inputs, tables, chunks, base, co64);
  emit(head);
  if (faststart) emit(moov);
  emit(mh);
  for (const c of chunks) {
    const src = (inputs[c.track] as Mp4Input).chunks;
    for (let i = c.first; i < c.first + c.count; i++) emit((src[i] as EncodedChunk).data);
  }
  if (!faststart) emit(moov);
  return out;
}

// ---------------------------------------------------------------------------------------------------------------
// Fragmented (streaming)

export interface FragmentWriterOptions {
  fragmentSec?: number | undefined;
  write?: PartWriter | undefined;
}

/**
 * Streaming fragmented MP4: add chunks as the encoder emits them (decode order per track); a fragment is written
 * when a video keyframe arrives after `fragmentSec` (audio-only: every `fragmentSec`). The header goes out with the
 * first fragment, so descriptions may be set until then.
 */
export class Mp4FragmentWriter {
  /** The tracks being written (their configs, without chunks). */
  readonly tracks: Mp4TrackConfig[];
  private pending: EncodedChunk[][];
  private parts: Uint8Array[] = [];
  private seq = 0;
  private started = false;
  private readonly sec: number;
  private readonly out: PartWriter | undefined;
  private readonly videoIndex: number;
  private readonly lastEnd: number[];

  constructor(tracks: readonly Mp4TrackConfig[], o: FragmentWriterOptions = {}) {
    if (!tracks.length) throw new Error("Mp4FragmentWriter: no tracks");
    this.tracks = tracks.map((t) => {
      const { chunks: _c, ...cfg } = t as Mp4Input;
      return cfg as Mp4TrackConfig;
    });
    this.pending = tracks.map(() => []);
    this.sec = o.fragmentSec && o.fragmentSec > 0 ? o.fragmentSec : 2;
    this.out = o.write;
    this.videoIndex = tracks.findIndex((t) => t.kind === "video");
    this.lastEnd = tracks.map(() => 0);
  }

  /** Sets a track's decoder description (before the first fragment is written). */
  setDescription(track: number, description: Uint8Array): void {
    const t = this.tracks[track];
    if (t && !this.started) this.tracks[track] = { ...t, description };
  }

  /** Adds an encoded chunk to a track; a fragment is written once the next video keyframe closes it. */
  add(track: number, chunk: EncodedChunk): void {
    const q = this.pending[track];
    if (!q) return;
    const lead = this.videoIndex >= 0 ? this.videoIndex : 0;
    if (track === lead) {
      const first = q[0];
      const cut = this.videoIndex >= 0 ? chunk.type === "key" : true;
      if (first && cut && chunk.timestamp - first.timestamp >= this.sec * 1e6) this.flush();
    }
    (this.pending[track] as EncodedChunk[]).push(chunk);
  }

  private emit(p: Uint8Array): void { if (this.out) this.out(p); else this.parts.push(p); }

  private header(): void {
    this.started = true;
    this.emit(ftyp(this.tracks, true));
    const w = new ByteWriter(2048);
    w.box("moov", () => {
      writeMvhd(w, 0, this.tracks.length + 1);
      this.tracks.forEach((t, i) => {
        w.box("trak", () => {
          writeTkhd(w, t, i + 1, 0);
          const ts = timescaleOf(t);
          const priming = t.kind === "audio" ? (t.codec === "opus" && t.primingSamples === undefined ? opusInfo(t).preSkip : t.primingSamples ?? 0) : 0;
          if (priming > 0) writeEdts(w, 0, Math.round((priming * ts) / (t.kind === "audio" && t.codec === "opus" ? 48000 : ts)), 0);
          w.box("mdia", () => {
            writeMdhdHdlr(w, t, ts, 0);
            w.box("minf", () => {
              writeMinfHead(w, t);
              w.box("stbl", () => {
                writeStsd(w, t);
                w.full("stts", 0, 0, () => { w.u32(0); });
                w.full("stsc", 0, 0, () => { w.u32(0); });
                w.full("stsz", 0, 0, () => { w.u32(0).u32(0); });
                w.full("stco", 0, 0, () => { w.u32(0); });
              });
            });
          });
        });
      });
      w.box("mvex", () => {
        this.tracks.forEach((_t, i) => { w.full("trex", 0, 0, () => { w.u32(i + 1).u32(1).u32(0).u32(0).u32(0); }); });
      });
    });
    this.emit(w.done());
  }

  /** Writes the pending chunks as one fragment (moof + mdat). */
  flush(): void {
    if (this.pending.every((q) => !q.length)) return;
    if (!this.started) this.header();
    this.seq++;
    const w = new ByteWriter(1024);
    const patches: [number, number][] = [];
    let dataBytes = 0;
    const order: number[] = [];
    w.box("moof", () => {
      w.full("mfhd", 0, 0, () => { w.u32(this.seq); });
      this.pending.forEach((q, ti) => {
        if (!q.length) return;
        const t = this.tracks[ti] as Mp4TrackConfig;
        const ts = timescaleOf(t);
        const pts = q.map((c) => Math.max(0, ticks(c.timestamp, ts)));
        const dts = [...pts].sort((a, b) => a - b);
        const base = Math.max(dts[0] ?? 0, this.lastEnd[ti] ?? 0);
        const durs = dts.map((d, i) => {
          const next = dts[i + 1];
          return next !== undefined ? next - d : Math.max(1, ticks((q[i] as EncodedChunk).duration, ts));
        });
        // Decode times run on from the last fragment; composition offsets carry the reorder (signed, trun v1).
        const cts = pts.map((p, i) => p - (dts[i] ?? 0) + ((dts[0] ?? 0) - base));
        const anyCts = cts.some((x) => x !== 0);
        this.lastEnd[ti] = base + durs.reduce((a, b) => a + b, 0);
        order.push(ti);
        w.box("traf", () => {
          w.full("tfhd", 0, 0x020000, () => { w.u32(ti + 1); });
          w.full("tfdt", 1, 0, () => { w.u64(base); });
          const flags = 0x001 | 0x100 | 0x200 | 0x400 | (anyCts ? 0x800 : 0);
          w.full("trun", anyCts ? 1 : 0, flags, () => {
            w.u32(q.length);
            patches.push([w.n, dataBytes]);
            w.u32(0);
            q.forEach((c, i) => {
              w.u32(durs[i] ?? 0).u32(c.data.length).u32(t.kind === "audio" || c.type === "key" ? SYNC : NON_SYNC);
              if (anyCts) w.i32(cts[i] ?? 0);
              dataBytes += c.data.length;
            });
          });
        });
      });
    });
    const moofSize = w.n;
    for (const [at, rel] of patches) w.set32(at, moofSize + 8 + rel);
    this.emit(w.done());
    this.emit(mdatHeader(dataBytes));
    for (const ti of order) for (const c of this.pending[ti] as EncodedChunk[]) this.emit(c.data);
    this.pending = this.pending.map(() => []);
  }

  /** Writes what is left and returns the parts (empty when a writer received them). */
  finish(): Uint8Array[] {
    this.flush();
    if (!this.started) this.header();
    const p = this.parts;
    this.parts = [];
    return p;
  }
}
