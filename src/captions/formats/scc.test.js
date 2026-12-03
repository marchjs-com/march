// march/captions/scc: CEA-608 byte pairs (parity, doubled codes, pop-on, roll-up, PAC rows, mid-row italics, special
// and extended characters), drop-frame time codes; the pop-on writer round trips.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const { parse, write, default: codec } = await import("./scc.ts");
const fx = (n) => readFileSync(new URL(`../../../test/fixtures/captions/${n}`, import.meta.url), "utf8");

test("scc: pop-on caption with two PAC rows, an extended ü and a mid-row italic", () => {
  const t = parse(fx("sample.scc"));
  assert.equal(t.format, "scc");
  assert.equal(t.fps, 29.97);
  assert.deepEqual(t.cues[0], {
    start: 1.001, end: 3.504, text: "Merhaba\nGüzel gun", position: { line: 13 },
    spans: [{ text: "Merhaba\nGüzel " }, { text: "gun", style: { italic: true } }],
  });
  assert.equal(codec.parse, parse);
});

test("scc: roll-up lines end when they scroll away (RU2) or on EDM; ♪ and ö", () => {
  const t = parse(fx("sample.scc"));
  assert.deepEqual(t.cues.slice(1), [
    { start: 5.005, end: 7.007, text: "Bir satir", position: { line: 14 } },
    { start: 6.006, end: 8.008, text: "iki ♪", position: { line: 14 } },
    { start: 7.007, end: 8.008, text: "Göl", position: { line: 14 } },
  ]);
});

test("scc: drop-frame and non-drop time codes; bad pairs warn; channel 2 is ignored", () => {
  const t = parse("Scenarist_SCC V1.0\n\n00:01:00;02\t9420 9420 c1c1 942f 942f\n00:01:00:02\t1c20 1c20 c2c2 1c2f 1c2f 942c zz\n");
  assert.deepEqual(t.cues.map((c) => [c.start, c.end, c.text]), [[60.06, 60.127, "AA"]]);
  assert.equal(t.warnings.length, 1);
});

test("scc: writer: pop-on with ENM/RCL/PAC/EOC, EDM at the end, parity, Turkish fallbacks", () => {
  const out = write({ cues: [{ start: 1, end: 2, text: "Çiçek ışığı" }] });
  assert.match(out, /^Scenarist_SCC V1\.0\n\n00:00:01;00\t94ae 94ae 9420 9420 94e0 94e0 /);
  assert.match(out, /942f 942f\n\n00:00:02;00\t942c 942c\n/);
  assert.equal(parse(out).cues[0].text, "Çiçek isigi");
});

test("scc: round trip of pop-on captions (rows, italics, extended letters)", () => {
  const track = { cues: [
    { start: 0.5, end: 2, text: "Gözlüğü ÖZÜ ÇÜ ß", position: { line: 13 } },
    { start: 2, end: 3.5, text: "üst satır\nalt satır", position: { line: 0 } },
    { start: 4, end: 5, text: "eğik", spans: [{ text: "eğik", style: { italic: true } }] },
  ] };
  const t = parse(write(track));
  assert.deepEqual(t.cues.map((c) => c.text), ["Gözlüğü ÖZÜ ÇÜ ß", "üst satır\nalt satır", "eğik"].map((s) => s.replace(/ğ/g, "g").replace(/ı/g, "i")));
  assert.deepEqual(t.cues[1].position, { line: 0 });
  assert.deepEqual(t.cues[2].position, { line: 14 });
  assert.deepEqual(t.cues[2].spans, [{ text: "egik", style: { italic: true } }]);
  assert.deepEqual(parse(write(t)), t);
});
