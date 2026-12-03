// Tags from a media file's bytes (march/captions/tags): ID3v2.2/2.3/2.4 (text, COMM, USLT, SYLT, APIC/PIC, CHAP/CTOC),
// ID3v1, Vorbis comments (OGG Vorbis / Opus, FLAC with PICTURE), MP4 / M4A ilst. Never throws on bad bytes: what was
// read before the damage is returned. `writeId3` builds a small ID3v2.4 tag (editor export, tests).
import type { Chapter, Cue, CueTrack, CueWord, MediaTags } from "../model.ts";

type Bytes = Uint8Array;
type Text = "title" | "artist" | "album" | "year" | "genre" | "track" | "lyrics";
interface Ctx { front: boolean; chap: Record<string, Chapter>; order?: string[] | undefined; frame: number }
/** Options for reading. @tr Okuma seçenekleri. */
export interface ReadTagsOptions {
  /** Seconds per MPEG frame for SYLT times given in frames (default 1152 / 44100). @tr SYLT kare zamanları için bir MPEG karesinin süresi. */
  frameSeconds?: number | undefined;
}

/** ID3v1 genres 0–79 (also "(17)" references in ID3v2 TCON and MP4 gnre). */
const GENRES = ("Blues|Classic Rock|Country|Dance|Disco|Funk|Grunge|Hip-Hop|Jazz|Metal|New Age|Oldies|Other|Pop|R&B|Rap|Reggae|Rock|Techno|Industrial|Alternative|Ska|Death Metal|Pranks|Soundtrack|Euro-Techno|Ambient|Trip-Hop|Vocal|Jazz+Funk|Fusion|Trance|Classical|Instrumental|Acid|House|Game|Sound Clip|Gospel|Noise|AlternRock|Bass|Soul|Punk|Space|Meditative|Instrumental Pop|Instrumental Rock|Ethnic|Gothic|Darkwave|Techno-Industrial|Electronic|Pop-Folk|Eurodance|Dream|Southern Rock|Comedy|Cult|Gangsta|Top 40|Christian Rap|Pop/Funk|Jungle|Native American|Cabaret|New Wave|Psychadelic|Rave|Showtunes|Trailer|Lo-Fi|Tribal|Acid Punk|Acid Jazz|Polka|Retro|Musical|Rock & Roll|Hard Rock").split("|");
/** ID3v2.2 three-letter ids we read, as their v2.3 names. */
const V22: Record<string, string> = { TT2: "TIT2", TP1: "TPE1", TAL: "TALB", TYE: "TYER", TCO: "TCON", TRK: "TRCK", COM: "COMM", ULT: "USLT", SLT: "SYLT", TXX: "TXXX" };
const ID3: Record<string, Text> = { TIT2: "title", TPE1: "artist", TALB: "album", TYER: "year", TDRC: "year", TCON: "genre", TRCK: "track" };
const VORBIS: Record<string, Text> = { TITLE: "title", ARTIST: "artist", ALBUM: "album", DATE: "year", GENRE: "genre", TRACKNUMBER: "track", LYRICS: "lyrics", UNSYNCEDLYRICS: "lyrics" };
const MP4: Record<string, Text> = { "\xa9nam": "title", "\xa9ART": "artist", "\xa9alb": "album", "\xa9day": "year", "\xa9gen": "genre", "\xa9lyr": "lyrics" };

const be = (b: Bytes, o: number, n: number): number => { let v = 0; for (let i = 0; i < n; i++) v = v * 256 + (b[o + i] ?? 0); return v; };
const le32 = (b: Bytes, o: number): number => (b[o] ?? 0) + (b[o + 1] ?? 0) * 256 + (b[o + 2] ?? 0) * 65536 + (b[o + 3] ?? 0) * 16777216;
const syncsafe = (b: Bytes, o: number): number => ((b[o] ?? 0) & 127) * 2097152 + ((b[o + 1] ?? 0) & 127) * 16384 + ((b[o + 2] ?? 0) & 127) * 128 + ((b[o + 3] ?? 0) & 127);
const latin1 = (b: Bytes, s: number, e: number): string => { let r = ""; for (let i = s, n = Math.min(e, b.length); i < n; i++) r += String.fromCharCode(b[i]!); return r; };
const utf8 = (b: Bytes): string => new TextDecoder().decode(b);

