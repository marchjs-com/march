// SAMI (.smi) for march/captions: <SYNC Start=ms><P Class=XXCC>text. A cue lasts until the next SYNC of its language
// class ("&nbsp;" clears). Several languages live in one file as classes in <STYLE>: options.lang picks one (else the
// first). Inline <b> <i> <u> <s> <font color> <br> become spans and line breaks.
import type { CaptionCodec, Cue, CueSpan, CueStyle, CueTrack } from "../model.ts";

const r3 = (n: number): number => Math.round(n * 1000) / 1000;
const NAMED: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const decode = (s: string): string => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);?/gi, (all, e: string) =>
  e[0] === "#" ? String.fromCodePoint(e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : NAMED[e.toLowerCase()] ?? all);
const attr = (attrs: string, name: string): string | undefined =>
  new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i").exec(attrs)?.slice(1).find((v) => v !== undefined);

interface Run { text: string; style?: CueStyle | undefined; br?: boolean }

/** Whitespace like HTML: runs collapse to one space, lines are trimmed; equal neighbours merge. */
function tidy(runs: Run[]): CueSpan[] {
  const out: CueSpan[] = [];
  let lineStart = true;
  const trimEnd = (): void => {
    for (let last = out[out.length - 1]; last && / $/.test(last.text); last = out[out.length - 1]) {
      last.text = last.text.replace(/ +$/, "");
      if (last.text) break;
      out.pop();
    }
  };
  for (const r of runs) {
    if (r.br) {
      trimEnd();
      const last = out[out.length - 1];
      if (last) last.text += "\n"; else out.push({ text: "\n" });
      lineStart = true;
      continue;
    }
    let t = r.text.replace(/[ \t\r\n\f]+/g, " ");
    if (lineStart || / $/.test(out[out.length - 1]?.text ?? "")) t = t.replace(/^ /, "");
    if (!t) continue;
    const last = out[out.length - 1], st = r.style && Object.keys(r.style).length ? r.style : undefined;
    if (last && JSON.stringify(last.style) === JSON.stringify(st)) last.text += t;
    else out.push(st ? { text: t, style: st } : { text: t });
    lineStart = false;
  }
  trimEnd();
  return out;
}

/** HTML-ish fragment → runs (tags b i u s font br; others dropped, never rendered). */
function fragment(html: string): CueSpan[] {
  const runs: Run[] = [], stack: { tag: string; style: CueStyle }[] = [];
  const re = /<(\/?)([a-z]+)\b([^>]*)>|<!--[\s\S]*?-->|([^<]+)|</gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    if (m[4] !== undefined || m[0] === "<") { runs.push({ text: decode(m[4] ?? "<"), style: stack[stack.length - 1]?.style }); continue; }
    const tag = (m[2] ?? "").toLowerCase();
    if (!tag) continue;
    if (tag === "br") { runs.push({ text: "", br: true }); continue; }
    if (m[1]) {
      const i = stack.map((s) => s.tag).lastIndexOf(tag);
      if (i >= 0) stack.length = i;
      continue;
    }
    const base = stack[stack.length - 1]?.style ?? {}, st: CueStyle = { ...base };
    if (tag === "b") st.bold = true;
    else if (tag === "i") st.italic = true;
    else if (tag === "u") st.underline = true;
    else if (tag === "s" || tag === "strike") st.strike = true;
    else if (tag === "font") {
      const c = attr(m[3]!, "color"), f = attr(m[3]!, "face");
      if (c) st.color = c;
      if (f) st.font = f;
    } else continue;
    stack.push({ tag: tag === "strike" ? "s" : tag, style: st });
  }
  return tidy(runs);
}

