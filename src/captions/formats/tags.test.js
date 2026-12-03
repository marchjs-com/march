import { test } from "node:test";
import assert from "node:assert/strict";
import { readTags, readTagsFrom, writeId3, coverUrl } from "./tags.ts";

// ---- fixture builders (our own words; no real recordings) ----
const enc = new TextEncoder();
const cat = (...parts) => { const a = parts.map((p) => (typeof p === "string" ? enc.encode(p) : p instanceof Uint8Array ? p : Uint8Array.from(p))); const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
const latin = (s) => Uint8Array.from(s, (c) => c.charCodeAt(0));
const be32 = (n) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const le32 = (n) => [n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255];
const ss = (n) => [(n >>> 21) & 127, (n >>> 14) & 127, (n >>> 7) & 127, n & 127];
const utf16 = (s) => { const o = [0xff, 0xfe]; for (const c of s) { const u = c.charCodeAt(0); o.push(u & 255, u >> 8); } return Uint8Array.from(o); };
const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 0xff, 0x00, 4]);
const JPG = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 9, 8, 7]);

const v23frame = (id, body) => cat(id, be32(body.length), [0, 0], body);
function id3v23(extra = []) {
  const frames = cat(
    v23frame("TIT2", cat([1], utf16("Martılar Döner"))),
    v23frame("TPE1", cat([1], utf16("Ayşe Kara"))),
    v23frame("TALB", cat([0], latin("Göl"))),
    v23frame("TYER", cat([0], "2026")),
    v23frame("TCON", cat([0], "(17)")),
    v23frame("TRCK", cat([0], "3/9")),
    v23frame("COMM", cat([1], "tur", utf16("not"), [0, 0], utf16("Kendi sözümüz"))),
    v23frame("USLT", cat([1], "tur", [0xff, 0xfe, 0, 0], utf16("Martılar döner\nRüzgar eser"))),
    // SYLT: UTF-16, ms, lyrics; two lines, the second split into syllables
    v23frame("SYLT", cat([1], "tur", [2, 1], [0xff, 0xfe, 0, 0],
      utf16("Martılar döner"), [0, 0], be32(1000),
      utf16("\nRüz"), [0, 0], be32(3000),
      utf16("gar "), [0, 0], be32(3400),
      utf16("eser"), [0, 0], be32(3900))),
    v23frame("APIC", cat([0], "image/png", [0], [3], [0], PNG)),
    v23frame("TXXX", cat([0], "MOOD", [0], "sakin")),
    ...extra,
  );
  return cat("ID3", [3, 0, 0], ss(frames.length + 32), frames, new Uint8Array(32));
}
function chap(id, s, e, title) {
  const sub = v23frame("TIT2", cat([3], title));
  return v23frame("CHAP", cat(id, [0], be32(s), be32(e), [255, 255, 255, 255, 255, 255, 255, 255], sub));
}
function id3v1({ title = "", artist = "", album = "", year = "", comment = "", track = 0, genre = 255 }) {
  const f = (s, n) => { const o = new Uint8Array(n); o.set(latin(s).subarray(0, n)); return o; };
  return cat("TAG", f(title, 30), f(artist, 30), f(album, 30), f(year, 4), f(comment, 28), [0, track, genre]);
}
const vorbisComments = (vendor, list) => cat(le32(enc.encode(vendor).length), vendor, le32(list.length), ...list.map((s) => { const b = enc.encode(s); return cat(le32(b.length), b); }));
const flacPicture = (mime, data) => cat(be32(3), be32(mime.length), mime, be32(0), be32(1), be32(1), be32(24), be32(0), be32(data.length), data);
function flac(blocks) {
  return cat("fLaC", ...blocks.map(([type, body], i) => cat([(i === blocks.length - 1 ? 128 : 0) | type, (body.length >> 16) & 255, (body.length >> 8) & 255, body.length & 255], body)));
}
function oggPage(serial, seq, packet, flags = 0) {
  const lace = []; let n = packet.length; while (n >= 255) { lace.push(255); n -= 255; } lace.push(n);
  return cat("OggS", [0, flags], new Uint8Array(8), le32(serial), le32(seq), [0, 0, 0, 0], [lace.length], lace, packet);
}
const box = (type, ...body) => { const b = cat(...body); return cat(be32(b.length + 8), latin(type), b); };
const dataBox = (type, payload) => box("data", be32(type), [0, 0, 0, 0], payload);

