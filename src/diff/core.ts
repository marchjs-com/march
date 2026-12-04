// The diff engine's core: Myers' O(ND) difference in linear space (the "middle snake" split, run on an explicit stack,
// so a long comparison can stop and go on later), on any sequence of strings: lines, words or characters. Values are
// numbered once (equal keys, equal numbers) and compared as numbers. A comparison costlier than `maxCost` edits in one
// region gives that region up as "removed + added" instead of searching on (bounded time for unrelated texts).

/** What happened to an item: kept, added (only in the new sequence) or removed (only in the old one). */
export type LineKind = "same" | "add" | "del";

/** One line of a line diff. `a` / `b`: its 1-based line number in the old / new text (null on the side it is missing). */
export interface DiffLine {
  kind: LineKind;
  /** The text (the new one for a kept line). */
  text: string;
  /** The old text of a kept line when it differs (only with ignoreWhitespace / ignoreCase). */
  old?: string | undefined;
  a: number | null;
  b: number | null;
}

/** How lines (or words) are compared. */
export interface DiffOptions {
  /** Compare without any whitespace ("a  = b" equals "a=b"). */
  ignoreWhitespace?: boolean | undefined;
  /** Compare without letter case. */
  ignoreCase?: boolean | undefined;
  /** Edits searched in one region before it is given up as removed + added (default 2000). */
  maxCost?: number | undefined;
}

/** The text cut into lines ("\r\n" and "\r" count as "\n"; a final newline does not make an empty last line). */
export function splitLines(text: string | null | undefined): string[] {
  if (!text) return [];
  const lines = String(text).replace(/\r\n?/g, "\n").split("\n");
  if (lines[lines.length - 1] === "") lines.pop();
  return lines;
}

/** The comparison key of a text under the options. */
export function keyOf(o: DiffOptions = {}): (s: string) => string {
  const ws = !!o.ignoreWhitespace, ci = !!o.ignoreCase;
  if (!ws && !ci) return (s) => s;
  return (s) => { let k = ws ? s.replace(/\s+/g, "") : s; if (ci) k = k.toLowerCase(); return k; };
}

/** The matching of two sequences: `a[i]` is the index in b that item i of a is kept as (-1: removed); `b` likewise. */
export interface Matching { a: Int32Array; b: Int32Array }

function number(a: readonly string[], b: readonly string[], key: (s: string) => string): [Int32Array, Int32Array] {
  const map = new Map<string, number>();
  const id = (s: string): number => { const k = key(s); let v = map.get(k); if (v === undefined) map.set(k, (v = map.size)); return v; };
  const A = new Int32Array(a.length), B = new Int32Array(b.length);
  for (let i = 0; i < a.length; i++) A[i] = id(a[i]!);
  for (let j = 0; j < b.length; j++) B[j] = id(b[j]!);
  return [A, B];
}

