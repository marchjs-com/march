// Work on parsed tracks: retime (shift / scale / fps), find the cue at a time, check and fix timing. Pure functions.
import type { Cue, CueTrack } from "./model.ts";
import { t } from "../core/i18n.ts";
import { clamp } from "../core/util.ts";

/** Every time in a track mapped through `f` (cues, words, chapters, thumbnails): a new track. @tr Bir parçadaki bütün zamanları `f` ile dönüştürür. */
export function mapTimes(track: CueTrack, f: (sec: number) => number): CueTrack {
  const out: CueTrack = { ...track, cues: track.cues.map((c) => ({ ...c, start: f(c.start), end: f(c.end), ...(c.words ? { words: c.words.map((w) => ({ ...w, start: f(w.start), end: f(w.end) })) } : {}) })) };
  if (track.chapters) out.chapters = track.chapters.map((c) => ({ ...c, start: f(c.start), ...(c.end != null ? { end: f(c.end) } : {}) }));
  if (track.thumbnails) out.thumbnails = track.thumbnails.map((c) => ({ ...c, start: f(c.start), end: f(c.end) }));
  return out;
}

/** Move every time by `sec` (negative: earlier). @tr Bütün zamanları `sec` saniye kaydırır (eksi: daha erken). */
export const shiftCues = (track: CueTrack, sec: number): CueTrack => mapTimes(track, (x) => x + sec);
/** Multiply every time by `factor` (drift fixes). @tr Bütün zamanları `factor` ile çarpar. */
export const scaleCues = (track: CueTrack, factor: number): CueTrack => mapTimes(track, (x) => x * factor);
/** Retime a track made for a `from` fps video to a `to` fps one (25 ↔ 23.976). @tr `from` kare hızlı videoya göre yapılmış parçayı `to` kare hızına uyarlar. */
export const convertFps = (track: CueTrack, from: number, to: number): CueTrack => ({ ...scaleCues(track, from / to), fps: to });

const maxDur = new WeakMap<readonly Cue[], number>();
/** Index of the last cue starting at or before `t` (binary search), -1 before the first. */
function lastStarted(cues: readonly Cue[], t: number): number {
  let lo = 0, hi = cues.length - 1, r = -1;
  while (lo <= hi) { const m = (lo + hi) >> 1; if (cues[m]!.start <= t) { r = m; lo = m + 1; } else hi = m - 1; }
  return r;
}

/**
 * Every cue showing at time `t` (start ≤ t < end), in start order; overlapping cues are all returned. Cues must be
 * sorted by start.
 * @tr `t` anında görünen bütün ipuçları (üst üste binenler dahil); ipuçları başlangıca göre sıralı olmalı.
 */
export const cueAt = (cues: readonly Cue[], t: number): Cue[] => active(cues, t).map((i) => cues[i]!);

function active(cues: readonly Cue[], t: number): number[] {
  let d = maxDur.get(cues);
  if (d === undefined) { d = 0; for (const c of cues) d = Math.max(d, c.end - c.start); maxDur.set(cues, d); }
  const out: number[] = [];
  for (let i = lastStarted(cues, t); i >= 0 && cues[i]!.start >= t - d; i--) if (t < cues[i]!.end) out.unshift(i);
  return out;
}

/** Index of the latest-starting cue showing at `t`, -1 when none. @tr `t` anında görünen (en son başlayan) ipucunun sırası; yoksa -1. */
export function cueIndexAt(cues: readonly Cue[], t: number): number {
  return active(cues, t).pop() ?? -1;
}

/** Index of the word sung / spoken at `t` (the last one started), -1 before the first or without words. @tr `t` anındaki kelimenin sırası. */
export function activeWord(cue: Cue, t: number): number {
  const w = cue.words ?? [];
  let i = -1;
  while (i + 1 < w.length && w[i + 1]!.start <= t) i++;
  return i;
}

/**
 * Lyrics lines without an end (missing, NaN or not after the start) end where the next one starts; the last one gets
 * `lastEnd` or start + 5 s. Returns new cues.
 * @tr Bitişi olmayan satırlar bir sonrakinin başında biter; sonuncusu `lastEnd` ya da başlangıç + 5 sn.
 */
export function fillEnds(cues: readonly Cue[], lastEnd?: number): Cue[] {
  return cues.map((c, i) => {
    if (c.end > c.start) return c;
    const next = cues.slice(i + 1).find((n) => n.start > c.start);
    return { ...c, end: next ? next.start : Math.max(lastEnd ?? 0, c.start + 5) };
  });
}

/** What `validateCues` checks (defaults: 0.5 s, 25 chars/s, no gap, 42 chars, 2 lines). @tr `validateCues` ayarları. */
export interface ValidateOptions {
  /** Shortest cue, seconds. @tr En kısa ipucu (sn). */
  minDuration?: number | undefined;
  /** Most characters per second. @tr Saniyede en çok karakter. */
  maxCps?: number | undefined;
  /** Smallest gap between cues, seconds. @tr İpuçları arasındaki en küçük boşluk (sn). */
  minGap?: number | undefined;
  /** Longest line in characters. @tr En uzun satır (karakter). */
  maxLineLength?: number | undefined;
  /** Most lines per cue. @tr İpucu başına en çok satır. */
  maxLines?: number | undefined;
}

/** A problem `validateCues` found. @tr `validateCues`'un bulduğu sorun. */
export interface CueIssue {
  /** Index of the cue. @tr İpucunun sırası. */
  index: number;
  kind: "overlap" | "order" | "too-fast" | "too-short" | "empty" | "long-line" | "too-many-lines" | "negative";
  /** Readable text (translated). @tr Okunur açıklama (çevrilmiş). */
  message: string;
  /** Returns the track with this issue fixed, when a safe fix exists. @tr Güvenli düzeltme varsa sorunu düzeltilmiş parçayı döndürür. */
  fix?: (() => CueTrack) | undefined;
}

