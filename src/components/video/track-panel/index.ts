// TrackPanel (march/video): the audio and subtitles panel of a streaming player. Two columns: Audio (languages; an
// entry may be the original, an audio description "AD" or a commentary) and Subtitles (Off + languages; SDH / forced
// tags), then a "Caption style" section: size (S / M / L / XL), text colour (a row of swatches) and background (none,
// shadow, box, glass), with a sample caption line drawn in the chosen style. The languages are remembered (StorageManager,
// localStorage); the style is the viewer's caption look of march/captions (captionPrefs: one saved value shared with
// every CaptionOverlay, CaptionSettings and VideoPlayer on the same key), also written as --m-cap-* variables on `target`.
//
// Semantic pseudocode (semantic-map vocabulary):
//   READ prop audio[], subtitles[], audioValue, subtitleValue, captionStyle, captionKey, remember, target, preview, sections, labels
//   STATE audio, subtitle; style = march/captions captionPrefs(captionKey) [one store, never a copy]
//   COMPOSE OptionList ×2 (radio), Segmented ×2 (size, background), Swatch row (colour), SectionLabel
//   FOCUS roving (swatch row) [roving()]   TRANSLATE text
//   STORE local (remembered languages) [storage().local]; style in captionPrefs (persisted)
//   REACT write captionVars(prefs) → --m-cap-* on target [setStyle]
//   ANIMATE preview pop on change [play()]   RESPECT motion off [still()]
//   EMIT audio, subtitle, style
import "./track-panel.css";
import { h } from "../../../dom/h.ts";
import { signal, effect, untrack } from "../../../core/reactive.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, uid, setStyle, type MaybeFn, type ClassProp } from "../../../ui/util.ts";
import { roving } from "../../../ui/focus.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { storage } from "../../../managers/storage/index.ts";
import { captionPrefs, captionVars, cleanPrefs, type CaptionPrefs } from "../../../captions/style.ts";
import { OptionList, type OptionItem } from "../../forms/option-list/index.ts";
import { Segmented } from "../../forms/segmented/index.ts";
import { Swatch } from "../../forms/swatch/index.ts";
import { SectionLabel } from "../../typography/section-label/index.ts";
import { Badge } from "../../data/badge/index.ts";
import type { Handler } from "../../../core/util.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** One audio track. @tr Bir ses parçası. */
export interface AudioTrack {
  /** Stable id. @tr Kararlı kimlik. */
  id: string;
  /** Shown name ("English", "Türkçe"). @tr Gösterilen ad ("English", "Türkçe"). */
  label: string;
  /** Language code (BCP 47). @tr Dil kodu (BCP 47). */
  lang: string;
  /** "main" (default), "description" (audio description, AD) or "commentary". @tr "main" (varsayılan), "description" (sesli betimleme, AD) ya da "commentary" (yorum). */
  kind?: "main" | "description" | "commentary" | undefined;
  /** The original language of the title. @tr Yapımın özgün dili. */
  original?: boolean | undefined;
}

/** One subtitle track. @tr Bir altyazı parçası. */
export interface SubtitleTrack {
  /** Stable id. @tr Kararlı kimlik. */
  id: string;
  /** Shown name. @tr Gösterilen ad. */
  label: string;
  /** Language code (BCP 47). @tr Dil kodu (BCP 47). */
  lang: string;
  /** Subtitles for the deaf and hard of hearing (SDH / CC). @tr İşitme engelliler için altyazı (SDH / CC). */
  sdh?: boolean | undefined;
  /** Forced (only foreign speech and signs). @tr Zorunlu (yalnız yabancı konuşma ve yazılar). */
  forced?: boolean | undefined;
}

/** The background choices of the style section (presets of the caption box and edge). @tr Stil bölümünün arka plan seçenekleri. */
export type CaptionBackground = "none" | "shadow" | "box" | "glass";

