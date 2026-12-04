// Cached-preview render bar (march/video/pro/perf/cache): per sequence, the frame ranges already rendered at preview
// resolution (merged intervals), invalidation from an edit (affected ranges from a diff of two versions, through
// effects and nested sequences), the bar segments to draw, an LRU frame cache with a byte budget (entries are closed
// when evicted), and a background render scheduler (playhead first, idle time only, cancellable, with progress).
//
// Pseudocode (semantic-map vocabulary):
//   READ prop sequence|playhead|budget|idle
//   STATE cached ranges, stale ranges per sequence
//   DERIVE affected ranges (diff of two versions: clip spans before|after, effects, media, nested sequences)
//   DERIVE bar segments (cached|stale|none per pixel bucket, merged)
//   DERIVE eviction (least recently used over the byte budget) → CLEANUP close()
//   TIMER idle (render the next frame nearest the playhead, ahead first)
//   EMIT progress
import { type Clip, type Project, type Track, sequenceOf } from "../model.ts";
import { endOf } from "../remap.ts";
import { diffSequences } from "../review/collab.ts";

// ── Frame range sets: sorted, merged, half-open [start, end) ───────────────────────────────────────────────────────

export type Range = readonly [number, number];
export type RangeSet = readonly Range[];

/** Normalizes any list of ranges into a sorted, merged set (empty ranges dropped). */
export const normalize = (rs: readonly Range[]): Range[] => {
  const s = rs.filter((r) => r[1] > r[0]).slice().sort((a, b) => a[0] - b[0]);
  const out: [number, number][] = [];
  for (const [a, b] of s) {
    const last = out[out.length - 1];
    if (last && a <= last[1]) { if (b > last[1]) last[1] = b; } else out.push([a, b]);
  }
  return out;
};

export const addRange = (set: RangeSet, start: number, end: number): Range[] => normalize([...set, [start, end]]);

/** Removes [start, end) from a set. */
export const removeRange = (set: RangeSet, start: number, end: number): Range[] => {
  if (end <= start) return set.slice();
  const out: Range[] = [];
  for (const [a, b] of set) {
    if (b <= start || a >= end) { out.push([a, b]); continue; }
    if (a < start) out.push([a, start]);
    if (b > end) out.push([end, b]);
  }
  return out;
};

export const unionRanges = (a: RangeSet, b: RangeSet): Range[] => normalize([...a, ...b]);

export const intersectRanges = (a: RangeSet, b: RangeSet): Range[] => {
  const out: Range[] = [];
  let i = 0, j = 0;
  while (i < a.length && j < b.length) {
    const x = a[i]!, y = b[j]!;
    const s = Math.max(x[0], y[0]), e = Math.min(x[1], y[1]);
    if (e > s) out.push([s, e]);
    if (x[1] < y[1]) i++; else j++;
  }
  return out;
};

export const subtractRanges = (a: RangeSet, b: RangeSet): Range[] => b.reduce<Range[]>((acc, r) => removeRange(acc, r[0], r[1]), a.slice());

/** True when frame f is in the set (binary search). */
export const hasFrame = (set: RangeSet, f: number): boolean => {
  let lo = 0, hi = set.length - 1;
  while (lo <= hi) {
    const m = (lo + hi) >> 1, r = set[m]!;
    if (f < r[0]) hi = m - 1; else if (f >= r[1]) lo = m + 1; else return true;
  }
  return false;
};

/** Number of frames of [from, to) covered by the set. */
export const coverage = (set: RangeSet, from: number, to: number): number =>
  set.reduce((n, [a, b]) => n + Math.max(0, Math.min(b, to) - Math.max(a, from)), 0);

// ── Affected ranges of an edit ─────────────────────────────────────────────────────────────────────────────────────

const MAX_NEST = 16;

/** Timeline frames [start, end) a clip covers in a sequence at `fps`. */
export const clipFrames = (c: Clip, fps: number): Range => [Math.floor(c.start * fps + 1e-9), Math.ceil(endOf(c) * fps - 1e-9)];

const seqEndFrame = (s: Project): number => s.clips.reduce((n, c) => Math.max(n, clipFrames(c, s.fps)[1]), 0);

