// simulatedFetcher(): a fetcher for the OfflineManager that serves Blobs you make in the page (a canvas-recorded clip, a
// synthesized WAV) as if they came over a network: in chunks, at a set speed, with Range requests answered by 206. For
// demos, tests and offline-first prototypes; a real app leaves `fetcher` unset (the platform fetch).
//
//   configureOffline({ fetcher: simulatedFetcher((url) => clips.get(url), { bytesPerSecond: 400_000 }) });

/** A fetch as the OfflineManager calls it: the URL, an abort signal and request headers (Range on a resume). */
export type OfflineFetcher = (url: string, init: { signal: AbortSignal; headers: Record<string, string> }) => Promise<Response>;

export interface SimulatedFetcherOptions {
  /** Speed of the fake network, bytes per second (default 500 000). */
  bytesPerSecond?: number | undefined;
  /** Bytes per chunk (default 64 KiB). */
  chunk?: number | undefined;
  /** Delay before the response starts, ms (default 120). */
  latency?: number | undefined;
  /** Answer Range requests with 206 (default true); false: always the whole file (a resume restarts). */
  ranges?: boolean | undefined;
  /** Fail after this many bytes of a response (to try error and retry). */
  failAfter?: number | undefined;
}

const wait = (ms: number, signal: AbortSignal): Promise<void> => new Promise((ok, no) => {
  if (signal.aborted) { no(signal.reason ?? new DOMException("Aborted", "AbortError")); return; }
  const id = setTimeout(() => { signal.removeEventListener("abort", stop); ok(); }, ms);
  const stop = (): void => { clearTimeout(id); no(signal.reason ?? new DOMException("Aborted", "AbortError")); };
  signal.addEventListener("abort", stop, { once: true });
});

/** A fetcher that streams `source(url)` (a Blob, or null: 404) in chunks at `bytesPerSecond`. */
export function simulatedFetcher(source: (url: string) => Blob | null | undefined | Promise<Blob | null | undefined>, o: SimulatedFetcherOptions = {}): OfflineFetcher {
  const rate = Math.max(1, o.bytesPerSecond ?? 500_000), size = Math.max(1, o.chunk ?? 65_536);
  return async (url, { signal, headers }) => {
    await wait(o.latency ?? 120, signal);
    const blob = await source(url);
    if (!blob) return new Response(null, { status: 404, statusText: "Not Found" });
    const all = blob.size;
    const m = o.ranges !== false ? /^bytes=(\d+)-(\d*)$/.exec(headers["Range"] ?? headers["range"] ?? "") : null;
    const start = m ? Number(m[1]) : 0, end = m && m[2] ? Math.min(Number(m[2]), all - 1) : all - 1;
    if (m && start >= all) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${all}` } });
    const part = blob.slice(start, end + 1);
    let at = 0, sent = 0;
    const body = new ReadableStream<Uint8Array>({
      async pull(ctl) {
        if (at >= part.size) { ctl.close(); return; }
        const n = Math.min(size, part.size - at);
        try { await wait((n / rate) * 1000, signal); } catch (e) { ctl.error(e); return; }
        if (o.failAfter != null && sent + n > o.failAfter) { ctl.error(new TypeError("Network connection lost")); return; }
        ctl.enqueue(new Uint8Array(await part.slice(at, at + n).arrayBuffer()));
        at += n; sent += n;
      },
    });
    const h: Record<string, string> = { "Content-Type": blob.type || "application/octet-stream", "Content-Length": String(part.size), "Accept-Ranges": o.ranges !== false ? "bytes" : "none" };
    if (m) h["Content-Range"] = `bytes ${start}-${end}/${all}`;
    return new Response(body, { status: m ? 206 : 200, headers: h });
  };
}
