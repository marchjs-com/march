// march/av/podcast: podcast feeds without a DOMParser (runs in workers and node). RSS 2.0 + iTunes, Atom, and the
// Podcasting 2.0 namespace (chapters, transcripts, persons, funding, season / episode, soundbites, alternate
// enclosures), Podlove simple chapters, OPML subscription lists, and episodes as MediaItems for the players.
//
//   import { parseFeed, loadFeed, episodeItem, loadChapters, loadTranscript, parseOpml, writeOpml } from "march/av/podcast";
//   const feed = parseFeed(xmlText, "https://example.test/feed.xml");   // relative URLs resolve against the base
//   const feed = await loadFeed("/media/podcast.xml");                  // through march/net (mind CORS: proxy option)
//   feed.episodes[0].duration → 3723   episodeItem(feed.episodes[0], feed) → MediaItem for AudioPlayer / queue()
//   await loadChapters(ep) → Chapter[]   await loadTranscript(ep) → CueTrack | null (TranscriptView track)
//   parseOpml(text) → [{ url, title, category }]   writeOpml(feeds, { title }) → "<?xml …"
import { parseTime } from "./time.ts";
import type { Chapter, CueTrack } from "../captions/model.ts";
import type { MediaItem } from "./types.ts";

// ---------------------------------------------------------------- a small tolerant XML reader

/** An element of the tolerant XML reader: canonical name, attributes, children. @tr Hoşgörülü XML okuyucusunun bir öğesi. */
export interface XmlNode { name: string; attrs: Record<string, string>; children: (XmlNode | string)[] }

// namespace URIs → the prefix we read them by, whatever prefix the feed chose
const NS: Record<string, string> = {
  "http://www.itunes.com/dtds/podcast-1.0.dtd": "itunes",
  "https://podcastindex.org/namespace/1.0": "podcast",
  "https://github.com/podcastindex-org/podcast-namespace/blob/main/docs/1.0.md": "podcast",
  "http://purl.org/rss/1.0/modules/content/": "content",
  "http://www.w3.org/2005/atom": "atom",
  "http://search.yahoo.com/mrss/": "media",
  "http://podlove.org/simple-chapters": "psc",
  "http://purl.org/dc/elements/1.1/": "dc",
  "http://www.google.com/schemas/play-podcasts/1.0": "googleplay",
};
const ENT: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", hellip: "…", mdash: "—", ndash: "–", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", copy: "©", reg: "®", trade: "™", euro: "€" };
/** Decode XML / common HTML entities. @tr XML ve yaygın HTML varlıklarını çöz. */
export const decodeXml = (s: string): string => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
  if (e[0] === "#") { const n = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : m; }
  return ENT[e.toLowerCase()] ?? m;
});

/**
 * Read XML into a tree, forgiving broken feeds: unknown entities stay, an unclosed tag closes at its parent's end, a
 * stray closing tag is ignored, CDATA is text, comments / DOCTYPE / processing instructions are skipped. Prefixed names
 * are rewritten to the canonical prefix of their namespace (itunes, podcast, content, atom, media, psc, dc).
 * @tr XML'i ağaca oku; bozuk beslemeleri bağışlar, ad alanı öneklerini standartlaştırır.
 */
