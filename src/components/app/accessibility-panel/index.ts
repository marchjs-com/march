// AccessibilityPanel (march/app): the user's own accessibility settings in one panel, kept and applied app-wide
// by the accessibility manager (march/managers/accessibility): text size, line height, letter spacing, an easy-to-read
// font, contrast, colour-vision filters, a reading ruler, a big pointer, highlighted links, a strong focus ring,
// stopping animations and reading aloud, with a live preview card and "reset all". It opens from an IconButton as a
// popover or a side drawer (non-modal: the page behind changes as you go), or sits inline.
//   <AccessibilityPanel />                                  // the button, top bar
//   <AccessibilityPanel view="inline" hide={["speak"]} />   // a settings page
import "./accessibility-panel.css";
import { signal, effect, untrack, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages, locale } from "../../../core/i18n.ts";
import { cx, uid, val, icon, type ClassProp, type MaybeFn } from "../../../ui/util.ts";
import type { Handler } from "../../../core/util.ts";
import { live } from "../../../forms/util.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { defineIcon } from "../../../icons/svg.ts";
import type { IconDef } from "../../../icons/svg.ts";
import {
  a11y, a11yManager, configureA11y, COLOR_FILTERS,
  type A11yPrefs, type ColorFilter, type ReadableFont,
} from "../../../managers/accessibility/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { Button } from "../../actions/button/index.ts";
import { Toggle } from "../../forms/toggle/index.ts";
import { Slider } from "../../forms/slider/index.ts";
import { ChoicePicker } from "../../forms/choice-picker/index.ts";
import { Popover } from "../../overlays/popover/index.ts";
import { Drawer } from "../../overlays/drawer/index.ts";
import { SectionLabel } from "../../typography/section-label/index.ts";
import { heading } from "../../../icons/glyphs/heading.ts";
import { rows as rowsIcon } from "../../../icons/glyphs/rows.ts";
import { columns } from "../../../icons/glyphs/columns.ts";
import { book } from "../../../icons/glyphs/book.ts";
import { pilcrow } from "../../../icons/glyphs/pilcrow.ts";
import { sun } from "../../../icons/glyphs/sun.ts";
import { palette } from "../../../icons/glyphs/palette.ts";
import { target } from "../../../icons/glyphs/target.ts";
import { maximize } from "../../../icons/glyphs/maximize.ts";
import { link as linkIcon } from "../../../icons/glyphs/link.ts";
import { pause } from "../../../icons/glyphs/pause.ts";
import { headphones } from "../../../icons/glyphs/headphones.ts";
import { rotateCcw } from "../../../icons/glyphs/rotateCcw.ts";
import { x as stopIcon } from "../../../icons/glyphs/x.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** The accessibility mark of the default button (a person with open arms in a circle). */
export const accessibilityIcon: IconDef = defineIcon("accessibility", ["o:12,12,10", "o:12,7,1.4", "M7 10l5 1 5-1", "M12 11v4", "M9.5 18.5L12 15l2.5 3.5"]);
// corners around a dot: the focus ring
const focusIcon: IconDef = defineIcon("focus-ring", ["M4 8V5a1 1 0 0 1 1-1h3", "M16 4h3a1 1 0 0 1 1 1v3", "M20 16v3a1 1 0 0 1-1 1h-3", "M8 20H5a1 1 0 0 1-1-1v-3", "o:12,12,3"]);

/** A control of the panel (every one can be hidden with `hide`). */
export type AccessibilityPart =
  | "preview" | "fontScale" | "lineHeight" | "letterSpacing" | "dyslexiaFont" | "textSpacing" | "contrast" | "colorFilter"
  | "readingRuler" | "bigCursor" | "underlineLinks" | "strongFocus" | "motion" | "speak" | "reset";
/** A group of controls. */
export type AccessibilitySection = "text" | "color" | "reading" | "motion" | "speech";

