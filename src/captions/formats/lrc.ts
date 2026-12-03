// LRC lyrics (.lrc): [ti:][ar:][al:][by:][offset:][length:] tags, one or more [mm:ss.xx] stamps per line, enhanced
// (A2) <mm:ss.xx> word times, duet parts (v1: / F: M: D:), background vocals in parentheses, a second line on the
// same stamp as its translation, empty stamps as line ends / instrumental breaks.
import type { Cue, CueTrack, CueWord } from "../model.ts";
import { formatTime } from "../time.ts";

/** Extra LRC write options. @tr LRC yazma seçenekleri. */
export interface LrcWriteOptions {
  /** Write word times (<mm:ss.xx>) when cues have words (default true); false writes plain lines. @tr Kelime zamanlarını yaz (varsayılan true). */
  enhanced?: boolean | undefined;
}

const META: [string, string][] = [["ti", "title"], ["ar", "artist"], ["al", "album"], ["au", "author"], ["by", "by"], ["length", "length"], ["re", "tool"], ["ve", "version"], ["offset", "offset"]];
const STAMP = /^\s*\[(\d+):(\d+)(?:[.:](\d+))?\]/;
const sec = (m: string, s: string, f?: string): number => Number(m) * 60 + Number(s) + (f ? Number(`0.${f}`) : 0);
const INSTRUMENTAL = /^(?:♪+|…|\.{3}|[[(]?(?:instrumental|enstrümantal|music|müzik)[\])]?)$/i;

function words(rest: string, start: number): { text: string; words?: CueWord[] } {
  const parts = rest.split(/<(\d+):(\d+)(?:[.:](\d+))?>/);
  if (parts.length < 4) return { text: rest.trim() };
  const segs: { t: number; s: string }[] = [];
  if (parts[0]!.trim()) segs.push({ t: start, s: parts[0]!.trimStart() });
  for (let i = 1; i < parts.length; i += 4) segs.push({ t: sec(parts[i]!, parts[i + 1]!, parts[i + 2]), s: parts[i + 3]! });
  const out: CueWord[] = [];
  segs.forEach((g, i) => {
    const prev = out[out.length - 1], lead = /^\s*/.exec(g.s)![0];
    if (prev && lead && !prev.text.endsWith(" ")) prev.text += " ";
    const s = g.s.slice(lead.length).replace(/\s+$/, " ");
    if (s.trim()) out.push({ start: g.t, end: segs[i + 1]?.t ?? NaN, text: s });
    else if (prev && isNaN(prev.end)) prev.end = g.t;
  });
  const last = out[out.length - 1];
  if (last) last.text = last.text.trimEnd();
  return { text: out.map((w) => w.text).join(""), words: out };
}

