// Collaboration core (march/video/pro/review/collab): presence, project locks with leases, concurrent editing through
// an operation log (Lamport clock + actor id, last-writer-wins per field path, tombstones for deletes), snapshot and
// compaction, and `diff` between two project versions. Transport-agnostic: the app passes { send, onMessage }
// (a March channel, a WebSocket…); this file never opens a connection.
//
// Pseudocode (semantic-map vocabulary):
//   READ prop actor|base|transport
//   STATE registers (path → newest op), presence, locks
//   DERIVE document (base + registers; an op loses to a newer write on an ancestor path)
//   DERIVE lamport clock (max seen + 1), tie-break by actor id
//   CHECK access (lock lease: owner, expiry; steal only with the permit hook)
//   EMIT ops|presence|lock (transport.send)
//   LISTEN transport message → merge (idempotent, any order converges)
//   DERIVE diff (clips added|removed|moved|trimmed|changed, effects, markers) + summary
import type { Clip, Marker, Project } from "../model.ts";

// ── Ops and the LWW register map ───────────────────────────────────────────────────────────────────────────────────

/** A path in the project tree: object keys, or ids for arrays of `{ id }` objects (sequences, tracks, clips…). */
export type Path = readonly string[];

export interface Op {
  actor: string;
  clock: number;
  path: Path;
  kind: "set" | "del";
  value?: unknown;
}

export interface Stamp { clock: number; actor: string }

/** Total order of stamps: Lamport clock, then actor id (deterministic tie-break). */
export const compareStamp = (a: Stamp, b: Stamp): number =>
  a.clock - b.clock || (a.actor < b.actor ? -1 : a.actor > b.actor ? 1 : 0);

const FORBIDDEN = new Set(["__proto__", "prototype", "constructor"]);
const MAX_DEPTH = 32;
const MAX_OPS_PER_MESSAGE = 10_000;
const keyOf = (p: Path): string => p.join("\u0000");

/** A path is valid when it has 1..32 non-empty string segments and none can reach a prototype. */
export const validPath = (p: unknown): p is Path =>
  Array.isArray(p) && p.length > 0 && p.length <= MAX_DEPTH && p.every((s) => typeof s === "string" && s !== "" && !FORBIDDEN.has(s));

const validOp = (o: unknown): o is Op => {
  if (!o || typeof o !== "object") return false;
  const x = o as Record<string, unknown>;
  return typeof x.actor === "string" && x.actor !== "" && typeof x.clock === "number" && Number.isSafeInteger(x.clock) && x.clock > 0
    && (x.kind === "set" || x.kind === "del") && validPath(x.path);
};

const clone = <T>(v: T): T => (v === undefined || v === null || typeof v !== "object" ? v : structuredClone(v));

type Node = Record<string, unknown> | unknown[];

/** The child of a container: arrays are addressed by element id, objects by own key. */
const child = (c: unknown, seg: string): unknown => {
  if (Array.isArray(c)) return c.find((x) => x && typeof x === "object" && (x as { id?: unknown }).id === seg);
  if (c && typeof c === "object" && Object.hasOwn(c, seg)) return (c as Record<string, unknown>)[seg];
  return undefined;
};

const write = (doc: Node, op: Op): void => {
  let c: unknown = doc;
  for (let i = 0; i < op.path.length - 1; i++) { c = child(c, op.path[i]!); if (!c || typeof c !== "object") return; }
  const last = op.path[op.path.length - 1]!;
  if (Array.isArray(c)) {
    const i = c.findIndex((x) => x && typeof x === "object" && (x as { id?: unknown }).id === last);
    if (op.kind === "del") { if (i >= 0) c.splice(i, 1); return; }
    const v = clone(op.value);
    if (v && typeof v === "object" && !Array.isArray(v)) (v as Record<string, unknown>).id = last;
    if (i >= 0) c[i] = v; else c.push(v);
    return;
  }
  const o = c as Record<string, unknown>;
  if (op.kind === "del") delete o[last];
  else o[last] = clone(op.value);
};