/** The texts AccessibilityPanel writes itself; every one is optional (default: the built-in text, translated). */
export interface AccessibilityPanelLabels {
  title?: string; button?: string; reset?: string; text?: string; color?: string; reading?: string; motion?: string; speech?: string;
  fontScale?: string; lineHeight?: string; letterSpacing?: string; auto?: string; dyslexiaFont?: string; textSpacing?: string;
  contrast?: string; colorFilter?: string; readingRuler?: string; bigCursor?: string; underlineLinks?: string; strongFocus?: string;
  stopMotion?: string; readPage?: string; readSelection?: string; stop?: string; preview?: string; previewTitle?: string; previewText?: string;
  previewLink?: string; readPreview?: string; saved?: string; filters?: Partial<Record<ColorFilter, string>>;
}

export interface AccessibilityPanelProps {
  /** How it shows: "popover" (default: a panel by its button), "drawer" (a side sheet; the page stays usable) or "inline". @tr Görünüş: "popover" (varsayılan: düğmesinin yanında panel), "drawer" (yan sayfa; sayfa kullanılabilir kalır) ya da "inline". */
  view?: "popover" | "drawer" | "inline" | undefined;
  /** The groups and their order (default text, color, reading, motion, speech). @tr Gruplar ve sıraları (varsayılan text, color, reading, motion, speech). */
  sections?: readonly AccessibilitySection[] | undefined;
  /** Controls to leave out ("preview", "speak", "reset", or a preference name such as "bigCursor"). @tr Gösterilmeyecek denetimler ("preview", "speak", "reset" ya da "bigCursor" gibi bir tercih adı). */
  hide?: readonly AccessibilityPart[] | undefined;
  /** The easy-to-read font: `{ family, url? }` (a CSS stack and, optionally, its stylesheet). Default: installed reading fonts, then Verdana; nothing is downloaded. @tr Kolay okunan yazı tipi: `{ family, url? }` (CSS yığını ve isteğe bağlı stil dosyası). Varsayılan: kurulu okuma yazı tipleri, sonra Verdana; hiçbir şey indirilmez. */
  font?: ReadableFont | undefined;
  /** Read aloud: your own `(text) => void` (a voice service of your app), or false. Default: the browser's speech synthesis where there is one. @tr Sesli okuma: kendi `(text) => void` işlevin (uygulamanın ses hizmeti) ya da false. Varsayılan: varsa tarayıcının konuşma sentezi. */
  speak?: false | ((text: string) => unknown) | undefined;
  /** Stops your own `speak` (the browser's voice stops by itself). @tr Kendi `speak` işlevini durdurur (tarayıcının sesi kendiliğinden durur). */
  stopSpeaking?: (() => void) | undefined;
  /** What "Read the page" reads: an element (default the page's <main>, else <body>); a selection on the page is read first. @tr "Sayfayı oku"nun okuduğu: bir öğe (varsayılan sayfanın <main>'i, yoksa <body>); sayfada seçili metin varsa önce o okunur. */
  readTarget?: MaybeFn<Element | null | undefined>;
  /** Called after every change the panel makes, with all preferences. @tr Panelin yaptığı her değişiklikten sonra tüm tercihlerle çağrılır. */
  onChange?: Handler<[prefs: A11yPrefs]> | undefined;
  /** Movement: true (default: the panel opens with a scale, rows rise in, the preview pulses on a change), "fade" / "rise" (another entrance) or false. @tr Hareket: true (varsayılan: panel ölçeklenerek açılır, satırlar yükselir, önizleme her değişiklikte nabız atar), "fade" / "rise" (başka giriş) ya da false. */
  motion?: boolean | "scale" | "fade" | "rise" | undefined;
  /** Your own button: a node (it gets the click and ARIA), or false (open it with `open`). Default: an IconButton with the accessibility mark. @tr Kendi düğmen: bir düğüm (tıklamayı ve ARIA'yı alır) ya da false (`open` ile açarsın). Varsayılan: erişilebilirlik işaretli IconButton. */
  trigger?: unknown;
  /** Open state of the popover / drawer (yours); without it the panel keeps its own. @tr Popover / çekmecenin açık durumu (senin); verilmezse panel kendisininkini tutar. */
  open?: MaybeFn<boolean | undefined>;
  /** Called when the popover / drawer opens or closes. @tr Popover / çekmece açılınca ya da kapanınca çağrılır. */
  onOpenChange?: Handler<[open: boolean]> | undefined;
  /** Where the popover opens (default "bottom-end"). @tr Popover'ın açıldığı yer (varsayılan "bottom-end"). */
  placement?: "bottom-start" | "bottom" | "bottom-end" | "top-start" | "top" | "top-end" | undefined;
  /** Edge of the drawer (default "end"). @tr Çekmecenin kenarı (varsayılan "end"). */
  side?: "start" | "end" | undefined;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: AccessibilityPanelLabels | undefined;
  /** More controls of your own, after the groups. @tr Grupların ardından kendi denetimlerin. */
  children?: unknown;
  /** Extra classes on the root. @tr Köke eklenen sınıflar. */
  class?: ClassProp;
}