// the split point of the region (middle snake, forward and backward searches meeting), or null past the cost limit
function split(A: Int32Array, B: Int32Array, aLo: number, aHi: number, bLo: number, bHi: number, maxCost: number): [number, number] | null {
  const N = aHi - aLo, M = bHi - bLo, delta = N - M, front = (delta & 1) !== 0;
  const maxD = Math.min(Math.ceil((N + M) / 2), maxCost), off = maxD, len = 2 * maxD + 2;
  const v1 = new Int32Array(len).fill(-1), v2 = new Int32Array(len).fill(-1);
  v1[off + 1] = 0; v2[off + 1] = 0;
  let k1start = 0, k1end = 0, k2start = 0, k2end = 0;
  for (let d = 0; d < maxD; d++) {
    for (let k1 = -d + k1start; k1 <= d - k1end; k1 += 2) {
      const o1 = off + k1;
      let x1 = k1 === -d || (k1 !== d && v1[o1 - 1]! < v1[o1 + 1]!) ? v1[o1 + 1]! : v1[o1 - 1]! + 1;
      let y1 = x1 - k1;
      while (x1 < N && y1 < M && A[aLo + x1] === B[bLo + y1]) { x1++; y1++; }
      v1[o1] = x1;
      if (x1 > N) k1end += 2;
      else if (y1 > M) k1start += 2;
      else if (front) {
        const o2 = off + delta - k1;
        if (o2 >= 0 && o2 < len && v2[o2] !== -1 && x1 >= N - v2[o2]!) return [x1, y1];
      }
    }
    for (let k2 = -d + k2start; k2 <= d - k2end; k2 += 2) {
      const o2 = off + k2;
      let x2 = k2 === -d || (k2 !== d && v2[o2 - 1]! < v2[o2 + 1]!) ? v2[o2 + 1]! : v2[o2 - 1]! + 1;
      let y2 = x2 - k2;
      while (x2 < N && y2 < M && A[aHi - 1 - x2] === B[bHi - 1 - y2]) { x2++; y2++; }
      v2[o2] = x2;
      if (x2 > N) k2end += 2;
      else if (y2 > M) k2start += 2;
      else if (!front) {
        const o1 = off + delta - k2;
        if (o1 >= 0 && o1 < len && v1[o1] !== -1) {
          const x1 = v1[o1]!, y1 = x1 - (o1 - off);
          if (x1 >= N - x2) return [x1, y1];
        }
      }
    }
  }
  return null;
}

/**
 * The matching, step by step: each step settles one region (common start and end kept, then split in two). Run it to
 * the end at once (`for (const _ of steps) ;`) or a few steps at a time between frames (diffAsync).
 */
export function* matchSteps(A: Int32Array, B: Int32Array, m: Matching, maxCost = 2000): Generator<void, void, void> {
  m.a.fill(-1); m.b.fill(-1);
  const stack: number[] = [0, A.length, 0, B.length];
  while (stack.length) {
    let bHi = stack.pop()!, bLo = stack.pop()!, aHi = stack.pop()!, aLo = stack.pop()!;
    while (aLo < aHi && bLo < bHi && A[aLo] === B[bLo]) { m.a[aLo] = bLo; m.b[bLo] = aLo; aLo++; bLo++; }
    while (aLo < aHi && bLo < bHi && A[aHi - 1] === B[bHi - 1]) { aHi--; bHi--; m.a[aHi] = bHi; m.b[bHi] = aHi; }
    if (aLo === aHi || bLo === bHi) continue;
    const s = split(A, B, aLo, aHi, bLo, bHi, maxCost);
    // past the limit (or a split that would not shrink the region): the region stays removed + added
    if (s && !(s[0] === 0 && s[1] === 0) && !(s[0] === aHi - aLo && s[1] === bHi - bLo)) stack.push(aLo, aLo + s[0], bLo, bLo + s[1], aLo + s[0], aHi, bLo + s[1], bHi);
    yield;
  }
}

/** Match two sequences of strings (compared by `key`). */
export function match(a: readonly string[], b: readonly string[], o: DiffOptions = {}): Matching {
  const [A, B] = number(a, b, keyOf(o));
  const m: Matching = { a: new Int32Array(A.length), b: new Int32Array(B.length) };
  for (const _ of matchSteps(A, B, m, o.maxCost)) { /* to the end */ }
  return m;
}

/** One item of a sequence diff: its kind and its index in the old (`a`) and new (`b`) sequence. */
export interface DiffItem<T> { kind: LineKind; value: T; a: number | null; b: number | null }

/** Walk a matching in order: removed items of a run come before the added ones. */
export function walk<T>(a: readonly T[], b: readonly T[], m: Matching): DiffItem<T>[] {
  const out: DiffItem<T>[] = [];
  let i = 0, j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && m.a[i] === -1) { out.push({ kind: "del", value: a[i]!, a: i, b: null }); i++; }
    else if (j < b.length && m.b[j] === -1) { out.push({ kind: "add", value: b[j]!, a: null, b: j }); j++; }
    else { out.push({ kind: "same", value: b[j]!, a: i, b: j }); i++; j++; }
  }
  return out;
}

