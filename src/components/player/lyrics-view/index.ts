// LyricsView (march/player): synced lyrics. The line being sung sits in the middle (the scroll glides there on a spring
// of the motion engine), sung lines dim, the next ones wait a little dimmer; a click or Enter on a line seeks there.
// Karaoke fills each word as it is sung (from cue.words, or the line's time spread over its syllables), and every
// motion is named and replaceable: lineIn / wordIn take a name or your own function; motion={false} or reduced motion
// leaves a plain highlight. Duets, background vocals, translation and romanization lines, instrumental breaks, a beat
// accent, a "back to now" chip after the reader scrolls away, roving focus, a polite live region, RTL.
// Reads a MediaPlayer (march/av) or a `time` accessor with `onSeek`; lyrics come as a CueTrack, a URL or raw text.
import "./lyrics-view.css";
import { signal, computed, effect, untrack, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, rest, type MaybeFn, type ClassProp, type Handler } from "../../../ui/util.ts";
import { later, isRtl } from "../../../core/util.ts";
import { observeSize } from "../../../ui/observe.ts";
import { roving } from "../../../ui/focus.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { track as glide } from "../../../motion/engine/value.ts";
import { onFrame, measure } from "../../../motion/engine/clock.ts";
import { rise, blurIn, pop } from "../../../motion/text/enter.ts";
import { wave, glow, pulse } from "../../../motion/text/loop.ts";
import { typewriter, scramble } from "../../../motion/text/content.ts";
import { parseCaptions, detectFormat } from "../../../captions/index.ts";
import { loadCaptions } from "../../../captions/load.ts";
import { fillEnds } from "../../../captions/ops.ts";
import { cueNodes } from "../../../captions/render.ts";
import type { Cue, CueTrack, CueWord } from "../../../captions/model.ts";
import type { MediaPlayer } from "../../../av/types.ts";
import type { ColorToken } from "../../../theme/colors.ts";
import { FollowChip, scrollFollower } from "../follow-chip/index.ts";
import { spreadWords } from "./syllables.ts";
import tr from "./tr.ts";

export { syllables, spreadWords } from "./syllables.ts";

messages("tr", tr);

/** stage (big lines, distant ones blurred), scroll (a coloured block), single (one line, cross-fade), strip (a caption strip). @tr stage (büyük satırlar, uzaktakiler bulanık), scroll (renkli blok), single (tek satır, geçişli), strip (altyazı şeridi). */
export type LyricsLook = "stage" | "scroll" | "single" | "strip";
/** The built-in animations. @tr Yerleşik animasyonlar. */
export type LyricsAnimationName = "fill" | "fill-up" | "gradient" | "ball" | "glow" | "grow" | "blur" | "rise" | "drum" | "typewriter" | "scramble" | "wave" | "none";
/** A running effect: stop() is called when its line (or word) is left. @tr Çalışan bir efekt: satırdan (ya da kelimeden) çıkınca stop() çağrılır. */
export interface LyricsEffectHandle { stop?(): void }
/** What a line animation gets. @tr Bir satır animasyonunun aldığı bağlam. */
export interface LyricsAnimationContext {
  cue: Cue;
  /** Row index. @tr Satır sırası. */
  index: number;
  /** The word / syllable elements of the line (empty for a break). @tr Satırın kelime / hece öğeleri. */
  words: HTMLElement[];
  /** Word times (from the file, or spread over syllables). @tr Kelime zamanları. */
  times: CueWord[];
  /** The current time in seconds. @tr Güncel zaman (saniye). */
  time: () => number;
  /** Line length in seconds. @tr Satır süresi (saniye). */
  duration: number;
  rtl: boolean;
}
/** Your own line animation: `(textEl, ctx) => handle`. @tr Kendi satır animasyonunuz: `(metinÖğesi, bağlam) => tutamaç`. */
export type LyricsAnimationFn = (el: HTMLElement, ctx: LyricsAnimationContext) => LyricsEffectHandle | void;
/** Your own word animation, run when a word starts. @tr Kendi kelime animasyonunuz; kelime başlarken çalışır. */
export type LyricsWordFn = (el: HTMLElement, ctx: LyricsAnimationContext & { word: CueWord; wordIndex: number }) => LyricsEffectHandle | void;
/** Built-in line entrances (march/motion/text). @tr Yerleşik satır girişleri (march/motion/text). */
export type LyricsLineIn = "rise" | "blurIn" | "pop" | "typewriter" | "scramble" | "wave" | "glow";
/** One singer of a duet. @tr Düetin bir şarkıcısı. */
export interface LyricsSpeaker {
  /** Theme color token of the singer's lines. @tr Şarkıcının satırlarının tema rengi. */
  color?: ColorToken | undefined;
  /** Which side the lines sit on. @tr Satırların hangi yanda durduğu. */
  side?: "start" | "end" | "center" | undefined;
}
/** A beat level 0–1: an accessor, or an audio source with `level()`. @tr 0–1 vuruş düzeyi: erişimci ya da `level()` olan ses kaynağı. */
export type LyricsBeat = (() => number) | { level(): number };

