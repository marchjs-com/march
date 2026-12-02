// A sequence of non-negative numbers kept in chunks ("leaves") of a few hundred, with running sums.
// It backs the two indexes that used to be rebuilt in full after every edit that added or removed
// a line: line start offsets (Doc) and line → visual row (Layout). Splicing touches one or two
// leaves; the per-leaf totals are summed again lazily from the first changed leaf (a few thousand
// additions for millions of lines), and each leaf keeps its own running sum until it changes.
//   get / set / prefix: O(log leaves) to find the leaf, O(1) inside it (sequential access hits a cache)
//   splice: O(leaf size + inserted items + leaves)
//   find(t): the last item whose prefix ≤ t (items worth 0 are skipped forward, like hidden lines)

const LEAF = 512, MAX = 1024, MIN = 64;

export type Leaf = { v: number[], sum: number, cum: Float64Array | null };

function leaf(v: number[]): Leaf {
  let sum = 0;
  for (let i = 0; i < v.length; i++) sum += v[i];
  return { v, sum, cum: null };
}
/** Running sums of a leaf: cum[k] = v[0] + … + v[k-1]. */
function cumOf(l: Leaf): Float64Array {
  if (!l.cum) {
    const v = l.v, c = new Float64Array(v.length + 1);
    for (let i = 0; i < v.length; i++) c[i + 1] = c[i] + v[i];
    l.cum = c;
  }
  return l.cum;
}