/** Text in an ID3 encoding (0 ISO-8859-1, 1 UTF-16 with BOM, 2 UTF-16BE, 3 UTF-8), trailing NULs dropped. */
function decode(b: Bytes, enc: number): string {
  let s: string;
  if (enc === 1 || enc === 2) {
    let le = enc === 1;
    if (b[0] === 0xff && b[1] === 0xfe) { le = true; b = b.subarray(2); } else if (b[0] === 0xfe && b[1] === 0xff) { le = false; b = b.subarray(2); }
    s = new TextDecoder(le ? "utf-16le" : "utf-16be").decode(b.subarray(0, b.length & ~1));
  } else s = enc === 3 ? utf8(b) : latin1(b, 0, b.length);
  return s.replace(/\0+$/, "");
}
/** A NUL-terminated string from p: [text, the index after the terminator]. Without a terminator it runs to the end. */
function term(b: Bytes, p: number, enc: number): [string, number] {
  const w = enc === 1 || enc === 2 ? 2 : 1;
  let i = p;
  while (i + w <= b.length && (b[i] || (w === 2 && b[i + 1]))) i += w;
  return [decode(b.subarray(p, Math.min(i, b.length)), enc), Math.min(i + w, b.length)];
}
const unsync = (b: Bytes): Bytes => { const o: number[] = []; for (let i = 0; i < b.length; i++) { o.push(b[i]!); if (b[i] === 0xff && b[i + 1] === 0) i++; } return Uint8Array.from(o); };
const set = (t: MediaTags, k: Text, v: string, join?: boolean): void => { if (!v) return; const o = t[k]; t[k] = o === undefined ? v : join && k !== "lyrics" && k !== "title" ? `${o}; ${v}` : o; };
const other = (t: MediaTags, k: string, v: string): void => { if (v) (t.other ??= {})[k] ??= v; };
const genre = (s: string): string => { const m = /^\((\d+)\)(.*)$/.exec(s); if (m) return m[2] || GENRES[+m[1]!] || s; return /^\d+$/.test(s) ? GENRES[+s] ?? s : s; };
function cover(t: MediaTags, c: Ctx, mime: string, type: number, data: Bytes): void {
  if (!data.length || (t.cover && (c.front || type !== 3))) return;
  if (!mime.includes("/")) mime = `image/${mime.toLowerCase() === "jpg" || !mime ? "jpeg" : mime.toLowerCase()}`;
  t.cover = { mime, data: data.slice() };
  c.front = type === 3;
}

