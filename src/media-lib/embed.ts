// march/media-lib/embed: video links → privacy-friendly player addresses with fixed origins.
//
//   parseEmbed("https://youtu.be/aqz-KE-bpKQ?t=1m30s")  → { provider: "youtube", id: "aqz-KE-bpKQ", start: 90, kind: "video" }
//   embedUrl(info, { autoplay: true })                  → "https://www.youtube-nocookie.com/embed/aqz-KE-bpKQ?start=90&autoplay=1&…"
//   EMBED_ORIGINS                                       → the frame-src origins an app's CSP needs for the built-in providers
//   registerEmbedProvider({ id, label, origin, match, embedUrl })   other providers, added by the app
//
// Every id is validated strictly; a player address always starts with its provider's fixed origin (embedUrl returns
// null otherwise), so user input never chooses where a frame points.
import { merr } from "../core/err.ts";

/** The built-in providers; apps add others with registerEmbedProvider. */
export type EmbedProviderId = "youtube" | "vimeo" | (string & {});
/** A single video, a vertical short, or a playlist. */
export type EmbedKind = "video" | "short" | "playlist";

/** What a link points to. */
export interface EmbedInfo {
  provider: EmbedProviderId;
  /** The video id (a playlist: the list id). */
  id: string;
  /** Start position in seconds. */
  start?: number | undefined;
  /** The playlist the video plays in. */
  list?: string | undefined;
  /** Private-link hash (a Vimeo unlisted video's `h`). */
  hash?: string | undefined;
  kind: EmbedKind;
}

/** Player options; every one is optional. */
export interface EmbedOptions {
  /** Start playing at once (call it after a user's click: browsers block autoplay with sound otherwise). */
  autoplay?: boolean | undefined;
  /** The provider's privacy mode (no-cookie host, do-not-track). Default true. */
  privacy?: boolean | undefined;
  /** Show captions by default. */
  captions?: boolean | undefined;
  /** Interface and caption language ("tr", "en"…). */
  lang?: string | undefined;
  loop?: boolean | undefined;
  muted?: boolean | undefined;
  /** Start position in seconds (overrides the link's own). */
  start?: number | undefined;
}

/** A provider: how its links are read and its player addressed. */
export interface EmbedProvider {
  id: string;
  /** The name shown to people ("where the video is from"). */
  label: string;
  /** The player's fixed origin ("https://player.example.com"): every embedUrl must start with it. */
  origin: string;
  /** Reads a link; null when it is not this provider's. */
  match(url: URL): Omit<EmbedInfo, "provider"> | null;
  /** The player address (must be on `origin`). */
  embedUrl(info: EmbedInfo, opts: EmbedOptions): string;
  /** The video's page on the provider's site (the "open in a new tab" fallback). */
  pageUrl?(info: EmbedInfo): string;
  /** The provider's privacy policy. */
  privacy?: string | undefined;
  /** The provider's still image of the video (loaded only after consent). */
  thumbnail?(info: EmbedInfo): string | null;
  /** Origins the player may need besides `origin` (e.g. the plain host when privacy is off). */
  origins?: readonly string[] | undefined;
}

const YT_ID = /^[A-Za-z0-9_-]{11}$/;
const YT_LIST = /^[A-Za-z0-9_-]{10,64}$/;
const VIMEO_ID = /^\d{3,12}$/;
const VIMEO_HASH = /^[0-9a-f]{6,32}$/i;

/** "1h2m3s", "1m30s", "90s", "90" → seconds (undefined when it is not a time). */
export function parseTime(v: string | null | undefined): number | undefined {
  if (!v) return undefined;
  const s = v.trim().toLowerCase();
  if (/^\d+(\.\d+)?$/.test(s)) return Math.floor(Number(s));
  const m = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/.exec(s);
  if (!m || (!m[1] && !m[2] && !m[3])) return undefined;
  return Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0);
}

const hashTime = (u: URL): number | undefined => {
  const m = /(?:^#|&)t=([^&]+)/.exec(u.hash);
  return m ? parseTime(m[1]) : undefined;
};
const query = (o: Record<string, string | number | boolean | undefined | null>): string => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(o)) if (v != null && v !== false && v !== "") p.set(k, v === true ? "1" : String(v));
  const s = p.toString();
  return s ? `?${s}` : "";
};
const startOf = (info: EmbedInfo, o: EmbedOptions): number | undefined => {
  const s = o.start ?? info.start;
  return s != null && Number.isFinite(s) && s > 0 ? Math.floor(s) : undefined;
};

