// march/collab — the collaboration core: one shared document edited by many people at once, with presence, locks and
// undo of your own changes. Every editor that works together (spreadsheet, block notes, video timeline, designers…)
// runs on this one model; there is no second sync engine.
//
//   import { createCollab, broadcastTransport } from "march/collab";
//   const c = createCollab({ base: { cells: {} }, transport: broadcastTransport("budget-2027"), name: "Ada" });
//   c.apply({ path: ["cells", "B2"], value: { v: 1200 } });     // sent to everyone, merged everywhere
//   c.doc()  c.peers()                                          // reactive: read them in an effect or JSX
//   c.setPresence({ cursor: { x: 120, y: 40 }, selection: ["B2"] });
//   c.undo()                                                    // takes back only what this person did
//
// The model (CRDT-lite, "last writer wins per field"):
// - The document is plain JSON. A change writes one PATH (["cells", "B2"], ["blocks", "b7", "text"]) to a value or
//   deletes it. Arrays of `{ id }` objects are addressed by id (["clips", "c3", "start"]), never by position.
// - Every change becomes an op stamped with a Lamport clock and the actor id. For each path the op with the highest
//   stamp wins (clock, then actor id), so every replica that received the same ops — in any order, with duplicates —
//   holds the same document. A newer write on a parent path (replacing or deleting an object) hides older writes
//   below it: a deleted block's late edits do not bring it back.
// - Order inside a list is data: give items an `order` key from `orderKey(before, after)` and read them with
//   `ordered()`; two people inserting at the same place both keep their item (ids break the tie).
// - Concurrent edits of the SAME field keep the later one. Show who is where (presence: cursors, selections) so people
//   rarely collide, or take a lock (`acquire`) for a long edit. Text that needs character-level merging inside one field
//   is the code editor's job (SourceEditor's operational-transformation collab).
// - The transport is yours: anything with `send` / `onMessage` (a WebSocket, WebRTC, a server relay), or the ready
//   ones: `broadcastTransport(room)` between tabs of one browser, `memoryRoom()` inside one page (demos, tests),
//   `socketTransport(ws)` over a WebSocket. Messages are plain JSON and validated on arrival.
//
// Pseudocode (semantic-map vocabulary):
//   READ prop actor|base|transport|history
//   STATE registers (path → newest op), peers, locks
//   DERIVE document (base + registers; an op loses to a newer write on an ancestor path)
//   DERIVE lamport clock (max seen + 1), tie-break by actor id
//   CHECK lock (lease: owner, expiry; steal only with the permit hook)
//   EMIT ops|presence|lock|hello (transport.send)
//   LISTEN transport message → merge (idempotent, any order converges)
//   UNDO own steps (inverse ops, skipped where someone else wrote since)
import { signal, untrack } from "../core/reactive.ts";
import { undoHistory, type UndoStack } from "../managers/undo/history.ts";

// ── Paths, ops and stamps ──────────────────────────────────────────────────────────────────────────────────────────

/** A path in the document: object keys, or ids for arrays of `{ id }` objects. */
export type Path = readonly string[];

/** One recorded write: who (`actor`), when (Lamport `clock`), where (`path`), what (`set` a value or `del`). */
export interface Op {
  actor: string;
  clock: number;
  path: Path;
  kind: "set" | "del";
  value?: unknown;
}

/** The order of two writes: Lamport clock first, the actor id breaks a tie. */
export interface Stamp { clock: number; actor: string }

/** Total order of stamps: Lamport clock, then actor id (deterministic tie-break). */
export const compareStamp = (a: Stamp, b: Stamp): number =>
  a.clock - b.clock || (a.actor < b.actor ? -1 : a.actor > b.actor ? 1 : 0);

const FORBIDDEN = new Set(["__proto__", "prototype", "constructor"]);
const MAX_DEPTH = 32;
const MAX_OPS_PER_MESSAGE = 10_000;
const MAX_PRESENCE = 16_384;
const pathKey = (p: Path): string => p.join("\u0000");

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

