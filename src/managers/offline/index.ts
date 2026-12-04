// OfflineManager: save media (video, audio, images, podcasts) for offline use. A download streams with progress, speed
// and time left, can pause and resume (a Range request continues where it stopped when the server allows it, else it
// starts again), runs a few at a time, and lands in the Cache API as one full 200 response; what it is (title, poster,
// size, group) goes to IndexedDB (march/db). A quota guard refuses a file that would pass `maxBytes` or the free storage
// (or asks the app first). The app's service worker answers media requests from that cache with
// `offlineMediaHandler(event)` (march/managers/offline/sw), slicing Range requests, so a player seeks offline; without
// a worker `objectUrl(url)` plays a saved file. Events on the channels: offline:start | progress | done | error |
// paused | canceled | removed | quota.
//
//   import { offline, configureOffline } from "march/managers/offline";
//   configureOffline({ maxBytes: 2e9, persist: true });
//   const task = offline().save("/media/talk.mp4", { title: "Talk", poster: "/media/talk.jpg" });
//   task.progress()  task.speed()  task.eta()  task.pause()  task.resume()  await task.done
//   offline().items()  offline().isSaved(url)()  await offline().quota()  await offline().objectUrl(url)
import { signal, computed, batch, createRoot, type Accessor, type Signal } from "../../core/reactive.ts";
import { openDb, type Db, type Store } from "../../db/index.ts";
import { defineManager } from "../manager.ts";
import { publisher } from "../publish.ts";
import { OFFLINE_CACHE } from "./sw.ts";
import type { OfflineFetcher } from "./simulate.ts";

export { offlineMediaHandler, offlineResponse, rangeResponse, OFFLINE_CACHE, type OfflineMediaHandlerOptions } from "./sw.ts";
export { simulatedFetcher, type OfflineFetcher, type SimulatedFetcherOptions } from "./simulate.ts";

/** Where a download is. */
export type DownloadState = "queued" | "downloading" | "paused" | "done" | "error" | "canceled";

/** What save() is told about the file. */
export interface SaveOptions {
  /** Title shown in lists (default: the file name of the URL). */
  title?: string | undefined;
  /** A poster / cover image URL. */
  poster?: string | undefined;
  /** Size in bytes when known before the download (the quota guard checks it at once). */
  size?: number | undefined;
  /** A group (a series, a playlist, a course) to list and remove together. */
  group?: string | undefined;
  /** MIME type when the server does not send one. */
  type?: string | undefined;
}

/** One saved file (its metadata; the bytes are in the cache). */
export interface SavedMedia {
  url: string;
  title: string;
  poster?: string | undefined;
  group?: string | undefined;
  type: string;
  size: number;
  /** When it was saved (ms since 1970). */
  saved: number;
}

/** A running (or finished) download. */
export interface DownloadTask {
  readonly id: string;
  readonly url: string;
  readonly title: string;
  readonly poster?: string | undefined;
  readonly group?: string | undefined;
  readonly state: Accessor<DownloadState>;
  /** 0…1 (0 while the size is unknown). */
  readonly progress: Accessor<number>;
  /** Bytes received. */
  readonly loaded: Accessor<number>;
  /** Bytes in all (0 while unknown). */
  readonly total: Accessor<number>;
  /** Bytes per second (smoothed). */
  readonly speed: Accessor<number>;
  /** Seconds left (Infinity while unknown). */
  readonly eta: Accessor<number>;
  /** The error message of a failed download. */
  readonly error: Accessor<string | null>;
  pause(): void;
  /** Continue a paused download (a Range request from where it stopped, or from the start when the server cannot). */
  resume(): void;
  cancel(): void;
  /** Start a failed or canceled download again. */
  retry(): void;
  /** Settles with the saved item, or null when canceled (an error waits for retry() or cancel()). */
  readonly done: Promise<SavedMedia | null>;
}

/** Storage use: the origin's (navigator.storage.estimate) and the saved media's. */
export interface OfflineQuota { usage: number; quota: number; persisted: boolean; mediaBytes: number }