/** Read SAMI text into a track (options.lang picks a language class). @tr SAMI metnini bir parçaya okur. */
export function parse(text: string, options?: { lang?: string | undefined }): CueTrack {
  const src = text.replace(/^﻿/, "");
  const classes: { name: string; lang?: string }[] = [];
  const css = /<style[^>]*>([\s\S]*?)<\/style>/i.exec(src)?.[1] ?? "";
  for (const m of css.matchAll(/\.([\w-]+)\s*\{([^}]*)\}/g)) {
    const lang = /(?:^|;)\s*lang\s*:\s*([^;]+)/i.exec(m[2]!)?.[1]?.trim();
    classes.push(lang ? { name: m[1]!, lang } : { name: m[1]! });
  }
  const want = options?.lang?.toLowerCase();
  const pick = (want && classes.find((c) => c.lang && (c.lang.toLowerCase() === want || c.lang.toLowerCase().split("-")[0] === want.split("-")[0])))
    || classes[0];
  const entries: { time: number; html: string }[] = [];
  const parts = src.split(/<sync\b([^>]*)>/i);
  for (let i = 1; i < parts.length; i += 2) {
    const time = Number(attr(parts[i]!, "start"));
    if (!Number.isFinite(time)) continue;
    const content = (parts[i + 1] ?? "").replace(/<\/(?:body|sami)>[\s\S]*$/i, "").replace(/<\/sync>/gi, "");
    const ps = content.split(/<p\b([^>]*)>/i);
    if (ps.length === 1) { if (content.trim()) entries.push({ time, html: content }); continue; }
    for (let j = 1; j < ps.length; j += 2) {
      const cls = attr(ps[j]!, "class");
      if (!pick || !cls || cls.toLowerCase() === pick.name.toLowerCase()) entries.push({ time, html: (ps[j + 1] ?? "").replace(/<\/p>[\s\S]*$/i, "") });
    }
  }
  const cues: Cue[] = [];
  entries.sort((a, b) => a.time - b.time);
  entries.forEach((e, i) => {
    const spans = fragment(e.html), body = spans.map((s) => s.text).join("");
    if (!body.trim()) return;
    const next = entries[i + 1];
    const cue: Cue = { start: r3(e.time / 1000), end: r3((next ? next.time : e.time + 4000) / 1000), text: body };
    if (spans.some((s) => s.style)) cue.spans = spans;
    cues.push(cue);
  });
  const track: CueTrack = { cues, format: "sami" };
  if (pick?.lang) track.lang = pick.lang;
  const title = /<title>([\s\S]*?)<\/title>/i.exec(src)?.[1]?.trim();
  if (title) track.meta = { title: decode(title) };
  return track;
}

const esc = (s: string): string => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\r?\n/g, "<br>");
const safe = (s: string): string => s.replace(/["<>&]/g, "");

function html(s: CueSpan): string {
  const st = s.style;
  if (!st) return esc(s.text);
  let open = "", close = "";
  const wrap = (o: string, c: string): void => { open += o; close = c + close; };
  if (st.color || st.font) wrap(`<font${st.color ? ` color="${safe(st.color)}"` : ""}${st.font ? ` face="${safe(st.font)}"` : ""}>`, "</font>");
  if (st.bold) wrap("<b>", "</b>");
  if (st.italic) wrap("<i>", "</i>");
  if (st.underline) wrap("<u>", "</u>");
  if (st.strike) wrap("<s>", "</s>");
  return open + esc(s.text) + close;
}

/** Write a track as SAMI (one language class). @tr Bir parçayı SAMI olarak yazar. */
export function write(track: CueTrack): string {
  const lang = track.lang?.replace(/[^\w-]/g, "");
  const cls = (lang ? lang.split("-")[0]!.toUpperCase() : "") + "CC";
  const out = ["<SAMI>", "<HEAD>", `<TITLE>${esc(track.meta?.["title"] ?? "")}</TITLE>`, '<STYLE TYPE="text/css">', "<!--",
    "P { font-family: Arial; text-align: center; color: white; }",
    `.${cls} { Name: ${lang ?? "Captions"};${lang ? ` lang: ${lang};` : ""} SAMIType: CC; }`, "-->", "</STYLE>", "</HEAD>", "<BODY>"];
  const cues = track.cues;
  cues.forEach((c, i) => {
    const body = c.spans?.length ? c.spans.map(html).join("") : esc(c.text);
    out.push(`<SYNC Start=${Math.round(c.start * 1000)}><P Class=${cls}>${body}`);
    const next = cues[i + 1];
    if (!next || Math.round(next.start * 1000) > Math.round(c.end * 1000)) out.push(`<SYNC Start=${Math.round(c.end * 1000)}><P Class=${cls}>&nbsp;`);
  });
  out.push("</BODY>", "</SAMI>");
  return out.join("\n") + "\n";
}

const codec: CaptionCodec = { parse, write };
export default codec;