// ---- ID3v2 ----
function frames(b: Bytes, p: number, end: number, v: number, un: boolean, fn: (id: string, d: Bytes) => void): void {
  const hl = v === 2 ? 6 : 10;
  while (p + hl <= end && b[p]) {
    const id = latin1(b, p, p + (v === 2 ? 3 : 4));
    if (!/^[A-Z0-9]+$/.test(id)) return;
    const size = v === 2 ? be(b, p + 3, 3) : v === 3 ? be(b, p + 4, 4) : syncsafe(b, p + 4);
    const f = v === 2 ? 0 : b[p + 9]!;
    let s = p + hl;
    const e = Math.min(end, s + size);
    p = s + size;
    if (v === 3 ? f & 0xc0 : v === 4 && f & 0x0c) continue; // compressed or encrypted: skipped
    if (v === 3 && f & 0x20) s++;
    if (v === 4) { if (f & 0x40) s++; if (f & 1) s += 4; }
    let d = b.subarray(Math.min(s, e), e);
    if (v === 4 && (un || f & 2)) d = unsync(d);
    fn(v === 2 ? V22[id] ?? id : id, d);
  }
}
function textFrame(d: Bytes): string { return decode(d.subarray(1), d[0] ?? 0).split("\0").filter(Boolean).join("; "); }
function sylt(d: Bytes, frame: number): CueTrack {
  const enc = d[0] ?? 0, lang = latin1(d, 1, 4), unit = d[4] === 1 ? frame : 0.001;
  const [desc, p0] = term(d, 6, enc);
  const ents: [string, number][] = [];
  for (let p = p0; p < d.length;) {
    const [s, q] = term(d, p, enc);
    if (q + 4 > d.length) break;
    ents.push([s, be(d, q, 4) * unit]);
    p = q + 4;
  }
  // A text starting with a line break opens a new line; without any, each entry is its own line.
  const grouped = ents.some(([s], i) => i > 0 && /^[\r\n]/.test(s));
  const lines: [string, number][][] = [];
  for (const [i, e] of ents.entries()) if (!grouped || !i || /^[\r\n]/.test(e[0])) lines.push([e]); else lines[lines.length - 1]!.push(e);
  const cues = lines.map((l, i): Cue => {
    const start = l[0]![1], end = lines[i + 1]?.[0]![1] ?? l[l.length - 1]![1] + 4;
    const words = l.map(([s, st], j): CueWord => ({ start: st, end: l[j + 1]?.[1] ?? end, text: s.replace(/^[\r\n]+/, "") }));
    const cue: Cue = { start, end, text: words.map((w) => w.text).join("").trim(), kind: "lyric" };
    if (words.length > 1) cue.words = words;
    return cue;
  }).sort((a, b) => a.start - b.start);
  const track: CueTrack = { cues, format: "sylt" };
  if (/^[a-z]{3}$/i.test(lang) && lang.toUpperCase() !== "XXX") track.lang = lang.toLowerCase();
  if (desc) track.meta = { description: desc };
  return track;
}
function id3Frame(t: MediaTags, c: Ctx, v: number, id: string, d: Bytes): void {
  const enc = d[0] ?? 0;
  if (id === "TXXX") { const [k, p] = term(d, 1, enc); other(t, k || id, decode(d.subarray(p), enc)); }
  else if (id[0] === "T") { const s = textFrame(d), k = ID3[id]; if (k) set(t, k, k === "genre" ? s.split("; ").map(genre).join("; ") : s); else other(t, id, s); }
  else if (id === "COMM" || id === "USLT") {
    const [k, p] = term(d, 4, enc), s = decode(d.subarray(p), enc);
    if (id === "USLT") set(t, "lyrics", s); else other(t, k ? `COMM:${k}` : "COMM", s);
  } else if (id === "SYLT") t.synced ??= sylt(d, c.frame);
  else if (id === "APIC") { const [mime, p] = term(d, 1, 0), [, q] = term(d, p + 1, enc); cover(t, c, mime, d[p] ?? 0, d.subarray(q)); }
  else if (id === "PIC") { const [, q] = term(d, 5, enc); cover(t, c, latin1(d, 1, 4), d[4] ?? 0, d.subarray(q)); }
  else if (id === "CHAP") {
    const [cid, p] = term(d, 0, 0), ch: Chapter = { start: be(d, p, 4) / 1000, end: be(d, p + 4, 4) / 1000, title: "" };
    frames(d, p + 16, d.length, v, false, (sid, sd) => {
      if (sid === "TIT2") ch.title = textFrame(sd);
      else if (sid === "WXXX") { const [, q] = term(sd, 1, sd[0] ?? 0); ch.url = latin1(sd, q, sd.length).replace(/\0+$/, ""); }
    });
    c.chap[cid] = ch;
  } else if (id === "CTOC") {
    let [, p] = term(d, 0, 0);
    const top = (d[p] ?? 0) & 2, ids: string[] = [];
    for (let n = d[p + 1] ?? 0, q = p + 2; n-- > 0 && q < d.length;) { const [s, r] = term(d, q, 0); ids.push(s); q = r; }
    if (top || !c.order) c.order = ids;
  } else if (id[0] === "W" && id !== "WXXX") other(t, id, latin1(d, 0, d.length).replace(/\0+$/, ""));
}
/** Reads an ID3v2 tag at 0; returns where it ends (may be past the bytes when they are cut). */
function id3v2(b: Bytes, t: MediaTags, c: Ctx): number {
  const v = b[3] ?? 0, flags = b[5] ?? 0, size = syncsafe(b, 6);
  if (v < 2 || v > 4) return 10 + size;
  let body = b.subarray(10, 10 + size);
  if (flags & 0x80 && v < 4) body = unsync(body);
  const p = flags & 0x40 && v > 2 ? (v === 3 ? 4 + be(body, 0, 4) : syncsafe(body, 0)) : 0;
  frames(body, p, body.length, v, !!(flags & 0x80), (id, d) => id3Frame(t, c, v, id, d));
  return 10 + size + (v === 4 && flags & 0x10 ? 10 : 0);
}
function id3v1(b: Bytes, t: MediaTags): void {
  const o = b.length - 128;
  if (o < 0 || latin1(b, o, o + 3) !== "TAG") return;
  const f = (s: number, n: number): string => latin1(b, o + s, o + s + n).split("\0")[0]!.trim();
  set(t, "title", f(3, 30)); set(t, "artist", f(33, 30)); set(t, "album", f(63, 30)); set(t, "year", f(93, 4));
  const v11 = b[o + 125] === 0 && b[o + 126];
  other(t, "COMM", f(97, v11 ? 28 : 30));
  if (v11) set(t, "track", String(b[o + 126]));
  const g = GENRES[b[o + 127]!];
  if (g) set(t, "genre", g);
}