/** Diff two arrays of strings (lines, words, names…). */
export function diffArrays(a: readonly string[], b: readonly string[], o: DiffOptions = {}): DiffItem<string>[] {
  return walk(a, b, match(a, b, o));
}

function toLines(a: readonly string[], b: readonly string[], m: Matching): DiffLine[] {
  return walk(a, b, m).map((x) => {
    const line: DiffLine = { kind: x.kind, text: x.value, a: x.a == null ? null : x.a + 1, b: x.b == null ? null : x.b + 1 };
    if (x.kind === "same" && a[x.a!] !== x.value) line.old = a[x.a!];
    return line;
  });
}

/** Line diff of two texts: `diffLines(before, after, { ignoreWhitespace: true })`. */
export function diffLines(before: string | readonly string[], after: string | readonly string[], o: DiffOptions = {}): DiffLine[] {
  const a = typeof before === "string" ? splitLines(before) : before, b = typeof after === "string" ? splitLines(after) : after;
  return toLines(a, b, match(a, b, o));
}

/** Options of diffAsync: how long one slice may run, and a signal that stops it. */
export interface AsyncDiffOptions extends DiffOptions {
  /** Milliseconds of work between two yields to the page (default 8). */
  slice?: number | undefined;
  signal?: AbortSignal | undefined;
}

const pause = (): Promise<void> => {
  const s = (globalThis as { scheduler?: { yield?: () => Promise<void> } }).scheduler;
  return s?.yield ? s.yield() : new Promise((r) => setTimeout(r, 0));
};
const now = (): number => (globalThis.performance ? performance.now() : Date.now());

/** The line diff without blocking the page: it works in slices and lets the page breathe between them. */
export async function diffAsync(before: string | readonly string[], after: string | readonly string[], o: AsyncDiffOptions = {}): Promise<DiffLine[]> {
  const a = typeof before === "string" ? splitLines(before) : before, b = typeof after === "string" ? splitLines(after) : after;
  const [A, B] = number(a, b, keyOf(o));
  const m: Matching = { a: new Int32Array(A.length), b: new Int32Array(B.length) };
  const slice = o.slice ?? 8;
  let t = now();
  for (const _ of matchSteps(A, B, m, o.maxCost)) {
    if (now() - t < slice) continue;
    await pause();
    if (o.signal?.aborted) throw new DOMException("Aborted", "AbortError");
    t = now();
  }
  return toLines(a, b, m);
}

/** Added and removed line counts. */
export function stats(lines: readonly DiffLine[]): { added: number; removed: number } {
  let added = 0, removed = 0;
  for (const l of lines) { if (l.kind === "add") added++; else if (l.kind === "del") removed++; }
  return { added, removed };
}

// ------------------------------------------------------------------ words and characters inside a changed line

/** A piece of a line; `changed` pieces are what differs from the other side. */
export interface Segment { text: string; changed: boolean }
/** "word" (default), "char" or "none" (no highlight inside lines). */
export type Granularity = "word" | "char" | "none";

const WORDS = /[\p{L}\p{N}_]+|\s+|[^\p{L}\p{N}_\s]/gu;
/** The text cut into words, runs of spaces and single signs ("word") or into characters ("char"). */
export function tokens(text: string, granularity: Granularity = "word"): string[] {
  return granularity === "char" ? Array.from(text) : text.match(WORDS) ?? [];
}

function pieces(items: DiffItem<string>[], side: "a" | "b"): Segment[] {
  const out: Segment[] = [];
  for (const x of items) {
    if (x.kind === (side === "a" ? "add" : "del")) continue;
    const changed = x.kind !== "same";
    const last = out[out.length - 1];
    if (last && last.changed === changed) last.text += x.value; else out.push({ text: x.value, changed });
  }
  return out;
}

/**
 * What changed inside a line: the old and the new line as pieces, and how alike they are (0–1: the share of
 * characters kept). A low similarity means the line was rewritten: highlighting pieces would not help there.
 */
