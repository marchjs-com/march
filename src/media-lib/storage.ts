// march/media-lib/storage — where media goes when it leaves the browser: S3-compatible storage through URLs the app's
// server signs (the browser never holds a secret key), an in-memory store for demos and tests, and CDN URLs with image
// transforms. Every adapter is a StorageAdapter (types.ts): put with progress and abort, get, delete, list, signedUrl.
//
//   import { presignedAdapter, memoryAdapter, cdnUrl } from "march/media-lib/storage";
//   const s3 = presignedAdapter({
//     sign: (key, req) => api.post("/media/sign", { key, ...req }),          // → { url, headers? }
//     createMultipart: (key, o) => api.post("/media/multipart", { key, ...o }), // → { uploadId }
//     complete: (key, o) => api.post("/media/complete", { key, ...o }),
//     publicBase: "https://cdn.example.com",
//   });
//   await s3.put("photos/a.webp", blob, { onProgress: ({ loaded, total }) => …, signal });
//   cdnUrl("https://cdn.example.com", "photos/a.webp", { w: 640, format: "avif" })
//
// Upload progress comes from XMLHttpRequest.upload.onprogress (fetch cannot report the bytes it sends).
import type { StorageAdapter, PutOptions, StoredObject, TransferProgress, MultipartState } from "./types.ts";

export type { StorageAdapter, PutOptions, StoredObject, TransferProgress, MultipartState } from "./types.ts";

/** What the app's server is asked to sign. */
export interface SignRequest {
  method: "GET" | "PUT" | "DELETE";
  contentType?: string | undefined;
  /** Multipart: the part number (1-based) and the upload it belongs to. */
  part?: number | undefined;
  uploadId?: string | undefined;
  /** Seconds the URL should stay valid. */
  expires?: number | undefined;
}
/** A signed request: the URL and the headers the signature covers. */
export interface SignedRequest { url: string; headers?: Record<string, string> | undefined }

export interface PresignedOptions {
  /** Adapter name (default "s3"). */
  name?: string | undefined;
  /** Signs one request on the app's server. */
  sign(key: string, req: SignRequest): Promise<SignedRequest>;
  /** Lists the objects under a prefix (the server reads the bucket). */
  list?: ((prefix: string) => Promise<StoredObject[]>) | undefined;
  /** Deletes an object on the server (default: a signed DELETE request). */
  remove?: ((key: string) => Promise<void>) | undefined;
  /** Public / CDN origin of the bucket: publicUrl() and the `url` of stored objects. */
  publicBase?: string | undefined;
  /** Multipart: starts an upload, returns its id. Without it every file goes up in one PUT. */
  createMultipart?: ((key: string, o: { contentType?: string | undefined; metadata?: Record<string, string> | undefined }) => Promise<{ uploadId: string }>) | undefined;
  /** Multipart: signs one part (default: `sign(key, { method: "PUT", part, uploadId })`). */
  signPart?: ((key: string, o: { uploadId: string; part: number; contentType?: string | undefined }) => Promise<SignedRequest>) | undefined;
  /** Multipart: joins the parts (the ETags the bucket answered with). */
  complete?: ((key: string, o: { uploadId: string; parts: { part: number; etag?: string | undefined }[] }) => Promise<unknown>) | undefined;
  /** Multipart: drops an unfinished upload (cancel). */
  abortMultipart?: ((key: string, o: { uploadId: string }) => Promise<unknown>) | undefined;
  /** Files from this size go up in parts (default 8 MB, when createMultipart is given). */
  multipartFrom?: number | undefined;
  /** Bytes per part (default 8 MB; S3 needs at least 5 MB except for the last part). */
  partSize?: number | undefined;
}

const MB = 1024 * 1024;
const abortError = (): Error => { const e = new Error("Aborted"); e.name = "AbortError"; return e; };

