// Three-point editing (march/video/pro/edit): insert, overwrite, replace, fit to fill, lift, extract, with source
// patching (which source stream goes to which track) and sync lock (which tracks ripple along). Pure functions over a
// march/studio project (one sequence): each returns a new project, so they run inside the core's history (`EDIT_OPS`
// for studio's `ops` / registerOp) unchanged. Remapped clips split along their curve.
//
// Pseudocode (semantic-map vocabulary):
//   READ prop sourceIn|sourceOut|programIn|programOut|playhead
//   DERIVE edit range (three points → the fourth; four points → fit to fill or source length)
//   DERIVE target tracks (patch: source video → V track, source audio → A tracks; locked tracks skipped)
//   DERIVE split at program in (every sync-locked track) → ripple later clips (insert)
//   DERIVE clear range on target tracks (overwrite, lift) → ripple back (extract)
//   EMIT new project (pure; history is the core's)
import { type Clip, type ClipSource, type Project, type Time, newId, clipAt, isLocked } from "./model.ts";
import { endOf, lengthOf, speedOf, splitRemap, remapOf } from "./remap.ts";

/** The part of a source being edited in, and which of its streams it has. */
export interface SourceRange {
  source: ClipSource;
  /** Source in point. */
  in: Time;
  /** Source out point. */
  out: Time;
  /** Has a picture (default true for video media). */
  video?: boolean | undefined;
  /** Number of audio streams (default 1). */
  audio?: number | undefined;
  name?: string | undefined;
}

/** Where each source stream goes: a track id, or null to leave that stream out. */
export interface Patch {
  video?: string | null | undefined;
  audio?: readonly (string | null)[] | undefined;
}

/** The marks the user set; any three are enough, a missing program in falls back to the playhead. */
export interface Marks {
  sourceIn?: Time | undefined;
  sourceOut?: Time | undefined;
  programIn?: Time | undefined;
  programOut?: Time | undefined;
  /** Program playhead (used when no program in is set). */
  playhead?: Time | undefined;
  /** Length of the source (bounds sourceOut when it is missing). */
  sourceDuration?: Time | undefined;
}

export interface ResolvedRange {
  sourceIn: Time;
  sourceOut: Time;
  programIn: Time;
  programOut: Time;
  /** Speed needed to fit (1 unless fit to fill changed it). */
  speed: number;
}

export interface EditOptions {
  /** Tracks that ripple with an insert or extract (default: every unlocked track whose ext.syncLock is not false). */
  syncLock?: readonly string[] | undefined;
}

export interface EditResult {
  project: Project;
  /** Ids of the clips the edit put on the timeline. */
  added: string[];
  /** The resolved edit range. */
  range: ResolvedRange;
}

/**
 * Resolves three-point editing: the fourth point from three; with four points the source length wins unless `fit` is
 * true (then the speed changes so the source fills the program range).
 */
export function resolveMarks(m: Marks, fit = false): ResolvedRange {
  const dur = m.sourceDuration ?? Infinity;
  let sIn = m.sourceIn, sOut = m.sourceOut, pIn = m.programIn, pOut = m.programOut;
  if (pIn === undefined && pOut === undefined) pIn = m.playhead ?? 0;
  const srcLen = sIn !== undefined && sOut !== undefined ? sOut - sIn : undefined;
  const progLen = pIn !== undefined && pOut !== undefined ? pOut - pIn : undefined;
  if (srcLen !== undefined && progLen !== undefined) {
    if (fit && progLen > 0) return { sourceIn: sIn!, sourceOut: sOut!, programIn: pIn!, programOut: pOut!, speed: srcLen / progLen };
    return { sourceIn: sIn!, sourceOut: sOut!, programIn: pIn!, programOut: pIn! + srcLen, speed: 1 };
  }
  if (srcLen !== undefined) {
    if (pIn !== undefined) return { sourceIn: sIn!, sourceOut: sOut!, programIn: pIn, programOut: pIn + srcLen, speed: 1 };
    return { sourceIn: sIn!, sourceOut: sOut!, programIn: pOut! - srcLen, programOut: pOut!, speed: 1 };   // backtimed
  }
  if (progLen !== undefined) {
    if (sIn !== undefined) return { sourceIn: sIn, sourceOut: Math.min(dur, sIn + progLen), programIn: pIn!, programOut: pIn! + Math.min(progLen, dur - sIn), speed: 1 };
    if (sOut !== undefined) return { sourceIn: Math.max(0, sOut - progLen), sourceOut: sOut, programIn: pIn!, programOut: pOut!, speed: 1 };
    return { sourceIn: 0, sourceOut: Math.min(dur, progLen), programIn: pIn!, programOut: pIn! + Math.min(progLen, dur), speed: 1 };
  }
  // Two points or fewer: from source in (or 0) to source out (or its end), at the program point.
  const a = sIn ?? 0, b = sOut ?? dur;
  const len = (Number.isFinite(b) ? b : a + 5) - a;
  if (pIn !== undefined) return { sourceIn: a, sourceOut: a + len, programIn: pIn, programOut: pIn + len, speed: 1 };
  return { sourceIn: a, sourceOut: a + len, programIn: pOut! - len, programOut: pOut!, speed: 1 };
}

