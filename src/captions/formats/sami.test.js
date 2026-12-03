// march/captions/sami: SYNC times, language classes, &nbsp; clears, inline tags → spans; write → parse is equal.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const { parse, write, default: codec } = await import("./sami.ts");
const fx = (n) => readFileSync(new URL(`../../../test/fixtures/captions/${n}`, import.meta.url), "utf8");

test("sami: first class by default; &nbsp; ends a cue; <br> breaks lines; title", () => {
  const t = parse(fx("sample.smi"));
  assert.equal(t.format, "sami");
  assert.equal(t.lang, "tr-TR");
  assert.equal(t.meta.title, "İki Dilli Örnek");
  assert.deepEqual(t.cues[0], { start: 1, end: 3.5, text: "Günaydın\ndünya" });
  assert.deepEqual(t.cues[2], { start: 6, end: 8, text: "Çay & simit" });
  assert.equal(codec.parse, parse);
});

test("sami: options.lang picks a class; <i> and <font color> → spans", () => {
  const t = parse(fx("sample.smi"), { lang: "en" });
  assert.equal(t.lang, "en-US");
  assert.equal(t.cues[0].text, "Good morning\nworld");
  assert.deepEqual(t.cues[1].spans, [{ text: "Birds", style: { italic: true } }, { text: " sing, the " }, { text: "sun", style: { color: "#ffcc00" } }, { text: " rises." }]);
});

test("sami: no classes; a last cue without a clear lasts 4 s; unknown tags are dropped, never markup", () => {
  const t = parse("<SAMI><BODY><SYNC Start=500><P>a &lt;b&gt; <script>x</script>c<SYNC Start=900><P>d</BODY></SAMI>");
  assert.deepEqual(t.cues, [{ start: 0.5, end: 0.9, text: "a <b> xc" }, { start: 0.9, end: 4.9, text: "d" }]);
});

test("sami: round trip", () => {
  const t = parse(fx("sample.smi"));
  const out = write(t);
  assert.match(out, /\.TRCC \{ Name: tr-TR; lang: tr-TR; SAMIType: CC; \}/);
  assert.match(out, /<SYNC Start=3500><P Class=TRCC>&nbsp;/);
  assert.deepEqual(parse(out), t);
  const en = parse(fx("sample.smi"), { lang: "en-US" });
  assert.deepEqual(parse(write(en)), en);
});
