// TranscriptView (march/player): the whole transcript of a recording, grouped into paragraphs by speaker (an avatar,
// a colored name, a timestamp that seeks), every word clickable to seek to it, the spoken word marked by a highlight
// that glides from word to word on the motion engine, the view following the time until the reader scrolls (a "back
// to now" chip), a search box with match count and next / previous (Turkish-aware folding), copy and export (SRT,
// WebVTT, text, JSON through march/captions), virtualized rows for long recordings, keyboard navigation. For language
// learners a `dictionary` puts a small gloss over every word and `speak` reads a paragraph aloud (the system voice by
// default), the word being said marked.
import "./transcript-view.css";
import { signal, computed, effect, untrack, selector, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages, locale } from "../../../core/i18n.ts";
import { val, cx, rest, on, setStyle, type MaybeFn, type ClassProp, type Handler } from "../../../ui/util.ts";
import { isActivateKey } from "../../../ui/behave.ts";
import { roving } from "../../../ui/focus.ts";
import { observeSize, scrollIntoArea } from "../../../ui/observe.ts";
import { matchRanges } from "../../../core/text.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { writeCaptions } from "../../../captions/index.ts";
import { formatTime } from "../../../captions/time.ts";
import type { Cue, CueTrack } from "../../../captions/model.ts";
import type { MediaPlayer } from "../../../av/types.ts";
import type { ColorToken } from "../../../theme/colors.ts";
import { download } from "../../../table/export.ts";
import { loadCaptions } from "../../../captions/load.ts";
import { lookupWord, glossRuby, canSpeak, systemSpeak, speakIcon, type Dictionary, type Speak } from "../../../captions/learn.ts";
import { SpeakerLabel, speakerColor } from "../speaker-label/index.ts";
import { SearchBox } from "../../forms/search-box/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { Button } from "../../actions/button/index.ts";
import { CopyButton } from "../../actions/copy-button/index.ts";
import { Menu } from "../../actions/menu/index.ts";
import { Avatar } from "../../social/avatar/index.ts";
import { VirtualList, type VirtualListApi } from "../../data/virtual-list/index.ts";
import { FollowChip, scrollFollower, type ScrollFollower } from "../follow-chip/index.ts";
import { chevronUp } from "../../../icons/glyphs/chevronUp.ts";
import { chevronDown } from "../../../icons/glyphs/chevronDown.ts";
import { download as downloadIcon } from "../../../icons/glyphs/download.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** A word of the transcript. @tr Dökümün bir kelimesi. */
export interface TranscriptWord { text: string; start: number; end: number; para: number; /** Offset in its paragraph's text. */ at: number }
/** A paragraph: one speaker's run of speech. @tr Paragraf: bir konuşanın kesintisiz konuşması. */
export interface TranscriptParagraph { id: number; speaker: string | null; start: number; end: number; text: string; first: number; words: TranscriptWord[]; lang?: string | undefined }
/** How a speaker id is shown. @tr Bir konuşan kimliğinin gösterimi. */
export interface TranscriptSpeaker { name?: string | undefined; avatar?: string | undefined; color?: ColorToken | undefined }
/** An export format. @tr Dışa aktarma biçimi. */
export type TranscriptFormat = "srt" | "vtt" | "txt" | "json";

/**
 * Group cues into paragraphs: a new one when the speaker changes, after a pause longer than `gap` seconds, or when a
 * paragraph passes `max` seconds. Cues without word times get words spread over the cue by length.
 * @tr İpuçlarını paragraflara toplar: konuşan değişince, `gap` saniyeden uzun duraklamada ya da `max` saniye dolunca yeni paragraf.
 */
