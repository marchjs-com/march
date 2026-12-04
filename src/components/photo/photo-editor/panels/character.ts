// The Character panel: the type settings of the active text layer (the selected characters while typing, else the
// whole layer): font family (FontPicker), weight, size, leading, tracking, kerning, vertical / horizontal scale,
// baseline shift, color, faux bold / italic, all caps / small caps, superscript / subscript, underline /
// strikethrough, anti-aliasing and the language (hyphenation, Turkish casing). Each change is one undo step. Without a
// text layer the font, size, weight, color and language set the Type tool's options for the next text.
import { computed, untrack } from "../../../../core/reactive.ts";
import { h } from "../../../../dom/h.ts";
import { t } from "../../../../core/i18n.ts";
import { Button } from "../../../actions/button/index.ts";
import { IconButton } from "../../../actions/icon-button/index.ts";
import { Select } from "../../../forms/select/index.ts";
import { ColorInput } from "../../../forms/color-input/index.ts";
import { FontPicker } from "../../../composite/font-picker/index.ts";
import { SectionLabel } from "../../../typography/section-label/index.ts";
import { applyChar, resolveChar, runAt, locateIndex, styleSheet } from "../../../../image/doc/text/styles.ts";
import type { CharStyle, RGBA } from "../../../../image/doc/index.ts";
import type { Editor } from "../editor.ts";
import { CICONS, hexOf, parseHexColor, numField, activeText, textRange, editActiveText } from "./creative-common.ts";

/** Languages offered for hyphenation and casing. */
export const LANGUAGES: [string, string][] = [
  ["", "Document default"], ["en", "English"], ["tr", "Turkish"], ["de", "German"], ["fr", "French"], ["es", "Spanish"],
  ["it", "Italian"], ["pt", "Portuguese"], ["nl", "Dutch"], ["az", "Azerbaijani"], ["ru", "Russian"], ["ar", "Arabic"],
];
const WEIGHTS = [100, 200, 300, 400, 500, 600, 700, 800, 900];
const WEIGHT_NAME: Record<number, string> = { 100: "Thin", 200: "Extra Light", 300: "Light", 400: "Regular", 500: "Medium", 600: "Semibold", 700: "Bold", 800: "Extra Bold", 900: "Black" };
const AA: NonNullable<CharStyle["antialias"]>[] = ["none", "sharp", "crisp", "strong", "smooth"];
const AA_NAME: Record<string, string> = { none: "None", sharp: "Sharp", crisp: "Crisp", strong: "Strong", smooth: "Smooth" };

/** The character style at the start of the range the panel edits (null: no text layer). */
export function currentChar(ed: Editor): CharStyle | null {
  const l = activeText(ed), d = ed.doc;
  if (!l || !d) return null;
  const tx = l.text, r = textRange(ed, l), at = Math.min(r.b, r.a + 1);
  return resolveChar(tx, tx.paragraphs[locateIndex(tx, at).para] ?? tx.paragraphs[0]!, runAt(tx, at), styleSheet(d));
}

/** Apply character settings to the active text layer (one undo step); false when there is none. */
export function applyCharacter(ed: Editor, label: string, patch: Partial<CharStyle>): boolean {
  return editActiveText(ed, label, (tx, r) => {
    if (r.b > r.a) applyChar(tx, r.a, r.b, patch);
    if (r.all) tx.char = { ...tx.char, ...patch };
  });
}

/** Type tool options the panel sets when no text layer is active. */
const TOOL_KEYS: Partial<Record<keyof CharStyle, string>> = { font: "font", weight: "weight", size: "size", color: "color", lang: "lang", antialias: "antialias" };