// ---- Vorbis comments, FLAC, OGG ----
function flacPicture(d: Bytes, t: MediaTags, c: Ctx): void {
  const type = be(d, 0, 4), ml = be(d, 4, 4), mime = latin1(d, 8, 8 + ml);
  let p = 8 + ml;
  p += 4 + be(d, p, 4) + 16;
  const n = be(d, p, 4);
  if (p + 4 + n <= d.length) cover(t, c, mime, type, d.subarray(p + 4, p + 4 + n));
}
function vorbis(b: Bytes, p: number, t: MediaTags, c: Ctx): void {
  p += 4 + le32(b, p);
  const seen = new Set<Text>();
  for (let n = le32(b, p), q = p + 4; n-- > 0 && q + 4 <= b.length;) {
    const l = le32(b, q);
    if (q + 4 + l > b.length) return;
    const s = utf8(b.subarray(q + 4, q + 4 + l)), i = s.indexOf("=");
    q += 4 + l;
    if (i < 1) continue;
    const k = s.slice(0, i).toUpperCase(), v = s.slice(i + 1), f = VORBIS[k];
    if (k === "METADATA_BLOCK_PICTURE") { try { flacPicture(Uint8Array.from(atob(v), (ch) => ch.charCodeAt(0)), t, c); } catch { /* bad base64 */ } }
    else if (f) { set(t, f, v, seen.has(f)); seen.add(f); }
    else other(t, k, v);
  }
}
/** FLAC metadata blocks from p ("fLaC"); returns the bytes needed when a block is cut (0 when all was read). */
function flac(b: Bytes, p: number, t: MediaTags, c: Ctx): number {
  for (p += 4; ;) {
    if (p + 4 > b.length) return p + 65536;
    const h = b[p]!, len = be(b, p + 1, 3), d = b.subarray(p + 4, p + 4 + len);
    if ((h & 127) === 4) vorbis(d, 0, t, c); else if ((h & 127) === 6) flacPicture(d, t, c);
    p += 4 + len;
    if (p > b.length) return p + 65536;
    if (h & 128) return 0;
  }
}
const concat = (parts: Bytes[]): Bytes => { const o = new Uint8Array(parts.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of parts) { o.set(x, i); i += x.length; } return o; };
/** The second packet (comment header) of the first OGG stream; returns true when the bytes ended before it did. */
function ogg(b: Bytes, t: MediaTags, c: Ctx): boolean {
  const packets: Bytes[] = [];
  let cur: Bytes[] = [], serial = -1;
  for (let p = 0; packets.length < 2 && p + 27 <= b.length && latin1(b, p, p + 4) === "OggS";) {
    const n = b[p + 26]!, s = le32(b, p + 14);
    if (serial < 0) serial = s;
    let q = p + 27 + n;
    for (let i = 0; i < n; i++) {
      const l = b[p + 27 + i] ?? 0;
      if (s === serial) { cur.push(b.subarray(q, q + l)); if (l < 255) { packets.push(concat(cur)); cur = []; } }
      q += l;
    }
    p = q;
  }
  const d = packets[1] ?? (packets.length === 1 && cur.length ? concat(cur) : undefined);
  if (d) {
    if (latin1(d, 0, 8) === "OpusTags") vorbis(d, 8, t, c);
    else if (d[0] === 3 && latin1(d, 1, 7) === "vorbis") vorbis(d, 7, t, c);
  }
  return packets.length < 2;
}

