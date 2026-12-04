// UploadManager: one queue of uploads for the app — concurrency, retries with backoff, pause / resume (a multipart
// upload goes on from its next part, a single PUT starts again), cancel, smoothed speed and time left. Files go to a
// StorageAdapter (march/media-lib/storage: presigned S3, memory…). UploadQueue (march/library) draws it.
//
//   import { uploads, configureUploads } from "march/managers/upload";
//   import { presignedAdapter } from "march/media-lib/storage";
//   configureUploads({ adapter: presignedAdapter({ sign }), concurrency: 3, retries: 3 });
//   const task = uploads().upload(file, { key: `avatars/${user.id}.webp` });
//   task.progress()  task.speed()  task.eta()  task.state()   task.pause()  task.resume()  task.cancel()
//   const stored = await task.done;                        // { key, size, url }
//   onManager("upload:*", (m) => …)                        // upload:queue|start|progress|pause|resume|done|error|cancel
import { merr } from "../../core/err.ts";
import { signal, batch, untrack, type Accessor } from "../../core/reactive.ts";
import { defineManager } from "../manager.ts";
import { publisher } from "../publish.ts";
import type { StorageAdapter, StoredObject, UploadState, MultipartState } from "../../media-lib/types.ts";

export type { UploadState } from "../../media-lib/types.ts";

export interface UploadConfig {
  /** Uploads running at once (default 3). */
  concurrency: number;
  /** Tries again this many times after a failure (default 3). */
  retries: number;
  /** First wait before a retry, ms; doubles each time, with jitter (default 800). */
  backoff: number;
  /** Bytes per part for multipart uploads; files larger than this go up in parts (default 8 MB). */
  partSize: number;
  /** Where files go unless upload() says otherwise. */
  adapter: StorageAdapter | null;
  /** Key of a file when upload() gives none (default "uploads/<time>-<name>"). */
  keyOf: ((file: Blob, name: string) => string) | null;
}

export interface UploadOptions {
  /** Storage (default: the configured adapter). */
  to?: StorageAdapter | undefined;
  /** Object key (default: config keyOf). */
  key?: string | undefined;
  /** Shown name (default: the File's name). */
  name?: string | undefined;
  metadata?: Record<string, string> | undefined;
  contentType?: string | undefined;
  /** Bytes per part for this file (default: config partSize). */
  partSize?: number | undefined;
  /** Start paused (default false). */
  paused?: boolean | undefined;
  /** A thumbnail URL the queue shows (UploadQueue, TransferRow). */
  thumb?: string | undefined;
}

/** One upload: its state, progress and controls. */
export interface UploadTask {
  readonly id: string;
  readonly file: Blob;
  readonly name: string;
  readonly key: string;
  /** "image" | "video" | "audio" | "file", from the type. */
  readonly kind: string;
  /** Bytes in all. */
  readonly total: number;
  /** The thumbnail URL given to upload(). */
  readonly thumb?: string | undefined;
  state: Accessor<UploadState>;
  /** 0..1 */
  progress: Accessor<number>;
  /** Bytes sent. */
  loaded: Accessor<number>;
  /** Bytes per second, smoothed. */
  speed: Accessor<number>;
  /** Seconds left (Infinity while unknown). */
  eta: Accessor<number>;
  /** The last failure. */
  error: Accessor<unknown>;
  /** Tries made so far. */
  attempts: Accessor<number>;
  /** The stored object once done. */
  result: Accessor<StoredObject | null>;
  pause(): void;
  resume(): void;
  cancel(): void;
  /** Starts a failed or canceled upload again (`done` becomes a new promise). */
  retry(): void;
  /** Resolves with the stored object; rejects when the upload fails for good or is canceled. */
  done: Promise<StoredObject>;
}

/** Totals of the queue. */
export interface UploadTotals { count: number; done: number; active: number; failed: number; loaded: number; size: number; speed: number; eta: number; progress: number }

export interface Uploads {
  upload(file: Blob | File, opts?: UploadOptions): UploadTask;
  /** Every task, oldest first (finished ones stay until clear() / remove()). */
  tasks: Accessor<UploadTask[]>;
  get(id: string): UploadTask | undefined;
  /** Totals: count, done, active, bytes, speed, eta, progress. */
  totals: Accessor<UploadTotals>;
  pauseAll(): void;
  resumeAll(): void;
  cancelAll(): void;
  /** Removes finished, failed and canceled tasks (or the ones named). */
  clear(ids?: readonly string[]): void;
  dispose(): void;
}

