// Shared pieces of the interchange formats (march/video/pro/interchange/common): frame rates as rationals, clip timing
// on the march/studio model (speed, remap curves in ext.remap, transitions in ext.transitionIn/Out), the import result,
// the media resolver hook, and a safe deep copy for metadata read from files.
//
// Pseudocode:
//   DERIVE rational rate from fps (NTSC rates → n*1000/1001)
//   DERIVE frame-grid time (snap when a read time sits on the sequence grid)
//   DERIVE clip length / source curve (constant speed or ext.remap keys)
//   EXTEND media lookup (resolver hook: reel / clip name / file → a project media)
//   SANITIZE json (deep copy without __proto__ / constructor keys, depth and size limited)
import type { Clip, MediaRef, Project } from "../model.ts";
import { type FrameBlend, type Remap, type RemapKey, remapOf, withRemap, setSpeed as withSpeed } from "../remap.ts";

/** A frame rate as a fraction: frames per second = num / den. */
export interface Rate { num: number; den: number }

/** 23.976 → 24000/1001, 29.97 → 30000/1001, 25 → 25/1. */
export function rateOf(fps: number): Rate {
  const r = Math.round(fps);
  if (Math.abs(fps - r) < 1e-9) return { num: r, den: 1 };
  const ntsc = Math.round(fps * 1.001);
  if (Math.abs(fps - (ntsc * 1000) / 1001) < 0.005) return { num: ntsc * 1000, den: 1001 };
  return { num: Math.round(fps * 1000), den: 1000 };
}

/** The project's fps number of a rate (30000/1001 → 29.97, 24000/1001 → 23.976). */
export function fpsOf(rate: Rate): number {
  if (rate.den === 1001) return Math.round((rate.num / rate.den) * 1000) / 1000;
  return rate.num / rate.den;
}

/** Frame number of `t` when it sits on the grid of `fps` (within 1/10000 frame, the core rounds to 1 µs), else undefined. */
export function gridFrame(t: number, fps: number, eps = 1e-4): number | undefined {
  const f = t * fps, r = Math.round(f);
  return Math.abs(f - r) < eps ? r : undefined;
}

/** Back onto the frame grid of `fps` when within 1/10000 frame (else unchanged). */
export const onGrid = (t: number, fps: number): number => { const f = gridFrame(t, fps); return f === undefined ? t : f / fps; };

// ── clip timing on the studio model ──────────────────────────────────────────────────────────────────────────────

// One remap model for the whole pro layer: remap.ts (curves in ext.remap, timeMap "remap"; reverse is a falling curve).
export { type Remap, type RemapKey, remapOf, lengthOf, endOf, curveOf, signedSpeed, withRemap, setSpeed as withSpeed } from "../remap.ts";

/** A transition stored on a clip (`ext.transitionIn` / `ext.transitionOut` = { id, duration }). */
export interface TransitionRef { id: string; duration: number; [k: string]: unknown }
export function transitionOf(c: Clip, edge: "in" | "out"): TransitionRef | undefined {
  const t = c.ext?.[edge === "in" ? "transitionIn" : "transitionOut"] as TransitionRef | undefined;
  return t && typeof t.id === "string" && Number(t.duration) > 0 ? t : undefined;
}
export const withTransition = (c: Clip, edge: "in" | "out", t: TransitionRef): Clip =>
  ({ ...c, ext: { ...(c.ext ?? {}), [edge === "in" ? "transitionIn" : "transitionOut"]: t } });

/** Every sequence of a project: itself and its nested sequences (depth limited, each id once). */
export function allSequences(p: Project): Project[] {
  const out: Project[] = [];
  const seen = new Set<string>();
  const todo: { s: Project; d: number }[] = [{ s: p, d: 0 }];
  while (todo.length) {
    const { s, d } = todo.shift()!;
    if (seen.has(s.id) || d > 16) continue;
    seen.add(s.id);
    out.push(s);
    for (const n of s.sequences ?? []) todo.push({ s: n, d: d + 1 });
  }
  return out;
}

/** The media of a project and its nested sequences, by id. */
export const mediaById = (p: Project): Map<string, MediaRef> => new Map(allSequences(p).flatMap((s) => s.media ?? []).map((m) => [m.id, m]));

