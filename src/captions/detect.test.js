import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { detectFormat } from "./detect.ts";

const fx = (name) => readFileSync(new URL(`../../test/fixtures/captions/${name}`, import.meta.url), "utf8");
const cases = {
  "sample.srt": "srt", "sample.vtt": "vtt", "sample.lrc": "lrc", "sample.ass": "ass", "sample.ssa": "ssa",
  "sample.ttml": "ttml", "sample.dfxp": "dfxp", "sample.sbv": "sbv", "sample.smi": "sami", "sample.sub": "microdvd",
  "sample.scc": "scc", "whisper-openai.json": "whisper", "whisper-cpp.json": "whisper", "whisperx.json": "whisper",
  "spotify.json": "lyrics-json", "spotify-syllables.json": "lyrics-json", "richsync.json": "lyrics-json",
  "subtitle.json": "lyrics-json", "canonical.json": "json",
};

test("detectFormat: every sample file is recognised from its text alone", () => {
  for (const [file, want] of Object.entries(cases)) assert.equal(detectFormat(fx(file)), want, file);
});
