// Lyrics JSON for march/captions. Reads: Spotify-style `{ lyrics: { syncType, lines: [{ startTimeMs, words,
// syllables?, endTimeMs? }] } }` (LINE_SYNCED / SYLLABLE_SYNCED), Musixmatch-style richsync `[{ ts, te, l: [{ c, o }],
// x }]` and subtitle `[{ text, time: { total } }]`, and our own canonical JSON (the CueTrack itself, format "json").
// Writes the canonical JSON, or with options.style "spotify" the Spotify shape.
import type { CaptionCodec, Cue, CueTrack, CueWord } from "../model.ts";

type J = Record<string, unknown>;
const r3 = (n: number): number => Math.round(n * 1000) / 1000;
const num = (v: unknown): number | undefined => {
  const n = typeof v === "string" && v.trim() ? Number(v) : v;
  return typeof n === "number" && Number.isFinite(n) ? n : undefined;
};
const str = (v: unknown): string => (typeof v === "string" ? v : "");
const arr = (v: unknown): J[] => (Array.isArray(v) ? v.filter((x): x is J => !!x && typeof x === "object") : []);
const LAST = 5; // seconds a last line lasts when the source gives no end

/** Lines without an end end where the next one starts. */
function ends(cues: Cue[], open: Set<Cue>): Cue[] {
  cues.sort((a, b) => a.start - b.start);
  cues.forEach((c, i) => { if (open.has(c)) c.end = r3(Math.max(c.start, cues[i + 1]?.start ?? c.start + LAST)); });
  return cues;
}
const instrumental = (c: Cue): Cue => {
  if (!c.text.trim() || /^[\s♪♫♩♬]+$/.test(c.text)) c.kind = "instrumental";
  return c;
};

function spotify(root: J): CueTrack {
  const ly = (root["lyrics"] && typeof root["lyrics"] === "object" && !Array.isArray(root["lyrics"]) ? root["lyrics"] : root) as J;
  const open = new Set<Cue>(), cues: Cue[] = [];
  for (const l of arr(ly["lines"])) {
    const start = num(l["startTimeMs"]);
    if (start === undefined) continue;
    const text = str(l["words"]), end = num(l["endTimeMs"]);
    const cue = instrumental({ start: r3(start / 1000), end: r3((end || start) / 1000), text });
    if (!end) open.add(cue);
    const syl = arr(l["syllables"]), ws: CueWord[] = [];
    syl.forEach((s, i) => {
      const a = num(s["startTimeMs"]);
      if (a === undefined) return;
      const ci = num(s["charIndex"]), nc = num(s["numChars"]);
      const t = str(s["text"] ?? s["word"]) || (ci !== undefined && nc !== undefined ? text.slice(ci, ci + nc) : "");
      const b = num(s["endTimeMs"]) || num(syl[i + 1]?.["startTimeMs"]) || end || a;
      if (t) ws.push({ start: r3(a / 1000), end: r3(b / 1000), text: t });
    });
    if (ws.length) cue.words = ws;
    cues.push(cue);
  }
  const track: CueTrack = { cues: ends(cues, open), format: "lyrics-json" };
  const lang = str(ly["language"]);
  if (lang) track.lang = lang;
  return track;
}

function richsync(list: J[]): CueTrack {
  const cues: Cue[] = [];
  for (const l of list) {
    const ts = num(l["ts"]), te = num(l["te"]);
    if (ts === undefined) continue;
    const parts = arr(l["l"]), ws: CueWord[] = [];
    parts.forEach((p, i) => {
      const c = str(p["c"]), o = num(p["o"]) ?? 0, last = ws[ws.length - 1];
      if (!c.trim()) { if (last) last.text += c; return; }
      const next = parts.slice(i + 1).find((q) => str(q["c"]).trim());
      ws.push({ start: r3(ts + o), end: r3(next ? ts + (num(next["o"]) ?? o) : te ?? ts + o), text: c });
    });
    const cue = instrumental({ start: r3(ts), end: r3(te ?? ts), text: str(l["x"]) || ws.map((w) => w.text).join("") });
    if (ws.length) cue.words = ws;
    cues.push(cue);
  }
  return { cues: cues.sort((a, b) => a.start - b.start), format: "lyrics-json" };
}

function subtitle(list: J[]): CueTrack {
  const open = new Set<Cue>(), cues: Cue[] = [];
  for (const l of list) {
    const t = (l["time"] ?? {}) as J, start = num(t["total"]);
    if (start === undefined) continue;
    const cue = instrumental({ start: r3(start), end: r3(start), text: str(l["text"]) });
    open.add(cue);
    cues.push(cue);
  }
  return { cues: ends(cues, open), format: "lyrics-json" };
}

/** Read lyrics JSON (Spotify, Musixmatch richsync / subtitle, canonical) into a track. @tr Şarkı sözü JSON'unu bir parçaya okur. */
export function parse(text: string): CueTrack {
  let j: unknown;
  try { j = JSON.parse(text.replace(/^﻿/, "")); } catch {
    return { cues: [], format: "lyrics-json", warnings: [{ line: 1, message: "not JSON" }] };
  }
  if (Array.isArray(j)) {
    const list = arr(j);
    return list.some((l) => "ts" in l || "l" in l) ? richsync(list) : subtitle(list);
  }
  const root = (j && typeof j === "object" ? j : {}) as J;
  if (Array.isArray(root["cues"])) {
    const warnings: { line: number; message: string }[] = [];
    const cues = arr(root["cues"]).filter((c, i) => {
      const ok = typeof c["start"] === "number" && typeof c["end"] === "number" && typeof c["text"] === "string";
      if (!ok) warnings.push({ line: i + 1, message: "cue without start, end or text" });
      return ok;
    }) as unknown as Cue[];
    const track = { ...root, cues: cues.sort((a, b) => a.start - b.start), format: "json" } as CueTrack;
    if (warnings.length) track.warnings = warnings;
    return track;
  }
  return spotify(root);
}

/** Write a track as canonical JSON, or with style "spotify" as Spotify-style lyrics. @tr Bir parçayı JSON olarak yazar. */
export function write(track: CueTrack, options?: { fps?: number | undefined; style?: "json" | "spotify" | undefined }): string {
  if (options?.style !== "spotify") {
    const { warnings: _w, ...rest } = track;
    return JSON.stringify({ ...rest, format: "json" }, null, 2) + "\n";
  }
  const ms = (s: number): string => String(Math.round(s * 1000));
  const synced = track.cues.some((c) => c.words?.length);
  const lines = track.cues.map((c) => {
    const l: J = { startTimeMs: ms(c.start), words: c.text, syllables: [], endTimeMs: ms(c.end) };
    if (synced && c.words?.length) {
      let at = 0;
      l["syllables"] = c.words.map((w) => {
        const i = c.text.indexOf(w.text, at), s: J = { startTimeMs: ms(w.start), endTimeMs: ms(w.end) };
        if (i >= 0) { s["charIndex"] = i; s["numChars"] = w.text.length; at = i + w.text.length; } else s["text"] = w.text;
        return s;
      });
    }
    return l;
  });
  const ly: J = { syncType: synced ? "SYLLABLE_SYNCED" : "LINE_SYNCED", lines };
  if (track.lang) ly["language"] = track.lang;
  return JSON.stringify({ lyrics: ly }, null, 2) + "\n";
}

const codec: CaptionCodec = { parse, write };
export default codec;
