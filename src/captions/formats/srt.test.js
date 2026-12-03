import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parse, write } from "./srt.ts";
const sample = readFileSync(new URL("../../../test/fixtures/captions/sample.srt", import.meta.url), "utf8");

test("SRT: numbers, styles, {\\an8}, dots, a missing blank line, sound cues", () => {
  const tr = parse(sample);
  assert.equal(tr.format, "srt");
  assert.equal(tr.cues.length, 4);
  const [a, b, c, d] = tr.cues;
  assert.deepEqual([a.id, a.start, a.end, a.text], ["1", 1, 3.5, "Günaydın, İstanbul!\nŞehir yeni uyanıyor."]);
  assert.deepEqual(a.spans.at(-1), { text: "Şehir yeni uyanıyor.", style: { italic: true } });
  assert.equal(b.position.anchor, 8);
  assert.equal(b.text, "Çay hazır mı?");
  assert.deepEqual(b.spans[0], { text: "Çay", style: { color: "#ffcc00" } });
  assert.deepEqual([c.start, c.end, c.text, c.kind], [6.5, 8, "[kapı gıcırdar]", "sound"]);
  assert.deepEqual([d.id, d.start, d.text], ["4", 8.5, "Haydi başlayalım."]);
  assert.equal(tr.warnings, undefined);
});

test("SRT: CRLF, no numbers, ASS-style {\\i1} tags, entities kept as text, junk becomes a warning", () => {
  const tr = parse("﻿00:00:01,000 --> 00:00:02,000\r\n{\\i1}eğik{\\i0} {\\pos(1,2)}düz\r\n\r\nçöp satır\r\n\r\n00:00:03,000-->00:00:04,000\r\nson", { lang: "tr" });
  assert.equal(tr.lang, "tr");
  assert.deepEqual(tr.cues.map((c) => c.text), ["eğik düz", "son"]);
  assert.deepEqual(tr.cues[0].spans[0], { text: "eğik", style: { italic: true } });
  assert.equal(tr.warnings[0].line, 4);
});

test("SRT: write numbers the cues, keeps styles and positions; round trip", () => {
  const tr = parse(sample);
  const out = write(tr);
  assert.match(out, /^1\n00:00:01,000 --> 00:00:03,500\nGünaydın, İstanbul!\n<i>Şehir yeni uyanıyor\.<\/i>\n\n2\n/);
  assert.match(out, /\{\\an8\}<font color="#ffcc00">Çay<\/font> hazır mı\?/);
  assert.match(out, /3\n00:00:06,500 --> 00:00:08,000\n\[kapı gıcırdar\]\n/);
  assert.deepEqual(parse(out).cues, tr.cues);
});
