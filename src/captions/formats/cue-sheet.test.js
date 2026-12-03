import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseCueSheet, writeCueSheet } from "./cue-sheet.ts";

const text = readFileSync(new URL("../../../test/fixtures/captions/album.cue", import.meta.url), "utf8");

test("CUE sheet: disc meta, tracks with start/end from INDEX 01 (75 frames/s), INDEX 00, PREGAP, several FILEs", () => {
  const s = parseCueSheet(text);
  assert.deepEqual(s.meta, { genre: "Halk", date: "2026", comment: "Kendi kaydımız", performer: "Ege Topluluğu", title: "Bağ Bozumu" });
  assert.equal(s.file, "bag bozumu.flac");
  assert.deepEqual(s.files, ["bag bozumu.flac", "bonus.wav"]);
  assert.equal(s.items.length, 4);
  const [a, b, c, d] = s.items;
  assert.deepEqual(a, { src: "bag bozumu.flac", attrs: { track: "1" }, title: "Sabah Türküsü", start: 0, end: 192 + 37 / 75, duration: 192 + 37 / 75, artist: "Ege Topluluğu", album: "Bağ Bozumu" });
  assert.equal(b.artist, "Zeynep Akın");
  assert.deepEqual(b.attrs, { track: "2", isrc: "TRX000000001", index00: "190" });
  assert.equal(b.end, 465 + 15 / 75);
  assert.equal(c.attrs.pregap, "2");
  assert.equal(c.end, undefined);
  assert.deepEqual([d.src, d.start, d.title], ["bonus.wav", 0, "Gece Bekçisi"]);
  assert.deepEqual(s.chapters[0], { start: 0, end: 192 + 37 / 75, title: "Sabah Türküsü", url: "bag bozumu.flac" });
  assert.equal(s.chapters[3].url, "bonus.wav");
  assert.equal(s.warnings, undefined);
});

test("writeCueSheet round-trips", () => {
  const s = parseCueSheet(text);
  const out = writeCueSheet(s);
  assert.match(out, /^REM GENRE Halk\nREM DATE 2026\nREM COMMENT "Kendi kaydımız"\nPERFORMER "Ege Topluluğu"\nTITLE "Bağ Bozumu"\nFILE "bag bozumu.flac" WAVE\n  TRACK 01 AUDIO\n/);
  assert.match(out, /INDEX 01 03:12:37/);
  assert.match(out, /FILE "bonus.wav" WAVE\n  TRACK 04 AUDIO/);
  const back = parseCueSheet(out);
  assert.deepEqual(back.items.map((i) => [i.src, i.title, i.artist, i.start, i.end]), s.items.map((i) => [i.src, i.title, i.artist, i.start, i.end]));
  assert.deepEqual(back.meta, s.meta);
});

test("bad lines become warnings; never throws", () => {
  const s = parseCueSheet('FILE "x.mp3" MP3\n  TRACK 01 AUDIO\n    INDEX 01 zz\n    WHAT now\n');
  assert.equal(s.items[0].start, 0);
  assert.deepEqual(s.warnings.map((w) => w.line), [3, 4]);
  for (const t of ["", "TRACK", "INDEX 01 00:00:00", "REM", "\0"]) assert.doesNotThrow(() => parseCueSheet(t));
});
