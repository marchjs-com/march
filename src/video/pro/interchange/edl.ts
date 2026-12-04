// CMX 3600 edit decision lists (march/video/pro/interchange/edl): write one picture track and up to four audio
// channels of a sequence as events (cuts, dissolves, wipes, M2 speed lines, clip-name and marker comments), and read
// an EDL back into a project, tolerantly (unknown lines become warnings).
//
// Pseudocode:
//   READ prop project (one sequence), record start, drop frame
//   DERIVE events (V / A / A2…; same source on picture and sound merges into B / AA / AA/V), sorted by record time
//   DERIVE transition lines (outgoing cut + incoming D / Wnnn with a frame count), M2 for speed ≠ 1 (negative: reverse)
//   FORMAT time (frames → timecode, drop frame through timecode.ts)
//   PARSE edl lines (TITLE, FCM, events, M2, comments; others → warnings)
//   EXTEND media lookup (reel / clip name / file → resolver hook)
//   EMIT project
import { type Clip, type Marker, type MediaRef, type Project, type Track, emptyProject, newId } from "../model.ts";
import { framesToTimecode, isDropFrame, timecodeToFrames } from "../timecode.ts";
import {
  type ImportOptions, type ImportResult, type TransitionRef, MAX_SIZE, allSequences, endOf, mediaById, mediaTable,
  signedSpeed, tidy, transitionOf, withSpeed, withTransition,
} from "./common.ts";

export interface EdlWriteOptions {
  /** Sequence id (default the project itself; a nested sequence by id). */
  sequence?: string | undefined;
  title?: string | undefined;
  /** Record timecode of the sequence start in seconds (default 3600 = 01:00:00:00). */
  start?: number | undefined;
  /** Drop-frame timecode (default: from the sequence rate). */
  drop?: boolean | undefined;
  /** Picture track id (default the first video track). */
  video?: string | undefined;
  /** Audio track ids for A, A2, A3, A4 (default the first audio tracks). */
  audio?: readonly string[] | undefined;
  /** Reel name of a media (default meta.reel, else the file name); sanitized to 8 characters. */
  reel?: ((m: MediaRef) => string) | undefined;
}

/** A reel name CMX 3600 accepts: up to 8 of A–Z, 0–9, _ ("AX" when nothing is left). */
export function reelName(s: string): string {
  const r = s.replace(/^.*[\\/]/, "").replace(/\.[A-Za-z0-9]{1,5}$/, "").toUpperCase().replace(/[^A-Z0-9_]+/g, "_").replace(/^_+|_+$/g, "");
  return r.slice(0, 8) || "AX";
}

interface Ev {
  rec: number; recOut: number; src: number; srcOut: number; srcEnd: number; speed: number;
  reel: string; chans: string[]; clip: Clip; name: string | undefined; file: string | undefined;
}

const CH = ["A", "A2", "A3", "A4"];

function mergeChannels(ch: string[]): string {
  const s = new Set(ch);
  const v = s.has("V"), a1 = s.has("A"), a2 = s.has("A2");
  if (s.size === 1) return ch[0]!;
  if (v && a1 && a2 && s.size === 3) return "AA/V";
  if (v && a1 && s.size === 2) return "B";
  if (a1 && a2 && s.size === 2) return "AA";
  return ch[0]!;
}

/** M2 frame rate: one decimal as usual, more when the speed needs them (14.985 for half speed at 29.97). */
function m2Rate(r: number): string {
  let s = Math.abs(r).toFixed(1);
  for (let d = 2; d <= 4 && Math.abs(parseFloat(s) - Math.abs(r)) > 1e-9; d++) s = Math.abs(r).toFixed(d);
  return (r < 0 ? "-" : "") + s.padStart(5, "0");
}

function wipeCode(t: TransitionRef): string {
  if (!/wipe/i.test(t.id)) return "D";
  const code = Math.max(0, Math.min(999, Math.round(Number(t["smpte"] ?? 1)) || 1));
  return `W${String(code).padStart(3, "0")}`;
}

const COLORS = ["RED", "GREEN", "BLUE", "CYAN", "MAGENTA", "YELLOW", "BLACK", "WHITE", "ORANGE", "PURPLE", "PINK"];