const youtube: EmbedProvider = {
  id: "youtube",
  label: "YouTube",
  origin: "https://www.youtube-nocookie.com",
  origins: ["https://www.youtube.com"],
  privacy: "https://policies.google.com/privacy",
  match(u) {
    const host = u.hostname.toLowerCase().replace(/^(www|m|music)\./, "");
    const start = parseTime(u.searchParams.get("t")) ?? parseTime(u.searchParams.get("start")) ?? hashTime(u);
    const listRaw = u.searchParams.get("list");
    const list = listRaw && YT_LIST.test(listRaw) ? listRaw : undefined;
    const parts = u.pathname.split("/").filter(Boolean);
    const video = (id: string | undefined, kind: EmbedKind = "video"): Omit<EmbedInfo, "provider"> | null =>
      (id && YT_ID.test(id) ? { id, kind, ...(start ? { start } : {}), ...(list ? { list } : {}) } : null);
    if (host === "youtu.be") return parts.length === 1 ? video(parts[0]) : null;
    if (host !== "youtube.com" && host !== "youtube-nocookie.com") return null;
    const [first, second] = parts;
    if (first === "watch" && parts.length === 1) return video(u.searchParams.get("v") ?? undefined);
    if (first === "playlist" || (first === "embed" && second === "videoseries")) return list ? { id: list, list, kind: "playlist" } : null;
    if (first === "shorts" && parts.length === 2) return video(second, "short");
    if ((first === "embed" || first === "live" || first === "v" || first === "e") && parts.length === 2) return video(second);
    return null;
  },
  embedUrl(info, o) {
    const host = o.privacy === false ? "https://www.youtube.com" : this.origin;
    const playlist = info.kind === "playlist";
    const path = playlist ? "videoseries" : info.id;
    return `${host}/embed/${path}${query({
      list: playlist ? info.id : info.list,
      start: playlist ? undefined : startOf(info, o),
      autoplay: !!o.autoplay, mute: !!o.muted,
      loop: !!o.loop, playlist: o.loop && !playlist && !info.list ? info.id : undefined,
      cc_load_policy: !!o.captions, cc_lang_pref: o.captions ? o.lang : undefined, hl: o.lang,
      rel: 0, playsinline: 1,
    })}`;
  },
  pageUrl(info) {
    if (info.kind === "playlist") return `https://www.youtube.com/playlist?list=${info.id}`;
    if (info.kind === "short") return `https://www.youtube.com/shorts/${info.id}`;
    return `https://www.youtube.com/watch${query({ v: info.id, list: info.list, t: info.start ? `${info.start}s` : undefined })}`;
  },
  thumbnail: (info) => (info.kind === "playlist" ? null : `https://i.ytimg.com/vi/${info.id}/hqdefault.jpg`),
};

const vimeo: EmbedProvider = {
  id: "vimeo",
  label: "Vimeo",
  origin: "https://player.vimeo.com",
  privacy: "https://vimeo.com/privacy",
  match(u) {
    const host = u.hostname.toLowerCase().replace(/^www\./, "");
    const parts = u.pathname.split("/").filter(Boolean);
    const start = parseTime(u.searchParams.get("t")) ?? hashTime(u);
    let id: string | undefined, hash: string | undefined = u.searchParams.get("h") ?? undefined;
    if (host === "player.vimeo.com") { if (parts[0] === "video" && parts.length === 2) id = parts[1]; }
    else if (host === "vimeo.com") {
      // /123, /123/<hash>, /channels/x/123, /groups/x/videos/123, /album/x/video/123, /showcase/x/video/123
      const i = parts.findIndex((p) => VIMEO_ID.test(p));
      const before = parts.slice(0, Math.max(i, 0)).join("/");
      if (i === 0) { id = parts[0]; if (parts.length === 2) hash = parts[1]; else if (parts.length > 2) id = undefined; }
      else if (i > 0 && /^(channels\/[\w-]+|groups\/[\w-]+\/videos|album\/\d+\/video|showcase\/\d+\/video)$/.test(before) && i === parts.length - 1) id = parts[i];
    }
    if (!id || !VIMEO_ID.test(id)) return null;
    if (hash !== undefined && !VIMEO_HASH.test(hash)) return null;
    return { id, kind: "video", ...(start ? { start } : {}), ...(hash ? { hash } : {}) };
  },
  embedUrl(info, o) {
    const s = startOf(info, o);
    return `${this.origin}/video/${info.id}${query({
      h: info.hash, dnt: o.privacy !== false, autoplay: !!o.autoplay, muted: !!o.muted, loop: !!o.loop,
      texttrack: o.captions ? o.lang ?? true : undefined,
    })}${s ? `#t=${s}s` : ""}`;
  },
  pageUrl: (info) => `https://vimeo.com/${info.id}${info.hash ? `/${info.hash}` : ""}${info.start ? `#t=${info.start}s` : ""}`,
};

