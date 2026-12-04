// Autosave, versions and crash recovery (march/video/pro/perf/autosave). Storage is injected
// ({ get, set, del, keys(prefix) }, sync or async: the app passes IndexedDB or the Storage manager); timers and the
// clock are injected too, so tests drive it with a fake clock.
//
// Pseudocode (semantic-map vocabulary):
//   READ prop storage|state|idleMs|maxIntervalMs|keep|fullEvery|maxBytes
//   TIMER delay (save after idle, never later than max interval since the first unsaved change)
//   DERIVE snapshot (full every K saves, else a JSON diff against the last full)
//   DERIVE retention (last N + one per hour + named versions + the fulls they need; total size limit)
//   STORE db (versions, index, dirty-session flag written at start, cleared on clean exit)
//   DERIVE recover (dirty flag left behind → newest snapshot newer than the last explicit save)

// ── JSON diff ──────────────────────────────────────────────────────────────────────────────────────────────────────

export type PatchOp =
  | { p: (string | number)[]; v: unknown }
  | { p: (string | number)[]; d: 1 }
  | { p: (string | number)[]; len: number };

const FORBIDDEN = new Set(["__proto__", "prototype", "constructor"]);
const MAX_DIFF_DEPTH = 48;
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

/** Patch that turns `a` into `b` (set, delete key, array length). Depth-limited: deeper changes are set whole. */
export const jsonDiff = (a: unknown, b: unknown): PatchOp[] => {
  const out: PatchOp[] = [];
  const walk = (x: unknown, y: unknown, p: (string | number)[]): void => {
    if (x === y) return;
    if (p.length < MAX_DIFF_DEPTH && Array.isArray(x) && Array.isArray(y)) {
      const n = Math.min(x.length, y.length);
      for (let i = 0; i < n; i++) walk(x[i], y[i], [...p, i]);
      for (let i = n; i < y.length; i++) out.push({ p: [...p, i], v: y[i] });
      if (y.length < x.length) out.push({ p, len: y.length });
      return;
    }
    if (p.length < MAX_DIFF_DEPTH && isObj(x) && isObj(y)) {
      for (const k of Object.keys(x)) if (!Object.hasOwn(y, k)) out.push({ p: [...p, k], d: 1 });
      for (const k of Object.keys(y)) walk(x[k], y[k], [...p, k]);
      return;
    }
    if (typeof x === "number" && typeof y === "number" && Number.isNaN(x) && Number.isNaN(y)) return;
    out.push({ p, v: y });
  };
  walk(a, b, []);
  return out;
};

/** Applies a patch to a copy of `a`; unsafe keys and broken paths are skipped. */
export const applyPatch = <T>(a: T, patch: readonly PatchOp[]): T => {
  let root: unknown = a === undefined ? a : structuredClone(a);
  for (const op of patch) {
    if (!op.p.every((s) => typeof s === "number" || !FORBIDDEN.has(s))) continue;
    if (!op.p.length) { if ("v" in op) root = structuredClone(op.v); continue; }
    if ("len" in op && op.p.length === 0) continue;
    const target = "len" in op ? op.p : op.p.slice(0, -1);
    let c: unknown = root;
    for (const s of target) { c = c && typeof c === "object" ? (c as Record<string | number, unknown>)[s] : undefined; }
    if ("len" in op) { if (Array.isArray(c) && op.len >= 0) c.length = Math.min(c.length, op.len); continue; }
    if (!c || typeof c !== "object") continue;
    const k = op.p[op.p.length - 1]!;
    if ("d" in op) delete (c as Record<string | number, unknown>)[k];
    else (c as Record<string | number, unknown>)[k] = structuredClone(op.v);
  }
  return root as T;
};

// ── Autosave ───────────────────────────────────────────────────────────────────────────────────────────────────────

type MaybePromise<T> = T | Promise<T>;

export interface SaveStorage {
  get(key: string): MaybePromise<unknown>;
  set(key: string, value: unknown): MaybePromise<void>;
  del(key: string): MaybePromise<void>;
  keys(prefix: string): MaybePromise<string[]>;
}

export interface Timers {
  set(fn: () => void, ms: number): unknown;
  clear(id: unknown): void;
}

export interface VersionInfo {
  n: number;
  at: number;
  kind: "full" | "delta";
  /** Full version a delta is relative to. */
  base?: number | undefined;
  /** Named versions are never pruned. */
  name?: string | undefined;
  /** Serialized size of the stored record (characters of JSON). */
  bytes: number;
  auto: boolean;
}

interface Record_ { info: VersionInfo; data?: unknown; patch?: PatchOp[] }

interface Session { dirty: boolean; startedAt: number; lastSaved: number }