export interface LyricsLabels {
  /** The chip after scrolling away ("Back to now"). @tr Uzaklaşınca çıkan çip ("Şimdiye dön"). */
  back?: string | undefined;
  /** Accessible name of the list ("Lyrics"). @tr Listenin erişilebilir adı ("Şarkı sözleri"). */
  list?: string | undefined;
  loading?: string | undefined;
  error?: string | undefined;
  empty?: string | undefined;
  /** A break row ("Instrumental"). @tr Ara satırı ("Enstrümantal"). */
  instrumental?: string | undefined;
}

export interface LyricsViewProps {
  /** The lyrics as a parsed track (march/captions). @tr Ayrıştırılmış parça olarak sözler (march/captions). */
  track?: MaybeFn<CueTrack | null | undefined>;
  /** URL of a lyrics / caption file in any format (LRC, WebVTT, SRT, ASS, TTML, lyrics JSON…). @tr Herhangi bir biçimde söz / altyazı dosyasının adresi. */
  src?: MaybeFn<string | null | undefined>;
  /** Raw text: any caption format, or plain lines (shown as a static list). @tr Ham metin: herhangi bir altyazı biçimi ya da düz satırlar (sabit liste). */
  text?: MaybeFn<string | null | undefined>;
  /** Language for the syllable split (default: the track's, else "tr"). @tr Hece bölme dili (varsayılan parçanınki, yoksa "tr"). */
  lang?: string | undefined;
  /** The player to follow and seek (march/av). @tr İzlenecek ve sarılacak oynatıcı (march/av). */
  player?: MediaPlayer | undefined;
  /** Current time in seconds (without a player). @tr Güncel zaman, saniye (oynatıcı yokken). */
  time?: MaybeFn<number | undefined>;
  /** Called with the start of a line picked by click / Enter (also with a player). @tr Tıklama / Enter ile seçilen satırın başlangıcıyla çağrılır. */
  onSeek?: Handler<[seconds: number]> | undefined;
  /** Called when the line being sung changes. @tr Söylenen satır değişince çağrılır. */
  onLine?: Handler<[cue: Cue | null, index: number]> | undefined;
  /** Called with the track once loaded. @tr Parça yüklenince çağrılır. */
  onLoad?: Handler<[track: CueTrack]> | undefined;
  /** stage (default), scroll, single or strip. @tr stage (varsayılan), scroll, single ya da strip. */
  look?: MaybeFn<LyricsLook | undefined>;
  /** fill (default karaoke, left→right), fill-up, gradient, ball, glow, grow, blur, rise, drum (3D wheel), typewriter, scramble, wave, none; or `(el, ctx) => handle`. @tr fill (varsayılan karaoke), fill-up, gradient, ball, glow, grow, blur, rise, drum (3B çark), typewriter, scramble, wave, none; ya da kendi işleviniz. */
  animation?: MaybeFn<LyricsAnimationName | LyricsAnimationFn | undefined>;
  /** The line entrance alone: a name, your own function, or false (default: what `animation` brings). @tr Yalnız satır girişi: ad, kendi işleviniz ya da false (varsayılan: `animation`ın getirdiği). */
  lineIn?: LyricsLineIn | LyricsAnimationFn | false | undefined;
  /** The word start alone: "lift", "pop", your own function, or false. @tr Yalnız kelime başlangıcı: "lift", "pop", kendi işleviniz ya da false. */
  wordIn?: "lift" | "pop" | LyricsWordFn | false | undefined;
  /** false: no motion at all, a plain highlight (reduced motion does the same). @tr false: hiç hareket yok, düz vurgu (azaltılmış hareket de böyle). */
  motion?: MaybeFn<boolean | undefined>;
  /** Beat level 0–1 that pulses the active line (an accessor or `{ level() }`). @tr Etkin satırı titreten 0–1 vuruş düzeyi. */
  beat?: LyricsBeat | undefined;
  /** Singers by name (cue.speaker): color and side. Unnamed ones alternate start / end. @tr Ada göre şarkıcılar: renk ve yan. */
  speakers?: Record<string, LyricsSpeaker> | undefined;
  /** Show the translation line under each line (default true when the track has them). @tr Her satırın altında çeviri (varsayılan true). */
  translation?: MaybeFn<boolean | undefined>;
  /** Show the romanization line (default false). @tr Latin harfli okunuş satırı (varsayılan false). */
  romanization?: MaybeFn<boolean | undefined>;
  /** Spread a line's time over its syllables when it has no word times (default true). @tr Kelime zamanı yoksa satır süresini hecelere dağıt (varsayılan true). */
  syllabify?: boolean | undefined;
  /** Instrumental breaks: "notes" (default, breathing ♪), "countdown" (a ring before the next line) or false. @tr Enstrümantal aralar: "notes" (varsayılan), "countdown" ya da false. */
  breaks?: MaybeFn<"notes" | "countdown" | false | undefined>;
  /** A silence at least this long (s) between lines becomes a break (default 6). @tr Satırlar arasında en az bu kadar (sn) sessizlik ara olur (varsayılan 6). */
  breakGap?: number | undefined;
  /** Plain mode: a static list, no dimming, no motion, no auto-scroll. @tr Sade kip: sabit liste, soluklaştırma, hareket ve otomatik kaydırma yok. */
  plain?: MaybeFn<boolean | undefined>;
  /** Text size: sm, md (default), lg, xl or a scale number. @tr Yazı boyutu: sm, md (varsayılan), lg, xl ya da ölçek sayısı. */
  size?: MaybeFn<"sm" | "md" | "lg" | "xl" | number | undefined>;
  /** High contrast: full-strength text, sung words underlined, no blur. @tr Yüksek karşıtlık: tam renk metin, söylenen kelimeler altı çizili, bulanıklık yok. */
  contrast?: MaybeFn<boolean | undefined>;
  /** Announce each new line in a polite live region (off by default for music; a number = ms between announcements, default 1500). @tr Her yeni satırı nazik canlı bölgede duyur (müzikte varsayılan kapalı). */
  announce?: boolean | number | undefined;
  /** After the reader scrolls away, follow again after this many ms (default: only the chip). @tr Okuyucu kaydırınca bu kadar ms sonra yeniden izle (varsayılan yalnız çip). */
  resume?: number | false | undefined;
  /** The "back to now" chip: true (default), false, or your own node (gets a click). @tr "Şimdiye dön" çipi: true (varsayılan), false ya da kendi düğümünüz. */
  backChip?: unknown;
  /** Own texts. @tr Kendi metinleriniz. */
  labels?: LyricsLabels | undefined;
  /** Extra classes on the root. @tr Köke eklenen sınıflar. */
  class?: ClassProp;
  [attr: string]: unknown;
}

