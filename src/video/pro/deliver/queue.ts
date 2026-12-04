// Export queue (march/video/pro/deliver/queue): render jobs with add / cancel / retry / reorder / clear-done, run one
// at a time by default through an injected `run(job, signal, onProgress)`, ETA from a moving average of the progress
// rate, a tiny subscribe API and a persistence hook. No DOM; the app wires `run` to `exportSequence`.
//
// Pseudocode (semantic-map vocabulary):
//   STATE jobs (queued → running → done | failed | canceled; retry → queued)
//   DERIVE next job (first queued, while running < concurrency)
//   DERIVE eta (remaining progress / moving-average rate)
//   EMIT change (subscribers get the job list)
//   STORE db (persist hook: save on every change, load at start; running jobs come back queued)
import type { Preset } from "./presets.ts";

export type JobStatus = "queued" | "running" | "done" | "failed" | "canceled";

export interface ExportJob<R = unknown> {
  id: string;
  name: string;
  sequenceId: string;
  preset: Preset;
  /** Seconds in the sequence; the whole sequence when missing. */
  range?: { from: number; to: number } | undefined;
  status: JobStatus;
  /** 0..1 */
  progress: number;
  /** Seconds left (null until there is a rate). */
  eta: number | null;
  error?: string | undefined;
  result?: R | undefined;
  /** ms timestamps. */
  startedAt?: number | undefined;
  finishedAt?: number | undefined;
}

export type NewJob = Pick<ExportJob, "name" | "sequenceId" | "preset"> & { id?: string | undefined; range?: ExportJob["range"] };

export interface QueueOptions<R> {
  run: (job: ExportJob<R>, signal: AbortSignal, onProgress: (fraction: number) => void) => Promise<R>;
  concurrency?: number | undefined;
  persist?: {
    load?: (() => readonly ExportJob<R>[] | null | undefined) | undefined;
    save?: ((jobs: readonly ExportJob<R>[]) => void) | undefined;
  } | undefined;
  /** Clock in ms (tests). */
  now?: (() => number) | undefined;
  /** Start jobs as soon as they are added (default true). */
  autoStart?: boolean | undefined;
  /** Weight of the newest rate sample in the moving average (default 0.3). */
  smoothing?: number | undefined;
}

export interface ExportQueue<R> {
  jobs(): readonly ExportJob<R>[];
  get(id: string): ExportJob<R> | undefined;
  add(job: NewJob): ExportJob<R>;
  cancel(id: string): void;
  retry(id: string): void;
  /** Moves a job to an index in the list (only queued jobs move). */
  reorder(id: string, toIndex: number): void;
  remove(id: string): void;
  /** Removes done and canceled jobs. */
  clearDone(): void;
  /** Starts queued jobs (when autoStart is off, or after pause). */
  start(): void;
  pause(): void;
  subscribe(fn: (jobs: readonly ExportJob<R>[]) => void): () => void;
  /** Resolves when nothing is running or queued (or the queue is paused with nothing running). */
  idle(): Promise<void>;
}

/** ETA in seconds from the remaining fraction and a rate (fraction per second). */
export const etaFrom = (progress: number, rate: number): number | null =>
  rate > 0 ? Math.max(0, (1 - Math.min(1, Math.max(0, progress))) / rate) : null;

