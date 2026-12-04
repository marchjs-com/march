// Project collaboration (march/video/pro/review/collab): march/collab's core (operation log with Lamport clock + actor
// id, last-writer-wins per field path, tombstones, presence, locks with leases, snapshot and compaction) with the
// project's lock keys (sequence, clip, bin) and project presence (sequence, playhead), plus `diff` between two project
// versions. Transport-agnostic: the app passes { send, onMessage } (a March channel, a WebSocket…).
//
// Pseudocode (semantic-map vocabulary):
//   READ prop actor|base|transport
//   USE collab core (march/collab) with locksFor(path) → sequence|clip|bin
//   DERIVE diff (clips added|removed|moved|trimmed|changed, effects, markers) + summary
import type { Clip, Marker, Project } from "../model.ts";
import {
  createCollab as createCore, fromSnapshot as fromCoreSnapshot, deepEqual,
  type CollabOptions as CoreOptions, type Collab as CoreCollab, type Peer, type Path,
} from "../../../collab/index.ts";

// The model is march/collab's (one collaboration core for every editor): ops, stamps, LWW registers, presence, locks.
export {
  compareStamp, validPath, materialize, lockKey,
  type Path, type Op, type Stamp, type Lock, type Message, type Transport, type Change, type ApplyResult, type Snapshot,
} from "../../../collab/index.ts";
export { deepEqual };

/** Someone in the project: who, which sequence, where the playhead is and what is selected. */
export interface Presence extends Peer {
  sequenceId?: string | undefined;
  playhead?: number | undefined;
}

/** What a lock guards in a project. */
export interface LockTarget { kind: "sequence" | "bin" | "clip"; id: string }

/** The lock keys that guard a path: its sequence, its clip, its bin (bins live under ext.bins). */
export const locksFor = (p: Path): string[] => {
  const out: string[] = [];
  for (let i = 0; i < p.length - 1; i++) {
    const k = p[i], v = p[i + 1]!;
    if (k === "sequences") out.push(`sequence:${v}`);
    else if (k === "clips") out.push(`clip:${v}`);
    else if (k === "bins") out.push(`bin:${v}`);
  }
  return out;
};

/** Options of a project replica: march/collab's, with the project's locks guarding sequences, clips and bins. */
export type CollabOptions<T> = CoreOptions<T>;

/** A project replica (march/collab's Collab with project presence). */
export interface Collab<T> extends Omit<CoreCollab<T>, "peers" | "setPresence"> {
  setPresence(p: Partial<Omit<Presence, "actor" | "at">> | null): void;
  peers(): Presence[];
}

/** A collaboration replica of a project. Every replica that received the same ops (in any order) holds the same document. */
export const createCollab = <T>(o: CollabOptions<T>): Collab<T> =>
  createCore<T>({ locksFor, history: false, join: false, ...o }) as Collab<T>;

/** Restores a replica from a snapshot (same actor or a new one). */
export const fromSnapshot = <T>(s: import("../../../collab/index.ts").Snapshot<T>, o: Omit<CollabOptions<T>, "base">): Collab<T> =>
  fromCoreSnapshot<T>(s, { locksFor, join: false, ...o }) as Collab<T>;

// ── Version compare ────────────────────────────────────────────────────────────────────────────────────────────────

export type ChangeKind = "added" | "removed" | "moved" | "trimmed" | "changed";

export interface DiffChange {
  kind: ChangeKind;
  what: "sequence" | "track" | "clip" | "effects" | "marker";
  sequenceId: string;
  id: string;
  trackId?: string | undefined;
  /** For a clip moved between tracks: where it was. */
  fromTrackId?: string | undefined;
  before?: unknown;
  after?: unknown;
  /** Changed fields (for kind "changed"). */
  fields?: string[] | undefined;
}

export interface DiffSummary { added: number; removed: number; moved: number; trimmed: number; changed: number }

const clipIndex = (s: Project): Map<string, { clip: Clip; track: string }> => new Map(s.clips.map((c) => [c.id, { clip: c, track: c.track }]));

