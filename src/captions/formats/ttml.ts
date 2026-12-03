// TTML / DFXP for march/captions, with a small tolerant XML reader of its own (no DOMParser: runs in node too).
// Reads ttp:tickRate / frameRate / frameRateMultiplier, clock times ("00:00:01.5", "00:00:01:12") and offsets ("1.5s",
// "12f", "10t"), nested begin/end/dur, <styling> styles (chained refs + inline tts:*), <region> origin/extent →
// position, <span> runs (timed spans → words), <br/>, ttm:agent / ttm:role → speaker, xml:lang, head metadata.
import type { CaptionCodec, Cue, CuePosition, CueSpan, CueStyle, CueTrack, CueWord } from "../model.ts";

interface El { name: string; attrs: Record<string, string>; kids: (El | string)[] }

const r3 = (n: number): number => Math.round(n * 1000) / 1000;
const r2 = (n: number): number => Math.round(n * 100) / 100;
const NAMED: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const decode = (s: string): string => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (all, e: string) =>
  e[0] === "#" ? String.fromCodePoint(e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : NAMED[e] ?? all);
const local = (n: string): string => n.slice(n.indexOf(":") + 1);

/** A forgiving XML reader: unknown entities stay, unclosed tags close at their parent's end. */
function xml(src: string): El {
  const root: El = { name: "#root", attrs: {}, kids: [] }, stack = [root];
  const re = /<!--[\s\S]*?-->|<!\[CDATA\[([\s\S]*?)\]\]>|<[?!][\s\S]*?>|<\/\s*([^\s>]+)\s*>|<([^\s/>]+)((?:[^>"']|"[^"]*"|'[^']*')*?)(\/?)>|([^<]+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src))) {
    const top = stack[stack.length - 1]!;
    if (m[1] !== undefined) top.kids.push(m[1]);
    else if (m[6] !== undefined) top.kids.push(decode(m[6]));
    else if (m[2]) {
      const n = local(m[2]), i = stack.map((e) => local(e.name)).lastIndexOf(n);
      if (i > 0) stack.length = i;
    } else if (m[3]) {
      const el: El = { name: m[3], attrs: {}, kids: [] };
      for (const a of m[4]!.matchAll(/([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) el.attrs[a[1]!] = decode(a[2] ?? a[3] ?? "");
      top.kids.push(el);
      if (!m[5]) stack.push(el);
    }
  }
  return root;
}

const get = (el: El, name: string): string | undefined => {
  if (name in el.attrs) return el.attrs[name];
  for (const k in el.attrs) if (local(k) === name && !(name === "id" && k !== "xml:id" && k !== "id")) return el.attrs[k];
  return undefined;
};
const kids = (el: El, name: string): El[] => el.kids.filter((k): k is El => typeof k !== "string" && local(k.name) === name);
const find = (el: El, name: string): El | undefined => {
  for (const k of el.kids) if (typeof k !== "string") { if (local(k.name) === name) return k; const f = find(k, name); if (f) return f; }
  return undefined;
};
const textOf = (el: El): string => el.kids.map((k) => (typeof k === "string" ? k : textOf(k))).join("");

interface Rates { frame: number; sub: number; tick: number }

function time(v: string | undefined, r: Rates): number | undefined {
  if (!v) return undefined;
  const s = v.trim();
  let m = /^(\d+):(\d\d):(\d\d)(?:(\.\d+)|:(\d+)(?:\.(\d+))?)?$/.exec(s);
  if (m) return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) + (m[4] ? Number(m[4]) : 0)
    + (m[5] ? (Number(m[5]) + (m[6] ? Number(m[6]) / r.sub : 0)) / r.frame : 0);
  m = /^([\d.]+)(h|ms|m|s|f|t)$/.exec(s);
  if (!m) return undefined;
  const n = Number(m[1]);
  return ({ h: n * 3600, m: n * 60, s: n, ms: n / 1000, f: n / r.frame, t: n / r.tick } as Record<string, number>)[m[2]!];
}

type Attrs = Record<string, string>;

/** The style attributes (local names) of an element: referenced styles first, then its own tts:* attributes. */
function styleAttrs(el: El, styles: Record<string, Attrs>): Attrs {
  const out: Attrs = {};
  for (const id of (get(el, "style") ?? "").split(/\s+/)) if (styles[id]) Object.assign(out, styles[id]);
  for (const k in el.attrs) if (k.startsWith("tts:")) out[local(k)] = el.attrs[k]!;
  return out;
}

function toStyle(a: Attrs): CueStyle {
  const st: CueStyle = {};
  const col = (c: string | undefined): string | undefined => (c && /^#[0-9a-f]{8}$/i.test(c) ? c.slice(0, 7) : c);
  if (a["color"]) st.color = col(a["color"]);
  if (a["backgroundColor"] && a["backgroundColor"] !== "transparent") st.background = col(a["backgroundColor"]);
  if (a["fontStyle"] === "italic" || a["fontStyle"] === "oblique") st.italic = true;
  if (a["fontWeight"] === "bold") st.bold = true;
  const d = a["textDecoration"] ?? "";
  if (/(^|\s)underline/.test(d)) st.underline = true;
  if (/lineThrough/.test(d)) st.strike = true;
  if (a["fontFamily"]) st.font = a["fontFamily"];
  const fs = /^([\d.]+)(%|c)/.exec(a["fontSize"] ?? "");
  if (fs) st.size = r3(fs[2] === "%" ? Number(fs[1]) / 100 : Number(fs[1]));
  const o = /^\s*([#\w(),. ]+?)\s+[\d.]+(px|c|%)/.exec(a["textOutline"] ?? "");
  if (o) st.outline = col(o[1]);
  return st;
}

interface Run { text: string; style?: CueStyle | undefined; voice?: string | undefined; br?: boolean }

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
    let t = r.text.replace(/[ \t\r\n]+/g, " ");
    if (lineStart || / $/.test(out[out.length - 1]?.text ?? "")) t = t.replace(/^ /, "");
    if (!t) continue;
    const last = out[out.length - 1], st = r.style && Object.keys(r.style).length ? r.style : undefined;
    if (last && JSON.stringify(last.style) === JSON.stringify(st) && last.voice === r.voice) last.text += t;
    else {
      const s: CueSpan = { text: t };
      if (st) s.style = st;
      if (r.voice) s.voice = r.voice;
      out.push(s);
    }
    lineStart = false;
  }
  trimEnd();
  return out;
}

/** Read TTML or DFXP into a track. @tr TTML ya da DFXP metnini bir parçaya okur. */
export function parse(text: string, options?: { lang?: string | undefined }): CueTrack {
  const doc = xml(text.replace(/^﻿/, ""));
  const tt = find(doc, "tt");
  const track: CueTrack = { cues: [], format: /ttaf1/.test(text.slice(0, 2000)) ? "dfxp" : "ttml" };
  if (!tt) { track.warnings = [{ line: 1, message: "no <tt> element" }]; return track; }
  const frame = Number(get(tt, "frameRate")) || 30, mul = (get(tt, "frameRateMultiplier") ?? "1 1").split(/\s+/).map(Number);
  const rates: Rates = { frame: frame * ((mul[0] || 1) / (mul[1] || 1)), sub: Number(get(tt, "subFrameRate")) || 1, tick: 1 };
  rates.tick = Number(get(tt, "tickRate")) || (get(tt, "frameRate") ? rates.frame * rates.sub : 1);
  const lang = get(tt, "lang") ?? options?.lang;
  if (lang) track.lang = lang;
  const head = kids(tt, "head")[0];
  const styles: Record<string, Attrs> = {}, regions: Record<string, CuePosition> = {}, agents: Record<string, string> = {};
  const meta: Record<string, string> = {};
  const ext = (get(tt, "extent") ?? "").match(/[\d.]+/g)?.map(Number);
  if (head) {
    const styling = find(head, "styling");
    for (const s of styling ? kids(styling, "style") : []) {
      const id = get(s, "id");
      if (id) styles[id] = styleAttrs(s, styles);
    }
    const layout = find(head, "layout");
    for (const rg of layout ? kids(layout, "region") : []) {
      const id = get(rg, "id"), a = styleAttrs(rg, styles);
      if (!id) continue;
      const pct = (v: string | undefined): number[] | undefined => {
        const p = (v ?? "").trim().split(/\s+/);
        if (p.length !== 2) return undefined;
        const out = p.map((x, i) => (x.endsWith("%") ? parseFloat(x) : x.endsWith("px") && ext?.[i] ? (parseFloat(x) / ext[i]!) * 100 : NaN));
        return out.every(Number.isFinite) ? out : undefined;
      };
      const o = pct(a["origin"]), e = pct(a["extent"]), pos: CuePosition = { region: id };
      if (o && e) { pos.position = r2(o[0]! + e[0]! / 2); pos.size = r2(e[0]!); pos.line = `${r2(o[1]!)}%`; }
      const al = a["textAlign"];
      if (al === "start" || al === "center" || al === "end" || al === "left" || al === "right") pos.align = al;
      regions[id] = pos;
    }
    for (const ag of find(head, "metadata")?.kids ?? []) {
      if (typeof ag === "string") continue;
      const n = local(ag.name);
      if (n === "agent") { const id = get(ag, "id"), nm = kids(ag, "name")[0]; if (id) agents[id] = nm ? textOf(nm).trim() : id; }
      else if (n === "title" || n === "desc" || n === "copyright") { const v = textOf(ag).trim(); if (v) meta[n === "desc" ? "description" : n] = v; }
    }
  }
  if (Object.keys(meta).length) track.meta = meta;
  const speakerOf = (el: El): string | undefined => {
    const a = get(el, "agent");
    if (a) return a.split(/\s+/).map((x) => agents[x] ?? x).join(", ");
    const role = get(el, "role");
    return role && !/^(caption|description|dialog|sound|x-)/.test(role) ? role : undefined;
  };
  // Walk body → div → p, carrying time offsets, style attributes and region.
  const walk = (el: El, begin: number, end: number | undefined, inherited: Attrs, region: string | undefined, elLang: string | undefined): void => {
    const b = time(get(el, "begin"), rates), e = time(get(el, "end"), rates), d = time(get(el, "dur"), rates);
    const start = begin + (b ?? 0);
    const stop = e !== undefined ? begin + e : d !== undefined ? start + d : end;
    const attrs = { ...inherited, ...styleAttrs(el, styles) }, rg = get(el, "region") ?? region, lg = get(el, "lang") ?? elLang;
    if (local(el.name) !== "p") {
      for (const k of el.kids) if (typeof k !== "string") walk(k, start, stop, attrs, rg, lg);
      return;
    }
    const runs: Run[] = [], words: CueWord[] = [];
    const inline = (node: El | string, st: Attrs, voice: string | undefined, t0: number, t1: number | undefined): void => {
      if (typeof node === "string") { runs.push({ text: node, style: toStyle(st), voice }); return; }
      const n = local(node.name);
      if (n === "br") { runs.push({ text: "", br: true }); return; }
      if (n !== "span") return;
      const sb = time(get(node, "begin"), rates), se = time(get(node, "end"), rates), sd = time(get(node, "dur"), rates);
      const ws = t0 + (sb ?? 0), we = se !== undefined ? t0 + se : sd !== undefined ? ws + sd : t1;
      const before = runs.length;
      for (const k of node.kids) inline(k, { ...st, ...styleAttrs(node, styles) }, speakerOf(node) ?? voice, ws, we);
      if (sb !== undefined && we !== undefined) {
        const w = runs.slice(before).map((r) => (r.br ? "\n" : r.text)).join("").replace(/[ \t\r\n]+/g, " ").replace(/^ /, "");
        if (w.trim()) words.push({ start: r3(ws), end: r3(we), text: w });
      }
    };
    for (const k of el.kids) inline(k, {}, undefined, start, stop);
    const pa = { ...attrs }, align = pa["textAlign"];
    const spans = tidy(runs);
    const cue: Cue = { start: r3(start), end: r3(stop ?? start), text: spans.map((s) => s.text).join("") };
    if (!cue.text.trim()) return;
    const base = toStyle(pa);
    if (Object.keys(base).length) cue.style = base;
    if (spans.some((s) => s.style || s.voice)) cue.spans = spans;
    if (words.length) {
      words.forEach((w, i) => { w.text = i === words.length - 1 ? w.text.trimEnd() : w.text.replace(/\s*$/, " "); });
      cue.words = words;
    }
    const pos: CuePosition = rg && regions[rg] ? { ...regions[rg] } : {};
    if (align === "start" || align === "center" || align === "end" || align === "left" || align === "right") pos.align = align;
    if (Object.keys(pos).length) cue.position = pos;
    const sp = speakerOf(el);
    if (sp) cue.speaker = sp;
    if (get(el, "role") === "sound") cue.kind = "sound";
    if (lg && lg !== track.lang) cue.lang = lg;
    const id = get(el, "id");
    if (id) cue.id = id;
    track.cues.push(cue);
  };
  const body = kids(tt, "body")[0];
  if (body) walk(body, 0, undefined, {}, undefined, lang);
  track.cues.sort((a, b) => a.start - b.start);
  return track;
}

const esc = (s: string): string => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const clock = (t: number): string => {
  const ms = Math.round(Math.max(0, t) * 1000), p = (n: number, w = 2): string => String(n).padStart(w, "0");
  return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)}.${p(ms % 1000, 3)}`;
};

function ttsAttrs(st: CueStyle | undefined): string {
  if (!st) return "";
  let a = "";
  if (st.color) a += ` tts:color="${esc(st.color)}"`;
  if (st.background) a += ` tts:backgroundColor="${esc(st.background)}"`;
  if (st.italic) a += ' tts:fontStyle="italic"';
  if (st.bold) a += ' tts:fontWeight="bold"';
  const d = [st.underline && "underline", st.strike && "lineThrough"].filter(Boolean).join(" ");
  if (d) a += ` tts:textDecoration="${d}"`;
  if (st.font) a += ` tts:fontFamily="${esc(st.font)}"`;
  if (st.size) a += ` tts:fontSize="${r2(st.size * 100)}%"`;
  if (st.outline) a += ` tts:textOutline="${esc(st.outline)} 1px"`;
  return a;
}

const regionKey = (x: number, w: number, line: string): string => `${r3(x - w / 2)}% ${parseFloat(line)}%|${w}%`;
const lines = (s: string): string => s.split("\n").map(esc).join("<br/>");

/** Write a track as TTML. @tr Bir parçayı TTML olarak yazar. */
export function write(track: CueTrack): string {
  const agents = new Map<string, string>(), regions = new Map<string, string>();
  for (const c of track.cues) {
    for (const v of [c.speaker, ...(c.spans ?? []).map((s) => s.voice)]) if (v && !agents.has(v)) agents.set(v, `a${agents.size + 1}`);
    const p = c.position;
    if (p?.position !== undefined && p.size !== undefined && typeof p.line === "string" && p.line.endsWith("%")) {
      const key = regionKey(p.position, p.size, p.line);
      if (!regions.has(key)) regions.set(key, p.region?.replace(/[^\w-]/g, "") || `r${regions.size + 1}`);
    }
  }
  const out = ['<?xml version="1.0" encoding="UTF-8"?>',
    `<tt xmlns="http://www.w3.org/ns/ttml" xmlns:tts="http://www.w3.org/ns/ttml#styling" xmlns:ttm="http://www.w3.org/ns/ttml#metadata"${track.lang ? ` xml:lang="${esc(track.lang)}"` : ""}>`,
    "  <head>"];
  const meta = track.meta ?? {};
  if (agents.size || meta["title"] || meta["description"] || meta["copyright"]) {
    out.push("    <metadata>");
    if (meta["title"]) out.push(`      <ttm:title>${esc(meta["title"])}</ttm:title>`);
    if (meta["description"]) out.push(`      <ttm:desc>${esc(meta["description"])}</ttm:desc>`);
    if (meta["copyright"]) out.push(`      <ttm:copyright>${esc(meta["copyright"])}</ttm:copyright>`);
    for (const [name, id] of agents) out.push(`      <ttm:agent xml:id="${id}" type="person"><ttm:name>${esc(name)}</ttm:name></ttm:agent>`);
    out.push("    </metadata>");
  }
  if (regions.size) {
    out.push("    <layout>");
    for (const [key, id] of regions) {
      const [origin, w] = key.split("|");
      out.push(`      <region xml:id="${id}" tts:origin="${origin}" tts:extent="${w} 10%"/>`);
    }
    out.push("    </layout>");
  }
  out.push("  </head>", "  <body>", "    <div>");
  for (const c of track.cues) {
    let a = ` begin="${clock(c.start)}" end="${clock(c.end)}"`;
    if (c.id && /^[A-Za-z_][\w.-]*$/.test(c.id)) a = ` xml:id="${c.id}"` + a;
    const p = c.position;
    if (p?.position !== undefined && p.size !== undefined && typeof p.line === "string" && p.line.endsWith("%")) {
      a += ` region="${regions.get(regionKey(p.position, p.size, p.line))}"`;
    }
    if (p?.align) a += ` tts:textAlign="${p.align}"`;
    if (c.speaker) a += ` ttm:agent="${agents.get(c.speaker)}"`;
    if (c.kind === "sound") a += ' ttm:role="sound"';
    if (c.lang) a += ` xml:lang="${esc(c.lang)}"`;
    a += ttsAttrs(c.style);
    let body: string;
    if (c.words?.length) {
      body = c.words.map((w) => `<span begin="${clock(w.start - c.start)}" end="${clock(w.end - c.start)}">${lines(w.text.trimEnd())}</span>`).join(" ");
    } else if (c.spans?.some((s) => s.style || s.voice)) {
      body = c.spans.map((s) => {
        const sa = ttsAttrs(s.style) + (s.voice ? ` ttm:agent="${agents.get(s.voice)}"` : "");
        return sa ? `<span${sa}>${lines(s.text)}</span>` : lines(s.text);
      }).join("");
    } else body = lines(c.text);
    out.push(`      <p${a}>${body}</p>`);
  }
  out.push("    </div>", "  </body>", "</tt>");
  return out.join("\n") + "\n";
}

const codec: CaptionCodec = { parse, write };
export default codec;