/** Every visible text. @tr Görünen her metin. */
export interface TrackPanelLabels {
  /** Audio heading. @tr Ses başlığı. */
  audio?: string;
  /** Subtitles heading. @tr Altyazı başlığı. */
  subtitles?: string;
  /** The "Off" subtitle entry. @tr "Kapalı" altyazı girdisi. */
  off?: string;
  /** Caption style heading. @tr Altyazı stili başlığı. */
  style?: string;
  /** Size field. @tr Boyut alanı. */
  size?: string;
  /** Text colour field. @tr Yazı rengi alanı. */
  color?: string;
  /** Background field. @tr Arka plan alanı. */
  background?: string;
  /** Names of the sizes (said; the buttons show S M L XL). @tr Boyutların adları (söylenir; düğmeler S M L XL gösterir). */
  sizes?: { s?: string; m?: string; l?: string; xl?: string };
  /** Names of the backgrounds. @tr Arka planların adları. */
  backgrounds?: { none?: string; shadow?: string; box?: string; glass?: string };
  /** AD tag (shown). @tr AD etiketi (görünen). */
  ad?: string;
  /** AD tag (said). @tr AD etiketi (söylenen). */
  adSaid?: string;
  /** SDH tag (shown). @tr SDH etiketi (görünen). */
  sdh?: string;
  /** SDH tag (said). @tr SDH etiketi (söylenen). */
  sdhSaid?: string;
  /** Forced tag. @tr Zorunlu etiketi. */
  forced?: string;
  /** Commentary tag. @tr Yorum etiketi. */
  commentary?: string;
  /** Original language tag. @tr Özgün dil etiketi. */
  original?: string;
  /** The sample caption line. @tr Örnek altyazı satırı. */
  sample?: string;
}

export interface TrackPanelProps {
  /** Audio tracks. @tr Ses parçaları. */
  audio?: MaybeFn<readonly AudioTrack[] | undefined>;
  /** Subtitle tracks ("Off" is added). @tr Altyazı parçaları ("Kapalı" eklenir). */
  subtitles?: MaybeFn<readonly SubtitleTrack[] | undefined>;
  /** The chosen audio id (wins over the remembered one). @tr Seçili ses kimliği (hatırlanandan önce gelir). */
  audioValue?: MaybeFn<string | null | undefined>;
  /** The chosen subtitle id, null for Off (wins over the remembered one). @tr Seçili altyazı kimliği, Kapalı için null (hatırlanandan önce gelir). */
  subtitleValue?: MaybeFn<string | null | undefined>;
  /** Called with the picked audio track. @tr Seçilen ses parçasıyla çağrılır. */
  onAudio?: Handler<[id: string, track: AudioTrack]> | undefined;
  /** Called with the picked subtitle track (null: Off). @tr Seçilen altyazı parçasıyla çağrılır (null: Kapalı). */
  onSubtitle?: Handler<[id: string | null, track: SubtitleTrack | null]> | undefined;
  /** Caption look to apply (march/captions CaptionPrefs: size, color, background, opacity, edge…); it is written into the shared store. @tr Uygulanacak altyazı görünümü (march/captions CaptionPrefs); ortak depoya yazılır. */
  captionStyle?: MaybeFn<Partial<CaptionPrefs> | undefined>;
  /** Called with the whole new caption look. @tr Yeni altyazı görünümünün tamamıyla çağrılır. */
  onStyle?: Handler<[prefs: CaptionPrefs]> | undefined;
  /** Storage key of the caption look (march/captions captionPrefs; default "m-captions", the one CaptionOverlay and VideoPlayer use); false: not saved. @tr Altyazı görünümünün depolama anahtarı (varsayılan "m-captions", CaptionOverlay ve VideoPlayer'ınki); false: kaydedilmez. */
  captionKey?: string | false | undefined;
  /** Storage key of the remembered languages (default "m-track-panel"); false: not remembered. @tr Hatırlanan dillerin depolama anahtarı (varsayılan "m-track-panel"); false: hatırlanmaz. */
  remember?: string | false | undefined;
  /** Element (or accessor) that also gets the --m-cap-* variables (for an overlay that is not a CaptionOverlay). @tr --m-cap-* değişkenlerini de alan öğe (CaptionOverlay olmayan bir katman için). */
  target?: Element | (() => Element | null | undefined) | null | undefined;
  /** A sample caption line in the chosen style. Default true. @tr Seçilen stilde örnek bir altyazı satırı. Varsayılan true. */
  preview?: MaybeFn<boolean | undefined>;
  /** Sections to show (each default true). @tr Gösterilecek bölümler (her biri varsayılan true). */
  sections?: { audio?: boolean; subtitles?: boolean; style?: boolean } | undefined;
  /** Text colours of the swatch row (default white, yellow, cyan, green, pink). @tr Renk örneği satırının yazı renkleri (varsayılan beyaz, sarı, camgöbeği, yeşil, pembe). */
  colors?: readonly { value: string; label: string }[] | undefined;
  /** Light text for a dark player panel. @tr Koyu oynatıcı paneli için açık renk metin. */
  inverse?: MaybeFn<boolean | undefined>;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: TrackPanelLabels | undefined;
  /** "pop" (default: the sample pops on a change) or false. @tr "pop" (varsayılan: değişince örnek hafifçe büyür) ya da false. */
  motion?: MaybeFn<"pop" | false | undefined>;
  /** Extra class on the root. @tr Köke eklenen sınıf. */
  class?: ClassProp;
}