interface Row { cue: Cue; brk: boolean; times: CueWord[]; bg: boolean }
type Live = { stop: () => void };

const OWN = ["style", "track", "src", "text", "lang", "player", "time", "onSeek", "onLine", "onLoad", "look", "animation", "lineIn", "wordIn", "motion", "beat", "speakers", "translation", "romanization", "syllabify", "breaks", "breakGap", "plain", "size", "contrast", "announce", "resume", "backChip", "labels", "class"];
const LINE_IN: Record<LyricsLineIn, (el: HTMLElement, o?: object) => LyricsEffectHandle> = {
  rise: (el) => rise(el, { by: "word", stagger: 60 }), blurIn: (el) => blurIn(el, { duration: 600, stagger: 70 }), pop: (el) => pop(el, { by: "word" }),
  typewriter: (el) => typewriter(el), scramble: (el) => scramble(el, { duration: 900 }), wave: (el) => wave(el, { stagger: 45 }), glow: (el) => glow(el),
};
const DEFAULT_IN: Partial<Record<LyricsAnimationName, LyricsLineIn>> = { blur: "blurIn", rise: "rise", typewriter: "typewriter", scramble: "scramble", wave: "wave", glow: "glow" };
const KARAOKE = new Set(["fill", "fill-up", "gradient"]);
const SIZE: Record<string, number> = { sm: 0.8, md: 1, lg: 1.25, xl: 1.5 };
const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
const SIDES = ["start", "end"] as const;