/** The value at a path of a JSON document (arrays of `{ id }` objects addressed by id); undefined when missing. */
export const valueAt = (doc: unknown, path: Path): unknown => {
  let c: unknown = doc;
  for (const seg of path) { c = child(c, seg); if (c === undefined) return undefined; }
  return c;
};

const write = (doc: Node, op: Op): void => {
  let c: unknown = doc;
  for (let i = 0; i < op.path.length - 1; i++) {
    const seg = op.path[i]!;
    let next = child(c, seg);
    // a write below a missing object key creates the object (cells: {} → cells.B2), never inside an array
    if (next === undefined && c && typeof c === "object" && !Array.isArray(c) && op.kind === "set") {
      next = {};
      (c as Record<string, unknown>)[seg] = next;
    }
    c = next;
    if (!c || typeof c !== "object") return;
  }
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
      const anc = registers.get(pathKey(op.path.slice(0, d)));
      if (anc && compareStamp(anc, op) > 0) shadowed = true;
    }
    if (!shadowed) write(doc, op);
  }
  return doc as unknown as T;
};

/** Structural equality of JSON values (key order ignored, undefined members ignored). */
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

// ── Order inside lists (fractional keys) ───────────────────────────────────────────────────────────────────────────

const DIGITS = "0123456789abcdefghijklmnopqrstuvwxyz";

// the midpoint of two digit strings (a < b; b null = above everything); keys never end in "0"
const midpoint = (a: string, b: string | null): string => {
  if (b !== null) {
    let n = 0;
    while ((a[n] ?? "0") === b[n]) n++;
    if (n > 0) return b.slice(0, n) + midpoint(a.slice(n), b.slice(n));
  }
  const da = a ? DIGITS.indexOf(a[0]!) : 0, db = b !== null ? DIGITS.indexOf(b[0]!) : DIGITS.length;
  if (db - da > 1) return DIGITS[Math.round((da + db) / 2)]!;
  if (b !== null && b.length > 1) return b.slice(0, 1);
  return DIGITS[da]! + midpoint(a.slice(1), null);
};

/**
 * A sort key strictly between `before` and `after` (either may be missing): keys are base-36 fractions ("i", "t",
 * "ti"…), so an item can always be put between two others without renumbering the rest. Give a list item
 * `order: orderKey(prev?.order, next?.order)` and read the list with `ordered()`.
 */
export function orderKey(before?: string | null, after?: string | null): string {
  const a = before ?? "", b = after || null;
  if (b !== null && a >= b) throw new RangeError(`orderKey: "${a}" is not before "${b}"`);
  if (/[^0-9a-z]|0$/.test(a) || (b !== null && /[^0-9a-z]|0$/.test(b))) throw new RangeError("orderKey: keys are base-36 digits not ending in 0");
  return midpoint(a, b);
}

/** `count` keys in order, between `before` and `after` (for a pasted run of items). */
export function orderKeys(count: number, before?: string | null, after?: string | null): string[] {
  const out: string[] = [];
  let prev = before ?? null;
  for (let i = 0; i < count; i++) { prev = orderKey(prev, after); out.push(prev); }
  return out;
}

/** Items of a list (an array, or an object of items by id) sorted by their `order` key, then by id. */
export function ordered<T extends { id?: string | undefined; order?: string | undefined }>(list: readonly T[] | Readonly<Record<string, T>> | null | undefined): T[] {
  const items = !list ? [] : Array.isArray(list) ? [...list] : Object.entries(list as Record<string, T>).map(([id, x]) => (x && typeof x === "object" && x.id === undefined ? { ...x, id } : x));
  return items.filter((x) => x && typeof x === "object").sort((a, b) => {
    const oa = a.order ?? "", ob = b.order ?? "";
    return oa < ob ? -1 : oa > ob ? 1 : (a.id ?? "") < (b.id ?? "") ? -1 : (a.id ?? "") > (b.id ?? "") ? 1 : 0;
  });
}