/** Maps a range of nested-sequence frames into the parent through the clip that shows it. */
const mapNested = (c: Clip, nested: RangeSet, nestedFps: number, fps: number): Range[] => {
  const sp = c.speed || 1, out: Range[] = [];
  const [cs, ce] = clipFrames(c, fps);
  // a remapped nesting clip: the whole clip may show any nested frame
  if (c.ext?.["remap"]) return nested.length ? [[cs, ce]] : [];
  for (const [a, b] of nested) {
    const ta = a / nestedFps, tb = b / nestedFps;
    const pa = c.start + (ta - c.in) / sp;
    const pb = c.start + (tb - c.in) / sp;
    const s = Math.max(cs, Math.floor(pa * fps + 1e-9)), e = Math.min(ce, Math.ceil(pb * fps - 1e-9));
    if (e > s) out.push([s, e]);
  }
  return out;
};

/**
 * Frames of `sequenceId` (in its own fps) that look different between two project versions: spans of clips added,
 * removed, moved, trimmed or changed (effects included), clips of changed tracks, clips whose media changed, and the
 * parts of nested sequences that changed, mapped through the nesting clip.
 */
export const affectedRanges = (before: Project, after: Project, sequenceId: string, depth = 0): Range[] => {
  const a = sequenceOf(before, sequenceId), b = sequenceOf(after, sequenceId);
  if (!a || !b) return a || b ? [[0, seqEndFrame((a ?? b)!)]] : [];
  if (a.fps !== b.fps || a.width !== b.width || a.height !== b.height) return [[0, Math.max(seqEndFrame(a), seqEndFrame(b))]];
  const out: Range[] = [];
  for (const ch of diffSequences(a, b)) {
    if (ch.what === "marker" || ch.what === "sequence") continue;
    if (ch.what === "track") {
      const t = (ch.after ?? ch.before) as Track;
      for (const c of [...a.clips, ...b.clips]) if (c.track === t.id) out.push(clipFrames(c, a.fps));
      continue;
    }
    if (ch.before) out.push(clipFrames(ch.before as Clip, a.fps));
    if (ch.after) out.push(clipFrames(ch.after as Clip, b.fps));
  }
  const mediaA = new Map((before.media ?? []).map((m) => [m.id, m]));
  const changedMedia = new Set((after.media ?? []).filter((m) => JSON.stringify(mediaA.get(m.id)) !== JSON.stringify(m)).map((m) => m.id));
  for (const c of b.clips) {
    const src = (c.source ?? {}) as Record<string, unknown>;
    if (typeof src.media === "string" && changedMedia.has(src.media)) out.push(clipFrames(c, b.fps));
    if (typeof src.sequence === "string" && depth < MAX_NEST) {
      const nested = sequenceOf(after, src.sequence);
      if (!nested) continue;
      const inner = affectedRanges(before, after, src.sequence, depth + 1);
      if (inner.length) out.push(...mapNested(c, inner, nested.fps, b.fps));
    }
  }
  return normalize(out);
};

// ── Bar state ──────────────────────────────────────────────────────────────────────────────────────────────────────

export interface BarState { cached: Range[]; stale: Range[] }
export type SegmentState = "cached" | "stale" | "none";
export interface Segment { start: number; end: number; state: SegmentState }

export const emptyBar = (): BarState => ({ cached: [], stale: [] });

/** Frames [start, end) are rendered now (no longer stale). */
export const markRendered = (b: BarState, start: number, end: number): BarState =>
  ({ cached: addRange(b.cached, start, end), stale: removeRange(b.stale, start, end) });

/** Cached frames inside `ranges` become stale (frames never rendered stay "none"). */
export const invalidateBar = (b: BarState, ranges: RangeSet): BarState => {
  const hit = intersectRanges(b.cached, ranges);
  if (!hit.length) return b;
  return { cached: subtractRanges(b.cached, hit), stale: unionRanges(b.stale, hit) };
};

/**
 * Segments to draw for frames [from, to) at `px` pixels. Each pixel bucket is "stale" if any of its frames is stale,
 * "cached" when all are cached, else "none"; equal neighbours are merged. Without px (or px ≥ frames) it is exact.
 */
