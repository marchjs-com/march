// march/captions/whisper: OpenAI verbose_json, whisper.cpp JSON, WhisperX; the verbose_json writer round trips.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const { parse, write, default: codec } = await import("./whisper.ts");
const fx = (n) => readFileSync(new URL(`../../../test/fixtures/captions/${n}`, import.meta.url), "utf8");

test("whisper: verbose_json segments + top-level words shared out by time; a language name goes to meta", () => {
  const t = parse(fx("whisper-openai.json"));
  assert.equal(t.format, "whisper");
  assert.equal(t.lang, undefined);
  assert.deepEqual(t.meta, { language: "turkish" });
  assert.deepEqual(t.cues[0], { start: 0, end: 2.4, text: "Merhaba arkadaşlar.", words: [{ start: 0, end: 0.9, text: "Merhaba " }, { start: 1, end: 2.2, text: "arkadaşlar." }] });
  assert.equal(t.cues[1].words.length, 4);
  assert.equal(codec.parse, parse);
});

test("whisper.cpp: offsets in ms, tokens joined into words, [_BEG_] dropped", () => {
  const t = parse(fx("whisper-cpp.json"));
  assert.equal(t.lang, "tr");
  assert.deepEqual(t.cues[0].words, [{ start: 0, end: 0.9, text: "Günaydın " }, { start: 1, end: 1.7, text: "herkese." }]);
  assert.deepEqual(t.cues[1], { start: 2, end: 3.5, text: "Nasılsınız?" });
});

test("whisperx: speaker labels; scores left out; an untimed word joins the one before", () => {
  const t = parse(fx("whisperx.json"));
  assert.equal(t.cues[0].speaker, "SPEAKER_00");
  assert.equal(t.cues[1].speaker, "SPEAKER_01");
  assert.deepEqual(t.cues[1].words[2], { start: 2.65, end: 2.9, text: "Ece, 2 " });
  assert.ok(!JSON.stringify(t).includes("score"));
});

test("whisper: bad JSON warns; a bare segment array reads", () => {
  assert.equal(parse("{").warnings.length, 1);
  assert.deepEqual(parse('[{"start":1,"end":2,"text":" a"}]').cues, [{ start: 1, end: 2, text: "a" }]);
});

test("whisper: round trip through verbose_json", () => {
  for (const f of ["whisper-openai.json", "whisper-cpp.json", "whisperx.json"]) {
    const t = parse(fx(f));
    const out = JSON.parse(write(t));
    assert.equal(out.task, "transcribe");
    assert.ok(Array.isArray(out.segments));
    assert.deepEqual(parse(write(t)), t);
  }
});