/** One HTTP request with upload / download progress and abort: XMLHttpRequest where it exists, fetch otherwise. */
export function send(method: string, url: string, o: {
  body?: Blob | null | undefined; headers?: Record<string, string> | undefined; signal?: AbortSignal | undefined;
  onUpload?: ((p: TransferProgress) => void) | undefined; onDownload?: ((p: TransferProgress) => void) | undefined; blob?: boolean | undefined;
} = {}): Promise<{ status: number; header(name: string): string | null; body: Blob | null }> {
  if (o.signal?.aborted) return Promise.reject(abortError());
  const X = (globalThis as { XMLHttpRequest?: typeof XMLHttpRequest }).XMLHttpRequest;
  if (!X) {
    return fetch(url, { method, body: o.body ?? null, headers: o.headers ?? {}, signal: o.signal ?? null }).then(async (r) => {
      const size = o.body?.size ?? 0;
      if (size) o.onUpload?.({ loaded: size, total: size });
      const body = o.blob ? await r.blob() : null;
      if (body) o.onDownload?.({ loaded: body.size, total: body.size });
      return { status: r.status, header: (n: string) => r.headers.get(n), body };
    });
  }
  return new Promise((resolve, reject) => {
    const x = new X();
    x.open(method, url);
    for (const [k, v] of Object.entries(o.headers ?? {})) x.setRequestHeader(k, v);
    if (o.blob) x.responseType = "blob";
    const off = (): void => o.signal?.removeEventListener("abort", stop);
    const stop = (): void => x.abort();
    o.signal?.addEventListener("abort", stop, { once: true });
    if (o.onUpload) x.upload.onprogress = (e) => o.onUpload!({ loaded: e.loaded, total: e.lengthComputable ? e.total : o.body?.size ?? e.loaded });
    if (o.onDownload) x.onprogress = (e) => o.onDownload!({ loaded: e.loaded, total: e.lengthComputable ? e.total : 0 });
    x.onload = () => { off(); resolve({ status: x.status, header: (n) => x.getResponseHeader(n), body: o.blob ? (x.response as Blob) : null }); };
    x.onerror = () => { off(); reject(new Error(`Network error (${method} ${url.split("?")[0]})`)); };
    x.onabort = () => { off(); reject(abortError()); };
    x.send(o.body ?? null);
  });
}

const ok = (r: { status: number }, what: string): void => { if (r.status < 200 || r.status >= 300) throw new Error(`${what} failed (HTTP ${r.status})`); };

/** S3-compatible storage through presigned URLs: the app's server signs each request; the browser sends the bytes. */
export function presignedAdapter(o: PresignedOptions): StorageAdapter {
  const partSize = o.partSize ?? 8 * MB, from = o.multipartFrom ?? 8 * MB;
  const urlOf = (key: string): string | undefined => (o.publicBase ? cdnUrl(o.publicBase, key) : undefined);
  const signPart = (key: string, uploadId: string, part: number, contentType?: string): Promise<SignedRequest> =>
    o.signPart ? o.signPart(key, { uploadId, part, contentType }) : o.sign(key, { method: "PUT", part, uploadId, contentType });

  async function multipart(key: string, body: Blob, p: PutOptions): Promise<void> {
    const size = p.partSize ?? partSize;
    const state: MultipartState = p.resume && p.resume.partSize === size
      ? { ...p.resume, parts: [...p.resume.parts] }
      : { uploadId: (await o.createMultipart!(key, { contentType: p.contentType, metadata: p.metadata })).uploadId, partSize: size, parts: [] };
    const count = Math.ceil(body.size / size), done = new Set(state.parts.map((x) => x.part));
    let base = 0;
    for (let n = 1; n <= count; n++) if (done.has(n)) base += Math.min(size, body.size - (n - 1) * size);
    p.onProgress?.({ loaded: base, total: body.size });
    for (let n = 1; n <= count; n++) {
      if (done.has(n)) continue;
      const chunk = body.slice((n - 1) * size, Math.min(body.size, n * size));
      const s = await signPart(key, state.uploadId, n, p.contentType);
      const r = await send("PUT", s.url, { body: chunk, headers: s.headers, signal: p.signal, onUpload: (e) => p.onProgress?.({ loaded: base + Math.min(e.loaded, chunk.size), total: body.size }) });
      ok(r, `Part ${n}`);
      base += chunk.size;
      state.parts.push({ part: n, etag: r.header("ETag") ?? undefined });
      p.onPart?.({ ...state, parts: [...state.parts] });
    }
    await o.complete?.(key, { uploadId: state.uploadId, parts: [...state.parts].sort((a, b) => a.part - b.part) });
  }

  return {
    name: o.name ?? "s3",
    async put(key, body, p = {}) {
      const contentType = p.contentType ?? (body.type || "application/octet-stream");
      const opts = { ...p, contentType };
      if (o.createMultipart && (p.resume || body.size >= from)) await multipart(key, body, opts);
      else {
        const s = await o.sign(key, { method: "PUT", contentType });
        const r = await send("PUT", s.url, { body, headers: { "Content-Type": contentType, ...s.headers }, signal: p.signal, onUpload: p.onProgress });
        ok(r, "Upload");
        p.onProgress?.({ loaded: body.size, total: body.size });
      }
      return { key, size: body.size, type: contentType, updated: Date.now(), url: urlOf(key) };
    },
    async get(key, p = {}) {
      const s = await o.sign(key, { method: "GET" });
      const r = await send("GET", s.url, { headers: s.headers, signal: p.signal, onDownload: p.onProgress, blob: true });
      ok(r, "Download");
      return r.body ?? new Blob([]);
    },
    async delete(key) {
      if (o.remove) return o.remove(key);
      const s = await o.sign(key, { method: "DELETE" });
      ok(await send("DELETE", s.url, { headers: s.headers }), "Delete");
    },
    async list(prefix = "") {
      if (!o.list) throw new Error("presignedAdapter: give a `list(prefix)` function to list objects");
      return o.list(prefix);
    },
    async signedUrl(key, p = {}) { return (await o.sign(key, { method: p.method ?? "GET", contentType: p.contentType, expires: p.expires })).url; },
    ...(o.publicBase ? { publicUrl: (key: string, transforms?: Record<string, string | number>) => cdnUrl(o.publicBase!, key, transforms) } : {}),
  };
}