test("ID3v2.3: UTF-16 text, genre reference, comment, USLT, SYLT lines and syllables, APIC, TXXX", () => {
  const t = readTags(id3v23());
  assert.equal(t.title, "Martılar Döner");
  assert.equal(t.artist, "Ayşe Kara");
  assert.equal(t.album, "Göl");
  assert.equal(t.year, "2026");
  assert.equal(t.genre, "Rock");
  assert.equal(t.track, "3/9");
  assert.equal(t.other["COMM:not"], "Kendi sözümüz");
  assert.equal(t.other.MOOD, "sakin");
  assert.equal(t.lyrics, "Martılar döner\nRüzgar eser");
  assert.equal(t.cover.mime, "image/png");
  assert.deepEqual([...t.cover.data], [...PNG]);
  const s = t.synced;
  assert.equal(s.lang, "tur");
  assert.equal(s.cues.length, 2);
  assert.deepEqual(s.cues.map((c) => [c.start, c.text, c.kind]), [[1, "Martılar döner", "lyric"], [3, "Rüzgar eser", "lyric"]]);
  assert.equal(s.cues[0].end, 3);
  assert.deepEqual(s.cues[1].words.map((w) => [w.start, w.text]), [[3, "Rüz"], [3.4, "gar "], [3.9, "eser"]]);
  assert.equal(s.cues[1].words[0].end, 3.4);
});

test("ID3v2.3: CHAP chapters ordered by CTOC; tag-level unsynchronisation; ID3v2.2 PIC + three-letter ids", () => {
  const ctoc = v23frame("CTOC", cat("toc", [0], [3], [2], "c2", [0], "c1", [0]));
  const t = readTags(cat(id3v23([chap("c1", 0, 60000, "Giriş"), chap("c2", 60000, 125500, "Sohbet"), ctoc]), new Uint8Array(400)));
  assert.deepEqual(t.chapters, [{ start: 60, end: 125.5, title: "Sohbet" }, { start: 0, end: 60, title: "Giriş" }]);
  // unsynchronised: every 0xFF is followed by an inserted 0x00
  const tag = id3v23(), body = tag.subarray(10), un = [];
  for (const x of body) { un.push(x); if (x === 0xff) un.push(0); }
  const u = cat("ID3", [3, 0, 0x80], ss(un.length), un);
  const tu = readTags(u);
  assert.equal(tu.title, "Martılar Döner");
  assert.deepEqual([...tu.cover.data], [...PNG]);
  // v2.2
  const f22 = (id, b) => cat(id, [(b.length >> 16) & 255, (b.length >> 8) & 255, b.length & 255], b);
  const body22 = cat(f22("TT2", cat([0], "Eski Kayit")), f22("TCO", cat([0], "(8)")), f22("PIC", cat([0], "JPG", [3], [0], JPG)));
  const t22 = readTags(cat("ID3", [2, 0, 0], ss(body22.length), body22));
  assert.equal(t22.title, "Eski Kayit");
  assert.equal(t22.genre, "Jazz");
  assert.equal(t22.cover.mime, "image/jpeg");
});

test("ID3v2.4: extended header, UTF-8, syncsafe frame sizes, data-length flag, multi-value text", () => {
  const fr = (id, flags, body) => cat(id, ss(body.length), [0, flags], body);
  const frames = cat(fr("TIT2", 0, cat([3], "Gün Doğarken")), fr("TPE1", 1, cat(ss(14), [3], "Ece\0Barış")), fr("TCON", 0, cat([3], "8\0Folk")), fr("TDRC", 0, cat([3], "2025-06-01")));
  const ext = cat(ss(6), [1, 0]);
  const t = readTags(cat("ID3", [4, 0, 0x40], ss(ext.length + frames.length), ext, frames));
  assert.equal(t.title, "Gün Doğarken");
  assert.equal(t.artist, "Ece; Barış");
  assert.equal(t.genre, "Jazz; Folk");
  assert.equal(t.year, "2025-06-01");
});

test("ID3v1 (v1.1 track) fills what ID3v2 did not say; MPEG-frame SYLT times", () => {
  const v1 = id3v1({ title: "Yalniz Agac", artist: "Mert", album: "Koy", year: "1999", comment: "kaset", track: 7, genre: 13 });
  const t = readTags(cat(new Uint8Array(500), v1));
  assert.deepEqual([t.title, t.artist, t.album, t.year, t.track, t.genre, t.other.COMM], ["Yalniz Agac", "Mert", "Koy", "1999", "7", "Pop", "kaset"]);
  const both = readTags(cat(id3v23(), new Uint8Array(50), v1));
  assert.equal(both.title, "Martılar Döner");
  const sylt = v23frame("SYLT", cat([0], "XXX", [1, 1], [0], "bir", [0], be32(100), "iki", [0], be32(200)));
  const s = readTags(cat("ID3", [3, 0, 0], ss(sylt.length), sylt), { frameSeconds: 0.02 }).synced;
  assert.deepEqual(s.cues.map((c) => [c.start, c.text]), [[2, "bir"], [4, "iki"]]);
  assert.equal(s.lang, undefined);
});