/**
 * The changes that turn one list of `{ id }` records into another, written under `path` as an object of records by id:
 * removed records are deleted, new ones written whole, changed ones field by field (so two people editing different
 * fields of one record both keep their edit). Records carry their `order` key; give new ones one with `orderKey`.
 */
export function listChanges<T extends { id: string }>(path: Path, before: readonly T[], after: readonly T[]): Change[] {
  const out: Change[] = [];
  const old = new Map(before.map((x) => [x.id, x]));
  const next = new Set<string>();
  for (const x of after) {
    next.add(x.id);
    const o = old.get(x.id);
    if (!o) { out.push({ path: [...path, x.id], value: x }); continue; }
    if (o === x) continue;
    const keys = new Set([...Object.keys(o), ...Object.keys(x)]);
    for (const k of keys) {
      if (k === "id") continue;
      const a = (o as Record<string, unknown>)[k], b = (x as Record<string, unknown>)[k];
      if (deepEqual(a, b)) continue;
      out.push(b === undefined ? { path: [...path, x.id, k], del: true } : { path: [...path, x.id, k], value: b });
    }
  }
  for (const x of before) if (!next.has(x.id)) out.push({ path: [...path, x.id], del: true });
  return out;
}

// ── Presence and locks ─────────────────────────────────────────────────────────────────────────────────────────────

/**
 * Someone else in the document: who (`actor`, `name`, `color`), where (`cursor`, `selection`) and anything else
 * the app shares (`doc`, `playhead`, `typing`…: JSON values, 16 KB at most). `at`: local receive time.
 */
export interface Peer {
  actor: string;
  name: string;
  /** A theme token ("cat-3", "brand-blue") or a CSS colour; empty: the view picks one from the id (peerColor). */
  color: string;
  /** A point in the view's own coordinates (px in a canvas, a cell, a block id…). */
  cursor?: { x: number; y: number } | undefined;
  /** Ids of what this person has selected (cells "B2:C4", block ids, clip ids). */
  selection?: string[] | undefined;
  at: number;
  [extra: string]: unknown;
}
/** What `setPresence` takes: everything about you but your id and the receive time. */
export type PresenceState = Partial<Omit<Peer, "actor" | "at">>;

/** What a lock guards: a kind and an id ("sequence:s1", "block:b7", "range:A1:C9"). */
export interface LockTarget { kind: string; id: string }

/** A lock: its target key, the owner (null once released) and when the lease runs out. */
export interface Lock extends Stamp {
  target: string;
  /** Owner actor, or null when released. */
  owner: string | null;
  expiresAt: number;
}

/** The key of a lock target: `kind:id`. */
export const lockKey = (t: LockTarget): string => `${t.kind}:${t.id}`;

// ── Messages ───────────────────────────────────────────────────────────────────────────────────────────────────────

/** What replicas send each other (plain JSON; anything else arriving is ignored). */
export type Message =
  | { type: "ops"; ops: Op[] }
  | { type: "presence"; state: Omit<Peer, "at"> }
  | { type: "leave"; actor: string }
  | { type: "lock"; lock: Lock }
  | { type: "sync"; clock: number }
  | { type: "hello"; actor: string };

/** How messages travel: anything with send / onMessage (a WebSocket, WebRTC, a relay, a BroadcastChannel…). */
export interface Transport {
  send(msg: Message): void;
  /** Subscribes; may return an unsubscribe function. */
  onMessage(fn: (msg: unknown) => void): (() => void) | void;
  /** Closes the connection (called by `dispose` when the replica owns the transport). */
  close?(): void;
}

/** One change: write `value` at `path`, or delete it (`del: true`). */
export interface Change { path: Path; value?: unknown; del?: boolean | undefined }

/** The result of `apply`: the ops made, or why nothing was written. */
export type ApplyResult = { ok: true; ops: Op[] } | { ok: false; error: "locked" | "bad-path"; owner?: string | undefined };

/** A saved state: the base document plus the ops on top of it. */
export interface Snapshot<T> { base: T; ops: Op[]; clock: number; compactedUpTo: number }