/** Splits a clip at timeline time `at`; returns [left, right] (one side undefined when `at` is outside). */
export function splitClip(c: Clip, at: Time, rightLink?: string): [Clip | undefined, Clip | undefined] {
  if (at <= c.start) return [undefined, c];
  if (at >= endOf(c)) return [c, undefined];
  if (remapOf(c)) {
    const [l, r] = splitRemap(c, at);
    return [l, { ...r, id: newId(), ...(rightLink ? { link: rightLink } : {}) }];
  }
  const dt = (at - c.start) * speedOf(c);
  const right: Clip = { ...c, id: newId(), start: at, in: c.in + dt };
  if (rightLink) right.link = rightLink;
  return [{ ...c, out: c.in + dt }, right];
}

/** Keeps a clip's id on its left piece and gives right pieces of linked clips one shared new link id. */
function linkMapper(): (link: string | undefined) => string | undefined {
  const map = new Map<string, string>();
  return (link) => {
    if (!link) return undefined;
    let v = map.get(link);
    if (!v) map.set(link, (v = newId("l")));
    return v;
  };
}

const touches = (p: Project, c: Clip, ids: readonly string[] | undefined): boolean => (!ids || ids.includes(c.track)) && !isLocked(p, c.track);

/** Splits every clip of the given tracks that crosses `at` (linked pieces stay linked to each other; curves split too). */
export function splitAt(p: Project, at: Time, trackIds?: readonly string[]): Project {
  const relink = linkMapper();
  const clips: Clip[] = [];
  for (const c of p.clips) {
    if (!touches(p, c, trackIds) || !(c.start < at && at < endOf(c))) { clips.push(c); continue; }
    const [l, r] = splitClip(c, at, relink(c.link));
    if (l) clips.push(l);
    if (r) clips.push(r);
  }
  return { ...p, clips };
}

/** Removes [a, b) from the given tracks (default every track), leaving a gap. */
export function clearRange(p: Project, a: Time, b: Time, trackIds?: readonly string[]): Project {
  if (b <= a) return p;
  const relink = linkMapper();
  const clips: Clip[] = [];
  for (const c of p.clips) {
    const e = endOf(c);
    if (!touches(p, c, trackIds) || e <= a || c.start >= b) { clips.push(c); continue; }
    if (c.start < a) { const [l] = splitClip(c, a); if (l) clips.push(l); }
    if (e > b) { const [, r] = splitClip(c, b, relink(c.link)); if (r) clips.push(r); }
  }
  return { ...p, clips };
}

/** Moves every clip that starts at or after `at` by `delta` on the given tracks. */
export function shiftAfter(p: Project, at: Time, delta: Time, trackIds: readonly string[]): Project {
  if (!delta) return p;
  return { ...p, clips: p.clips.map((c) => (touches(p, c, trackIds) && c.start >= at - 1e-9 ? { ...c, start: c.start + delta } : c)) };
}

/** Tracks that ripple: the given list, else every unlocked track whose ext.syncLock is not false. */
export function syncTracks(p: Project, opts: EditOptions = {}): string[] {
  return opts.syncLock ? [...opts.syncLock] : p.tracks.filter((t) => !t.locked && t.ext?.["syncLock"] !== false).map((t) => t.id);
}

/** The default patch: the first video track and the first audio tracks. */
export function defaultPatch(p: Project, src: SourceRange): Patch {
  const v = p.tracks.find((t) => t.kind === "video" && !t.locked);
  const as = p.tracks.filter((t) => t.kind === "audio" && !t.locked);
  const n = src.audio ?? 1;
  return { video: src.video === false ? null : v?.id ?? null, audio: Array.from({ length: n }, (_, i) => as[i]?.id ?? null) };
}

/** The new clips of an edit, linked together, one per patched stream. */
function clipsFor(src: SourceRange, r: ResolvedRange, patch: Patch): Clip[] {
  const link = newId("l");
  const base = { source: src.source, start: r.programIn, in: r.sourceIn, out: r.sourceOut, link, ...(src.name ? { name: src.name } : {}), ...(r.speed !== 1 ? { speed: r.speed } : {}) };
  const out: Clip[] = [];
  if (patch.video) out.push({ ...base, id: newId(), track: patch.video, ext: { stream: "video" } });
  (patch.audio ?? []).forEach((id, i) => { if (id) out.push({ ...base, id: newId(), track: id, ext: { stream: "audio", channel: i } }); });
  if (out.length === 1) delete out[0]!.link;
  return out;
}

