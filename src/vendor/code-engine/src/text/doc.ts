// Document model: lines of text; offsets are UTF-16 code units, "\n" between lines.
//
// The lines are kept in chunks of a few hundred (a rope of lines). A chunk read from the text
// stays packed: one string (a slice of the opened text, so the text is held once) and the start
// offset of each of its lines; a line is cut out of it when asked for. A chunk an edit touches is
// unpacked into an array of line strings. Opening 100 MB therefore costs the text plus 4 bytes a
// line, instead of a string object per line (~150 MB more for 4.7 million lines), and reading a
// line stays a chunk lookup (cached for sequential reads) and a slice.
//
// Line start offsets live in a chunked running-sum list (SumList): an edit that adds or removes
// lines updates one chunk instead of recounting every line.
import { SumList } from './sumlist.ts';

const CHUNK = 512, MAX = 1024, MIN = 64;

/**
 * A run of lines. Packed: `text` holds them joined by "\n" and `offs[k]` is where line k starts
 * (`offs[n]` is text.length + 1, as if a "\n" followed). Unpacked: `arr` holds them.
 */
type Chunk = { n: number, text: string | null, offs: Int32Array | null, arr: string[] | null };

/** A packed chunk of lines [s, e) of `text`, from the line start offsets in `starts`; `end` is where line e - 1 ends. */
function packed(text: string, starts: number[], s: number, e: number, end: number): Chunk {
  const base = starts[s], n = e - s, offs = new Int32Array(n + 1);
  for (let k = 0; k < n; k++) offs[k] = starts[s + k] - base;
  offs[n] = end - base + 1;
  return { n, text: text.slice(base, end), offs, arr: null };
}
const unpackedChunk = (arr: string[]): Chunk => ({ n: arr.length, text: null, offs: null, arr });
/** The lines of a chunk as an array (its own array when unpacked: callers copy before changing it). */
function linesOf(c: Chunk): string[] {
  if (c.arr) return c.arr;
  const t = c.text as string, o = c.offs as Int32Array, out = new Array<string>(c.n);
  for (let k = 0; k < c.n; k++) out[k] = t.slice(o[k], o[k + 1] - 1);
  return out;
}

export class Doc {
  /** the lines, in chunks; read them through line(i), lineRange() and allLines() */
  private chunks: Chunk[] = [];
  /** first line of each chunk (+ lineCount at the end), counted again from `dirty` when needed */
  private first: Int32Array = new Int32Array(1);
  private dirty = 0;
  /** last chunk found (most reads go line by line) */
  private hit = 0;
  private count = 0;
  /** line lengths + 1, built on first use */
  _idx: SumList | null = null;

  constructor(text = '') {
    const t = String(text).replace(/\r\n?/g, '\n');
    // Line starts in one pass (indexOf is the fast way through a large text).
    const starts: number[] = [0];
    for (let p = t.indexOf('\n'); p >= 0; p = t.indexOf('\n', p + 1)) starts.push(p + 1);
    const n = starts.length;
    for (let s = 0; s < n; s += CHUNK) {
      const e = Math.min(n, s + CHUNK);
      this.chunks.push(packed(t, starts, s, e, e < n ? starts[e] - 1 : t.length));
    }
    this.count = n;
  }

  get lineCount(): number { return this.count; }

