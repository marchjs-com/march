// Scenarist SCC (CEA-608 caption bytes) for march/captions. Lines are "HH:MM:SS;FF<tab>9420 9420 ..." at 29.97 fps
// (";" drop frame, ":" non-drop). Decodes channel 1: parity stripped, doubled control codes skipped, pop-on
// (RCL / ENM / EOC / EDM), roll-up (RU2–RU4 + CR: one cue per line, ending when it scrolls away), paint-on (RDC),
// PAC rows → position.line (lines from the top), PAC / mid-row italics, underline and colors → spans, the special and
// extended character sets (Ä Ö Ü ä ö ü ß Ç É … where 608 has them). Each code takes effect at its line's time code.
// The writer writes plain pop-on captions (letters 608 lacks, like ş ğ ı İ, fall back to their base letters).
import type { CaptionCodec, Cue, CueSpan, CueStyle, CueTrack } from "../model.ts";

const r3 = (n: number): number => Math.round(n * 1000) / 1000;
const FPS = 30000 / 1001;
// The basic set is ASCII but for these.
const BASIC: Record<number, string> = { 0x2a: "á", 0x5c: "é", 0x5e: "í", 0x5f: "ó", 0x60: "ú", 0x7b: "ç", 0x7c: "÷", 0x7d: "Ñ", 0x7e: "ñ", 0x7f: "█" };
const SPECIAL = "®°½¿™¢£♪à èâêîôû";
const EXT12 = "ÁÉÓÚÜü‘¡*’—©℠•“”ÀÂÇÈÊËëÎÏïÔÙùÛ«»";
const EXT13 = "ÃãÍÌìÒòÕõ{}\\^_|~ÄäÖöß¥¤│ÅåØø┌┐└┘";
const COLORS = [undefined, "green", "blue", "cyan", "red", "yellow", "magenta"] as const;
// PAC first byte (low 3 bits, channel 1) → its two rows (second byte < 0x60 → first row).
const ROWS: Record<number, [number, number]> = { 0x11: [1, 2], 0x12: [3, 4], 0x15: [5, 6], 0x16: [7, 8], 0x17: [9, 10], 0x10: [11, 11], 0x13: [12, 13], 0x14: [14, 15] };

interface Attr { italic: boolean; underline: boolean; color: string | undefined }
interface Run extends Attr { text: string }
type Screen = Map<number, Run[]>;

/** "HH:MM:SS;FF" (drop frame) or "HH:MM:SS:FF" → seconds. */
function tc(s: string): number {
  const m = /^(\d+):(\d+):(\d+)([:;.,])(\d+)$/.exec(s.trim());
  if (!m) return NaN;
  const h = +m[1]!, mi = +m[2]!, se = +m[3]!, f = +m[5]!;
  let frame = (h * 3600 + mi * 60 + se) * 30 + f;
  if (m[4] !== ":") { const tm = h * 60 + mi; frame -= 2 * (tm - Math.floor(tm / 10)); }
  return r3(frame / FPS);
}

/** Seconds → drop-frame "HH:MM:SS;FF". */
function stamp(sec: number): string {
  let f = Math.round(Math.max(0, sec) * FPS);
  const d = Math.floor(f / 17982), m = f % 17982;
  f += 18 * d + (m > 1 ? 2 * Math.floor((m - 2) / 1798) : 0);
  const p = (n: number): string => String(n).padStart(2, "0");
  return `${p(Math.floor(f / 108000))}:${p(Math.floor(f / 1800) % 60)}:${p(Math.floor(f / 30) % 60)};${p(f % 30)}`;
}

function toCue(screen: Screen, start: number, end: number): Cue | null {
  const rows = [...screen.keys()].sort((a, b) => a - b);
  const spans: CueSpan[] = [];
  let first = 0;
  for (const row of rows) {
    const runs = (screen.get(row) ?? []).map((r) => ({ ...r }));
    while (runs.length && !runs[0]!.text.replace(/^[  ]+/, "")) runs.shift();
    while (runs.length && !runs[runs.length - 1]!.text.replace(/[  ]+$/, "")) runs.pop();
    if (!runs.length) continue;
    runs[0]!.text = runs[0]!.text.replace(/^ +/, "");
    runs[runs.length - 1]!.text = runs[runs.length - 1]!.text.replace(/ +$/, "");
    if (!first) first = row; else spans[spans.length - 1]!.text += "\n";
    for (const r of runs) {
      const st: CueStyle = {};
      if (r.italic) st.italic = true;
      if (r.underline) st.underline = true;
      if (r.color) st.color = r.color;
      const last = spans[spans.length - 1];
      if (last && JSON.stringify(last.style ?? {}) === JSON.stringify(st)) last.text += r.text;
      else spans.push(Object.keys(st).length ? { text: r.text, style: st } : { text: r.text });
    }
  }
  if (!first) return null;
  const cue: Cue = { start, end: Math.max(start, end), text: spans.map((s) => s.text).join(""), position: { line: first - 1 } };
  if (spans.some((s) => s.style)) cue.spans = spans;
  return cue;
}

