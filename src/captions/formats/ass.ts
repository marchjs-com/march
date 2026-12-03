// ASS / SSA (Advanced SubStation Alpha v4+, SubStation Alpha v4) for march/captions: [Script Info] → meta, styles →
// track.styles, Dialogue lines with override tags ({\b1} {\i1} {\c&H..&} {\an8} {\pos(x,y)} {\k..} karaoke) → cues.
// The writer writes ASS (v4.00+): Script Info, a Default style plus the styles cues use, Dialogue lines (\k when words).
import type { CaptionCodec, Cue, CuePosition, CueSpan, CueStyle, CueTrack, CueWord } from "../model.ts";
import { formatTime, parseTime } from "../time.ts";

const r3 = (n: number): number => Math.round(n * 1000) / 1000;
const r2 = (n: number): number => Math.round(n * 100) / 100;
const hex2 = (n: number): string => n.toString(16).padStart(2, "0");

/** &HAABBGGRR, &HBBGGRR& or a decimal (SSA) → #rrggbb. @tr ASS rengini #rrggbb'ye çevirir. */
function color(v: string | undefined): string | undefined {
  if (!v) return undefined;
  const s = v.trim(), m = /^&H([0-9a-f]+)&?$/i.exec(s);
  const n = m ? parseInt(m[1]!, 16) : /^-?\d+$/.test(s) ? Number(s) : NaN;
  if (!Number.isFinite(n)) return undefined;
  return "#" + hex2(n & 255) + hex2((n >>> 8) & 255) + hex2((n >>> 16) & 255);
}

