// march/git — line diffs (on march/diff's engine), hunks (what a diff view and hunk staging use), patches, and the three-way line merge
// (diff3) a merge, rebase, cherry-pick or stash apply runs on text files.

import { match } from "../diff/core.ts";
import { merge3 as mergeChunks } from "../diff/merge.ts";

export type Edit = { op: "=" | "-" | "+"; a: number; b: number };   // a: line in old, b: line in new

/** Splits text into lines, each keeping its "\n" (so a missing final newline is a real difference). */
export const splitLines = (s: string): string[] => (s ? s.match(/[^\n]*\n|[^\n]+$/g)! : []);

/**
 * The shortest edit script between two line arrays: march/diff's Myers matching (the one diff engine, linear space),
 * walked into "=" / "-" / "+" steps (removed lines of a run before the added ones).
 */
export function diffLines(a: string[], b: string[]): Edit[] {
  const m = match(a, b, { maxCost: Infinity });
  const out: Edit[] = [];
  let i = 0, j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && m.a[i] === -1) out.push({ op: "-", a: i++, b: j });
    else if (j < b.length && m.b[j] === -1) out.push({ op: "+", a: i, b: j++ });
    else out.push({ op: "=", a: i++, b: j++ });
  }
  return out;
}

export interface HunkLine { op: " " | "-" | "+"; text: string; a?: number | undefined; b?: number | undefined }
/** A change block with its context: old start/count, new start/count (1-based, as in a unified diff), and its lines. */
export interface Hunk { oldStart: number; oldLines: number; newStart: number; newLines: number; lines: HunkLine[] }

/** Groups a diff into hunks with `context` unchanged lines around each change. */
export function hunks(oldText: string, newText: string, context = 3): Hunk[] {
  const a = splitLines(oldText), b = splitLines(newText), edits = diffLines(a, b), out: Hunk[] = [];
  const changed = edits.map((e) => e.op !== "=");
  for (let i = 0; i < edits.length;) {
    if (!changed[i]) { i++; continue; }
    let start = Math.max(0, i - context), end = i;
    // extend while another change is within 2*context lines
    for (;;) {
      while (end < edits.length && changed[end]) end++;
      let j = end; while (j < edits.length && !changed[j] && j - end < 2 * context) j++;
      if (j < edits.length && changed[j] && j - end < 2 * context) { end = j; continue; }
      end = Math.min(edits.length, end + context); break;
    }
    const lines: HunkLine[] = edits.slice(start, end).map((e) =>
      e.op === "=" ? { op: " ", text: a[e.a]!, a: e.a, b: e.b } : e.op === "-" ? { op: "-", text: a[e.a]!, a: e.a } : { op: "+", text: b[e.b]!, b: e.b });
    const first = edits[start];
    const oldLines = lines.filter((l) => l.op !== "+").length, newLines = lines.filter((l) => l.op !== "-").length;
    out.push({ oldStart: oldLines ? first!.a + 1 : first!.a, oldLines, newStart: newLines ? first!.b + 1 : first!.b, newLines, lines });
    i = end;
  }
  return out;
}

/** A unified diff (`diff --git` style body) of one file. */
export function unifiedDiff(path: string, oldText: string, newText: string, context = 3): string {
  const hs = hunks(oldText, newText, context);
  if (!hs.length) return "";
  let s = `--- a/${path}\n+++ b/${path}\n`;
  for (const h of hs) {
    s += `@@ -${h.oldStart},${h.oldLines} +${h.newStart},${h.newLines} @@\n`;
    for (const l of h.lines) s += l.op + l.text + (l.text.endsWith("\n") ? "" : "\n\\ No newline at end of file\n");
  }
  return s;
}

/**
 * Applies chosen hunks of `oldText → newText` to `oldText` (hunk staging: the index gets only the hunks the user picked;
 * unstaging is the same call from the other side). `pick(i)` says whether hunk i is applied.
 */
export function applyHunks(oldText: string, newText: string, pick: (i: number) => boolean, context = 3): string {
  const a = splitLines(oldText), hs = hunks(oldText, newText, context);
  const out: string[] = []; let pos = 0;
  hs.forEach((h, i) => {
    if (!pick(i)) return;
    const start = h.lines.find((l) => l.a !== undefined)?.a ?? h.oldStart;
    while (pos < start) out.push(a[pos++]!);
    for (const l of h.lines) { if (l.op === " ") { out.push(a[pos++]!); } else if (l.op === "-") pos++; else out.push(l.text); }
  });
  while (pos < a.length) out.push(a[pos++]!);
  return out.join("");
}

export interface MergeResult { text: string; conflicts: number }
/**
 * Three-way line merge: changes from both sides on top of `base`; where both changed the same lines differently the
 * result carries git's conflict markers (`<<<<<<< ours`, `=======`, `>>>>>>> theirs`) and `conflicts` counts them.
 */
export function merge3(base: string, ours: string, theirs: string, labels = { ours: "ours", theirs: "theirs" }): MergeResult {
  if (ours === theirs) return { text: ours, conflicts: 0 };
  if (base === ours) return { text: theirs, conflicts: 0 };
  if (base === theirs) return { text: ours, conflicts: 0 };
  // march/diff's three-way merge on lines that keep their "\n" (so a missing final newline is a real difference)
  const m = mergeChunks(splitLines(base), splitLines(ours), splitLines(theirs), { maxCost: Infinity });
  const nl = (s: readonly string[]): string => (s.length && !s[s.length - 1]!.endsWith("\n") ? "\n" : "");
  const out = m.chunks.flatMap((c) => (c.kind === "clean" ? c.lines
    : [`<<<<<<< ${labels.ours}\n`, ...c.ours, nl(c.ours), "=======\n", ...c.theirs, nl(c.theirs), `>>>>>>> ${labels.theirs}\n`]));
  return { text: out.join(""), conflicts: m.conflicts };
}
