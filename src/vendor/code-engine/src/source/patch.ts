// Unified diffs ("git diff", "diff -u") applied to a text, for translation layers over source code:
// the base file stays as it is, a patch per language rewrites its comments and strings.
//
// A patch is written against one version of the base; the base moves on. Each hunk is looked for
// where its header says, then nearby (the base gained or lost lines above it), then with less
// context (fuzz: the first and last context lines may have changed). A hunk that fits nowhere is
// not forced in: it is reported, and those lines stay as the base has them.

export type Op = { t: ' ' | '-' | '+'; line: string };
/** oldLines: context and removed lines; newLines: context and added lines */
export type Hunk = { oldStart: number; ops: Op[]; oldLines: string[]; newLines: string[]; header: string };
/** changed: lines of the result that a hunk wrote */
export type PatchResult = { text: string; applied: number; failed: { hunk: Hunk; reason: string }[]; changed: number[] };
/** A line diff op with the line numbers (0-based) before it in a and in b. */
export type DiffOp = { t: ' ' | '-' | '+'; line: string; a: number; b: number };

/** Hunks of a unified diff (one file; file headers and "\ No newline" lines are skipped). */
export function parsePatch(patch: string): Hunk[] {
  const hunks: Hunk[] = [];
  let cur: Hunk | null = null;
  const rows = patch.split(/\r?\n/);
  if (rows[rows.length - 1] === '') rows.pop(); // the patch file's own last newline
  for (const raw of rows) {
    const h = /^@@ -(\d+)(?:,\d+)? \+\d+(?:,\d+)? @@/.exec(raw);
    if (h) { cur = { oldStart: Number(h[1]), ops: [], oldLines: [], newLines: [], header: raw }; hunks.push(cur); continue; }
    if (!cur || raw.startsWith('\\')) continue;
    if (raw.startsWith('--- ') || raw.startsWith('+++ ') || raw.startsWith('diff ') || raw.startsWith('index ')) { cur = null; continue; }
    // Some tools drop the space of an empty context line.
    const t = raw === '' ? ' ' : raw[0];
    if (t !== ' ' && t !== '-' && t !== '+') continue;
    const line = raw.slice(1);
    cur.ops.push({ t, line });
    if (t !== '+') cur.oldLines.push(line);
    if (t !== '-') cur.newLines.push(line);
  }
  return hunks;
}

/** Does `want` sit in `lines` at `at`? */
const fits = (lines: string[], want: string[], at: number) => {
  if (at < 0 || at + want.length > lines.length) return false;
  for (let i = 0; i < want.length; i++) if (lines[at + i] !== want[i]) return false;
  return true;
};
/** Context lines at the start of a hunk. */
const leadingContext = (h: Hunk) => { let n = 0; while (n < h.ops.length && h.ops[n].t === ' ') n++; return n; };
/** Context lines at the end of a hunk. */
const trailingContext = (h: Hunk) => { let n = 0; while (n < h.ops.length && h.ops[h.ops.length - 1 - n].t === ' ') n++; return n; };

/**
 * The groups of changes of a hunk, each with at most one context line on each side.
 */
function splitHunk(h: Hunk): Hunk[] {
  const out: Hunk[] = [];
  const ops = h.ops;
  let oldLine = h.oldStart, i = 0;
  while (i < ops.length) {
    if (ops[i].t === ' ') { oldLine++; i++; continue; }
    let e = i;
    while (e < ops.length && ops[e].t !== ' ') e++;
    const s = i > 0 ? i - 1 : i, end = e < ops.length ? e + 1 : e;
    const part = ops.slice(s, end);
    out.push({
      oldStart: oldLine - (s < i ? 1 : 0), ops: part, header: h.header,
      oldLines: part.filter((x) => x.t !== '+').map((x) => x.line), newLines: part.filter((x) => x.t !== '-').map((x) => x.line),
    });
    for (let k = i; k < e; k++) if (ops[k].t === '-') oldLine++;
    i = e;
  }
  return out;
}

/**
 * Applies a unified diff to a text.
 * @param o maxOffset: how far (lines) a hunk is looked for from where it says
 */
