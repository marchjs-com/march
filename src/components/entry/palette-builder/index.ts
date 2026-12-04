// PaletteBuilder (march/entry): build a colour palette from a base colour. A harmony (analogous, complementary,
// triadic, split-complementary, tetradic, monochrome, shades) gives the colours in OKLCH on the motion engine's OKLab
// maths; Shuffle draws new ones while locked colours stay; a colour is edited with ColorPicker (loaded when first
// opened) or ColorInput; a contrast matrix grades every palette colour against text colours (WCAG ratio, AA / AAA);
// the palette exports as CSS custom properties, JSON or March theme tokens (CopyButton). Changed swatches cross-fade
// and pop on the motion engine (`motion`: another kind, your own function, or off).
import "./palette-builder.css";
import { signal, effect, untrack, batch, type Signal } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, clamp, setStyle, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { locked } from "../../../ui/behave.ts";
import { roving } from "../../../ui/focus.ts";
import { model, live, type ControlProps } from "../../../forms/util.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { defineIcon, type IconDef } from "../../../icons/svg.ts";
import { lock as lockIcon } from "../../../icons/glyphs/lock.ts";
import { x as closeIcon } from "../../../icons/glyphs/x.ts";
import { Swatch } from "../../forms/swatch/index.ts";
import { ColorInput } from "../../forms/color-input/index.ts";
import { ChoicePicker } from "../../forms/choice-picker/index.ts";
import { Segmented } from "../../forms/segmented/index.ts";
import { Button } from "../../actions/button/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { CopyButton } from "../../actions/copy-button/index.ts";
import { Badge } from "../../data/badge/index.ts";
import { Spinner } from "../../feedback/spinner/index.ts";
import { SectionLabel } from "../../typography/section-label/index.ts";
import { HARMONIES, harmonyColors, jitterOf, randomBase, colorToHex, contrastRatio, contrastGrade, readableOn, exportPalette, type Harmony, type Jitter, type PaletteFormat, type ContrastGrade } from "./harmony.ts";
import tr from "./tr.ts";
import type { IconProp } from "../../../icons/types.ts";

messages("tr", tr);

export * from "./harmony.ts";

const unlockIcon = /* @__PURE__ */ defineIcon("unlock", ["b:4,11,16,10,2", "M8 11V7a4 4 0 0 1 7.75-1.4"]);
const shuffleIcon = /* @__PURE__ */ defineIcon("shuffle", ["M3 7h3.5c2 0 3.2 1 4.3 2.6l2.4 4.8c1.1 1.6 2.3 2.6 4.3 2.6H21", "M3 17h3.5c1.4 0 2.4-.5 3.3-1.4", "M14.2 8.4c.9-.9 1.9-1.4 3.3-1.4H21", "m18 4 3 3-3 3", "m18 14 3 3-3 3"]);

/** The texts PaletteBuilder writes itself; every one is optional (default: the built-in text, translated). */
export interface PaletteBuilderLabels {
  palette?: string; mode?: string; shuffle?: string; colour?: string; lock?: string; unlock?: string; copy?: string; edit?: string;
  closeEditor?: string; contrast?: string; text?: string; export?: string; format?: string; fail?: string;
  modes?: Partial<Record<Harmony, string>>; formats?: Partial<Record<PaletteFormat, string>>;
}

/** How a changed swatch shows its new colour: a cross-fade ("fade"), a cross-fade with a pop ("pop", default), a turn ("flip"), none, or your own `(el, i, from, to)`. */
export type PaletteMotion = "fade" | "pop" | "flip" | "none" | false | ((el: Element, i: number, from: string, to: string) => void);