export function buildParagraphs(cues: readonly Cue[], o: { gap?: number | undefined; max?: number | undefined; lang?: string | undefined } = {}): { paras: TranscriptParagraph[]; words: TranscriptWord[] } {
  const gap = o.gap ?? 2, max = o.max ?? 60;
  const paras: TranscriptParagraph[] = [], words: TranscriptWord[] = [];
  let cur: TranscriptParagraph | null = null;
  for (const c of cues) {
    if (c.kind === "chapter" || !c.text.trim()) continue;
    const who = c.speaker ?? c.spans?.find((s) => s.voice)?.voice ?? null;
    if (!cur || who !== cur.speaker || c.start - cur.end > gap || c.end - cur.start > max) {
      cur = { id: paras.length, speaker: who, start: c.start, end: c.end, text: "", first: words.length, words: [], lang: c.lang ?? o.lang };
      paras.push(cur);
    }
    const list = c.words?.length ? c.words.map((w) => ({ text: w.text.trim(), start: w.start, end: w.end })) : spread(c);
    for (const w of list) {
      if (!w.text) continue;
      if (cur.text) cur.text += " ";
      const word: TranscriptWord = { text: w.text, start: w.start, end: w.end, para: cur.id, at: cur.text.length };
      cur.text += w.text;
      cur.words.push(word);
      words.push(word);
    }
    cur.end = Math.max(cur.end, c.end);
  }
  return { paras, words };
}

// words of a cue without word times: spread over the cue by their length
function spread(c: Cue): { text: string; start: number; end: number }[] {
  const toks = c.text.split(/\s+/).filter(Boolean);
  const total = toks.reduce((n, w) => n + w.length + 1, 0) || 1, dur = Math.max(0, c.end - c.start);
  let t0 = c.start;
  return toks.map((w) => { const d = (dur * (w.length + 1)) / total, s = t0; t0 += d; return { text: w, start: s, end: t0 }; });
}

/** Index of the last item starting at or before `t` (binary search), -1 before the first. */
function lastAt(list: readonly { start: number }[], t: number): number {
  let lo = 0, hi = list.length - 1, r = -1;
  while (lo <= hi) { const m = (lo + hi) >> 1; if (list[m]!.start <= t) { r = m; lo = m + 1; } else hi = m - 1; }
  return r;
}

/** A timestamp for people ("1:23"), never rounded up. @tr İnsanlar için zaman damgası ("1:23"). */
export const stamp = (sec: number): string => formatTime(Math.floor(Math.max(0, sec)), "clock");

/** The transcript as plain text: "[0:12] Mert: …" per paragraph. @tr Dökümün düz metni. */
export function transcriptText(paras: readonly TranscriptParagraph[], name: (id: string) => string = (x) => x): string {
  return paras.map((p) => `[${stamp(p.start)}] ${p.speaker ? `${name(p.speaker)}: ` : ""}${p.text}`).join("\n\n");
}