/** What the quota guard reports (`offline:quota`) and asks `onQuota` about. */
export interface QuotaRequest {
  url: string;
  /** Bytes the file needs. */
  need: number;
  /** Bytes of media already saved. */
  mediaBytes: number;
  /** The `maxBytes` limit (0: none). */
  maxBytes: number;
  /** Free bytes the browser reports (Infinity when unknown). */
  free: number;
  /** Why: over `maxBytes` or over the free storage. */
  reason: "max" | "quota";
}

export interface OfflineConfig {
  /** Cache API cache for the files (default "march-offline-media"; the worker handler uses the same default). */
  cacheName: string;
  /** IndexedDB database for the metadata (default "march-offline"). */
  dbName: string;
  /** Downloads at the same time (default 2). */
  concurrency: number;
  /** Most bytes of saved media; 0 = no limit (default 0). */
  maxBytes: number;
  /** Ask for persistent storage (navigator.storage.persist) on the first save (default false). */
  persist: boolean;
  /** Your own fetch (a signed URL, a header, a simulated network for demos: simulatedFetcher). Default: fetch. */
  fetcher: OfflineFetcher | null;
  /** Asked when a file would not fit; resolve true to save it anyway (after freeing space). Default: refuse. */
  onQuota: ((req: QuotaRequest) => boolean | Promise<boolean>) | null;
}

export interface OfflineManager {
  /** True when the Cache API is there (else files are kept in memory for this page only). */
  readonly supported: boolean;
  /** Start saving a file (the same URL again returns its task). */
  save(url: string, opts?: SaveOptions): DownloadTask;
  /** The task of a URL (running or finished in this page). */
  task(url: string): DownloadTask | undefined;
  /** Downloads of this page, newest first (canceled ones leave). */
  tasks: Accessor<DownloadTask[]>;
  /** Saved media, newest first. */
  items: Accessor<SavedMedia[]>;
  /** Is this URL saved (live)? */
  isSaved(url: string): Accessor<boolean>;
  /** Same as isSaved. */
  isOffline(url: string): Accessor<boolean>;
  /** Remove a saved file (and stop its download). */
  remove(url: string): Promise<void>;
  /** Remove every saved file. */
  clear(): Promise<void>;
  quota(): Promise<OfflineQuota>;
  /** Ask the browser to keep the storage (not cleared under pressure). Resolves whether it is persisted. */
  persist(): Promise<boolean>;
  /** The saved bytes. */
  blob(url: string): Promise<Blob | null>;
  /** An object URL of the saved file for a player without a service worker (revoked on remove / dispose). */
  objectUrl(url: string): Promise<string | null>;
  /** Metadata loaded from IndexedDB. */
  readonly ready: Promise<void>;
  dispose(): void;
}

const pub = publisher("offline");
const abs = (u: string): string => { try { return new URL(u, globalThis.location?.href).href; } catch { return u; } };
/** The key a URL is saved under (absolute against the page): compare `items()[i].url` with it. */
export const offlineUrl = abs;
const fileName = (u: string): string => { try { return decodeURIComponent(new URL(u, "http://x/").pathname.split("/").filter(Boolean).pop() ?? u); } catch { return u; } };
const errText = (e: unknown): string => (e as { message?: string } | null)?.message ?? String(e);
let seq = 0;

interface Job {
  task: DownloadTask;
  opts: SaveOptions;
  state: Signal<DownloadState>; loaded: Signal<number>; total: Signal<number>; speed: Signal<number>; error: Signal<string | null>;
  chunks: Uint8Array[];
  type: string;
  ctrl: AbortController | null;
  stop: "pause" | "cancel" | null;
  resolve: (v: SavedMedia | null) => void;
  lastEmit: number;
}

