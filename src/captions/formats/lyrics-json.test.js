// march/captions/lyrics-json: Spotify-style (line / syllable), Musixmatch-style richsync and subtitle, canonical JSON.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const { parse, write, default: codec } = await import("./lyrics-json.ts");
const fx = (n) => readFileSync(new URL(`../../../test/fixtures/captions/${n}`, import.meta.url), "utf8");

test("spotify LINE_SYNCED: ms strings, endTimeMs 0 → next start, ♪ → instrumental, language", () => {
  const t = parse(fx("spotify.json"));
  assert.equal(t.format, "lyrics-json");
  assert.equal(t.lang, "tr");
  assert.deepEqual(t.cues.map((c) => [c.start, c.end]), [[1, 4.2], [4.2, 7.6], [7.6, 11], [11, 15]]);
  assert.equal(t.cues[2].kind, "instrumental");
  assert.equal(codec.write, write);
});

test("spotify SYLLABLE_SYNCED: charIndex/numChars or text; a missing end is the next syllable's start", () => {
  const t = parse(fx("spotify-syllables.json"));
  assert.deepEqual(t.cues[0].words.map((w) => w.text), ["Twin", "kle ", "twin", "kle"]);
  assert.deepEqual(t.cues[1].words, [{ start: 2.6, end: 2.9, text: "lit" }, { start: 2.9, end: 3.2, text: "tle " }, { start: 3.2, end: 3.9, text: "star" }]);
});

test("musixmatch richsync: words from offsets, spaces join the word before", () => {
  const t = parse(fx("richsync.json"));
  assert.deepEqual(t.cues[0], { start: 1, end: 3, text: "Bir küçük kuş", words: [{ start: 1, end: 1.5, text: "Bir " }, { start: 1.5, end: 2.2, text: "küçük " }, { start: 2.2, end: 3, text: "kuş" }] });
});

test("musixmatch subtitle: time.total; the last line lasts 5 s; an empty line is an instrumental break", () => {
  const t = parse(fx("subtitle.json"));
  assert.deepEqual(t.cues, [{ start: 2.5, end: 6.25, text: "Ay doğdu" }, { start: 6.25, end: 9, text: "yıldızlar parladı" }, { start: 9, end: 14, text: "", kind: "instrumental" }]);
});

test("canonical JSON: the CueTrack itself, sorted, bad cues dropped with a warning", () => {
  const t = parse(fx("canonical.json"));
  assert.equal(t.format, "json");
  assert.deepEqual(t.meta, { title: "Kendi biçimimiz" });
  assert.deepEqual(t.cues.map((c) => c.text), ["Birinci", "İkinci"]);
  assert.equal(t.warnings.length, 1);
  assert.equal(parse("nope").warnings.length, 1);
});

test("round trips: canonical for every input, and the spotify style", () => {
  for (const f of ["spotify.json", "spotify-syllables.json", "richsync.json", "subtitle.json", "canonical.json"]) {
    const t = parse(fx(f));
    const { warnings, ...rest } = t;
    assert.deepEqual(parse(write(t)), { ...rest, format: "json" });
  }
  for (const f of ["spotify.json", "spotify-syllables.json"]) {
    const t = parse(fx(f));
    const out = write(t, { style: "spotify" });
    assert.match(out, /"syncType": "(LINE|SYLLABLE)_SYNCED"/);
    assert.deepEqual(parse(out), t);
  }
});
