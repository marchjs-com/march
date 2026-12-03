// YouTube SBV for march/captions: blocks of "0:00:01.000,0:00:03.500" followed by text lines, separated by a blank line.
import type { CaptionCodec, Cue, CueTrack } from "../model.ts";
import { formatTime, parseTime } from "../time.ts";

const r3 = (n: number): number => Math.round(n * 1000) / 1000;
const STAMP = /^\s*(\d+:\d+:\d+(?:\.\d+)?)\s*,\s*(\d+:\d+:\d+(?:\.\d+)?)\s*$/;

/** Read SBV text into a track. @tr SBV metnini bir parçaya okur. */
export function parse(text: string): CueTrack {
  const cues: Cue[] = [], warnings: { line: number; message: string }[] = [];
  const lines = text.replace(/^﻿/, "").split(/\r\n|\r|\n/);
  let cue: Cue | null = null, body: string[] = [];
  const close = (): void => {
    if (cue) { cue.text = body.join("\n"); cues.push(cue); }
    cue = null; body = [];
  };
  lines.forEach((line, i) => {
    const m = STAMP.exec(line);
    if (m && !cue) { cue = { start: r3(parseTime(m[1]!)), end: r3(parseTime(m[2]!)), text: "" }; return; }
    if (!line.trim()) { close(); return; }
    if (cue) body.push(line.trimEnd());
    else warnings.push({ line: i + 1, message: "text without a time line" });
  });
  close();
  cues.sort((a, b) => a.start - b.start);
  const track: CueTrack = { cues, format: "sbv" };
  if (warnings.length) track.warnings = warnings;
  return track;
}

/** Write a track as SBV. @tr Bir parçayı SBV olarak yazar. */
export function write(track: CueTrack): string {
  return track.cues.map((c) => `${formatTime(c.start, "sbv")},${formatTime(c.end, "sbv")}\n`
    + c.text.split(/\r?\n/).filter((l) => l.trim()).join("\n")).join("\n\n") + "\n";
}

const codec: CaptionCodec = { parse, write };
export default codec;
