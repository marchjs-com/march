// .srt / .vtt / .lrc → a cue editor (march/editors/types). Each cue: start, end (LRC lines end where the next begins)
// and its text. Times are typed as 00:01:02.500 (or 1:02.5, 62.5); cues that overlap or end before they start are
// marked; "Shift all" moves every cue (a late subtitle file); the scrubber shows which cue is on screen at a time.
// The file is written in its own format (SRT numbers and commas, a WEBVTT header, LRC [mm:ss.xx] stamps).
import { h } from "../../dom/h.ts";
import { signal, computed, untrack } from "../../core/reactive.ts";
import { For as ForList } from "../../dom/for.ts";
import { t } from "../../core/i18n.ts";
import { TextInput } from "../../components/forms/text-input/index.ts";
import { Textarea } from "../../components/forms/textarea/index.ts";
import { Slider } from "../../components/forms/slider/index.ts";
import { Button } from "../../components/actions/button/index.ts";
import { IconButton } from "../../components/actions/icon-button/index.ts";
import { Empty } from "../../components/feedback/empty/index.ts";
import { plus } from "../../icons/glyphs/plus.ts";
import { trash } from "../../icons/glyphs/trash.ts";
import { createEditorDoc, DocGuard, type AppFile, type EditorMountContext, type EditorDoc } from "../index.ts";

const For = ForList as unknown as (p: Record<string, unknown>) => unknown;

export type CaptionFormat = "srt" | "vtt" | "lrc";
/** One cue: times in ms. */
export interface Cue { id: number; start: number; end: number; text: string }
/** The cues and what the file had besides them (a VTT header's extra lines, LRC tags). */
export interface CaptionDoc { format: CaptionFormat; cues: Cue[]; head: string[] }
let seq = 0;

/** "00:01:02,500", "01:02.5", "62.5" → ms (NaN when it is not a time). */
export function parseTime(s: string): number {
  const m = /^\s*(?:(\d+):)?(?:(\d+):)?(\d+(?:[.,]\d+)?)\s*$/.exec(s);
  if (!m) return NaN;
  const parts = [m[1], m[2]].filter((x) => x !== undefined).map(Number);
  const sec = Number(m[3]!.replace(",", "."));
  const [hh, mm] = parts.length === 2 ? parts : [0, parts[0] ?? 0];
  return Math.round(((hh! * 60 + mm!) * 60 + sec) * 1000);
}
/** ms → "00:01:02.500" (SRT: comma; LRC: "01:02.50"). */
export function formatTime(ms: number, f: CaptionFormat = "vtt"): string {
  const v = Math.max(0, Math.round(ms)), hh = Math.floor(v / 3600000), mm = Math.floor(v / 60000) % 60, ss = Math.floor(v / 1000) % 60, rest = v % 1000;
  const p = (n: number, w = 2): string => String(n).padStart(w, "0");
  if (f === "lrc") return `${p(hh * 60 + mm)}:${p(ss)}.${p(Math.floor(rest / 10))}`;
  return `${p(hh)}:${p(mm)}:${p(ss)}${f === "srt" ? "," : "."}${p(rest, 3)}`;
}
export const formatOf = (path: string): CaptionFormat => (/\.srt$/i.test(path) ? "srt" : /\.lrc$/i.test(path) ? "lrc" : "vtt");

/** Reads SRT, WebVTT or LRC. */
export function parseCaptions(text: string, format: CaptionFormat): CaptionDoc {
  const src = text.replace(/^﻿/, "").replace(/\r\n?/g, "\n").replace(/\n+$/, "");
  const cues: Cue[] = [], head: string[] = [];
  if (format === "lrc") {
    const stamped: { at: number; text: string }[] = [];
    for (const line of src.split("\n")) {
      const stamps = [...line.matchAll(/\[(\d+:\d+(?:[.:]\d+)?)\]/g)];
      if (!stamps.length) { if (line.trim()) head.push(line); continue; }
      const body = line.replace(/\[[^\]]*\]/g, "").trim();
      for (const s of stamps) stamped.push({ at: parseTime(s[1]!.replace(/:(\d+)$/, ".$1").replace(/^(\d+)\.(\d+)\./, "$1:$2.")), text: body });
    }
    stamped.sort((a, b) => a.at - b.at);
    stamped.forEach((s, i) => cues.push({ id: ++seq, start: s.at, end: stamped[i + 1]?.at ?? s.at + 4000, text: s.text }));
    return { format, cues, head };
  }
  const blocks = src.split(/\n{2,}/);
  for (const [bi, block] of blocks.entries()) {
    const lines = block.split("\n").filter((l, i) => l.trim() || i > 0);
    if (!lines.length) continue;
    if (format === "vtt" && bi === 0 && /^WEBVTT/.test(lines[0]!)) { head.push(...lines.slice(1)); continue; }
    const ti = lines.findIndex((l) => l.includes("-->"));
    if (ti < 0) { if (format === "vtt") head.push("", ...lines); continue; }
    const [a, b] = lines[ti]!.split("-->");
    const start = parseTime(a ?? ""), end = parseTime((b ?? "").trim().split(/\s+/)[0] ?? "");
    if (Number.isNaN(start) || Number.isNaN(end)) throw new Error(t`Cue ${cues.length + 1}: the time line "${lines[ti]}" cannot be read.`);
    cues.push({ id: ++seq, start, end, text: lines.slice(ti + 1).join("\n") });
  }
  return { format, cues, head };
}
/** Writes the cues in their format. */
export function serializeCaptions(d: CaptionDoc): string {
  if (d.format === "lrc") return [...d.head, ...d.cues.map((c) => `[${formatTime(c.start, "lrc")}]${c.text}`)].join("\n") + "\n";
  const body = d.cues.map((c, i) => `${d.format === "srt" ? `${i + 1}\n` : ""}${formatTime(c.start, d.format)} --> ${formatTime(c.end, d.format)}\n${c.text}`);
  return (d.format === "vtt" ? [["WEBVTT", ...d.head.filter((x, i) => x || i)].join("\n").replace(/\n+$/, ""), ...body] : body).join("\n\n") + "\n";
}

