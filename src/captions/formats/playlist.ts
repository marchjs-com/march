// Playlists (march/captions/playlist): M3U / extended M3U (#EXTINF attrs, #EXTGRP, #EXTALB, #EXTART, #EXTIMG,
// #PLAYLIST), PLS, and HLS detection (an M3U8 with #EXT-X-* is handed to the browser / an HLS player as a whole).
import type { PlaylistItem } from "../model.ts";

/** A parsed playlist. @tr Ayrıştırılmış çalma listesi. */
export interface Playlist {
  /** "m3u", "pls", or "hls" (play the playlist URL itself: natively where the browser can, else through an HLS player). @tr Tür. */
  kind: "m3u" | "pls" | "hls";
  /** For HLS: "master" (items are the variant streams) or "media" (items are the segments). @tr HLS için ana ya da medya listesi. */
  hls?: "master" | "media" | undefined;
  /** Entries in order. @tr Sıralı öğeler. */
  items: PlaylistItem[];
  /** Playlist-wide values (#PLAYLIST title, HLS #EXT-X-* tags). @tr Listenin geneline ait değerler. */
  meta?: Record<string, string> | undefined;
}

const resolve = (src: string, base?: string): string => {
  if (!base || /^[a-z][\w+.-]*:|^[\\/]{2}|^[a-z]:\\/i.test(src)) return src;
  try { return new URL(src, base).href; } catch { return src; }
};
/** key="value" (or key=value) pairs. */
const attrs = (s: string): Record<string, string> => {
  const o: Record<string, string> = {};
  for (const m of s.matchAll(/([\w-]+)=(?:"([^"]*)"|([^,\s"]*))/g)) o[m[1]!] = m[2] ?? m[3] ?? "";
  return o;
};
const num = (s: string | undefined): number | undefined => { const n = parseFloat(s ?? ""); return Number.isFinite(n) && n >= 0 ? n : undefined; };
const put = <K extends keyof PlaylistItem>(it: PlaylistItem, k: K, v: PlaylistItem[K] | undefined): void => { if (v !== undefined && v !== "") it[k] = v as PlaylistItem[K]; };

/**
 * Reads an M3U / M3U8 / PLS playlist; relative URLs are resolved against `base`. Never throws.
 * @tr M3U / M3U8 / PLS listesini okur; göreli adresler `base`e göre çözülür.
 */
