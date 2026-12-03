// CaptionOverlay (march/player): the captions over a video (or anywhere). It draws the cue(s) showing now from one of
// several language tracks (a second language stacked under it for dual captions), honours the positions files carry
// (WebVTT line / position / size / align, ASS numpad anchors, vertical text), shows SDH speaker names as a colored chip
// or an "[NAME]" label and sound cues in italics with a glyph (each hideable), can make every word a button for a
// dictionary, moves out of the way of text burned into the picture (given rectangles, or found on the frame), and
// shows live captions (partial text lighter) from a socket, an event stream or any feed. For language learners a
// `dictionary` gives each word a gloss (a popover under the tapped word, or small glosses over every word) and `speak`
// pronounces words and lines (the system voice by default, the spoken word highlighted). The viewer's look (font, size,
// color, box, edge, position) comes from march/captions/style as the --m-cap-* variables; CaptionSettings edits it.
import "./caption-overlay.css";
import { signal, computed, effect, untrack, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages, locale } from "../../../core/i18n.ts";
import { val, cx, rest, later, setStyle, type MaybeFn, type ClassProp, type Handler } from "../../../ui/util.ts";
import { play } from "../../../motion/play.ts";
import { still, motionPreset } from "../../../motion/engine/parts.ts";
import { cueAt } from "../../../captions/ops.ts";
import { cueNodes } from "../../../captions/render.ts";
import type { Cue, CuePosition, CueTrack } from "../../../captions/model.ts";
import type { MediaPlayer } from "../../../av/types.ts";
import { captionPrefs, cleanPrefs, captionVars, type CaptionPrefs } from "../../../captions/style.ts";
import { loadCaptions } from "../../../captions/load.ts";
import { lookupWord, glossRuby, canSpeak, systemSpeak, speakIcon, type Dictionary, type Gloss, type Speak } from "../../../captions/learn.ts";
import { connectLive, rollLines, type LiveFeed, type LiveLine } from "./live.ts";
import { avoidShift, detectTextBands, type AvoidRect } from "./avoid.ts";
import { SpeakerLabel } from "../speaker-label/index.ts";
import { Popover } from "../../overlays/popover/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import tr from "./tr.ts";
import { clamp } from "../../../core/util.ts";

messages("tr", tr);

export { captionPrefs, cleanPrefs, captionVars, edgeShadow, CAPTION_DEFAULTS, CAPTION_FONTS, type CaptionPrefs, type CaptionEdge } from "../../../captions/style.ts";
export { lookupWord, canSpeak, systemSpeak, type Dictionary, type Gloss, type GlossContext, type Speak } from "../../../captions/learn.ts";
// kept for VideoPlayer until it imports CaptionSettings from media/caption-settings and loadCaptions from march/captions
export { CaptionSettings, type CaptionSettingsProps } from "../caption-settings/index.ts";
export { loadCaptionTrack } from "../../../captions/load.ts";
export { rollLines, connectLive, type LiveCue, type LiveFeed, type LiveLine } from "./live.ts";
export { avoidShift, detectTextBands, type AvoidRect } from "./avoid.ts";

/** One language track: parsed (`track`) or a file (`src`, loaded on first use). @tr Bir dil parçası: ayrıştırılmış (`track`) ya da dosya (`src`). */
export interface CaptionTrackRef {
  /** BCP 47 language ("tr", "en-GB"). @tr Dil. */
  lang: string;
  /** Name for menus ("Türkçe"). @tr Menülerdeki ad. */
  label?: string | undefined;
  track?: CueTrack | undefined;
  src?: string | undefined;
  /** The one shown when `lang` is not given. @tr `lang` verilmediğinde gösterilen. */
  default?: boolean | undefined;
  kind?: string | undefined;
}

/** How a cue comes in: a name, your own function, or "none". @tr Bir ipucunun girişi: ad, kendi işleviniz ya da "none". */
export type CaptionAnimation = "fade" | "rise" | "none" | ((el: HTMLElement, cue: Cue) => unknown);

/** What to show of SDH (captions for viewers who do not hear the sound). @tr SDH'den ne gösterileceği. */
export interface CaptionSdh {
  /** Speaker names (default true). @tr Konuşan adları. */
  speakers?: boolean | undefined;
  /** Sound cues and [bracketed] sounds in a line (default true). @tr Ses ipuçları ve satırdaki [köşeli] sesler. */
  sounds?: boolean | undefined;
}

