// march/captions/microdvd: frames, fps header, | line breaks, {y:..} / {Y:..} / {c:$BBGGRR}; write → parse is equal.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const { parse, write, default: codec } = await import("./microdvd.ts");
const fx = (n) => readFileSync(new URL(`../../../test/fixtures/captions/${n}`, import.meta.url), "utf8");

test("microdvd: the {1}{1}25 header sets fps; frames → seconds; | breaks lines", () => {
  const t = parse(fx("sample.sub"));
  assert.equal(t.fps, 25);
  assert.equal(t.cues.length, 4);
  assert.deepEqual(t.cues[0], { start: 1, end: 3, text: "Merhaba!\nNasılsın?" });
  assert.equal(codec.parse, parse);
});

test("microdvd: line and whole-cue styles", () => {
  const t = parse(fx("sample.sub"));
  assert.deepEqual(t.cues[1].spans, [{ text: "Eğik satır", style: { italic: true } }, { text: "\ndüz satır" }]);
  assert.deepEqual(t.cues[2].style, { bold: true });
  assert.deepEqual(t.cues[2].spans, [{ text: "Kalın ve kırmızı", style: { color: "#ff0000" } }]);
});

test("microdvd: fps option wins; no header → 23.976; bad lines warn", () => {
  assert.equal(parse("{24}{48}x", { fps: 24 }).cues[0].start, 1);
  const t = parse("{23976}{47952}x");
  assert.equal(t.fps, 23.976);
  assert.equal(t.cues[0].start, 1000);
  assert.equal(parse("nope").warnings.length, 1);
});

test("microdvd: round trip", () => {
  const t = parse(fx("sample.sub"));
  const out = write(t);
  assert.equal(out, fx("sample.sub").replace(/\r\n/g, "\n"));
  assert.deepEqual(parse(out), t);
  assert.match(write(t, { fps: 50 }), /^\{1\}\{1\}50\n\{50\}\{150\}/);
});