function CueList(props: { doc: EditorDoc<CaptionDoc>; value: () => CaptionDoc }): Element {
  const { doc, value } = props;
  const at = signal(0), shift = signal("0.5");
  const cues = computed(() => value().cues);
  const total = computed(() => Math.max(1000, ...cues().map((c) => c.end)));
  const now = computed(() => cues().find((c) => at() >= c.start && at() < c.end) ?? null);
  const bad = (c: Cue, i: number): string | null => (c.end <= c.start ? t`Ends before it starts` : (cues()[i - 1]?.end ?? 0) > c.start ? t`Overlaps the cue before` : null);
  const edit = (id: number, patch: Partial<Cue>, merge: string): void => doc.update((d) => ({ ...d, cues: d.cues.map((c) => (c.id === id ? { ...c, ...patch } : c)) }), { label: t`Edit cue`, merge });
  const time = (c: () => Cue, which: "start" | "end") => h(TextInput, {
    class: "m-ed-cue-time", get value() { return formatTime(c()[which], value().format); }, "aria-label": which === "start" ? t`Start` : t`End`,
    onChange: (s: string) => { const ms = parseTime(s); if (!Number.isNaN(ms)) edit(untrack(c).id, { [which]: ms }, `${which}${untrack(c).id}`); },
  });
  const addAfter = (i: number): void => doc.update((d) => {
    const prev = d.cues[i], start = prev ? prev.end + 100 : 0;
    const cs = [...d.cues]; cs.splice(i + 1, 0, { id: ++seq, start, end: start + 2000, text: "" });
    return { ...d, cues: cs };
  }, { label: t`Add cue` });
  const shiftAll = (): void => { const s = Math.round(Number(untrack(shift).replace(",", ".")) * 1000); if (s) doc.update((d) => ({ ...d, cues: d.cues.map((c) => ({ ...c, start: Math.max(0, c.start + s), end: Math.max(0, c.end + s) })) }), { label: t`Shift all cues` }); };
  return h("div", { class: "m-ed-cues" },
    h("div", { class: "m-ed-cue-now", "aria-live": "polite" },
      h(Slider, { min: 0, get max() { return total(); }, step: 100, value: at, "aria-label": t`Time`, valueText: (n: number) => formatTime(n, value().format) }),
      h("div", { class: "m-ed-cue-screen" }, () => now()?.text || " ")),
    h("div", { class: "m-ed-i18n-tools" },
      h("span", { class: "m-ed-count" }, () => t`${cues().length} cues · ${value().format.toUpperCase()}`),
      h("span", { class: "m-ed-fill" }),
      h(TextInput, { class: "m-ed-cue-shift", value: shift, "aria-label": t`Seconds to shift (negative: earlier)`, suffix: "s" }),
      h(Button, { size: "sm", variant: "ghost", onClick: shiftAll }, t`Shift all`)),
    h("ol", { class: "m-ed-cue-list" },
      h(For, {
        each: cues, key: "id", fallback: h(Empty, { size: "sm", title: t`No cues yet`, action: h(Button, { size: "sm", icon: plus, onClick: () => addAfter(-1) }, t`Add cue`) }),
        children: (c: () => Cue, i: () => number) => h("li", { class: () => cx2("m-ed-cue", bad(c(), i()) ? "is-bad" : "", now()?.id === c().id ? "is-now" : ""), title: () => bad(c(), i()) ?? "" },
          h("span", { class: "m-ed-cue-n" }, () => String(i() + 1)),
          h("div", { class: "m-ed-cue-times" }, time(c, "start"), value().format === "lrc" ? null : time(c, "end")),
          h(Textarea, { class: "m-ed-cue-text", rows: 2, get value() { return c().text; }, onChange: (s: string) => edit(untrack(c).id, { text: s }, `t${untrack(c).id}`), "aria-label": t`Text` }),
          h("div", { class: "m-ed-cue-tools" },
            h(IconButton, { icon: plus, size: "xs", variant: "ghost", label: t`Add a cue after`, onClick: () => addAfter(untrack(i)) }),
            h(IconButton, { icon: trash, size: "xs", variant: "ghost", label: t`Remove`, onClick: () => doc.update((d) => ({ ...d, cues: d.cues.filter((x) => x.id !== untrack(c).id) }), { label: t`Remove cue` }) }))),
      })));
}
const cx2 = (...c: string[]): string => c.filter(Boolean).join(" ");

/** A caption or lyrics file as editable cues. */
export function CaptionsFile(props: { file: AppFile; ctx: EditorMountContext }): unknown {
  const f = formatOf(props.file.path);
  const doc = createEditorDoc<CaptionDoc>(props.file, { parse: (text) => parseCaptions(text, f), serialize: serializeCaptions });
  return h(DocGuard as (p: Record<string, unknown>) => unknown, { doc, ctx: props.ctx, children: (value: () => CaptionDoc) => h(CueList, { doc, value }) });
}