const diffSequence = (a: Project, b: Project, out: DiffChange[]): void => {
  const sid = b.id;
  const ta = new Set(a.tracks.map((t) => t.id)), tb = new Set(b.tracks.map((t) => t.id));
  for (const t of b.tracks) if (!ta.has(t.id)) out.push({ kind: "added", what: "track", sequenceId: sid, id: t.id, trackId: t.id, after: t });
  for (const t of a.tracks) if (!tb.has(t.id)) out.push({ kind: "removed", what: "track", sequenceId: sid, id: t.id, trackId: t.id, before: t });
  for (const t of b.tracks) {
    const old = a.tracks.find((x) => x.id === t.id);
    if (!old) continue;
    const fields = ["kind", "name", "muted", "locked", "solo", "hidden", "volume", "pan", "effects", "ext"].filter((f) => !deepEqual((old as unknown as Record<string, unknown>)[f], (t as unknown as Record<string, unknown>)[f]));
    if (fields.length) out.push({ kind: "changed", what: "track", sequenceId: sid, id: t.id, trackId: t.id, before: old, after: t, fields });
  }
  const ca = clipIndex(a), cb = clipIndex(b);
  for (const [id, x] of cb) if (!ca.has(id)) out.push({ kind: "added", what: "clip", sequenceId: sid, id, trackId: x.track, after: x.clip });
  for (const [id, x] of ca) if (!cb.has(id)) out.push({ kind: "removed", what: "clip", sequenceId: sid, id, trackId: x.track, before: x.clip });
  for (const [id, y] of cb) {
    const x = ca.get(id);
    if (!x) continue;
    const p = x.clip, q = y.clip, base = { sequenceId: sid, id, trackId: y.track, before: p, after: q };
    if (p.start !== q.start || x.track !== y.track) {
      const c: DiffChange = { kind: "moved", what: "clip", ...base };
      if (x.track !== y.track) c.fromTrackId = x.track;
      out.push(c);
    }
    if (p.in !== q.in || p.out !== q.out) out.push({ kind: "trimmed", what: "clip", ...base });
    if (!deepEqual(p.effects ?? [], q.effects ?? [])) out.push({ kind: "changed", what: "effects", ...base, fields: ["effects"] });
    const fields = ["source", "src", "speed", "timeMap", "link", "name", "gain", "fadeIn", "fadeOut", "text", "style", "muted", "ext"].filter((f) => !deepEqual((p as unknown as Record<string, unknown>)[f], (q as unknown as Record<string, unknown>)[f]));
    if (fields.length) out.push({ kind: "changed", what: "clip", ...base, fields });
  }
  const ma = new Map<string, Marker>((a.markers ?? []).map((m) => [m.id, m]));
  const mb = new Map<string, Marker>((b.markers ?? []).map((m) => [m.id, m]));
  for (const [id, m] of mb) {
    const old = ma.get(id);
    if (!old) out.push({ kind: "added", what: "marker", sequenceId: sid, id, after: m });
    else if (old.time !== m.time) out.push({ kind: "moved", what: "marker", sequenceId: sid, id, before: old, after: m });
    else if (!deepEqual(old, m)) out.push({ kind: "changed", what: "marker", sequenceId: sid, id, before: old, after: m });
  }
  for (const [id, m] of ma) if (!mb.has(id)) out.push({ kind: "removed", what: "marker", sequenceId: sid, id, before: m });
  const sf = ["name", "fps", "width", "height", "ext"].filter((f) => !deepEqual((a as unknown as Record<string, unknown>)[f], (b as unknown as Record<string, unknown>)[f]));
  if (sf.length) out.push({ kind: "changed", what: "sequence", sequenceId: sid, id: sid, fields: sf });
};

/** Changes from project A to project B (the project and every nested sequence): tracks, clips (moved / trimmed / effects / other), markers. */
export const diff = (a: Project, b: Project): DiffChange[] => {
  const out: DiffChange[] = [];
  diffSequence(a, b, out);
  const sa = new Map((a.sequences ?? []).map((s) => [s.id, s]));
  const sb = new Set((b.sequences ?? []).map((s) => s.id));
  for (const s of b.sequences ?? []) {
    const old = sa.get(s.id);
    if (old) diffSequence(old, s, out);
    else out.push({ kind: "added", what: "sequence", sequenceId: s.id, id: s.id, after: s });
  }
  for (const s of a.sequences ?? []) if (!sb.has(s.id)) out.push({ kind: "removed", what: "sequence", sequenceId: s.id, id: s.id, before: s });
  return out;
};

/** Diff of two versions of one sequence (nested sequences not included). */
export const diffSequences = (a: Project, b: Project): DiffChange[] => {
  const out: DiffChange[] = [];
  diffSequence(a, b, out);
  return out;
};

/** Counts per kind. */
export const summarize = (changes: readonly DiffChange[]): DiffSummary => {
  const s: DiffSummary = { added: 0, removed: 0, moved: 0, trimmed: 0, changed: 0 };
  for (const c of changes) s[c.kind]++;
  return s;
};
