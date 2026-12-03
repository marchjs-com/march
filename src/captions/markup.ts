// The <b>/<i>/<u>/<font>/<c.x>/<v Name>/<ruby>/<00:00:01.000> markup SRT and WebVTT share: read into spans and inline
// times, write back. Never builds HTML; text only.
import type { Cue, CueSpan, CueStyle, CueWord } from "./model.ts";
import { parseTime, formatTime } from "./time.ts";

const ENT: Record<string, string> = { amp: "&", lt: "<", gt: ">", nbsp: " ", lrm: "‎", rlm: "‏", quot: '"', apos: "'" };
/** Decode the few entities subtitle files use (&amp; &lt; &#123; …). */
export const unescape = (s: string): string => s.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, e: string) =>
  e[0] === "#" ? String.fromCodePoint(e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : ENT[e.toLowerCase()] ?? m);

interface Frame { tag: string; style: CueStyle; voice?: string | undefined; className?: string | undefined }
/** Read markup: the plain text, the styled runs (only when any run is styled), the first voice and inline times. */
export interface Markup { text: string; spans?: CueSpan[] | undefined; voice?: string | undefined; times: [number, number][] }

export function readMarkup(src: string): Markup {
  const stack: Frame[] = [{ tag: "", style: {} }], spans: CueSpan[] = [], times: [number, number][] = [];
  let text = "", rt = false, voice: string | undefined;
  for (const m of src.matchAll(/<(\/?)([^\s>.\/]*)((?:\.[^\s>.]+)*)(?:\s+([^>]*))?>|[^<]+|</g)) {
    if (m[0][0] !== "<" || m[0] === "<") {
      const s = unescape(m[0]);
      const last = spans[spans.length - 1];
      if (rt) { if (last) last.ruby = (last.ruby ?? "") + s; continue; }
      const top = stack[stack.length - 1]!;
      spans.push({ text: s, ...(Object.keys(top.style).length ? { style: { ...top.style } } : {}), ...(top.voice ? { voice: top.voice } : {}), ...(top.className ? { className: top.className } : {}) });
      text += s;
      continue;
    }
    const close = !!m[1], tag = (m[2] ?? "").toLowerCase(), cls = m[3] ? m[3].slice(1).split(".").filter((c) => /^[\w-]+$/.test(c)) : [], arg = (m[4] ?? "").trim();
    if (/^\d/.test(tag)) { const at = parseTime(tag + (m[3] ?? "")); if (!isNaN(at)) times.push([text.length, at]); continue; }
    if (tag === "rt") { rt = !close; continue; }
    if (tag === "br") { spans.push({ text: "\n" }); text += "\n"; continue; }
    if (close) { if (stack.length > 1 && stack.some((f) => f.tag === tag)) while (stack.pop()!.tag !== tag); continue; }
    const top = stack[stack.length - 1]!, style: CueStyle = { ...top.style }, f: Frame = { tag, style, voice: top.voice, className: cls[0] ?? top.className };
    if (tag === "b") style.bold = true;
    else if (tag === "i") style.italic = true;
    else if (tag === "u") style.underline = true;
    else if (tag === "s") style.strike = true;
    else if (tag === "v") { f.voice = unescape(arg); voice ??= f.voice; }
    else if (tag === "font") {
      const color = /color\s*=\s*["']?([^"'\s>]+)/i.exec(arg)?.[1], face = /face\s*=\s*["']([^"']+)["']/i.exec(arg)?.[1];
      if (color) style.color = color;
      if (face) style.font = face;
    } else if (tag !== "c" && tag !== "lang" && tag !== "ruby" && tag !== "span") continue;
    stack.push(f);
  }
  const styled = spans.some((s) => s.style || s.voice || s.ruby || s.className);
  return { text, spans: styled ? merge(spans) : undefined, voice, times };
}

/** Join neighbouring runs that look the same. */
function merge(spans: CueSpan[]): CueSpan[] {
  const out: CueSpan[] = [];
  for (const s of spans) {
    const p = out[out.length - 1];
    if (p && !p.ruby && !s.ruby && JSON.stringify({ ...p, text: 0 }) === JSON.stringify({ ...s, text: 0 })) p.text += s.text;
    else out.push({ ...s });
  }
  return out;
}

/** Words from inline times: each run between two times, the first from `start`, the last up to `end`. */
export function wordsFrom(text: string, times: [number, number][], start: number, end: number): CueWord[] | undefined {
  if (!times.length) return undefined;
  const cuts: [number, number][] = times[0]![0] > 0 ? [[0, start], ...times] : times;
  const words = cuts.map(([at, t0], i) => ({ start: t0, end: cuts[i + 1]?.[1] ?? end, text: text.slice(at, cuts[i + 1]?.[0] ?? text.length) }));
  return words.filter((w) => w.text);
}

const esc = (s: string): string => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Write a cue's runs as SRT or WebVTT markup (WebVTT: escaped, classes, voices, ruby, word times). */
export function writeMarkup(cue: Cue, vtt: boolean): string {
  const e = vtt ? esc : (s: string): string => s;
  if (!cue.spans) {
    if (vtt && cue.words?.length) return cue.words.map((w, i) => (i ? `<${formatTime(w.start, "vtt")}>` : "") + esc(w.text)).join("");
    return vtt && cue.speaker ? `<v ${esc(cue.speaker)}>${esc(cue.text)}` : e(cue.text);
  }
  return cue.spans.map((s) => {
    const st = s.style ?? {};
    let out = e(s.text);
    if (s.ruby && vtt) out = `<ruby>${out}<rt>${esc(s.ruby)}</rt></ruby>`;
    if (st.color && !vtt) out = `<font color="${st.color}">${out}</font>`;
    if (st.underline) out = `<u>${out}</u>`;
    if (st.italic) out = `<i>${out}</i>`;
    if (st.bold) out = `<b>${out}</b>`;
    if (s.className && vtt) out = `<c.${s.className}>${out}</c>`;
    if (s.voice && vtt) out = `<v ${esc(s.voice)}>${out}</v>`;
    return out;
  }).join("");
}

/** "[door slams]" / "(laughs)" alone: a sound cue. */
export const isSound = (text: string): boolean => /^\s*(\[[^\]]+\]|\([^)]+\)|♪+)\s*$/.test(text);
