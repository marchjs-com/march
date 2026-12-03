// MicroDVD (.sub) for march/captions: "{start}{end}text" in frames, "|" breaks lines, a "{1}{1}23.976" first line gives
// the frame rate. Style codes: {y:i} {y:b} {y:u} {y:s} (lower case: this line, upper case {Y:..}: the whole cue),
// {c:$BBGGRR} color, {f:font}, {s:size}. fps: options.fps, else the header, else 23.976.
import type { CaptionCodec, Cue, CueSpan, CueStyle, CueTrack } from "../model.ts";

const r3 = (n: number): number => Math.round(n * 1000) / 1000;
const hex2 = (n: number): string => n.toString(16).padStart(2, "0");

/** Read "{y:i,b}{c:$0000FF}" codes at the start of a line into a style. */
function codes(line: string, whole: CueStyle): { rest: string; style: CueStyle } {
  const style: CueStyle = {};
  let rest = line, m: RegExpExecArray | null;
  while ((m = /^\{([a-zA-Z]):([^}]*)\}/.exec(rest))) {
    rest = rest.slice(m[0].length);
    const target = m[1] === m[1]!.toUpperCase() ? whole : style, v = m[2]!.trim(), k = m[1]!.toLowerCase();
    if (k === "y") {
      for (const f of v.toLowerCase().split(",")) {
        const key = ({ i: "italic", b: "bold", u: "underline", s: "strike" } as const)[f.trim() as "i"];
        if (key) target[key] = true;
      }
    } else if (k === "c" && /^\$[0-9a-f]{6}$/i.test(v)) target.color = `#${v.slice(5, 7)}${v.slice(3, 5)}${v.slice(1, 3)}`.toLowerCase();
    else if (k === "f" && v) target.font = v;
    else if (k === "s" && +v > 0) target.size = r3(+v / 20);
  }
  return { rest, style };
}

/** Read MicroDVD text into a track. @tr MicroDVD metnini bir parçaya okur. */
export function parse(text: string, options?: { fps?: number | undefined }): CueTrack {
  const cues: Cue[] = [], warnings: { line: number; message: string }[] = [];
  let fps = options?.fps ?? 0;
  const raw = text.replace(/^﻿/, "").split(/\r\n|\r|\n/);
  raw.forEach((line, i) => {
    if (!line.trim()) return;
    const m = /^\{(\d+)\}\{(\d*)\}(.*)$/.exec(line.trim());
    if (!m) { warnings.push({ line: i + 1, message: "not a {start}{end} line" }); return; }
    if (!cues.length && m[1] === m[2] && /^\d+(\.\d+)?$/.test(m[3]!.trim()) && Number(m[1]) <= 1) {
      if (!fps) fps = Number(m[3]);
      return;
    }
    const rate = fps || 23.976;
    const cue: Cue = { start: r3(Number(m[1]) / rate), end: r3(Number(m[2] || m[1]) / rate), text: "" };
    const whole: CueStyle = {}, spans: CueSpan[] = [];
    m[3]!.split("|").forEach((l, j) => {
      const { rest, style } = codes(l, whole);
      const t = (j ? "\n" : "") + rest;
      spans.push(Object.keys(style).length ? { text: t, style } : { text: t });
    });
    cue.text = spans.map((s) => s.text).join("");
    if (Object.keys(whole).length) cue.style = whole;
    if (spans.some((s) => s.style)) cue.spans = spans;
    cues.push(cue);
  });
  fps = fps || 23.976;
  cues.sort((a, b) => a.start - b.start);
  const track: CueTrack = { cues, format: "microdvd", fps };
  if (warnings.length) track.warnings = warnings;
  return track;
}

function code(st: CueStyle | undefined, upper: boolean): string {
  if (!st) return "";
  const y = [st.italic && "i", st.bold && "b", st.underline && "u", st.strike && "s"].filter(Boolean).join(",");
  const L = (c: string): string => (upper ? c.toUpperCase() : c);
  let out = y ? `{${L("y")}:${y}}` : "";
  const m = /^#([0-9a-f]{6})$/i.exec(st.color ?? "");
  if (m) { const h = m[1]!.toUpperCase(); out += `{${L("c")}:$${h.slice(4, 6)}${h.slice(2, 4)}${h.slice(0, 2)}}`; }
  if (st.font) out += `{${L("f")}:${st.font.replace(/[{}|]/g, "")}}`;
  if (st.size) out += `{${L("s")}:${+(st.size * 20).toFixed(2)}}`;
  return out;
}

/** Write a track as MicroDVD (with a "{1}{1}fps" first line). @tr Bir parçayı MicroDVD olarak yazar. */
export function write(track: CueTrack, options?: { fps?: number | undefined }): string {
  const fps = options?.fps ?? track.fps ?? 23.976;
  const out = [`{1}{1}${fps}`];
  for (const c of track.cues) {
    // One style per line: a line's first styled run gives it.
    const lines: { text: string; style?: CueStyle | undefined }[] = [];
    if (c.spans?.length) {
      let cur = { text: "", style: undefined as CueStyle | undefined };
      lines.push(cur);
      for (const s of c.spans) {
        const parts = s.text.split("\n");
        parts.forEach((p, i) => {
          if (i) lines.push((cur = { text: "", style: undefined }));
          cur.text += p;
          if (p && s.style && !cur.style) cur.style = s.style;
        });
      }
    } else for (const l of c.text.split("\n")) lines.push({ text: l });
    const body = lines.map((l) => code(l.style, false) + l.text.replace(/\|/g, "/")).join("|");
    out.push(`{${Math.round(c.start * fps)}}{${Math.round(c.end * fps)}}${code(c.style, true)}${body}`);
  }
  return out.join("\n") + "\n";
}

const codec: CaptionCodec = { parse, write };
export default codec;