test("FLAC: VORBIS_COMMENT (+ LYRICS, multiple ARTIST) and PICTURE, after an ID3v2 tag too", () => {
  const vc = vorbisComments("march test", ["TITLE=Bağ Yolu", "ARTIST=Selin", "ARTIST=Kaan", "ALBUM=Taş Ev", "DATE=2024", "GENRE=Halk", "TRACKNUMBER=2", "UNSYNCEDLYRICS=Bağ yolu uzun\nAdım adım", "ORGANIZATION=Kendi"]);
  const f = flac([[0, new Uint8Array(34)], [4, vc], [6, flacPicture("image/jpeg", JPG)]]);
  const t = readTags(f);
  assert.deepEqual([t.title, t.artist, t.album, t.year, t.genre, t.track], ["Bağ Yolu", "Selin; Kaan", "Taş Ev", "2024", "Halk", "2"]);
  assert.equal(t.lyrics, "Bağ yolu uzun\nAdım adım");
  assert.equal(t.other.ORGANIZATION, "Kendi");
  assert.equal(t.cover.mime, "image/jpeg");
  assert.deepEqual([...t.cover.data], [...JPG]);
  const pre = writeId3({ album: "Önce ID3" });
  const t2 = readTags(cat(pre, f));
  assert.equal(t2.album, "Önce ID3");
  assert.equal(t2.title, "Bağ Yolu");
});

test("OGG: OpusTags across pages with METADATA_BLOCK_PICTURE, and Vorbis comment header", () => {
  const pic = Buffer.from(flacPicture("image/png", PNG)).toString("base64");
  const tags = cat("OpusTags", vorbisComments("libopus", ["TITLE=Dalga", "ARTIST=Nehir", "LYRICS=Dalga gelir", `METADATA_BLOCK_PICTURE=${pic}`, ...Array.from({ length: 30 }, (_, i) => `NOTE${i}=${"x".repeat(20)}`)]));
  const head = cat("OpusHead", [1, 2, 0, 0], le32(48000), [0, 0, 0]);
  // split the tags packet over two pages (first page ends on a 255 lacing value: continued)
  const first = tags.subarray(0, 510), rest = tags.subarray(510);
  const p2 = cat("OggS", [0, 0], new Uint8Array(8), le32(7), le32(1), [0, 0, 0, 0], [2], [255, 255], first);
  const lace = []; let n = rest.length; while (n >= 255) { lace.push(255); n -= 255; } lace.push(n);
  const p3 = cat("OggS", [0, 1], new Uint8Array(8), le32(7), le32(2), [0, 0, 0, 0], [lace.length], lace, rest);
  const t = readTags(cat(oggPage(7, 0, head, 2), p2, p3));
  assert.deepEqual([t.title, t.artist, t.lyrics], ["Dalga", "Nehir", "Dalga gelir"]);
  assert.deepEqual([...t.cover.data], [...PNG]);
  assert.equal(t.other.NOTE29, "x".repeat(20));
  const vh = cat([3], "vorbis", vorbisComments("Xiph", ["TITLE=Yağmur", "TRACKNUMBER=4"]), [1]);
  const tv = readTags(cat(oggPage(9, 0, cat([1], "vorbis", new Uint8Array(23)), 2), oggPage(9, 1, vh)));
  assert.deepEqual([tv.title, tv.track], ["Yağmur", "4"]);
});

test("MP4: moov.udta.meta.ilst text, trkn, gnre, covr, freeform ----", () => {
  const item = (key, type, payload) => box(key, dataBox(type, payload));
  const ilst = box("ilst",
    item("\xa9nam", 1, enc.encode("Kumsal")),
    item("\xa9ART", 1, enc.encode("Deniz Su")),
    item("\xa9alb", 1, enc.encode("Mavi")),
    item("\xa9day", 1, enc.encode("2023")),
    item("\xa9lyr", 1, enc.encode("Kum ve su")),
    item("trkn", 0, [0, 0, 0, 5, 0, 12, 0, 0]),
    item("gnre", 0, [0, 18]),
    item("covr", 13, JPG),
    box("----", box("mean", [0, 0, 0, 0], "com.apple.iTunes"), box("name", [0, 0, 0, 0], "MOOD"), dataBox(1, enc.encode("neşeli"))),
  );
  const meta = box("meta", [0, 0, 0, 0], box("hdlr", new Uint8Array(25)), ilst);
  const file = cat(box("ftyp", "M4A ", [0, 0, 0, 0]), box("mdat", new Uint8Array(100)), box("moov", box("mvhd", new Uint8Array(20)), box("udta", meta)));
  const t = readTags(file.buffer);
  assert.deepEqual([t.title, t.artist, t.album, t.year, t.lyrics, t.track, t.genre], ["Kumsal", "Deniz Su", "Mavi", "2023", "Kum ve su", "5/12", "Rock"]);
  assert.equal(t.cover.mime, "image/jpeg");
  assert.equal(t.other.MOOD, "neşeli");
});