/** Read SCC text into a track (channel 1). @tr SCC metnini bir parçaya okur (1. kanal). */
export function parse(text: string): CueTrack {
  const cues: Cue[] = [], warnings: { line: number; message: string }[] = [];
  let mode: "pop" | "roll" | "paint" = "pop", rollRows = 2, row = 15, attr: Attr = { italic: false, underline: false, color: undefined };
  let hidden: Screen = new Map(), shown: Screen = new Map(), shownAt = 0, now = 0, prev = -1;
  let rollLine: Run[] = [], rollAt = 0, rollBase = 15;
  const visible: { runs: Run[]; at: number }[] = [];
  const target = (): Screen => (mode === "pop" ? hidden : shown);
  const emit = (s: Screen, from: number, to: number, line?: number): void => {
    const c = toCue(s, from, to);
    if (!c) return;
    if (line !== undefined) c.position = { line };
    cues.push(c);
  };
  const flushShown = (): void => { if (shown.size) emit(shown, shownAt, now); shown = new Map(); };
  const rollOut = (n: number): void => {
    while (visible.length > n) { const v = visible.shift()!; emit(new Map([[rollBase, v.runs]]), v.at, now, rollBase - 1); }
  };
  const write = (ch: string): void => {
    if (mode === "roll") {
      if (!rollLine.length) rollAt = now;
      const last = rollLine[rollLine.length - 1];
      if (last && last.italic === attr.italic && last.underline === attr.underline && last.color === attr.color) last.text += ch;
      else rollLine.push({ ...attr, text: ch });
      return;
    }
    const scr = target();
    if (mode === "paint" && !shown.size) shownAt = now;
    const runs = scr.get(row) ?? [];
    scr.set(row, runs);
    const last = runs[runs.length - 1];
    if (last && last.italic === attr.italic && last.underline === attr.underline && last.color === attr.color) last.text += ch;
    else runs.push({ ...attr, text: ch });
  };
  const back = (): void => {
    const runs = mode === "roll" ? rollLine : target().get(row);
    const last = runs?.[runs.length - 1];
    if (last) { last.text = last.text.slice(0, -1); if (!last.text) runs!.pop(); }
  };
  const lines = text.replace(/^﻿/, "").split(/\r\n|\r|\n/);
  lines.forEach((line, n) => {
    const m = /^\s*(\d+:\d+:\d+[:;.,]\d+)\s+(.*)$/.exec(line);
    if (!m) { if (line.trim() && !/^Scenarist_SCC/i.test(line)) warnings.push({ line: n + 1, message: "not a time code line" }); return; }
    now = tc(m[1]!);
    for (const word of m[2]!.trim().split(/\s+/)) {
      if (!/^[0-9a-f]{4}$/i.test(word)) { warnings.push({ line: n + 1, message: `bad byte pair ${word}` }); continue; }
      const raw = parseInt(word, 16), b1 = (raw >> 8) & 0x7f, b2 = raw & 0x7f;
      if (!b1 && !b2) { prev = -1; continue; }
      if (b1 >= 0x10 && b1 <= 0x1f) {
        const code = (b1 << 8) | b2;
        if (code === prev) { prev = -1; continue; } // the repeat of a doubled control code
        prev = code;
        if (b1 & 0x08) continue; // channel 2
        const c1 = b1 & 0x07 | 0x10;
        if ((c1 === 0x14 || c1 === 0x15) && b2 >= 0x20 && b2 <= 0x2f) {
          switch (b2) {
            case 0x20: mode = "pop"; break; // RCL
            case 0x21: back(); break; // BS
            case 0x25: case 0x26: case 0x27: // RU2–RU4
              if (mode !== "roll") { flushShown(); visible.length = 0; rollLine = []; }
              mode = "roll"; rollRows = b2 - 0x23; rollBase = row; break;
            case 0x29: mode = "paint"; break; // RDC
            case 0x2c: // EDM
              if (mode === "roll") { if (rollLine.length) visible.push({ runs: rollLine, at: rollAt }); rollLine = []; rollOut(0); }
              flushShown(); break;
            case 0x2d: // CR
              if (mode === "roll") { if (rollLine.length) visible.push({ runs: rollLine, at: rollAt }); rollLine = []; rollOut(rollRows - 1); }
              break;
            case 0x2e: hidden = new Map(); break; // ENM
            case 0x2f: { // EOC
              mode = "pop";
              const old = shown;
              flushShown();
              shown = hidden; hidden = old; old.clear(); shownAt = now;
              break;
            }
          }
          continue;
        }
        if (c1 === 0x17 && b2 >= 0x21 && b2 <= 0x23) continue; // tab offsets
        if (c1 === 0x11 && b2 >= 0x20 && b2 <= 0x2f) { // mid-row: a space, then the new look
          write(" ");
          const s = (b2 & 0x0f) >> 1;
          attr = { underline: !!(b2 & 1), italic: s === 7 ? true : false, color: s === 7 ? attr.color : COLORS[s] };
          continue;
        }
        if (c1 === 0x11 && b2 >= 0x30 && b2 <= 0x3f) { write(SPECIAL[b2 - 0x30]!); continue; }
        if ((c1 === 0x12 || c1 === 0x13) && b2 >= 0x20 && b2 <= 0x3f) { back(); write((c1 === 0x12 ? EXT12 : EXT13)[b2 - 0x20]!); continue; }
        if (b2 >= 0x40 && ROWS[c1]) { // PAC
          row = ROWS[c1]![b2 >= 0x60 ? 1 : 0];
          const s = b2 & 0x1f;
          attr = { underline: !!(s & 1), italic: s < 0x10 && s >> 1 === 7, color: s < 0x10 && s >> 1 < 7 ? COLORS[s >> 1] : undefined };
          if (mode === "roll") rollBase = row;
          continue;
        }
        continue;
      }
      prev = -1;
      for (const b of [b1, b2]) if (b >= 0x20) write(BASIC[b] ?? String.fromCharCode(b));
    }
  });
  // End of file: whatever is still on screen stays a few more seconds.
  now = Math.max(now, shownAt) + 4;
  if (rollLine.length) visible.push({ runs: rollLine, at: rollAt });
  rollOut(0);
  flushShown();
  cues.sort((a, b) => a.start - b.start);
  const track: CueTrack = { cues, format: "scc", fps: 29.97 };
  if (warnings.length) track.warnings = warnings;
  return track;
}