const BUILT_IN = new Map<string, EmbedProvider>([["youtube", youtube], ["vimeo", vimeo]]);
const added = new Map<string, EmbedProvider>();

/** The frame-src origins the built-in providers need in privacy mode (add them to the app's Content-Security-Policy). */
export const EMBED_ORIGINS: readonly string[] = Object.freeze([youtube.origin, vimeo.origin]);

/** Every origin a frame may point to: built-in privacy hosts plus the registered providers' (and their extra origins when `all`). */
export function embedOrigins(all = false): string[] {
  const out = new Set<string>();
  for (const p of [...BUILT_IN.values(), ...added.values()]) { out.add(p.origin); if (all) for (const o of p.origins ?? []) out.add(o); }
  return [...out];
}

/** Add a provider (an app's own player host). Returns a function that removes it. The built-in ids cannot be replaced. */
export function registerEmbedProvider(p: EmbedProvider): () => void {
  if (BUILT_IN.has(p.id)) throw merr("M3110", globalThis.__MARCH_DEV__ !== false && `embed provider "${p.id}" is built in and cannot be replaced. Fix: register your provider under its own id`);
  const o = new URL(p.origin);
  if (o.protocol !== "https:" || o.origin !== p.origin) throw merr("M3111", globalThis.__MARCH_DEV__ !== false && `embed provider origin "${p.origin}" is not an https origin. Fix: pass the origin alone, with https: and no path: "https://player.example.com"`);
  added.set(p.id, p);
  return () => { if (added.get(p.id) === p) added.delete(p.id); };
}

/** The provider of an id (built-in or registered), or undefined. */
export const embedProvider = (id: string): EmbedProvider | undefined => BUILT_IN.get(id) ?? added.get(id);

/** Read a video link (any common YouTube / Vimeo form, or a registered provider's). Null when it is not one. */
export function parseEmbed(url: string | URL | null | undefined): EmbedInfo | null {
  if (!url) return null;
  let u: URL;
  try {
    const s = String(url).trim();
    u = new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(s) ? s : `https://${s.replace(/^\/\//, "")}`);
  } catch { return null; }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  for (const p of [...BUILT_IN.values(), ...added.values()]) {
    let r: Omit<EmbedInfo, "provider"> | null = null;
    try { r = p.match(u); } catch { r = null; }
    if (r) return { provider: p.id, ...r };
  }
  return null;
}

/** The player address of a link, always on the provider's fixed origin; null when the provider is unknown or strays. */
export function embedUrl(info: EmbedInfo | null | undefined, opts: EmbedOptions = {}): string | null {
  const p = info && embedProvider(info.provider);
  if (!p || !info) return null;
  let s: string;
  try { s = p.embedUrl(info, opts); } catch { return null; }
  try {
    const o = new URL(s).origin;
    return o === p.origin || (p.origins ?? []).includes(o) ? s : null;
  } catch { return null; }
}

/** The video's page on the provider's site (opened in a new tab as the fallback), or null. */
export function embedPageUrl(info: EmbedInfo | null | undefined): string | null {
  const p = info && embedProvider(info.provider);
  if (!p?.pageUrl || !info) return null;
  try { const u = new URL(p.pageUrl(info)); return u.protocol === "https:" ? u.href : null; } catch { return null; }
}