/** Rows from a track: lines (ends filled), breaks for instrumental cues and long silences, word times per line. */
function buildRows(track: CueTrack | null, o: { gap: number; breaks: boolean; lang: string; syllabify: boolean }): Row[] {
  if (!track) return [];
  const cues = track.cues.filter((c) => c.kind !== "chapter" && c.kind !== "note");
  // plain lines without times: a static list as given
  if (!cues.some((c) => c.start > 0 || c.end > 0)) return cues.map((c) => ({ cue: c, brk: false, times: [], bg: c.kind === "background" }));
  const all = fillEnds([...cues].sort((a, b) => a.start - b.start));
  const rows: Row[] = [];
  const brk = (start: number, end: number): void => { if (o.breaks) rows.push({ cue: { start, end, text: "", kind: "instrumental" }, brk: true, times: [], bg: false }); };
  if (all[0] && all[0].start >= o.gap) brk(0, all[0].start);
  all.forEach((c, i) => {
    const next = all[i + 1];
    if (c.kind === "instrumental" || !c.text.trim()) brk(c.start, next ? next.start : c.end);
    else {
      const words = c.words?.length ? c.words.map((w, k, ws) => ({ ...w, end: w.end > w.start ? w.end : ws[k + 1]?.start ?? c.end })) : o.syllabify ? spreadWords(c, c.lang ?? o.lang) : [];
      rows.push({ cue: c, brk: false, times: words, bg: c.kind === "background" });
      if (next && next.start - c.end >= o.gap) brk(c.end, next.start);
    }
  });
  return rows;
}

/**
 * `<LyricsView player={player} src="/song.lrc" />`, `<LyricsView track={track} time={$t} onSeek={(s) => ($t = s)} look="scroll" animation="ball" />`,
 * `<LyricsView text={lrc} speakers={{ F: { color: "brand-pink", side: "end" } }} romanization breaks="countdown" />`.
 */
