// Whisper transcripts for march/captions: OpenAI verbose_json (segments, top-level or per-segment words), whisper.cpp
// JSON (-oj / -ojf: transcription[].offsets in ms, tokens → words) and WhisperX (segments with speaker, words with
// score). Word probabilities / scores are left out. The writer writes the verbose_json shape (words per segment,
// WhisperX "speaker" when cues have one).
import type { CaptionCodec, Cue, CueTrack, CueWord } from "../model.ts";

type J = Record<string, unknown>;
const r3 = (n: number): number => Math.round(n * 1000) / 1000;
const num = (v: unknown): number | undefined => (typeof v === "number" && Number.isFinite(v) ? v : undefined);
const str = (v: unknown): string => (typeof v === "string" ? v : "");
const arr = (v: unknown): J[] => (Array.isArray(v) ? v.filter((x): x is J => !!x && typeof x === "object") : []);

/** Spaces like the model wants them: trimmed words, a trailing space on all but the last. */
function words(list: { start?: number | undefined; end?: number | undefined; text: string }[]): CueWord[] {
  const out: CueWord[] = [];
  for (const w of list) {
    const t = w.text.trim();
    if (!t) continue;
    const last = out[out.length - 1];
    if (w.start === undefined || w.end === undefined) { if (last) last.text += " " + t; continue; } // an untimed word (WhisperX digits)
    if (last && !/^\s/.test(w.text) && /^[^\p{L}\p{N}]+$/u.test(t)) { last.text += t; last.end = Math.max(last.end, r3(w.end)); continue; }
    out.push({ start: r3(w.start), end: r3(w.end), text: t });
  }
  out.forEach((w, i) => { if (i < out.length - 1) w.text += " "; });
  return out;
}

/** Read Whisper JSON into a track. @tr Whisper JSON'unu bir parçaya okur. */
export function parse(text: string): CueTrack {
  const track: CueTrack = { cues: [], format: "whisper" };
  let j: unknown;
  try { j = JSON.parse(text.replace(/^﻿/, "")); } catch { track.warnings = [{ line: 1, message: "not JSON" }]; return track; }
  const root: J = Array.isArray(j) ? { segments: j } : j && typeof j === "object" ? (j as J) : {};
  const language = str(root["language"]) || str((root["result"] as J | undefined)?.["language"]);
  if (/^[a-z]{2,3}(-[A-Za-z0-9]+)*$/.test(language)) track.lang = language;
  else if (language) track.meta = { language };
  const segs = arr(root["segments"]);
  if (segs.length) {
    const top = arr(root["words"]);
    for (const s of segs) {
      const start = num(s["start"]), end = num(s["end"]);
      if (start === undefined || end === undefined) continue;
      const cue: Cue = { start: r3(start), end: r3(end), text: str(s["text"]).trim() };
      const own = arr(s["words"]).length ? arr(s["words"]) : top.filter((w) => (num(w["start"]) ?? -1) >= start && (num(w["start"]) ?? Infinity) < end);
      const ws = words(own.map((w) => ({ start: num(w["start"]), end: num(w["end"]), text: " " + str(w["word"] ?? w["text"]) })));
      if (ws.length) cue.words = ws;
      const sp = str(s["speaker"]);
      if (sp) cue.speaker = sp;
      if (cue.text) track.cues.push(cue);
    }
  } else {
    for (const s of arr(root["transcription"])) {
      const off = (s["offsets"] ?? {}) as J, from = num(off["from"]), to = num(off["to"]);
      if (from === undefined || to === undefined) continue;
      const cue: Cue = { start: r3(from / 1000), end: r3(to / 1000), text: str(s["text"]).trim() };
      const toks = arr(s["tokens"]).filter((t) => !/^\[_|^<\|/.test(str(t["text"])));
      const merged: { start: number; end: number; text: string }[] = [];
      for (const t of toks) {
        const o = (t["offsets"] ?? {}) as J, a = num(o["from"]), b = num(o["to"]), tx = str(t["text"]);
        if (a === undefined || b === undefined || !tx) continue;
        const last = merged[merged.length - 1];
        if (last && !/^\s/.test(tx)) { last.text += tx; last.end = b / 1000; } else merged.push({ start: a / 1000, end: b / 1000, text: tx });
      }
      const ws = words(merged);
      if (ws.length) cue.words = ws;
      if (cue.text) track.cues.push(cue);
    }
  }
  track.cues.sort((a, b) => a.start - b.start);
  return track;
}

/** Write a track as Whisper verbose_json. @tr Bir parçayı Whisper verbose_json olarak yazar. */
export function write(track: CueTrack): string {
  const segments = track.cues.map((c, id) => {
    const s: J = { id, start: c.start, end: c.end, text: " " + c.text.replace(/\s*\n\s*/g, " ") };
    if (c.speaker) s["speaker"] = c.speaker;
    if (c.words?.length) s["words"] = c.words.map((w) => ({ word: w.text.trim(), start: w.start, end: w.end }));
    return s;
  });
  const out: J = { task: "transcribe", language: track.lang ?? track.meta?.["language"] ?? "",
    duration: track.cues.reduce((m, c) => Math.max(m, c.end), 0), text: track.cues.map((c) => c.text.replace(/\s*\n\s*/g, " ")).join(" "), segments };
  return JSON.stringify(out, null, 2) + "\n";
}

const codec: CaptionCodec = { parse, write };
export default codec;