function create(cfg: OfflineConfig): OfflineManager {
  const caches = (globalThis as { caches?: CacheStorage }).caches;
  const supported = !!caches;
  const memory = new Map<string, Blob>(); // no Cache API: this page only
  const db: Db = openDb(cfg.dbName, { version: 1, stores: { media: { key: "url", indexes: { bySaved: "saved" } } } });
  const store: Store<SavedMedia> = db.store<SavedMedia>("media");
  const list = signal<SavedMedia[]>([], { name: "offline.items" });
  const jobs = new Map<string, Job>();
  const order = signal<DownloadTask[]>([], { name: "offline.tasks" });
  const urls = new Map<string, string>();
  let disposed = false, asked = false;

  const reload = async (): Promise<void> => { const all = await store.find({ index: "bySaved", order: "desc" }); if (!disposed) list.set(all); };
  const ready = reload().catch(() => undefined);
  const offStore = store.on(() => { void reload(); });
  const mediaBytes = (): number => list.peek().reduce((s, x) => s + (x.size || 0), 0);

  const cachePut = async (url: string, blob: Blob, type: string): Promise<void> => {
    if (!caches) { memory.set(url, blob); return; }
    const c = await caches.open(cfg.cacheName);
    await c.put(url, new Response(blob, { status: 200, headers: { "Content-Type": type, "Content-Length": String(blob.size), "Accept-Ranges": "bytes" } }));
  };
  const cacheDel = async (url: string): Promise<void> => {
    memory.delete(url);
    if (caches) await (await caches.open(cfg.cacheName)).delete(url);
  };
  const revoke = (url: string): void => { const o = urls.get(url); if (o) { globalThis.URL?.revokeObjectURL?.(o); urls.delete(url); } };

  const estimate = async (): Promise<{ usage: number; quota: number }> => {
    const st = (globalThis.navigator as Navigator | undefined)?.storage;
    try { const e = await st?.estimate?.(); return { usage: e?.usage ?? 0, quota: e?.quota ?? Infinity }; } catch { return { usage: 0, quota: Infinity }; }
  };
  // the quota guard: true = go on
  const fits = async (url: string, need: number): Promise<boolean> => {
    if (!(need > 0)) return true;
    const used = mediaBytes();
    const { usage, quota } = await estimate();
    const free = Math.max(0, quota - usage);
    const reason = cfg.maxBytes > 0 && used + need > cfg.maxBytes ? "max" : need > free ? "quota" : null;
    if (!reason) return true;
    const req: QuotaRequest = { url, need, mediaBytes: used, maxBytes: cfg.maxBytes, free, reason };
    pub("quota", req);
    return cfg.onQuota ? !!(await cfg.onQuota(req)) : false;
  };

  const running = (): number => { let n = 0; for (const j of jobs.values()) if (j.state.peek() === "downloading") n++; return n; };
  const pump = (): void => {
    if (disposed) return;
    // oldest first
    for (const j of [...jobs.values()]) {
      if (running() >= Math.max(1, cfg.concurrency)) return;
      if (j.state.peek() === "queued") void run(j);
    }
  };

  async function run(j: Job): Promise<void> {
    const url = j.task.url;
    j.state.set("downloading");
    j.error.set(null);
    j.stop = null;
    const ctrl = (j.ctrl = new AbortController());
    const from = j.chunks.length ? j.loaded.peek() : 0;
    if (!from) { j.chunks = []; j.loaded.set(0); }
    pub("start", { id: j.task.id, url, from });
    try {
      if (!from && j.opts.size && !(await fits(url, j.opts.size))) throw Object.assign(new Error("Not enough storage"), { quota: true });
      if (ctrl.signal.aborted) throw ctrl.signal.reason;
      const headers: Record<string, string> = from ? { Range: `bytes=${from}-` } : {};
      const res = await (cfg.fetcher ?? ((u, init) => fetch(u, init)))(url, { signal: ctrl.signal, headers });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      if (from && res.status !== 206) { j.chunks = []; j.loaded.set(0); } // no ranges here: start again
      j.type = res.headers.get("content-type")?.split(";")[0] || j.opts.type || j.type;
      const whole = /\/(\d+)\s*$/.exec(res.headers.get("content-range") ?? "")?.[1];
      const len = Number(res.headers.get("content-length")) || 0;
      const total = whole ? Number(whole) : res.status === 206 ? j.loaded.peek() + len : len || j.opts.size || 0;
      j.total.set(total);
      if (!j.loaded.peek() && total && total !== j.opts.size && !(await fits(url, total))) throw Object.assign(new Error("Not enough storage"), { quota: true });
      let t0 = Date.now(), b0 = j.loaded.peek(), allowed = false;
      const reader = res.body?.getReader();
      if (!reader) { const b = new Uint8Array(await res.arrayBuffer()); j.chunks.push(b); j.loaded.set(j.loaded.peek() + b.length); }
      else for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (ctrl.signal.aborted) throw ctrl.signal.reason;
        j.chunks.push(value);
        const loaded = j.loaded.peek() + value.length, now = Date.now(), dt = now - t0;
        // size unknown up front: the guard runs once the bytes pass the limit
        if (cfg.maxBytes > 0 && !total && !allowed && mediaBytes() + loaded > cfg.maxBytes) {
          if (!(await fits(url, loaded))) throw Object.assign(new Error("Not enough storage"), { quota: true });
          allowed = true;
        }
        batch(() => {
          j.loaded.set(loaded);
          if (dt >= 250) { const now1 = ((loaded - b0) / dt) * 1000, s = j.speed.peek(); j.speed.set(s ? s * 0.6 + now1 * 0.4 : now1); t0 = now; b0 = loaded; }
        });
        if (now - j.lastEmit > 250) { j.lastEmit = now; pub("progress", { id: j.task.id, url, loaded, total: j.total.peek() }); }
      }
      const blob = new Blob(j.chunks as BlobPart[], { type: j.type });
      if (!j.total.peek()) j.total.set(blob.size);
      await cachePut(url, blob, j.type);
      const item: SavedMedia = { url, title: j.task.title, type: j.type, size: blob.size, saved: Date.now(), ...(j.opts.poster ? { poster: j.opts.poster } : {}), ...(j.opts.group ? { group: j.opts.group } : {}) };
      await store.put(item);
      j.chunks = [];
      batch(() => { j.loaded.set(blob.size); j.speed.set(0); j.state.set("done"); });
      pub("done", { id: j.task.id, url, size: blob.size });
      j.resolve(item);
    } catch (e) {
      if (j.stop === "pause") { j.speed.set(0); j.state.set("paused"); pub("paused", { id: j.task.id, url, loaded: j.loaded.peek() }); }
      else if (j.stop === "cancel") { /* cancel() already set the state */ }
      else if (!disposed) {
        batch(() => { j.speed.set(0); j.error.set(errText(e)); j.state.set("error"); });
        pub("error", { id: j.task.id, url, error: errText(e), quota: !!(e as { quota?: boolean } | null)?.quota });
      }
    } finally {
      j.ctrl = null;
      pump();
    }
  }

  const drop = (j: Job): void => { jobs.delete(j.task.url); order.set(order.peek().filter((t) => t !== j.task)); };

  function save(url0: string, opts: SaveOptions = {}): DownloadTask {
    const url = abs(url0);
    const had = jobs.get(url);
    if (had) { if (had.state.peek() === "error" || had.state.peek() === "canceled") had.task.retry(); return had.task; }
    if (cfg.persist && !asked) { asked = true; void api.persist(); }
    const state = signal<DownloadState>("queued"), loaded = signal(0), total = signal(opts.size ?? 0), speed = signal(0), error = signal<string | null>(null);
    let resolve!: (v: SavedMedia | null) => void;
    const done = new Promise<SavedMedia | null>((r) => { resolve = r; });
    const saved = list.peek().find((x) => x.url === url);
    const task: DownloadTask = {
      id: `dl-${(++seq).toString(36)}`, url, title: opts.title ?? saved?.title ?? fileName(url), poster: opts.poster ?? saved?.poster, group: opts.group ?? saved?.group,
      state, loaded, total, speed, error,
      // in a root of their own: the task outlives the component that started it
      progress: createRoot(() => computed(() => { const t = total(); return t > 0 ? Math.min(1, loaded() / t) : state() === "done" ? 1 : 0; }), null),
      eta: createRoot(() => computed(() => { const t = total(), s = speed(); return state() === "done" ? 0 : t > 0 && s > 0 ? Math.max(0, (t - loaded()) / s) : Infinity; }), null),
      pause() {
        const s = state.peek();
        if (s === "queued") { state.set("paused"); pub("paused", { id: task.id, url, loaded: loaded.peek() }); }
        else if (s === "downloading") { j.stop = "pause"; j.ctrl?.abort(new DOMException("Paused", "AbortError")); }
      },
      resume() { if (state.peek() === "paused") { state.set("queued"); pump(); } },
      cancel() {
        const s = state.peek();
        if (s === "done" || s === "canceled") return;
        j.stop = "cancel";
        j.ctrl?.abort(new DOMException("Canceled", "AbortError"));
        j.chunks = [];
        batch(() => { speed.set(0); state.set("canceled"); });
        pub("canceled", { id: task.id, url });
        drop(j);
        resolve(null);
      },
      retry() {
        const s = state.peek();
        if (s !== "error" && s !== "canceled") return;
        if (s === "canceled") { jobs.set(url, j); order.set([task, ...order.peek()]); }
        batch(() => { error.set(null); loaded.set(0); state.set("queued"); });
        j.chunks = [];
        pump();
      },
      done,
    };
    const j: Job = { task, opts, state, loaded, total, speed, error, chunks: [], type: opts.type ?? "application/octet-stream", ctrl: null, stop: null, resolve, lastEmit: 0 };
    jobs.set(url, j);
    order.set([task, ...order.peek()]);
    if (saved) { batch(() => { total.set(saved.size); loaded.set(saved.size); state.set("done"); }); resolve(saved); }
    else pump();
    return task;
  }

  const savedSet = computed(() => new Set(list().map((x) => x.url)));
  const isSaved = (url: string): Accessor<boolean> => { const u = abs(url); return computed(() => savedSet().has(u)); };

  const api: OfflineManager = {
    supported,
    save,
    task: (url) => jobs.get(abs(url))?.task,
    tasks: order,
    items: list,
    isSaved,
    isOffline: isSaved,
    async remove(url0) {
      const url = abs(url0);
      const j = jobs.get(url);
      if (j) { if (j.state.peek() !== "done") j.task.cancel(); drop(j); }
      revoke(url);
      await cacheDel(url);
      await store.delete(url);
      list.set(list.peek().filter((x) => x.url !== url));
      pub("removed", { url });
    },
    async clear() {
      for (const j of [...jobs.values()]) { if (j.state.peek() !== "done") j.task.cancel(); drop(j); }
      for (const u of [...urls.keys()]) revoke(u);
      memory.clear();
      if (caches) await caches.delete(cfg.cacheName);
      await store.clear();
      list.set([]);
      pub("removed", { all: true });
    },
    async quota() {
      const { usage, quota } = await estimate();
      let persisted = false;
      try { persisted = !!(await globalThis.navigator?.storage?.persisted?.()); } catch { /* unsupported */ }
      return { usage, quota, persisted, mediaBytes: mediaBytes() };
    },
    async persist() {
      try { return !!(await globalThis.navigator?.storage?.persist?.()); } catch { return false; }
    },
    async blob(url0) {
      const url = abs(url0);
      if (!caches) return memory.get(url) ?? null;
      const hit = await (await caches.open(cfg.cacheName)).match(url);
      return hit ? hit.blob() : null;
    },
    async objectUrl(url0) {
      const url = abs(url0);
      const had = urls.get(url);
      if (had) return had;
      const b = await api.blob(url);
      if (!b || !globalThis.URL?.createObjectURL) return null;
      const o = URL.createObjectURL(b);
      urls.set(url, o);
      return o;
    },
    ready,
    dispose() {
      disposed = true;
      for (const j of jobs.values()) { j.stop = "cancel"; j.ctrl?.abort(); }
      jobs.clear();
      for (const u of [...urls.keys()]) revoke(u);
      offStore();
      db.close();
    },
  };
  return api;
}

const manager = defineManager<OfflineManager, OfflineConfig>("offline", create, {
  cacheName: OFFLINE_CACHE, dbName: "march-offline", concurrency: 2, maxBytes: 0, persist: false, fetcher: null, onQuota: null,
});

/** The offline media manager (created on first call). */
export const offline = (): OfflineManager => manager.get();
/** Set the offline manager's options (merged; a live manager stops its downloads and starts again on next use). */
export const configureOffline = (config: Partial<OfflineConfig>): void => manager.configure(config);
/** Stop the offline manager (downloads end, object URLs are revoked); the next call starts it again. */
export const disposeOffline = (): void => manager.dispose();
/** The offline manager (get, configure, dispose). */
export const offlineManager = manager;