export interface CaptionOverlayProps {
  /** Language tracks: `{ lang, label?, track | src, default? }[]` (default: the caption tracks of `player.item()`). @tr Dil parçaları (varsayılan: `player.item()` altyazı parçaları). */
  tracks?: MaybeFn<readonly CaptionTrackRef[] | undefined>;
  /** One parsed track, instead of `tracks`. @tr `tracks` yerine tek ayrıştırılmış parça. */
  track?: MaybeFn<CueTrack | null | undefined>;
  /** The language shown (`bind:lang`); null or "off" hides captions; default: the `default` track, else the first. @tr Gösterilen dil; null ya da "off" altyazıyı gizler. */
  lang?: MaybeFn<string | null | undefined>;
  /** A second language stacked under the first (dual captions, language learning). @tr Birincinin altına dizilen ikinci dil (çift altyazı). */
  secondLang?: MaybeFn<string | null | undefined>;
  /** The player whose time drives the cues (march/av). @tr Zamanı ipuçlarını süren oynatıcı (march/av). */
  player?: MediaPlayer | undefined;
  /** The time in seconds (without a player). @tr Zaman, saniye (oynatıcı yokken). */
  time?: MaybeFn<number | undefined>;
  /** The video for `avoid="auto"` (default: the player's element). @tr `avoid="auto"` için video (varsayılan: oynatıcının öğesi). */
  video?: MaybeFn<HTMLVideoElement | null | undefined>;
  /** Look settings forced by the app (they win over the saved ones). @tr Uygulamanın zorladığı görünüm ayarları (kayıtlıların önüne geçer). */
  settings?: MaybeFn<Partial<CaptionPrefs> | undefined>;
  /** Storage key of the viewer's look (default "m-captions"); false: not saved. @tr İzleyici görünümünün kayıt anahtarı (varsayılan "m-captions"); false: kaydedilmez. */
  storageKey?: string | false | undefined;
  /** Speaker names: "chip" (default, a colored name), "label" ("[MERT]") or false. @tr Konuşan adları: "chip" (renkli ad), "label" ("[MERT]") ya da false. */
  speakers?: MaybeFn<"chip" | "label" | false | undefined>;
  /** SDH: false hides speaker names and sounds; or `{ speakers, sounds }`. @tr SDH: false konuşan adlarını ve sesleri gizler; ya da `{ speakers, sounds }`. */
  sdh?: MaybeFn<boolean | CaptionSdh | undefined>;
  /** Glyph before a sound cue: default ♪ for music, 🔊 otherwise; text, a node, or false. @tr Ses ipucunun önündeki simge: müzikte ♪, değilse 🔊; metin, düğüm ya da false. */
  soundIcon?: unknown;
  /** Makes every word a button: `(word, cue, lang)` (a dictionary, a translation popover). @tr Her kelimeyi bir düğme yapar: `(word, cue, lang)` (sözlük, çeviri balonu). */
  onWord?: Handler<[word: string, cue: Cue, lang: string, el: HTMLElement]> | undefined;
  /** Burned-in text to keep clear of: rectangles (0–1 of the frame), a function of time, or "auto" (looks at the frame). @tr Uzak durulacak gömülü yazı: dikdörtgenler (karenin 0–1'i), zamana göre işlev ya da "auto". */
  avoid?: readonly AvoidRect[] | ((time: number) => readonly AvoidRect[]) | "auto" | null | undefined;
  /** Seconds between frame looks for `avoid="auto"` (default 2). @tr `avoid="auto"` için kare bakışları arasındaki saniye (varsayılan 2). */
  avoidEvery?: number | undefined;
  /** Live captions: a ws:/wss: URL, an event-stream URL, an async iterable or a callback feed. @tr Canlı altyazı: ws:/wss: adresi, olay akışı adresi, async iterable ya da geri çağrılı kaynak. */
  live?: LiveFeed | null | undefined;
  /** Rolling lines of live captions (default 2). @tr Canlı altyazının kayan satır sayısı (varsayılan 2). */
  liveLines?: number | undefined;
  /** Live captions clear after this many ms without a message (default 6000; 0: never). @tr İleti gelmezse canlı altyazı bu kadar ms sonra silinir (varsayılan 6000; 0: hiç). */
  liveHold?: number | undefined;
  /** How a cue comes in: "fade" (default), "rise", "none" or `(el, cue) => …`. @tr Bir ipucunun girişi: "fade" (varsayılan), "rise", "none" ya da `(el, cue) => …`. */
  animation?: MaybeFn<CaptionAnimation | undefined>;
  /** false (or reduced motion): cues appear and move at once. @tr false (ya da azaltılmış hareket): ipuçları anında gelir ve yer değiştirir. */
  motion?: MaybeFn<boolean | undefined>;
  /** Read new cues aloud through a polite live region (default false: a video's own captions would be read twice). @tr Yeni ipuçlarını kibar canlı bölgeyle okut (varsayılan false). */
  announce?: MaybeFn<boolean | undefined>;
  /** Keep colors from the file (default true). @tr Dosyadaki renkleri koru (varsayılan true). */
  colors?: MaybeFn<boolean | undefined>;
  /** Flows in the page instead of covering its positioned parent. @tr Üst öğeyi örtmek yerine sayfada akar. */
  inline?: MaybeFn<boolean | undefined>;
  /** Called with the cues showing now when they change. @tr Gösterilen ipuçları değişince onlarla çağrılır. */
  onCue?: Handler<[cues: Cue[]]> | undefined;
  /** A track file failed to load, or the live feed failed. @tr Bir parça dosyası yüklenemedi ya da canlı kaynak düştü. */
  onError?: Handler<[error: unknown]> | undefined;
  /** Word glosses: `(word, { lang, cue, target }) => gloss | null` (sync or async, cached per word); words become buttons that open a gloss popover. @tr Kelime anlamları: `(kelime, { lang, cue, target }) => anlam | null` (kelime başına önbellekli); kelimeler anlam balonu açan düğmeler olur. */
  dictionary?: Dictionary | undefined;
  /** How glosses show: "popover" (default, under the tapped word), "inline" (small glosses over every word too) or false. @tr Anlamların gösterimi: "popover" (varsayılan), "inline" (her kelimenin üstünde küçük anlam da) ya da false. */
  hints?: MaybeFn<"popover" | "inline" | false | undefined>;
  /** Language to explain words in (default: `secondLang`, else the page's language). @tr Kelimelerin açıklanacağı dil (varsayılan `secondLang`, yoksa sayfanın dili). */
  targetLang?: MaybeFn<string | undefined>;
  /** Pronunciation `(text, lang)`; default: the system voice (speechSynthesis) when there is one, the spoken word highlighted; false: none. @tr Söyleniş `(metin, dil)`; varsayılan: varsa sistem sesi (konuşulan kelime vurgulanır); false: yok. */
  speak?: Speak | false | undefined;
  /** A "say the line" button on each cue (default: when words are buttons and a voice exists). @tr Her ipucunda "satırı seslendir" düğmesi (varsayılan: kelimeler düğmeyse ve ses varsa). */
  sayButton?: MaybeFn<boolean | undefined>;
  /** Own texts: `region` ("Captions"), `live`, `say` ("Say the line"), `pronounce` ("Pronounce {0}"), `lookup` ("Looking up…"), `notFound`, `gloss` ("Meaning of {0}"). @tr Kendi metinleriniz. */
  labels?: { region?: string | undefined; live?: string | undefined; say?: string | undefined; pronounce?: string | undefined; lookup?: string | undefined; notFound?: string | undefined; gloss?: string | undefined } | undefined;
  /** Extra classes on the root. @tr Köke eklenen sınıflar. */
  class?: ClassProp;
  [attr: string]: unknown;
}