test("truncated and garbage input never throws and keeps what was read", () => {
  const full = id3v23();
  for (let n = 0; n < full.length; n += 7) assert.doesNotThrow(() => readTags(full.subarray(0, n)));
  assert.equal(readTags(full.subarray(0, 60)).title, "Martılar Döner");
  const f = flac([[4, vorbisComments("v", ["TITLE=Kesik"])], [6, flacPicture("image/png", PNG)]]);
  for (let n = 0; n < f.length; n++) assert.doesNotThrow(() => readTags(f.subarray(0, n)));
  const cut = readTags(f.subarray(0, f.length - 3));
  assert.equal(cut.title, "Kesik");
  assert.equal(cut.cover, undefined);
  let seed = 7;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) & 255);
  for (const magic of ["ID3\x03\x00\x00", "ID3\x04\x00\x40", "fLaC", "OggS", "\0\0\0\x10ftyp", ""]) {
    for (let k = 0; k < 40; k++) assert.doesNotThrow(() => readTags(cat(latin(magic), Uint8Array.from({ length: 300 }, rnd))));
  }
  assert.deepEqual(readTags(new Uint8Array(0)), {});
});

test("writeId3 round-trips text, comment, USLT, SYLT (words), APIC", () => {
  const synced = { lang: "tur", cues: [{ start: 1.5, end: 3, text: "Bir iki" }, { start: 3, end: 5, text: "üç dört", words: [{ start: 3, end: 3.5, text: "üç " }, { start: 3.5, end: 5, text: "dört" }] }] };
  const b = writeId3({ title: "Sayışma", artist: "Çocuklar", year: "2026", track: "1", lyrics: "Bir iki\nüç dört", synced, cover: { mime: "image/png", data: PNG }, other: { TCOM: "Biz", COMM: "deneme" } });
  assert.equal(String.fromCharCode(...b.subarray(0, 4)), "ID3\x04");
  const t = readTags(b);
  assert.deepEqual([t.title, t.artist, t.year, t.track, t.lyrics, t.other.TCOM, t.other.COMM], ["Sayışma", "Çocuklar", "2026", "1", "Bir iki\nüç dört", "Biz", "deneme"]);
  assert.deepEqual([...t.cover.data], [...PNG]);
  assert.equal(t.synced.lang, "tur");
  assert.deepEqual(t.synced.cues.map((c) => [c.start, c.text]), [[1.5, "Bir iki"], [3, "üç dört"]]);
  assert.deepEqual(t.synced.cues[1].words.map((w) => [w.start, w.text]), [[3, "üç "], [3.5, "dört"]]);
});

test("readTagsFrom: Range request first, the rest only when the tag goes further; Blob; coverUrl", async () => {
  const big = cat(id3v23([v23frame("PRIV", new Uint8Array(5000))]), new Uint8Array(3000), id3v1({ title: "Son" }));
  const seen = [];
  const orig = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    const r = init?.headers?.Range; seen.push(r ?? "all");
    const m = r && /^bytes=(-?\d+)-?(\d*)$/.exec(r);
    const part = !m ? big : +m[1] < 0 ? big.subarray(big.length + +m[1]) : big.subarray(+m[1], m[2] ? +m[2] + 1 : undefined);
    return new Response(part, { status: m ? 206 : 200 });
  };
  try {
    const t = await readTagsFrom("http://x/a.mp3", { range: 1024 });
    assert.equal(t.title, "Martılar Döner");
    assert.ok(t.cover);
    assert.equal(seen.length, 2);
    assert.match(seen[1], /^bytes=0-\d+$/);
    seen.length = 0;
    const tail = await readTagsFrom("http://x/b.mp3", { range: 64 });
    assert.ok(seen.length >= 2);
  } finally { globalThis.fetch = orig; }
  const blob = new Blob([cat(new Uint8Array(1000), id3v1({ title: "Blob Sonu" }))]);
  assert.equal((await readTagsFrom(blob, { range: 100 })).title, "Blob Sonu");
  const url = coverUrl({ cover: { mime: "image/png", data: PNG } });
  assert.match(url, /^blob:/);
  URL.revokeObjectURL(url);
  assert.equal(coverUrl({}), undefined);
});
