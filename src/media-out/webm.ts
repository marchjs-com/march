// webmMuxer(): a small WebM (Matroska / EBML) writer, pure. Encoded chunks (from WebCodecs or anywhere) go in with
// their timestamps; finish() sorts them, groups them into Clusters of SimpleBlocks (a new cluster at each video key
// frame, at most ~30 s apart), writes the Info with the duration, the Tracks, and Cues pointing at every cluster, and
// returns the file. It keeps the chunks in memory until finish (a whole clip, not a live stream).

/** A video track. @tr Bir görüntü izi. */
export interface WebmVideoTrack { codec: "V_VP8" | "V_VP9" | "V_AV1"; width: number; height: number; codecPrivate?: Uint8Array | undefined; frameRate?: number | undefined }
/** An audio track. @tr Bir ses izi. */
export interface WebmAudioTrack { codec: "A_OPUS"; sampleRate: number; channels: number; codecPrivate?: Uint8Array | undefined; bitDepth?: number | undefined }
/** One encoded chunk; timestamp and duration in microseconds. @tr Kodlanmış bir parça; zaman mikrosaniye. */
export interface WebmChunk { data: Uint8Array; timestamp: number; key: boolean; duration?: number | undefined }
/** What webmMuxer() returns. @tr webmMuxer()'ın döndürdüğü. */
export interface WebmMuxer {
  addVideo(chunk: WebmChunk): void;
  addAudio(chunk: WebmChunk): void;
  /** Codec setup bytes that arrive with the first encoded chunk (WebCodecs decoderConfig.description). */
  setCodecPrivate(track: "video" | "audio", data: Uint8Array): void;
  /** Build the file. */
  finish(): Uint8Array<ArrayBuffer>;
}
/** Options of webmMuxer(). @tr webmMuxer() seçenekleri. */
export interface WebmOptions { video?: WebmVideoTrack | undefined; audio?: WebmAudioTrack | undefined; cues?: boolean | undefined; app?: string | undefined }

// ---- EBML writing: a tree of elements, sized first, then written into one buffer ----
type Kid = El | Uint8Array;
interface El { id: number; kids: Kid[]; size: number }
const idBytes = (id: number): number => (id > 0xffffff ? 4 : id > 0xffff ? 3 : id > 0xff ? 2 : 1);
const vintLen = (n: number): number => { let l = 1; while (l < 8 && n >= 2 ** (7 * l) - 1) l++; return l; };
const total = (k: Kid): number => (k instanceof Uint8Array ? k.length : idBytes(k.id) + vintLen(k.size) + k.size);
function el(id: number, ...kids: (Kid | null | undefined | false)[]): El {
  const ks = kids.filter((k): k is Kid => !!k);
  return { id, kids: ks, size: ks.reduce((s, k) => s + total(k), 0) };
}
const uintBytes = (n: number): Uint8Array => {
  let l = 1; while (l < 8 && n >= 2 ** (8 * l)) l++;
  const b = new Uint8Array(l);
  for (let i = l - 1; i >= 0; i--) { b[i] = n % 256; n = Math.floor(n / 256); }
  return b;
};
const uint = (id: number, n: number): El => el(id, uintBytes(Math.max(0, Math.round(n))));
const float = (id: number, n: number): El => { const b = new Uint8Array(8); new DataView(b.buffer).setFloat64(0, n); return el(id, b); };
const str = (id: number, s: string): El => el(id, Uint8Array.from(s, (ch) => ch.charCodeAt(0) & 0x7f));
function write(k: Kid, out: Uint8Array, at: number): number {
  if (k instanceof Uint8Array) { out.set(k, at); return at + k.length; }
  for (let i = idBytes(k.id) - 1; i >= 0; i--) out[at++] = (k.id >>> (8 * i)) & 0xff;
  const l = vintLen(k.size);
  let s = k.size;
  for (let i = l - 1; i >= 0; i--) { out[at + i] = s % 256; s = Math.floor(s / 256); }
  out[at] = out[at]! | (0x80 >> (l - 1));
  at += l;
  for (const c of k.kids) at = write(c, out, at);
  return at;
}

/** The Opus identification header WebM keeps as CodecPrivate. @tr WebM'in CodecPrivate olarak tuttuğu Opus başlığı. */
export function opusHead(channels: number, sampleRate: number, preSkip = 312): Uint8Array {
  const b = new Uint8Array(19), v = new DataView(b.buffer);
  b.set([0x4f, 0x70, 0x75, 0x73, 0x48, 0x65, 0x61, 0x64]); // "OpusHead"
  b[8] = 1; b[9] = channels; v.setUint16(10, preSkip, true); v.setUint32(12, sampleRate, true); v.setInt16(16, 0, true); b[18] = 0;
  return b;
}

const ID = {
  EBML: 0x1a45dfa3, Segment: 0x18538067, Info: 0x1549a966, Tracks: 0x1654ae6b, TrackEntry: 0xae, Cluster: 0x1f43b675,
  Timecode: 0xe7, SimpleBlock: 0xa3, Cues: 0x1c53bb6b, CuePoint: 0xbb, CueTime: 0xb3, CueTrackPositions: 0xb7,
  CueTrack: 0xf7, CueClusterPosition: 0xf1,
} as const;