  /** Brings `first` up to date. */
  private index(): void {
    const C = this.chunks.length;
    if (this.first.length !== C + 1) {
      const f = new Int32Array(C + 1), keep = Math.min(this.dirty, C, this.first.length - 1);
      f.set(this.first.subarray(0, keep + 1));
      this.first = f;
      this.dirty = keep;
    }
    const f = this.first;
    if (this.dirty === 0) f[0] = 0;
    for (let i = Math.max(0, this.dirty); i < C; i++) f[i + 1] = f[i] + this.chunks[i].n;
    this.dirty = Infinity;
  }
  /** Chunk holding line i (also left in `hit`). */
  private locate(i: number): number {
    if (this.dirty !== Infinity) this.index();
    const f = this.first, C = this.chunks.length, h = this.hit;
    if (h < C && f[h] <= i && i < f[h + 1]) return h;
    if (h + 1 < C && f[h + 1] <= i && i < f[h + 2]) return (this.hit = h + 1);
    let lo = 0, hi = C - 1;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (f[mid] <= i) lo = mid; else hi = mid - 1; }
    return (this.hit = lo);
  }

  line(i: number): string {
    const ci = this.locate(i), c = this.chunks[ci], k = i - this.first[ci];
    if (c.arr) return c.arr[k];
    const o = c.offs as Int32Array;
    return (c.text as string).slice(o[k], o[k + 1] - 1);
  }
  /** Lines [from, to) as an array (like Array.prototype.slice). */
  lineRange(from = 0, to: number = this.count): string[] {
    const a = Math.max(0, from), b = Math.min(this.count, to), out = new Array<string>(Math.max(0, b - a));
    for (let i = a; i < b; i++) out[i - a] = this.line(i);
    return out;
  }
  /** Every line, as a new array: O(lines), for whole-document work (diffs, indentation detection). */
  allLines(): string[] { return this.lineRange(0, this.count); }

  idx(): SumList {
    if (!this._idx) {
      // Lengths straight from the chunks' offsets: no line strings are made for them.
      const w = new Array<number>(this.count);
      let at = 0;
      for (const c of this.chunks) {
        if (c.arr) for (const l of c.arr) w[at++] = l.length + 1;
        else { const o = c.offs as Int32Array; for (let k = 0; k < c.n; k++) w[at++] = o[k + 1] - o[k]; }
      }
      this._idx = new SumList(w);
    }
    return this._idx;
  }
  get length(): number { return this.idx().total() - 1; }
  lineStart(i: number): number { return this.idx().prefix(i); }
  lineEnd(i: number): number { return this.idx().prefix(i + 1) - 1; }
  /** Line index containing an offset. */
  lineAt(off: number): number { return off <= 0 ? 0 : this.idx().find(off); }
  pos(off: number): { line: number, col: number } { const line = this.lineAt(off); return { line, col: off - this.lineStart(line) }; }
  slice(from: number, to: number): string {
    const a = this.pos(from), b = this.pos(to);
    if (a.line === b.line) return this.line(a.line).slice(a.col, b.col);
    const parts = [this.line(a.line).slice(a.col)];
    for (let i = a.line + 1; i < b.line; i++) parts.push(this.line(i));
    parts.push(this.line(b.line).slice(0, b.col));
    return parts.join('\n');
  }
  /** Character at an offset ("" at the end). */
  charAt(off: number): string { const p = this.pos(off); return this.line(p.line)[p.col] ?? (p.line < this.count - 1 ? '\n' : ''); }
  text(): string {
    const parts = new Array<string>(this.chunks.length);
    for (let i = 0; i < this.chunks.length; i++) { const c = this.chunks[i]; parts[i] = c.arr ? c.arr.join('\n') : (c.text as string); }
    return parts.join('\n');
  }

  /**
   * Replaces a range; reports which lines were replaced by how many.
   */
  replace(from: number, to: number, insert: string): { line: number, removed: number, added: number } {
    const a = this.pos(from), b = this.pos(to);
    // Many lines at once (a large paste, a file streaming in): kept packed, like opened text.
    if (insert.length > 65536) {
      const big = this.replacePacked(a, b, insert);
      if (big) return big;
    }
    const ins = insert.split('\n');
    ins[0] = this.line(a.line).slice(0, a.col) + ins[0];
    ins[ins.length - 1] += this.line(b.line).slice(b.col);
    const removed = b.line - a.line + 1;
    this.spliceLines(a.line, removed, ins);
    if (this._idx) {
      // A huge paste is cheaper to count again in one go.
      if (ins.length > 50000) this._idx = null;
      else { const w = new Array<number>(ins.length); for (let k = 0; k < ins.length; k++) w[k] = ins[k].length + 1; this._idx.splice(a.line, removed, w); }
    }
    return { line: a.line, removed, added: ins.length };
  }

  /**
   * A replacement with a long insert: the lines it makes are packed chunks cut from one string
   * (the edited start and end lines joined to it), the untouched lines around stay as they were.
   * Returns null when the insert is short in lines (then the ordinary path is as good).
   */
  private replacePacked(a: { line: number, col: number }, b: { line: number, col: number }, insert: string): { line: number, removed: number, added: number } | null {
    const head = this.line(a.line).slice(0, a.col), tail = this.line(b.line).slice(b.col);
    const t = head + insert + tail;
    const starts: number[] = [0];
    for (let p = t.indexOf('\n'); p >= 0; p = t.indexOf('\n', p + 1)) starts.push(p + 1);
    const n = starts.length;
    if (n <= MAX) return null;
    const removed = b.line - a.line + 1;
    const ca = this.locate(a.line), firstA = this.first[ca];
    const cb = this.locate(b.line), firstB = this.first[cb];
    // Lines of the first and last touched chunks that stay (before a.line, after b.line).
    const before = linesOf(this.chunks[ca]).slice(0, a.line - firstA);
    const after = linesOf(this.chunks[cb]).slice(b.line - firstB + 1);
    const out: Chunk[] = [];
    if (before.length) out.push(unpackedChunk(before));
    for (let s = 0; s < n; s += CHUNK) { const e = Math.min(n, s + CHUNK); out.push(packed(t, starts, s, e, e < n ? starts[e] - 1 : t.length)); }
    if (after.length) out.push(unpackedChunk(after));
    this.chunks.splice(ca, cb - ca + 1, ...out);
    this.count += n - removed;
    this.dirty = Math.min(this.dirty, ca);
    this.hit = ca;
    if (this._idx) {
      if (n > 50000) this._idx = null;
      else { const w = new Array<number>(n); for (let k = 0; k < n; k++) w[k] = (k + 1 < n ? starts[k + 1] - 1 : t.length) - starts[k] + 1; this._idx.splice(a.line, removed, w); }
    }
    return { line: a.line, removed, added: n };
  }

  /** Lines [line, line + removed) become `lines`: the chunks they are in are unpacked and cut again. */
  private spliceLines(line: number, removed: number, lines: string[]): void {
    const ca = this.locate(line), start = this.first[ca];
    const cb = removed > 0 ? this.locate(line + removed - 1) : ca;
    // The touched chunks as one array of lines (an unpacked chunk alone is changed in place).
    const own = ca === cb && this.chunks[ca].arr !== null;
    let flat: string[] = own ? (this.chunks[ca].arr as string[]) : [];
    if (!own) for (let k = ca; k <= cb; k++) flat = flat.concat(linesOf(this.chunks[k]));
    const local = line - start;
    if (lines.length < 5000) flat.splice(local, removed, ...lines);
    else flat = flat.slice(0, local).concat(lines, flat.slice(local + removed));
    const out: Chunk[] = [];
    if (flat.length > MAX) for (let k = 0; k < flat.length; k += CHUNK) out.push(unpackedChunk(flat.slice(k, k + CHUNK)));
    else out.push(unpackedChunk(flat));
    let from = ca, n = cb - ca + 1;
    // A small chunk joins a neighbour, so deleting line after line leaves no crumbs.
    if (out.length === 1 && out[0].n < MIN) {
      const next = this.chunks[cb + 1], prev = this.chunks[ca - 1];
      if (next && next.n + out[0].n <= MAX) { out[0] = unpackedChunk(flat.concat(linesOf(next))); n++; }
      else if (prev && prev.n + out[0].n <= MAX) { out[0] = unpackedChunk(linesOf(prev).concat(flat)); from--; n++; }
    }
    this.chunks.splice(from, n, ...out);
    this.count += lines.length - removed;
    this.dirty = Math.min(this.dirty, from);
    this.hit = from;
  }
}