export interface AutosaveOptions<T> {
  storage: SaveStorage;
  /** Current state to save (a JSON-serializable project). */
  state: () => T;
  now?: (() => number) | undefined;
  timers?: Timers | undefined;
  /** Key prefix (default "march-autosave:"). */
  prefix?: string | undefined;
  /** Save after this long without changes (ms, default 2 000). */
  idleMs?: number | undefined;
  /** Never wait longer than this after the first unsaved change (ms, default 30 000). */
  maxIntervalMs?: number | undefined;
  /** Most recent automatic versions kept (default 20). */
  keep?: number | undefined;
  /** Also keep the newest version of each hour for this many hours (default 24). */
  hourly?: number | undefined;
  /** A full snapshot every K saves (default 10); the others are diffs against the last full. */
  fullEvery?: number | undefined;
  /** Largest single snapshot (JSON characters, default 50 MB). */
  maxBytes?: number | undefined;
  /** Total budget of all versions (JSON characters, default 500 MB); oldest automatic versions go first. */
  maxTotalBytes?: number | undefined;
  onSaved?: ((v: VersionInfo) => void) | undefined;
  onError?: ((error: string) => void) | undefined;
}

export type SaveResult = { ok: true; version: VersionInfo } | { ok: false; error: "too-large" | "unchanged" | "storage" };

export interface Autosave<T> {
  /** Writes the dirty-session flag (call when the editor opens). */
  start(): Promise<void>;
  /** Something changed: schedule a debounced save. */
  touch(): void;
  /** Saves now (`name` makes a kept, named version). */
  save(name?: string): Promise<SaveResult>;
  /** The project was saved explicitly elsewhere (export / file): recovery only offers newer snapshots. */
  markSaved(): Promise<void>;
  versions(): Promise<VersionInfo[]>;
  load(n: number): Promise<T | undefined>;
  /** After a crash (dirty flag left behind): the newest snapshot newer than the last explicit save. */
  recover(): Promise<{ version: VersionInfo; state: T } | null>;
  /** Clean exit: flushes a pending save, clears the dirty flag. */
  close(): Promise<void>;
  /** True while changes wait for a save. */
  pending(): boolean;
}

const pad = (n: number): string => String(n).padStart(10, "0");