export interface PaletteBuilderProps extends ControlProps<string[]> {
  /** The base colour the harmony starts from (any CSS colour; default the first colour of `value`, else orange). @tr Uyumun başladığı temel renk (herhangi bir CSS rengi; varsayılan `value`'nun ilk rengi, yoksa turuncu). */
  base?: MaybeFn<string | undefined>;
  /** Called when the base colour changes (Shuffle, editing the first colour). @tr Temel renk değişince çağrılır (Karıştır, ilk rengi düzenleme). */
  onBaseChange?: Handler<[base: string]> | undefined;
  /** The harmony: analogous (default), complementary, triadic, split, tetradic, monochrome, shades. @tr Uyum: analogous (varsayılan), complementary, triadic, split, tetradic, monochrome, shades. */
  mode?: MaybeFn<Harmony | undefined>;
  /** Called when the harmony is switched. @tr Uyum değiştirilince çağrılır. */
  onModeChange?: Handler<[mode: Harmony]> | undefined;
  /** The harmony switcher: true (default, every harmony), a list of harmonies, or false (none). @tr Uyum seçici: true (varsayılan, tüm uyumlar), bir uyum listesi ya da false (yok). */
  modes?: boolean | readonly Harmony[] | undefined;
  /** How many colours (2–12, default 5). @tr Kaç renk (2–12, varsayılan 5). */
  count?: MaybeFn<number | undefined>;
  /** Indexes locked at the start (Shuffle keeps them). @tr Başta kilitli sıralar (Karıştır onları korur). */
  locked?: readonly number[] | undefined;
  /** Called with the locked indexes when a lock changes. @tr Bir kilit değişince kilitli sıralarla çağrılır. */
  onLockChange?: Handler<[locked: number[]]> | undefined;
  /** The Shuffle button (default true). @tr Karıştır düğmesi (varsayılan true). */
  shuffle?: boolean | undefined;
  /** Random source of Shuffle (0–1; default Math.random): a seeded one gives repeatable palettes. @tr Karıştır'ın rastgele kaynağı (0–1; varsayılan Math.random): tohumlu bir kaynak tekrarlanabilir paletler verir. */
  random?: (() => number) | undefined;
  /** Editing a chosen colour: "picker" (ColorPicker, default, loaded when first opened), "input" (ColorInput) or false. @tr Seçilen rengi düzenleme: "picker" (ColorPicker, varsayılan, ilk açılışta yüklenir), "input" (ColorInput) ya da false. */
  editor?: "picker" | "input" | false | undefined;
  /** The contrast matrix: true (palette × text colours, default), "palette" (every pair of the palette) or false. @tr Kontrast tablosu: true (palet × metin renkleri, varsayılan), "palette" (paletin her çifti) ya da false. */
  contrast?: boolean | "palette" | undefined;
  /** Text colours of the matrix (default white and near-black). @tr Tablonun metin renkleri (varsayılan beyaz ve siyaha yakın). */
  textColors?: readonly string[] | undefined;
  /** The export panel (default true). @tr Dışa aktarma paneli (varsayılan true). */
  export?: boolean | undefined;
  /** Export formats offered: "css", "json", "tokens" (March theme tokens); default all three. @tr Sunulan dışa aktarma biçimleri: "css", "json", "tokens" (March tema token'ları); varsayılan üçü. */
  formats?: readonly PaletteFormat[] | undefined;
  /** Name prefix of the exported colours (default "palette": --palette-1 …). @tr Dışa aktarılan renklerin ad öneki (varsayılan "palette": --palette-1 …). */
  prefix?: string | undefined;
  /** Names of the colours in the export and the labels (default 1, 2, 3 …). @tr Dışa aktarmada ve etiketlerde renklerin adları (varsayılan 1, 2, 3 …). */
  names?: readonly string[] | undefined;
  /** The hex code written on each swatch (default true). @tr Her renk kutusuna yazılan hex kodu (varsayılan true). */
  hex?: boolean | undefined;
  /** How a changed swatch animates: "pop" (default), "fade", "flip", "none" / false, or your own function. @tr Değişen renk kutusunun animasyonu: "pop" (varsayılan), "fade", "flip", "none" / false ya da kendi fonksiyonun. */
  motion?: PaletteMotion | undefined;
  /** Own lock / unlock / shuffle icons. @tr Kendi kilit / kilit açık / karıştır ikonların. */
  icons?: { lock?: IconProp; unlock?: IconProp; shuffle?: IconProp } | undefined;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: PaletteBuilderLabels | undefined;
  /** Extra classes on the root. @tr Köke eklenen sınıflar. */
  class?: ClassProp;
}

const NAMES: Record<Harmony, () => string> = {
  analogous: () => t`Analogous`, complementary: () => t`Complementary`, triadic: () => t`Triadic`, split: () => t`Split`,
  tetradic: () => t`Tetradic`, monochrome: () => t`Monochrome`, shades: () => t`Shades`,
};
const FORMATS: Record<PaletteFormat, () => string> = { css: () => "CSS", json: () => "JSON", tokens: () => t`March tokens` };
const GRADE_TONE: Record<ContrastGrade, string> = { AAA: "success", AA: "success", "AA large": "warn", fail: "danger" };
const same = (a: readonly string[], b: readonly string[]): boolean => a.length === b.length && a.every((x, i) => x === b[i]);