/** Visual tracks (everything but audio). */
export const isVisual = (kind: string): boolean => kind !== "audio";

/** A clip without undefined fields (exactOptionalPropertyTypes-friendly). */
export function tidy<T extends object>(o: T): T {
  const r = { ...o } as Record<string, unknown>;
  for (const k of Object.keys(r)) if (r[k] === undefined) delete r[k];
  return r as T;
}

// ── import plumbing ──────────────────────────────────────────────────────────────────────────────────────────────

/** What a file says about one piece of media, for the resolver. */
export interface MediaHint {
  /** Our own media id, when the file carried it. */
  id?: string | undefined;
  reel?: string | undefined;
  name?: string | undefined;
  src?: string | undefined;
  duration?: number | undefined;
}

/** App hook: finds the project media for a hint (a MediaRef, or the id of one in `media`). */
export type MediaResolver = (hint: MediaHint) => MediaRef | string | undefined;

export interface ImportOptions {
  /** Media already in the project, matched by id / name / src / reel before the resolver runs. */
  media?: readonly MediaRef[] | undefined;
  resolve?: MediaResolver | undefined;
  /** Largest input accepted, in characters (default 16 MB). */
  maxSize?: number | undefined;
}

export type ImportResult = { ok: true; project: Project; warnings: string[] } | { ok: false; error: string };

export const MAX_SIZE = 16 * 1024 * 1024;

/** Collects media while reading a file: resolves each hint once, creates stand-ins for the rest. */
export function mediaTable(opts: ImportOptions, warnings: string[]) {
  const known = opts.media ?? [];
  const out = new Map<string, MediaRef>();
  const byKey = new Map<string, string>();
  let n = 0;
  const lc = (s: string | undefined) => (s ?? "").toLowerCase();
  const base = (s: string | undefined) => lc(s).replace(/^.*[\\/]/, "").replace(/\.[a-z0-9]+$/, "");
  function find(h: MediaHint): MediaRef | undefined {
    const r = opts.resolve?.(h);
    if (typeof r === "string") return known.find((m) => m.id === r);
    if (r) return r;
    return known.find((m) => (h.id && m.id === h.id) ||
      (h.src && m.src === h.src) ||
      (h.name && (lc(m.name) === lc(h.name) || base(m.src) === base(h.name))) ||
      (h.reel && lc(String(m.meta?.["reel"] ?? "")) === lc(h.reel)));
  }
  return {
    /** Media id for a hint; `extra` fills a stand-in that nothing matched. */
    get(h: MediaHint, extra?: Partial<MediaRef>): string {
      const key = `${h.id ?? ""}|${h.src ?? ""}|${h.name ?? ""}|${h.reel ?? ""}`;
      const hit = byKey.get(key);
      if (hit) {
        const m = out.get(hit)!;
        if (h.duration !== undefined && h.duration > (m.duration ?? 0)) out.set(hit, { ...m, duration: h.duration });
        return hit;
      }
      let m = find(h);
      if (!m) {
        const id = extra?.id && !out.has(extra.id) ? extra.id : `m${++n}`;
        m = tidy({ kind: "video", src: h.src ?? "", duration: h.duration, ...extra, id }) as MediaRef;
        if (h.name && m.name === undefined) m.name = h.name;
        if (h.reel) m.meta = { ...(m.meta ?? {}), reel: h.reel };
        if (!m.src) warnings.push(`media not found: ${h.name ?? h.reel ?? "?"}`);
      }
      byKey.set(key, m.id);
      if (!out.has(m.id)) out.set(m.id, m);
      return m.id;
    },
    src: (id: string): string | undefined => out.get(id)?.src || undefined,
    list: (): MediaRef[] => [...out.values()],
  };
}

const BAD = new Set(["__proto__", "constructor", "prototype"]);