/** A WebM muxer: add encoded chunks, finish() returns the file bytes. @tr Bir WebM birleştirici. */
export function webmMuxer(o: WebmOptions): WebmMuxer {
  if (!o.video && !o.audio) throw new Error("webmMuxer: needs a video or an audio track");
  const vNum = o.video ? 1 : 0, aNum = o.audio ? (o.video ? 2 : 1) : 0;
  type Item = WebmChunk & { track: number; n: number };
  const items: Item[] = [];
  let n = 0, done = false;
  const priv: { video?: Uint8Array | undefined; audio?: Uint8Array | undefined } = { video: o.video?.codecPrivate, audio: o.audio?.codecPrivate };
  const add = (track: number, c: WebmChunk): void => {
    if (done) throw new Error("webmMuxer: already finished");
    if (!track) throw new Error("webmMuxer: no such track");
    items.push({ ...c, track, n: n++ });
  };

  function finish(): Uint8Array<ArrayBuffer> {
    done = true;
    // decode order is kept inside a track; tracks interleave by time (video first on a tie)
    const sorted = items.slice().sort((a, b) => a.timestamp - b.timestamp || a.track - b.track || a.n - b.n);
    const ms = (us: number): number => Math.round(us / 1000);
    const clusters: { t: number; key: boolean; blocks: El[] }[] = [];
    let cur: (typeof clusters)[number] | undefined;
    let end = 0;
    for (const it of sorted) {
      const t = Math.max(0, ms(it.timestamp));
      const isVideoKey = it.track === vNum && it.key;
      const span = cur ? t - cur.t : 0;
      if (!cur || (isVideoKey && cur.blocks.length > 0 && (span > 0 || !cur.key)) || span > 30000 || (!vNum && span >= 5000)) {
        cur = { t, key: vNum ? isVideoKey : true, blocks: [] };
        clusters.push(cur);
      }
      const head = new Uint8Array(4);
      head[0] = 0x80 | it.track;
      new DataView(head.buffer).setInt16(1, t - cur.t);
      head[3] = it.key ? 0x80 : 0;
      cur.blocks.push(el(ID.SimpleBlock, head, it.data));
      end = Math.max(end, it.timestamp + (it.duration ?? 0));
    }
    // a track's last chunk without a duration lasts as long as the gap before it
    for (const tn of [vNum, aNum]) {
      const tr = sorted.filter((i) => i.track === tn);
      const a = tr[tr.length - 1], b = tr[tr.length - 2];
      if (a && b && a.duration === undefined) end = Math.max(end, a.timestamp + a.timestamp - b.timestamp);
    }

    const tracks: El[] = [];
    if (o.video) {
      const v = o.video;
      tracks.push(el(ID.TrackEntry, uint(0xd7, vNum), uint(0x73c5, vNum), uint(0x9c, 0), uint(0x83, 1), str(0x86, v.codec),
        priv.video && el(0x63a2, priv.video),
        v.frameRate ? uint(0x23e383, 1e9 / v.frameRate) : null,
        el(0xe0, uint(0xb0, v.width), uint(0xba, v.height))));
    }
    if (o.audio) {
      const a = o.audio;
      const cp = priv.audio ?? opusHead(a.channels, a.sampleRate);
      const preSkip = cp.length >= 12 ? cp[10]! | (cp[11]! << 8) : 312;
      tracks.push(el(ID.TrackEntry, uint(0xd7, aNum), uint(0x73c5, aNum), uint(0x9c, 0), uint(0x83, 2), str(0x86, a.codec),
        el(0x63a2, cp), uint(0x56aa, Math.round((preSkip / 48000) * 1e9)), uint(0x56bb, 80_000_000),
        el(0xe1, float(0xb5, a.sampleRate), uint(0x9f, a.channels), a.bitDepth ? uint(0x6264, a.bitDepth) : null)));
    }
    const app = o.app ?? "march";
    const info = el(ID.Info, uint(0x2ad7b1, 1_000_000), str(0x4d80, app), str(0x5741, app), float(0x4489, end / 1000));
    const trackEl = el(ID.Tracks, ...tracks);
    const clusterEls = clusters.map((c) => el(ID.Cluster, uint(ID.Timecode, c.t), ...c.blocks));
    const kids: El[] = [info, trackEl, ...clusterEls];
    if (o.cues !== false && clusterEls.length) {
      let pos = total(info) + total(trackEl);
      const points: El[] = [];
      clusters.forEach((c, i) => {
        if (c.key) points.push(el(ID.CuePoint, uint(ID.CueTime, c.t), el(ID.CueTrackPositions, uint(ID.CueTrack, vNum || aNum), uint(ID.CueClusterPosition, pos))));
        pos += total(clusterEls[i]!);
      });
      if (points.length) kids.push(el(ID.Cues, ...points));
    }
    const header = el(ID.EBML, uint(0x4286, 1), uint(0x42f7, 1), uint(0x42f2, 4), uint(0x42f3, 8), str(0x4282, "webm"), uint(0x4287, 4), uint(0x4285, 2));
    const segment = el(ID.Segment, ...kids);
    const out = new Uint8Array(total(header) + total(segment));
    write(segment, out, write(header, out, 0));
    return out;
  }

  return {
    addVideo: (c) => add(vNum, c),
    addAudio: (c) => add(aNum, c),
    setCodecPrivate: (track, data) => { priv[track] = data; },
    finish,
  };
}
