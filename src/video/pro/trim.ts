// Trim mode (march/video/pro/trim): ripple, roll, slip, slide, asymmetric multi-track trims and split edits (J and L
// cuts) on the march/studio project. The core's trim / roll / slip / slide edit one clip on one track; these are the
// trim-mode versions: edit points are the edges between clips, linked audio and video trim together unless `linked`
// is false, sync-locked tracks ripple along, and remapped clips (ext.remap curves) keep their curve.
//
// Pseudocode:
//   READ prop edit point (track, clip, side in|out|roll), delta
//   GUARD locked track
//   DERIVE clamp delta (source bounds, one frame minimum, neighbour bounds for roll and slide)
//   DERIVE new clip edges; ripple later clips on the same track (ripple), on sync-locked tracks (ripple with sync lock)
//   DERIVE linked partners trimmed the same (unless linked is false)
//   EMIT new project
import { type Clip, type Project, type Time, isLocked, trackClips } from "./model.ts";
import { endOf, lengthOf, remapOf, speedOf, withRemap, sourceAt, type Remap } from "./remap.ts";
import { syncTracks } from "./edit.ts";

export type TrimSide = "in" | "out";
export type TrimKind = "ripple" | "roll" | "slip" | "slide";

export interface TrimOptions {
  /** Source length of a clip's source (bounds trims; default the clip's sourceDuration, else unbounded). */
  sourceLength?: ((c: Clip) => Time | undefined) | undefined;
  /** Smallest clip length (default 1/fps). */
  minLength?: Time | undefined;
  /** Linked clips trim together (default true). */
  linked?: boolean | undefined;
  /** Tracks that ripple along (default: sync-locked tracks). `false`: only the trimmed tracks ripple. */
  syncLock?: readonly string[] | false | undefined;
}

/** One edit point: a clip's edge on a track. */
export interface EditPoint {
  track: string;
  clip: string;
  side: TrimSide;
}

const abs = Math.abs;

function find(p: Project, track: string, clip: string): Clip | undefined {
  const c = p.clips.find((x) => x.id === clip && x.track === track);
  return c && !isLocked(p, track) ? c : undefined;
}

const mapAll = (p: Project, fn: (c: Clip) => Clip): Project => ({ ...p, clips: p.clips.map((c) => (isLocked(p, c.track) ? c : fn(c))) });

/** Clips that share a link group with `c` (itself included). */
export function linkedWith(p: Project, c: Clip): Set<string> {
  const ids = new Set([c.id]);
  if (c.link) for (const x of p.clips) if (x.link === c.link) ids.add(x.id);
  return ids;
}

const srcLen = (c: Clip, o: TrimOptions): number => o.sourceLength?.(c) ?? c.sourceDuration ?? Infinity;

/** How far an edge may move: the source bounds and the minimum length. */
export function trimLimits(c: Clip, side: TrimSide, o: TrimOptions = {}, fps = 30): [Time, Time] {
  const min = o.minLength ?? 1 / fps;
  const len = lengthOf(c);
  const r = remapOf(c);
  if (r) {
    // a curve holds its first / last source frame past its ends; only the length is bounded
    return side === "out" ? [-(len - min), Infinity] : [-Infinity, len - min];
  }
  const sp = speedOf(c);
  if (side === "out") return [-(len - min), (srcLen(c, o) - c.out) / sp];
  return [-c.in / sp, len - min];
}

/** A curve cut to [a, b) of its own time (keys outside dropped, edges added). */
function cutCurve(r: Remap, a: Time, b: Time): Remap {
  const inner = r.keys.filter((k) => k.at > a && k.at < b);
  return { ...r, keys: [{ at: a, src: sourceAt(r, a) }, ...inner, { at: b, src: sourceAt(r, b) }].map((k) => ({ at: k.at - a, src: k.src })) };
}

/** Moves one edge of a clip by `d` timeline seconds (no rippling). In-edge: the clip's start stays put unless `move`. */
export function trimEdge(c: Clip, side: TrimSide, d: Time, move = false): Clip {
  const r = remapOf(c);
  if (r) {
    const len = lengthOf(c);
    const next = side === "out" ? withRemap(c, cutCurve(r, 0, len + d)) : withRemap(c, cutCurve(r, d, len));
    return side === "in" && move ? { ...next, start: c.start + d } : next;
  }
  const s = speedOf(c) * d;
  if (side === "out") return { ...c, out: c.out + s };
  const next = { ...c, in: c.in + s };
  return move ? { ...next, start: c.start + d } : next;
}

const clampTo = (d: number, [lo, hi]: [number, number]): number => Math.min(hi, Math.max(lo, d));

/**
 * Ripple trim: an edge moves and everything after it on the same track (and on sync-locked tracks) follows, so no gap
 * opens. `delta` > 0 makes an out-edge later / an in-edge later (shorter clip).
 */
export function rippleTrim(p: Project, e: EditPoint, delta: Time, o: TrimOptions = {}): Project {
  const hit = find(p, e.track, e.clip);
  if (!hit) return p;
  const linked = o.linked === false ? new Set([hit.id]) : linkedWith(p, hit);
  let d = delta;
  for (const c of p.clips) if (linked.has(c.id)) d = clampTo(d, trimLimits(c, e.side, o, p.fps));
  const edge = e.side === "out" ? endOf(hit) : hit.start;
  const shift = e.side === "out" ? d : -d;
  const ripple = new Set(o.syncLock === false ? [] : syncTracks(p, o.syncLock ? { syncLock: o.syncLock } : {}));
  for (const c of p.clips) if (linked.has(c.id)) ripple.add(c.track);
  return mapAll(p, (c) => {
    if (linked.has(c.id)) return trimEdge(c, e.side, d);
    if (ripple.has(c.track) && c.start >= edge - 1e-9) return { ...c, start: c.start + shift };
    return c;
  });
}

