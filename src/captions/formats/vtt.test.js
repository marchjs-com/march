import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parse, write } from "./vtt.ts";
const read = (f) => readFileSync(new URL(`../../../test/fixtures/captions/${f}`, import.meta.url), "utf8");

test("WebVTT: header metadata, STYLE, REGION, NOTE, settings, voices, classes, ruby, inline times", () => {
  const tr = parse(read("sample.vtt"));
  assert.equal(tr.lang, "tr");
  assert.deepEqual(tr.meta, { title: "Örnek", kind: "captions", language: "tr", "region.ust": "width:40% lines:3 regionanchor:0%,100% viewportanchor:10%,90% scroll:up" });
  assert.deepEqual(tr.styles, { sari: { color: "#ffd700", bold: true }, "*": { background: "rgba(0,0,0,0.6)" } });
  assert.equal(tr.cues.length, 3);
  const [a, b, c] = tr.cues;
  assert.deepEqual([a.id, a.start, a.end, a.text, a.speaker], ["giris", 1, 3, "Merhaba, nasılsın?", "Ayşe"]);
  assert.deepEqual(a.position, { line: "10%", position: 50, size: 80, align: "center" });
  assert.deepEqual(a.spans, [{ text: "Merhaba, nasılsın?", voice: "Ayşe" }]);
  assert.deepEqual([b.start, b.end, b.text, b.position.region], [3.2, 5, "Sarı & eğik 漢", "ust"]);
  assert.deepEqual(b.spans, [{ text: "Sarı", className: "sari" }, { text: " & " }, { text: "eğik", style: { italic: true } }, { text: " " }, { text: "漢", ruby: "kan" }]);
  assert.equal(c.text, "Bir iki üç");
  assert.deepEqual(c.words, [{ start: 5, end: 5.5, text: "Bir " }, { start: 5.5, end: 6, text: "iki " }, { start: 6, end: 7, text: "üç" }]);
});

test("WebVTT: chapters (from Kind or the option) and thumbnails (url#xywh)", () => {
  const ch = parse(read("chapters.vtt"));
  assert.deepEqual(ch.chapters, [{ start: 0, end: 60, title: "Giriş" }, { start: 60, end: 180, title: "Ana bölüm" }]);
  assert.equal(ch.cues[0].kind, "chapter");
  assert.equal(parse("WEBVTT\n\n00:00.000 --> 00:10.000\nBaşlık", { kind: "chapters" }).chapters[0].title, "Başlık");
  const th = parse(read("thumbs.vtt"));
  assert.deepEqual(th.thumbnails[1], { start: 5, end: 10, url: "sprite.jpg", x: 160, y: 0, w: 160, h: 90 });
  assert.equal(th.cues.length, 0);
  assert.match(write(th), /00:00:05\.000 --> 00:00:10\.000\nsprite\.jpg#xywh=160,0,160,90/);
  assert.match(write({ cues: [], chapters: ch.chapters }), /00:01:00\.000 --> 00:03:00\.000\nAna bölüm/);
});

test("WebVTT: write keeps styles, regions, settings, voices, ruby, words; escapes text; round trip", () => {
  const tr = parse(read("sample.vtt"));
  const out = write(tr);
  assert.match(out, /^WEBVTT Örnek\nKind: captions\nLanguage: tr\n\nREGION\nid:ust\nwidth:40%\nlines:3\n/);
  assert.match(out, /STYLE\n::cue\(\.sari\) \{ color: #ffd700; font-weight: bold \}\n::cue \{ background-color: rgba\(0,0,0,0\.6\) \}/);
  assert.match(out, /giris\n00:00:01\.000 --> 00:00:03\.000 line:10% position:50% size:80% align:center\n<v Ayşe>Merhaba, nasılsın\?<\/v>/);
  assert.match(out, /<c\.sari>Sarı<\/c> &amp; <i>eğik<\/i> <ruby>漢<rt>kan<\/rt><\/ruby>/);
  assert.match(out, /Bir <00:00:05\.500>iki <00:00:06\.000>üç/);
  const back = parse(out);
  assert.deepEqual(back.cues, tr.cues);
  assert.deepEqual(back.styles, tr.styles);
  assert.equal(write({ cues: [{ start: 0, end: 1, text: "a < b & c" }] }), "WEBVTT\n\n00:00:00.000 --> 00:00:01.000\na &lt; b &amp; c\n");
});

test("WebVTT: tolerant of CRLF, a cue right after the header, bad timings skipped", () => {
  const tr = parse("WEBVTT\r\n00:01.000 --> 00:02.000\r\nilk\r\n\r\nx --> y\r\nbozuk\r\n\r\n00:03.000 --> 00:04.000\r\n<b>son</b>");
  assert.deepEqual(tr.cues.map((c) => [c.start, c.text]), [[1, "ilk"], [3, "son"]]);
});