const SAFE: CueIssue["kind"][] = ["empty", "negative", "order", "too-short", "too-fast", "overlap", "long-line"];
const settings = (o: ValidateOptions = {}) => ({ minDuration: o.minDuration ?? 0.5, maxCps: o.maxCps ?? 25, minGap: o.minGap ?? 0, maxLineLength: o.maxLineLength ?? 42, maxLines: o.maxLines ?? 2 });
const lines = (c: Cue): string[] => c.text.split("\n");
const silent = (c: Cue): boolean => c.kind === "instrumental" || c.kind === "chapter";
const issueOpts = new WeakMap<CueIssue, ValidateOptions>();

/** Split a line at the space nearest its middle. */
function balance(line: string): string {
  const mid = line.length / 2;
  let best = -1;
  for (let i = line.indexOf(" "); i >= 0; i = line.indexOf(" ", i + 1)) if (best < 0 || Math.abs(i - mid) < Math.abs(best - mid)) best = i;
  return best < 0 ? line : `${line.slice(0, best)}\n${line.slice(best + 1)}`;
}

/**
 * Check a track's timing and text (overlaps, order, reading speed, too short, empty, long or too many lines, negative
 * times). Each issue has a readable message and, when one is safe, a `fix()`.
 * @tr Bir parçanın zamanlamasını ve metnini denetler; her sorunun okunur iletisi ve güvenliyse `fix()` düzeltmesi vardır.
 */
export function validateCues(track: CueTrack, options?: ValidateOptions): CueIssue[] {
  const o = settings(options), out: CueIssue[] = [], cues = track.cues;
  const add = (index: number, kind: CueIssue["kind"], message: string): void => {
    const issue: CueIssue = { index, kind, message };
    if (SAFE.includes(kind) && (kind !== "long-line" || (lines(cues[index]!).length === 1 && !cues[index]!.spans && !cues[index]!.words))) issue.fix = () => fixCues(track, [issue]);
    issueOpts.set(issue, options ?? {});
    out.push(issue);
  };
  cues.forEach((c, i) => {
    const n = i + 1, prev = cues[i - 1], dur = c.end - c.start, chars = c.text.replace(/\s+/g, " ").trim().length;
    if (c.start < 0 || dur < 0) add(i, "negative", t`Cue ${n} has a negative time or ends before it starts`);
    if (!chars && !silent(c)) add(i, "empty", t`Cue ${n} is empty`);
    if (prev && c.start < prev.start) add(i, "order", t`Cue ${n} starts before the previous one`);
    else if (prev && c.start < prev.end) add(i, "overlap", t`Cue ${n} overlaps the previous one`);
    else if (prev && c.start - prev.end < o.minGap) add(i, "overlap", t`Cue ${n} is too close to the previous one`);
    if (dur >= 0 && dur < o.minDuration - 1e-9 && !silent(c)) add(i, "too-short", t`Cue ${n} is shown for too short a time`);
    if (dur > 0 && chars / dur > o.maxCps + 1e-9) add(i, "too-fast", t`Cue ${n} is too fast to read (${Math.round(chars / dur)} characters a second)`);
    if (lines(c).some((l) => l.length > o.maxLineLength)) add(i, "long-line", t`Cue ${n} has a line longer than ${o.maxLineLength} characters`);
    if (lines(c).length > o.maxLines) add(i, "too-many-lines", t`Cue ${n} has more than ${o.maxLines} lines`);
  });
  return out;
}

/**
 * Apply every safe fix: drop empty cues, clamp negative times, sort, lengthen short or fast cues up to the next one,
 * trim overlaps, split long single lines in two. Pass issues from `validateCues` (only those are fixed) or its options.
 * Returns a new track.
 * @tr Bütün güvenli düzeltmeleri uygular (boşları siler, sıralar, kısa/hızlıları uzatır, çakışmaları kırpar, uzun satırı böler).
 */
export function fixCues(track: CueTrack, issues?: CueIssue[] | ValidateOptions): CueTrack {
  const list = Array.isArray(issues) ? issues : validateCues(track, issues);
  const o = settings(Array.isArray(issues) ? (issues[0] && issueOpts.get(issues[0])) : issues);
  const cues = track.cues.map((c) => ({ ...c }));
  const want = new Map<Cue, Set<string>>();
  for (const is of list) if (is.fix) {
    const c = cues[is.index];
    if (c && SAFE.includes(is.kind)) (want.get(c) ?? want.set(c, new Set()).get(c)!).add(is.kind);
  }
  const has = (c: Cue, k: string): boolean => !!want.get(c)?.has(k);
  let next = cues.filter((c) => !has(c, "empty"));
  for (const c of next) if (has(c, "negative")) { c.start = Math.max(0, c.start); if (c.end < c.start) c.end = c.start + o.minDuration; }
  if (next.some((c) => has(c, "order"))) next = next.sort((a, b) => a.start - b.start);
  next.forEach((c, i) => {
    const after = next[i + 1], limit = after ? after.start - o.minGap : Infinity;
    if (has(c, "too-short") || has(c, "too-fast")) {
      const need = c.start + Math.max(o.minDuration, c.text.replace(/\s+/g, " ").trim().length / o.maxCps);
      c.end = clamp(need, c.end, limit);
    }
    if (after && has(after, "overlap") && limit > c.start && c.end > limit) c.end = limit;
    if (has(c, "long-line")) c.text = balance(c.text);
  });
  return { ...track, cues: next };
}