/** Roll: the cut between two neighbouring clips moves; the total length stays. */
export function rollEdit(p: Project, track: string, left: string, right: string, delta: Time, o: TrimOptions = {}): Project {
  const a = find(p, track, left), b = find(p, track, right);
  if (!a || !b) return p;
  const la = o.linked === false ? new Set([a.id]) : linkedWith(p, a);
  const lb = o.linked === false ? new Set([b.id]) : linkedWith(p, b);
  const d = clampTo(clampTo(delta, trimLimits(a, "out", o, p.fps)), trimLimits(b, "in", o, p.fps));
  return mapAll(p, (c) => (la.has(c.id) ? trimEdge(c, "out", d) : lb.has(c.id) ? trimEdge(c, "in", d, true) : c));
}

/** Slip: the clip shows an earlier or later part of its source; its place and length stay (curves shift as a whole). */
export function slipClip(p: Project, track: string, clip: string, delta: Time, o: TrimOptions = {}): Project {
  const hit = find(p, track, clip);
  if (!hit) return p;
  const s = Math.min(srcLen(hit, o) - hit.out, Math.max(-hit.in, delta * speedOf(hit)));
  const linked = o.linked === false ? new Set([hit.id]) : linkedWith(p, hit);
  return mapAll(p, (c) => {
    if (!linked.has(c.id)) return c;
    const r = remapOf(c);
    return r ? withRemap(c, { ...r, keys: r.keys.map((k) => ({ at: k.at, src: k.src + s })) }) : { ...c, in: c.in + s, out: c.out + s };
  });
}

/** Slide: the clip moves along the track; its neighbours' edges follow so nothing else moves. */
export function slideClip(p: Project, track: string, clip: string, delta: Time, o: TrimOptions = {}): Project {
  const hit = find(p, track, clip);
  if (!hit) return p;
  const clips = trackClips(p, track);
  const i = clips.findIndex((c) => c.id === clip);
  const prev = clips[i - 1], next = clips[i + 1];
  const touchPrev = !!prev && abs(endOf(prev) - hit.start) < 1e-6, touchNext = !!next && abs(next.start - endOf(hit)) < 1e-6;
  let d = delta;
  if (touchPrev) d = clampTo(d, trimLimits(prev!, "out", o, p.fps));
  else d = Math.max(d, prev ? endOf(prev) - hit.start : -hit.start);
  if (touchNext) d = clampTo(d, trimLimits(next!, "in", o, p.fps));
  else if (next) d = Math.min(d, next.start - endOf(hit));
  return {
    ...p,
    clips: p.clips.map((c) => {
      if (c.id === clip) return { ...c, start: c.start + d };
      if (touchPrev && c.id === prev!.id) return trimEdge(c, "out", d);
      if (touchNext && c.id === next!.id) return trimEdge(c, "in", d, true);
      return c;
    }),
  };
}

/**
 * Asymmetric trim: several edit points move by the same drag, each on its own side. Each track ripples by its own
 * amount (out-edges push later clips, in-edges pull them), so tracks may deliberately go out of sync.
 */
export function trimMany(p: Project, points: readonly (EditPoint & { kind?: "ripple" | "roll" | undefined; partner?: string | undefined })[], delta: Time, o: TrimOptions = {}): Project {
  let d = delta;
  for (const e of points) {
    const hit = find(p, e.track, e.clip);
    if (hit) d = clampTo(d, trimLimits(hit, e.side, o, p.fps));
  }
  let s = p;
  for (const e of points) {
    if (e.kind === "roll" && e.partner) {
      s = e.side === "out" ? rollEdit(s, e.track, e.clip, e.partner, d, { ...o, linked: false }) : rollEdit(s, e.track, e.partner, e.clip, d, { ...o, linked: false });
    } else s = rippleTrim(s, e, d, { ...o, linked: false, syncLock: false });
  }
  return s;
}

/**
 * Split edit (J and L cuts): rolls only the audio of a cut by `offset`. offset < 0 starts the next clip's audio
 * before its picture (J cut); offset > 0 lets the previous clip's audio run past the cut (L cut).
 */
export function splitEdit(p: Project, cutAt: Time, audioTrack: string, offset: Time, o: TrimOptions = {}): Project {
  const clips = trackClips(p, audioTrack);
  const left = clips.find((c) => abs(endOf(c) - cutAt) < 1e-6);
  const right = clips.find((c) => abs(c.start - cutAt) < 1e-6);
  if (!left || !right) return p;
  return rollEdit(p, audioTrack, left.id, right.id, offset, { ...o, linked: false });
}

/** The edit points nearest to `t` on the given tracks (what the trim tool selects on a click near a cut). */
export function nearestEditPoints(p: Project, t: Time, tracks: readonly string[], within: Time): EditPoint[] {
  const out: EditPoint[] = [];
  for (const tr of tracks) {
    let best: EditPoint | undefined, bd = within;
    for (const c of trackClips(p, tr)) {
      const di = abs(c.start - t), de = abs(endOf(c) - t);
      if (di <= bd) { bd = di; best = { track: tr, clip: c.id, side: "in" }; }
      if (de < bd) { bd = de; best = { track: tr, clip: c.id, side: "out" }; }
    }
    if (best) out.push(best);
  }
  return out;
}

/** The trim-mode edits as named studio operations (`studio(p, { ops: TRIM_OPS })`). */
export const TRIM_OPS = { rippleTrim, rollEdit, slipClip, slideClip, trimMany, splitEdit };