/** `<PaletteBuilder bind:value={$colors} base="#f2801f" mode="triadic" />`: the value is the palette, "#rrggbb" colours. */
export function PaletteBuilder(props: PaletteBuilderProps): Element {
  const [get, set] = model<string[]>(props, []);
  const colors = (): string[] => get() ?? [];
  const L = (): PaletteBuilderLabels => props.labels ?? {};
  const ro = (): boolean => locked(props);
  const count = (): number => clamp(Math.round(val(props.count) ?? 5), 2, 12);
  const base = signal(untrack(() => colorToHex(val(props.base) ?? colors()[0] ?? "") ?? "#f2801f"));
  const mode = signal<Harmony>(untrack(() => val(props.mode) ?? "analogous"));
  const locks = signal<boolean[]>(untrack(() => { const l: boolean[] = []; for (const i of props.locked ?? []) l[i] = true; return l; }));
  const jitter = signal<Jitter[]>([]);
  const active = signal<number | null>(null);
  effect(() => { const b = val(props.base); const x = b ? colorToHex(b) : null; if (x) base.set(x); });
  effect(() => { const m = val(props.mode); if (m) mode.set(m); });

  // the palette follows base, harmony, count and shuffle; a locked colour keeps its place (the base itself always
  // follows `base`: its lock only keeps Shuffle from drawing a new one)
  let quiet = false;
  const regen = (): void => {
    const cur = colors(), m = mode.peek(), lk = locks.peek();
    const out = harmonyColors(base.peek(), m, count(), jitter.peek()).map((c, i) => (lk[i] && cur[i] && !(i === 0 && m !== "shades") ? cur[i] as string : c));
    if (!same(out, cur)) set(out);
  };
  let first = untrack(() => colors().length > 0);
  effect(() => { base(); mode(); count(); jitter(); if (first) { first = false; return; } untrack(regen); });

  const setLock = (i: number, on: boolean): void => {
    const next = [...locks.peek()];
    next[i] = on;
    locks.set(next);
    props.onLockChange?.(next.flatMap((x, k) => (x ? [k] : [])));
  };
  const shuffle = (): void => {
    if (ro()) return;
    const r = props.random ?? Math.random, lk = locks.peek();
    batch(() => {
      if (!lk.some(Boolean) || (mode.peek() !== "shades" && !lk[0])) { base.set(randomBase(r)); props.onBaseChange?.(base.peek()); }
      jitter.set(Array.from({ length: count() }, (_, i) => (i === 0 ? { h: 0, l: 0, c: 1 } : jitterOf(r))));
    });
  };
  /** A colour edited by hand: the first one is the base; another one is set and locked. Quiet: no animation per move. */
  const edit = (i: number, c: string): void => {
    const hex = colorToHex(c);
    if (!hex || ro()) return;
    quiet = true;
    try {
      if (i === 0 && mode.peek() !== "shades") { if (hex !== base.peek()) { base.set(hex); props.onBaseChange?.(hex); } }
      else { const next = [...colors()]; next[i] = hex; if (!locks.peek()[i]) setLock(i, true); set(next); }
    } finally { quiet = false; }
  };

  // ------------------------------------------------------------------ the swatches
  const name = (i: number): string => props.names?.[i] ?? String(i + 1);
  const colourName = (i: number): string => `${L().colour ?? t`Colour`} ${name(i)}`;
  /** Show a swatch's new colour: the old colour on a layer above fades out (opacity), the swatch pops (transform). */
  const animateSwap = (el: HTMLElement, ghost: HTMLElement, i: number, from: string, to: string): void => {
    const m = props.motion ?? "pop";
    if (typeof m === "function") { m(el, i, from, to); return; }
    if (quiet || m === "none" || still(m)) return;
    const delay = i * 40;
    setStyle(ghost, { "--m-pal-old": from });
    play(ghost, [{ opacity: 1 }, { opacity: 0 }], { duration: 480, delay, easing: "out", fill: "both" });
    if (m === "pop") play(el, [{ transform: "scale(.9)" }, { transform: "scale(1)" }], { duration: 520, delay, easing: "back", fill: "backwards" });
    else if (m === "flip") play(el, [{ transform: "perspective(600px) rotateY(-70deg)" }, { transform: "perspective(600px) rotateY(0deg)" }], { duration: 560, delay, easing: "expo", fill: "backwards" });
  };
  const item = (i: number): Element => {
    const color = (): string => colors()[i] ?? "#000000";
    const ghost = h("span", { class: "m-pal-ghost", "aria-hidden": "true" }) as HTMLElement;
    const sw = h(Swatch, {
      class: "m-pal-swatch", color, size: "lg", checker: false, tabindex: i === 0 ? "0" : "-1", "data-i": String(i),
      label: () => `${colourName(i)}: ${color()}${locks()[i] ? `, ${t`locked`}` : ""}`,
      selected: () => active() === i, disabled: ro,
      onClick: () => { if (props.editor !== false) active.set(active.peek() === i ? null : i); },
    }, ghost, props.hex === false ? null : h("span", { class: "m-pal-hex", "aria-hidden": "true" }, () => color().toUpperCase())) as HTMLElement;
    let prev = untrack(color);
    effect(() => {
      const c = color();
      setStyle(sw, { "--m-pal-on": readableOn(c) });
      if (c === prev) return;
      const from = prev;
      prev = c;
      animateSwap(sw, ghost, i, from, c);
    });
    return h("div", { class: () => cx("m-pal-item", locks()[i] && "is-locked", active() === i && "is-active") },
      sw,
      h("div", { class: "m-pal-tools" },
        h(IconButton, {
          size: "sm", class: "m-pal-lock", pressed: () => !!locks()[i], disabled: ro,
          icon: () => (locks()[i] ? props.icons?.lock ?? lockIcon : props.icons?.unlock ?? unlockIcon) as IconDef,
          label: () => `${locks()[i] ? L().unlock ?? t`Unlock` : L().lock ?? t`Lock`} ${colourName(i)}`,
          onClick: () => setLock(i, !locks.peek()[i]),
        }),
        h(CopyButton, { iconOnly: true, class: "m-pal-copy", text: color, label: () => `${L().copy ?? t`Copy`} ${color()}`, errorText: false }))) as Element;
  };
  const swatches = (root: Element): HTMLElement[] => [...root.querySelectorAll<HTMLElement>(".m-pal-swatch")];
  const strip = h("div", {
    class: "m-pal-strip", role: "group", "aria-label": () => L().palette ?? t`Palette`,
    onKeyDown: (e: KeyboardEvent) => { if ((e.target as Element).classList?.contains("m-pal-swatch")) roving(e, swatches(e.currentTarget as Element), { horizontal: true }); },
    // the one Tab stop of the strip follows the focus
    onFocusIn: (e: FocusEvent) => { const list = swatches(e.currentTarget as Element); if (list.includes(e.target as HTMLElement)) for (const b of list) b.tabIndex = b === e.target ? 0 : -1; },
  }, () => Array.from({ length: count() }, (_, i) => item(i)));

  // ------------------------------------------------------------------ header: harmony and shuffle
  const modeList = (): readonly Harmony[] => (props.modes === false ? [] : Array.isArray(props.modes) ? props.modes : HARMONIES);
  const bar = h("div", { class: "m-pal-bar" },
    modeList().length ? h(ChoicePicker, {
      class: "m-pal-modes", "aria-label": L().mode ?? t`Harmony`, disabled: ro(),
      options: () => modeList().map((m) => ({ value: m, label: L().modes?.[m] ?? NAMES[m]() })),
      value: live(() => mode()), onChange: (m: Harmony | null) => { if (m && m !== mode.peek()) { mode.set(m); props.onModeChange?.(m); } },
    }) : null,
    props.shuffle === false ? null : h(Button, { class: "m-pal-shuffle", variant: "secondary", size: "sm", icon: props.icons?.shuffle ?? shuffleIcon, disabled: ro, onClick: shuffle }, () => L().shuffle ?? t`Shuffle`));

  // ------------------------------------------------------------------ editor of the chosen colour
  const Picker: Signal<((p: object) => unknown) | null> = signal(null);
  let asked = false;
  const needPicker = (): void => {
    if (asked) return;
    asked = true;
    void import("../../composite/color-picker/index.ts").then((m) => Picker.set(m.ColorPicker as (p: object) => unknown));
  };
  const editor = (): unknown => {
    const i = active();
    if (i == null || props.editor === false || i >= count()) return null;
    const value = live(() => colors()[i] ?? "#000000");
    const label = `${L().edit ?? t`Edit`} ${colourName(i)}`;
    const body = props.editor === "input"
      ? h(ColorInput, { value, onChange: (v: string) => edit(i, v), "aria-label": label })
      : (needPicker(), () => { const P = Picker(); return P ? h(P, { value, onChange: (v: string) => edit(i, v), alpha: false, contrast: false, recent: 0, palettes: false, "aria-label": label }) : h(Spinner, { size: "sm" }); });
    return h("div", { class: "m-pal-editor", role: "group", "aria-label": label },
      h("div", { class: "m-pal-editor-head" },
        h(SectionLabel, { as: "span", size: "md" }, label),
        h(IconButton, { size: "sm", icon: closeIcon, label: () => L().closeEditor ?? t`Close editor`, onClick: () => active.set(null) })),
      body);
  };

  // ------------------------------------------------------------------ contrast matrix
  const matrix = (): unknown => {
    if (props.contrast === false) return null;
    const rows = colors(), byPalette = props.contrast === "palette";
    const cols = byPalette ? rows : (props.textColors ?? ["#ffffff", "#111111"]).map((c) => colorToHex(c) ?? c);
    const head = (c: string, i: number): string => (byPalette ? name(i) : c.toUpperCase());
    return h("div", { class: "m-pal-matrix-wrap" },
      h("table", { class: "m-pal-matrix" },
        h("caption", { class: "m-pal-caption" }, () => L().contrast ?? t`Contrast`),
        h("thead", null, h("tr", null, h("th", { scope: "col" }, () => (byPalette ? "" : L().text ?? t`Text`)),
          cols.map((c, i) => h("th", { scope: "col" }, h("span", { class: "m-pal-head" }, h(Swatch, { color: c, size: "xs", shape: "circle", checker: false }), head(c, i)))))),
        h("tbody", null, rows.map((bg, r) => h("tr", null,
          h("th", { scope: "row" }, h("span", { class: "m-pal-head" }, h(Swatch, { color: bg, size: "xs", shape: "circle", checker: false }), name(r))),
          cols.map((fg, c) => {
            if (byPalette && r === c) return h("td", { class: "m-pal-cell is-self" }, "—");
            const k = contrastRatio(bg, fg), g = contrastGrade(k);
            return h("td", { class: cx("m-pal-cell", `is-${g === "AA large" ? "large" : g.toLowerCase()}`) },
              h("span", { class: "m-pal-sample", "aria-hidden": "true", ref: (el: HTMLElement) => setStyle(el, { "--m-pal-bg": bg, "--m-pal-fg": fg }) }, "Aa"),
              h("span", { class: "m-pal-ratio" }, `${k.toFixed(2)}`),
              h(Badge, { size: "xs", tone: GRADE_TONE[g], class: "m-pal-grade" }, g === "fail" ? L().fail ?? t`Fail` : g));
          }))))));
  };

  // ------------------------------------------------------------------ export
  const formats = (): readonly PaletteFormat[] => props.formats?.length ? props.formats : ["css", "json", "tokens"];
  const format = signal<PaletteFormat>(untrack(() => formats()[0] as PaletteFormat));
  const text = (): string => exportPalette(colors(), format(), props.prefix ?? "palette", props.names);
  const exporter = props.export === false ? null : h("div", { class: "m-pal-export", role: "group", "aria-label": () => L().export ?? t`Export` },
    h("div", { class: "m-pal-export-bar" },
      h(SectionLabel, { as: "span", size: "md" }, () => L().export ?? t`Export`),
      formats().length > 1 ? h(Segmented, { size: "sm" as const, "aria-label": L().format ?? t`Format`, options: formats().map((f) => ({ value: f, label: L().formats?.[f] ?? FORMATS[f]() })), value: live(() => format()), onChange: (f: PaletteFormat | null) => { if (f) format.set(f); } }) : null,
      h(CopyButton, { text, class: "m-pal-copy-all", icon: true, errorText: false })),
    h("pre", { class: "m-pal-code", tabindex: "0", "aria-label": () => `${L().export ?? t`Export`}: ${FORMATS[format()]()}` }, h("code", null, text)));

  return h("div", { class: () => cx("m-pal", ro() && "is-readonly", props.disabled && "is-disabled", val(props.class)), role: "group", "aria-label": () => props["aria-label"] ?? props.ariaLabel ?? L().palette ?? t`Palette` },
    bar, strip, editor, matrix, exporter) as Element;
}
