// Live captions: partial and final cues from a WebSocket or an event-stream URL (through march/net, loaded on first
// use), an async iterable (a speech-to-text stream) or a callback feed, kept as 2–3 rolling lines.

/** One live caption message: partial text replaces itself until a final one commits the line. @tr Bir canlı altyazı iletisi. */
export interface LiveCue {
  text: string;
  /** The line is done (default true for a plain string). @tr Satır bitti. */
  final?: boolean | undefined;
  /** Same id: the same line (a partial grows into its final). @tr Aynı kimlik: aynı satır. */
  id?: string | number | undefined;
  speaker?: string | undefined;
  lang?: string | undefined;
}

/** Where live captions come from. @tr Canlı altyazının kaynağı. */
export type LiveFeed =
  | string
  | AsyncIterable<LiveCue | string>
  | ((push: (cue: LiveCue | string) => void) => void | (() => void));

/** A rolling line on screen. @tr Ekrandaki kayan satır. */
export interface LiveLine { key: number; id?: string | number | undefined; text: string; final: boolean; speaker?: string | undefined; lang?: string | undefined }

const asCue = (m: unknown): LiveCue | null => {
  if (typeof m === "string") return m.trim() ? { text: m, final: true } : null;
  if (!m || typeof m !== "object") return null;
  const o = m as Record<string, unknown>;
  const text = typeof o["text"] === "string" ? o["text"] : typeof o["transcript"] === "string" ? o["transcript"] : null;
  if (text == null) return null;
  const final = o["final"] ?? o["isFinal"] ?? o["is_final"];
  return {
    text, final: final === undefined ? true : !!final,
    id: typeof o["id"] === "string" || typeof o["id"] === "number" ? o["id"] : undefined,
    speaker: typeof o["speaker"] === "string" ? o["speaker"] : undefined,
    lang: typeof o["lang"] === "string" ? o["lang"] : undefined,
  };
};

let seq = 0;
/**
 * Fold one message into the rolling lines: a partial replaces the open partial (or the line with its id), a final
 * commits it; only the last `max` lines stay.
 * @tr Bir iletiyi kayan satırlara katar: ara metin açık satırı değiştirir, son metin satırı kapatır; son `max` satır kalır.
 */
export function rollLines(lines: readonly LiveLine[], msg: LiveCue | string, max = 3): LiveLine[] {
  const c = asCue(msg);
  if (!c) return lines as LiveLine[];
  const out = [...lines];
  const at = c.id != null ? out.findIndex((l) => l.id === c.id) : out.length && !out[out.length - 1]!.final ? out.length - 1 : -1;
  const line: LiveLine = { key: at >= 0 ? out[at]!.key : ++seq, id: c.id, text: c.text, final: c.final !== false, speaker: c.speaker, lang: c.lang };
  if (at >= 0) out[at] = line; else out.push(line);
  return out.slice(-Math.max(1, max));
}

/**
 * Connect a feed; `push` gets every message (already parsed from JSON when it came as text). Returns stop.
 * A URL starting with ws: / wss: is a WebSocket, anything else an event stream (`sse:/path` or an http(s) URL).
 * @tr Bir kaynağa bağlanır; `push` her iletiyi alır. Durdurma işlevini döndürür.
 */
export function connectLive(feed: LiveFeed, push: (m: LiveCue | string) => void, onError?: (e: unknown) => void): () => void {
  let stop: () => void = () => {};
  let gone = false;
  const take = (m: unknown): void => { if (!gone) { const c = asCue(m); if (c) push(c); } };
  if (typeof feed === "string") {
    const ws = /^wss?:/.test(feed);
    import("../../../net/index.ts").then(({ net }) => {
      if (gone) return;
      const tr = net.transports.get(ws ? "ws" : "sse");
      if (!tr?.stream) throw new Error("no stream transport");
      stop = tr.stream(ws ? feed : feed.replace(/^sse:/, ""), take, { onError: (e) => onError?.(e) });
    }).catch((e) => onError?.(e));
  } else if (typeof feed === "function") {
    const r = feed((m) => take(m));
    if (typeof r === "function") stop = r;
  } else if (feed && typeof (feed as AsyncIterable<unknown>)[Symbol.asyncIterator] === "function") {
    const it = (feed as AsyncIterable<LiveCue | string>)[Symbol.asyncIterator]();
    stop = () => { void it.return?.(); };
    void (async () => {
      try { for (;;) { const r = await it.next(); if (r.done || gone) break; take(r.value); } } catch (e) { if (!gone) onError?.(e); }
    })();
  }
  return () => { gone = true; stop(); };
}