export function LyricsView(props: LyricsViewProps): Element {
  const p = props.player;
  const L = (k: keyof LyricsLabels, d: () => string) => (): string => props.labels?.[k] ?? d();
  const time = computed(() => (p ? p.time() : Number(val(props.time)) || 0));

  // ── loading: a track, raw text (any format, or plain lines) or a URL (any format) ──────────────────────────────
  const loaded = signal<CueTrack | null>(null);
  const status = signal<"ready" | "loading" | "error">("ready");
  let token = 0;
  const plainTrack = (s: string): CueTrack => ({ cues: s.split(/\r?\n/).filter((l) => l.trim()).map((text) => ({ start: 0, end: 0, text })), format: "text" });
  const accept = (tk: CueTrack): void => { loaded.set(tk); status.set("ready"); props.onLoad?.(tk); };
  effect(() => {
    const given = val(props.track), text = val(props.text);
    const src = val(props.src) ?? (given || text != null ? null : p?.item()?.tracks?.find((x) => x.kind === "lyrics")?.src ?? null);
    const me = ++token;
    untrack(() => {
      if (given) return accept(given);
      if (text != null) {
        if (!detectFormat(text)) return accept(plainTrack(text));
        status.set("loading");
        parseCaptions(text).then((tk) => { if (me === token) accept(tk); }, () => { if (me === token) accept(plainTrack(text)); });
        return;
      }
      if (!src) { loaded.set(null); status.set("ready"); return; }
      status.set("loading");
      loadCaptions(src, props.lang).then((tk) => { if (me === token) accept(tk); }, () => { if (me === token) status.set("error"); });
    });
  });

  // ── rows, the active one, and what each animation means ────────────────────────────────────────────────────────
  const breaks = computed(() => { const b = val(props.breaks); return b === false ? false : b ?? "notes"; });
  const rows = computed(() => {
    const tk = loaded();
    return buildRows(tk, { gap: props.breakGap ?? 6, breaks: breaks() !== false, lang: props.lang ?? tk?.lang ?? "tr", syllabify: props.syllabify !== false });
  });
  const timed = computed(() => rows().some((r) => r.cue.end > 0));
  const plain = computed(() => !!val(props.plain));
  const quiet = computed(() => plain() || still(props.motion));
  const anim = computed(() => { const a = val(props.animation); return typeof a === "function" ? a : a ?? "fill"; });
  const name = computed((): LyricsAnimationName => (quiet() ? "none" : typeof anim() === "function" ? "none" : anim() as LyricsAnimationName));
  const look = computed(() => val(props.look) ?? "stage");
  const karaoke = computed(() => KARAOKE.has(name()));
  // the main line: the last one started (background vocals ride along with it, they never take its place)
  const active = computed(() => {
    if (!timed()) return -1;
    const rs = rows(), tm = time();
    let a = -1;
    for (let i = 0; i < rs.length && rs[i]!.cue.start <= tm; i++) if (!rs[i]!.bg) a = i;
    return a;
  });

  // speakers: given sides / colors, else alternate start / end in order of appearance
  const sideOf = computed(() => {
    const m = new Map<string, LyricsSpeaker>();
    for (const r of rows()) {
      const s = r.cue.speaker;
      if (s && !m.has(s)) m.set(s, { side: SIDES[m.size % 2], ...props.speakers?.[s] });
    }
    return m;
  });

  // ── follow: the scroll glides to the active line; the reader's own scroll pauses it until "back to now" ──────────
  let rowEls: HTMLElement[] = [];
  let lines: HTMLElement[] = [];
  let wordEls: HTMLElement[][] = [];

  const viewport = h("div", { class: "m-lyrics-viewport" }) as HTMLElement;
  const list = h("ul", {
    class: "m-lyrics-list", "aria-label": L("list", () => t`Lyrics`),
    onKeyDown: (e: KeyboardEvent) => { roving(e, lines); },
    onFocusIn: (e: FocusEvent) => { const i = lines.indexOf(e.target as HTMLElement); if (i >= 0) stop.set(i); },
  }) as HTMLElement;
  viewport.append(list);
  const stop = signal(0); // the row with tabindex 0

  const f = scrollFollower(viewport, { align: 0.42, current: () => rowEls[untrack(active)], quiet: () => untrack(quiet), resume: props.resume || undefined, spring: { stiffness: 70, damping: 17 } });
  const center = (a: number, jump = false): void => {
    if (plain() || look() === "single" || look() === "strip" || name() === "drum") return;
    f.follow(rowEls[a], jump);
  };
  const back = (): void => f.back();
  observeSize(viewport, () => center(untrack(active), true));

  // ── seek ────────────────────────────────────────────────────────────────────────────────────────────────────────
  const seekable = computed(() => timed() && !!(p || props.onSeek));
  const seek = (i: number): void => {
    const r = untrack(rows)[i];
    if (!r) return;
    p?.seek(r.cue.start);
    props.onSeek?.(r.cue.start);
    if (!untrack(f.following)) back();
  };

  // ── drawing the rows ────────────────────────────────────────────────────────────────────────────────────────────
  const breakNode = (): Node => {
    if (breaks() === "countdown") {
      const ring = h("svg", { class: "m-lyrics-ring", viewBox: "0 0 36 36", "aria-hidden": "true" },
        h("circle", { class: "m-lyrics-ring-track", cx: 18, cy: 18, r: 15, pathLength: 1 }),
        h("circle", { class: "m-lyrics-ring-fill", cx: 18, cy: 18, r: 15, pathLength: 1, "stroke-dasharray": "0 1" }));
      return h("span", { class: "m-lyrics-count", "aria-hidden": "true" }, ring, h("span", { class: "m-lyrics-dots" }, h("i"), h("i"), h("i"))) as Node;
    }
    return h("span", { class: "m-lyrics-notes", "aria-hidden": "true" }, "♪ … ♪") as Node;
  };

  const build = (rs: readonly Row[]): void => {
    const showTr = (): boolean => val(props.translation) !== false;
    const showRom = (): boolean => !!val(props.romanization);
    const speakers = untrack(sideOf);
    rowEls = []; lines = []; wordEls = [];
    const items = rs.map((r, i) => {
      const sp = r.cue.speaker ? speakers.get(r.cue.speaker) : undefined;
      const words = !r.brk && r.times.length && !untrack(plain);
      const textEl = h("span", { class: "m-lyrics-text", lang: r.cue.lang ?? null },
        r.brk ? breakNode() : words ? cueNodes({ ...r.cue, words: r.times }, { words: true }) : cueNodes(r.cue)) as HTMLElement;
      wordEls.push(words ? Array.from(textEl.querySelectorAll<HTMLElement>(".m-cue-w")) : []);
      const extra = r.brk ? [] : [
        r.cue.romanized ? h("span", { class: "m-lyrics-rom", hidden: () => !showRom() }, r.cue.romanized) : null,
        r.cue.translation ? h("span", { class: "m-lyrics-tr", hidden: () => !showTr() }, r.cue.translation) : null,
      ];
      const body = [textEl, ...extra];
      const line = (untrack(seekable)
        ? h("button", { type: "button", class: "m-lyrics-line", tabindex: () => (stop() === i ? 0 : -1), onClick: () => seek(i), "aria-label": r.brk ? L("instrumental", () => t`Instrumental`) : null }, body)
        : h("span", { class: "m-lyrics-line", "aria-label": r.brk ? L("instrumental", () => t`Instrumental`) : null }, body)) as HTMLElement;
      lines.push(line);
      const li = h("li", {
        class: cx("m-lyrics-row", r.brk && "is-break", r.bg && "is-bg", sp && `m-lyrics-side-${sp.side ?? "start"}`),
        "data-m-color": sp?.color ?? null, "data-speaker": r.cue.speaker ?? null,
      }, line) as HTMLElement;
      rowEls.push(li);
      return li;
    });
    list.replaceChildren(...items);
    if (!untrack(seekable)) lines = [];
  };

  // ── per-row state: classes, distance, the line's animations ─────────────────────────────────────────────────────
  const running = new Map<number, Live[]>();
  const stopRow = (i: number): void => { for (const x of running.get(i) ?? []) x.stop(); running.delete(i); };
  const ctxOf = (i: number): LyricsAnimationContext => {
    const r = untrack(rows)[i]!;
    return { cue: r.cue, index: i, words: wordEls[i] ?? [], times: r.times, time, duration: r.cue.end - r.cue.start, rtl: isRtl(rowEls[i]) };
  };
  const keep = (i: number, h0: LyricsEffectHandle | void): void => { if (h0?.stop) { const l = running.get(i) ?? []; l.push({ stop: () => h0.stop!() }); running.set(i, l); } };
  const textOf = (i: number): HTMLElement | null => rowEls[i]?.querySelector<HTMLElement>(".m-lyrics-text") ?? null;
  const ball = h("span", { class: "m-lyrics-ball", "aria-hidden": "true" }) as HTMLElement;
  let ballAt: { x: number; y: number }[] = [];

  const enter = (i: number): void => {
    const el = textOf(i), r = untrack(rows)[i];
    if (!el || !r || untrack(quiet)) return;
    if (r.brk) { if (untrack(breaks) === "notes") keep(i, pulse(el.querySelector<HTMLElement>(".m-lyrics-notes") ?? el, { stagger: 220, duration: 900 })); return; }
    const a = untrack(anim);
    const own = props.lineIn;
    if (typeof a === "function") keep(i, a(el, ctxOf(i)));
    const li = own === false ? null : typeof own === "function" ? own : LINE_IN[(own ?? DEFAULT_IN[untrack(name)]) as LyricsLineIn];
    if (li) keep(i, li(el, ctxOf(i)));
    if (untrack(name) === "grow") {
      play(el, [{ transform: "scale(1)" }, { transform: "scale(1.07)" }], { duration: 520, easing: "spring" });
      keep(i, { stop: () => play(el, [{ transform: "scale(1.07)" }, { transform: "scale(1)" }], { duration: 360, easing: "out" }) });
    }
    if (untrack(name) === "ball" && wordEls[i]?.length) {
      el.append(ball);
      measure(() => { ballAt = (wordEls[i] ?? []).map((w) => ({ x: w.offsetLeft + w.offsetWidth / 2, y: w.offsetTop })); });
      keep(i, { stop: () => ball.remove() });
    }
  };

  const wordFx = (): LyricsWordFn | null => {
    const w = props.wordIn;
    if (w === false || untrack(quiet)) return null;
    if (typeof w === "function") return w;
    const kind = w ?? (untrack(karaoke) || untrack(name) === "none" || untrack(name) === "drum" ? null : untrack(name) === "ball" ? "pop" : "lift");
    if (kind === "pop") return (el) => { play(el, [{ transform: "scale(1)" }, { transform: "scale(1.18)", offset: 0.4 }, { transform: "scale(1)" }], { duration: 380, easing: "out", fill: "none" }); };
    if (kind === "lift") return (el) => { play(el, [{ transform: "translateY(0em)" }, { transform: "translateY(-0.12em)", offset: 0.45 }, { transform: "translateY(0em)" }], { duration: 420, easing: "out", fill: "none" }); };
    return null;
  };

  // classes and distances; enter / leave animations; the live region; onLine
  const state = new Map<number, { p: number[]; s: number[] }>();
  const clearWords = (i: number): void => {
    for (const w of wordEls[i] ?? []) { w.style.removeProperty("--m-lv-p"); w.classList.remove("is-on", "is-sung"); }
    state.delete(i);
  };
  let prev = -2;
  const live = signal("");
  let lastSaid = 0, sayTimer: ReturnType<typeof setTimeout> | undefined;
  const say = (text: string): void => {
    if (!props.announce || !text) return;
    const gap = typeof props.announce === "number" ? props.announce : 1500, now = Date.now();
    clearTimeout(sayTimer);
    if (now - lastSaid >= gap) { lastSaid = now; live.set(text); } else sayTimer = later(() => { lastSaid = Date.now(); live.set(text); }, gap - (now - lastSaid));
  };
  const paint = (a: number): void => {
    if (a === prev) return;
    const was = prev;
    prev = a;
    const rs = untrack(rows);
    rowEls.forEach((el, i) => {
      el.classList.toggle("is-active", i === a);
      el.classList.toggle("is-past", a >= 0 && i < a);
      el.classList.toggle("is-next", i > a);
      el.classList.toggle("is-next1", i === a + 1);
      el.style.setProperty("--m-lv-d", String(Math.min(6, Math.abs(i - Math.max(a, 0)))));
      if (i === a) lines[i]?.setAttribute("aria-current", "true"); else lines[i]?.removeAttribute("aria-current");
    });
    if (was >= 0) { stopRow(was); clearWords(was); }
    for (const k of [...running.keys()]) if (k !== a && !(rs[k]?.bg)) stopRow(k);
    if (a >= 0) {
      const focusInside = list.contains(list.ownerDocument.activeElement);
      if (!focusInside) stop.set(a);
      enter(a);
      const look0 = untrack(look);
      if ((look0 === "single" || look0 === "strip") && !untrack(quiet)) {
        if (was >= 0 && rowEls[was]) play(rowEls[was]!, [{ opacity: 1, transform: "translateY(0%)" }, { opacity: 0, transform: "translateY(-45%)" }], { duration: 300, easing: "out", fill: "none" });
        if (rowEls[a]) play(rowEls[a]!, [{ opacity: 0, transform: "translateY(45%)", filter: "blur(6px)" }, { opacity: 1, transform: "translateY(0%)", filter: "blur(0px)" }], { duration: 460, easing: "expo", fill: "backwards" });
      }
      center(a, was === -2);
      say(rs[a]!.brk ? "" : rs[a]!.cue.text);
    }
    props.onLine?.(a >= 0 ? rs[a]!.cue : null, a);
  };

  // ── the frame: word fill, word states, the ball, the countdown, the bg vocals ───────────────────────────────────
  const tick = (tm: number): void => {
    const a = untrack(active), rs = untrack(rows);
    if (a < 0) return;
    const smooth = untrack(karaoke), wfx = wordFx();
    const liveRows = [a];
    for (let i = a + 1; i < rs.length && rs[i]!.bg; i++) {
      const on0 = rs[i]!.cue.start <= tm && tm < rs[i]!.cue.end + 0.5;
      rowEls[i]?.classList.toggle("is-active", on0);
      if (on0) { liveRows.push(i); if (!running.has(i)) { running.set(i, []); enter(i); } }
      else if (running.has(i)) { stopRow(i); clearWords(i); }
    }
    for (const i of liveRows) {
      const r = rs[i]!;
      if (r.brk) {
        const el = rowEls[i];
        if (!el || untrack(breaks) !== "countdown") continue;
        const pr = clamp01((tm - r.cue.start) / Math.max(0.1, r.cue.end - r.cue.start));
        el.querySelector(".m-lyrics-ring-fill")?.setAttribute("stroke-dasharray", `${pr.toFixed(4)} 1`);
        el.querySelectorAll<HTMLElement>(".m-lyrics-dots i").forEach((d, k) => d.style.setProperty("--m-lv-p", clamp01(pr * 3 - k).toFixed(3)));
        continue;
      }
      const ws = wordEls[i] ?? [];
      if (!ws.length) continue;
      const st = state.get(i) ?? { p: [], s: [] };
      state.set(i, st);
      let cur = -1;
      r.times.forEach((w, k) => {
        const el = ws[k];
        if (!el) return;
        const pr = clamp01((tm - w.start) / Math.max(0.05, w.end - w.start));
        const s = pr >= 1 ? 2 : tm >= w.start ? 1 : 0;
        if (tm >= w.start) cur = k;
        if (smooth) { const v = Math.round(pr * 1000) / 1000; if (st.p[k] !== v) { st.p[k] = v; el.style.setProperty("--m-lv-p", String(v)); } }
        if (st.s[k] !== s) {
          const first = st.s[k] === undefined;
          st.s[k] = s;
          el.classList.toggle("is-on", s === 1);
          el.classList.toggle("is-sung", s === 2);
          if (s === 1 && !first && wfx) keep(i, wfx(el, { ...ctxOf(i), word: w, wordIndex: k }));
          else if (s === 1 && first && wfx && tm - w.start < 0.15) keep(i, wfx(el, { ...ctxOf(i), word: w, wordIndex: k }));
        }
      });
      if (i === a && ball.isConnected && cur >= 0 && ballAt.length) {
        const w = r.times[cur]!, to = ballAt[cur]!, from = ballAt[cur - 1] ?? { x: to.x, y: to.y };
        const hop = clamp01((tm - w.start) / Math.max(0.05, Math.min(0.35, (w.end - w.start) * 0.8)));
        const x = from.x + (to.x - from.x) * hop, y = from.y + (to.y - from.y) * hop - Math.sin(Math.PI * hop) * 18;
        ball.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      }
    }
  };

  // rows draw again when the lyrics, the seekability or plain mode change; then the active row is painted
  effect(() => { const rs = rows(); seekable(); plain(); sideOf(); untrack(() => { for (const k of [...running.keys()]) stopRow(k); state.clear(); build(rs); prev = -2; paint(active()); }); });
  effect(() => { const a = active(); untrack(() => paint(a)); });
  effect(() => { const tm = time(); active(); untrack(() => tick(tm)); });

  // ── 3D drum: every row turns on a wheel around the active one (a spring of the engine) ──────────────────────────
  const wheel = glide(() => Math.max(0, active()), { spring: { stiffness: 110, damping: 18 } });
  effect(() => {
    if (name() !== "drum") return;
    const w = wheel();
    untrack(() => rowEls.forEach((el, i) => {
      const o = i - w;
      if (Math.abs(o) > 6) { el.style.setProperty("--m-lv-o", o > 0 ? "6" : "-6"); return; }
      el.style.setProperty("--m-lv-o", o.toFixed(3));
    }));
  });

  // ── beat: the active line swells and glows with the level ────────────────────────────────────────────────────────
  const root = h("div", {
    ...rest(props, OWN),
    class: () => cx("m-lyrics", `m-lyrics-${look()}`, `m-lyrics-a-${name()}`, karaoke() && "m-lyrics-k", plain() && "m-lyrics-plain", quiet() && "m-lyrics-still",
      val(props.contrast) && "m-lyrics-contrast", !f.following() && "is-away", !timed() && "is-static", val(props.class)),
    style: () => {
      const s = val(props.size), own = val(props["style"] as MaybeFn<Record<string, unknown> | undefined>);
      return { ...(own && typeof own === "object" ? own : {}), "--m-lv-scale": String(typeof s === "number" ? s : SIZE[s ?? "md"] ?? 1) };
    },
  }) as HTMLElement;
  const beat = props.beat;
  if (beat) {
    let last = -1;
    const read = typeof beat === "function" ? beat : () => beat.level();
    onCleanup(onFrame(() => {
      const v = untrack(quiet) ? 0 : Math.round(clamp01(Number(read()) || 0) * 100) / 100;
      if (v !== last) { last = v; root.style.setProperty("--m-lv-beat", String(v)); }
    }, { phase: "write" }));
  }

  // ── chip, status, live region ────────────────────────────────────────────────────────────────────────────────────
  const away = (): boolean => !f.following() && timed() && !plain();
  const chip = (): unknown => {
    const c = props.backChip;
    if (c === false) return null;
    if (c != null && c !== true) return () => (away() ? h("span", { class: "m-lyrics-back", onClick: back }, c) : null);
    return h(FollowChip, { class: "m-lyrics-back", placement: "inline", show: away, direction: f.away, onClick: back, label: L("back", () => t`Back to now`), motion: () => !quiet() });
  };
  const note = (): unknown => {
    const s = status();
    if (s === "loading") return h("p", { class: "m-lyrics-status", role: "status" }, L("loading", () => t`Loading lyrics…`));
    if (s === "error") return h("p", { class: "m-lyrics-status", role: "alert" }, L("error", () => t`Lyrics could not be loaded`));
    return rows().length ? null : h("p", { class: "m-lyrics-status" }, L("empty", () => t`No lyrics`));
  };
  root.append(
    viewport,
    h("div", { class: "m-lyrics-overlay" }, note, chip) as Node,
    ...(props.announce ? [h("span", { class: "m-sr-only", role: "status", "aria-live": "polite", "aria-atomic": "true" }, live) as Node] : []),
  );
  onCleanup(() => { for (const k of [...running.keys()]) stopRow(k); });
  return root;
}