export interface TranscriptViewProps {
  /** The transcript (Whisper JSON with words and speakers is ideal; any march/captions track works). @tr Döküm (kelime ve konuşanlı Whisper JSON ideal; her march/captions parçası olur). */
  track?: MaybeFn<CueTrack | null | undefined>;
  /** A transcript file to load (march/captions detects the format). @tr Yüklenecek döküm dosyası. */
  src?: MaybeFn<string | null | undefined>;
  /** Language of the text (default the track's). @tr Metnin dili (varsayılan parçanınki). */
  lang?: string | undefined;
  /** The player to follow and seek (march/av). @tr İzlenecek ve sarılacak oynatıcı (march/av). */
  player?: MediaPlayer | undefined;
  /** The time in seconds (without a player). @tr Zaman, saniye (oynatıcı yokken). */
  time?: MaybeFn<number | undefined>;
  /** Called with the time to seek to (a word, a timestamp, a paragraph). @tr Gidilecek zamanla çağrılır. */
  onSeek?: Handler<[seconds: number]> | undefined;
  /** Names, avatars and colors by speaker id (`{ SPEAKER_00: { name: "Mert", avatar } }`); false hides speakers. @tr Konuşan kimliğine göre ad, avatar, renk; false konuşanları gizler. */
  speakers?: false | Readonly<Record<string, TranscriptSpeaker>> | undefined;
  /** Avatars beside the names (default true). @tr Adların yanında avatar (varsayılan true). */
  avatars?: boolean | undefined;
  /** Timestamps that seek (default true). @tr Saran zaman damgaları (varsayılan true). */
  timestamps?: boolean | undefined;
  /** Follow the time while playing (default true); the reader's scroll pauses it. @tr Oynarken zamanı izle (varsayılan true). */
  follow?: boolean | undefined;
  /** Mark the spoken "word" (default), only the "paragraph", or nothing (false). @tr Konuşulan kelimeyi ("word"), yalnız paragrafı ya da hiçbirini (false) işaretle. */
  highlight?: MaybeFn<"word" | "paragraph" | false | undefined>;
  /** The search box (default true). @tr Arama kutusu (varsayılan true). */
  search?: boolean | undefined;
  /** The search text (`bind:query`). @tr Arama metni (`bind:query`). */
  query?: MaybeFn<string | undefined>;
  /** Copy and export tools: false, or which (default copy, srt, vtt, txt, json). @tr Kopyala ve dışa aktar: false ya da hangileri. */
  tools?: false | readonly ("copy" | TranscriptFormat)[] | undefined;
  /** File name without extension for exports (default "transcript"). @tr Dışa aktarılan dosyanın adı (uzantısız). */
  filename?: string | undefined;
  /** Called with an export instead of the download. @tr İndirme yerine dışa aktarılanla çağrılır. */
  onExport?: Handler<[format: TranscriptFormat, text: string]> | undefined;
  /** Draw only the visible paragraphs: true, false, or from how many (default 300). @tr Yalnız görünen paragrafları çiz: true, false ya da kaç paragraftan sonra (varsayılan 300). */
  virtualize?: boolean | number | undefined;
  /** A pause longer than this many seconds starts a paragraph (default 2). @tr Bu kadar saniyeden uzun duraklama yeni paragraf açar (varsayılan 2). */
  gap?: number | undefined;
  /** Called with a word clicked (before the seek). @tr Tıklanan kelimeyle çağrılır. */
  onWord?: Handler<[word: string, start: number]> | undefined;
  /** false (or reduced motion): the highlight jumps, the view jumps. @tr false (ya da azaltılmış hareket): vurgu ve görünüm atlar. */
  motion?: MaybeFn<boolean | undefined>;
  /** Word glosses `(word, { lang, cue, target }) => gloss | null` (cached): a small gloss over every word of the drawn paragraphs. @tr Kelime anlamları: çizilen paragraflardaki her kelimenin üstünde küçük anlam. */
  dictionary?: Dictionary | undefined;
  /** "inline" (default with a dictionary) or false (no glosses). @tr "inline" (sözlük varsa varsayılan) ya da false. */
  hints?: MaybeFn<"inline" | false | undefined>;
  /** Language to explain words in (default the page's language). @tr Kelimelerin açıklanacağı dil (varsayılan sayfanın dili). */
  targetLang?: MaybeFn<string | undefined>;
  /** Pronunciation `(text, lang)`; default: the system voice (speechSynthesis) when there is one, the word being said marked; false: none. @tr Söyleniş; varsayılan varsa sistem sesi; false: yok. */
  speak?: Speak | false | undefined;
  /** A "read aloud" button on each paragraph (default: with a dictionary, when a voice exists). @tr Her paragrafta "sesli oku" düğmesi (varsayılan: sözlük varsa ve ses varsa). */
  sayButton?: boolean | undefined;
  /** Own texts: region, list, search, matches ("{0} of {1}"), none, prev, next, copy, export, back, empty, loading, seek ("Go to {0}"), say ("Read aloud"), formats. @tr Kendi metinleriniz. */
  labels?: Partial<Record<string, string>> | undefined;
  /** Extra classes on the root. @tr Köke eklenen sınıflar. */
  class?: ClassProp;
  [attr: string]: unknown;
}

const OWN = ["track", "src", "lang", "player", "time", "onSeek", "speakers", "avatars", "timestamps", "follow", "highlight", "search", "query", "setQuery", "onChange", "tools", "filename", "onExport", "virtualize", "gap", "onWord", "dictionary", "hints", "targetLang", "speak", "sayButton", "motion", "labels", "class"];
const TOOLS: readonly ("copy" | TranscriptFormat)[] = ["copy", "srt", "vtt", "txt", "json"];
const fill = (s: string, ...v: unknown[]): string => v.reduce<string>((acc, x, i) => acc.replace(`{${i}}`, String(x)), s);

/**
 * `<TranscriptView player={player} src="/podcast.whisper.json" speakers={{ SPEAKER_00: { name: "Mert" } }} />`:
 * paragraphs by speaker, click a word to seek, the spoken word highlighted, search, copy and export.
 */