export const barSegments = (b: BarState, from: number, to: number, px?: number): Segment[] => {
  if (to <= from) return [];
  const exact: Segment[] = [];
  const marks = new Set<number>([from, to]);
  for (const [a, c] of [...b.cached, ...b.stale]) { if (a > from && a < to) marks.add(a); if (c > from && c < to) marks.add(c); }
  const pts = [...marks].sort((x, y) => x - y);
  for (let i = 0; i < pts.length - 1; i++) {
    const s = pts[i]!, e = pts[i + 1]!;
    const state: SegmentState = hasFrame(b.stale, s) ? "stale" : hasFrame(b.cached, s) ? "cached" : "none";
    const last = exact[exact.length - 1];
    if (last && last.state === state) last.end = e; else exact.push({ start: s, end: e, state });
  }
  const frames = to - from;
  if (!px || px <= 0 || px >= frames) return exact;
  const out: Segment[] = [];
  const step = frames / px;
  let k = 0;
  for (let i = 0; i < px; i++) {
    const s = from + Math.round(i * step), e = i === px - 1 ? to : from + Math.round((i + 1) * step);
    if (e <= s) continue;
    while (k < exact.length && exact[k]!.end <= s) k++;
    let stale = false, cached = 0;
    for (let j = k; j < exact.length && exact[j]!.start < e; j++) {
      const g = exact[j]!, len = Math.min(g.end, e) - Math.max(g.start, s);
      if (g.state === "stale") stale = true; else if (g.state === "cached") cached += len;
    }
    const state: SegmentState = stale ? "stale" : cached >= e - s ? "cached" : "none";
    const last = out[out.length - 1];
    if (last && last.state === state) last.end = e; else out.push({ start: s, end: e, state });
  }
  return out;
};

export type Edit = { sequenceId: string; ranges: RangeSet } | { before: Project; after: Project };

export interface PreviewCache {
  rendered(sequenceId: string, start: number, end?: number): void;
  /** Invalidates explicit ranges, or every sequence's affected ranges between two project versions. */
  invalidate(edit: Edit): void;
  isCached(sequenceId: string, frame: number): boolean;
  bar(sequenceId: string, from: number, to: number, px?: number): Segment[];
  state(sequenceId: string): BarState;
  clear(sequenceId?: string): void;
}

export const createPreviewCache = (): PreviewCache => {
  const bars = new Map<string, BarState>();
  const get = (id: string): BarState => bars.get(id) ?? emptyBar();
  return {
    rendered(id, s, e = s + 1) { bars.set(id, markRendered(get(id), s, e)); },
    invalidate(edit) {
      if ("ranges" in edit) { bars.set(edit.sequenceId, invalidateBar(get(edit.sequenceId), normalize(edit.ranges))); return; }
      for (const [id, b] of bars) bars.set(id, invalidateBar(b, affectedRanges(edit.before, edit.after, id)));
    },
    isCached: (id, f) => hasFrame(get(id).cached, f),
    bar: (id, from, to, px) => barSegments(get(id), from, to, px),
    state: get,
    clear(id) { if (id === undefined) bars.clear(); else bars.delete(id); },
  };
};

// ── LRU frame cache ────────────────────────────────────────────────────────────────────────────────────────────────

/** An ImageBitmap-like frame: closed when the cache lets it go. */
export interface Closable { close(): void; width?: number | undefined; height?: number | undefined }

export interface FrameCache<F extends Closable> {
  get(seq: string, frame: number): F | undefined;
  has(seq: string, frame: number): boolean;
  /** Stores a frame (bytes default to width × height × 4); evicts least recently used frames over the budget. */
  set(seq: string, frame: number, value: F, bytes?: number): void;
  delete(seq: string, frame: number): boolean;
  /** Drops (and closes) frames [start, end) of a sequence. */
  dropRange(seq: string, start: number, end: number): number;
  clear(): void;
  bytes(): number;
  size(): number;
}

export const createFrameCache = <F extends Closable>(budgetBytes: number, onEvict?: (seq: string, frame: number) => void): FrameCache<F> => {
  const m = new Map<string, { seq: string; frame: number; value: F; bytes: number }>();
  let total = 0;
  const key = (s: string, f: number): string => `${s}\u0000${f}`;
  const drop = (k: string): boolean => {
    const e = m.get(k);
    if (!e) return false;
    m.delete(k);
    total -= e.bytes;
    try { e.value.close(); } catch { /* already closed */ }
    onEvict?.(e.seq, e.frame);
    return true;
  };
  return {
    get(s, f) {
      const k = key(s, f), e = m.get(k);
      if (!e) return undefined;
      m.delete(k); m.set(k, e);
      return e.value;
    },
    has: (s, f) => m.has(key(s, f)),
    set(s, f, value, bytes) {
      const k = key(s, f);
      const cur = m.get(k);
      if (cur && cur.value === value) { m.delete(k); m.set(k, cur); return; }
      drop(k);
      const b = bytes ?? (value.width ?? 0) * (value.height ?? 0) * 4;
      if (b > budgetBytes) { try { value.close(); } catch { /* ignore */ } return; }
      m.set(k, { seq: s, frame: f, value, bytes: b });
      total += b;
      for (const k2 of m.keys()) { if (total <= budgetBytes) break; drop(k2); }
    },
    delete: (s, f) => drop(key(s, f)),
    dropRange(s, a, b) {
      let n = 0;
      for (const [k, e] of [...m]) if (e.seq === s && e.frame >= a && e.frame < b && drop(k)) n++;
      return n;
    },
    clear() { for (const k of [...m.keys()]) drop(k); },
    bytes: () => total,
    size: () => m.size,
  };
};