/** Applies registers to a base document: one write per path, skipped when an ancestor path has a newer write. */
export const materialize = <T>(base: T, registers: ReadonlyMap<string, Op>): T => {
  const doc = clone(base) as unknown as Node;
  const ops = [...registers.values()].sort((a, b) => a.path.length - b.path.length || compareStamp(a, b));
  for (const op of ops) {
    let shadowed = false;
    for (let d = 1; d < op.path.length && !shadowed; d++) {
      const anc = registers.get(keyOf(op.path.slice(0, d)));
      if (anc && compareStamp(anc, op) > 0) shadowed = true;
    }
    if (!shadowed) write(doc, op);
  }
  return doc as unknown as T;
};

// ── Presence and locks ─────────────────────────────────────────────────────────────────────────────────────────────

export interface Presence {
  actor: string;
  name: string;
  color: string;
  sequenceId?: string | undefined;
  playhead?: number | undefined;
  selection?: string[] | undefined;
  /** Local receive time (set by the manager). */
  at: number;
}

export interface LockTarget { kind: "sequence" | "bin" | "clip"; id: string }

export interface Lock extends Stamp {
  target: string;
  /** Owner actor, or null when released. */
  owner: string | null;
  expiresAt: number;
}

export const lockKey = (t: LockTarget): string => `${t.kind}:${t.id}`;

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

// ── Messages and the manager ───────────────────────────────────────────────────────────────────────────────────────

export type Message =
  | { type: "ops"; ops: Op[] }
  | { type: "presence"; state: Omit<Presence, "at"> }
  | { type: "leave"; actor: string }
  | { type: "lock"; lock: Lock }
  | { type: "sync"; clock: number };

export interface Transport {
  send(msg: Message): void;
  /** Subscribes; may return an unsubscribe function. */
  onMessage(fn: (msg: unknown) => void): (() => void) | void;
}

export interface Change { path: Path; value?: unknown; del?: boolean | undefined }

export type ApplyResult = { ok: true; ops: Op[] } | { ok: false; error: "locked" | "bad-path"; owner?: string | undefined };

export interface Snapshot<T> { base: T; ops: Op[]; clock: number; compactedUpTo: number }

export interface CollabOptions<T> {
  actor: string;
  base: T;
  transport?: Transport | undefined;
  now?: (() => number) | undefined;
  /** Presence older than this is dropped (ms, default 30 000). */
  presenceTimeout?: number | undefined;
  /** Default lock lease (ms, default 60 000). */
  lease?: number | undefined;
  /** Permit hook for stealing another actor's live lock. */
  canSteal?: ((actor: string, lock: Lock) => boolean) | undefined;
  /** Called after the document changed (local or remote). */
  onChange?: ((doc: T, ops: Op[]) => void) | undefined;
}

export interface Collab<T> {
  readonly actor: string;
  clock(): number;
  doc(): T;
  apply(changes: Change | readonly Change[]): ApplyResult;
  receive(msg: unknown): void;
  /** Every op this replica holds (winning or not), oldest first. */
  log(): Op[];
  snapshot(): Snapshot<T>;
  /** Folds every op with clock ≤ upTo into the base (upTo must be causally stable: every peer has passed it). */
  compact(upTo?: number): number;
  setPresence(p: Omit<Presence, "actor" | "at">): void;
  peers(): Presence[];
  acquire(t: LockTarget, leaseMs?: number): { ok: true; lock: Lock } | { ok: false; owner: string };
  renew(t: LockTarget, leaseMs?: number): boolean;
  release(t: LockTarget): boolean;
  steal(t: LockTarget, leaseMs?: number): { ok: true; lock: Lock } | { ok: false; error: "denied" };
  lockOf(t: LockTarget): Lock | undefined;
  dispose(): void;
}