const SIZES = [0.8, 1, 1.25, 1.6] as const;
// the background presets as caption looks (box color and opacity, edge)
const BACKGROUNDS: Record<CaptionBackground, Partial<CaptionPrefs>> = {
  none: { opacity: 0, edge: "none" },
  shadow: { opacity: 0, edge: "shadow" },
  box: { background: "#000000", opacity: 0.78, edge: "none" },
  glass: { background: "#101018", opacity: 0.42, edge: "shadow" },
};
/** The background preset a caption look is closest to. @tr Bir altyazı görünümünün en yakın olduğu hazır arka plan. */
export function captionBackground(p: Pick<CaptionPrefs, "opacity" | "edge">): CaptionBackground {
  if (p.opacity <= 0) return p.edge === "none" ? "none" : "shadow";
  return p.opacity >= 0.6 ? "box" : "glass";
}
const nearestSize = (n: number): number => SIZES.reduce<number>((a, b) => (Math.abs(b - n) < Math.abs(a - n) ? b : a), 1);

interface Saved { audio?: string; subtitle?: string | null }

// the remembered choice: the StorageManager's local area (never throws: blocked storage stays in memory)
const loadSaved = (key: string | false): Saved => {
  if (!key) return {};
  try { return storage().local.getSync<Saved>(key, {}) ?? {}; } catch { return {}; }
};
const save = (key: string | false, v: Saved): void => {
  if (!key) return;
  try { storage().local.setSync(key, v); } catch { /* memory only */ }
};

/** A short tag with a fuller text for screen readers. */
const tag = (short: string, said: string, tone: "info" | "neutral" = "neutral"): unknown =>
  h(Badge, { class: "m-tp-tag", size: "xs", tone, children: [h("span", { "aria-hidden": "true" }, short), h("span", { class: "m-sr-only" }, said)] });