export class SumList {
  leaves: Leaf[] = [];
  n = 0;
  /** item index where each leaf starts (+ n at the end) */
  first: Int32Array = new Int32Array(1);
  /** sum before each leaf (+ total at the end) */
  base: Float64Array = new Float64Array(1);
  /** sums are counted again from this leaf on (Infinity: all up to date) */
  dirty = 0;
  /** last leaf found (loops walk lines in order) */
  hit = 0;
  constructor(values: ArrayLike<number> = []) {
    this.build(values);
  }
  get length(): number { return this.n; }
  build(values: ArrayLike<number>): void {
    const n = values.length;
    this.leaves = [];
    for (let i = 0; i < n; i += LEAF) {
      // A plain copy loop: Array.prototype.slice on a typed array is many times slower.
      const end = Math.min(n, i + LEAF), v = new Array(end - i);
      for (let k = i; k < end; k++) v[k - i] = values[k];
      this.leaves.push(leaf(v));
    }
    if (!this.leaves.length) this.leaves.push(leaf([]));
    this.n = n;
    this.dirty = 0;
    this.hit = 0;
  }
  /** Brings `first` and `base` up to date. */
  index(): void {
    const L = this.leaves.length;
    if (this.dirty >= L && this.first.length === L + 1) { this.dirty = Infinity; return; }
    if (this.first.length !== L + 1) {
      const f = new Int32Array(L + 1), b = new Float64Array(L + 1);
      const keep = Math.min(this.dirty, L, this.first.length - 1);
      f.set(this.first.subarray(0, keep + 1)); b.set(this.base.subarray(0, keep + 1));
      this.first = f; this.base = b;
      this.dirty = keep;
    }
    const f = this.first, b = this.base;
    if (this.dirty === 0) { f[0] = 0; b[0] = 0; }
    for (let i = Math.max(0, this.dirty); i < L; i++) {
      f[i + 1] = f[i] + this.leaves[i].v.length;
      b[i + 1] = b[i] + this.leaves[i].sum;
    }
    this.dirty = Infinity;
  }
  /** Leaf holding item i (the last leaf for i = n). */
  locate(i: number): number {
    if (this.dirty !== Infinity) this.index();
    const f = this.first, L = this.leaves.length;
    const h = this.hit;
    if (h < L && f[h] <= i && i < f[h + 1]) return h;
    if (h + 1 < L && f[h + 1] <= i && i < f[h + 2]) return (this.hit = h + 1);
    if (i >= this.n) return (this.hit = L - 1);
    let lo = 0, hi = L - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (f[mid] <= i) lo = mid; else hi = mid - 1;
    }
    // Empty leaves share a start with the next one: step to the one that holds i.
    while (lo + 1 < L && f[lo + 1] <= i) lo++;
    return (this.hit = lo);
  }
  get(i: number): number { const L = this.locate(i); return this.leaves[L].v[i - this.first[L]]; }
  set(i: number, value: number): void {
    const L = this.locate(i), l = this.leaves[L], k = i - this.first[L];
    const d = value - l.v[k];
    if (!d) return;
    l.v[k] = value;
    l.sum += d;
    l.cum = null;
    if (this.dirty > L) this.dirty = L;
  }
  /** Sum of items [0, i). */
  prefix(i: number): number {
    if (i <= 0) return 0;
    if (i >= this.n) return this.total();
    // Hot path (lineStart in loops): the cached leaf, no calls.
    if (this.dirty !== Infinity) this.index();
    const f = this.first;
    let L = this.hit;
    if (!(f[L] <= i && i < f[L + 1])) L = this.locate(i);
    const l = this.leaves[L];
    return this.base[L] + (l.cum ?? cumOf(l))[i - f[L]];
  }
  total(): number { this.index(); return this.base[this.leaves.length]; }
  /**
   * The last item i with prefix(i) ≤ t, at most n - 1: the line holding offset t, or the line
   * holding visual row t (lines worth 0 rows are passed over).
   */
  find(t: number): number {
    if (this.dirty !== Infinity) this.index();
    const b = this.base, L = this.leaves.length;
    let lo = 0, hi = L - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (b[mid] <= t) lo = mid; else hi = mid - 1;
    }
    const c = cumOf(this.leaves[lo]), rem = t - b[lo];
    let a = 0, z = c.length - 1;
    while (a < z) {
      const mid = (a + z + 1) >> 1;
      if (c[mid] <= rem) a = mid; else z = mid - 1;
    }
    return Math.min(this.first[lo] + a, this.n - 1);
  }
  /**
   * Replaces `removed` items at i with `values`.
   */
  splice(i: number, removed: number, values: ArrayLike<number>): void {
    const added = values.length;
    if (removed === added) {
      for (let k = 0; k < added; k++) this.set(i + k, values[k]);
      return;
    }
    const a = this.locate(i);
    const z = removed > 0 ? this.locate(i + removed - 1) : a;
    const start = this.first[a];
    let flat: number[] = this.leaves[a].v;
    for (let k = a + 1; k <= z; k++) flat = flat.concat(this.leaves[k].v);
    const local = i - start;
    const vals = Array.prototype.slice.call(values);
    flat = added < 5000 && flat === this.leaves[a].v
      ? (flat.splice(local, removed, ...vals), flat)
      : flat.slice(0, local).concat(vals, flat.slice(local + removed));
    const out: Leaf[] = [];
    if (flat.length > MAX) for (let k = 0; k < flat.length; k += LEAF) out.push(leaf(flat.slice(k, k + LEAF)));
    else if (flat.length) out.push(leaf(flat));
    let from = a, count = z - a + 1;
    // A small leaf joins its neighbour, so deleting line after line does not leave crumbs behind.
    if (out.length === 1 && out[0].v.length < MIN) {
      const next = this.leaves[z + 1], prev = this.leaves[a - 1];
      if (next && next.v.length + out[0].v.length <= MAX) { out[0] = leaf(out[0].v.concat(next.v)); count++; }
      else if (prev && prev.v.length + out[0].v.length <= MAX) { out[0] = leaf(prev.v.concat(out[0].v)); from--; count++; }
    }
    if (!out.length && this.leaves.length === count) out.push(leaf([]));
    this.leaves.splice(from, count, ...out);
    this.n += added - removed;
    this.dirty = Math.min(this.dirty, from);
    this.hit = from;
  }
  /** All items, in order (tests, debugging). */
  toArray(): number[] { let out: number[] = []; for (const l of this.leaves) out = out.concat(l.v); return out; }
}