export function parsePlaylist(text: string, base?: string): Playlist {
  const lines = text.replace(/^﻿/, "").split(/\r\n?|\n/).map((l) => l.trim());
  if (/^\[playlist\]/i.test(lines.find(Boolean) ?? "")) {
    const rows: Record<string, PlaylistItem> = {};
    for (const l of lines) {
      const m = /^(file|title|length)(\d+)=(.*)$/i.exec(l);
      if (!m) continue;
      const it = (rows[m[2]!] ??= { src: "" }), k = m[1]!.toLowerCase(), v = m[3]!.trim();
      if (k === "file") it.src = resolve(v, base); else if (k === "title") put(it, "title", v); else put(it, "duration", num(v));
    }
    return { kind: "pls", items: Object.keys(rows).sort((a, b) => +a - +b).map((k) => rows[k]!).filter((it) => it.src) };
  }
  const meta: Record<string, string> = {}, items: PlaylistItem[] = [];
  if (lines.some((l) => l.startsWith("#EXT-X-"))) {
    let next: PlaylistItem | undefined, master = false;
    for (const l of lines) {
      if (!l) continue;
      const m = /^#(EXT[\w-]*)(?::(.*))?$/.exec(l);
      if (m) {
        const [, tag, v = ""] = m;
        if (tag === "EXT-X-STREAM-INF") {
          master = true;
          const a = attrs(v);
          next = { src: "", attrs: a };
          put(next, "title", a.NAME ?? a.RESOLUTION);
        } else if (tag === "EXTINF") { const i = v.indexOf(","); next = { src: "" }; put(next, "duration", num(v.slice(0, i < 0 ? undefined : i))); if (i >= 0) put(next, "title", v.slice(i + 1).trim()); }
        else if (tag !== "EXTM3U" && tag!.startsWith("EXT-X-") && !(tag! in meta)) meta[tag!] = v;
      } else if (!l.startsWith("#")) { items.push({ ...(next ?? {}), src: resolve(l, base) }); next = undefined; }
    }
    return { kind: "hls", hls: master ? "master" : "media", items, meta };
  }
  let next: PlaylistItem | undefined, album: string | undefined, artist: string | undefined, img: string | undefined, group: string | undefined;
  for (const l of lines) {
    if (!l) continue;
    if (l[0] === "#") {
      const m = /^#([A-Z0-9-]+)(?::(.*))?$/i.exec(l);
      if (!m) continue;
      const tag = m[1]!.toUpperCase(), v = (m[2] ?? "").trim();
      if (tag === "EXTINF") {
        // #EXTINF:<duration> [key="value" …],<title>
        const d = /^(-?[\d.]+)\s*((?:[\w-]+=(?:"[^"]*"|[^,\s]*)\s*)*),?(.*)$/.exec(v);
        next = { src: "" };
        if (d) {
          put(next, "duration", num(d[1]));
          const a = attrs(d[2] ?? "");
          if (Object.keys(a).length) next.attrs = a;
          const title = (d[3] ?? "").trim(), sep = title.indexOf(" - ");
          if (sep > 0) { put(next, "artist", title.slice(0, sep).trim()); put(next, "title", title.slice(sep + 3).trim()); } else put(next, "title", title);
          put(next, "cover", a["tvg-logo"] ? resolve(a["tvg-logo"], base) : undefined);
        }
      } else if (tag === "EXTALB") album = v || undefined;
      else if (tag === "EXTART") artist = v || undefined;
      else if (tag === "EXTIMG") img = v ? resolve(v, base) : undefined;
      else if (tag === "EXTGRP") group = v || undefined;
      else if (tag === "PLAYLIST") meta.title = v;
      continue;
    }
    const it: PlaylistItem = { ...(next ?? {}), src: resolve(l, base) };
    if (!it.artist) put(it, "artist", artist);
    put(it, "album", album);
    if (!it.cover) put(it, "cover", img);
    if (group) it.attrs = { ...it.attrs, group };
    items.push(it);
    next = undefined; img = undefined;
  }
  const out: Playlist = { kind: "m3u", items };
  if (Object.keys(meta).length) out.meta = meta;
  return out;
}

/**
 * Writes items as an extended M3U (default) or a PLS playlist.
 * @tr Öğeleri genişletilmiş M3U (varsayılan) ya da PLS listesi olarak yazar.
 */
export function writePlaylist(items: PlaylistItem[], format: "m3u" | "pls" = "m3u", options: { title?: string | undefined } = {}): string {
  const dur = (it: PlaylistItem): number => (it.duration === undefined ? -1 : Math.round(it.duration));
  const name = (it: PlaylistItem): string => [it.artist, it.title].filter(Boolean).join(" - ");
  if (format === "pls") {
    const o = ["[playlist]"];
    items.forEach((it, i) => { o.push(`File${i + 1}=${it.src}`); if (name(it)) o.push(`Title${i + 1}=${name(it)}`); o.push(`Length${i + 1}=${dur(it)}`); });
    return `${o.join("\n")}\nNumberOfEntries=${items.length}\nVersion=2\n`;
  }
  const o = ["#EXTM3U"];
  if (options.title) o.push(`#PLAYLIST:${options.title}`);
  let album: string | undefined;
  for (const it of items) {
    const { group, ...rest } = it.attrs ?? {};
    const a = Object.entries(rest).map(([k, v]) => ` ${k}="${v.replace(/"/g, "'")}"`).join("");
    if (it.album && it.album !== album) o.push(`#EXTALB:${(album = it.album)}`);
    if (group) o.push(`#EXTGRP:${group}`);
    if (it.cover) o.push(`#EXTIMG:${it.cover}`);
    o.push(`#EXTINF:${dur(it)}${a},${name(it).replace(/[\r\n]+/g, " ")}`, it.src);
  }
  return `${o.join("\n")}\n`;
}
