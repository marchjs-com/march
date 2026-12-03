// WebVTT (.vtt): header metadata, cue settings, REGION / STYLE / NOTE blocks, voice / class / b / i / u / ruby tags,
// inline times (→ words), chapters and thumbnail tracks.
import type { Cue, CuePosition, CueStyle, CueTrack } from "../model.ts";
import { parseTime, formatTime } from "../time.ts";
import { readMarkup, wordsFrom, writeMarkup, isSound } from "../markup.ts";

/** Extra WebVTT read options: the track kind when the file does not say (chapters, thumbnails). @tr WebVTT okuma seçenekleri. */
export interface VttParseOptions { lang?: string | undefined; kind?: "captions" | "subtitles" | "chapters" | "thumbnails" | "metadata" | "descriptions" | undefined }

const ARROW = /^\s*(\S+)\s+-->\s+(\S+)(.*)$/;
const IMG = /^\S+\.(?:jpe?g|png|webp|avif|gif)(?:\?\S*)?(?:#xywh=\d+,\d+,\d+,\d+)?$/i;
const pct = (v: string): number => parseFloat(v);

function settings(s: string): CuePosition | undefined {
  const p: CuePosition = {};
  for (const [, k, v] of s.matchAll(/(\w+):(\S+)/g)) {
    const val = v!.split(",")[0]!;
    if (k === "line") p.line = val.endsWith("%") ? val : Number(val);
    else if (k === "position") p.position = pct(val);
    else if (k === "size") p.size = pct(val);
    else if (k === "align") p.align = (val === "middle" ? "center" : val) as CuePosition["align"];
    else if (k === "vertical" && (val === "rl" || val === "lr")) p.vertical = val;
    else if (k === "region") p.region = val;
  }
  return Object.keys(p).length ? p : undefined;
}

function css(block: string, styles: Record<string, CueStyle>): void {
  for (const [, sel, body] of block.matchAll(/::cue(?:\(([^)]*)\))?\s*\{([^}]*)\}/g)) {
    const name = sel ? /^\.([\w-]+)$/.exec(sel.trim())?.[1] : "*";
    if (!name) continue;
    const st: CueStyle = (styles[name] ??= {});
    for (const [, k, v] of body!.matchAll(/([\w-]+)\s*:\s*([^;]+)/g)) {
      const val = v!.trim();
      if (k === "color") st.color = val;
      else if (k === "background-color" || k === "background") st.background = val;
      else if (k === "font-weight") st.bold = val === "bold" || Number(val) >= 600;
      else if (k === "font-style") st.italic = val === "italic";
      else if (k === "text-decoration") { st.underline = val.includes("underline"); st.strike = val.includes("line-through"); }
      else if (k === "font-family") st.font = val.replace(/["']/g, "");
    }
  }
}

/** Read WebVTT text into a track. @tr WebVTT metnini bir parçaya okur. */
export function parse(text: string, options: VttParseOptions = {}): CueTrack {
  const blocks = text.replace(/^﻿/, "").replace(/\r\n?/g, "\n").trimEnd().split(/\n[ \t]*\n/);
  const meta: Record<string, string> = {}, styles: Record<string, CueStyle> = {}, cues: Cue[] = [];
  const head = blocks.shift()!.split("\n");
  const title = head[0]!.replace(/^WEBVTT[ \t]*/, "").trim();
  if (title) meta["title"] = title;
  const j = head.findIndex((l) => l.includes("-->"));
  if (j > 0) blocks.unshift(head.splice(j).join("\n"));
  for (const l of head.slice(1)) { const m = /^([^:]+):\s*(.*)$/.exec(l); if (m) meta[m[1]!.trim().toLowerCase()] = m[2]!.trim(); }
  for (const b of blocks) {
    const rows = b.split("\n").filter((r, i) => i || r.trim());
    if (!rows.length) continue;
    const first = rows[0]!;
    if (/^NOTE(?:\s|$)/.test(first)) continue;
    if (/^STYLE\s*$/.test(first)) { css(rows.slice(1).join("\n"), styles); continue; }
    if (/^REGION\s*$/.test(first)) {
      const s = rows.slice(1).join(" "), id = /id:(\S+)/.exec(s)?.[1];
      if (id) meta[`region.${id}`] = s.replace(/id:\S+\s*/, "").trim();
      continue;
    }
    const at = rows.findIndex((r) => r.includes("-->"));
    const m = at >= 0 ? ARROW.exec(rows[at]!) : null;
    if (!m) continue;
    const start = parseTime(m[1]!), end = parseTime(m[2]!);
    if (isNaN(start) || isNaN(end)) continue;
    const mk = readMarkup(rows.slice(at + 1).join("\n"));
    const cue: Cue = { start, end, text: mk.text };
    if (at > 0) cue.id = rows[0]!.trim();
    const pos = settings(m[3]!);
    if (pos) cue.position = pos;
    if (mk.spans) cue.spans = mk.spans;
    if (mk.voice) cue.speaker = mk.voice;
    const words = wordsFrom(mk.text, mk.times, start, end);
    if (words) cue.words = words;
    if (isSound(mk.text)) cue.kind = "sound";
    cues.push(cue);
  }
  cues.sort((a, b) => a.start - b.start);
  const track: CueTrack = { cues, format: "vtt" };
  const lang = options.lang ?? meta["language"] ?? meta["lang"];
  if (lang) track.lang = lang;
  if (Object.keys(meta).length) track.meta = meta;
  if (Object.keys(styles).length) track.styles = styles;
  const kind = options.kind ?? meta["kind"];
  if (kind === "chapters") { track.chapters = cues.map((c) => ({ start: c.start, end: c.end, title: c.text })); for (const c of cues) c.kind = "chapter"; }
  else if (kind === "thumbnails" || (cues.length && cues.every((c) => IMG.test(c.text.trim())))) {
    track.thumbnails = cues.map((c) => {
      const [url, frag] = c.text.trim().split("#xywh="), th = { start: c.start, end: c.end, url: url! };
      const [x, y, w, h] = (frag ?? "").split(",").map(Number);
      return frag ? { ...th, x: x!, y: y!, w: w!, h: h! } : th;
    });
    track.cues = [];
  }
  return track;
}

function cssOf(st: CueStyle): string {
  const d: string[] = [];
  if (st.color) d.push(`color: ${st.color}`);
  if (st.background) d.push(`background-color: ${st.background}`);
  if (st.bold) d.push("font-weight: bold");
  if (st.italic) d.push("font-style: italic");
  if (st.underline || st.strike) d.push(`text-decoration: ${[st.underline && "underline", st.strike && "line-through"].filter(Boolean).join(" ")}`);
  if (st.font) d.push(`font-family: "${st.font}"`);
  return d.join("; ");
}

function settingsOf(p: CuePosition | undefined): string {
  if (!p) return "";
  const s: string[] = [];
  if (p.vertical) s.push(`vertical:${p.vertical}`);
  if (p.line != null) s.push(`line:${p.line}`);
  if (p.position != null) s.push(`position:${p.position}%`);
  if (p.size != null) s.push(`size:${p.size}%`);
  if (p.align) s.push(`align:${p.align}`);
  if (p.region) s.push(`region:${p.region}`);
  return s.length ? ` ${s.join(" ")}` : "";
}

/** Write a track as WebVTT (chapters or thumbnails when it has only those). @tr Bir parçayı WebVTT olarak yazar. */
export function write(track: CueTrack): string {
  const meta = track.meta ?? {}, out = [meta["title"] ? `WEBVTT ${meta["title"].replace(/\n|-->/g, " ")}` : "WEBVTT"], time = (s: number, e: number): string => `${formatTime(s, "vtt")} --> ${formatTime(e, "vtt")}`;
  if (meta["kind"]) out.push(`Kind: ${meta["kind"]}`);
  if (track.lang) out.push(`Language: ${track.lang}`);
  out.push("");
  for (const k in meta) if (k.startsWith("region.")) out.push(`REGION\nid:${k.slice(7)} ${meta[k]}`.replace(/ (?=\S+:)/g, "\n").trimEnd(), "");
  const styles = Object.entries(track.styles ?? {}).filter(([n]) => /^[\w-]+$/.test(n) || n === "*");
  if (styles.length) out.push(`STYLE\n${styles.map(([n, st]) => `::cue${n === "*" ? "" : `(.${n})`} { ${cssOf(st)} }`).join("\n")}`, "");
  if (!track.cues.length && track.thumbnails) for (const th of track.thumbnails) out.push(`${time(th.start, th.end)}\n${th.url}${th.w ? `#xywh=${th.x ?? 0},${th.y ?? 0},${th.w},${th.h ?? 0}` : ""}`, "");
  else if (!track.cues.length && track.chapters) for (const ch of track.chapters) out.push(`${time(ch.start, ch.end ?? ch.start)}\n${ch.title}`, "");
  for (const c of track.cues) out.push(`${c.id && !c.id.includes("-->") ? `${c.id}\n` : ""}${time(c.start, c.end)}${settingsOf(c.position)}\n${writeMarkup(c, true).replace(/\n\n+/g, "\n")}`, "");
  return out.join("\n");
}