/** Read LRC text into a track (lines end where the next starts). @tr LRC metnini bir parçaya okur. */
export function parse(text: string, options: { lang?: string | undefined } = {}): CueTrack {
  const meta: Record<string, string> = {}, cues: Cue[] = [], at = new Map<number, Cue>();
  let speaker: string | undefined;
  for (const row of text.replace(/^﻿/, "").split(/\r\n?|\n/)) {
    // [bg: <mm:ss.xx> words …] (extended LRC): background vocals of the line before, timed by their own word stamps
    const bg = /^\s*\[bg:(.*)\]\s*$/i.exec(row);
    if (bg) {
      const first = /<(\d+):(\d+)(?:[.:](\d+))?>/.exec(bg[1]!);
      if (first) {
        const t0 = sec(first[1]!, first[2]!, first[3]), w = words(bg[1]!, t0);
        const cue: Cue = { start: t0, end: NaN, text: w.text.replace(/^\((.*)\)$/, "$1"), kind: "background" };
        if (w.words) { cue.words = w.words; cue.end = w.words[w.words.length - 1]!.end; }
        if (speaker) cue.speaker = speaker;
        if (cue.text) cues.push(cue);
      }
      continue;
    }
    const tag = /^\s*\[([a-z#]+):(.*)\]\s*$/i.exec(row);
    if (tag) { const k = META.find(([s]) => s === tag[1]!.toLowerCase())?.[1]; if (k) meta[k] = tag[2]!.trim(); continue; }
    const times: number[] = [];
    let rest = row, m: RegExpExecArray | null;
    while ((m = STAMP.exec(rest))) { times.push(sec(m[1]!, m[2]!, m[3])); rest = rest.slice(m[0].length); }
    if (!times.length) continue;
    rest = rest.replace(/^(\s*(?:<[\d:.]+>)?\s*)((?:[vV]\d+)+|[FMD]):\s*/, (_, a: string, s: string) => { speaker = s; return a; });
    const seen = new Set<Cue>();
    for (const t0 of times) {
      const w = words(rest, t0), key = Math.round(t0 * 100), first = at.get(key);
      if (first && !seen.has(first) && first.text && w.text && first.translation === undefined && first.kind !== "instrumental") { first.translation = w.text; continue; }
      const cue: Cue = { start: t0, end: NaN, text: w.text, kind: !w.text || INSTRUMENTAL.test(w.text) ? "instrumental" : /^\(.*\)$/.test(w.text) ? "background" : "lyric" };
      if (w.words) cue.words = w.words;
      if (speaker && cue.kind !== "instrumental") cue.speaker = speaker;
      seen.add(cue);
      if (!first) at.set(key, cue);
      cues.push(cue);
    }
  }
  const offset = Number(meta["offset"] ?? 0) / 1000 || 0;
  cues.sort((a, b) => a.start - b.start);
  const len = /^(\d+):(\d+)(?:\.(\d+))?$/.exec(meta["length"] ?? "");
  const total = len ? sec(len[1]!, len[2]!, len[3]) : NaN;
  cues.forEach((c, i) => {
    const next = cues.slice(i + 1).find((n) => n.start > c.start), lastWord = c.words?.[c.words.length - 1]?.end;
    c.end = next ? next.start : Math.max(total || 0, c.start + 5, lastWord || 0);
    for (const w of c.words ?? []) if (isNaN(w.end)) w.end = c.end;
    if (offset) { c.start -= offset; c.end -= offset; for (const w of c.words ?? []) { w.start -= offset; w.end -= offset; } }
  });
  // an empty stamp ends the line before it; a long one before more lyrics is an instrumental break
  const track: CueTrack = { cues: cues.filter((c, i) => c.text || (i < cues.length - 1 && c.end - c.start >= 2)), format: "lrc" };
  if (Object.keys(meta).length) track.meta = meta;
  if (options.lang) track.lang = options.lang;
  return track;
}

/** Write a track as LRC: plain, or enhanced with word times when cues have them. @tr Bir parçayı LRC olarak yazar (düz ya da kelime zamanlı). */
export function write(track: CueTrack, options: LrcWriteOptions = {}): string {
  const out: string[] = [], ts = (s: number): string => `[${formatTime(s, "lrc")}]`, meta = track.meta ?? {};
  for (const [tag, key] of META) if (meta[key] && key !== "offset") out.push(`[${tag}:${meta[key]}]`);
  let speaker: string | undefined;
  track.cues.forEach((c, i) => {
    const next = track.cues[i + 1];
    if (c.kind === "instrumental" && !c.text) { out.push(ts(c.start)); return; }
    const who = c.speaker && c.speaker !== speaker ? `${c.speaker}: ` : "";
    if (c.speaker) speaker = c.speaker;
    const w = c.words;
    const body = options.enhanced !== false && w?.length
      ? `${w.map((x) => `<${formatTime(x.start, "lrc")}>${x.text}`).join("")}<${formatTime(w[w.length - 1]!.end, "lrc")}>`
      : c.text.replace(/\n/g, " ");
    out.push(`${ts(c.start)}${who}${body}`);
    if (c.translation) out.push(`${ts(c.start)}${c.translation.replace(/\n/g, " ")}`);
    if (!next || next.start - c.end > 0.5) out.push(ts(c.end));
  });
  return `${out.join("\n")}\n`;
}