export function applyPatch(text: string, patch: string, o: { maxOffset?: number } = {}): PatchResult {
  const maxOffset = o.maxOffset ?? 200;
  const lines = text.split('\n');
  const failed: PatchResult['failed'] = [];
  const places: { at: number; len: number; hunk: Hunk; lt: number; tt: number }[] = [];
  let shift = 0, lastEnd = 0;
  const queue: Hunk[] = parsePatch(patch);
  for (let qi = 0; qi < queue.length; qi++) {
    const hunk = queue[qi];
    const want = hunk.oldStart - 1 + shift;
    let found = -1, lt = 0, tt = 0;
    // Fuzz: context lines dropped at the start (lt) and the end (tt), fewest first; never a changed
    // line. Without any context a hunk is anchored by the lines it changes (nearest place first).
    const lead = leadingContext(hunk), tail = trailingContext(hunk);
    const tries: [number, number][] = [];
    for (let sum = 0; sum <= lead + tail; sum++) for (let a = Math.min(sum, lead); a >= 0 && sum - a <= tail; a--) tries.push([a, sum - a]);
    for (const [a, b] of tries) {
      if (found >= 0) break;
      const old = hunk.oldLines.slice(a, hunk.oldLines.length - b);
      if (!old.length) continue;
      for (let d = 0; d <= maxOffset && found < 0; d++) {
        for (const at of d ? [want + a + d, want + a - d] : [want + a]) {
          if (at >= lastEnd && fits(lines, old, at)) { found = at; lt = a; tt = b; break; }
        }
      }
    }
    // A hunk with nothing to match (only additions, at an empty file) goes where it says.
    if (found < 0 && !hunk.oldLines.length && want <= lines.length) found = want;
    if (found < 0) {
      // A context line inside the hunk changed in the base (a translation patch's hunk spans
      // several comments): each group of changes is tried on its own, with its nearest context.
      const parts = splitHunk(hunk);
      if (parts.length > 1) { queue.splice(qi + 1, 0, ...parts); continue; }
      failed.push({ hunk, reason: 'context' });
      continue;
    }
    places.push({ at: found, len: hunk.oldLines.length - lt - tt, hunk, lt, tt });
    lastEnd = found + hunk.oldLines.length - lt - tt;
    shift = found - lt - (hunk.oldStart - 1);
  }
  // Applied bottom-up so earlier places keep their line numbers.
  const out = lines.slice();
  for (let i = places.length - 1; i >= 0; i--) {
    const p = places[i], h = p.hunk;
    out.splice(p.at, p.len, ...h.newLines.slice(p.lt, h.newLines.length - p.tt));
  }
  // The lines a hunk added, where they are in the result.
  const changed: number[] = [];
  let delta = 0;
  for (const p of places) {
    const h = p.hunk, ops = h.ops;
    const lo = p.lt, hi = ops.length - p.tt; // dropped context is at the ends of the ops
    let row = p.at + delta;
    for (let i = lo; i < hi; i++) {
      if (ops[i].t === '-') continue;
      if (ops[i].t === '+') changed.push(row);
      row++;
    }
    delta += h.newLines.length - h.oldLines.length;
  }
  return { text: out.join('\n'), applied: places.length, failed, changed };
}

/**
 * A unified diff from one text to another (3 lines of context), to write translation patches
 * from the editor: edit the translated view, save the difference.
 */
export function makePatch(a: string, b: string, o: { name?: string; context?: number } = {}): string {
  const C = o.context ?? 3, ops = diffLines(a.split('\n'), b.split('\n'));
  const out: string[] = [`--- a/${o.name ?? 'file'}`, `+++ b/${o.name ?? 'file'}`];
  let i = 0;
  while (i < ops.length) {
    if (ops[i].t === ' ') { i++; continue; }
    let s = i;
    while (s > 0 && i - s < C && ops[s - 1].t === ' ') s--;
    // Changes closer than 2C lines of context share a hunk.
    let e = i;
    for (;;) {
      while (e < ops.length && ops[e].t !== ' ') e++;
      let run = 0;
      while (e + run < ops.length && ops[e + run].t === ' ') run++;
      if (e + run < ops.length && run <= 2 * C) { e += run; continue; }
      e += Math.min(run, C);
      break;
    }
    const part = ops.slice(s, e);
    const oldLen = part.filter((x) => x.t !== '+').length, newLen = part.filter((x) => x.t !== '-').length;
    out.push(`@@ -${part[0].a + (oldLen ? 1 : 0)},${oldLen} +${part[0].b + (newLen ? 1 : 0)},${newLen} @@`);
    for (const x of part) out.push(x.t + x.line);
    i = e;
  }
  return out.join('\n') + '\n';
}

/**
 * Line diff: ops with the line numbers (0-based) before each op in a and in b. Common start and end
 * first, then a longest-common-subsequence table on the middle (translation edits are small).
 */
function diffLines(A: string[], B: string[]): DiffOp[] {
  let p = 0;
  while (p < A.length && p < B.length && A[p] === B[p]) p++;
  let s = 0;
  while (s < A.length - p && s < B.length - p && A[A.length - 1 - s] === B[B.length - 1 - s]) s++;
  const a = A.slice(p, A.length - s), b = B.slice(p, B.length - s), n = a.length, m = b.length;
  const ops: DiffOp[] = [];
  for (let i = 0; i < p; i++) ops.push({ t: ' ', line: A[i], a: i, b: i });
  if (n * m > 4e6) {
    // Too big to compare line by line: all out, then all in.
    for (let i = 0; i < n; i++) ops.push({ t: '-', line: a[i], a: p + i, b: p });
    for (let j = 0; j < m; j++) ops.push({ t: '+', line: b[j], a: p + n, b: p + j });
  } else {
    const L = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    let i = 0, j = 0;
    while (i < n || j < m) {
      if (i < n && j < m && a[i] === b[j]) { ops.push({ t: ' ', line: a[i], a: p + i, b: p + j }); i++; j++; }
      else if (i < n && (j === m || L[i + 1][j] >= L[i][j + 1])) { ops.push({ t: '-', line: a[i], a: p + i, b: p + j }); i++; }
      else { ops.push({ t: '+', line: b[j], a: p + i, b: p + j }); j++; }
    }
  }
  for (let k = 0; k < s; k++) ops.push({ t: ' ', line: A[A.length - s + k], a: A.length - s + k, b: B.length - s + k });
  return ops;
}