/** `<TrackPanel audio={tracks.audio} subtitles={tracks.subs} onAudio={setAudio} onSubtitle={setSub} target={() => playerRoot} />` */
export function TrackPanel(props: TrackPanelProps): Element {
  const L = (): TrackPanelLabels => props.labels ?? {};
  const key = props.remember === undefined ? "m-track-panel" : props.remember;
  const saved = loadSaved(key);
  const OFF = "\u0000off";

  // own state, started from the prop, else the remembered choice; a changed prop wins again
  const audio = signal<string | null>(untrack(() => val(props.audioValue)) ?? saved.audio ?? untrack(() => val(props.audio)?.[0]?.id) ?? null);
  const sub0 = untrack(() => val(props.subtitleValue));
  const sub = signal<string | null>(sub0 !== undefined ? sub0 : saved.subtitle ?? null);
  // the caption look: march/captions' shared store (CaptionOverlay and VideoPlayer read the same key)
  const style = captionPrefs(props.captionKey ?? "m-captions");
  const given = untrack(() => val(props.captionStyle));
  if (given) style.set(cleanPrefs({ ...style.peek(), ...given }));
  effect(() => { const v = val(props.audioValue); if (v !== undefined) untrack(() => audio.set(v)); });
  effect(() => { const v = val(props.subtitleValue); if (v !== undefined) untrack(() => sub.set(v)); });
  effect(() => { const v = val(props.captionStyle); if (v) untrack(() => style.set(cleanPrefs({ ...style.peek(), ...v }))); });
  const remember = (): void => save(key, { audio: audio.peek() ?? undefined, subtitle: sub.peek() } as Saved);

  const pickAudio = (id: string): void => {
    const tr = (val(props.audio) ?? []).find((a) => a.id === id);
    if (!tr) return;
    audio.set(id); remember(); props.onAudio?.(id, tr);
  };
  const pickSub = (id: string): void => {
    const tr = id === OFF ? null : (val(props.subtitles) ?? []).find((s) => s.id === id) ?? null;
    if (id !== OFF && !tr) return;
    sub.set(tr ? tr.id : null); remember(); props.onSubtitle?.(tr ? tr.id : null, tr);
  };
  const setStyleOf = (patch: Partial<CaptionPrefs>): void => {
    const next = cleanPrefs({ ...style.peek(), ...patch });
    style.set(next); props.onStyle?.(next);
    if (sample && !still(props.motion)) play(sample, [{ transform: "scale(.94)", opacity: 0.55 }, { transform: "none", opacity: 1 }], { duration: 300, easing: "back" });
  };

  // the overlay follows: CSS variables on the target
  effect(() => {
    const el = typeof props.target === "function" ? props.target() : props.target;
    if (el) setStyle(el, captionVars(style()));
  });

  const ids = { audio: uid("m-tp"), subs: uid("m-tp"), style: uid("m-tp") };
  const audioOptions = (): OptionItem<string>[] => (val(props.audio) ?? []).map((a) => ({
    value: a.id, label: a.label,
    trailing: [
      a.original ? tag(L().original ?? t`Original`, L().original ?? t`Original`) : null,
      a.kind === "description" ? tag(L().ad ?? "AD", L().adSaid ?? t`Audio description`, "info") : null,
      a.kind === "commentary" ? tag(L().commentary ?? t`Commentary`, L().commentary ?? t`Commentary`) : null,
    ],
  }));
  const subOptions = (): OptionItem<string>[] => [
    { value: OFF, label: L().off ?? t`Off` },
    ...(val(props.subtitles) ?? []).map((s) => ({
      value: s.id, label: s.label,
      trailing: [
        s.sdh ? tag(L().sdh ?? "SDH", L().sdhSaid ?? t`Subtitles for the deaf and hard of hearing`, "info") : null,
        s.forced ? tag(L().forced ?? t`Forced`, L().forced ?? t`Forced`) : null,
      ],
    })),
  ];
  const show = (k: "audio" | "subtitles" | "style"): boolean => props.sections?.[k] !== false;
  const column = (id: string, label: string, list: unknown): Element =>
    h("section", { class: "m-tp-col", "aria-labelledby": id }, h(SectionLabel, { id, as: "h3", label, class: "m-tp-heading" }), list) as Element;

  const audioCol = show("audio") ? column(ids.audio, L().audio ?? t`Audio`, h(OptionList<string>, {
    class: "m-tp-list m-tp-audio", label: L().audio ?? t`Audio`, options: audioOptions, value: () => audio(), size: "sm",
    onPick: (v: string) => pickAudio(v),
  })) : null;
  const subCol = show("subtitles") ? column(ids.subs, L().subtitles ?? t`Subtitles`, h(OptionList<string>, {
    class: "m-tp-list m-tp-subs", label: L().subtitles ?? t`Subtitles`, options: subOptions, value: () => sub() ?? OFF, size: "sm",
    onPick: (v: string) => pickSub(v),
  })) : null;

  // caption style: size, text colour, background, and the sample
  let sample: HTMLElement | null = null;
  const colors = props.colors ?? [
    { value: "#ffffff", label: t`White` }, { value: "#ffe14d", label: t`Yellow` }, { value: "#5ef2ff", label: t`Cyan` },
    { value: "#7dff9b", label: t`Green` }, { value: "#ff9be8", label: t`Pink` },
  ];
  const swatchRow = (): Element => {
    const row = h("div", {
      role: "radiogroup", class: "m-tp-swatches", "aria-label": L().color ?? t`Text colour`,
      onKeyDown: (e: KeyboardEvent) => { const to = roving(e, Array.from(row.querySelectorAll<HTMLElement>('[role="radio"]')), { horizontal: e.key === "ArrowLeft" || e.key === "ArrowRight" }); if (to) to.click(); },
    }, colors.map((c) => {
      const on = (): boolean => style().color.toLowerCase() === c.value.toLowerCase();
      return h(Swatch, { role: "radio", class: "m-tp-swatch", color: c.value, label: c.label, shape: "circle", size: "md", checker: false, mark: true,
        selected: on, tabindex: () => (on() || (!colors.some((x) => x.value.toLowerCase() === style().color.toLowerCase()) && c === colors[0]) ? "0" : "-1"),
        onClick: () => setStyleOf({ color: c.value }) });
    })) as HTMLElement;
    return row;
  };
  const field = (label: string, control: unknown): Element => h("div", { class: "m-tp-field" }, h("span", { class: "m-tp-field-label", "aria-hidden": "true" }, label), control) as Element;
  const S = (): NonNullable<TrackPanelLabels["sizes"]> => L().sizes ?? {};
  const B = (): NonNullable<TrackPanelLabels["backgrounds"]> => L().backgrounds ?? {};
  const styleSection = show("style") ? h("section", { class: "m-tp-style", "aria-labelledby": ids.style },
    h(SectionLabel, { id: ids.style, as: "h3", label: L().style ?? t`Caption style`, class: "m-tp-heading" }),
    h("div", { class: "m-tp-style-grid" },
      field(L().size ?? t`Size`, h(Segmented, { class: "m-tp-size", size: "sm" as const, ariaLabel: L().size ?? t`Size`, get value() { return nearestSize(style().size) as unknown; }, setValue: (v: unknown) => setStyleOf({ size: v as number }),
        options: [{ value: SIZES[0], label: "S", title: S().s ?? t`Small` }, { value: SIZES[1], label: "M", title: S().m ?? t`Medium` }, { value: SIZES[2], label: "L", title: S().l ?? t`Large` }, { value: SIZES[3], label: "XL", title: S().xl ?? t`Extra large` }] })),
      field(L().color ?? t`Text colour`, swatchRow()),
      field(L().background ?? t`Background`, h(Segmented, { class: "m-tp-bg", size: "sm" as const, ariaLabel: L().background ?? t`Background`, get value() { return captionBackground(style()) as unknown; }, setValue: (v: unknown) => setStyleOf(BACKGROUNDS[v as CaptionBackground]),
        options: [{ value: "none", label: B().none ?? t`None` }, { value: "shadow", label: B().shadow ?? t`Shadow` }, { value: "box", label: B().box ?? t`Box` }, { value: "glass", label: B().glass ?? t`Glass` }] }))),
    () => {
      if (val(props.preview) === false) { sample = null; return null; }
      const text = h("span", { class: "m-tp-sample-text" }, L().sample ?? t`The night was still young.`) as HTMLElement;
      const stage = h("div", { class: () => cx("m-tp-sample", `m-tp-bg-${captionBackground(style())}`), "aria-hidden": "true" }, text) as HTMLElement;
      effect(() => setStyle(stage, captionVars(style())));
      sample = text;
      return stage;
    }) : null;

  return h("div", { class: () => cx("m-tp", val(props.inverse) && "m-tp-inverse", val(props.class)) },
    audioCol || subCol ? h("div", { class: "m-tp-cols" }, audioCol, subCol) : null,
    styleSection) as Element;
}

