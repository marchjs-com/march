// The service-worker side of the OfflineManager (march/managers/offline/sw): answers requests for saved media from
// the Cache API, Range requests included, so a <video> or <audio> seeks while offline. It imports nothing else of March
// (a worker stays small).
//
//   // sw.js (the app's own worker)
//   import { offlineMediaHandler } from "march/managers/offline/sw";
//   self.addEventListener("fetch", (event) => { if (offlineMediaHandler(event)) return; /* the app's other routes */ });

/** The cache the OfflineManager stores media in (keep it equal to `configureOffline({ cacheName })`). */
export const OFFLINE_CACHE = "march-offline-media";

/** What offlineMediaHandler() looks at. */
export interface OfflineMediaHandlerOptions {
  /** Cache name (default "march-offline-media"). */
  cacheName?: string | undefined;
  /** Which requests it answers: default GET requests for video / audio or with a Range header. */
  match?: ((request: Request) => boolean) | undefined;
}

interface FetchEventLike { request: Request; respondWith(r: Response | Promise<Response>): void }

const media = (r: Request): boolean => r.method === "GET" && (r.headers.has("range") || r.destination === "video" || r.destination === "audio");

/**
 * A slice of a full response for a `Range: bytes=…` header: 206 with Content-Range, 416 when the range is outside,
 * the full response when there is no (or an unreadable) range.
 */
export async function rangeResponse(full: Response, range: string | null | undefined): Promise<Response> {
  const m = range ? /^bytes=(\d*)-(\d*)$/.exec(range.trim()) : null;
  if (!m || (m[1] === "" && m[2] === "")) return full;
  const blob = await full.blob();
  const size = blob.size;
  let start: number, end: number;
  if (m[1] === "") { start = Math.max(0, size - Number(m[2])); end = size - 1; } // the last n bytes
  else { start = Number(m[1]); end = m[2] === "" ? size - 1 : Math.min(Number(m[2]), size - 1); }
  const type = full.headers.get("content-type") ?? blob.type ?? "";
  if (start >= size || start > end) return new Response(null, { status: 416, statusText: "Range Not Satisfiable", headers: { "Content-Range": `bytes */${size}` } });
  const part = blob.slice(start, end + 1, type);
  return new Response(part, {
    status: 206, statusText: "Partial Content",
    headers: { "Content-Type": type, "Content-Length": String(part.size), "Content-Range": `bytes ${start}-${end}/${size}`, "Accept-Ranges": "bytes" },
  });
}

/** The saved response for a request (sliced to its Range), or null when the media is not saved. */
export async function offlineResponse(request: Request, cacheName: string = OFFLINE_CACHE): Promise<Response | null> {
  const c = (globalThis as { caches?: CacheStorage }).caches;
  if (!c) return null;
  const cache = await c.open(cacheName);
  const hit = await cache.match(request.url, { ignoreVary: true, ignoreSearch: false });
  return hit ? rangeResponse(hit, request.headers.get("range")) : null;
}

/**
 * Call it from the worker's fetch listener: for media requests it answers from the offline cache (a Range request gets a
 * 206 slice) or, when the file is not saved, from the network. Returns true when it took the request.
 */
export function offlineMediaHandler(event: FetchEventLike, opts: OfflineMediaHandlerOptions = {}): boolean {
  const req = event.request;
  if (!(opts.match ?? media)(req)) return false;
  event.respondWith(offlineResponse(req, opts.cacheName).then((r) => r ?? fetch(req)));
  return true;
}