// ---- MP4 ----
function boxes(b: Bytes, s: number, e: number, fn: (type: string, s: number, e: number) => void): void {
  while (s + 8 <= e) {
    let size = be(b, s, 4), h = 8;
    if (size === 1) { size = be(b, s + 8, 8); h = 16; } else if (size === 0) size = e - s;
    if (size < h) return;
    fn(latin1(b, s + 4, s + 8), s + h, Math.min(e, s + size));
    s += size;
  }
}
function mp4(b: Bytes, t: MediaTags, c: Ctx): boolean {
  let found = false;
  const meta = (s: number, e: number): void => boxes(b, s + (latin1(b, s + 4, s + 8) === "hdlr" ? 0 : 4), e, (ty, s1, e1) => {
    if (ty === "ilst") boxes(b, s1, e1, (key, s2, e2) => {
      let name = key;
      boxes(b, s2, e2, (ty3, s3, e3) => {
        if (ty3 === "name") name = utf8(b.subarray(s3 + 4, e3));
        if (ty3 !== "data") return;
        const type = be(b, s3, 4) & 0xffffff, d = b.subarray(s3 + 8, e3), f = MP4[key];
        if (key === "covr") cover(t, c, type === 14 || d[0] === 0x89 ? "image/png" : "image/jpeg", 3, d);
        else if (key === "trkn") { const n = be(d, 2, 2), of = be(d, 4, 2); if (n) set(t, "track", of ? `${n}/${of}` : `${n}`); }
        else if (key === "gnre") set(t, "genre", GENRES[be(d, 0, 2) - 1] ?? "");
        else if (type === 1) { if (f) set(t, f, utf8(d), true); else other(t, name, utf8(d)); }
        else if ((type === 21 || type === 0) && d.length && d.length <= 4) other(t, name, String(be(d, 0, d.length)));
      });
    });
  });
  boxes(b, 0, b.length, (ty, s, e) => {
    if (ty !== "moov") return;
    found = true;
    boxes(b, s, e, (ty1, s1, e1) => { if (ty1 === "meta") meta(s1, e1); else if (ty1 === "udta") boxes(b, s1, e1, (ty2, s2, e2) => { if (ty2 === "meta") meta(s2, e2); }); });
  });
  return found;
}

/** Reads the tags; [tags, bytes needed to read the rest (0 = done, Infinity = the whole file)]. */
function parse(b: Bytes, o?: ReadTagsOptions): [MediaTags, number] {
  const t: MediaTags = {}, c: Ctx = { front: false, chap: {}, frame: o?.frameSeconds ?? 1152 / 44100 };
  let need = 0;
  try {
    let p = 0;
    if (latin1(b, 0, 3) === "ID3") { p = id3v2(b, t, c); if (p > b.length) need = p + 65536; }
    const m = latin1(b, p, p + 4);
    if (m === "fLaC") need = Math.max(need, flac(b, p, t, c));
    else if (m === "OggS") { if (ogg(b.subarray(p), t, c)) need = Infinity; }
    else if (latin1(b, p + 4, p + 8) === "ftyp") { if (!mp4(b.subarray(p), t, c)) need = Infinity; }
    id3v1(b, t);
  } catch { /* keep what was read */ }
  const chaps = Object.entries(c.chap);
  if (chaps.length) {
    const order = c.order ?? [];
    t.chapters = chaps.sort(([a, x], [b2, y]) => ((order.indexOf(a) + 1 || 1e9) - (order.indexOf(b2) + 1 || 1e9)) || x.start - y.start).map(([, ch]) => ch);
  }
  return [t, need];
}

/**
 * Reads tags from a file's bytes (ID3v2 + ID3v1, FLAC, OGG Vorbis / Opus, MP4 / M4A). Never throws.
 * @tr Bir dosyanın baytlarından etiketleri okur. Asla hata fırlatmaz.
 */
export function readTags(bytes: ArrayBuffer | Uint8Array, options?: ReadTagsOptions): MediaTags {
  return parse(bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes), options)[0];
}

/** Options for `readTagsFrom`. @tr `readTagsFrom` seçenekleri. */
export interface ReadTagsFromOptions extends ReadTagsOptions {
  /** Bytes read first (a Range request); more are read only when the tags go past them. Default 256 KB. @tr Önce okunan bayt sayısı. */
  range?: number | undefined;
  /** Cancels the requests. @tr İstekleri iptal eder. */
  signal?: AbortSignal | undefined;
}

/**
 * Reads tags from a URL (a Range request first; the whole file when the server ignores it or the tags go further) or a Blob.
 * @tr Bir URL'den (önce Range isteği) ya da Blob'dan etiketleri okur.
 */
