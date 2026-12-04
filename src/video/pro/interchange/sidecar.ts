// Deliverables that ship next to the video (march/video/pro/interchange/sidecar): chapters (WebVTT and the plain
// "0:00 Intro" list for video descriptions), a thumbnail sprite plan and its WebVTT, a poster frame pick, and caption
// files (SRT / WebVTT) from a caption track.
//
// Pseudocode:
//   READ prop markers (kind chapter), duration
//   DERIVE chapter cues (each chapter runs to the next one; the list starts at 0:00)
//   DERIVE sprite grid (a time every N s → column, row, x, y)
//   DERIVE poster time (best score from the frame-stats hook; else 10 %)
//   DERIVE caption cues from a caption track
//   FORMAT time (HH:MM:SS.mmm, HH:MM:SS,mmm, M:SS)
import { type Marker, type Project, projectDuration, trackClips } from "../model.ts";
import { endOf } from "./common.ts";

type Time = number;

/** HH:MM:SS.mmm (WebVTT) or HH:MM:SS,mmm (SRT). */
export function cueTime(t: Time, sep: "." | "," = "."): string {
  const ms = Math.max(0, Math.round(t * 1000));
  const p = (n: number, w = 2) => String(n).padStart(w, "0");
  return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)}${sep}${p(ms % 1000, 3)}`;
}

/** M:SS or H:MM:SS, as video descriptions write chapter times. */
export function listTime(t: Time): string {
  const s = Math.max(0, Math.floor(t + 1e-6));
  const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, ss = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
}

const oneLine = (s: string) => s.replace(/\s*[\r\n]+\s*/g, " ").trim();
const vttText = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/-->/g, "→");

export interface Chapter { start: Time; end: Time; title: string }

/** The chapters of a project (or a marker list): chapter markers in time order, each running to the next. */
export function chaptersOf(src: Project | readonly Marker[], end?: Time): Chapter[] {
  const markers = Array.isArray(src) ? (src as readonly Marker[]) : (src as Project).markers;
  const total = end ?? (Array.isArray(src) ? Math.max(0, ...markers.map((m) => m.time)) : projectDuration(src as Project));
  const ch = markers.filter((m) => m.kind === "chapter").sort((a, b) => a.time - b.time);
  return ch.map((m, i) => ({ start: m.time, end: Math.max(m.time, i + 1 < ch.length ? ch[i + 1]!.time : total), title: oneLine(m.label ?? `Chapter ${i + 1}`) }));
}

/** WebVTT chapters track. */
export function chaptersVtt(chapters: readonly Chapter[]): string {
  const cues = chapters.filter((c) => c.end > c.start).map((c, i) => `${i + 1}\n${cueTime(c.start)} --> ${cueTime(c.end)}\n${vttText(c.title)}\n`);
  return `WEBVTT\n\n${cues.join("\n")}`;
}

/** The chapter list for a video description ("0:00 Intro" per line); it always starts at 0:00. */
export function chapterList(chapters: readonly Chapter[], intro = "Intro"): string {
  const lines = chapters.map((c) => ({ t: listTime(c.start), title: c.title }));
  if (!lines.length) return "";
  if (lines[0]!.t !== "0:00") lines.unshift({ t: "0:00", title: intro });
  const seen = new Set<string>();
  return lines.filter((l) => !seen.has(l.t) && !!seen.add(l.t)).map((l) => `${l.t} ${l.title}`).join("\n");
}

/** Why video sites may not show the chapter list (fewer than 3, or one shorter than `min` seconds). */
export function chapterIssues(chapters: readonly Chapter[], min = 10): string[] {
  const out: string[] = [];
  if (chapters.length < 3) out.push("fewer than 3 chapters");
  for (const c of chapters) if (c.end - c.start < min) out.push(`"${c.title}" is shorter than ${min} s`);
  return out;
}

export interface SpriteOptions {
  duration: Time;
  /** Seconds between thumbnails (default 10). */
  every?: number | undefined;
  /** Thumbnails per row (default 10). */
  columns?: number | undefined;
  width?: number | undefined;
  height?: number | undefined;
}

export interface SpriteTile { time: Time; end: Time; col: number; row: number; x: number; y: number; w: number; h: number }
export interface SpritePlan { tiles: SpriteTile[]; columns: number; rows: number; width: number; height: number; tileWidth: number; tileHeight: number }

/** Where each thumbnail goes in one sprite sheet: a time every `every` seconds → grid position. */
export function spritePlan(o: SpriteOptions): SpritePlan {
  const every = o.every && o.every > 0 ? o.every : 10, columns = Math.max(1, Math.floor(o.columns ?? 10));
  const w = o.width ?? 160, h = o.height ?? 90;
  const n = Math.max(1, Math.min(10000, Math.ceil(o.duration / every - 1e-9)));
  const tiles: SpriteTile[] = [];
  for (let i = 0; i < n; i++) {
    const col = i % columns, row = Math.floor(i / columns);
    tiles.push({ time: i * every, end: Math.min(o.duration, (i + 1) * every), col, row, x: col * w, y: row * h, w, h });
  }
  const rows = Math.ceil(n / columns);
  return { tiles, columns: Math.min(columns, n), rows, width: Math.min(columns, n) * w, height: rows * h, tileWidth: w, tileHeight: h };
}

/** WebVTT that points each time range at its tile (`sprite.jpg#xywh=x,y,w,h`). */
export function spriteVtt(plan: SpritePlan, url = "sprite.jpg"): string {
  return `WEBVTT\n\n${plan.tiles.map((t) => `${cueTime(t.time)} --> ${cueTime(t.end)}\n${url}#xywh=${t.x},${t.y},${t.w},${t.h}\n`).join("\n")}`;
}