export const createAutosave = <T>(o: AutosaveOptions<T>): Autosave<T> => {
  const S = o.storage;
  const P = o.prefix ?? "march-autosave:";
  const now = o.now ?? Date.now;
  const timers: Timers = o.timers ?? { set: (fn, ms) => setTimeout(fn, ms), clear: (id) => clearTimeout(id as ReturnType<typeof setTimeout>) };
  const idleMs = o.idleMs ?? 2000, maxMs = o.maxIntervalMs ?? 30_000;
  const keep = o.keep ?? 20, hourly = o.hourly ?? 24, fullEvery = Math.max(1, o.fullEvery ?? 10);
  const maxBytes = o.maxBytes ?? 50e6, maxTotal = o.maxTotalBytes ?? 500e6;
  const kIndex = P + "index", kSession = P + "session", kv = (n: number): string => P + "v:" + pad(n);

  let firstDirty = 0;
  let timer: unknown = undefined;
  let dirty = false;
  let saving: Promise<SaveResult> | undefined;
  let lastFull: { n: number; data: unknown } | undefined;
  let lastJson: string | undefined;

  const index = async (): Promise<VersionInfo[]> => {
    const v = await S.get(kIndex);
    return Array.isArray(v) ? (v as VersionInfo[]).filter((x) => x && Number.isSafeInteger(x.n)) : [];
  };
  const session = async (): Promise<Session | undefined> => {
    const s = await S.get(kSession);
    return isObj(s) ? (s as unknown as Session) : undefined;
  };

  const loadData = async (n: number, list: readonly VersionInfo[]): Promise<unknown> => {
    const rec = (await S.get(kv(n))) as Record_ | undefined;
    if (!rec || !isObj(rec)) return undefined;
    if (rec.info.kind === "full") return rec.data;
    const b = rec.info.base;
    if (b === undefined || !list.some((x) => x.n === b)) return undefined;
    const baseRec = (await S.get(kv(b))) as Record_ | undefined;
    if (!baseRec || baseRec.info.kind !== "full") return undefined;
    return applyPatch(baseRec.data, rec.patch ?? []);
  };

  /** Which versions survive: last N autos, newest per hour (within `hourly` hours), named, and the fulls they need. */
  const prune = async (list: VersionInfo[]): Promise<VersionInfo[]> => {
    const t = now();
    const keepSet = new Set<number>();
    const autos = list.filter((v) => !v.name);
    for (const v of autos.slice(-keep)) keepSet.add(v.n);
    const hours = new Map<number, number>();
    for (const v of autos) if (t - v.at <= hourly * 3600e3) hours.set(Math.floor(v.at / 3600e3), v.n);
    for (const n of hours.values()) keepSet.add(n);
    for (const v of list) if (v.name) keepSet.add(v.n);
    const total = (s: Set<number>): number => {
      const need = new Set(s);
      for (const v of list) if (s.has(v.n) && v.base !== undefined) need.add(v.base);
      return list.reduce((a, v) => a + (need.has(v.n) ? v.bytes : 0), 0);
    };
    // Size budget: drop the oldest automatic versions (never the newest, never named).
    const newest = list[list.length - 1]?.n;
    for (const v of autos) {
      if (total(keepSet) <= maxTotal) break;
      if (v.n !== newest) keepSet.delete(v.n);
    }
    for (const v of list) if (keepSet.has(v.n) && v.base !== undefined) keepSet.add(v.base);
    const kept = list.filter((v) => keepSet.has(v.n));
    for (const v of list) if (!keepSet.has(v.n)) await S.del(kv(v.n));
    return kept;
  };

  const doSave = async (name?: string): Promise<SaveResult> => {
    dirty = false; firstDirty = 0;
    if (timer !== undefined) { timers.clear(timer); timer = undefined; }
    try {
      const state = o.state();
      const json = JSON.stringify(state);
      if (json.length > maxBytes) { o.onError?.("too-large"); return { ok: false, error: "too-large" }; }
      if (!name && json === lastJson) return { ok: false, error: "unchanged" };
      const data: unknown = JSON.parse(json);
      let list = await index();
      const last = list[list.length - 1];
      const n = (last?.n ?? 0) + 1;
      if (!lastFull) {
        const lf = [...list].reverse().find((v) => v.kind === "full");
        if (lf) { const r = (await S.get(kv(lf.n))) as Record_ | undefined; if (r?.data !== undefined) lastFull = { n: lf.n, data: r.data }; }
      }
      const sinceFull = lastFull ? list.filter((v) => v.n > lastFull!.n).length + 1 : fullEvery;
      const useFull = !lastFull || sinceFull >= fullEvery || !list.some((v) => v.n === lastFull!.n);
      const info: VersionInfo = { n, at: now(), kind: useFull ? "full" : "delta", bytes: 0, auto: !name };
      if (name) info.name = name;
      const rec: Record_ = { info };
      if (useFull) rec.data = data;
      else { info.base = lastFull!.n; rec.patch = jsonDiff(lastFull!.data, data); }
      info.bytes = JSON.stringify(rec).length;
      await S.set(kv(n), rec);
      if (useFull) lastFull = { n, data };
      list = await prune([...list, info]);
      await S.set(kIndex, list);
      lastJson = json;
      o.onSaved?.(info);
      return { ok: true, version: info };
    } catch {
      o.onError?.("storage");
      return { ok: false, error: "storage" };
    }
  };

  const save = (name?: string): Promise<SaveResult> => {
    const run = (saving ?? Promise.resolve()).then(() => doSave(name));
    saving = run;
    void run.finally(() => { if (saving === run) saving = undefined; });
    return run;
  };

  const schedule = (): void => {
    if (timer !== undefined) timers.clear(timer);
    const wait = Math.max(0, Math.min(idleMs, firstDirty + maxMs - now()));
    timer = timers.set(() => { timer = undefined; void save(); }, wait);
  };

  return {
    async start() {
      const s = await session();
      await S.set(kSession, { dirty: true, startedAt: now(), lastSaved: s?.lastSaved ?? 0 } satisfies Session);
    },
    touch() {
      if (!dirty) { dirty = true; firstDirty = now(); }
      schedule();
    },
    save,
    async markSaved() {
      const s = await session();
      const list = await index();
      await S.set(kSession, { dirty: s?.dirty ?? true, startedAt: s?.startedAt ?? now(), lastSaved: list[list.length - 1]?.n ?? 0 } satisfies Session);
    },
    versions: index,
    async load(n) {
      const list = await index();
      if (!list.some((v) => v.n === n)) return undefined;
      return (await loadData(n, list)) as T | undefined;
    },
    async recover() {
      const s = await session();
      if (!s?.dirty) return null;
      const list = await index();
      for (let i = list.length - 1; i >= 0; i--) {
        const v = list[i]!;
        if (v.n <= s.lastSaved) return null;
        const state = await loadData(v.n, list);
        if (state !== undefined) return { version: v, state: state as T };
      }
      return null;
    },
    async close() {
      if (dirty) await save();
      else if (saving) await saving;
      if (timer !== undefined) { timers.clear(timer); timer = undefined; }
      await S.del(kSession);
    },
    pending: () => dirty,
  };
};