function assColor(c: string | undefined, fallback: string): string {
  let m = /^#([0-9a-f]{6})$/i.exec(c ?? "");
  if (!m && /^#[0-9a-f]{3}$/i.test(c ?? "")) m = /^#(.{6})$/.exec("#" + c!.slice(1).replace(/./g, "$&$&"));
  if (!m) return fallback;
  const h = m[1]!.toUpperCase();
  return `&H00${h.slice(4, 6)}${h.slice(2, 4)}${h.slice(0, 2)}`;
}

// SSA v4 alignment (1–3 bottom, +4 top, +8 middle) → numpad 1–9.
const legacy = (a: number): number => (a & 3 || 2) + (a & 4 ? 6 : a & 8 ? 3 : 0);
const on = (v: string | undefined): boolean => !!v && v.trim() !== "0";

interface Ctx { resX: number; resY: number; wrap2: boolean; ssa: boolean }

/** Read one Dialogue text (override tags, \N, karaoke) into a cue's text, spans, words and position. */
function body(raw: string, start: number, ctx: Ctx, cue: Cue): void {
  let cur: CueStyle = {}, drawing = false, k = 0, word: CueWord | null = null;
  const runs: { text: string; style: CueStyle }[] = [], words: CueWord[] = [], pos: CuePosition = {};
  const push = (t: string): void => {
    if (drawing || !t) return;
    const last = runs[runs.length - 1];
    if (last && last.style === cur) last.text += t; else runs.push({ text: t, style: cur });
    if (word) word.text += t;
  };
  const set = (patch: CueStyle): void => { cur = { ...cur, ...patch }; };
  const tag = (t: string): void => {
    let m: RegExpExecArray | null;
    if ((m = /^([bius])(\d+)$/.exec(t))) {
      const v = Number(m[2]), key = ({ b: "bold", i: "italic", u: "underline", s: "strike" } as const)[m[1] as "b"];
      set({ [key]: m[1] === "b" ? v === 1 || v >= 600 : v === 1 });
    } else if ((m = /^([134]?)c(&H[0-9a-f]+&?)$/i.exec(t))) {
      set({ [m[1] === "3" ? "outline" : m[1] === "4" ? "background" : "color"]: color(m[2]) });
    } else if ((m = /^fn(.*)$/.exec(t))) set({ font: m[1]!.trim() || undefined });
    else if ((m = /^fs([\d.]+)$/.exec(t))) set({ size: r3(Number(m[1]) / 20) });
    else if ((m = /^an([1-9])$/.exec(t))) pos.anchor = Number(m[1]);
    else if ((m = /^a(\d+)$/.exec(t))) pos.anchor = legacy(Number(m[1]));
    else if ((m = /^(?:pos|move)\(\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)/.exec(t))) {
      pos.position = r2((Number(m[1]) / ctx.resX) * 100);
      pos.line = `${r2((Number(m[2]) / ctx.resY) * 100)}%`;
    } else if ((m = /^(?:kf|ko|k|K)(\d+)$/.exec(t))) {
      if (word?.text) words.push(word);
      const s = r3(start + k / 100);
      k += Number(m[1]);
      word = { start: s, end: r3(start + k / 100), text: "" };
    } else if ((m = /^r/.exec(t))) cur = {};
    else if ((m = /^p(\d+)$/.exec(t))) drawing = Number(m[1]) > 0;
  };
  for (let i = 0; i < raw.length;) {
    const c = raw[i]!;
    if (c === "{") {
      const j = raw.indexOf("}", i);
      if (j < 0) { push(raw.slice(i)); break; }
      for (const t of raw.slice(i + 1, j).split("\\")) if (t.trim()) tag(t.trim());
      i = j + 1;
    } else if (c === "\\" && /[Nnh]/.test(raw[i + 1] ?? "")) {
      const n = raw[i + 1];
      push(n === "N" || (n === "n" && ctx.wrap2) ? "\n" : n === "h" ? " " : " ");
      i += 2;
    } else { push(c); i++; }
  }
  if (word && (word as CueWord).text) words.push(word);
  const spans: CueSpan[] = [];
  for (const r of runs) {
    const style: CueStyle = {};
    for (const [key, v] of Object.entries(r.style)) if (v !== undefined && v !== false) (style as Record<string, unknown>)[key] = v;
    const last = spans[spans.length - 1];
    if (last && JSON.stringify(last.style ?? {}) === JSON.stringify(style)) last.text += r.text;
    else spans.push(Object.keys(style).length ? { text: r.text, style } : { text: r.text });
  }
  cue.text = runs.map((r) => r.text).join("");
  if (spans.some((s) => s.style)) cue.spans = spans;
  if (words.length) cue.words = words;
  if (Object.keys(pos).length) cue.position = { ...cue.position, ...pos };
}

/** Read ASS or SSA text into a track. @tr ASS ya da SSA metnini bir parçaya okur. */
export function parseAss(text: string): CueTrack {
  const meta: Record<string, string> = {}, styles: Record<string, CueStyle> = {}, anchors: Record<string, number> = {};
  const cues: Cue[] = [], warnings: { line: number; message: string }[] = [];
  let section = "", styleFmt: string[] = [], eventFmt: string[] = [], ssa = false;
  const ctx: Ctx = { resX: 384, resY: 288, wrap2: false, ssa: false };
  const fields = (rest: string, fmt: string[]): Record<string, string> => {
    const out: Record<string, string> = {};
    let s = rest;
    fmt.forEach((name, i) => {
      const j = i === fmt.length - 1 ? -1 : s.indexOf(",");
      out[name] = j < 0 ? s : s.slice(0, j);
      s = j < 0 ? "" : s.slice(j + 1);
    });
    return out;
  };
  const lines = text.replace(/^﻿/, "").split(/\r\n|\r|\n/);
  lines.forEach((line, n) => {
    const head = /^\s*\[([^\]]+)\]\s*$/.exec(line);
    if (head) {
      section = head[1]!.trim().toLowerCase();
      if (section === "v4 styles") ssa = true;
      return;
    }
    const m = /^\s*([^:;!][^:]*):\s?(.*)$/.exec(line);
    if (!m) return;
    const key = m[1]!.trim(), val = m[2]!, low = key.toLowerCase();
    if (section === "script info") {
      meta[low === "title" ? "title" : key] = val.trim();
      if (low === "scripttype" && /^v4\.00$/i.test(val.trim())) ssa = true;
      if (low === "playresx" && +val > 0) ctx.resX = +val;
      if (low === "playresy" && +val > 0) ctx.resY = +val;
      if (low === "wrapstyle") ctx.wrap2 = val.trim() === "2";
    } else if (section.endsWith("styles")) {
      if (low === "format") styleFmt = val.split(",").map((f) => f.trim().toLowerCase());
      else if (low === "style") {
        const f = fields(val, styleFmt.length ? styleFmt : ["name", "fontname", "fontsize", "primarycolour"]);
        const name = (f["name"] ?? "Default").trim().replace(/^\*/, "");
        const st: CueStyle = {};
        if (f["fontname"]) st.font = f["fontname"].trim();
        if (+(f["fontsize"] ?? 0) > 0) st.size = r3(Number(f["fontsize"]) / 20);
        const c = color(f["primarycolour"]), o = color(f["outlinecolour"] ?? f["tertiarycolour"]), b = color(f["backcolour"]);
        if (c) st.color = c;
        if (o) st.outline = o;
        if (b) st.background = b;
        if (on(f["bold"])) st.bold = true;
        if (on(f["italic"])) st.italic = true;
        if (on(f["underline"])) st.underline = true;
        if (on(f["strikeout"])) st.strike = true;
        styles[name] = st;
        const a = Number(f["alignment"]);
        if (a) anchors[name] = ssa || !styleFmt.includes("strikeout") ? legacy(a) : a;
      }
    } else if (section === "events") {
      if (low === "format") eventFmt = val.split(",").map((f) => f.trim().toLowerCase());
      else if (low === "dialogue") {
        const f = fields(val.replace(/^\s+/, ""), eventFmt.length ? eventFmt
          : ["layer", "start", "end", "style", "name", "marginl", "marginr", "marginv", "effect", "text"]);
        const start = r3(parseTime(f["start"] ?? "")), end = r3(parseTime(f["end"] ?? ""));
        if (!Number.isFinite(start) || !Number.isFinite(end)) { warnings.push({ line: n + 1, message: "bad time" }); return; }
        const cue: Cue = { start, end, text: "" };
        const style = (f["style"] ?? "").trim().replace(/^\*/, "") || "Default";
        cue.styleName = style;
        const speaker = (f["name"] ?? "").trim();
        if (speaker) cue.speaker = speaker;
        const a = anchors[style];
        if (a && a !== 2) cue.position = { anchor: a };
        body(f["text"] ?? "", start, ctx, cue);
        cues.push(cue);
      }
    }
  });
  ctx.ssa = ssa;
  cues.sort((a, b) => a.start - b.start);
  const track: CueTrack = { cues, format: ssa ? "ssa" : "ass" };
  if (Object.keys(meta).length) track.meta = meta;
  if (Object.keys(styles).length) track.styles = styles;
  if (warnings.length) track.warnings = warnings;
  return track;
}