/** Creates an export queue. */
export function createExportQueue<R = unknown>(o: QueueOptions<R>): ExportQueue<R> {
  const now = o.now ?? (() => Date.now());
  const conc = Math.max(1, Math.floor(o.concurrency ?? 1));
  const alpha = Math.min(1, Math.max(0.01, o.smoothing ?? 0.3));
  let list: ExportJob<R>[] = (o.persist?.load?.() ?? []).map((j) =>
    j.status === "running" ? { ...j, status: "queued" as const, progress: 0, eta: null } : { ...j });
  let paused = o.autoStart === false;
  let seq = 0;
  const subs = new Set<(jobs: readonly ExportJob<R>[]) => void>();
  const ctl = new Map<string, AbortController>();
  const rates = new Map<string, { t: number; p: number; rate: number }>();
  let waiters: (() => void)[] = [];

  const busy = () => list.some((j) => j.status === "running") || (!paused && list.some((j) => j.status === "queued"));
  const changed = () => {
    o.persist?.save?.(list);
    for (const fn of subs) fn(list);
    if (!busy()) { const w = waiters; waiters = []; for (const f of w) f(); }
  };
  const patch = (id: string, p: Partial<ExportJob<R>>) => {
    list = list.map((j) => (j.id === id ? { ...j, ...p } : j));
  };
  const find = (id: string) => list.find((j) => j.id === id);

  const pump = () => {
    if (paused) return;
    let running = list.filter((j) => j.status === "running").length;
    for (const j of list) {
      if (running >= conc) break;
      if (j.status !== "queued") continue;
      running++;
      launch(j.id);
    }
  };

  const launch = (id: string) => {
    const abort = new AbortController();
    ctl.set(id, abort);
    const t0 = now();
    rates.set(id, { t: t0, p: 0, rate: 0 });
    patch(id, { status: "running", progress: 0, eta: null, error: undefined, result: undefined, startedAt: t0, finishedAt: undefined });
    changed();
    const job = find(id) as ExportJob<R>;
    const onProgress = (f: number) => {
      if (abort.signal.aborted || find(id)?.status !== "running") return;
      const p = Math.min(1, Math.max(0, Number.isFinite(f) ? f : 0));
      const r = rates.get(id);
      const t = now();
      let eta: number | null = null;
      if (r) {
        const dt = (t - r.t) / 1000;
        if (dt > 0 && p > r.p) {
          const sample = (p - r.p) / dt;
          r.rate = r.rate ? r.rate + alpha * (sample - r.rate) : sample;
          r.t = t; r.p = p;
        }
        eta = etaFrom(p, r.rate);
      }
      patch(id, { progress: p, eta });
      changed();
    };
    let result: Promise<R>;
    try { result = Promise.resolve(o.run(job, abort.signal, onProgress)); } catch (e) { result = Promise.reject(e); }
    result.then(
      (r) => {
        if (abort.signal.aborted || find(id)?.status !== "running") return;
        patch(id, { status: "done", progress: 1, eta: 0, result: r, finishedAt: now() });
      },
      (e: unknown) => {
        if (abort.signal.aborted || find(id)?.status !== "running") return;
        patch(id, { status: "failed", eta: null, error: e instanceof Error ? e.message : String(e), finishedAt: now() });
      },
    ).finally(() => {
      if (ctl.get(id) === abort) { ctl.delete(id); rates.delete(id); }
      changed();
      pump();
    });
  };

  const q: ExportQueue<R> = {
    jobs: () => list,
    get: find,
    add(n) {
      const id = n.id && !find(n.id) ? n.id : `job${now().toString(36)}${(seq++).toString(36)}`;
      const job: ExportJob<R> = { id, name: n.name, sequenceId: n.sequenceId, preset: n.preset, range: n.range, status: "queued", progress: 0, eta: null };
      list = [...list, job];
      changed();
      pump();
      return find(id) as ExportJob<R>;
    },
    cancel(id) {
      const j = find(id);
      if (!j || (j.status !== "queued" && j.status !== "running")) return;
      ctl.get(id)?.abort();
      patch(id, { status: "canceled", eta: null, finishedAt: now() });
      changed();
      pump();
    },
    retry(id) {
      const j = find(id);
      if (!j || (j.status !== "failed" && j.status !== "canceled")) return;
      patch(id, { status: "queued", progress: 0, eta: null, error: undefined, result: undefined, startedAt: undefined, finishedAt: undefined });
      changed();
      pump();
    },
    reorder(id, toIndex) {
      const from = list.findIndex((j) => j.id === id);
      if (from < 0 || list[from]?.status !== "queued") return;
      const next = [...list];
      const [j] = next.splice(from, 1);
      next.splice(Math.max(0, Math.min(next.length, Math.floor(toIndex))), 0, j as ExportJob<R>);
      list = next;
      changed();
    },
    remove(id) {
      if (!find(id)) return;
      ctl.get(id)?.abort();
      list = list.filter((j) => j.id !== id);
      changed();
      pump();
    },
    clearDone() {
      const before = list.length;
      list = list.filter((j) => j.status !== "done" && j.status !== "canceled");
      if (list.length !== before) changed();
    },
    start() { paused = false; pump(); changed(); },
    pause() { paused = true; changed(); },
    subscribe(fn) { subs.add(fn); return () => { subs.delete(fn); }; },
    idle: () => (busy() ? new Promise<void>((r) => { waiters.push(r); }) : Promise.resolve()),
  };
  if (!paused) pump();
  return q;
}