/** Where a change came from: this replica or another one. */
export type Origin = "local" | "remote";

/** Options of one `apply`. */
export interface ApplyOptions {
  /** Name of the undo step (default "Edit"). */
  label?: string | undefined;
  /** Steps with the same key within the history's merge window become one (typing). */
  merge?: string | undefined;
  /** false: not undoable (a remote-like system write, a load). Default true. */
  undo?: boolean | undefined;
}

export interface CollabOptions<T> {
  /** This replica's id (default: a random one). Two tabs of one person are two actors. */
  actor?: string | undefined;
  /** Your name and colour, shared as presence. */
  name?: string | undefined;
  color?: string | undefined;
  /** The document everyone starts from (every replica must start from the same base). */
  base: T;
  transport?: Transport | undefined;
  now?: (() => number) | undefined;
  /** Presence older than this is dropped (ms, default 30 000). */
  presenceTimeout?: number | undefined;
  /** Default lock lease (ms, default 60 000). */
  lease?: number | undefined;
  /** Permit hook for stealing another actor's live lock. */
  canSteal?: ((actor: string, lock: Lock) => boolean) | undefined;
  /** The lock keys that guard a path (an edit under a live lock of someone else is refused). Default: none. */
  locksFor?: ((path: Path) => string[]) | undefined;
  /** The undo history your own changes go to (an app-wide UndoStack, an editor's undoHistory()), or false. Default: its own. */
  history?: UndoStack | false | undefined;
  /** Peers are reported here too (the Presence manager: `presence()` from march/managers/presence), so the rest of the app sees them. */
  presence?: { setPeer(id: string, state: "active", meta?: Record<string, unknown>): void; removePeer(id: string): void } | undefined;
  /** Ask the others for what they have when connecting (default true). */
  join?: boolean | undefined;
  /** Called after the document changed (local or remote). */
  onChange?: ((doc: T, ops: Op[], origin: Origin) => void) | undefined;
}

export interface Collab<T> {
  readonly actor: string;
  /** The Lamport clock (the newest stamp seen). */
  clock(): number;
  /** The document (reactive: re-read after every merged change). */
  doc(): T;
  /** The value at a path of the document (reactive). */
  get(path: Path): unknown;
  /** Writes changes (one or a list: one undo step), sends them and merges them here. */
  apply(changes: Change | readonly Change[], options?: ApplyOptions): ApplyResult;
  /** Takes a message from the transport (called for you when a transport is given). */
  receive(msg: unknown): void;
  /** Calls `fn` after every change of the document; returns the unsubscribe. */
  subscribe(fn: (doc: T, ops: Op[], origin: Origin) => void): () => void;
  /** Every op this replica holds (winning or not), oldest first. */
  log(): Op[];
  snapshot(): Snapshot<T>;
  /** Folds every op with clock ≤ upTo into the base (upTo must be causally stable: every peer has passed it). */
  compact(upTo?: number): number;
  /** Shares where you are (merged into what you shared before); `null` clears the extra fields. */
  setPresence(p: PresenceState | null): void;
  /** The others (reactive; stale ones dropped). */
  peers(): Peer[];
  acquire(t: LockTarget, leaseMs?: number): { ok: true; lock: Lock } | { ok: false; owner: string };
  renew(t: LockTarget, leaseMs?: number): boolean;
  release(t: LockTarget): boolean;
  steal(t: LockTarget, leaseMs?: number): { ok: true; lock: Lock } | { ok: false; error: "denied" };
  lockOf(t: LockTarget): Lock | undefined;
  /** Undo / redo this replica's own steps (another person's later write on the same path is kept). */
  undo(): Promise<boolean>;
  redo(): Promise<boolean>;
  canUndo(): boolean;
  canRedo(): boolean;
  /** The undo history in use (null with `history: false`). */
  readonly history: UndoStack | null;
  /** Says goodbye to the others and stops listening. */
  dispose(): void;
}

const randomId = (): string => {
  const c = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  return c?.randomUUID ? c.randomUUID().slice(0, 12) : Math.random().toString(36).slice(2, 14);
};