const STYLE_FMT = "Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, "
  + "Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding";
const clean = (s: string): string => s.replace(/[,\r\n]/g, " ");
const esc = (s: string): string => s.replace(/\r?\n/g, "\\N").replace(/ /g, "\\h");
const flag = (v: boolean | undefined): string => (v ? "-1" : "0");

function tags(st: CueStyle | undefined): string {
  if (!st) return "";
  let t = "";
  if (st.bold) t += "\\b1";
  if (st.italic) t += "\\i1";
  if (st.underline) t += "\\u1";
  if (st.strike) t += "\\s1";
  if (st.font) t += `\\fn${st.font}`;
  if (st.size) t += `\\fs${+(st.size * 20).toFixed(2)}`;
  const c = assColor(st.color, ""), o = assColor(st.outline, ""), b = assColor(st.background, "");
  if (c) t += `\\c${c.replace("&H00", "&H")}&`;
  if (o) t += `\\3c${o.replace("&H00", "&H")}&`;
  if (b) t += `\\4c${b.replace("&H00", "&H")}&`;
  return t;
}

/** Write a track as ASS (v4.00+). @tr Bir parçayı ASS (v4.00+) olarak yazar. */
export function write(track: CueTrack): string {
  const meta = track.meta ?? {}, styles = track.styles ?? {};
  const resX = Number(meta["PlayResX"]) || 384, resY = Number(meta["PlayResY"]) || 288;
  const out = ["[Script Info]", "; Written by March", `Title: ${clean(meta["title"] ?? meta["Title"] ?? "")}`, "ScriptType: v4.00+"];
  for (const [k, v] of Object.entries(meta)) if (!/^(title|scripttype)$/i.test(k) && /^[\w ]+$/.test(k)) out.push(`${k}: ${clean(v)}`);
  const used = ["Default"];
  for (const c of track.cues) if (c.styleName && styles[c.styleName] && !used.includes(c.styleName)) used.push(c.styleName);
  out.push("", "[V4+ Styles]", `Format: ${STYLE_FMT}`);
  for (const name of used) {
    const s = styles[name] ?? {};
    out.push(`Style: ${clean(name)},${clean(s.font ?? "Arial")},${+((s.size ?? 1) * 20).toFixed(2)},${assColor(s.color, "&H00FFFFFF")},`
      + `&H000000FF,${assColor(s.outline, "&H00000000")},${assColor(s.background, "&H00000000")},${flag(s.bold)},${flag(s.italic)},`
      + `${flag(s.underline)},${flag(s.strike)},100,100,0,0,1,2,0,2,10,10,10,1`);
  }
  out.push("", "[Events]", "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text");
  for (const c of track.cues) {
    const p = c.position;
    let head = "";
    if (p?.anchor && p.anchor !== 2) head += `\\an${p.anchor}`;
    if (p?.position !== undefined && typeof p.line === "string" && p.line.endsWith("%")) {
      head += `\\pos(${r3((p.position / 100) * resX)},${r3((parseFloat(p.line) / 100) * resY)})`;
    }
    head += tags(c.style);
    let txt = head ? `{${head}}` : "";
    if (c.words?.length) {
      let t = c.start;
      for (const w of c.words) {
        const gap = Math.round((w.start - t) * 100);
        if (gap > 0) txt += `{\\k${gap}}`;
        txt += `{\\k${Math.max(0, Math.round((w.end - w.start) * 100))}}${esc(w.text)}`;
        t = w.end;
      }
    } else if (c.spans?.some((s) => s.style)) {
      let prev = false;
      for (const s of c.spans) {
        const t = tags(s.style);
        if (prev) txt += t ? `{\\r${t}}` : "{\\r}";
        else if (t) txt += `{${t}}`;
        prev = !!t;
        txt += esc(s.text);
      }
    } else txt += esc(c.text);
    const style = c.styleName && styles[c.styleName] ? c.styleName : "Default";
    out.push(`Dialogue: 0,${formatTime(c.start, "ass")},${formatTime(c.end, "ass")},${clean(style)},${clean(c.speaker ?? "")},0,0,0,,${txt}`);
  }
  return out.join("\n") + "\n";
}

/** Read ASS or SSA. @tr ASS ya da SSA okur. */
export const parse = (text: string): CueTrack => parseAss(text);

const codec: CaptionCodec = { parse, write };
export default codec;