const place = (p: Project, items: Clip[]): Project => ({ ...p, clips: [...p.clips, ...items.filter((c) => !isLocked(p, c.track))] });

/** Insert: everything after the program in moves later by the edit's length on sync-locked tracks. */
export function insertEdit(p: Project, src: SourceRange, marks: Marks, patch = defaultPatch(p, src), opts: EditOptions = {}): EditResult {
  const r = resolveMarks({ ...marks, sourceIn: marks.sourceIn ?? src.in, sourceOut: marks.sourceOut ?? src.out });
  const ripple = [...new Set([...syncTracks(p, opts), ...targetIds(patch)])];
  const s = shiftAfter(splitAt(p, r.programIn, ripple), r.programIn, r.programOut - r.programIn, ripple);
  const items = clipsFor(src, r, patch);
  return { project: place(s, items), added: items.map((x) => x.id), range: r };
}

/** Overwrite: the edit replaces whatever is under it on the target tracks; nothing moves. */
export function overwriteEdit(p: Project, src: SourceRange, marks: Marks, patch = defaultPatch(p, src), fit = false): EditResult {
  const r = resolveMarks({ ...marks, sourceIn: marks.sourceIn ?? src.in, sourceOut: marks.sourceOut ?? src.out }, fit);
  const items = clipsFor(src, r, patch);
  return { project: place(clearRange(p, r.programIn, r.programOut, targetIds(patch)), items), added: items.map((x) => x.id), range: r };
}

type FourPoints = Required<Pick<Marks, "sourceIn" | "sourceOut" | "programIn" | "programOut">>;

/** Fit to fill: four points; the source's speed changes so it fills the program range exactly (overwrite). */
export function fitToFill(p: Project, src: SourceRange, marks: FourPoints, patch = defaultPatch(p, src)): EditResult {
  return overwriteEdit(p, src, marks, patch, true);
}

/**
 * Replace: the clip under the program playhead on the target track is swapped for the source, lined up so that the
 * source playhead frame lands on the program playhead; the length stays the old clip's.
 */
export function replaceEdit(p: Project, src: SourceRange, programPlayhead: Time, sourcePlayhead: Time, patch = defaultPatch(p, src)): EditResult | undefined {
  const vid = patch.video ?? patch.audio?.find(Boolean);
  const old = vid ? clipAt(p, vid, programPlayhead) : undefined;
  if (!old) return undefined;
  const sIn = sourcePlayhead - (programPlayhead - old.start);
  return overwriteEdit(p, src, { sourceIn: sIn, sourceOut: sIn + lengthOf(old), programIn: old.start, programOut: endOf(old) }, patch);
}

/** Lift: removes [in, out) from the target tracks (default every track), leaving a gap. */
export const lift = (p: Project, programIn: Time, programOut: Time, trackIds?: readonly string[]): Project =>
  clearRange(p, programIn, programOut, trackIds);

/** Extract: lift, then close the gap on every sync-locked track. */
export function extract(p: Project, programIn: Time, programOut: Time, trackIds?: readonly string[], opts: EditOptions = {}): Project {
  const ripple = [...new Set([...syncTracks(p, opts), ...(trackIds ?? [])])];
  return shiftAfter(clearRange(p, programIn, programOut, ripple), programOut, -(programOut - programIn), ripple);
}

/** Removes a gap (or a range) on one track and pulls the rest back (ripple delete). */
export const rippleDelete = (p: Project, trackId: string, a: Time, b: Time, opts: EditOptions = {}): Project => extract(p, a, b, [trackId], opts);

/** Track ids named in a patch. */
const targetIds = (p: Patch): string[] => [p.video, ...(p.audio ?? [])].filter((x): x is string => !!x);

/**
 * The edits as named studio operations (`studio(p, { ops: EDIT_OPS })` or `registerOp`): undo, redo and co-editing
 * treat them like the core's own (each takes the project and returns the new one).
 */
export const EDIT_OPS = {
  insertEdit: (p: Project, src: SourceRange, marks: Marks, patch?: Patch, opts?: EditOptions): Project => insertEdit(p, src, marks, patch ?? defaultPatch(p, src), opts).project,
  overwriteEdit: (p: Project, src: SourceRange, marks: Marks, patch?: Patch): Project => overwriteEdit(p, src, marks, patch ?? defaultPatch(p, src)).project,
  fitToFill: (p: Project, src: SourceRange, marks: FourPoints, patch?: Patch): Project => fitToFill(p, src, marks, patch ?? defaultPatch(p, src)).project,
  replaceEdit: (p: Project, src: SourceRange, programPlayhead: Time, sourcePlayhead: Time, patch?: Patch): Project =>
    replaceEdit(p, src, programPlayhead, sourcePlayhead, patch ?? defaultPatch(p, src))?.project ?? p,
  lift, extract, rippleDelete,
};