/** Deep copy of JSON-like data from a file: plain values only, no prototype keys, bounded depth and size. */
export function cleanJson(v: unknown, depth = 0, budget = { n: 100000 }): unknown {
  if (--budget.n < 0 || depth > 32) return undefined;
  if (v === null || typeof v === "string" || typeof v === "boolean") return v;
  if (typeof v === "number") return Number.isFinite(v) ? v : undefined;
  if (Array.isArray(v)) return v.map((x) => cleanJson(x, depth + 1, budget));
  if (typeof v !== "object") return undefined;
  const o: Record<string, unknown> = {};
  for (const k of Object.keys(v as object)) {
    if (BAD.has(k)) continue;
    const x = cleanJson((v as Record<string, unknown>)[k], depth + 1, budget);
    if (x !== undefined) o[k] = x;
  }
  return o;
}

/** A plain object from file data, or undefined. */
export const cleanObj = (v: unknown): Record<string, unknown> | undefined => {
  const c = cleanJson(v);
  return c && typeof c === "object" && !Array.isArray(c) ? (c as Record<string, unknown>) : undefined;
};

/**
 * Our own record of a clip carried in a file's metadata, without what the file itself says (timing, speed, curve):
 * written next to the clip and merged back under the file's timing on import.
 */
export function clipRecord(c: Clip, dropTransitions = false): Record<string, unknown> {
  const { start: _s, in: _i, out: _o, speed: _sp, timeMap: _tm, ...rest } = c;
  const r: Record<string, unknown> = { ...rest };
  if (c.ext) {
    const { remap, transitionIn, transitionOut, ...ext } = c.ext;
    const keep: Record<string, unknown> = { ...ext };
    if (remap && (remap as Remap).frames) keep["remapFrames"] = (remap as Remap).frames;
    if (!dropTransitions) { if (transitionIn) keep["transitionIn"] = transitionIn; if (transitionOut) keep["transitionOut"] = transitionOut; }
    if (Object.keys(keep).length) r["ext"] = keep; else delete r["ext"];
  }
  return r;
}

/**
 * A clip from our record (may be missing) and the file's timing: `in`/`out` with a speed (negative: backwards), or a
 * source curve (keys from the clip start).
 */
export function clipFrom(record: Record<string, unknown> | undefined, timing: { id: string; track: string; start: number; in: number; out: number; speed?: number | undefined },
  curve?: { keys: RemapKey[]; linear: boolean } | undefined): Clip {
  const r: Record<string, unknown> = { ...(record ?? {}) };
  for (const k of ["start", "in", "out", "speed", "timeMap", "remapKeys", "remapCurve"]) delete r[k];
  let ext = r["ext"] && typeof r["ext"] === "object" ? { ...(r["ext"] as Record<string, unknown>) } : undefined;
  if (ext) { delete ext["remap"]; if (!Object.keys(ext).length) ext = undefined; }
  if (ext) r["ext"] = ext; else delete r["ext"];
  let c = { ...r, id: typeof r["id"] === "string" ? (r["id"] as string) : timing.id, track: typeof r["track"] === "string" ? (r["track"] as string) : timing.track, start: timing.start, in: timing.in, out: timing.out } as Clip;
  if (curve && curve.keys.length >= 2) c = applyCurve(c, curve.keys, curve.linear);
  else if (timing.speed !== undefined && timing.speed !== 1) c = withSpeed(c, timing.speed);
  if (c.ext && "remapFrames" in c.ext) {
    const { remapFrames: _f, ...e } = c.ext;
    c = { ...c, ext: e };
    if (!Object.keys(e).length) delete c.ext;
  }
  return c;
}

function applyCurve(c: Clip, keys: RemapKey[], linear: boolean): Clip {
  const frames = c.ext?.["remapFrames"];
  let out: Clip;
  if (keys.length === 2 && linear && keys[1]!.at > keys[0]!.at) {
    const [a, b] = keys as [RemapKey, RemapKey];
    const sp = Math.round(((b.src - a.src) / (b.at - a.at)) * 1e9) / 1e9;
    out = sp > 0 ? { ...c, in: a.src, out: b.src, ...(sp !== 1 ? { speed: sp } : {}) } : withRemap(c, { keys, curve: "linear" });
  } else out = withRemap(c, { keys, curve: linear ? "linear" : "smooth" });
  const r = remapOf(out);
  if (r && typeof frames === "string") out = { ...out, ext: { ...out.ext, remap: { ...r, frames: frames as FrameBlend } } };
  return out;
}
