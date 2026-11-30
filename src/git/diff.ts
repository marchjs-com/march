// march/git — line diffs (Myers), hunks (what a diff view and hunk staging use), patches, and the three-way line merge
// (diff3) a merge, rebase, cherry-pick or stash apply runs on text files.

export type Edit = { op: "=" | "-" | "+"; a: number; b: number };   // a: line in old, b: line in new

/** Splits text into lines, each keeping its "\n" (so a missing final newline is a real difference). */
export const splitLines = (s: string): string[] => (s ? s.match(/[^\n]*\n|[^\n]+$/g)! : []);

/** The shortest edit script between two line arrays (Myers O(ND), common prefix/suffix trimmed first). */
export function diffLines(a: string[], b: string[]): Edit[] {
  let pre = 0; while (pre < a.length && pre < b.length && a[pre] === b[pre]) pre++;
  let suf = 0; while (suf < a.length - pre && suf < b.length - pre && a[a.length - 1 - suf] === b[b.length - 1 - suf]) suf++;
  const A = a.slice(pre, a.length - suf), B = b.slice(pre, b.length - suf);
  const n = A.length, m = B.length, max = n + m, off = max + 1;
  const out: Edit[] = [];
  for (let i = 0; i < pre; i++) out.push({ op: "=", a: i, b: i });
  if (n === 0 || m === 0) {
    for (let i = 0; i < n; i++) out.push({ op: "-", a: pre + i, b: pre });
    for (let j = 0; j < m; j++) out.push({ op: "+", a: pre + n, b: pre + j });
  } else {
    // intern the lines so comparisons are integer comparisons
    const ids = new Map<string, number>(), ai = A.map((l) => ids.get(l) ?? (ids.set(l, ids.size), ids.size - 1)), bi = B.map((l) => ids.get(l) ?? (ids.set(l, ids.size), ids.size - 1));
    const v = new Int32Array(2 * max + 2), trace: Int32Array[] = [];
    let found = false;
    for (let d = 0; d <= max && !found; d++) {
      trace.push(v.slice());
      for (let k = -d; k <= d; k += 2) {
        let x: number = k === -d || (k !== d && v[off + k - 1]! < v[off + k + 1]!) ? v[off + k + 1]! : v[off + k - 1]! + 1;
        let y = x - k;
        while (x < n && y < m && ai[x] === bi[y]) { x++; y++; }
        v[off + k] = x;
        if (x >= n && y >= m) { found = true; break; }
      }
    }
    const rev: Edit[] = [];
    let x = n, y = m;
    for (let d = trace.length - 1; d >= 0; d--) {
      const vv = trace[d], k = x - y;
      const pk = k === -d || (k !== d && vv![off + k - 1]! < vv![off + k + 1]!) ? k + 1 : k - 1;
      const px = vv![off + pk], py = px! - pk;
      while (x > px! && y > py) { x--; y--; rev.push({ op: "=", a: pre + x, b: pre + y }); }
      if (d > 0) { if (x === px) { y--; rev.push({ op: "+", a: pre + x, b: pre + y }); } else { x--; rev.push({ op: "-", a: pre + x, b: pre + y }); } }
    }
    for (let i = rev.length - 1; i >= 0; i--) out.push(rev[i]!);
  }
  for (let i = 0; i < suf; i++) out.push({ op: "=", a: a.length - suf + i, b: b.length - suf + i });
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
  const o = splitLines(base), A = splitLines(ours), B = splitLines(theirs);
  // map every base line to its line in each side (or -1 when changed)
  const mapSide = (side: string[]) => { const m = new Int32Array(o.length + 1).fill(-1); for (const e of diffLines(o, side)) if (e.op === "=") m[e.a] = e.b; m[o.length] = side.length; return m; };
  const ma = mapSide(A), mb = mapSide(B);
  const out: string[] = []; let conflicts = 0, i = 0, ia = 0, ib = 0;
  const nl = (s: string[]) => (s.length && !s[s.length - 1]!.endsWith("\n") ? "\n" : "");
  while (i <= o.length) {
    // stable run: base line i kept on both sides at the expected positions
    if (i < o.length && ma[i] === ia && mb[i] === ib) { out.push(o[i]!); i++; ia++; ib++; continue; }
    // find the next base line stable on both sides
    let j = i; while (j < o.length && !(ma[j]! >= ia && mb[j]! >= ib)) j++;
    const ea = j < o.length ? ma[j] : A.length, eb = j < o.length ? mb[j] : B.length;
    const baseChunk = o.slice(i, j), aChunk = A.slice(ia, ea), bChunk = B.slice(ib, eb);
    const same = (x: string[], y: string[]) => x.length === y.length && x.every((l, k) => l === y[k]);
    if (same(aChunk, bChunk)) out.push(...aChunk);
    else if (same(baseChunk, aChunk)) out.push(...bChunk);
    else if (same(baseChunk, bChunk)) out.push(...aChunk);
    else {
      conflicts++;
      out.push(`<<<<<<< ${labels.ours}\n`, ...aChunk, nl(aChunk), "=======\n", ...bChunk, nl(bChunk), `>>>>>>> ${labels.theirs}\n`);
    }
    if (j >= o.length) break;
    i = j; ia = ea!; ib = eb!;
  }
  return { text: out.join(""), conflicts };
}