export interface MemoryAdapterOptions {
  /** Adapter name (default "memory"). */
  name?: string | undefined;
  /** Simulated bytes per second (default 4 MB/s); 0 or Infinity: at once. */
  speed?: number | undefined;
  /** Simulated delay before each request, ms (default 30). */
  latency?: number | undefined;
  /** Makes a request fail: `(key, attempt) => true` (tests, retry demos). */
  fail?: ((key: string, attempt: number) => boolean) | undefined;
  /** Base of publicUrl() (default "memory://media"). */
  publicBase?: string | undefined;
}
/** A memory adapter's own extras: what it holds. */
export interface MemoryAdapter extends StorageAdapter { objects(): Map<string, { blob: Blob; type: string; updated: number }> }

/** Storage in memory with simulated latency and speed (progress, abort, multipart): demos and tests. */
export function memoryAdapter(o: MemoryAdapterOptions = {}): MemoryAdapter {
  const objects = new Map<string, { blob: Blob; type: string; updated: number }>();
  const tries = new Map<string, number>();
  const multis = new Map<string, Blob[]>();
  const speed = o.speed ?? 4 * MB, latency = o.latency ?? 30, base = o.publicBase ?? "memory://media";
  let seq = 0;
  // waits ms, or rejects at once when the signal aborts
  const wait = (ms: number, signal?: AbortSignal): Promise<void> => new Promise((res, rej) => {
    if (signal?.aborted) { rej(abortError()); return; }
    const id = setTimeout(() => { signal?.removeEventListener("abort", stop); res(); }, ms);
    const stop = (): void => { clearTimeout(id); rej(abortError()); };
    signal?.addEventListener("abort", stop, { once: true });
  });
  // sends `bytes` at the simulated speed in small steps, reporting each
  const transfer = async (bytes: number, report: (loaded: number) => void, signal?: AbortSignal): Promise<void> => {
    await wait(latency, signal);
    if (!speed || speed === Infinity) { report(bytes); return; }
    const step = Math.max(16 * 1024, Math.round(speed / 20));
    for (let sent = 0; sent < bytes;) {
      const n = Math.min(step, bytes - sent);
      await wait((n / speed) * 1000, signal);
      sent += n;
      report(sent);
    }
    if (!bytes) report(0);
  };
  const failing = (key: string): boolean => { const n = (tries.get(key) ?? 0) + 1; tries.set(key, n); return !!o.fail?.(key, n); };
  return {
    name: o.name ?? "memory",
    objects: () => objects,
    async put(key, body, p = {}) {
      const type = p.contentType ?? (body.type || "application/octet-stream");
      const size = p.partSize && (p.resume || body.size > p.partSize) ? p.partSize : 0;
      if (!size) {
        await transfer(body.size, (loaded) => p.onProgress?.({ loaded, total: body.size }), p.signal);
        if (failing(key)) throw new Error(`Upload of ${key} failed (simulated)`);
      } else {
        // multipart: parts are kept per upload id, so a resumed upload sends only the parts still missing
        const state: MultipartState = p.resume ? { ...p.resume, parts: [...p.resume.parts] } : { uploadId: `mem-${++seq}`, partSize: size, parts: [] };
        const store = multis.get(state.uploadId) ?? [];
        multis.set(state.uploadId, store);
        const count = Math.ceil(body.size / size), done = new Set(state.parts.map((x) => x.part));
        let sent = 0;
        for (const n of done) sent += Math.min(size, body.size - (n - 1) * size);
        p.onProgress?.({ loaded: sent, total: body.size });
        for (let n = 1; n <= count; n++) {
          if (done.has(n)) continue;
          const chunk = body.slice((n - 1) * size, Math.min(body.size, n * size)), at = sent;
          await transfer(chunk.size, (l) => p.onProgress?.({ loaded: at + l, total: body.size }), p.signal);
          if (failing(`${key}#${n}`)) throw new Error(`Part ${n} of ${key} failed (simulated)`);
          store[n - 1] = chunk;
          sent += chunk.size;
          state.parts.push({ part: n, etag: `"${state.uploadId}-${n}"` });
          p.onPart?.({ ...state, parts: [...state.parts] });
        }
        multis.delete(state.uploadId);
        body = new Blob(store, { type });
      }
      const now = Date.now();
      objects.set(key, { blob: body, type, updated: now });
      return { key, size: body.size, type, updated: now, url: cdnUrl(base, key) };
    },
    async get(key, p = {}) {
      const obj = objects.get(key);
      if (!obj) { await wait(latency, p.signal); throw new Error(`Not found: ${key}`); }
      await transfer(obj.blob.size, (loaded) => p.onProgress?.({ loaded, total: obj.blob.size }), p.signal);
      return obj.blob;
    },
    async delete(key) { await wait(latency); objects.delete(key); },
    async list(prefix = "") {
      await wait(latency);
      return [...objects].filter(([k]) => k.startsWith(prefix)).sort(([a], [b]) => (a < b ? -1 : 1))
        .map(([key, v]) => ({ key, size: v.blob.size, type: v.type, updated: v.updated, url: cdnUrl(base, key) }));
    },
    async signedUrl(key) { return cdnUrl(base, key, { sig: "memory" }); },
    publicUrl: (key, transforms) => cdnUrl(base, key, transforms),
  };
}

/**
 * The URL of a key on a CDN or bucket, with image transforms as query parameters: `cdnUrl(base, "a/b c.jpg", { w: 640,
 * format: "webp" })` → "https://cdn…/a/b%20c.jpg?format=webp&w=640". Each path segment is encoded; empty, "." and ".."
 * segments are dropped (a key never climbs out of the base); transforms are sorted (stable cache keys), empty ones skipped.
 */
export function cdnUrl(base: string, key: string, transforms?: Record<string, string | number | boolean | null | undefined>): string {
  const path = key.split("/").filter((s) => s && s !== "." && s !== "..").map(encodeURIComponent).join("/");
  const q = new URLSearchParams();
  for (const k of Object.keys(transforms ?? {}).sort()) {
    const v = transforms![k];
    if (v == null || v === "" || v === false) continue;
    q.append(k, v === true ? "1" : String(v));
  }
  const s = q.toString();
  return `${base.replace(/\/+$/, "")}/${path}${s ? `?${s}` : ""}`;
}