const pub = publisher("upload");
/** A derived value read like a signal (no owner needed: tasks outlive the component that started them). */
const derived = <T>(fn: () => T): Accessor<T> => Object.assign(fn, { peek: () => untrack(fn) });
const kindOf = (type: string): string => (/^(image|video|audio)\//.exec(type)?.[1] ?? "file");
const safeName = (n: string): string => n.normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/ı/g, "i").replace(/[^\w.\-]+/g, "-").replace(/^-+|-+$/g, "").slice(-80) || "file";
let seq = 0;

interface Inner { task: UploadTask; run(): void; ctrl: AbortController | null; set: (s: UploadState) => void; timer: ReturnType<typeof setTimeout> | null }

function create(cfg: UploadConfig): Uploads {
  const list = signal<UploadTask[]>([], { name: "upload.tasks" });
  const inner = new Map<string, Inner>();
  const tick = signal(0);
  const bump = (): void => { tick.update((v) => v + 1); };
  let disposed = false;

  const pump = (): void => {
    if (disposed) return;
    let active = 0;
    for (const i of inner.values()) if (i.task.state.peek() === "uploading") active++;
    for (const t of list.peek()) {
      if (active >= Math.max(1, cfg.concurrency)) break;
      const i = inner.get(t.id);
      if (i && t.state.peek() === "queued" && !i.timer) { active++; i.run(); }
    }
  };

  function upload(file: Blob | File, o: UploadOptions = {}): UploadTask {
    const to = o.to ?? cfg.adapter;
    if (!to) throw merr("M3039", globalThis.__MARCH_DEV__ !== false && "no storage adapter for the upload. Fix: set one with configureUploads({ adapter }), or pass upload(file, { to })");
    const name = o.name ?? (file as File).name ?? "file";
    const id = `up-${(++seq).toString(36)}`;
    const key = o.key ?? cfg.keyOf?.(file, name) ?? `uploads/${Date.now().toString(36)}-${safeName(name)}`;
    const state = signal<UploadState>(o.paused ? "paused" : "queued"), loaded = signal(0), speed = signal(0), error = signal<unknown>(null);
    const attempts = signal(0), result = signal<StoredObject | null>(null);
    const total = file.size;
    let resume: MultipartState | undefined;
    let settle: { ok: (v: StoredObject) => void; fail: (e: unknown) => void } | null = null;
    let last = { at: 0, loaded: 0 }, lastPub = 0;
    const fresh = (): Promise<StoredObject> => {
      const p = new Promise<StoredObject>((ok, fail) => { settle = { ok, fail }; });
      p.catch(() => undefined); // awaited by whoever wants it; never an unhandled rejection
      return p;
    };
    const set = (s: UploadState): void => { state.set(s); bump(); };
    const progressOf = (n: number): void => {
      const now = Date.now();
      batch(() => {
        loaded.set(n);
        const dt = (now - last.at) / 1000;
        if (last.at && dt >= 0.05) {
          const inst = Math.max(0, (n - last.loaded) / dt);
          speed.set(speed.peek() ? speed.peek() * 0.75 + inst * 0.25 : inst);
          last = { at: now, loaded: n };
        } else if (!last.at) last = { at: now, loaded: n };
      });
      bump();
      if (now - lastPub > 250) { lastPub = now; pub("progress", { id, key, loaded: n, total }); }
    };
    const task: UploadTask = {
      id, file, name, key, kind: kindOf(o.contentType ?? file.type ?? ""), total, thumb: o.thumb,
      state, loaded, speed, error, attempts, result,
      progress: derived(() => (total ? Math.min(1, loaded() / total) : state() === "done" ? 1 : 0)),
      eta: derived(() => { const s = speed(), left = total - loaded(); return state() === "done" ? 0 : s > 0 ? left / s : Infinity; }),
      pause() {
        const s = state.peek();
        if (s !== "queued" && s !== "uploading") return;
        const i = inner.get(id)!;
        if (i.timer) { clearTimeout(i.timer); i.timer = null; }
        set("paused");
        i.ctrl?.abort();
        speed.set(0);
        pub("pause", { id, key });
        pump();
      },
      resume() {
        if (state.peek() !== "paused") return;
        set("queued");
        pub("resume", { id, key });
        pump();
      },
      cancel() {
        const s = state.peek();
        if (s === "done" || s === "canceled") return;
        const i = inner.get(id)!;
        if (i.timer) { clearTimeout(i.timer); i.timer = null; }
        set("canceled");
        i.ctrl?.abort();
        speed.set(0);
        resume = undefined;
        const e = new Error("Upload canceled"); e.name = "AbortError";
        settle?.fail(e); settle = null;
        pub("cancel", { id, key });
        pump();
      },
      retry() {
        const s = state.peek();
        if (s !== "error" && s !== "canceled") return;
        if (!settle) task.done = fresh();
        batch(() => { attempts.set(0); error.set(null); if (s === "canceled") { loaded.set(0); } });
        set("queued");
        pump();
      },
      done: fresh(),
    };
    const i: Inner = {
      task, ctrl: null, set, timer: null,
      run() {
        const ctrl = new AbortController();
        i.ctrl = ctrl;
        attempts.update((n) => n + 1);
        batch(() => { error.set(null); speed.set(0); if (!resume) loaded.set(0); });
        last = { at: 0, loaded: 0 };
        set("uploading");
        pub("start", { id, key, attempt: attempts.peek() });
        const partSize = o.partSize ?? cfg.partSize;
        Promise.resolve().then(() => to.put(key, file, {
          contentType: o.contentType ?? (file.type || undefined), metadata: o.metadata, signal: ctrl.signal,
          partSize: total > partSize ? partSize : undefined, resume,
          onPart: (st) => { resume = st; },
          onProgress: (p) => { if (!ctrl.signal.aborted) progressOf(p.loaded); },
        })).then((obj) => {
          if (ctrl.signal.aborted || disposed) return;
          i.ctrl = null;
          resume = undefined;
          batch(() => { loaded.set(total); speed.set(0); result.set(obj); });
          set("done");
          settle?.ok(obj); settle = null;
          pub("done", { id, key, object: obj });
          pump();
        }, (err: unknown) => {
          if (ctrl.signal.aborted || disposed) return; // paused or canceled: that path already moved on
          i.ctrl = null;
          error.set(err);
          speed.set(0);
          // a single PUT starts again from 0; a multipart upload keeps its stored parts
          if (attempts.peek() <= cfg.retries) {
            const wait = cfg.backoff * 2 ** (attempts.peek() - 1) * (0.75 + Math.random() * 0.5);
            set("queued");
            pub("retry", { id, key, attempt: attempts.peek(), wait, error: err });
            i.timer = setTimeout(() => { i.timer = null; pump(); }, wait);
            pump();
            return;
          }
          set("error");
          settle?.fail(err); settle = null;
          pub("error", { id, key, error: err });
          pump();
        });
      },
    };
    inner.set(id, i);
    list.set([...list.peek(), task]);
    pub("queue", { id, key, name, size: total });
    pump();
    return task;
  }

  return {
    upload,
    tasks: list,
    get: (id) => inner.get(id)?.task,
    totals: derived(() => {
      tick();
      const ts = list();
      const t: UploadTotals = { count: 0, done: 0, active: 0, failed: 0, loaded: 0, size: 0, speed: 0, eta: 0, progress: 0 };
      for (const x of ts) {
        const s = x.state.peek();
        if (s === "canceled") continue;
        t.count++;
        t.size += x.total;
        t.loaded += x.loaded.peek();
        if (s === "done") t.done++;
        else if (s === "error") t.failed++;
        else if (s === "uploading") { t.active++; t.speed += x.speed.peek(); }
      }
      t.progress = t.size ? t.loaded / t.size : t.count && t.done === t.count ? 1 : 0;
      t.eta = t.done + t.failed === t.count ? 0 : t.speed > 0 ? (t.size - t.loaded) / t.speed : Infinity;
      return t;
    }),
    pauseAll() { for (const t of list.peek()) t.pause(); },
    resumeAll() { for (const t of list.peek()) t.resume(); },
    cancelAll() { for (const t of list.peek()) t.cancel(); },
    clear(ids) {
      const drop = new Set(ids ?? list.peek().filter((t) => ["done", "error", "canceled"].includes(t.state.peek())).map((t) => t.id));
      for (const id of drop) { const i = inner.get(id); if (i) { if (i.task.state.peek() === "uploading" || i.task.state.peek() === "queued") i.task.cancel(); inner.delete(id); } }
      list.set(list.peek().filter((t) => !drop.has(t.id)));
      pub("clear", { ids: [...drop] });
    },
    dispose() {
      for (const t of list.peek()) t.cancel();
      disposed = true;
      inner.clear();
    },
  };
}

const manager = defineManager<Uploads, UploadConfig>("upload", create, { concurrency: 3, retries: 3, backoff: 800, partSize: 8 * 1024 * 1024, adapter: null, keyOf: null });

/** The upload queue (created on first call). */
export const uploads = (): Uploads => manager.get();
/** Set the upload manager's options (merged; a live queue is disposed: running uploads are canceled). */
export const configureUploads = (config: Partial<UploadConfig>): void => manager.configure(config);
/** Stop the upload manager (running uploads are canceled); the next call starts it again. */
export const disposeUploads = (): void => manager.dispose();
/** The upload manager (get, configure, dispose). */
export const uploadManager = manager;
/** Shortcut: `upload(file, opts)` is `uploads().upload(file, opts)`. */
export const upload = (file: Blob | File, opts?: UploadOptions): UploadTask => manager.get().upload(file, opts);