const SECTIONS: readonly AccessibilitySection[] = ["text", "color", "reading", "motion", "speech"];
type Speech = { speak: (text: string) => unknown; stop: () => void } | null;
interface Synth { speak(u: unknown): void; cancel(): void }

/** The browser's voice, when it has one (never a service). */
function browserSpeech(done: () => void): Speech {
  const synth = (globalThis as { speechSynthesis?: Synth }).speechSynthesis;
  const Utter = (globalThis as { SpeechSynthesisUtterance?: new (text: string) => { lang: string; onend: unknown; onerror: unknown } }).SpeechSynthesisUtterance;
  if (!synth || !Utter) return null;
  return {
    speak: (text) => { synth.cancel(); const u = new Utter(text); u.lang = untrack(locale); u.onend = done; u.onerror = done; synth.speak(u); },
    stop: () => { synth.cancel(); done(); },
  };
}

/** The panel: `<AccessibilityPanel />` (a button and a popover), `view="drawer"`, or `view="inline"`. */
export function AccessibilityPanel(props: AccessibilityPanelProps): unknown {
  const view = untrack(() => props.view ?? "popover");
  const L = (): AccessibilityPanelLabels => props.labels ?? {};
  const hidden = (part: AccessibilityPart): boolean => !!props.hide?.includes(part);
  const prefs = (): A11yPrefs => a11y.prefs();
  const set = (patch: Partial<A11yPrefs>): void => { const next = a11y.set(patch); props.onChange?.(next); };
  const quiet = (): boolean => props.motion === false || still(undefined);
  const filterLabel = uid("m-a11y-fl");

  // the app's own easy-to-read font
  const font = untrack(() => props.font);
  if (font) { const cur = a11yManager.config().readableFont; if (cur.family !== font.family || cur.url !== font.url) configureA11y({ readableFont: font }); }

  // ------------------------------------------------------------------ read aloud
  const speaking = signal(false);
  const voice = (): Speech => {
    if (props.speak === false) return null;
    if (props.speak) { const own = props.speak; return { speak: (text) => { speaking.set(true); void Promise.resolve(own(text)).finally(() => speaking.set(false)); }, stop: () => { props.stopSpeaking?.(); speaking.set(false); } }; }
    const b = browserSpeech(() => speaking.set(false));
    return b && { speak: (text) => { speaking.set(true); b.speak(text); }, stop: b.stop };
  };
  const readText = (): string => {
    const sel = globalThis.getSelection?.()?.toString().trim();
    if (sel) return sel;
    const el = val(props.readTarget) ?? globalThis.document?.querySelector("main") ?? globalThis.document?.body;
    const raw = (el as HTMLElement | null)?.innerText ?? el?.textContent ?? "";
    return raw.replace(/\s+/g, " ").trim().slice(0, 4000);
  };
  const say = (text: string): void => { const v = voice(); if (!v || !text) return; if (untrack(speaking)) v.stop(); v.speak(text); };
  onCleanup(() => { if (untrack(speaking)) voice()?.stop(); });

  // ------------------------------------------------------------------ parts
  const iconOf = (d: IconDef): unknown => icon(d, "m-a11y-panel-ico");
  const toggle = (key: "dyslexiaFont" | "textSpacing" | "contrast" | "readingRuler" | "bigCursor" | "underlineLinks" | "strongFocus", d: IconDef, label: () => string): unknown =>
    hidden(key) ? null : h("div", { class: "m-a11y-panel-row", "data-part": key }, iconOf(d),
      h(Toggle, { class: "m-a11y-panel-toggle", value: live(() => prefs()[key]), onChange: (v: boolean | null) => set({ [key]: !!v } as Partial<A11yPrefs>), label }));
  const slider = (key: "fontScale" | "lineHeight" | "letterSpacing", d: IconDef, label: () => string, o: { min: number; max: number; step: number; get: () => number; put: (v: number) => Partial<A11yPrefs>; show: (v: number) => string }): unknown => {
    if (hidden(key)) return null;
    const id = uid("m-a11y-s");
    return h("div", { class: "m-a11y-panel-row m-a11y-panel-range", "data-part": key }, iconOf(d),
      h("div", { class: "m-a11y-panel-range-body" },
        h("label", { class: "m-a11y-panel-label", for: id }, label),
        h(Slider, { id, class: "m-a11y-panel-slider", min: o.min, max: o.max, step: o.step, value: live(o.get), onChange: (v: number) => set(o.put(v)), format: o.show, valueText: o.show })));
  };
  const auto = (): string => L().auto ?? t`Auto`;
  const filterName = (f: ColorFilter): string => {
    const own = L().filters?.[f];
    if (own) return own;
    return f === "none" ? t`None` : f === "protanopia" ? t`Red-blind` : f === "deuteranopia" ? t`Green-blind` : f === "tritanopia" ? t`Blue-blind` : f === "grayscale" ? t`Grey` : t`Vivid`;
  };
  const swatches = (cls?: string): unknown => h("span", { class: cx("m-a11y-panel-sw", cls), "aria-hidden": "true" },
    ["danger", "warning", "success", "info", "brand-purple", "brand-pink"].map((c) => h("i", { "data-m-color": c })));

  const groups: Record<AccessibilitySection, () => unknown[]> = {
    text: () => [
      slider("fontScale", heading, () => L().fontScale ?? t`Text size`, { min: 85, max: 200, step: 5, get: () => Math.round(prefs().fontScale * 100), put: (v) => ({ fontScale: v / 100 }), show: (v) => `${v}%` }),
      slider("lineHeight", rowsIcon, () => L().lineHeight ?? t`Line height`, { min: 1, max: 2.4, step: 0.1, get: () => prefs().lineHeight || 1, put: (v) => ({ lineHeight: v <= 1 ? 0 : v }), show: (v) => (v <= 1 ? auto() : v.toFixed(1)) }),
      slider("letterSpacing", columns, () => L().letterSpacing ?? t`Letter spacing`, { min: 0, max: 0.3, step: 0.02, get: () => prefs().letterSpacing, put: (v) => ({ letterSpacing: v }), show: (v) => (v <= 0 ? auto() : `+${Math.round(v * 100)}%`) }),
      toggle("dyslexiaFont", book, () => L().dyslexiaFont ?? t`Easy-to-read font`),
      toggle("textSpacing", pilcrow, () => L().textSpacing ?? t`Text spacing`),
    ],
    color: () => [
      toggle("contrast", sun, () => L().contrast ?? t`Higher contrast`),
      hidden("colorFilter") ? null : h("div", { class: "m-a11y-panel-row m-a11y-panel-filters", "data-part": "colorFilter" }, iconOf(palette),
        h("div", { class: "m-a11y-panel-range-body" },
          h("span", { class: "m-a11y-panel-label", id: filterLabel }, () => L().colorFilter ?? t`Colour filter`),
          h(ChoicePicker, {
            labelledby: filterLabel, kind: "cards" as const, value: live(() => prefs().colorFilter), onChange: (v: unknown) => set({ colorFilter: (v as ColorFilter) ?? "none" }),
            options: () => COLOR_FILTERS.map((f) => ({ value: f, label: filterName(f), preview: () => swatches(`is-${f}`) })),
          }))),
    ],
    reading: () => [
      toggle("readingRuler", target, () => L().readingRuler ?? t`Reading ruler`),
      toggle("bigCursor", maximize, () => L().bigCursor ?? t`Big pointer`),
      toggle("underlineLinks", linkIcon, () => L().underlineLinks ?? t`Highlight links`),
      toggle("strongFocus", focusIcon, () => L().strongFocus ?? t`Strong focus ring`),
    ],
    motion: () => [
      hidden("motion") ? null : h("div", { class: "m-a11y-panel-row", "data-part": "motion" }, iconOf(pause),
        h(Toggle, { class: "m-a11y-panel-toggle", value: live(() => prefs().motion === "reduce"), onChange: (v: boolean | null) => set({ motion: v ? "reduce" : "system" }), label: () => L().stopMotion ?? t`Stop animations` })),
    ],
    speech: () => {
      if (hidden("speak") || !voice()) return [];
      return [h("div", { class: "m-a11y-panel-row m-a11y-panel-speech", "data-part": "speak" }, iconOf(headphones),
        h("div", { class: "m-a11y-panel-actions" },
          () => (speaking()
            ? h(Button, { size: "sm", variant: "secondary", icon: stopIcon, class: "m-a11y-panel-stop", onClick: () => voice()?.stop() }, () => L().stop ?? t`Stop reading`)
            : h(Button, { size: "sm", variant: "secondary", icon: headphones, class: "m-a11y-panel-read", onClick: () => say(readText()) }, () => (globalThis.getSelection?.()?.toString().trim() ? L().readSelection ?? t`Read the selection` : L().readPage ?? t`Read the page`)))))];
    },
  };
  const sectionName = (s: AccessibilitySection): string => {
    const l = L();
    return s === "text" ? l.text ?? t`Text` : s === "color" ? l.color ?? t`Colour` : s === "reading" ? l.reading ?? t`Reading and pointer` : s === "motion" ? l.motion ?? t`Motion` : l.speech ?? t`Read aloud`;
  };

  // ------------------------------------------------------------------ the preview card
  const preview = (): unknown => {
    if (hidden("preview")) return null;
    const card = h("div", { class: "m-a11y-panel-preview", role: "group", "aria-label": () => L().preview ?? t`Preview` },
      h("div", { class: "m-a11y-panel-preview-head" },
        h("b", { class: "m-a11y-panel-aa", "aria-hidden": "true" }, "Aa"),
        h("strong", { class: "m-a11y-panel-preview-title" }, () => L().previewTitle ?? t`How the page reads`),
        hidden("speak") || !voice() ? null : h(IconButton, { size: "sm", icon: headphones, class: "m-a11y-panel-say", label: () => L().readPreview ?? t`Read the preview aloud`, onClick: () => say((card as HTMLElement).innerText || card.textContent || "") })),
      h("p", { class: "m-a11y-panel-preview-text" }, () => L().previewText ?? t`Clear text is easier on every eye. Change a setting and watch this card follow.`,
        " ", h("a", { href: "#", class: "m-a11y-panel-preview-link", onClick: (e: Event) => e.preventDefault() }, () => L().previewLink ?? t`A link`)),
      swatches()) as HTMLElement;
    // a change pulses the card, so the eye finds what moved
    let first = true;
    effect(() => {
      const p = prefs();
      void p;
      if (first) { first = false; return; }
      if (!quiet()) untrack(() => play(card, [{ transform: "scale(.985)", opacity: 0.85 }, { transform: "scale(1)", opacity: 1 }], { duration: 320, easing: "back" }));
    });
    return card;
  };

  // the colour filter cards show what each filter does: the filters stay in the page while the panel is open
  const holdFilters = (): void => {
    if (hidden("colorFilter") || !(props.sections ?? SECTIONS).includes("color")) return;
    let live = true, held = false;
    void import("../../../managers/accessibility/effects.ts").then((e) => { if (live) { held = true; e.holdFilters(true, a11yManager.config().filterMode); } });
    onCleanup(() => { live = false; if (held) void import("../../../managers/accessibility/effects.ts").then((e) => e.holdFilters(false, a11yManager.config().filterMode)); });
  };

  const body = (): Element => {
    holdFilters();
    const resetBtn = hidden("reset") ? null : h(Button, {
      size: "sm", variant: "ghost", icon: rotateCcw, class: "m-a11y-panel-reset",
      onClick: (e: MouseEvent) => {
        const next = a11y.reset();
        props.onChange?.(next);
        const ico = (e.currentTarget as HTMLElement | null)?.querySelector("svg");
        if (ico && !quiet()) play(ico, [{ transform: "rotate(0deg)" }, { transform: "rotate(-360deg)" }], { duration: 520, easing: "expo" });
      },
    }, () => L().reset ?? t`Reset all`);
    const el = h("div", { class: "m-a11y-panel-body" },
      h("div", { class: "m-a11y-panel-head" },
        h("span", { class: "m-a11y-panel-mark", "aria-hidden": "true" }, icon(accessibilityIcon, "m-a11y-panel-mark-ico")),
        h("h2", { class: "m-a11y-panel-title" }, () => L().title ?? t`Accessibility`),
        resetBtn),
      preview(),
      (props.sections ?? SECTIONS).map((s) => {
        const items = groups[s]?.().filter(Boolean) ?? [];
        return items.length ? h("section", { class: "m-a11y-panel-group", "data-section": s, "aria-label": () => sectionName(s) },
          h(SectionLabel, { class: "m-a11y-panel-group-head", as: "h3" }, () => sectionName(s)), items) : null;
      }),
      props.children ?? null,
      h("p", { class: "m-a11y-panel-note" }, () => L().saved ?? t`Settings are saved on this device and apply to the whole app.`)) as HTMLElement;
    // rows rise in, one after another
    if (!quiet()) queueMicrotask(() => {
      el.querySelectorAll<HTMLElement>(".m-a11y-panel-row, .m-a11y-panel-preview").forEach((r, i) =>
        play(r, [{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], { duration: 300, delay: Math.min(i, 12) * 24, easing: "expo" }));
    });
    return el;
  };

  // ------------------------------------------------------------------ where it lives
  const entrance = (): "scale" | "fade" | "rise" | "none" => (props.motion === false ? "none" : typeof props.motion === "string" ? props.motion : "scale");
  if (view === "inline") return h("div", { class: () => cx("m-a11y-panel", "m-a11y-panel-inline", val(props.class)), role: "region", "aria-label": () => L().title ?? t`Accessibility` }, body());

  const own = signal(false);
  const isOpen = (): boolean => (props.open !== undefined ? !!val(props.open) : own());
  const setOpen = (v: boolean): void => { if (v === untrack(isOpen)) return; if (props.open === undefined) own.set(v); props.onOpenChange?.(v); };
  const trigger = props.trigger === false ? null : props.trigger != null ? props.trigger : h(IconButton, {
    icon: accessibilityIcon, class: "m-a11y-panel-trigger", label: () => L().button ?? t`Accessibility settings`,
    pressed: view === "drawer" ? () => isOpen() : undefined, onClick: view === "drawer" ? () => setOpen(!untrack(isOpen)) : undefined,
  });
  if (view === "drawer") {
    return h("span", { class: () => cx("m-a11y-panel", "m-a11y-panel-drawer-host", val(props.class)) }, trigger,
      h(Drawer, {
        open: () => isOpen(), onClose: () => setOpen(false), side: props.side ?? "end", size: "sm", modal: false, class: "m-a11y-panel-drawer",
        label: untrack(() => L().title ?? t`Accessibility`), motion: props.motion === false ? false : true, children: () => body(),
      }));
  }
  return h(Popover, {
    class: () => cx("m-a11y-panel", "m-a11y-panel-pop-host", val(props.class)), trigger, open: live(isOpen), onOpenChange: (v: boolean) => setOpen(v),
    placement: props.placement ?? "bottom-end", motion: entrance(), flush: true, panelClass: "m-a11y-panel-pop", label: () => L().title ?? t`Accessibility`,
    children: () => body(),
  });
}

/** Every preference, applied as it changes. */
export function AccessibilitySettings(props: Omit<AccessibilityPanelProps, "view"> = {}): unknown {
  return h(AccessibilityPanel, { hide: ["preview"], ...props, view: "inline" });
}

/** The settings in a dialog. */
export async function openAccessibilityPanel(): Promise<unknown> {
  const { openDialog } = await import("../../../ui/dialog.ts");
  return openDialog(() => h(AccessibilityPanel, { view: "inline", class: "m-a11y-panel-in-dialog" }), {
    title: () => t`Accessibility`, size: "sm",
    footer: (close: (v?: unknown) => void) => h(Button, { variant: "ghost", onClick: () => { a11y.reset(); close(undefined); } }, () => t`Reset`),
  });
}
