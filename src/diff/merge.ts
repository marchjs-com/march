// Three-way merge (diff3): base, ours and theirs → runs that merge by themselves and conflicts. A region changed on
// one side only takes that side; changed the same way on both sides, once; changed differently, a conflict.
import { match, splitLines, type DiffOptions } from "./core.ts";

/** A run that merged by itself; `from` says where its lines came from. */
export interface CleanChunk { kind: "clean"; lines: string[]; from: "base" | "ours" | "theirs" | "both" }
/** A conflict: the region in the base and what each side made of it. `index`: its number, from 0. */
export interface ConflictChunk { kind: "conflict"; index: number; base: string[]; ours: string[]; theirs: string[]; baseStart: number }
export type MergeChunk = CleanChunk | ConflictChunk;
export interface MergeResult {
  chunks: MergeChunk[];
  conflicts: number;
  /** The merged text, conflicts written with markers (<<<<<<< ours / ======= / >>>>>>> theirs). */
  text: string;
}
/** How a conflict is settled: one side, both (ours first, or theirs first), or your own text. */
export type Resolution = "ours" | "theirs" | "both" | "both-theirs-first" | { text: string };

const sameList = (a: readonly string[], b: readonly string[]): boolean => a.length === b.length && a.every((s, i) => s === b[i]);

/** Merge `ours` and `theirs`, both edited from `base`. */
export function merge3(base: string | readonly string[], ours: string | readonly string[], theirs: string | readonly string[], o: DiffOptions & { labels?: { ours?: string; theirs?: string } | undefined } = {}): MergeResult {
  const B = typeof base === "string" ? splitLines(base) : base, O = typeof ours === "string" ? splitLines(ours) : ours, T = typeof theirs === "string" ? splitLines(theirs) : theirs;
  const mo = match(B, O, o).a, mt = match(B, T, o).a;
  const chunks: MergeChunk[] = [];
  let conflicts = 0;
  const clean = (lines: readonly string[], from: CleanChunk["from"]): void => {
    if (!lines.length) return;
    const last = chunks[chunks.length - 1];
    if (last?.kind === "clean") { last.lines.push(...lines); if (last.from !== from) last.from = last.from === "base" ? from : from === "base" ? last.from : "both"; }
    else chunks.push({ kind: "clean", lines: [...lines], from });
  };
  let i = 0, p = 0, q = 0;
  while (i < B.length || p < O.length || q < T.length) {
    // lines kept by both sides, in step
    let k = 0;
    while (i + k < B.length && mo[i + k] === p + k && mt[i + k] === q + k) k++;
    if (k) { clean(B.slice(i, i + k), "base"); i += k; p += k; q += k; continue; }
    // the next base line both sides kept ends the unstable region
    let j = i;
    while (j < B.length && (mo[j] === -1 || mt[j] === -1)) j++;
    const pEnd = j < B.length ? mo[j]! : O.length, qEnd = j < B.length ? mt[j]! : T.length;
    const b = B.slice(i, j), x = O.slice(p, pEnd), y = T.slice(q, qEnd);
    if (sameList(x, b)) clean(y, "theirs");
    else if (sameList(y, b)) clean(x, "ours");
    else if (sameList(x, y)) clean(x, "both");
    else chunks.push({ kind: "conflict", index: conflicts++, base: b, ours: [...x], theirs: [...y], baseStart: i + 1 });
    i = j; p = pEnd; q = qEnd;
  }
  const L = o.labels ?? {};
  const text = chunks.flatMap((c) => (c.kind === "clean" ? c.lines : [`<<<<<<< ${L.ours ?? "ours"}`, ...c.ours, "=======", ...c.theirs, `>>>>>>> ${L.theirs ?? "theirs"}`])).join("\n");
  return { chunks, conflicts, text: text ? `${text}\n` : "" };
}

/** The lines a resolution gives a conflict. */
export function resolveConflict(c: ConflictChunk, r: Resolution): string[] {
  if (r === "ours") return c.ours;
  if (r === "theirs") return c.theirs;
  if (r === "both") return [...c.ours, ...c.theirs];
  if (r === "both-theirs-first") return [...c.theirs, ...c.ours];
  return splitLines(r.text);
}

/** The merged text with each conflict settled by `picks[index]` (an unsettled one keeps its markers). */
export function resolveMerge(m: MergeResult, picks: readonly (Resolution | null | undefined)[], labels: { ours?: string; theirs?: string } = {}): string {
  const lines = m.chunks.flatMap((c) => {
    if (c.kind === "clean") return c.lines;
    const r = picks[c.index];
    return r ? resolveConflict(c, r) : [`<<<<<<< ${labels.ours ?? "ours"}`, ...c.ours, "=======", ...c.theirs, `>>>>>>> ${labels.theirs ?? "theirs"}`];
  });
  return lines.length ? `${lines.join("\n")}\n` : "";
}
