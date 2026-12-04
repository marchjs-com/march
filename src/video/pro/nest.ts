// Nested sequences and compound clips (march/video/pro/nest): turn selected clips into a sequence of their own and put
// one clip in their place (nest / compound), open it back up (expand). A march/studio project is one sequence; its
// nested sequences live in `project.sequences` (each a project of its own) and a nested clip's source is
// `{ sequence: id }`; compound clips are nested sequences marked `ext.compound` (hidden from the bins).
//
// Pseudocode:
//   READ prop selected clip ids
//   DERIVE their range (first start → last end) and the tracks they use
//   DERIVE new sequence with those clips moved to time 0, tracks kept in order
//   DERIVE parent: clips removed, one clip (source sequence) put on the topmost used track
//   EMIT new project (pure)
import { type Clip, type Project, type Time, newId } from "./model.ts";
import { endOf } from "./remap.ts";

export interface NestResult {
  project: Project;
  /** The new sequence. */
  sequence: string;
  /** The clip that stands for it in the parent. */
  clip: string;
}

const usesSeq = (c: Clip, id: string): boolean => !!c.source && "sequence" in c.source && c.source.sequence === id;

/** Puts the selected clips into a new nested sequence and replaces them with one clip. */
export function nest(p: Project, clipIds: readonly string[], opts: { name?: string | undefined; compound?: boolean | undefined } = {}): NestResult | undefined {
  const sel = new Set(clipIds);
  const picked = p.clips.filter((c) => sel.has(c.id) && !p.tracks.find((t) => t.id === c.track)?.locked);
  if (!picked.length) return undefined;
  const start = Math.min(...picked.map((c) => c.start));
  const end = Math.max(...picked.map(endOf));
  const used = p.tracks.filter((t) => picked.some((c) => c.track === t.id));
  const childId = newId("q");
  const ids = new Map(used.map((t) => [t.id, newId("t")]));
  const name = opts.name ?? `${p.name ?? "Sequence"} – nest`;
  const child: Project = {
    version: 1, id: childId, name, fps: p.fps, width: p.width, height: p.height,
    tracks: used.map((t) => ({ id: ids.get(t.id)!, kind: t.kind, ...(t.name ? { name: t.name } : {}) })),
    clips: picked.map((c) => ({ ...c, track: ids.get(c.track)!, start: c.start - start })),
    markers: [], buses: [], master: {},
    ...(opts.compound ? { ext: { compound: true } } : {}),
  };
  const target = used.find((t) => t.kind !== "audio") ?? used[0]!;
  const clip: Clip = {
    id: newId(), track: target.id, source: { sequence: childId }, start, in: 0, out: end - start, sourceDuration: end - start, name,
    ext: { nested: true, ...(target.kind === "audio" ? { stream: "audio" } : {}) },
  };
  return {
    project: { ...p, clips: [...p.clips.filter((c) => !sel.has(c.id) || !picked.includes(c)), clip], sequences: [...(p.sequences ?? []), child] },
    sequence: childId, clip: clip.id,
  };
}

/** Compound clip: a nest that lives inside its parent (not listed in the bins). */
export const compound = (p: Project, clipIds: readonly string[], name?: string): NestResult | undefined =>
  nest(p, clipIds, { name, compound: true });

/**
 * Expands a nested clip back into its parent: the child's clips, cropped to the part the nested clip shows, go to the
 * parent's tracks (new tracks are added when the parent has too few of a kind). A compound child is removed when
 * nothing else uses it.
 */
export function expand(p: Project, clipId: string): Project {
  const nc = p.clips.find((c) => c.id === clipId);
  if (!nc || !nc.source || !("sequence" in nc.source)) return p;
  const childId = nc.source.sequence as string;
  const child = p.sequences?.find((s) => s.id === childId);
  const host = p.tracks.find((t) => t.id === nc.track);
  if (!child || !host || host.locked) return p;
  const offset = nc.start - nc.in;
  const tracks = [...p.tracks];
  const byKind = new Map<string, number>();
  const moved: Clip[] = [];
  for (const ct of child.tracks) {
    const k = byKind.get(ct.kind) ?? 0;
    byKind.set(ct.kind, k + 1);
    let target = ct.kind === host.kind && k === 0 ? host : tracks.filter((t) => t.kind === ct.kind)[k];
    if (!target) { target = { id: newId("t"), kind: ct.kind }; tracks.push(target); }
    for (const c of child.clips) {
      if (c.track !== ct.id || endOf(c) <= nc.in || c.start >= nc.out) continue;
      const x = { ...c, id: newId(), track: target.id, start: c.start + offset };
      if (x.start + 1e-9 >= nc.start - 1e-9) moved.push(x);
    }
  }
  const clips = [...p.clips.filter((c) => c.id !== clipId), ...moved];
  const stillUsed = clips.some((c) => usesSeq(c, childId)) || (p.sequences ?? []).some((s) => s.id !== childId && s.clips.some((c) => usesSeq(c, childId)));
  const drop = !!child.ext?.["compound"] && !stillUsed;
  return { ...p, tracks, clips, sequences: (p.sequences ?? []).filter((s) => !(drop && s.id === childId)) };
}

/** Sequences a sequence uses, directly or deeper (to refuse nesting a sequence inside itself); depth limited. */
export function nestedIn(p: Project, seqId: string, seen = new Set<string>(), depth = 0): Set<string> {
  const s = seqId === p.id ? p : p.sequences?.find((x) => x.id === seqId);
  if (!s || seen.has(seqId) || depth > 32) return seen;
  seen.add(seqId);
  for (const c of s.clips) if (c.source && "sequence" in c.source) nestedIn(p, c.source.sequence as string, seen, depth + 1);
  return seen;
}

/** True when putting `childId` into `parentId` would make a loop. */
export const wouldLoop = (p: Project, parentId: string, childId: string): boolean => nestedIn(p, childId).has(parentId);

/** Length of a sequence used as a source. */
export const nestedLength = (p: Project, seqId: string): Time => {
  const s = seqId === p.id ? p : p.sequences?.find((x) => x.id === seqId);
  return s ? s.clips.reduce((n, c) => Math.max(n, endOf(c)), 0) : 0;
};