/** What a frame-stats hook can say about one frame (all 0..1 except faces). */
export interface FrameStats {
  sharpness?: number | undefined;
  contrast?: number | undefined;
  colorfulness?: number | undefined;
  brightness?: number | undefined;
  motion?: number | undefined;
  faces?: number | undefined;
}

/** How good a frame is as a poster: sharp, contrasty, colourful, with faces; not black, blown out or blurred by motion. */
export function interest(s: FrameStats): number {
  const b = s.brightness ?? 0.5;
  return (s.sharpness ?? 0) + (s.contrast ?? 0) + 0.5 * (s.colorfulness ?? 0) + 0.5 * Math.min(3, s.faces ?? 0) -
    0.5 * (s.motion ?? 0) - (b < 0.08 || b > 0.95 ? 2 : 0);
}

/**
 * Poster frame time: samples `samples` frames between 5 % and 95 % through the stats hook and takes the most
 * interesting one; without a hook (or no stats) the frame at 10 %.
 */
export function pickPoster(duration: Time, fps: number, stats?: ((time: Time) => FrameStats | undefined) | undefined, samples = 24): Time {
  const snap = (t: Time) => Math.round(t * fps) / fps;
  let best = snap(duration * 0.1), score = -Infinity;
  if (stats && duration > 0) {
    for (let i = 0; i < samples; i++) {
      const t = snap(duration * (0.05 + (0.9 * (i + 0.5)) / samples));
      const s = stats(t);
      if (!s) continue;
      const v = interest(s);
      if (v > score) { score = v; best = t; }
    }
  }
  return best;
}

export interface Cue { start: Time; end: Time; text: string }

// TODO(captions): use march/captions formats when it lands.
/** Cues of a caption (text) track: each clip's text (clip.text, else source.text, else its name), in time order. */
export function toCues(p: Project, track: string): Cue[] {
  return trackClips(p, track).map((c) => {
    const s = c.source as { text?: unknown } | undefined;
    const text = c.text ?? (typeof s?.text === "string" ? s.text : c.name ?? "");
    return { start: c.start, end: endOf(c), text: text.replace(/\r\n?/g, "\n").replace(/\n{2,}/g, "\n").trim() };
  }).filter((c) => c.text && c.end > c.start);
}

// TODO(captions): use march/captions formats when it lands.
/** SubRip text. */
export const writeSrt = (cues: readonly Cue[]): string =>
  cues.map((c, i) => `${i + 1}\n${cueTime(c.start, ",")} --> ${cueTime(c.end, ",")}\n${c.text.replace(/-->/g, "→")}\n`).join("\n");

// TODO(captions): use march/captions formats when it lands.
/** WebVTT captions. */
export const writeVtt = (cues: readonly Cue[]): string =>
  `WEBVTT\n\n${cues.map((c) => `${cueTime(c.start)} --> ${cueTime(c.end)}\n${vttText(c.text)}\n`).join("\n")}`;
