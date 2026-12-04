// Unified patches: write one from two texts (`--- a` / `+++ b` / `@@ -1,3 +1,4 @@`), read one back, apply one.
import { diffLines, hunks, splitLines, type DiffOptions, type LineKind } from "./core.ts";

/** One hunk of a patch: old and new ranges (1-based start, length) and its lines. */
export interface PatchHunk { aStart: number; aLen: number; bStart: number; bLen: number; lines: { kind: LineKind; text: string }[] }
/** One file of a patch. */
export interface Patch { from: string; to: string; hunks: PatchHunk[] }

const SIGN: Record<LineKind, string> = { same: " ", add: "+", del: "-" };
const range = (start: number, len: number): string => (len === 1 ? String(start) : `${start},${len}`);

/** The unified patch from `before` to `after` ("" when they are equal). */
export function formatPatch(before: string, after: string, o: DiffOptions & { from?: string | undefined; to?: string | undefined; context?: number | undefined } = {}): string {
  const lines = diffLines(before, after, o), hs = hunks(lines, o.context ?? 3);
  if (!hs.length) return "";
  const out = [`--- ${o.from ?? "a"}`, `+++ ${o.to ?? "b"}`];
  for (const h of hs) {
    out.push(`@@ -${range(h.aStart, h.aLen)} +${range(h.bStart, h.bLen)} @@`);
    for (let k = h.start; k < h.end; k++) { const l = lines[k]!; out.push(SIGN[l.kind] + (l.kind === "same" && l.old != null ? l.old : l.text)); }
  }
  return `${out.join("\n")}\n`;
}

const HEAD = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/;
/** Read a unified patch (one or more files). Lines it does not know (`diff --git`, `index …`) are skipped. */
export function parsePatch(text: string): Patch[] {
  const out: Patch[] = [];
  let file: Patch | null = null, hunk: PatchHunk | null = null;
  for (const line of splitLines(text)) {
    if (line.startsWith("--- ") && (!hunk || hunkDone(hunk))) { file = { from: line.slice(4).trim(), to: "", hunks: [] }; out.push(file); hunk = null; continue; }
    if (line.startsWith("+++ ") && file && !file.to && !hunk) { file.to = line.slice(4).trim(); continue; }
    const m = HEAD.exec(line);
    if (m) {
      if (!file) { file = { from: "", to: "", hunks: [] }; out.push(file); }
      hunk = { aStart: +m[1]!, aLen: m[2] == null ? 1 : +m[2], bStart: +m[3]!, bLen: m[4] == null ? 1 : +m[4], lines: [] };
      file.hunks.push(hunk);
      continue;
    }
    if (!hunk || hunkDone(hunk)) continue;
    const c = line[0], rest = line.slice(1);
    if (c === " " || line === "") hunk.lines.push({ kind: "same", text: rest });
    else if (c === "+") hunk.lines.push({ kind: "add", text: rest });
    else if (c === "-") hunk.lines.push({ kind: "del", text: rest });
    // "\ No newline at end of file" and anything else: skipped
  }
  return out;
}
function hunkDone(h: PatchHunk): boolean {
  let a = 0, b = 0;
  for (const l of h.lines) { if (l.kind !== "add") a++; if (l.kind !== "del") b++; }
  return a >= h.aLen && b >= h.bLen;
}

/**
 * Apply a patch (or its text) to `text`. Each hunk is looked for at its line first, then nearest to it (the file may
 * have moved a little); returns null when a hunk's old lines are not found.
 */
export function applyPatch(text: string, patch: Patch | string): string | null {
  const p = typeof patch === "string" ? parsePatch(patch)[0] : patch;
  if (!p) return text;
  const lines = splitLines(text);
  let shift = 0;
  for (const h of p.hunks) {
    const old = h.lines.filter((l) => l.kind !== "add").map((l) => l.text);
    const neu = h.lines.filter((l) => l.kind !== "del").map((l) => l.text);
    const base = h.aLen ? h.aStart - 1 : h.aStart, want = Math.max(0, base + shift);
    const fits = (at: number): boolean => at >= 0 && at + old.length <= lines.length && old.every((s, k) => lines[at + k] === s);
    let at = -1;
    for (let d = 0; d <= lines.length; d++) {
      if (fits(want - d)) { at = want - d; break; }
      if (fits(want + d)) { at = want + d; break; }
    }
    if (at < 0) return null;
    lines.splice(at, old.length, ...neu);
    // later hunks move by what this one added or removed, and by how far it was found from its line
    shift = at - base + neu.length - old.length;
  }
  return lines.length ? `${lines.join("\n")}\n` : "";
}