/** A collaboration replica. Every replica that received the same ops (in any order) holds the same document. */
export const createCollab = <T>(o: CollabOptions<T>): Collab<T> => {
  const now = o.now ?? Date.now;
  const actor = o.actor;
  let base = clone(o.base);
  let compactedUpTo = 0;
  let lamport = 0;
  const regs = new Map<string, Op>();
  let ops: Op[] = [];
  let cached: T | undefined;
  const presence = new Map<string, Presence>();
  const locks = new Map<string, Lock>();
  const leaseOf = (ms?: number): number => ms ?? o.lease ?? 60_000;

  const merge = (incoming: readonly Op[]): Op[] => {
    const won: Op[] = [];
    for (const op of incoming) {
      lamport = Math.max(lamport, op.clock);
      if (op.clock <= compactedUpTo) continue;
      const k = keyOf(op.path);
      const cur = regs.get(k);
      if (cur && compareStamp(cur, op) >= 0) continue;
      const stored: Op = { actor: op.actor, clock: op.clock, path: [...op.path], kind: op.kind };
      if (op.kind === "set") stored.value = clone(op.value);
      regs.set(k, stored);
      ops.push(stored);
      won.push(stored);
    }
    if (won.length) { cached = undefined; o.onChange?.(doc(), won); }
    return won;
  };

  const doc = (): T => (cached ??= materialize(base, regs));

  const live = (l: Lock | undefined): l is Lock => !!l && l.owner !== null && l.expiresAt > now();

  const putLock = (target: string, owner: string | null, expiresAt: number): Lock => {
    const l: Lock = { target, owner, expiresAt, clock: ++lamport, actor };
    locks.set(target, l);
    o.transport?.send({ type: "lock", lock: l });
    return l;
  };

  const self: Collab<T> = {
    actor,
    clock: () => lamport,
    doc,
    apply(changes) {
      const list = Array.isArray(changes) ? changes as readonly Change[] : [changes as Change];
      for (const c of list) {
        if (!validPath(c.path)) return { ok: false, error: "bad-path" };
        for (const k of locksFor(c.path)) {
          const l = locks.get(k);
          if (live(l) && l.owner !== actor) return { ok: false, error: "locked", owner: l.owner ?? undefined };
        }
      }
      const out: Op[] = list.map((c) => {
        const op: Op = { actor, clock: ++lamport, path: [...c.path], kind: c.del ? "del" : "set" };
        if (!c.del) op.value = clone(c.value);
        return op;
      });
      merge(out);
      o.transport?.send({ type: "ops", ops: out });
      return { ok: true, ops: out };
    },
    receive(msg) {
      if (!msg || typeof msg !== "object") return;
      const m = msg as Record<string, unknown>;
      if (m.type === "ops" && Array.isArray(m.ops)) {
        merge((m.ops as unknown[]).slice(0, MAX_OPS_PER_MESSAGE).filter(validOp));
      } else if (m.type === "presence" && m.state && typeof m.state === "object") {
        const s = m.state as Record<string, unknown>;
        if (typeof s.actor !== "string" || s.actor === actor) return;
        const p: Presence = { actor: s.actor, name: String(s.name ?? ""), color: String(s.color ?? ""), at: now() };
        if (typeof s.sequenceId === "string") p.sequenceId = s.sequenceId;
        if (typeof s.playhead === "number" && Number.isFinite(s.playhead)) p.playhead = s.playhead;
        if (Array.isArray(s.selection)) p.selection = s.selection.filter((x): x is string => typeof x === "string").slice(0, 10_000);
        presence.set(p.actor, p);
      } else if (m.type === "leave" && typeof m.actor === "string") {
        presence.delete(m.actor);
      } else if (m.type === "lock" && m.lock && typeof m.lock === "object") {
        const l = m.lock as Record<string, unknown>;
        if (typeof l.target !== "string" || typeof l.actor !== "string" || typeof l.clock !== "number" || typeof l.expiresAt !== "number"
          || !(l.owner === null || typeof l.owner === "string")) return;
        const lock: Lock = { target: l.target, owner: l.owner as string | null, expiresAt: l.expiresAt, clock: l.clock, actor: l.actor };
        lamport = Math.max(lamport, lock.clock);
        const cur = locks.get(lock.target);
        if (!cur || compareStamp(lock, cur) > 0) locks.set(lock.target, lock);
      } else if (m.type === "sync" && typeof m.clock === "number") {
        lamport = Math.max(lamport, m.clock);
      }
    },
    log: () => ops.slice(),
    snapshot: () => ({ base: clone(base), ops: ops.map((x) => clone(x)), clock: lamport, compactedUpTo }),
    compact(upTo = lamport) {
      const fold = new Map<string, Op>();
      for (const [k, op] of regs) if (op.clock <= upTo) fold.set(k, op);
      if (!fold.size) return 0;
      base = materialize(base, fold);
      for (const k of fold.keys()) regs.delete(k);
      ops = ops.filter((x) => x.clock > upTo);
      compactedUpTo = Math.max(compactedUpTo, upTo);
      cached = undefined;
      return fold.size;
    },
    setPresence(p) {
      const state: Omit<Presence, "at"> = { ...p, actor };
      o.transport?.send({ type: "presence", state });
    },
    peers() {
      const limit = now() - (o.presenceTimeout ?? 30_000);
      for (const [k, p] of presence) if (p.at < limit) presence.delete(k);
      return [...presence.values()];
    },
    acquire(t, leaseMs) {
      const k = lockKey(t), cur = locks.get(k);
      if (live(cur) && cur.owner !== actor) return { ok: false, owner: cur.owner! };
      return { ok: true, lock: putLock(k, actor, now() + leaseOf(leaseMs)) };
    },
    renew(t, leaseMs) {
      const k = lockKey(t), cur = locks.get(k);
      if (!live(cur) || cur.owner !== actor) return false;
      putLock(k, actor, now() + leaseOf(leaseMs));
      return true;
    },
    release(t) {
      const k = lockKey(t), cur = locks.get(k);
      if (!cur || cur.owner !== actor) return false;
      putLock(k, null, 0);
      return true;
    },
    steal(t, leaseMs) {
      const k = lockKey(t), cur = locks.get(k);
      if (live(cur) && cur.owner !== actor && !(o.canSteal?.(actor, cur) ?? false)) return { ok: false, error: "denied" };
      return { ok: true, lock: putLock(k, actor, now() + leaseOf(leaseMs)) };
    },
    lockOf: (t) => { const l = locks.get(lockKey(t)); return live(l) ? l : undefined; },
    dispose() {
      o.transport?.send({ type: "leave", actor });
      if (typeof unsub === "function") unsub();
    },
  };
  const unsub = o.transport?.onMessage((m) => self.receive(m));
  return self;
};

/** Restores a replica from a snapshot (same actor or a new one). */
export const fromSnapshot = <T>(s: Snapshot<T>, o: Omit<CollabOptions<T>, "base">): Collab<T> => {
  const c = createCollab<T>({ ...o, base: s.base });
  c.receive({ type: "sync", clock: s.clock });
  c.receive({ type: "ops", ops: s.ops });
  return c;
};

// ── Version compare ────────────────────────────────────────────────────────────────────────────────────────────────

/** Structural equality of JSON values (key order ignored). */
export const deepEqual = (a: unknown, b: unknown, depth = 0): boolean => {
  if (a === b) return true;
  if (depth > 64 || typeof a !== "object" || typeof b !== "object" || !a || !b) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a)) {
    const bb = b as unknown[];
    return a.length === bb.length && a.every((x, i) => deepEqual(x, bb[i], depth + 1));
  }
  const ka = Object.keys(a).filter((k) => (a as Record<string, unknown>)[k] !== undefined);
  const kb = Object.keys(b).filter((k) => (b as Record<string, unknown>)[k] !== undefined);
  return ka.length === kb.length && ka.every((k) => deepEqual((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k], depth + 1));
};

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
