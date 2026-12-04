// The professional layer edits march/studio's one project model (march/video/pro/model): a project is one sequence
// (flat `clips`, each naming its `track`), nested sequences live in `project.sequences`, and everything the pro layer
// adds sits in its own `ext` namespace (`ext.remap`, `ext.grade`, `ext.bins`, `ext.review`, `ext.stream`…), which the
// core keeps as it is. This file only re-exports the studio types and adds the few helpers the pro modules share.
//
// Pseudocode:
//   READ prop project (march/studio model)
//   DERIVE track clips (sorted), clip under a time, sequence by id
//   EMIT new project (pure; replace a track's clips, write an ext namespace)
import type { Clip, Project, Track } from "../../studio/model.ts";
import { clipEnd } from "../../studio/model.ts";

export type { Clip, ClipSource, EffectRef, Marker, MediaRef, Project, Track, TrackKind } from "../../studio/model.ts";
export { newId, clipEnd, clipLength, trackClips, clipById, emptyProject, projectDuration, registerTimeMap } from "../../studio/model.ts";

/** A time on the timeline or in a source, in seconds. */
export type Time = number;

/** A sorted copy of clips by start. */
export const sorted = (clips: readonly Clip[]): Clip[] => [...clips].sort((a, b) => a.start - b.start);

/** The clip under time `t` on a track, if any. */
export const clipAt = (p: Project, track: string, t: Time): Clip | undefined =>
  p.clips.find((c) => c.track === track && c.start <= t + 1e-9 && t < clipEnd(c) - 1e-9);

/** The track of a clip. */
export const trackOf = (p: Project, c: Clip): Track | undefined => p.tracks.find((t) => t.id === c.track);

/** True when a track is locked (its clips do not change). */
export const isLocked = (p: Project, track: string): boolean => !!p.tracks.find((t) => t.id === track)?.locked;

/** Replaces every clip of `track` (other tracks' clips stay in place). */
export const withTrackClips = (p: Project, track: string, clips: readonly Clip[]): Project =>
  ({ ...p, clips: [...p.clips.filter((c) => c.track !== track), ...clips.map((c) => (c.track === track ? c : { ...c, track }))] });

/** Maps every clip on unlocked tracks. */
export const mapClips = (p: Project, fn: (c: Clip) => Clip): Project => {
  const locked = new Set(p.tracks.filter((t) => t.locked).map((t) => t.id));
  return { ...p, clips: p.clips.map((c) => (locked.has(c.track) ? c : fn(c))) };
};

/** A nested sequence of a project (or the project itself when the id is its own). */
export const sequenceOf = (p: Project, id: string): Project | undefined => (p.id === id ? p : p.sequences?.find((s) => s.id === id));

/** Replaces a nested sequence (or the project itself). */
export const withSequence = (p: Project, s: Project): Project =>
  s.id === p.id ? { ...s, sequences: p.sequences } : { ...p, sequences: (p.sequences ?? []).map((x) => (x.id === s.id ? s : x)) };

/** Reads a namespaced extension value of a clip, track or project. */
export const ext = <T>(o: { ext?: Record<string, unknown> | undefined }, key: string): T | undefined =>
  o.ext?.[key] as T | undefined;

/** Writes a namespaced extension value (immutable; `undefined` removes it, an empty ext goes away). */
export const withExt = <O extends { ext?: Record<string, unknown> | undefined }>(o: O, key: string, value: unknown): O => {
  const next = { ...(o.ext ?? {}) };
  if (value === undefined) delete next[key];
  else next[key] = value;
  if (Object.keys(next).length) return { ...o, ext: next };
  const { ext: _e, ...rest } = o;
  return rest as O;
};

/** Snaps a time to the frame grid of `fps`. */
export const snapFrame = (t: Time, fps: number): Time => Math.round(t * fps) / fps;