export function readXml(text: string): XmlNode {
  const root: XmlNode = { name: "#root", attrs: {}, children: [] };
  const stack: { node: XmlNode; raw: string; ns: Record<string, string> }[] = [{ node: root, raw: "", ns: {} }];
  const src = String(text ?? "").replace(/^﻿/, "");
  let i = 0;
  const top = () => stack[stack.length - 1]!;
  const canon = (raw: string, ns: Record<string, string>): string => {
    const c = raw.indexOf(":");
    if (c < 0) return raw;
    const p = raw.slice(0, c), uri = ns[p];
    return `${(uri && NS[uri.toLowerCase()]) || p.toLowerCase()}:${raw.slice(c + 1)}`;
  };
  while (i < src.length) {
    const lt = src.indexOf("<", i);
    if (lt < 0) { pushText(top().node, decodeXml(src.slice(i))); break; }
    if (lt > i) pushText(top().node, decodeXml(src.slice(i, lt)));
    if (src.startsWith("<![CDATA[", lt)) {
      const end = src.indexOf("]]>", lt + 9);
      pushText(top().node, src.slice(lt + 9, end < 0 ? src.length : end));
      i = end < 0 ? src.length : end + 3; continue;
    }
    if (src.startsWith("<!--", lt)) { const end = src.indexOf("-->", lt + 4); i = end < 0 ? src.length : end + 3; continue; }
    if (src[lt + 1] === "?" || src[lt + 1] === "!") { const end = src.indexOf(">", lt); i = end < 0 ? src.length : end + 1; continue; }
    const m = /^<(\/?)([A-Za-z_][\w.:-]*)((?:\s+[^\s=>/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*(\/?)>/.exec(src.slice(lt, lt + 4096));
    if (!m) { pushText(top().node, "<"); i = lt + 1; continue; }
    i = lt + m[0].length;
    const raw = m[2]!;
    if (m[1]) {
      // close the nearest open element with this name; a stray end tag is dropped
      for (let k = stack.length - 1; k > 0; k--) if (stack[k]!.raw === raw) { stack.length = k; break; }
      continue;
    }
    const attrs: Record<string, string> = {}, ns = { ...top().ns };
    const re = /([^\s=>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;
    let a: RegExpExecArray | null;
    const pairs: [string, string][] = [];
    while ((a = re.exec(m[3] ?? ""))) {
      const k = a[1]!, v = decodeXml(a[2] ?? a[3] ?? a[4] ?? "");
      if (k.startsWith("xmlns:")) ns[k.slice(6)] = v; else pairs.push([k, v]);
    }
    for (const [k, v] of pairs) attrs[canon(k, ns)] = v;
    const name = canon(raw, ns), low = name.toLowerCase();
    // a broken feed: a text-only element left open closes when an element starts; a new item closes the open one
    if (LEAF.has(top().node.name.toLowerCase())) stack.pop();
    if (REPEAT.has(low)) for (let k = stack.length - 1; k > 0; k--) if (stack[k]!.node.name.toLowerCase() === low) { stack.length = k; break; }
    const node: XmlNode = { name, attrs, children: [] };
    top().node.children.push(node);
    if (!m[4]) stack.push({ node, raw, ns });
  }
  return root;
}
const LEAF = new Set(["title", "link", "guid", "pubdate", "language", "itunes:duration", "itunes:author", "itunes:explicit", "itunes:episode", "itunes:season", "itunes:subtitle", "podcast:guid", "podcast:person", "podcast:funding"]);
const REPEAT = new Set(["item", "entry"]);
function pushText(n: XmlNode, s: string): void {
  if (!s) return;
  const last = n.children[n.children.length - 1];
  if (typeof last === "string") n.children[n.children.length - 1] = last + s; else n.children.push(s);
}

/** First child element named `name` (canonical, case-insensitive). @tr Bu adlı ilk alt öğe. */
export const xmlChild = (n: XmlNode | undefined, name: string): XmlNode | undefined => {
  const l = name.toLowerCase();
  return n?.children.find((c): c is XmlNode => typeof c !== "string" && c.name.toLowerCase() === l);
};
/** Every child element named `name`. @tr Bu adlı bütün alt öğeler. */
export const xmlChildren = (n: XmlNode | undefined, name: string): XmlNode[] => {
  const l = name.toLowerCase();
  return (n?.children ?? []).filter((c): c is XmlNode => typeof c !== "string" && c.name.toLowerCase() === l);
};
/** The text inside an element (nested elements' texts too), trimmed. @tr Öğenin içindeki metin. */
export const xmlText = (n: XmlNode | undefined): string => (n ? n.children.map((c) => (typeof c === "string" ? c : xmlText(c))).join("").trim() : "");

// ---------------------------------------------------------------- the feed model

/** A person of a show or an episode (podcast:person, itunes:author). @tr Bir programın ya da bölümün kişisi. */
export interface PodcastPerson { name: string; role?: string | undefined; group?: string | undefined; img?: string | undefined; href?: string | undefined }
/** A way to support the show (podcast:funding). @tr Programı destekleme yolu. */
export interface PodcastFunding { url: string; text: string }
/** A transcript file (podcast:transcript). @tr Döküm dosyası. */
export interface PodcastTranscript { url: string; type: string; lang?: string | undefined; rel?: string | undefined }
/** A highlight of an episode (podcast:soundbite). @tr Bölümün öne çıkan anı. */
export interface PodcastSoundbite { start: number; duration: number; title?: string | undefined }
/** Another encoding of the episode (podcast:alternateEnclosure). @tr Bölümün başka bir kodlaması. */
export interface PodcastAlternate { type: string; sources: string[]; length?: number | undefined; bitrate?: number | undefined; height?: number | undefined; lang?: string | undefined; title?: string | undefined; rel?: string | undefined; default?: boolean | undefined }

/** One episode. @tr Bir bölüm. */
export interface PodcastEpisode {
  /** guid, else the enclosure URL, else link, else title. @tr Kimlik. */
  id: string;
  title: string;
  /** Show notes as given (HTML or plain text; content:encoded wins over description). Render it safely (march/dom sanitize). @tr Bölüm notları (HTML ya da düz metin). */
  notes: string;
  /** Short summary (itunes:summary / itunes:subtitle / description). @tr Kısa özet. */
  summary?: string | undefined;
  link?: string | undefined;
  /** Publication time (ms since epoch). @tr Yayın zamanı (ms). */
  published?: number | undefined;
  /** Length in seconds (itunes:duration "1:02:03" / "3723"). @tr Süre (saniye). */
  duration?: number | undefined;
  image?: string | undefined;
  /** The audio / video file. @tr Ses / video dosyası. */
  enclosure?: { url: string; type?: string | undefined; length?: number | undefined } | undefined;
  alternates: PodcastAlternate[];
  season?: number | undefined;
  seasonName?: string | undefined;
  episode?: number | undefined;
  /** "full", "trailer" or "bonus". @tr "full", "trailer" ya da "bonus". */
  episodeType?: string | undefined;
  explicit?: boolean | undefined;
  /** podcast:chapters file (JSON chapters or WebVTT). @tr Bölüm başlıkları dosyası. */
  chaptersUrl?: { url: string; type: string } | undefined;
  /** Chapters written in the feed (Podlove psc:chapters). @tr Beslemede yazılı bölüm başlıkları. */
  chapters?: Chapter[] | undefined;
  transcripts: PodcastTranscript[];
  persons: PodcastPerson[];
  soundbites: PodcastSoundbite[];
}

/** A parsed feed. @tr Ayrıştırılmış besleme. */
export interface PodcastFeed {
  /** Where it was read from (the base given / loadFeed's URL). @tr Okunduğu adres. */
  url?: string | undefined;
  /** "rss" or "atom". @tr "rss" ya da "atom". */
  format: "rss" | "atom";
  title: string;
  description: string;
  link?: string | undefined;
  image?: string | undefined;
  author?: string | undefined;
  owner?: { name?: string | undefined; email?: string | undefined } | undefined;
  language?: string | undefined;
  categories: string[];
  explicit?: boolean | undefined;
  /** "episodic" or "serial" (itunes:type). @tr "episodic" ya da "serial". */
  type?: string | undefined;
  /** podcast:guid. @tr podcast:guid. */
  guid?: string | undefined;
  /** podcast:medium (podcast, music, audiobook…). @tr podcast:medium. */
  medium?: string | undefined;
  /** A new address of the feed (itunes:new-feed-url). @tr Beslemenin yeni adresi. */
  movedTo?: string | undefined;
  funding: PodcastFunding[];
  persons: PodcastPerson[];
  episodes: PodcastEpisode[];
}

const num = (s: string | undefined): number | undefined => { if (s == null || s.trim() === "") return undefined; const n = Number(s); return Number.isFinite(n) ? n : undefined; };
const yes = (s: string | undefined): boolean | undefined => (s == null || s === "" ? undefined : /^(yes|true|explicit)$/i.test(s.trim()));

/** Seconds of an itunes:duration ("1:02:03", "62:03", "3723", "3723.5"); undefined when unreadable. @tr itunes:duration saniyesi. */
export function parseDuration(s: string | number | undefined | null): number | undefined {
  if (typeof s === "number") return Number.isFinite(s) && s >= 0 ? s : undefined;
  const v = parseTime(String(s ?? "").trim());
  return Number.isFinite(v) && v >= 0 ? v : undefined;
}
/** RFC 822 / ISO dates → ms; tolerant of a missing or wrong weekday and of "GMT+3"-like zones. @tr Tarih → ms. */
export function parseDate(s: string | undefined): number | undefined {
  const x = String(s ?? "").trim();
  if (!x) return undefined;
  let t = Date.parse(x);
  if (Number.isNaN(t)) t = Date.parse(x.replace(/^[A-Za-z]+,?\s*/, "").replace(/\s+([+-]\d{2}):?(\d{2})$/, " $1$2"));
  return Number.isNaN(t) ? undefined : t;
}

/**
 * Parse an RSS 2.0 / iTunes / Podcasting 2.0 or an Atom feed. `base` (the feed's URL) resolves relative links.
 * Never throws: a text that is no feed gives an empty one (`title: ""`, no episodes).
 * @tr RSS 2.0 / iTunes / Podcasting 2.0 ya da Atom beslemesini ayrıştırır; asla hata atmaz.
 */
export function parseFeed(xml: string, base?: string): PodcastFeed {
  const doc = readXml(xml);
  const abs = (u: string | undefined): string | undefined => {
    const s = (u ?? "").trim();
    if (!s) return undefined;
    try { return base ? new URL(s, base).href : s; } catch { return s; }
  };
  const atomFeed = xmlChild(doc, "feed");
  if (atomFeed) return parseAtom(atomFeed, abs, base);
  const rss = xmlChild(doc, "rss") ?? xmlChild(doc, "rdf:RDF") ?? doc;
  const ch = xmlChild(rss, "channel") ?? rss;
  const persons = (n: XmlNode): PodcastPerson[] => xmlChildren(n, "podcast:person").map((p) => ({ name: xmlText(p), role: p.attrs.role?.toLowerCase(), group: p.attrs.group?.toLowerCase(), img: abs(p.attrs.img), href: abs(p.attrs.href) })).filter((p) => p.name);
  const img = (n: XmlNode): string | undefined => abs(xmlChild(n, "itunes:image")?.attrs.href || xmlChild(n, "podcast:images")?.attrs.srcset?.split(/\s*,\s*/)[0]?.split(/\s+/)[0] || xmlText(xmlChild(xmlChild(n, "image"), "url")) || xmlChild(n, "media:thumbnail")?.attrs.url);
  const owner = xmlChild(ch, "itunes:owner");
  const cats: string[] = [];
  const walkCats = (n: XmlNode): void => { for (const c of xmlChildren(n, "itunes:category")) { if (c.attrs.text && !cats.includes(c.attrs.text)) cats.push(c.attrs.text); walkCats(c); } };
  walkCats(ch);
  for (const c of xmlChildren(ch, "category")) { const s = xmlText(c); if (s && !cats.includes(s)) cats.push(s); }
  const showPersons = persons(ch);
  const author = xmlText(xmlChild(ch, "itunes:author")) || xmlText(xmlChild(ch, "dc:creator")) || xmlText(xmlChild(ch, "managingEditor")) || undefined;
  const feed: PodcastFeed = {
    url: base, format: "rss",
    title: xmlText(xmlChild(ch, "title")),
    description: xmlText(xmlChild(ch, "description")) || xmlText(xmlChild(ch, "itunes:summary")) || xmlText(xmlChild(ch, "itunes:subtitle")),
    link: abs(xmlText(xmlChild(ch, "link")) || xmlChildren(ch, "atom:link").find((l) => !l.attrs.rel || l.attrs.rel === "alternate")?.attrs.href),
    image: img(ch), author,
    owner: owner ? { name: xmlText(xmlChild(owner, "itunes:name")) || undefined, email: xmlText(xmlChild(owner, "itunes:email")) || undefined } : undefined,
    language: xmlText(xmlChild(ch, "language")) || undefined,
    categories: cats,
    explicit: yes(xmlText(xmlChild(ch, "itunes:explicit"))),
    type: xmlText(xmlChild(ch, "itunes:type")) || undefined,
    guid: xmlText(xmlChild(ch, "podcast:guid")) || undefined,
    medium: xmlText(xmlChild(ch, "podcast:medium")) || undefined,
    movedTo: abs(xmlText(xmlChild(ch, "itunes:new-feed-url"))),
    funding: xmlChildren(ch, "podcast:funding").map((f) => ({ url: abs(f.attrs.url) ?? "", text: xmlText(f) })).filter((f) => f.url),
    persons: showPersons,
    episodes: [],
  };
  for (const it of xmlChildren(ch, "item").concat(ch === rss ? [] : xmlChildren(rss, "item"))) {
    const enc = xmlChild(it, "enclosure") ?? xmlChildren(it, "media:content")[0];
    const encUrl = abs(enc?.attrs.url);
    const notes = xmlText(xmlChild(it, "content:encoded")) || xmlText(xmlChild(it, "description")) || xmlText(xmlChild(it, "itunes:summary"));
    const guid = xmlText(xmlChild(it, "guid"));
    const title = xmlText(xmlChild(it, "title")) || xmlText(xmlChild(it, "itunes:title"));
    const link = abs(xmlText(xmlChild(it, "link")));
    const chap = xmlChild(it, "podcast:chapters");
    const psc = xmlChild(it, "psc:chapters");
    const season = xmlChild(it, "podcast:season");
    const own = persons(it);
    feed.episodes.push({
      id: guid || encUrl || link || title,
      title, notes,
      summary: xmlText(xmlChild(it, "itunes:subtitle")) || xmlText(xmlChild(it, "itunes:summary")) || undefined,
      link,
      published: parseDate(xmlText(xmlChild(it, "pubDate")) || xmlText(xmlChild(it, "dc:date"))),
      duration: parseDuration(xmlText(xmlChild(it, "itunes:duration")) || enc?.attrs.duration),
      image: img(it),
      enclosure: encUrl ? { url: encUrl, type: enc?.attrs.type || undefined, length: num(enc?.attrs.length ?? enc?.attrs.fileSize) } : undefined,
      alternates: xmlChildren(it, "podcast:alternateEnclosure").map((a) => ({
        type: a.attrs.type ?? "", sources: xmlChildren(a, "podcast:source").map((s) => abs(s.attrs.uri)).filter((u): u is string => !!u),
        length: num(a.attrs.length), bitrate: num(a.attrs.bitrate), height: num(a.attrs.height), lang: a.attrs.lang, title: a.attrs.title, rel: a.attrs.rel, default: yes(a.attrs.default),
      })),
      season: num(xmlText(season)) ?? num(xmlText(xmlChild(it, "itunes:season"))),
      seasonName: season?.attrs.name,
      episode: num(xmlText(xmlChild(it, "podcast:episode"))) ?? num(xmlText(xmlChild(it, "itunes:episode"))),
      episodeType: xmlText(xmlChild(it, "itunes:episodeType")).toLowerCase() || undefined,
      explicit: yes(xmlText(xmlChild(it, "itunes:explicit"))),
      chaptersUrl: chap?.attrs.url ? { url: abs(chap.attrs.url)!, type: chap.attrs.type ?? "application/json+chapters" } : undefined,
      chapters: psc ? xmlChildren(psc, "psc:chapter").map((c) => ({ start: parseDuration(c.attrs.start) ?? 0, title: c.attrs.title ?? "", url: abs(c.attrs.href), image: abs(c.attrs.image) })).sort((a, b) => a.start - b.start) : undefined,
      transcripts: xmlChildren(it, "podcast:transcript").map((t) => ({ url: abs(t.attrs.url) ?? "", type: (t.attrs.type ?? "").toLowerCase(), lang: t.attrs.language ?? t.attrs.lang, rel: t.attrs.rel })).filter((t) => t.url),
      persons: own.length ? own : showPersons,
      soundbites: xmlChildren(it, "podcast:soundbite").map((s) => ({ start: num(s.attrs.startTime) ?? 0, duration: num(s.attrs.duration) ?? 0, title: xmlText(s) || undefined })),
    });
  }
  return feed;
}

function parseAtom(f: XmlNode, abs: (u: string | undefined) => string | undefined, base?: string): PodcastFeed {
  const link = (n: XmlNode, rel: string): XmlNode | undefined => xmlChildren(n, "link").find((l) => (l.attrs.rel ?? "alternate") === rel);
  const author = (n: XmlNode): string | undefined => xmlText(xmlChild(xmlChild(n, "author"), "name")) || undefined;
  const feed: PodcastFeed = {
    url: base, format: "atom",
    title: xmlText(xmlChild(f, "title")), description: xmlText(xmlChild(f, "subtitle")),
    link: abs(link(f, "alternate")?.attrs.href), image: abs(xmlText(xmlChild(f, "logo")) || xmlText(xmlChild(f, "icon")) || xmlChild(f, "itunes:image")?.attrs.href),
    author: author(f), language: f.attrs["xml:lang"], categories: xmlChildren(f, "category").map((c) => c.attrs.label ?? c.attrs.term ?? "").filter(Boolean),
    funding: [], persons: [], episodes: [],
  };
  for (const e of xmlChildren(f, "entry")) {
    const enc = link(e, "enclosure");
    const content = xmlChild(e, "content");
    const title = xmlText(xmlChild(e, "title"));
    const encUrl = abs(enc?.attrs.href);
    feed.episodes.push({
      id: xmlText(xmlChild(e, "id")) || encUrl || title, title,
      notes: xmlText(content) || xmlText(xmlChild(e, "summary")), summary: xmlText(xmlChild(e, "summary")) || undefined,
      link: abs(link(e, "alternate")?.attrs.href),
      published: parseDate(xmlText(xmlChild(e, "published")) || xmlText(xmlChild(e, "updated"))),
      duration: parseDuration(xmlText(xmlChild(e, "itunes:duration"))),
      image: abs(xmlChild(e, "itunes:image")?.attrs.href),
      enclosure: encUrl ? { url: encUrl, type: enc?.attrs.type, length: num(enc?.attrs.length) } : undefined,
      alternates: [], transcripts: [], persons: author(e) ? [{ name: author(e)! }] : [], soundbites: [],
    });
  }
  return feed;
}

/** Options of loadFeed(). @tr loadFeed() seçenekleri. */
export interface LoadFeedOptions {
  /**
   * Most podcast hosts send no CORS headers, so a browser cannot read their feeds directly: route the request through
   * your own proxy, e.g. `(url) => "/feed-proxy?url=" + encodeURIComponent(url)`. The feed's `url` stays the original.
   * @tr Çoğu podcast sunucusu CORS başlığı göndermez: isteği kendi vekil sunucunuzdan geçirin.
   */
  proxy?: ((url: string) => string) | undefined;
  signal?: AbortSignal | undefined;
}
/**
 * Fetch and parse a feed through march/net (loaded on first use).
 * @tr Beslemeyi march/net ile getirip ayrıştırır.
 */
export async function loadFeed(url: string, opts: LoadFeedOptions = {}): Promise<PodcastFeed> {
  const { net } = await import("../net/index.ts");
  const text = await net.get<string>(opts.proxy ? opts.proxy(url) : url, { responseType: "text", report: false, category: "podcast", ...(opts.signal ? { signal: opts.signal } : {}) });
  const base = globalThis.location ? new URL(url, globalThis.location.href).href : url;
  return parseFeed(String(text ?? ""), base);
}

/**
 * Podcasting 2.0 JSON chapters (`{ chapters: [{ startTime, endTime?, title, img?, url?, toc? }] }`) → Chapter[].
 * Chapters with `toc: false` (silent image changes) are dropped unless `all`.
 * @tr JSON bölüm başlıklarını Chapter[]'e çevirir.
 */
export function parseChapters(json: unknown, base?: string, all = false): Chapter[] {
  const list = (json && typeof json === "object" ? (json as { chapters?: unknown }).chapters : null);
  if (!Array.isArray(list)) return [];
  const abs = (u: unknown): string | undefined => { if (typeof u !== "string" || !u) return undefined; try { return base ? new URL(u, base).href : u; } catch { return u; } };
  const out: Chapter[] = [];
  for (const c of list as Record<string, unknown>[]) {
    if (!c || (c.toc === false && !all)) continue;
    const start = Number(c.startTime);
    if (!Number.isFinite(start)) continue;
    const end = Number(c.endTime);
    out.push({ start, ...(Number.isFinite(end) ? { end } : {}), title: String(c.title ?? ""), ...(abs(c.img) ? { image: abs(c.img) } : {}), ...(abs(c.url) ? { url: abs(c.url) } : {}) });
  }
  return out.sort((a, b) => a.start - b.start);
}

/**
 * The chapters of an episode: the feed's own (psc), else its podcast:chapters file (JSON chapters, or WebVTT /
 * other caption chapters through march/captions). Network failures give [].
 * @tr Bölümün bölüm başlıkları; ağ hatasında [].
 */
export async function loadChapters(ep: PodcastEpisode | { url: string; type?: string }): Promise<Chapter[]> {
  if ("chapters" in ep && ep.chapters?.length) return ep.chapters;
  const ref = "id" in ep ? ep.chaptersUrl : { url: ep.url, type: ep.type ?? "" };
  if (!ref) return [];
  try {
    if (/json/.test(ref.type) || /\.json([?#]|$)/i.test(ref.url)) {
      const { net } = await import("../net/index.ts");
      return parseChapters(await net.get(ref.url, { responseType: "json", report: false, category: "podcast" }), ref.url);
    }
    const { loadCaptions } = await import("../captions/load.ts");
    const tk = await loadCaptions(ref.url);
    return tk.chapters?.length ? tk.chapters : tk.cues.map((c) => ({ start: c.start, end: c.end, title: c.text }));
  } catch { return []; }
}

// transcript types in the order a timed view prefers them (HTML / plain text have no times)
const TRANSCRIPT_ORDER = ["text/vtt", "application/x-subrip", "application/srt", "text/srt", "application/json"];
/** The best timed transcript of an episode (WebVTT, SRT, JSON), optionally in `lang`; null when none. @tr Bölümün en iyi zamanlı dökümü. */
export function pickTranscript(ep: PodcastEpisode, lang?: string): PodcastTranscript | null {
  const rank = (t: PodcastTranscript): number => { const i = TRANSCRIPT_ORDER.indexOf(t.type); return (i < 0 ? 99 : i) + (lang && t.lang && !t.lang.startsWith(lang) ? 50 : 0); };
  const timed = ep.transcripts.filter((t) => TRANSCRIPT_ORDER.includes(t.type));
  return timed.sort((a, b) => rank(a) - rank(b))[0] ?? null;
}
/**
 * Podcasting 2.0 JSON transcript (`{ segments: [{ speaker, startTime, endTime, body }] }`) → CueTrack. Other JSON
 * (Whisper) is left to march/captions.
 * @tr Podcasting 2.0 JSON dökümünü CueTrack'e çevirir.
 */
export function parseTranscriptJson(json: unknown, lang?: string): CueTrack | null {
  const seg = json && typeof json === "object" ? (json as { segments?: unknown }).segments : null;
  if (!Array.isArray(seg) || !seg.some((s) => s && typeof s === "object" && "body" in s)) return null;
  const cues = (seg as Record<string, unknown>[]).filter((s) => s && Number.isFinite(Number(s.startTime))).map((s) => ({
    start: Number(s.startTime), end: Number.isFinite(Number(s.endTime)) ? Number(s.endTime) : Number(s.startTime), text: String(s.body ?? "").trim(),
    ...(s.speaker ? { speaker: String(s.speaker) } : {}),
  })).sort((a, b) => a.start - b.start);
  return { cues, format: "json", ...(lang ? { lang } : {}) };
}
/**
 * Load an episode's transcript for TranscriptView (march/captions detects WebVTT / SRT / Whisper; Podcasting 2.0
 * JSON is converted). Null when the episode has none or loading fails.
 * @tr Bölümün dökümünü TranscriptView için yükler.
 */
export async function loadTranscript(ep: PodcastEpisode | PodcastTranscript, lang?: string): Promise<CueTrack | null> {
  const t = "id" in ep ? pickTranscript(ep, lang) : ep;
  if (!t) return null;
  try {
    if (t.type === "application/json") {
      const { net } = await import("../net/index.ts");
      const json = await net.get(t.url, { responseType: "json", report: false, category: "captions" });
      const own = parseTranscriptJson(json, t.lang);
      if (own) return own;
      const { parseCaptions } = await import("../captions/index.ts");
      return await parseCaptions(JSON.stringify(json), { filename: "transcript.json", ...(t.lang ? { lang: t.lang } : {}) });
    }
    const { loadCaptions } = await import("../captions/load.ts");
    return await loadCaptions(t.url, t.lang);
  } catch { return null; }
}

/**
 * An episode as a MediaItem for AudioPlayer / queue(): enclosure, title, the show as artist and album, the episode's
 * image (else the show's), duration, the feed's chapters, and WebVTT / SRT transcripts as caption tracks.
 * @tr Bölümü oynatıcılar için MediaItem'a çevirir.
 */
export function episodeItem(ep: PodcastEpisode, feed?: PodcastFeed | null): MediaItem {
  const tracks = ep.transcripts.filter((t) => /vtt|srt|subrip/.test(t.type)).map((t) => ({ src: t.url, lang: t.lang ?? feed?.language ?? "", kind: "captions" as const }));
  return {
    id: ep.id, src: ep.enclosure?.url ?? ep.alternates[0]?.sources[0] ?? "",
    title: ep.title,
    ...(feed?.author || feed?.title ? { artist: feed.author || feed.title } : {}),
    ...(feed?.title ? { album: feed.title } : {}),
    ...(ep.image ?? feed?.image ? { cover: ep.image ?? feed?.image } : {}),
    ...(ep.duration != null ? { duration: ep.duration } : {}),
    ...(ep.chapters?.length ? { chapters: ep.chapters } : {}),
    ...(tracks.length ? { tracks } : {}),
  };
}

// ---------------------------------------------------------------- OPML

/** A subscription of an OPML file. @tr OPML dosyasındaki bir abonelik. */
export interface OpmlFeed { url: string; title?: string | undefined; htmlUrl?: string | undefined; category?: string | undefined }
/**
 * Every feed of an OPML subscription list (nested outlines give the category).
 * @tr OPML abonelik listesindeki bütün beslemeler.
 */
export function parseOpml(text: string): OpmlFeed[] {
  const out: OpmlFeed[] = [];
  const walk = (n: XmlNode, cat?: string): void => {
    for (const o of xmlChildren(n, "outline")) {
      const url = o.attrs.xmlUrl ?? o.attrs.xmlurl ?? o.attrs.url;
      const title = o.attrs.title ?? o.attrs.text;
      if (url && (!o.attrs.type || /rss|atom|link/i.test(o.attrs.type))) out.push({ url, ...(title ? { title } : {}), ...(o.attrs.htmlUrl ? { htmlUrl: o.attrs.htmlUrl } : {}), ...(cat ? { category: cat } : {}) });
      walk(o, url ? cat : title ?? cat);
    }
  };
  walk(xmlChild(xmlChild(readXml(text), "opml"), "body") ?? readXml(text));
  return out;
}
const esc = (s: string): string => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
/**
 * Write subscriptions as OPML 2.0 (feeds with a category are grouped under it).
 * @tr Abonelikleri OPML 2.0 olarak yazar.
 */
export function writeOpml(feeds: readonly (OpmlFeed | PodcastFeed)[], opts: { title?: string | undefined } = {}): string {
  const line = (f: OpmlFeed | PodcastFeed, pad: string): string => {
    const url = f.url ?? "", title = f.title ?? url, html = "htmlUrl" in f ? f.htmlUrl : "link" in f ? f.link : undefined;
    return `${pad}<outline type="rss" text="${esc(title)}" title="${esc(title)}" xmlUrl="${esc(url)}"${html ? ` htmlUrl="${esc(html)}"` : ""}/>`;
  };
  const groups = new Map<string, (OpmlFeed | PodcastFeed)[]>();
  for (const f of feeds) { const c = ("category" in f && typeof f.category === "string" ? f.category : "") as string; groups.set(c, [...(groups.get(c) ?? []), f]); }
  const body: string[] = [];
  for (const [c, list] of groups) {
    if (!c) { for (const f of list) body.push(line(f, "    ")); continue; }
    body.push(`    <outline text="${esc(c)}">`, ...list.map((f) => line(f, "      ")), "    </outline>");
  }
  return `<?xml version="1.0" encoding="UTF-8"?>\n<opml version="2.0">\n  <head>\n    <title>${esc(opts.title ?? "Podcasts")}</title>\n  </head>\n  <body>\n${body.join("\n")}\n  </body>\n</opml>\n`;
}
