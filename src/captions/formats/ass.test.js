// march/captions/ass: ASS and SSA styles, override tags, karaoke, positions; write → parse gives the same track.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const { parse, write, parseAss, default: codec } = await import("./ass.ts");
const fx = (n) => readFileSync(new URL(`../../../test/fixtures/captions/${n}`, import.meta.url), "utf8");

test("ass: Script Info, styles (colors, bold, size), Comment lines skipped, speaker, \\N", () => {
  const t = parseAss(fx("sample.ass"));
  assert.equal(t.format, "ass");
  assert.equal(t.meta.title, "Deniz Kenarı");
  assert.equal(t.meta.PlayResX, "640");
  assert.deepEqual(t.styles["Şarkı"], { font: "Georgia", size: 1.5, color: "#ffff00", outline: "#102040", background: "#000000", bold: true });
  assert.equal(t.cues.length, 4);
  assert.deepEqual(t.cues[0], { start: 1, end: 3.5, text: "Merhaba, deniz!\nBugün dalgalar sakin.", styleName: "Default", speaker: "Ayşe" });
  assert.equal(codec.parse, parse);
  assert.equal(codec.write, write);
});

test("ass: override tags become spans; \\r resets", () => {
  const c = parse(fx("sample.ass")).cues[1];
  assert.equal(c.text, "Rüzgâr hafif, güneş sıcak.");
  assert.deepEqual(c.spans, [
    { text: "Rüzgâr", style: { italic: true } }, { text: " hafif, " },
    { text: "güneş", style: { bold: true, color: "#ff0000" } }, { text: " sıcak." },
  ]);
});

test("ass: \\k karaoke → words; style alignment 8 → anchor", () => {
  const c = parse(fx("sample.ass")).cues[2];
  assert.equal(c.text, "Dalgalar şarkı söyler");
  assert.equal(c.styleName, "Şarkı");
  assert.deepEqual(c.position, { anchor: 8 });
  assert.deepEqual(c.words.slice(0, 3), [{ start: 6.5, end: 7, text: "Dal" }, { start: 7, end: 7.3, text: "ga" }, { start: 7.3, end: 7.7, text: "lar " }]);
  assert.equal(c.words.map((w) => w.text).join(""), c.text);
});

test("ass: \\an + \\pos → position in percent of PlayRes; \\h is a no-break space", () => {
  const c = parse(fx("sample.ass")).cues[3];
  assert.deepEqual(c.position, { anchor: 8, position: 50, line: "10%" });
  assert.equal(c.text, "Üstte bir yazı ve boşluk");
});

test("ass: drawings, \\kf/\\ko, \\fs, \\3c, legacy \\a, gaps between syllables", () => {
  const t = parse("[Events]\nDialogue: 0,0:00:00.00,0:00:02.00,Default,,0,0,0,,{\\a6\\fs40\\3c&H00FF00&}{\\kf20}a{\\k30}{\\ko50}b{\\p1}m 0 0 l 1 1{\\p0}");
  const c = t.cues[0];
  assert.equal(c.text, "ab");
  assert.deepEqual(c.position, { anchor: 8 });
  assert.deepEqual(c.words, [{ start: 0, end: 0.2, text: "a" }, { start: 0.5, end: 1, text: "b" }]);
  assert.deepEqual(c.spans, [{ text: "ab", style: { size: 2, outline: "#00ff00" } }]);
  assert.match(write(t), /\{\\k20\}a\{\\k30\}\{\\k50\}b/);
});

test("ssa: V4 styles, decimal colors, legacy alignment, Marked= events", () => {
  const t = parse(fx("sample.ssa"));
  assert.equal(t.format, "ssa");
  assert.deepEqual(t.styles.Default, { font: "Tahoma", size: 1.2, color: "#ffffff", outline: "#000000", background: "#000000", italic: true });
  assert.equal(t.cues[0].text, "Eski usul altyazı, virgüllü metin.");
  assert.deepEqual(t.cues[0].position, { anchor: 8 });
  assert.equal(t.cues[1].end, 7.25);
  const again = parse(write(t));
  assert.equal(again.format, "ass");
  assert.deepEqual(again.cues, t.cues);
  assert.deepEqual(again.styles, t.styles);
});

test("ass: round trip parse → write → parse", () => {
  const t = parse(fx("sample.ass"));
  const out = write(t);
  assert.match(out, /^\[Script Info\]/);
  assert.match(out, /Dialogue: 0,0:00:06\.50,0:00:09\.00,Şarkı,Koro,0,0,0,,\{\\an8\}\{\\k50\}Dal/);
  assert.deepEqual(parse(out), t);
});

test("ass: writes tracks from other formats (no styles, cue style, speaker with commas)", () => {
  const out = write({ cues: [{ start: 0.5, end: 1.25, text: "a\nb", speaker: "X, Y", style: { italic: true, color: "#0f0" } }] });
  assert.match(out, /Style: Default,Arial,20,/);
  assert.match(out, /Dialogue: 0,0:00:00\.50,0:00:01\.25,Default,X  Y,0,0,0,,\{\\i1\\c&H00FF00&\}a\\Nb/);
  assert.deepEqual(parse(out).cues[0].spans, [{ text: "a\nb", style: { italic: true, color: "#00ff00" } }]);
});