export default function CharacterPanel(ed: Editor): Element {
  const cur = computed(() => {
    const e = ed.active();
    e?.rev(); e?.srev(); ed.tool(); ed.toolOptions();
    return currentChar(ed);
  });
  /** Values without a text layer: the Type tool's options. */
  const toolChar = (): Partial<CharStyle> => {
    const o = (ed.toolOptions(), ed.options("type"));
    return { font: String(o.font ?? "system-ui"), weight: Number(o.weight ?? 400), size: Number(o.size ?? 36), color: (Array.isArray(o.color) ? o.color : ed.fg()) as RGBA, lang: String(o.lang ?? ""), antialias: (o.antialias as CharStyle["antialias"]) ?? "smooth" };
  };
  const val = <K extends keyof CharStyle>(k: K): CharStyle[K] | undefined => { const c = cur(); return c ? c[k] : (toolChar()[k] as CharStyle[K] | undefined); };

  const set = (label: string, patch: Partial<CharStyle>, said: string): void => {
    if (applyCharacter(ed, label, patch)) { ed.announce(said); return; }
    let any = false;
    for (const [k, v] of Object.entries(patch)) { const key = TOOL_KEYS[k as keyof CharStyle]; if (key) { ed.setOption(key, v, "type"); any = true; } }
    ed.announce(any ? t`${said} for new text` : t`Select a text layer first`);
  };
  const toggle = (label: string, icon: unknown, on: () => boolean, patch: (on: boolean) => Partial<CharStyle>): unknown => h(IconButton, {
    icon, size: "sm", variant: "ghost", label, pressed: () => on(),
    onClick: () => { const next = !untrack(on); set(label, patch(next), next ? t`${label} on` : t`${label} off`); },
  });

  const color = (): string => hexOf((val("color") ?? [0, 0, 0, 1]) as RGBA);

  return h("div", { class: "m-pe-creative m-pe-character", role: "region", "aria-label": t`Character` },
    () => (cur() ? null : h("p", { class: "m-pe-c-note" }, t`No text layer selected: these settings apply to the next text you type`)),
    h("div", { class: "m-pe-ch-font" },
      h(FontPicker, {
        class: "m-pe-ch-family", "aria-label": t`Font family`, askConsent: true, closeOnPick: true,
        get value() { return String(val("font") ?? "system-ui"); },
        setValue: (v: string) => { if (v && v !== untrack(() => val("font"))) set("Font", { font: v }, t`Font ${v}`); },
      }),
      h(Select<number>, {
        size: "sm", class: "m-pe-ch-weight", "aria-label": t`Font weight`,
        options: WEIGHTS.map((w) => ({ value: w, label: `${w} · ${t(WEIGHT_NAME[w]!)}` })),
        get value() { return Number(val("weight") ?? 400); },
        setValue: (v: number | null) => { if (v != null) set("Font Weight", { weight: v }, t`Weight ${v}`); },
      })),
    h("div", { class: "m-pe-c-fields" },
      numField({ label: t`Font size`, icon: CICONS.caps, suffix: "pt", min: 0.1, max: 1296, step: 1, value: () => Number(val("size") ?? 36), set: (v) => set("Font Size", { size: v }, t`Size ${v} points`) }),
      h("span", { class: "m-pe-ch-leading" },
        numField({ label: t`Leading`, icon: CICONS.spaceAfter, suffix: "pt", min: 0, max: 5000, value: () => val("leading") ?? null, set: (v) => set("Leading", { leading: v }, t`Leading ${v} points`) }),
        h(Button, { size: "sm", variant: "ghost", class: "m-pe-ch-auto", pressed: () => val("leading") == null, onClick: () => set("Leading", { leading: null }, t`Auto leading`) }, t`Auto`)),
      numField({ label: t`Tracking`, icon: CICONS.gReflected, suffix: "‰", min: -1000, max: 10000, step: 10, value: () => Number(val("tracking") ?? 0), set: (v) => set("Tracking", { tracking: v }, t`Tracking ${v}`) }),
      h("span", { class: "m-pe-ch-kerning" },
        h(Select<string>, {
          size: "sm", "aria-label": t`Kerning`,
          options: [{ value: "metrics", label: t`Metrics` }, { value: "optical", label: t`Optical` }, { value: "manual", label: t`Manual` }],
          get value() { const k = val("kerning"); return typeof k === "number" ? "manual" : k ?? "metrics"; },
          setValue: (v: string | null) => { if (v) set("Kerning", { kerning: v === "manual" ? 0 : (v as "metrics" | "optical") }, t`Kerning ${t(v === "metrics" ? "Metrics" : v === "optical" ? "Optical" : "Manual")}`); },
        }),
        () => (typeof val("kerning") === "number" ? untrack(() => numField({ label: t`Kerning value`, suffix: "‰", min: -1000, max: 1000, step: 10, value: () => { const k = val("kerning"); return typeof k === "number" ? k : 0; }, set: (v) => set("Kerning", { kerning: v }, t`Kerning ${v}`) })) : null)),
      numField({ label: t`Vertical scale`, icon: CICONS.spaceBefore, suffix: "%", min: 1, max: 1000, value: () => Math.round(Number(val("vscale") ?? 1) * 100), set: (v) => set("Vertical Scale", { vscale: v / 100 }, t`Vertical scale ${v}%`) }),
      numField({ label: t`Horizontal scale`, icon: CICONS.indentFirst, suffix: "%", min: 1, max: 1000, value: () => Math.round(Number(val("hscale") ?? 1) * 100), set: (v) => set("Horizontal Scale", { hscale: v / 100 }, t`Horizontal scale ${v}%`) }),
      numField({ label: t`Baseline shift`, icon: CICONS.sup, suffix: "pt", min: -1296, max: 1296, value: () => Number(val("baseline") ?? 0), set: (v) => set("Baseline Shift", { baseline: v }, t`Baseline shift ${v} points`) }),
      h("span", { class: "m-pe-ch-color" },
        h("span", { class: "m-pe-c-num-label" }, t`Color`),
        h(ColorInput, {
          "aria-label": t`Text color`, swatchLabel: t`Text color`,
          get value() { return color(); },
          setValue: (v: string) => { const c = parseHexColor(v); if (c && v.toLowerCase() !== untrack(color)) set("Text Color", { color: c }, t`Text color ${v}`); },
        }))),
    h(SectionLabel, { as: "span", size: "sm", class: "m-pe-c-label" }, t`Style`),
    h("div", { class: "m-pe-ch-styles", role: "toolbar", "aria-label": t`Type style` },
      toggle(t`Faux bold`, CICONS.bold, () => Number(val("weight") ?? 400) >= 600, (on) => ({ weight: on ? 700 : 400 })),
      toggle(t`Faux italic`, CICONS.italic, () => val("style") === "italic", (on) => ({ style: on ? "italic" : "normal" })),
      toggle(t`All caps`, CICONS.caps, () => val("caps") === "all", (on) => ({ caps: on ? "all" : "none" })),
      toggle(t`Small caps`, CICONS.smallCaps, () => val("caps") === "small", (on) => ({ caps: on ? "small" : "none" })),
      toggle(t`Superscript`, CICONS.sup, () => val("position") === "super", (on) => ({ position: on ? "super" : "normal" })),
      toggle(t`Subscript`, CICONS.sub, () => val("position") === "sub", (on) => ({ position: on ? "sub" : "normal" })),
      toggle(t`Underline`, CICONS.underline, () => !!val("underline"), (on) => ({ underline: on })),
      toggle(t`Strikethrough`, CICONS.strike, () => !!val("strike"), (on) => ({ strike: on }))),
    h("div", { class: "m-pe-ch-bottom" },
      h(Select<string>, {
        size: "sm", "aria-label": t`Language`, options: LANGUAGES.map(([v, n]) => ({ value: v, label: t(n) })),
        get value() { return String(val("lang") ?? ""); },
        setValue: (v: string | null) => { if (v != null) set("Language", { lang: v || undefined }, t`Language ${t(LANGUAGES.find((x) => x[0] === v)?.[1] ?? v)}`); },
      }),
      h(Select<string>, {
        size: "sm", "aria-label": t`Anti-aliasing`, options: AA.map((v) => ({ value: v, label: t(AA_NAME[v]!) })),
        get value() { return String(val("antialias") ?? "smooth"); },
        setValue: (v: string | null) => { if (v) set("Anti-aliasing", { antialias: v as CharStyle["antialias"] }, t`Anti-aliasing ${t(AA_NAME[v] ?? v)}`); },
      })));
}
