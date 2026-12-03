// CUE sheets (march/captions/cue-sheet): one or more FILEs split into TRACKs by INDEX 01 (mm:ss:ff, 75 frames a second).
// Each track becomes a PlaylistItem with start / end inside its file, and a Chapter.
import type { Chapter, PlaylistItem } from "../model.ts";

/** A parsed CUE sheet. @tr Ayrıştırılmış CUE dosyası. */
export interface CueSheet {
  /** Disc values, lowercased keys: performer, title, songwriter, catalog, and REM lines (genre, date, comment, discid…). @tr Disk değerleri. */
  meta: Record<string, string>;
  /** The first FILE. @tr İlk FILE. */
  file?: string | undefined;
  /** Every FILE in order. @tr Bütün FILE'lar. */
  files: string[];
  /** One per TRACK: src = its FILE, start / end in seconds inside that file. attrs: track, isrc, pregap, index00, flags, rem keys. @tr Her TRACK için bir öğe. */
  items: PlaylistItem[];
  /** The tracks as chapters (url = the FILE when there are several). @tr Parçalar bölüm olarak. */
  chapters: Chapter[];
  /** Lines that could not be read. @tr Okunamayan satırlar. */
  warnings?: { line: number; message: string }[] | undefined;
}

const time = (s: string | undefined): number | undefined => {
  const m = /^(\d+):(\d{1,2}):(\d{1,2})$/.exec(s ?? "");
  return m ? +m[1]! * 60 + +m[2]! + +m[3]! / 75 : undefined;
};
const stamp = (t: number): string => {
  const f = Math.max(0, Math.round(t * 75)), p = (n: number): string => String(n).padStart(2, "0");
  return `${p(Math.floor(f / 4500))}:${p(Math.floor(f / 75) % 60)}:${p(f % 75)}`;
};
const unquote = (s: string): string => s.trim().replace(/^"(.*)"$/, "$1");

/**
 * Reads a CUE sheet. Never throws: unreadable lines go to `warnings`.
 * @tr Bir CUE dosyasını okur; okunamayan satırlar `warnings`e gider.
 */
export function parseCueSheet(text: string): CueSheet {
  const meta: Record<string, string> = {}, files: string[] = [], items: PlaylistItem[] = [], warnings: { line: number; message: string }[] = [];
  let file: string | undefined, cur: PlaylistItem | undefined;
  text.replace(/^﻿/, "").split(/\r\n?|\n/).forEach((raw, i) => {
    const l = raw.trim(), m = /^(\S+)\s*(.*)$/.exec(l);
    if (!m) return;
    const cmd = m[1]!.toUpperCase(), rest = m[2]!;
    const a = (k: string, v: string): void => { if (cur) cur.attrs = { ...cur.attrs, [k]: v }; };
    if (cmd === "FILE") { file = unquote(rest.replace(/\s+\w+$/, "")); files.push(file); cur = undefined; }
    else if (cmd === "TRACK") {
      cur = { src: file ?? "", attrs: { track: String(parseInt(rest, 10) || items.length + 1) } };
      items.push(cur);
    } else if (cmd === "TITLE" || cmd === "PERFORMER" || cmd === "SONGWRITER") {
      const v = unquote(rest);
      if (!cur) meta[cmd.toLowerCase()] = v;
      else if (cmd === "TITLE") cur.title = v;
      else if (cmd === "PERFORMER") cur.artist = v;
      else a("songwriter", v);
    } else if (cmd === "INDEX") {
      const [n, ts] = rest.split(/\s+/), t = time(ts);
      if (t === undefined || !cur) warnings.push({ line: i + 1, message: `bad INDEX: ${l}` });
      else if (+n! === 1) cur.start = t;
      else if (+n! === 0) a("index00", String(t));
    } else if (cmd === "PREGAP" || cmd === "POSTGAP") { const t = time(rest); if (t !== undefined) a(cmd.toLowerCase(), String(t)); }
    else if (cmd === "REM") { const r = /^(\S+)\s*(.*)$/.exec(rest); if (r) { if (cur) a(r[1]!.toLowerCase(), unquote(r[2]!)); else meta[r[1]!.toLowerCase()] = unquote(r[2]!); } }
    else if (cmd === "ISRC" || cmd === "FLAGS") a(cmd.toLowerCase(), rest.trim());
    else if (cmd === "CATALOG" || cmd === "CDTEXTFILE") meta[cmd.toLowerCase()] = unquote(rest);
    else warnings.push({ line: i + 1, message: `unknown command: ${cmd}` });
  });
  items.forEach((it, i) => {
    it.start ??= +(it.attrs?.index00 ?? 0);
    const next = items[i + 1];
    if (next && next.src === it.src) {
      it.end = next.start ?? +(next.attrs?.index00 ?? 0);
      it.duration = it.end - it.start;
    }
    if (!it.artist && meta.performer) it.artist = meta.performer;
    if (meta.title) it.album = meta.title;
  });
  const chapters = items.map((it): Chapter => {
    const c: Chapter = { start: it.start ?? 0, title: it.title ?? `Track ${it.attrs?.track}` };
    if (it.end !== undefined) c.end = it.end;
    if (files.length > 1) c.url = it.src;
    return c;
  });
  const sheet: CueSheet = { meta, files, items, chapters };
  if (files[0] !== undefined) sheet.file = files[0];
  if (warnings.length) sheet.warnings = warnings;
  return sheet;
}

/**
 * Writes a CUE sheet from items (grouped by src into FILE blocks; start in seconds inside each file).
 * @tr Öğelerden bir CUE dosyası yazar (src'ye göre FILE blokları).
 */
export function writeCueSheet(sheet: { meta?: Record<string, string> | undefined; items: PlaylistItem[] }): string {
  const meta = sheet.meta ?? {}, o: string[] = [], q = (s: string): string => `"${s.replace(/"/g, "'")}"`;
  for (const [k, v] of Object.entries(meta)) if (!["performer", "title", "songwriter", "catalog", "cdtextfile"].includes(k)) o.push(`REM ${k.toUpperCase()} ${/\s/.test(v) ? q(v) : v}`);
  if (meta.catalog) o.push(`CATALOG ${meta.catalog}`);
  if (meta.performer) o.push(`PERFORMER ${q(meta.performer)}`);
  if (meta.title) o.push(`TITLE ${q(meta.title)}`);
  if (meta.songwriter) o.push(`SONGWRITER ${q(meta.songwriter)}`);
  let file: string | undefined;
  sheet.items.forEach((it, i) => {
    if (it.src !== file) {
      file = it.src;
      const ext = /\.(\w+)$/.exec(file)?.[1]?.toLowerCase();
      o.push(`FILE ${q(file)} ${ext === "mp3" ? "MP3" : ext === "aif" || ext === "aiff" ? "AIFF" : "WAVE"}`);
    }
    o.push(`  TRACK ${String(i + 1).padStart(2, "0")} AUDIO`);
    if (it.title) o.push(`    TITLE ${q(it.title)}`);
    if (it.artist && it.artist !== meta.performer) o.push(`    PERFORMER ${q(it.artist)}`);
    const a = it.attrs ?? {};
    if (a.songwriter) o.push(`    SONGWRITER ${q(a.songwriter)}`);
    if (a.isrc) o.push(`    ISRC ${a.isrc}`);
    if (a.pregap) o.push(`    PREGAP ${stamp(+a.pregap)}`);
    if (a.index00) o.push(`    INDEX 00 ${stamp(+a.index00)}`);
    o.push(`    INDEX 01 ${stamp(it.start ?? 0)}`);
  });
  return `${o.join("\n")}\n`;
}
