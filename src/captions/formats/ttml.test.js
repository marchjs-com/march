// march/captions/ttml: TTML / DFXP times (clock, frames, ticks, nested), styles, regions, spans, agents; round trip.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const { parse, write, default: codec } = await import("./ttml.ts");
const fx = (n) => readFileSync(new URL(`../../../test/fixtures/captions/${n}`, import.meta.url), "utf8");

test("ttml: times (div offset, ticks, frames, dur), lang, title, agent → speaker, <br/>", () => {
  const t = parse(fx("sample.ttml"));
  assert.equal(t.format, "ttml");
  assert.equal(t.lang, "tr");
  assert.deepEqual(t.meta, { title: "Kısa Bir Konuşma" });
  assert.deepEqual(t.cues[0], { start: 1, end: 3.5, text: "Merhaba,\nnasılsınız?", speaker: "Ali" });
  assert.equal(t.cues[1].start, 4);
  assert.equal(t.cues[1].end, 6.48);
  assert.deepEqual([t.cues[2].start, t.cues[2].end], [6, 8]);
  assert.equal(codec.write, write);
});

test("ttml: chained style refs + 8-digit colors; region → position; inline span styles", () => {
  const t = parse(fx("sample.ttml"));
  assert.deepEqual(t.cues[1].style, { color: "#ffff00", italic: true, font: "sansSerif" });
  const c = t.cues[2];
  assert.deepEqual(c.position, { region: "ust", position: 50, size: 80, line: "5%", align: "center" });
  assert.equal(c.text, "Üstte kalın bir söz & işaret.");
  assert.deepEqual(c.spans[1], { text: "kalın", style: { bold: true } });
});

test("ttml: timed spans → words", () => {
  const c = parse(fx("sample.ttml")).cues[3];
  assert.equal(c.text, "Bir iki üç");
  assert.deepEqual(c.words, [{ start: 9, end: 9.5, text: "Bir " }, { start: 9.5, end: 10.2, text: "iki " }, { start: 10.2, end: 11, text: "üç" }]);
});

test("dfxp: old namespace, plain id, textAlign → position.align", () => {
  const t = parse(fx("sample.dfxp"));
  assert.equal(t.format, "dfxp");
  assert.equal(t.lang, "en");
  assert.deepEqual(t.cues[0], { start: 1.2, end: 3.4, text: "A small boat\non a calm lake", style: { italic: true }, position: { align: "center" } });
});

test("ttml: tolerant reader (comments, CDATA, unknown entities, unclosed span, px regions, roles)", () => {
  const t = parse(`<tt xmlns="x" tts:extent="1000px 500px" ttp:frameRate="30" ttp:frameRateMultiplier="1000 1001"><head><layout>
    <region xml:id="r" tts:origin="100px 400px" tts:extent="800px 50px"/></layout></head><body><!-- c --><div>
    <p begin="30f" end="2.5s" region="r" ttm:role="sound">[<![CDATA[a & b]]>] &unknown; <span tts:textDecoration="underline lineThrough">x</p>
    <p begin="00:00:03:15" end="00:00:04.000" xml:lang="en" xml:id="c2">  hi  </p></div></body></tt>`);
  assert.equal(t.cues[0].start, 1.001);
  assert.equal(t.cues[0].text, "[a & b] &unknown; x");
  assert.equal(t.cues[0].kind, "sound");
  assert.deepEqual(t.cues[0].position, { region: "r", position: 50, size: 80, line: "80%" });
  assert.deepEqual(t.cues[0].spans.at(-1), { text: "x", style: { underline: true, strike: true } });
  assert.deepEqual(t.cues[1], { start: 3.501, end: 4, text: "hi", lang: "en", id: "c2" });
  assert.equal(parse("<nope/>").warnings.length, 1);
});

test("ttml: round trip", () => {
  for (const f of ["sample.ttml", "sample.dfxp"]) {
    const t = parse(fx(f));
    const out = write(t);
    assert.match(out, /^<\?xml version="1\.0" encoding="UTF-8"\?>\n<tt xmlns="http:\/\/www\.w3\.org\/ns\/ttml"/);
    const again = parse(out);
    assert.deepEqual(again.cues, t.cues);
    assert.deepEqual(again.meta, t.meta);
    assert.equal(again.lang, t.lang);
  }
});

test("ttml: writes escaped text and voices from other formats", () => {
  const out = write({ cues: [{ start: 0, end: 1, text: "a<b>&c", spans: [{ text: "a<b>", voice: "Ece" }, { text: "&c" }] }] });
  assert.match(out, /<span ttm:agent="a1">a&lt;b&gt;<\/span>&amp;c/);
  assert.deepEqual(parse(out).cues[0].spans, [{ text: "a<b>", voice: "Ece" }, { text: "&c" }]);
});