export function diffWords(before: string, after: string, o: DiffOptions & { granularity?: Granularity | undefined } = {}): { a: Segment[]; b: Segment[]; similarity: number } {
  if (o.granularity === "none") return { a: [{ text: before, changed: false }], b: [{ text: after, changed: false }], similarity: before === after ? 1 : 0 };
  const items = diffArrays(tokens(before, o.granularity), tokens(after, o.granularity), o);
  let kept = 0;
  for (const x of items) if (x.kind === "same") kept += x.value.length;
  const total = before.length + after.length;
  return { a: pieces(items, "a"), b: pieces(items, "b"), similarity: total ? (2 * kept) / total : 1 };
}

// ------------------------------------------------------------------ hunks and hidden regions

/** A hunk: a run of changes with its context lines. `start` / `end`: indexes in the diff's lines; old and new ranges as in a unified patch. */
export interface Hunk {
  /** Its number, from 0. */
  id: number;
  start: number;
  end: number;
  /** The first and last (exclusive) changed line of the hunk, as indexes in the diff's lines. */
  changeStart: number;
  changeEnd: number;
  aStart: number; aLen: number; bStart: number; bLen: number;
  added: number; removed: number;
}

/** Group changes into hunks with `context` kept lines around them (two runs closer than 2 × context join). */
export function hunks(lines: readonly DiffLine[], context = 3): Hunk[] {
  const ctx = Math.max(0, context), out: Hunk[] = [];
  let i = 0;
  while (i < lines.length) {
    if (lines[i]!.kind === "same") { i++; continue; }
    const first = i;
    let last = i;
    // extend while the next change is close enough
    for (let j = i + 1; j < lines.length; j++) {
      if (lines[j]!.kind === "same") continue;
      if (j - last - 1 > 2 * ctx) break;
      last = j;
    }
    const start = Math.max(0, first - ctx), end = Math.min(lines.length, last + 1 + ctx);
    let aBefore = 0, bBefore = 0, aLen = 0, bLen = 0, added = 0, removed = 0;
    for (let k = 0; k < start; k++) { if (lines[k]!.a != null) aBefore++; if (lines[k]!.b != null) bBefore++; }
    for (let k = start; k < end; k++) {
      const l = lines[k]!;
      if (l.a != null) aLen++;
      if (l.b != null) bLen++;
      if (l.kind === "add") added++; else if (l.kind === "del") removed++;
    }
    out.push({ id: out.length, start, end, changeStart: first, changeEnd: last + 1, aStart: aLen ? aBefore + 1 : aBefore, aLen, bStart: bLen ? bBefore + 1 : bBefore, bLen, added, removed });
    i = last + 1;
  }
  return out;
}

/** A shown line, or a run of hidden kept lines `[from, to)` (indexes in the diff's lines). */
export type ViewItem = { t: "line"; i: number } | { t: "gap"; from: number; to: number };

/**
 * The lines to show: changes with `context` kept lines around them; longer kept runs fold into gaps (unless their
 * first index is in `open`). A gap of one line is not worth a button: the line is shown.
 */
export function fold(lines: readonly DiffLine[], context = 3, open: ReadonlySet<number> = new Set()): ViewItem[] {
  const ctx = Math.max(0, context), n = lines.length, near = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    if (lines[i]!.kind === "same") continue;
    for (let k = Math.max(0, i - ctx); k <= Math.min(n - 1, i + ctx); k++) near[k] = 1;
  }
  const out: ViewItem[] = [];
  let i = 0;
  while (i < n) {
    if (near[i]) { out.push({ t: "line", i }); i++; continue; }
    let j = i;
    while (j < n && !near[j]) j++;
    if (j - i > 1 && !open.has(i)) out.push({ t: "gap", from: i, to: j });
    else for (let k = i; k < j; k++) out.push({ t: "line", i: k });
    i = j;
  }
  return out;
}