// presence values travel as JSON: keep plain data only, bounded
const jsonSafe = (v: unknown, depth = 0): boolean => {
  if (v === null || typeof v === "string" || typeof v === "boolean") return true;
  if (typeof v === "number") return Number.isFinite(v);
  if (depth > 8 || typeof v !== "object") return false;
  if (Array.isArray(v)) return v.length <= 10_000 && v.every((x) => jsonSafe(x, depth + 1));
  return Object.keys(v).every((k) => !FORBIDDEN.has(k) && jsonSafe((v as Record<string, unknown>)[k], depth + 1));
};

/** A collaboration replica. Every replica that received the same ops (in any order) holds the same document. */
export function createCollab<T>(o: CollabOptions<T>): Collab<T> {
  const now = o.now ?? Date.now;
  const actor = o.actor ?? randomId();
  let base = clone(o.base);
  let compactedUpTo = 0;
  let lamport = 0;
  const regs = new Map<string, Op>();
  let ops: Op[] = [];
  let cached: T | undefined;
  const rev = signal(0, { name: "collab.rev" });
  const peerRev = signal(0, { name: "collab.peers" });
  const peerMap = new Map<string, Peer>();
  const locks = new Map<string, Lock>();
  const listeners = new Set<(doc: T, ops: Op[], origin: Origin) => void>();
  const history = o.history === false ? null : o.history ?? undoHistory({ mergeMs: 800 });
  let mine: Omit<Peer, "at"> = { actor, name: o.name ?? "", color: o.color ?? "" };
  let alive = true;
  const leaseOf = (ms?: number): number => ms ?? o.lease ?? 60_000;
  const send = (m: Message): void => { if (alive) o.transport?.send(m); };

  const doc = (): T => { rev(); return (cached ??= materialize(base, regs)); };

  const merge = (incoming: readonly Op[], origin: Origin): Op[] => {
    const won: Op[] = [];
    for (const op of incoming) {
      lamport = Math.max(lamport, op.clock);
      if (op.clock <= compactedUpTo) continue;
      const k = pathKey(op.path);
      const cur = regs.get(k);
      if (cur && compareStamp(cur, op) >= 0) continue;
      const stored: Op = { actor: op.actor, clock: op.clock, path: [...op.path], kind: op.kind };
      if (op.kind === "set") stored.value = clone(op.value);
      regs.set(k, stored);
      ops.push(stored);
      won.push(stored);
    }
    if (won.length) {
      cached = undefined;
      rev.set(untrack(rev) + 1);
      const d = untrack(doc);
      o.onChange?.(d, won, origin);
      for (const fn of [...listeners]) { try { fn(d, won, origin); } catch (e) { console.error(e); } }
    }
    return won;
  };

  const live = (l: Lock | undefined): l is Lock => !!l && l.owner !== null && l.expiresAt > now();

  const putLock = (target: string, owner: string | null, expiresAt: number): Lock => {
    const l: Lock = { target, owner, expiresAt, clock: ++lamport, actor };
    locks.set(target, l);
    send({ type: "lock", lock: l });
    return l;
  };

  const prune = (): void => {
    const limit = now() - (o.presenceTimeout ?? 30_000);
    let gone = false;
    for (const [k, p] of peerMap) if (p.at < limit) { peerMap.delete(k); o.presence?.removePeer(k); gone = true; }
    if (gone) peerRev.set(untrack(peerRev) + 1);
  };

  // write ops of our own (no undo bookkeeping): used by apply, undo and redo
  const commit = (list: readonly Change[]): ApplyResult => {
    for (const c of list) {
      if (!validPath(c.path)) return { ok: false, error: "bad-path" };
      for (const k of o.locksFor?.(c.path) ?? []) {
        const l = locks.get(k);
        if (live(l) && l.owner !== actor) return { ok: false, error: "locked", owner: l.owner ?? undefined };
      }
    }
    const out: Op[] = list.map((c) => {
      const op: Op = { actor, clock: ++lamport, path: [...c.path], kind: c.del ? "del" : "set" };
      if (!c.del) op.value = clone(c.value);
      return op;
    });
    merge(out, "local");
    if (out.length) send({ type: "ops", ops: out });
    return { ok: true, ops: out };
  };

  // the step that puts `paths` back as they were; a path someone else has written since is left alone
  const revert = (before: Map<string, { path: Path; value: unknown }>, made: Map<string, Op>): (() => void) => () => {
    const back: Change[] = [];
    const redo = new Map<string, Op>();
    for (const [k, b] of before) {
      const cur = regs.get(k), ours = made.get(k);
      if (!cur || !ours || compareStamp(cur, ours) !== 0) continue; // overwritten by someone (or by us) since
      back.push(b.value === undefined ? { path: b.path, del: true } : { path: b.path, value: b.value });
    }
    const r = commit(back);
    if (r.ok) for (const op of r.ops) redo.set(pathKey(op.path), op);
    made.clear();
    for (const [k, op] of redo) made.set(k, op);
  };

  const self: Collab<T> = {
    actor,
    clock: () => lamport,
    doc,
    get: (path) => valueAt(doc(), path),
    apply(changes, opt = {}) {
      const list = Array.isArray(changes) ? changes as readonly Change[] : [changes as Change];
      const current = untrack(doc);
      const before = new Map<string, { path: Path; value: unknown }>();
      for (const c of list) if (validPath(c.path)) { const k = pathKey(c.path); if (!before.has(k)) before.set(k, { path: [...c.path], value: clone(valueAt(current, c.path)) }); }
      const after = new Map<string, { path: Path; value: unknown }>();
      for (const c of list) if (validPath(c.path)) after.set(pathKey(c.path), { path: [...c.path], value: c.del ? undefined : clone(c.value) });
      const r = commit(list);
      if (r.ok && r.ops.length && history && opt.undo !== false) {
        const made = new Map(r.ops.map((op) => [pathKey(op.path), op]));
        const undo = revert(before, made), redo = revert(after, made);
        history.push({ label: opt.label ?? "Edit", undo, redo, ...(opt.merge ? { merge: opt.merge } : {}) });
      }
      return r;
    },
    receive(msg) {
      if (!alive || !msg || typeof msg !== "object") return;
      const m = msg as Record<string, unknown>;
      if (m.type === "ops" && Array.isArray(m.ops)) {
        merge((m.ops as unknown[]).slice(0, MAX_OPS_PER_MESSAGE).filter(validOp), "remote");
      } else if (m.type === "presence" && m.state && typeof m.state === "object") {
        const s = m.state as Record<string, unknown>;
        if (typeof s.actor !== "string" || s.actor === "" || s.actor === actor) return;
        const p: Peer = { actor: s.actor, name: String(s.name ?? "").slice(0, 200), color: String(s.color ?? "").slice(0, 64), at: now() };
        let size = 0;
        for (const [k, v] of Object.entries(s)) {
          if (k === "actor" || k === "name" || k === "color" || k === "at" || FORBIDDEN.has(k) || !jsonSafe(v)) continue;
          size += k.length + JSON.stringify(v).length;
          if (size > MAX_PRESENCE) break;
          p[k] = clone(v);
        }
        if (p.cursor && !(typeof p.cursor === "object" && Number.isFinite((p.cursor as { x?: unknown }).x) && Number.isFinite((p.cursor as { y?: unknown }).y))) delete p.cursor;
        if (p.selection !== undefined) {
          if (Array.isArray(p.selection)) p.selection = p.selection.filter((x): x is string => typeof x === "string").slice(0, 10_000);
          else delete p.selection;
        }
        const fresh = !peerMap.has(p.actor);
        peerMap.set(p.actor, p);
        o.presence?.setPeer(p.actor, "active", { name: p.name, color: p.color });
        peerRev.set(untrack(peerRev) + 1);
        // a newcomer learns about us too
        if (fresh && (mine.name || mine.color || Object.keys(mine).length > 3)) send({ type: "presence", state: mine });
      } else if (m.type === "leave" && typeof m.actor === "string") {
        if (peerMap.delete(m.actor)) { o.presence?.removePeer(m.actor); peerRev.set(untrack(peerRev) + 1); }
      } else if (m.type === "lock" && m.lock && typeof m.lock === "object") {
        const l = m.lock as Record<string, unknown>;
        if (typeof l.target !== "string" || typeof l.actor !== "string" || typeof l.clock !== "number" || typeof l.expiresAt !== "number"
          || !(l.owner === null || typeof l.owner === "string")) return;
        const lock: Lock = { target: l.target, owner: l.owner as string | null, expiresAt: l.expiresAt, clock: l.clock, actor: l.actor };
        lamport = Math.max(lamport, lock.clock);
        const cur = locks.get(lock.target);
        if (!cur || compareStamp(lock, cur) > 0) locks.set(lock.target, lock);
      } else if (m.type === "sync" && typeof m.clock === "number" && Number.isSafeInteger(m.clock)) {
        lamport = Math.max(lamport, m.clock);
      } else if (m.type === "hello" && typeof m.actor === "string" && m.actor !== actor) {
        // someone joined: send what we hold (they ignore what they already have) and who we are
        if (ops.length) send({ type: "ops", ops: ops.slice(-MAX_OPS_PER_MESSAGE) });
        for (const l of locks.values()) if (live(l)) send({ type: "lock", lock: l });
        if (mine.name || mine.color || Object.keys(mine).length > 3) send({ type: "presence", state: mine });
      }
    },
    subscribe(fn) { listeners.add(fn); return () => { listeners.delete(fn); }; },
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
      if (p === null) mine = { actor, name: mine.name, color: mine.color };
      else {
        const next: Record<string, unknown> = { ...mine };
        for (const [k, v] of Object.entries(p)) if (k !== "actor" && k !== "at" && !FORBIDDEN.has(k)) { if (v === undefined) delete next[k]; else next[k] = v; }
        mine = next as Omit<Peer, "at">;
        mine.actor = actor;
      }
      send({ type: "presence", state: mine });
    },
    peers() { peerRev(); prune(); return [...peerMap.values()]; },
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
    undo: () => history?.undo() ?? Promise.resolve(false),
    redo: () => history?.redo() ?? Promise.resolve(false),
    canUndo: () => history?.canUndo() ?? false,
    canRedo: () => history?.canRedo() ?? false,
    history,
    dispose() {
      if (!alive) return;
      send({ type: "leave", actor });
      alive = false;
      if (typeof unsub === "function") unsub();
      for (const k of peerMap.keys()) o.presence?.removePeer(k);
      peerMap.clear();
      listeners.clear();
    },
  };
  const unsub = o.transport?.onMessage((m) => self.receive(m));
  if (o.transport && o.join !== false) send({ type: "hello", actor });
  if (mine.name || mine.color) send({ type: "presence", state: mine });
  return self;
}

/** Restores a replica from a snapshot (same actor or a new one). */
export function fromSnapshot<T>(s: Snapshot<T>, o: Omit<CollabOptions<T>, "base">): Collab<T> {
  const c = createCollab<T>({ ...o, base: s.base, history: o.history ?? false });
  c.receive({ type: "sync", clock: s.clock });
  c.receive({ type: "ops", ops: s.ops });
  return c;
}

/** Peers with a cursor, in the shape LiveCursors draws: `{ id, name, color, x, y, selection }`. */
export function cursorsOf(peers: readonly Peer[]): { id: string; name: string; color?: string | undefined; x: number; y: number; selection?: string[] | undefined }[] {
  return peers.filter((p) => p.cursor).map((p) => ({ id: p.actor, name: p.name, ...(p.color ? { color: p.color } : {}), x: p.cursor!.x, y: p.cursor!.y, ...(p.selection ? { selection: p.selection } : {}) }));
}

export { broadcastTransport, memoryRoom, socketTransport, type MemoryRoom } from "./transport.ts";