/** Writes a sequence as a CMX 3600 EDL. */
export function writeEdl(p: Project, opts: EdlWriteOptions = {}): string {
  const seq = opts.sequence ? allSequences(p).find((s) => s.id === opts.sequence) : p;
  if (!seq) return "";
  const fps = seq.fps, drop = opts.drop ?? isDropFrame(fps);
  const start = Math.round((opts.start ?? 3600) * fps);
  const F = (t: number) => Math.round(t * fps);
  const tc = (f: number) => framesToTimecode(f, fps, drop);
  const media = mediaById(p);
  const vt = seq.tracks.find((t) => (opts.video ? t.id === opts.video : t.kind === "video"));
  const at = opts.audio ? opts.audio.map((id) => seq.tracks.find((t) => t.id === id)).filter((t): t is Track => !!t) : seq.tracks.filter((t) => t.kind === "audio").slice(0, 4);
  const evs: Ev[] = [];
  const byKey = new Map<string, Ev>();
  const add = (t: Track, ch: string) => {
    for (const c of seq.clips.filter((x) => x.track === t.id)) {
      const mid = c.source && "media" in c.source ? String(c.source.media) : undefined;
      const m = mid ? media.get(mid) : undefined;
      const file = m?.src ?? c.src;
      if (!file && !m) continue; // generators and text have no reel
      const reel = reelName(m ? opts.reel?.(m) ?? String(m.meta?.["reel"] ?? m.name ?? m.src ?? m.id) : file ?? "AX");
      const off = m?.meta?.["timecode"] ? timecodeToFrames(String(m.meta["timecode"]), fps) : 0;
      const sp = signedSpeed(c);
      const rec = F(c.start) + start, recOut = F(endOf(c)) + start, s = F(c.in) + off;
      const key = `${mid ?? file}|${rec}|${recOut}|${s}|${sp}`;
      const same = byKey.get(key);
      if (same && !same.chans.includes(ch)) { same.chans.push(ch); continue; }
      const e: Ev = { rec, recOut, src: s, srcOut: s + (recOut - rec), srcEnd: F(sp < 0 ? c.in : c.out) + off, speed: sp, reel, chans: [ch], clip: c, name: c.name ?? m?.name, file };
      byKey.set(key, e);
      evs.push(e);
    }
  };
  if (vt) add(vt, "V");
  at.forEach((t, i) => add(t, CH[i]!));
  const order = (e: Ev) => (e.chans[0] === "V" ? 0 : 1 + CH.indexOf(e.chans[0]!));
  evs.sort((a, b) => a.rec - b.rec || order(a) - order(b));
  const lines = [`TITLE: ${(opts.title ?? seq.name ?? "Untitled").replace(/[\r\n]+/g, " ").slice(0, 70)}`, `FCM: ${drop ? "DROP FRAME" : "NON-DROP FRAME"}`, ""];
  const line = (n: number, reel: string, ch: string, type: string, dur: number | undefined, s: number, so: number, r: number, ro: number) =>
    `${String(n).padStart(3, "0")}  ${reel.padEnd(8)} ${ch.padEnd(5)} ${type.padEnd(4)} ${dur === undefined ? "   " : String(dur).padStart(3, "0")} ${tc(s)} ${tc(so)} ${tc(r)} ${tc(ro)}`;
  const markers = [...seq.markers].sort((a, b) => a.time - b.time);
  let mi = 0, n = 0;
  const loc = (m: Marker) => {
    const c = (m.color ?? "").toUpperCase();
    return `*LOC: ${tc(F(m.time) + start)} ${(COLORS.includes(c) ? c : "RED").padEnd(7)} ${(m.label ?? "").replace(/[\r\n]+/g, " ")}`.trimEnd();
  };
  const flushMarkers = (until: number) => { while (mi < markers.length && F(markers[mi]!.time) + start < until) lines.push(loc(markers[mi++]!)); };
  const lastOn = new Map<string, Ev>();
  for (const e of evs) {
    flushMarkers(e.rec);
    n++;
    const ch = mergeChannels(e.chans);
    const tin = transitionOf(e.clip, "in");
    const d = tin ? Math.round(tin.duration * fps) : 0;
    const prev = lastOn.get(ch);
    if (tin && d > 0) {
      const touching = prev && prev.recOut === e.rec;
      const outSrc = touching ? prev.srcEnd : 0;
      lines.push(line(n, touching ? prev.reel : "BL", ch, "C", undefined, outSrc, outSrc, e.rec, e.rec));
      lines.push(line(n, e.reel, ch, wipeCode(tin), d, e.src, e.srcOut, e.rec, e.recOut));
    } else lines.push(line(n, e.reel, ch, "C", undefined, e.src, e.srcOut, e.rec, e.recOut));
    if (Math.abs(e.speed - 1) > 1e-9) lines.push(`M2   ${e.reel.padEnd(8)}       ${m2Rate(e.speed * fps)}                ${tc(e.src)}`);
    if (e.name) lines.push(`* FROM CLIP NAME: ${e.name.replace(/[\r\n]+/g, " ")}`);
    if (e.file) lines.push(`* SOURCE FILE: ${e.file.replace(/[\r\n]+/g, " ")}`);
    lines.push("");
    lastOn.set(ch, e);
    const tout = transitionOf(e.clip, "out");
    const od = tout ? Math.round(tout.duration * fps) : 0;
    if (tout && od > 0 && !evs.some((x) => x !== e && x.rec === e.recOut && mergeChannels(x.chans) === ch)) {
      n++;
      lines.push(line(n, e.reel, ch, "C", undefined, e.srcEnd, e.srcEnd, e.recOut, e.recOut));
      lines.push(line(n, "BL", ch, wipeCode(tout), od, 0, od, e.recOut, e.recOut + od));
      lines.push("");
    }
  }
  flushMarkers(Infinity);
  return lines.join("\n").replace(/\n+$/, "") + "\n";
}

