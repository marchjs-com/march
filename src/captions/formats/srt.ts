// SubRip (.srt): numbered cues, "00:00:01,000 --> 00:00:02,500", <b><i><u><font color>, {\an8} positions. Reading is
// tolerant: dots or commas, missing numbers, missing blank lines, extra spaces.
import type { Cue, CueTrack } from "../model.ts";
import { parseTime, formatTime } from "../time.ts";
import { readMarkup, writeMarkup, isSound } from "../markup.ts";

const TIMING = /^\s*((?:\d+:)?\d+:\d+(?:[,.]\d+)?)\s*-->\s*((?:\d+:)?\d+:\d+(?:[,.]\d+)?)/;
const ASS: Record<string, string> = { i1: "<i>", i0: "</i>", b1: "<b>", b0: "</b>", u1: "<u>", u0: "</u>" };

/** Read SubRip text into a track. @tr SubRip metnini bir parçaya okur. */
export function parse(text: string, options: { lang?: string | undefined } = {}): CueTrack {
  const rows = text.replace(/^﻿/, "").replace(/\r\n?/g, "\n").split("\n"), cues: Cue[] = [], warnings: { line: number; message: string }[] = [];
  for (let i = 0; i < rows.length; i++) {
    const m = TIMING.exec(rows[i]!);
    if (!m) { if (rows[i]!.trim() && !/^\d+\s*$/.test(rows[i]!)) warnings.push({ line: i + 1, message: `Skipped: ${rows[i]!.slice(0, 40)}` }); continue; }
    const id = /^\s*(\d+)\s*$/.exec(rows[i - 1] ?? "")?.[1], body: string[] = [];
    while (++i < rows.length && rows[i]!.trim() !== "" && !TIMING.test(rows[i]!) && !(/^\d+\s*$/.test(rows[i]!) && TIMING.test(rows[i + 1] ?? ""))) body.push(rows[i]!.trim());
    i--;
    let anchor: number | undefined;
    const src = body.join("\n").replace(/\{\\an?(\d)\}/g, (_, n: string) => { anchor = Number(n); return ""; })
      .replace(/\{\\([ibu][01])\}/g, (_, k: string) => ASS[k]!).replace(/\{\\[^}]*\}/g, "");
    const mk = readMarkup(src), start = parseTime(m[1]!), end = parseTime(m[2]!);
    const cue: Cue = { start, end, text: mk.text };
    if (id) cue.id = id;
    if (mk.spans) cue.spans = mk.spans;
    if (anchor) cue.position = { anchor };
    if (isSound(mk.text)) cue.kind = "sound";
    cues.push(cue);
  }
  cues.sort((a, b) => a.start - b.start);
  const track: CueTrack = { cues, format: "srt" };
  if (options.lang) track.lang = options.lang;
  if (warnings.length) track.warnings = warnings;
  return track;
}

/** Write a track as SubRip. @tr Bir parçayı SubRip olarak yazar. */
export function write(track: CueTrack): string {
  return track.cues.map((c, i) => {
    const an = c.position?.anchor && c.position.anchor !== 2 ? `{\\an${c.position.anchor}}` : "";
    return `${i + 1}\n${formatTime(c.start, "srt")} --> ${formatTime(c.end, "srt")}\n${an}${writeMarkup(c, false)}\n`;
  }).join("\n");
}