export function TranscriptView(props: TranscriptViewProps): Element {
  const p = props.player;
  const L = (k: string, def: () => string): (() => string) => () => props.labels?.[k] ?? def();
  const time = computed(() => (p ? p.time() : val(props.time)) || 0);
  const quiet = (): boolean => still(props.motion);

  // ── the track: given, or loaded from src ─────────────────────────────────────────────────────────────────────────
  const loaded = signal<CueTrack | null>(null);
  const status = signal<"ready" | "loading" | "error">("ready");
  effect(() => {
    const src = val(props.src);
    if (!src || val(props.track)) return;
    let gone = false;
    status.set("loading");
    loadCaptions(src, props.lang).then((tk) => { if (!gone) { loaded.set(tk); status.set("ready"); } }, () => { if (!gone) status.set("error"); });
    onCleanup(() => { gone = true; });
  });
  const track = computed(() => val(props.track) ?? loaded());
  const built = computed(() => buildParagraphs(track()?.cues ?? [], { gap: props.gap, lang: props.lang ?? track()?.lang }));
  const paras = computed(() => built().paras);
  const words = computed(() => built().words);
  const nameOf = (id: string): string => (props.speakers && props.speakers[id]?.name) || id;

  // ── now: the spoken word and its paragraph ───────────────────────────────────────────────────────────────────────
  const activeWord = computed(() => { const ws = words(), i = lastAt(ws, time()); return i >= 0 && time() <= ws[i]!.end + 1.5 ? i : -1; });
  const activePara = computed(() => { const ps = paras(), i = lastAt(ps, time()); return i >= 0 && time() <= ps[i]!.end + 2 ? i : -1; });
  const isNow = selector(activePara);

  const seek = (sec: number): void => { p?.seek(sec); props.onSeek?.(sec); follower?.back(); };

  // ── search ───────────────────────────────────────────────────────────────────────────────────────────────────────
  // the query: the reader types it; a `query` prop (or bind:query) sets it and hears it back
  const query = signal<string>(untrack(() => val(props.query)) ?? "");
  effect(() => { const x = val(props.query); if (x !== undefined) untrack(() => query.set(x)); });
  const setQuery = (v: string): void => { query.set(v); (props["setQuery"] as ((v: string) => void) | undefined)?.(v); };
  const hits = computed(() => {
    const q = query().trim();
    if (!q) return [] as { para: number; from: number; to: number }[];
    const out: { para: number; from: number; to: number }[] = [];
    for (const pa of paras()) for (const [a, b] of matchRanges(pa.text, q)) {
      let from = pa.first, to = pa.first;
      pa.words.forEach((w, k) => { if (w.at <= a) from = pa.first + k; if (w.at < b) to = pa.first + k; });
      out.push({ para: pa.id, from, to });
    }
    return out;
  });
  const cur = signal(0);
  effect(() => { const hs = hits(); untrack(() => { const t0 = time(); const i = hs.findIndex((x) => paras()[x.para]!.end >= t0); cur.set(hs.length ? Math.max(0, i) : 0); }); });
  const hitWords = computed(() => {
    const m = new Map<number, Map<number, boolean>>(), hs = hits(), c = cur();
    hs.forEach((x, i) => { let s = m.get(x.para); if (!s) m.set(x.para, (s = new Map())); for (let w = x.from; w <= x.to; w++) s.set(w, (s.get(w) ?? false) || i === c); });
    return m;
  });

  // ── rows ─────────────────────────────────────────────────────────────────────────────────────────────────────────
  const paraEls = new Map<number, HTMLElement>(), textEls = new Map<number, HTMLElement>(), wordEls = new Map<number, HTMLElement[]>();
  const stop = signal(0); // the paragraph with tabindex 0
  const hl = h("span", { class: "m-tr-hl", "aria-hidden": "true" }) as HTMLElement;
  let last: { x: number; y: number; w: number; h: number } | null = null;

  // ── learning: glosses over words, reading aloud ─────────────────────────────────────────────────────────────────
  const hasVoice = (): boolean => props.speak !== false && (typeof props.speak === "function" || canSpeak());
  const sayOn = (): boolean => hasVoice() && (props.sayButton ?? !!props.dictionary);
  const glossOn = (): boolean => !!props.dictionary && (val(props.hints) ?? "inline") !== false;
  let said: HTMLElement | null = null;
  const markSaid = (el: HTMLElement | null): void => { said?.classList.remove("is-said"); said = el; el?.classList.add("is-said"); };
  const readAloud = async (pa: TranscriptParagraph): Promise<void> => {
    if (!hasVoice()) return;
    const lang = pa.lang ?? "";
    markSaid(null);
    if (typeof props.speak === "function") { await props.speak(pa.text, lang); return; }
    await systemSpeak(pa.text, lang, { onBoundary: (i) => { let k = -1; pa.words.forEach((w, j) => { if (w.at <= i) k = j; }); markSaid(wordEls.get(pa.id)?.[k] ?? null); } });
    markSaid(null);
  };
  onCleanup(() => markSaid(null));

  const head = (pa: TranscriptParagraph, prev: TranscriptParagraph | undefined): unknown => {
    const same = !!prev && prev.speaker === pa.speaker;
    const who = props.speakers !== false && pa.speaker && !same ? pa.speaker : null;
    const meta = who && props.speakers ? props.speakers[who] : undefined;
    const color = who ? speakerColor(nameOf(who), meta?.color) : undefined;
    return h("div", { class: "m-tr-head" },
      who && props.avatars !== false ? h(Avatar, { name: nameOf(who), src: meta?.avatar ?? null, size: "sm", color, decorative: true }) : null,
      who ? h(SpeakerLabel, { name: nameOf(who), variant: "text", color: meta?.color ?? null, class: "m-tr-name" }) : null,
      sayOn() ? h(IconButton, { icon: speakIcon, size: "xs", variant: "ghost", class: "m-tr-say", tabindex: "-1", label: L("say", () => t`Read aloud`),
        onClick: (e: MouseEvent) => { e.stopPropagation(); void readAloud(pa); } }) : null,
      props.timestamps === false ? null : h(Button, {
        variant: "link", size: "sm", class: "m-tr-time", tabindex: "-1",
        "aria-label": () => fill(props.labels?.["seek"] ?? t`Go to {0}`, stamp(pa.start)),
        onClick: (e: MouseEvent) => { e.stopPropagation(); seek(pa.start); },
      }, stamp(pa.start)));
  };

  const paraEl = (pa: TranscriptParagraph, plainList: boolean): HTMLElement => {
    const ws = pa.words;
    const spans: HTMLElement[] = [];
    const text = h("p", { class: "m-tr-text", lang: pa.lang ?? null, dir: "auto" }) as HTMLElement;
    ws.forEach((w, i) => {
      if (i) text.append(" ");
      const s = h("span", { class: "m-tr-w", "data-w": pa.first + i }) as HTMLElement;
      if (glossOn()) {
        const lang = pa.lang ?? "", target = val(props.targetLang) ?? locale();
        s.append(glossRuby(w.text, lookupWord(props.dictionary!, w.text.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ""), { lang, cue: null, target }), (g) => { if (g) s.setAttribute("title", g.gloss); }));
      } else s.append(w.text);
      spans.push(s);
      text.append(s);
    });
    const prev = untrack(paras)[pa.id - 1];
    const el = h("div", {
      class: () => cx("m-tr-para", isNow(pa.id) && "is-now", prev && prev.speaker === pa.speaker && "is-cont"),
      role: plainList ? "listitem" : null, "data-i": pa.id,
      tabindex: () => (stop() === pa.id ? "0" : "-1"),
      "aria-current": () => (isNow(pa.id) ? "time" : null),
      onFocusIn: () => stop.set(pa.id),
    }, head(pa, prev), text) as HTMLElement;
    paraEls.set(pa.id, el); textEls.set(pa.id, text); wordEls.set(pa.id, spans);
    // search marks for this paragraph only
    effect(() => {
      const s = hitWords().get(pa.id);
      spans.forEach((sp, i) => { const v = s?.get(pa.first + i); sp.classList.toggle("is-hit", v !== undefined); sp.classList.toggle("is-cur", v === true); });
    });
    // a redrawn active paragraph gets the highlight back
    if (untrack(activePara) === pa.id) queueMicrotask(() => moveHl(untrack(activeWord), true));
    onCleanup(() => { if (paraEls.get(pa.id) === el) { paraEls.delete(pa.id); textEls.delete(pa.id); wordEls.delete(pa.id); } });
    return el;
  };

  // ── the highlight: one pill that glides from word to word (FLIP on the engine, measured once per word) ──────────
  const moveHl = (wi: number, instant = false): void => {
    const mode = untrack(() => val(props.highlight)) ?? "word";
    const w = untrack(words)[wi];
    const host = w ? textEls.get(w.para) : null;
    const span = w && host ? wordEls.get(w.para)?.[wi - untrack(paras)[w.para]!.first] : null;
    if (mode !== "word" || !host || !span) { hl.remove(); last = null; return; }
    if (hl.parentNode !== host) { host.prepend(hl); last = null; }
    const box = { x: span.offsetLeft, y: span.offsetTop, w: span.offsetWidth, h: span.offsetHeight };
    setStyle(hl, { transform: `translate(${box.x}px, ${box.y}px)`, width: `${box.w}px`, height: `${box.h}px` });
    const from = last;
    last = box;
    if (instant || quiet()) return;
    if (!from) { play(hl, { opacity: [0, 1] }, { duration: 160, easing: "out" }); return; }
    if (from.x === box.x && from.y === box.y && from.w === box.w) return;
    const sx = box.w ? from.w / box.w : 1, sy = box.h ? from.h / box.h : 1;
    play(hl, [{ transform: `translate(${from.x}px, ${from.y}px) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})` }, { transform: `translate(${box.x}px, ${box.y}px)` }], { duration: 240, easing: "expo" });
  };
  effect(() => { const wi = activeWord(); val(props.highlight); untrack(() => moveHl(wi)); });

  // ── body: a plain list, or a virtual one for long transcripts ───────────────────────────────────────────────────
  let follower: ScrollFollower | null = null, vapi: VirtualListApi | null = null, viewport: HTMLElement | null = null;
  const virtual = computed(() => { const v = props.virtualize ?? 300; return v === true || (typeof v === "number" && paras().length > v); });
  const listKeys = (e: KeyboardEvent): void => {
    const target = (e.target as HTMLElement).closest?.(".m-tr-para") as HTMLElement | null;
    if (target && isActivateKey(e) && e.target === target) { e.preventDefault(); const i = Number(target.getAttribute("data-i")); const pa = untrack(paras)[i]; if (pa) seek(pa.start); return; }
    const rows = [...paraEls.entries()].sort((a, b) => a[0] - b[0]).map(([, el]) => el);
    roving(e, rows);
  };
  const listClick = (e: MouseEvent): void => {
    const w = (e.target as HTMLElement).closest?.(".m-tr-w");
    if (!w) return;
    const word = untrack(words)[Number(w.getAttribute("data-w"))];
    if (!word) return;
    props.onWord?.(word.text, word.start);
    seek(word.start);
  };
  const body = computed(() => {
    const ps = paras();
    if (!ps.length) return h("div", { class: "m-tr-empty" }, () => (status() === "loading" ? L("loading", () => t`Loading transcript…`)() : status() === "error" ? L("error", () => t`The transcript could not be loaded`)() : L("empty", () => t`No transcript`)()));
    return untrack(() => {
      paraEls.clear(); textEls.clear(); wordEls.clear(); last = null;
      const label = L("list", () => t`Transcript`);
      if (virtual()) {
        const vl = h(VirtualList, {
          items: ps, key: (x: TranscriptParagraph) => x.id, estimate: 110, scroll: "self" as const, class: "m-tr-viewport is-virtual", label,
          render: (it: () => TranscriptParagraph) => paraEl(it(), false), api: (a: VirtualListApi) => { vapi = a; },
        }) as HTMLElement;
        viewport = vl;
      } else {
        viewport = h("div", { class: "m-tr-viewport" }, h("div", { class: "m-tr-list", role: "list", "aria-label": label }, ps.map((x) => paraEl(x, true)))) as HTMLElement;
        vapi = null;
      }
      on(viewport, "keydown", listKeys);
      on(viewport, "click", listClick);
      follower = scrollFollower(viewport, { current: () => paraEls.get(untrack(activePara)) ?? null, quiet });
      observeSize(viewport, () => moveHl(untrack(activeWord), true));
      return viewport;
    });
  });
  // follow: the view glides to the paragraph being spoken
  effect(() => {
    const i = activePara();
    body();
    if (props.follow === false || i < 0) return;
    untrack(() => {
      if (!follower?.following()) return;
      const el = paraEls.get(i);
      if (vapi && (!el || !viewport?.contains(el))) { vapi.scrollToIndex(i, "center"); follower.mark(); return; }
      follower.follow(el);
    });
  });
  const goHit = (d: number): void => {
    const hs = untrack(hits);
    if (!hs.length) return;
    const i = (untrack(cur) + d + hs.length) % hs.length;
    cur.set(i);
    const pa = hs[i]!.para;
    follower?.pause();
    const el = paraEls.get(pa);
    if (el && viewport?.contains(el)) scrollIntoArea(el, viewport, { smooth: !quiet(), margin: 24 });
    else vapi?.scrollToIndex(pa, "center");
  };

  // ── bar: search, matches, copy, export ──────────────────────────────────────────────────────────────────────────
  const count = (): string => {
    const n = hits().length;
    if (!query().trim()) return "";
    return n ? fill(props.labels?.["matches"] ?? t`{0} of {1}`, cur() + 1, n) : L("none", () => t`No matches`)();
  };
  const exportAs = async (f: TranscriptFormat): Promise<void> => {
    const tk = untrack(track);
    if (!tk) return;
    const text = f === "txt" ? transcriptText(untrack(paras), nameOf) : await writeCaptions(tk, f === "json" ? (tk.format === "whisper" ? "whisper" : "json") : f);
    if (props.onExport) { props.onExport(f, text); return; }
    download(`${props.filename ?? "transcript"}.${f}`, text, f === "json" ? "application/json" : f === "vtt" ? "text/vtt;charset=utf-8" : "text/plain;charset=utf-8");
  };
  const tools = props.tools === false ? [] : props.tools ?? TOOLS;
  const formats = tools.filter((x): x is TranscriptFormat => x !== "copy");
  const NAMES: Record<TranscriptFormat, () => string> = { srt: () => "SRT", vtt: () => "WebVTT", txt: () => t`Text`, json: () => "JSON" };
  const bar = props.search === false && !tools.length ? null : h("div", { class: "m-tr-bar" },
    props.search === false ? null : h(SearchBox, {
      class: "m-tr-search", size: "sm", value: query, setValue: setQuery, placeholder: L("search", () => t`Search the transcript`), label: L("search", () => t`Search the transcript`),
      onEnter: () => goHit(1), onKeyDown: (e: KeyboardEvent) => { if (e.key === "Enter" && e.shiftKey) { e.preventDefault(); goHit(-1); } },
    }),
    props.search === false ? null : h("span", { class: "m-tr-count", "aria-live": "polite" }, count),
    props.search === false ? null : h(IconButton, { icon: chevronUp, label: L("prev", () => t`Previous match`), size: "sm", variant: "ghost", disabled: () => !hits().length, onClick: () => goHit(-1) }),
    props.search === false ? null : h(IconButton, { icon: chevronDown, label: L("next", () => t`Next match`), size: "sm", variant: "ghost", disabled: () => !hits().length, onClick: () => goHit(1) }),
    h("span", { class: "m-tr-spacer" }),
    tools.includes("copy") ? h(CopyButton, { text: () => transcriptText(paras(), nameOf), iconOnly: true, label: L("copy", () => t`Copy transcript`), class: "m-tr-copy" }) : null,
    formats.length ? h(Menu, {
      label: L("export", () => t`Download`), icon: downloadIcon, size: "sm", variant: "ghost", placement: "bottom-end",
      items: () => formats.map((f) => ({ label: props.labels?.[f] ?? NAMES[f](), onSelect: () => { void exportAs(f); } })),
    }) : null);

  const root = h("div", {
    ...rest(props, OWN),
    class: () => cx("m-tr", val(props.highlight) === false && "is-plain", val(props.class)),
    role: "region", "aria-label": L("region", () => t`Transcript`),
  }, bar, h("div", { class: "m-tr-stage" }, body,
    props.follow === false ? null : h(FollowChip, {
      show: () => { body(); return !!follower && !follower.following() && activePara() >= 0; },
      direction: () => follower?.away() ?? "down", onClick: () => follower?.back(), label: L("back", () => t`Back to now`), motion: props.motion,
    }))) as HTMLElement;
  return root;
}