// Writer: char → [byte] or [fallback byte, extended pair].
const ENC = new Map<string, number[]>();
for (let b = 0x20; b < 0x80; b++) ENC.set(BASIC[b] ?? String.fromCharCode(b), [b]);
[...SPECIAL].forEach((c, i) => { if (c !== " ") ENC.set(c, [-1, 0x11, 0x30 + i]); });
[...EXT12].forEach((c, i) => { if (!ENC.has(c)) ENC.set(c, [-1, 0x12, 0x20 + i]); });
[...EXT13].forEach((c, i) => { if (!ENC.has(c)) ENC.set(c, [-1, 0x13, 0x20 + i]); });
const FALLBACK: Record<string, string> = { "ş": "s", "Ş": "S", "ğ": "g", "Ğ": "G", "ı": "i", "İ": "I", " ": " ", "’": "'", "‘": "'" };
const parity = (b: number): number => {
  let ones = 0;
  for (let x = b; x; x >>= 1) ones += x & 1;
  return ones % 2 ? b : b | 0x80;
};
const hx = (a: number, b: number): string => (parity(a).toString(16).padStart(2, "0") + parity(b).toString(16).padStart(2, "0"));

/** Write a track as SCC pop-on captions (channel 1, drop frame). @tr Bir parçayı SCC (açılır altyazı) olarak yazar. */
export function write(track: CueTrack): string {
  const out = ["Scenarist_SCC V1.0", ""];
  const ctl = (a: number, b: number): string => `${hx(a, b)} ${hx(a, b)}`;
  track.cues.forEach((c, i) => {
    const pairs: string[] = [ctl(0x14, 0x2e), ctl(0x14, 0x20)];
    const rows = c.text.split("\n").slice(0, 4).map((l) => l.slice(0, 32));
    const top = typeof c.position?.line === "number" && c.position.line >= 0 ? Math.min(c.position.line + 1, 16 - rows.length) : 16 - rows.length;
    const italic = !!c.style?.italic || (!!c.spans?.length && c.spans.every((s) => s.style?.italic));
    rows.forEach((l, k) => {
      const r = top + k, pac = Object.entries(ROWS).find(([, v]) => v.includes(r))!;
      pairs.push(ctl(+pac[0], (r === pac[1][1] && pac[1][0] !== pac[1][1] ? 0x60 : 0x40) | (italic ? 0x0e : 0)));
      let pend: number[] = [];
      const flush = (): void => { if (pend.length) pairs.push(hx(pend[0]!, pend[1] ?? 0)); pend = []; };
      for (const ch0 of l) {
        const ch = FALLBACK[ch0] ?? ch0;
        const e = ENC.get(ch) ?? ENC.get(ch.normalize("NFD")[0] ?? "?") ?? [0x3f];
        if (e[0] === -1) {
          const b = ENC.get(ch.normalize("NFD")[0] ?? "")?.[0];
          const base = e[1] === 0x11 ? undefined : b !== undefined && b >= 0 ? b : 0x20;
          if (base !== undefined) { pend.push(base); if (pend.length === 2) flush(); }
          flush();
          pairs.push(ctl(e[1]!, e[2]!));
        } else { pend.push(e[0]!); if (pend.length === 2) flush(); }
      }
      flush();
    });
    pairs.push(ctl(0x14, 0x2f));
    out.push(`${stamp(c.start)}\t${pairs.join(" ")}`, "");
    const next = track.cues[i + 1];
    if (!next || Math.round(next.start * FPS) > Math.round(c.end * FPS)) out.push(`${stamp(c.end)}\t${ctl(0x14, 0x2c)}`, "");
  });
  return out.join("\n");
}

const codec: CaptionCodec = { parse, write };
export default codec;
