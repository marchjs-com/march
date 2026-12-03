// Load a caption file by URL into a CueTrack: the bytes come through march/net (loaded on first use), the charset and
// the format are detected by march/captions. One request per URL (cached for the page).
import { parseCaptions } from "./index.ts";
import type { CueTrack } from "./model.ts";

const cache = new Map<string, Promise<CueTrack>>();

/**
 * The track at `src` (one request per URL; a failure is forgotten so a later call retries).
 * @tr `src` adresindeki parça (adres başına tek istek; hata unutulur, sonraki çağrı yeniden dener).
 */
export function loadCaptions(src: string, lang?: string): Promise<CueTrack> {
  let p = cache.get(src);
  if (!p) {
    p = import("../net/index.ts")
      .then(({ net }) => net.get<Blob | ArrayBuffer | string>(src, { responseType: "blob", report: false, category: "captions" }))
      .then((b) => (b && typeof (b as Blob).arrayBuffer === "function" ? (b as Blob).arrayBuffer() : typeof b === "string" || b instanceof ArrayBuffer ? b : String(b ?? "")))
      .then((bytes) => parseCaptions(bytes, { filename: src.split(/[?#]/)[0]!, ...(lang ? { lang } : {}) }))
      .then((tk) => { if (lang) tk.lang ??= lang; return tk; });
    p.catch(() => cache.delete(src));
    cache.set(src, p);
  }
  return p;
}

/** Old name of loadCaptions. @tr loadCaptions'ın eski adı. */
export const loadCaptionTrack = loadCaptions;