export interface EdlReadOptions extends ImportOptions {
  /** Frame rate of the timecodes (default 25; 29.97 when the file says DROP FRAME). */
  fps?: number | undefined;
  width?: number | undefined;
  height?: number | undefined;
  /** Record timecode of the sequence start in seconds (default: the hour of the first event). */
  start?: number | undefined;
}

const TC = "(\\d{1,2}[:;.]\\d{2}[:;.]\\d{2}[:;.]\\d{2})";
const EVENT = new RegExp(`^(\\d{1,6})\\s+(\\S+)\\s+(\\S+)\\s+(C|D|W\\d{1,3}|K[BO]?)\\s+(?:(\\d{1,4})\\s+)?${TC}\\s+${TC}\\s+${TC}\\s+${TC}\\s*$`, "i");
const M2 = new RegExp(`^M2\\s+(\\S+)\\s+(-?\\d+(?:\\.\\d+)?)\\s+${TC}`, "i");
const LOC = new RegExp(`^\\*\\s*LOC:\\s*${TC}\\s+(\\w+)?\\s*(.*)$`, "i");

function channelsOf(ch: string): string[] | undefined {
  const c = ch.toUpperCase();
  if (c === "V") return ["V"];
  if (c === "A" || c === "A1") return ["A"];
  if (/^A[2-4]$/.test(c)) return [c];
  if (c === "B" || c === "A/V") return ["V", "A"];
  if (c === "AA") return ["A", "A2"];
  if (c === "AA/V") return ["V", "A", "A2"];
  if (c === "NONE") return [];
  return undefined;
}

interface Raw {
  num: string; reel: string; chans: string[]; type: string; dur: number;
  s: number; so: number; r: number; ro: number;
  name?: string | undefined; file?: string | undefined; speed?: number | undefined;
}