// ── Background render scheduler ────────────────────────────────────────────────────────────────────────────────────

export interface IdleDeadline { timeRemaining(): number }

export interface SchedulerOptions {
  /** Renders one frame at preview resolution (may be async); should stop early when the signal aborts. */
  render(seq: string, frame: number, signal: AbortSignal): void | Promise<void>;
  /** Idle hook (requestIdleCallback-like); may return a cancel function. */
  idle(fn: (deadline?: IdleDeadline) => void): (() => void) | void;
  isCached(seq: string, frame: number): boolean;
  onRendered?: ((seq: string, frame: number) => void) | undefined;
  onProgress?: ((p: Progress) => void) | undefined;
  /** Frames behind the playhead count this many times farther (default 3: ahead first). */
  behindWeight?: number | undefined;
}

export interface Progress { done: number; total: number; running: boolean }

export interface RenderScheduler {
  /** Renders the uncached frames of [from, to), nearest to the playhead first (replaces the current job). */
  request(seq: string, from: number, to: number, playhead: number): void;
  /** Re-centres the current job on a new playhead. */
  seek(playhead: number): void;
  cancel(): void;
  progress(): Progress;
}

export const createRenderScheduler = (o: SchedulerOptions): RenderScheduler => {
  const w = o.behindWeight ?? 3;
  let job: { seq: string; from: number; to: number; ph: number; ahead: number; behind: number } | undefined;
  let done = 0, total = 0, running = false, gen = 0;
  let ctrl: AbortController | undefined;
  let cancelIdle: (() => void) | void;

  const next = (): number | undefined => {
    const j = job;
    if (!j) return undefined;
    for (;;) {
      const canA = j.ahead < j.to, canB = j.behind >= j.from;
      if (!canA && !canB) return undefined;
      const takeA = canA && (!canB || j.ahead - j.ph <= (j.ph - j.behind) * w);
      const f = takeA ? j.ahead++ : j.behind--;
      if (!o.isCached(j.seq, f)) return f;
    }
  };
  const report = (): void => o.onProgress?.({ done, total, running });

  const step = async (my: number, deadline?: IdleDeadline): Promise<void> => {
    cancelIdle = undefined;
    let first = true;
    while (my === gen && (first || (deadline ? deadline.timeRemaining() > 1 : false))) {
      first = false;
      const f = next();
      if (f === undefined) { running = false; report(); return; }
      const seq = job!.seq;
      try { await o.render(seq, f, ctrl!.signal); } catch { /* a failed frame stays uncached */ }
      if (my !== gen) return;
      done++;
      o.onRendered?.(seq, f);
      report();
    }
    if (my === gen) cancelIdle = o.idle((d) => void step(my, d));
  };

  const start = (): void => {
    const my = ++gen;
    ctrl?.abort();
    ctrl = new AbortController();
    if (typeof cancelIdle === "function") cancelIdle();
    running = true;
    report();
    cancelIdle = o.idle((d) => void step(my, d));
  };

  return {
    request(seq, from, to, playhead) {
      const ph = Math.min(Math.max(Math.round(playhead), from), Math.max(from, to - 1));
      job = { seq, from, to, ph, ahead: ph, behind: ph - 1 };
      done = 0; total = 0;
      for (let f = from; f < to; f++) if (!o.isCached(seq, f)) total++;
      start();
    },
    seek(playhead) {
      if (!job) return;
      const j = job;
      this.request(j.seq, j.from, j.to, playhead);
    },
    cancel() {
      gen++;
      ctrl?.abort();
      if (typeof cancelIdle === "function") cancelIdle();
      cancelIdle = undefined;
      job = undefined;
      running = false;
      report();
    },
    progress: () => ({ done, total, running }),
  };
};