export async function readTagsFrom(src: string | URL | Blob, options: ReadTagsFromOptions = {}): Promise<MediaTags> {
  const range = options.range ?? 262144, signal = options.signal;
  const get = async (r?: string): Promise<[Bytes, boolean]> => {
    if (typeof Blob !== "undefined" && src instanceof Blob) {
      const m = r && /^bytes=(-?\d+)-?(\d*)$/.exec(r), part = m ? (+m[1]! < 0 ? src.slice(+m[1]!) : src.slice(+m[1]!, m[2] ? +m[2] + 1 : undefined)) : src;
      return [new Uint8Array(await part.arrayBuffer()), part.size < src.size];
    }
    const res = await fetch(src as string | URL, { ...(r ? { headers: { Range: r } } : {}), ...(signal ? { signal } : {}) });
    return [new Uint8Array(await res.arrayBuffer()), res.status === 206];
  };
  const [b, partial] = await get(`bytes=0-${range - 1}`);
  let [t, need] = parse(b, options);
  if (partial && need > b.length) [t] = parse((await get(Number.isFinite(need) ? `bytes=0-${need - 1}` : undefined))[0], options);
  else if (partial && !t.title) { try { const [tail, ok] = await get("bytes=-128"); if (ok) id3v1(tail, t); } catch { /* no tail */ } }
  return t;
}

/**
 * A blob: URL for the cover image (revoke it with URL.revokeObjectURL when done); undefined without a cover or outside a browser.
 * @tr Kapak görseli için bir blob: URL'si (işin bitince URL.revokeObjectURL ile bırak).
 */
export function coverUrl(tags: MediaTags): string | undefined {
  const c = tags.cover;
  return c && typeof URL !== "undefined" && typeof URL.createObjectURL === "function" ? URL.createObjectURL(new Blob([c.data.slice()], { type: c.mime })) : undefined;
}

/**
 * Builds a minimal ID3v2.4 tag (UTF-8 text frames, COMM, USLT, SYLT from `synced`, APIC) to put before an MP3's audio.
 * @tr En küçük bir ID3v2.4 etiketi üretir (metin alanları, USLT, SYLT, APIC).
 */
export function writeId3(tags: MediaTags): Uint8Array {
  const enc = new TextEncoder(), out: Bytes[] = [];
  const ss = (n: number): number[] => [(n >>> 21) & 127, (n >>> 14) & 127, (n >>> 7) & 127, n & 127];
  const b32 = (n: number): number[] => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
  const bytes = (x: string | number[] | Bytes): Bytes => typeof x === "string" ? enc.encode(x) : x instanceof Uint8Array ? x : Uint8Array.from(x);
  const frame = (id: string, ...parts: (string | number[] | Bytes)[]): void => {
    const body = concat(parts.map(bytes));
    out.push(concat([enc.encode(id), Uint8Array.from(ss(body.length)), new Uint8Array(2), body]));
  };
  const lang = /^[a-z]{3}$/i.test(tags.synced?.lang ?? "") ? tags.synced!.lang! : "XXX";
  const text: [string, string | undefined][] = [["TIT2", tags.title], ["TPE1", tags.artist], ["TALB", tags.album], ["TDRC", tags.year], ["TCON", tags.genre], ["TRCK", tags.track]];
  for (const [k, v] of Object.entries(tags.other ?? {})) if (/^T[A-Z0-9]{3}$/.test(k) && k !== "TXXX" && !text.some(([id]) => id === k)) text.push([k, v]);
  for (const [id, v] of text) if (v) frame(id, [3], v);
  const comm = tags.other?.COMM;
  if (comm) frame("COMM", [3], "XXX", [0], comm);
  if (tags.lyrics) frame("USLT", [3], lang, [0], tags.lyrics);
  if (tags.synced?.cues.length) {
    const ents: Bytes[] = [];
    tags.synced.cues.forEach((cue, i) => {
      const parts = cue.words?.length ? cue.words : [cue];
      parts.forEach((w, j) => ents.push(bytes(`${i && !j ? "\n" : ""}${w.text}`), Uint8Array.from([0, ...b32(Math.max(0, Math.round(w.start * 1000)))])));
    });
    frame("SYLT", [3], lang, [2, 1], [0], concat(ents));
  }
  if (tags.cover) frame("APIC", [0], tags.cover.mime, [0, 3, 0], tags.cover.data);
  const body = concat(out);
  return concat([enc.encode("ID3"), Uint8Array.from([4, 0, 0, ...ss(body.length)]), body]);
}