/** Reads a CMX 3600 EDL into a project (one sequence). */
export function readEdl(text: string, opts: EdlReadOptions = {}): ImportResult {
  if (typeof text !== "string") return { ok: false, error: "not text" };
  if (text.length > (opts.maxSize ?? MAX_SIZE)) return { ok: false, error: "file too large" };
  const warnings: string[] = [];
  let title = "EDL";
  let drop = false;
  let fps = opts.fps ?? 25;
  const raws: Raw[] = [];
  const locs: { r: number; color: string; name: string }[] = [];
  let last: Raw | undefined;
  const frames = (x: string) => timecodeToFrames(drop ? x.replace(/:(\d+)$/, ";$1") : x, fps);
  text.split(/\r\n|\r|\n/).forEach((ln, k) => {
    const s = ln.trim();
    if (!s) return;
    let m: RegExpExecArray | null;
    if ((m = /^TITLE:\s*(.*)$/i.exec(s))) { title = m[1]!.trim() || title; return; }
    if ((m = /^FCM:\s*(.*)$/i.exec(s))) {
      drop = /^DROP/i.test(m[1]!.trim());
      if (drop && opts.fps === undefined) fps = 29.97;
      return;
    }
    if ((m = EVENT.exec(s))) {
      const chans = channelsOf(m[3]!);
      if (!chans) { warnings.push(`line ${k + 1}: unknown channel ${m[3]}`); return; }
      const r: Raw = { num: m[1]!, reel: m[2]!, chans, type: m[4]!.toUpperCase(), dur: m[5] ? parseInt(m[5], 10) : 0, s: frames(m[6]!), so: frames(m[7]!), r: frames(m[8]!), ro: frames(m[9]!) };
      if (r.ro < r.r || r.so < r.s) { warnings.push(`line ${k + 1}: out before in`); return; }
      // The outgoing line of a transition is a zero-length cut: only the incoming clip is kept.
      if (last && last.num === r.num && r.type !== "C" && last.ro === last.r) raws.pop();
      raws.push(r);
      last = r;
      return;
    }
    if ((m = M2.exec(s))) {
      const tgt = [...raws].reverse().find((r) => r.reel === m![1]);
      if (tgt) tgt.speed = Math.round((parseFloat(m[2]!) / fps) * 1e6) / 1e6;
      else warnings.push(`line ${k + 1}: M2 for unknown reel ${m[1]}`);
      return;
    }
    if ((m = /^\*\s*FROM CLIP NAME:\s*(.*)$/i.exec(s))) { if (last) last.name = m[1]!.trim(); return; }
    if ((m = /^\*\s*SOURCE FILE:\s*(.*)$/i.exec(s))) { if (last) last.file = m[1]!.trim(); return; }
    if ((m = LOC.exec(s))) { locs.push({ r: frames(m[1]!), color: (m[2] ?? "").toLowerCase(), name: m[3]!.trim() }); return; }
    if (s.startsWith("*")) return;
    warnings.push(`line ${k + 1}: not understood: ${s.slice(0, 60)}`);
  });
  if (!raws.length && !locs.length) return { ok: false, error: "no events found" };
  const first = Math.min(...raws.map((r) => r.r), ...locs.map((l) => l.r));
  // Default record start: the hour the first event is in (01:00:00;00 is 107892 frames in drop frame).
  const hour = parseInt(framesToTimecode(first, fps, drop).slice(0, 2), 10) || 0;
  const start = opts.start !== undefined ? Math.round(opts.start * fps) : timecodeToFrames(`${hour}:00:00${drop ? ";" : ":"}00`, fps);
  const media = mediaTable(opts, warnings);
  const tracks = new Map<string, Track>();
  const clips: Clip[] = [];
  const trackOf = (ch: string): string => {
    const id = ch === "V" ? "v1" : ch === "A" ? "a1" : `a${ch.slice(1)}`;
    if (!tracks.has(id)) tracks.set(id, { id, kind: ch === "V" ? "video" : "audio" });
    return id;
  };
  const T = (f: number) => f / fps;
  // A reel named once is the same clip in the events that do not repeat the name.
  const named = new Map<string, string>();
  for (const r of raws) if (r.name && !named.has(r.reel)) named.set(r.reel, r.name);
  for (const r of raws) if (!r.name && named.has(r.reel)) r.name = named.get(r.reel);
  for (const r of raws) {
    const tr: TransitionRef | undefined = r.type === "C" ? undefined
      : r.type === "D" ? { id: "dissolve", duration: T(r.dur) }
      : r.type.startsWith("W") ? { id: "wipe", duration: T(r.dur), smpte: parseInt(r.type.slice(1), 10) }
      : { id: "key", duration: T(r.dur) };
    if (/^(BL|BLK|BLACK)$/i.test(r.reel)) {
      // A transition into black: the fade out of the clip that ends there.
      if (tr) for (const ch of r.chans) {
        const t = trackOf(ch);
        const i = clips.findIndex((c) => c.track === t && Math.round(endOf(c) * fps) === r.r - start);
        if (i >= 0) clips[i] = withTransition(clips[i]!, "out", tr);
      }
      continue;
    }
    const speed = r.speed ?? 1;
    const len = r.ro - r.r;
    const mid = media.get({ reel: r.reel, name: r.name, src: r.file });
    const m = media.list().find((x) => x.id === mid);
    const off = m?.meta?.["timecode"] ? timecodeToFrames(String(m.meta["timecode"]), fps) : 0;
    const inT = T(r.s - off), outT = inT + T(len) * Math.abs(speed);
    media.get({ reel: r.reel, name: r.name, src: r.file, duration: outT });
    const link = r.chans.length > 1 ? newId("l") : undefined;
    for (const ch of r.chans) {
      let c: Clip = tidy({ id: newId("c"), track: trackOf(ch), start: T(r.r - start), in: inT, out: outT, source: { media: mid }, src: media.src(mid), name: r.name, link });
      c = withSpeed(c, speed);
      if (tr) c = withTransition(c, "in", tr);
      clips.push(c);
    }
  }
  const markers: Marker[] = locs.map((l) => tidy({ id: newId("m"), time: T(l.r - start), label: l.name, color: l.color && l.color !== "red" ? l.color : undefined }));
  const order = ["v1", "a1", "a2", "a3", "a4"];
  const project = emptyProject({
    name: title, fps, width: opts.width ?? 1920, height: opts.height ?? 1080,
    tracks: [...tracks.values()].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id)), clips, markers, media: media.list(),
  });
  return { ok: true, project, warnings };
}