const OWN = ["tracks", "track", "lang", "setLang", "secondLang", "setSecondLang", "player", "time", "video", "settings", "storageKey", "speakers", "sdh", "soundIcon", "onWord", "avoid", "avoidEvery", "live", "liveLines", "liveHold", "animation", "motion", "announce", "colors", "inline", "onCue", "onError", "dictionary", "hints", "targetLang", "speak", "sayButton", "labels", "class"];

const sameList = <T>(a: readonly T[] | undefined, b: readonly T[]): boolean => !!a && a.length === b.length && a.every((x, i) => x === b[i]);
const sameRects = (a: readonly AvoidRect[] | undefined, b: readonly AvoidRect[]): boolean => !!a && a.length === b.length && a.every((r, i) => { const s = b[i]!; return Math.abs(r.x - s.x) + Math.abs(r.y - s.y) + Math.abs(r.w - s.w) + Math.abs(r.h - s.h) < 0.01; });


const SOUND = /^\s*[[(（][^\])）]*[\])）]\s*$/;
const MUSIC = /♪|♫|music|müzik|şarkı|melod|song|singing/i;
const NAME_PREFIX = /^([\p{Lu}][\p{Lu}\d .'-]{0,23}):\s+/u;

/** Is the cue a sound ("[door slams]", kind "sound")? @tr İpucu bir ses mi? */
export const isSoundCue = (c: Cue): boolean => c.kind === "sound" || (!c.spans?.length && SOUND.test(c.text));

/**
 * The speaker of a cue and its text without an SDH "NAME:" prefix: from `cue.speaker`, the first voice run, or the
 * prefix itself.
 * @tr Bir ipucunun konuşanı ve "AD:" öneki çıkarılmış metni.
 */
export function cueSpeaker(c: Cue): { name: string | null; text: string } {
  const voice = c.speaker ?? c.spans?.find((s) => s.voice)?.voice ?? null;
  if (voice || c.spans?.length) return { name: voice, text: c.text };
  const m = NAME_PREFIX.exec(c.text);
  return m ? { name: m[1]!.trim(), text: c.text.slice(m[0].length) } : { name: null, text: c.text };
}

/** Where a positioned cue goes (style object), or null for the normal flow. */
export function placeStyle(pos: CuePosition | undefined): Record<string, string> | null {
  if (!pos) return null;
  const s: Record<string, string> = {};
  let tx = "0", ty = "0";
  const anchored = pos.anchor != null && pos.anchor !== 2;
  if (pos.line == null && pos.position == null && !anchored && !pos.vertical && pos.size == null) return null;
  if (pos.line == null && pos.position == null && anchored) {
    const a = Math.min(9, Math.max(1, Math.round(pos.anchor!))), col = (a - 1) % 3;
    if (a >= 7) s["top"] = "6%"; else if (a >= 4) { s["top"] = "50%"; ty = "-50%"; } else s["bottom"] = "6%";
    if (col === 0) { s["left"] = "5%"; s["textAlign"] = "left"; } else if (col === 2) { s["right"] = "5%"; s["textAlign"] = "right"; } else { s["left"] = "50%"; tx = "-50%"; }
  } else {
    const line = pos.line;
    if (typeof line === "number") { if (line >= 0) s["top"] = `calc(${line} * 1.45em)`; else s["bottom"] = `calc(${-line - 1} * 1.45em + 2%)`; }
    else if (typeof line === "string" && /^\d+(\.\d+)?%$/.test(line)) { const v = parseFloat(line); s["top"] = `${v}%`; if (v > 50) ty = "-100%"; }
    else s["bottom"] = "6%";
    const x = pos.position, al = pos.align ?? "center";
    if (x == null) { s["left"] = "50%"; tx = "-50%"; }
    else if (al === "start" || al === "left") s["left"] = `${x}%`;
    else if (al === "end" || al === "right") s["right"] = `${100 - x}%`;
    else { s["left"] = `${x}%`; tx = "-50%"; }
  }
  if (pos.size != null) s["width"] = `${clamp(pos.size, 5, 100)}%`;
  if (pos.align) s["textAlign"] = pos.align === "start" ? "start" : pos.align === "end" ? "end" : pos.align;
  s["transform"] = `translate(${tx}, ${ty})`;
  return s;
}

// a text node's words become buttons (spaces stay text); ruby annotations are left alone
function wordify(node: Node, make: (word: string) => Node): void {
  for (const child of [...node.childNodes]) {
    if (child.nodeType === 3) {
      const parts = (child.textContent ?? "").split(/(\s+)/);
      if (parts.length === 1 && !parts[0]) continue;
      const d = node.ownerDocument ?? document;
      for (const p of parts) if (p) node.insertBefore(/^\s+$/.test(p) ? d.createTextNode(p) : make(p), child);
      node.removeChild(child);
    } else if (child.nodeType === 1 && (child as Element).tagName.toLowerCase() !== "rt") wordify(child, make);
  }
}

/** The bare word of a token ("dünya," → "dünya"). @tr Bir parçanın çıplak kelimesi. */
export const bareWord = (s: string): string => s.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");

/**
 * `<CaptionOverlay player={player} tracks={[{ lang: "tr", src: "/clip.tr.vtt" }, { lang: "en", src: "/clip.en.vtt" }]} lang="tr" />`
 * inside a positioned box over the video; `secondLang="en"` stacks a second language, `onWord` makes words buttons.
 */
export function CaptionOverlay(props: CaptionOverlayProps): Element {
  const p = props.player;
  const store = captionPrefs(props.storageKey ?? "m-captions");
  const prefs = computed(() => cleanPrefs({ ...store(), ...(val(props.settings) ?? {}) }));
  const time = computed(() => (p ? p.time() : val(props.time)) || 0);
  const sdh = computed(() => { const s = val(props.sdh); return s === false ? { speakers: false, sounds: false } : { speakers: s === true || s == null ? true : s.speakers !== false, sounds: s === true || s == null ? true : s.sounds !== false }; });
  type LabelKey = keyof NonNullable<CaptionOverlayProps["labels"]>;
  const L = (k: LabelKey, def: () => string): (() => string) => () => props.labels?.[k] ?? def();
  const fill = (s: string, x: string): string => s.replace("{0}", x);

  // ── tracks: the chosen languages, loaded on first use ───────────────────────────────────────────────────────────
  const refs = computed((): readonly CaptionTrackRef[] => {
    const own = val(props.tracks);
    if (own) return own;
    return (p?.item()?.tracks ?? []).filter((x) => !x.kind || x.kind === "captions" || x.kind === "subtitles") as CaptionTrackRef[];
  });
  const pick = (l: string | null | undefined, fallback: boolean): CaptionTrackRef | null => {
    const rs = refs();
    if (l === null || l === "off") return null;
    if (!l) return fallback ? rs.find((r) => r.default) ?? rs[0] ?? null : null;
    const base = l.split("-")[0];
    return rs.find((r) => r.lang === l) ?? rs.find((r) => r.lang.split("-")[0] === base) ?? null;
  };
  const first = computed(() => pick(val(props.lang), true));
  const second = computed(() => { const s = pick(val(props.secondLang), false); return s && s !== first() ? s : null; });
  const loaded = signal<ReadonlyMap<string, CueTrack>>(new Map());
  effect(() => {
    for (const r of [first(), second()]) {
      if (!r?.src || r.track || untrack(loaded).has(r.src)) continue;
      const src = r.src;
      loadCaptions(src, r.lang).then((tk) => loaded.set(new Map(loaded.peek()).set(src, tk)), (e) => props.onError?.(e));
    }
  });
  const trackOf = (r: CaptionTrackRef | null): CueTrack | null => (r ? r.track ?? (r.src ? loaded().get(r.src) ?? null : null) : null);
  const firstTrack = computed(() => { const own = val(props.track); return own !== undefined ? own : trackOf(first()); });
  const secondTrack = computed(() => trackOf(second()));
  const langOf = (tk: CueTrack | null, r: CaptionTrackRef | null): string => tk?.lang ?? r?.lang ?? "";

  const showing = (tk: CueTrack | null): Cue[] => {
    if (!tk) return [];
    const s = sdh();
    return cueAt(tk.cues, time()).filter((c) => c.kind !== "chapter" && (s.sounds || !isSoundCue(c)));
  };
  const firstCues = computed(() => showing(firstTrack()), { equals: sameList });
  const secondCues = computed(() => showing(secondTrack()), { equals: sameList });
  effect(() => { const c = firstCues(); untrack(() => props.onCue?.([...c])); });

  // ── one cue as DOM ───────────────────────────────────────────────────────────────────────────────────────────────
  const glyphFor = (c: Cue): unknown => {
    const g = props.soundIcon;
    if (g === false) return null;
    const mark = g == null ? (MUSIC.test(c.text) ? (/[♪♫]/.test(c.text) ? null : "♪") : "🔊") : g;
    return mark == null ? null : h("span", { class: "m-cap-glyph", "aria-hidden": "true" }, mark as string);
  };
  const speakerNode = (name: string, lang: string): unknown => {
    const kind = untrack(() => val(props.speakers)) ?? "chip";
    if (kind === false || !untrack(sdh).speakers) return null;
    const el = h(SpeakerLabel, { name, variant: kind === "label" ? "label" : "chip", lang: lang || null });
    return kind === "label" ? [el, " "] : el;
  };
  const cueEl = (c: Cue, isSecond: boolean, lang: string): HTMLElement => {
    const s = untrack(sdh), sound = isSoundCue(c);
    const who = cueSpeaker(c);
    let text = who.text;
    // a caption line without sounds keeps its words: "[laughs] Fine." → "Fine."
    if (!s.sounds && !sound && !c.spans?.length) text = text.replace(/\s*[[(][^\])]*[\])]\s*/g, " ").trim();
    const shown: Cue = text === c.text ? c : { ...c, text, spans: undefined };
    const body = h("span", { class: "m-cap-text" }, ...cueNodes(shown, { colors: untrack(() => val(props.colors)) !== false })) as HTMLElement;
    const lng = c.lang ?? lang;
    const marks: { el: HTMLElement; at: number; text: string }[] = [];
    if (props.onWord || props.dictionary) {
      const dict = props.dictionary, mode = untrack(() => val(props.hints)) ?? "popover", pops = !!dict && mode !== false;
      let at = 0;
      wordify(body, (w) => {
        const bare = bareWord(w);
        if (!bare) return (body.ownerDocument ?? document).createTextNode(w);
        const b = h("button", {
          type: "button", class: "m-cap-word", "aria-haspopup": pops ? "dialog" : null, "aria-expanded": pops ? "false" : null,
          onClick: () => { props.onWord?.(bare, c, lng, b); if (pops) openGloss(bare, c, lng, b); },
        }) as HTMLElement;
        if (dict && mode === "inline") b.append(glossRuby(w, lookupWord(dict, bare, { lang: lng, cue: c, target: untrack(target) }), (g) => { if (g) b.setAttribute("aria-label", `${w} (${g.gloss})`); }));
        else b.append(w);
        marks.push({ el: b, at, text: w });
        at += w.length + 1;
        return b;
      });
    }
    const say = !sound && untrack(sayOn) ? h(IconButton, {
      icon: speakIcon, size: "xs", variant: "ghost", class: "m-cap-say", label: L("say", () => t`Say the line`),
      onClick: () => { void speakOut(marks.length ? marks.map((m) => m.text).join(" ") : shown.text, lng, marks); },
    }) : null;
    const place = isSecond ? null : placeStyle(c.position);
    const box = h("span", { class: "m-cap-box" }, sound ? glyphFor(c) : null, who.name ? speakerNode(who.name, lng) : null, body, say);
    return h("div", {
      class: cx("m-cap-cue", isSecond && "is-second", sound && "is-sound", place && "is-placed", c.position?.vertical && `is-vertical-${c.position.vertical}`),
      lang: lng || null, dir: "auto", style: place,
    }, box) as HTMLElement;
  };

  // ── learning: glosses and pronunciation ──────────────────────────────────────────────────────────────────────────
  const target = computed(() => val(props.targetLang) ?? second()?.lang ?? locale());
  const hasVoice = (): boolean => props.speak !== false && (typeof props.speak === "function" || canSpeak());
  const sayOn = computed(() => { const b = val(props.sayButton); return hasVoice() && (b ?? !!(props.onWord || props.dictionary)); });
  let said: HTMLElement | null = null;
  const mark = (el: HTMLElement | null): void => { said?.classList.remove("is-said"); said = el; el?.classList.add("is-said"); };
  const speakOut = async (text: string, lang: string, marks: readonly { el: HTMLElement; at: number }[] = []): Promise<void> => {
    if (!hasVoice()) return;
    mark(null);
    if (typeof props.speak === "function") { await props.speak(text, lang); return; }
    await systemSpeak(text, lang, { onBoundary: (i) => { let m: HTMLElement | null = null; for (const x of marks) if (x.at <= i) m = x.el; mark(m); } });
    mark(null);
  };
  onCleanup(() => mark(null));
  const gOpen = signal(false), gWord = signal(""), gAnchor = signal<HTMLElement | null>(null), gData = signal<Gloss | null | "wait">("wait");
  let gLang = "", gToken = 0;
  const openGloss = (word: string, cue: Cue, lang: string, el: HTMLElement): void => {
    untrack(gAnchor)?.setAttribute("aria-expanded", "false");
    el.setAttribute("aria-expanded", "true");
    gLang = lang; gWord.set(word); gAnchor.set(el); gData.set("wait"); gOpen.set(true);
    const me = ++gToken;
    void lookupWord(props.dictionary!, word, { lang, cue, target: untrack(target) }).then((g) => { if (me === gToken) gData.set(g); });
  };
  const glossView = (): unknown => {
    const g = gData(), word = gWord();
    const ok = g && g !== "wait" ? g : null;
    return h("div", { class: "m-gloss", lang: untrack(target) || null },
      h("div", { class: "m-gloss-head" },
        ok?.ipa ? h("span", { class: "m-gloss-ipa", lang: gLang || null }, `/${ok.ipa.replace(/^\/+|\/+$/g, "")}/`) : null,
        ok?.pos ? h("span", { class: "m-gloss-pos" }, ok.pos) : null,
        hasVoice() ? h(IconButton, { icon: speakIcon, size: "sm", variant: "ghost", class: "m-gloss-say", label: fill(props.labels?.pronounce ?? t`Pronounce {0}`, word), onClick: () => { void speakOut(word, gLang); } }) : null),
      g === "wait" ? h("p", { class: "m-gloss-wait" }, L("lookup", () => t`Looking up…`))
        : !ok ? h("p", { class: "m-gloss-none" }, L("notFound", () => t`No translation found`))
        : [h("p", { class: "m-gloss-text" }, ok.gloss), ok.examples?.length ? h("ul", { class: "m-gloss-ex" }, ...ok.examples.map((x) => h("li", { lang: gLang || null }, x))) : null]);
  };

  const enter = (el: HTMLElement, c: Cue | null): void => {
    if (still(props.motion)) return;
    const a = val(props.animation) ?? "fade";
    if (typeof a === "function") { a(el, c ?? { start: 0, end: 0, text: el.textContent ?? "" }); return; }
    if (a === "none") return;
    play(el, motionPreset(a === "rise" ? "rise" : "fade", a === "rise" ? { y: 10 } : {}), { duration: a === "rise" ? 260 : 180, easing: "out" });
  };

  // ── layers: positioned cues, and the flow (first language, second language, live lines) ─────────────────────────
  const placed = h("div", { class: "m-cap-placed" }) as HTMLElement;
  const firstBlock = h("div", { class: "m-cap-block" }) as HTMLElement;
  const secondBlock = h("div", { class: "m-cap-block is-second" }) as HTMLElement;
  const liveBlock = h("div", { class: "m-cap-block is-live", "aria-label": L("live", () => t`Live captions`) }) as HTMLElement;
  const flow = h("div", { class: "m-cap-flow" }, firstBlock, secondBlock, liveBlock) as HTMLElement;

  const sync = (cues: readonly Cue[], cache: Map<Cue, HTMLElement>, host: HTMLElement, isSecond: boolean, lang: string): void => {
    const keep = new Set(cues);
    for (const [c, el] of cache) if (!keep.has(c)) { el.remove(); cache.delete(c); }
    for (const c of cues) {
      let el = cache.get(c);
      const fresh = !el;
      if (!el) { el = cueEl(c, isSecond, lang); cache.set(c, el); }
      (el.classList.contains("is-placed") ? placed : host).append(el);
      if (fresh) enter(el, c);
    }
  };
  const firstCache = new Map<Cue, HTMLElement>(), secondCache = new Map<Cue, HTMLElement>();
  // a change of look settings that changes the drawing (speaker style, SDH, words, colors) redraws the cues
  const look = computed(() => [val(props.speakers), sdh().speakers, sdh().sounds, val(props.colors), props.soundIcon, val(props.hints), sayOn()].join("|"));
  // each block clears its own cache in the same effect that draws it: two effects could run in either order, and a
  // clear after the draw left the overlay empty
  const drawn = { first: "", second: "" };
  const redraw = (key: "first" | "second", lk: string, cache: Map<Cue, HTMLElement>): void => {
    if (drawn[key] === lk) return;
    drawn[key] = lk;
    for (const el of cache.values()) el.remove();
    cache.clear();
  };
  effect(() => { const lk = look(); const c = firstCues(); untrack(() => { redraw("first", lk, firstCache); sync(c, firstCache, firstBlock, false, langOf(firstTrack(), first())); }); });
  effect(() => { const lk = look(); const c = secondCues(); untrack(() => { redraw("second", lk, secondCache); sync(c, secondCache, secondBlock, true, langOf(secondTrack(), second())); }); });

  // ── live captions ─────────────────────────────────────────────────────────────────────────────────────────────────
  const lines = signal<LiveLine[]>([]);
  effect(() => {
    const feed = props.live;
    if (!feed) return;
    let hold: ReturnType<typeof setTimeout> | undefined;
    const stop = connectLive(feed, (m) => {
      lines.set(rollLines(lines.peek(), m, props.liveLines ?? 2));
      const ms = props.liveHold ?? 6000;
      clearTimeout(hold);
      if (ms > 0) hold = later(() => lines.set([]), ms);
    }, (e) => props.onError?.(e));
    onCleanup(() => { clearTimeout(hold); stop(); lines.set([]); });
  });
  const liveEls = new Map<number, { el: HTMLElement; text: HTMLElement }>();
  effect(() => {
    const ls = lines();
    untrack(() => {
      const keep = new Set(ls.map((l) => l.key));
      for (const [k, v] of liveEls) if (!keep.has(k)) { v.el.remove(); liveEls.delete(k); }
      for (const l of ls) {
        let v = liveEls.get(l.key);
        const fresh = !v;
        if (!v) {
          const text = h("span", { class: "m-cap-text" }) as HTMLElement;
          const el = h("div", { class: "m-cap-cue m-cap-line", lang: l.lang ?? null, dir: "auto" },
            h("span", { class: "m-cap-box" }, l.speaker ? speakerNode(l.speaker, l.lang ?? "") : null, text)) as HTMLElement;
          v = { el, text };
          liveEls.set(l.key, v);
        }
        v.text.textContent = l.text;
        v.el.classList.toggle("is-partial", !l.final);
        liveBlock.append(v.el);
        if (fresh) enter(v.el, null);
      }
    });
  });

  // ── smart position: move the flow off burned-in text ─────────────────────────────────────────────────────────────
  const found = signal<AvoidRect[]>([]);
  const rects = computed((): readonly AvoidRect[] => {
    const a = props.avoid;
    if (!a) return [];
    if (a === "auto") return found();
    return typeof a === "function" ? a(time()) : a;
  }, { equals: sameRects });
  effect(() => {
    if (props.avoid !== "auto") return;
    const v = val(props.video) ?? (p?.element() as HTMLVideoElement | null | undefined);
    if (!v || v.tagName?.toLowerCase() !== "video" || typeof document === "undefined") return;
    const canvas = document.createElement("canvas");
    let timer: ReturnType<typeof setTimeout> | undefined;
    const look = (): void => {
      const r = detectTextBands(v, canvas);
      if (r === null) { found.set([]); return; } // a tainted frame: give up silently
      found.set(r);
      timer = later(look, Math.max(0.5, props.avoidEvery ?? 2) * 1000);
    };
    look();
    onCleanup(() => clearTimeout(timer));
  });
  let shift = 0;
  const root = h("div", {
    ...rest(props, OWN),
    class: () => cx("m-cap", `is-${prefs().position}`, val(props.inline) && "is-inline", props.onWord && "is-interactive", val(props.class)),
    style: () => captionVars(prefs()),
    role: "region", "aria-label": L("region", () => t`Captions`),
    "aria-live": () => (val(props.announce) ? "polite" : null),
  }, placed, flow, props.dictionary ? h(Popover, {
    anchor: () => gAnchor() ?? undefined, open: gOpen, title: () => gWord(), width: "sm", placement: "bottom", panelClass: "m-gloss-panel",
    label: () => fill(props.labels?.gloss ?? t`Meaning of {0}`, gWord()),
    get motion() { return still(props.motion) ? "none" as const : "rise" as const; },
    onOpenChange: (open: boolean, why: string) => { if (!open) { const el = untrack(gAnchor); el?.setAttribute("aria-expanded", "false"); if (why === "escape" || why === "close") el?.focus(); } },
    children: () => glossView,
  }) : null) as HTMLElement;
  const reposition = (): void => {
    const rs = untrack(rects);
    const R = root.getBoundingClientRect?.(), F = flow.getBoundingClientRect?.();
    let px = 0;
    if (rs.length && R && F && R.height > 0 && F.height > 0) {
      const box = { top: (F.top - shift - R.top) / R.height, bottom: (F.bottom - shift - R.top) / R.height, left: (F.left - R.left) / R.width, right: (F.right - R.left) / R.width };
      px = Math.round(avoidShift(box, rs) * R.height);
    }
    if (px === shift) return;
    const from = shift;
    shift = px;
    if (still(props.motion)) setStyle(flow, { transform: px ? `translateY(${px}px)` : null });
    else play(flow, [{ transform: `translateY(${from}px)` }, { transform: `translateY(${px}px)` }], { duration: 360, easing: "expo" });
  };
  effect(() => { rects(); firstCues(); secondCues(); lines(); prefs(); queueMicrotask(reposition); });
  return root;
}
