import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parse, write } from "./lrc.ts";
const sample = readFileSync(new URL("../../../test/fixtures/captions/sample.lrc", import.meta.url), "utf8");

test("LRC: tags, duet parts, translation, enhanced words, background, repeats, instrumental breaks", () => {
  const tr = parse(sample);
  assert.deepEqual(tr.meta, { title: "Sabah Yolu", artist: "March Korosu", album: "Örnekler", by: "march", length: "00:40.00", offset: "0" });
  const rows = tr.cues.map((c) => [c.start, c.end, c.text, c.kind, c.speaker ?? null]);
  assert.deepEqual(rows, [
    [1, 5, "Güneş doğdu tepelerden", "lyric", "F"],
    [5, 9, "Yol uzun ama güzel", "lyric", "M"],
    [9, 11, "(güzel, güzel)", "background", "M"],
    [11, 14, "Birlikte yürürüz", "lyric", "D"],
    [14, 20, "", "instrumental", null],
    [20, 25, "♪", "instrumental", null],
    [25, 30, "Birlikte yürürüz", "lyric", "D"],
    [30, 40, "Son satır", "lyric", "D"],
  ]);
  assert.equal(tr.cues[0].translation, "The sun rose over the hills");
  assert.deepEqual(tr.cues[1].words, [
    { start: 5, end: 5.4, text: "Yol " }, { start: 5.4, end: 6, text: "uzun " }, { start: 6, end: 6.8, text: "ama " }, { start: 6.8, end: 8, text: "güzel" },
  ]);
});

test("LRC: offset moves lines earlier; [mm:ss:xx] and [mm:ss]; syllables; a short empty stamp only ends a line", () => {
  const tr = parse("[offset:+500]\n[00:10.00]<00:10.00>Gü<00:10.30>neş <00:10.80>doğ\n[00:12:50]\n[00:13]son");
  assert.deepEqual(tr.cues.map((c) => [c.start, c.end, c.text]), [[9.5, 12, "Güneş doğ"], [12.5, 17.5, "son"]]);
  assert.deepEqual(tr.cues[0].words.map((w) => [w.start, w.end, w.text]), [[9.5, 9.8, "Gü"], [9.8, 10.3, "neş "], [10.3, 12, "doğ"]]);
});

test("LRC: write enhanced and plain; round trip keeps speakers, translations, words, breaks", () => {
  const tr = parse(sample);
  const out = write(tr);
  assert.match(out, /^\[ti:Sabah Yolu\]\n\[ar:March Korosu\]\n\[al:Örnekler\]\n\[by:march\]\n\[length:00:40\.00\]\n\[00:01\.00\]F: Güneş doğdu tepelerden\n\[00:01\.00\]The sun rose over the hills\n/);
  assert.match(out, /\[00:05\.00\]M: <00:05\.00>Yol <00:05\.40>uzun <00:06\.00>ama <00:06\.80>güzel<00:08\.00>\n/);
  assert.match(out, /\[00:14\.00\]\n\[00:20\.00\]♪\n\[00:25\.00\]Birlikte yürürüz\n\[00:30\.00\]Son satır\n\[00:40\.00\]\n$/);
  assert.doesNotMatch(out, /offset/);
  const back = parse(out);
  assert.deepEqual(back.cues, tr.cues);
  const plain = write(tr, { enhanced: false });
  assert.match(plain, /\[00:05\.00\]M: Yol uzun ama güzel\n/);
  assert.doesNotMatch(plain, /<\d/);
});

test("lrc: v1v2 duet prefix and [bg: …] background lines with their own word times", async () => {
  const { parse } = await import("./lrc.ts");
  const t = parse("[00:12.00]v1v2: <00:12.00> Birlikte <00:12.75> söyle <00:13.50>\n[bg: <00:13.00> söyle, <00:13.40> söyle <00:14.00>]\n[00:14.00]v1: <00:14.00> Yine <00:15.00>");
  const bg = t.cues.find((c) => c.kind === "background");
  assert.equal(t.cues[0].speaker, "v1v2");
  assert.equal(bg.text, "söyle, söyle");
  assert.equal(bg.start, 13);
  assert.equal(bg.end, 14);
  assert.equal(bg.words.length, 2);
});
