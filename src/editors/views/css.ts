// .css → the visual stylesheet editor (march/editors/types). Left: every rule, @media / @container / @supports /
// @layer block and @keyframes, searchable, with problem counts. Middle: the chosen rule's declarations as an
// inspector: layout (display, flex and grid builder), box model (margin, border, padding drawn as nested boxes), size,
// typography, colours (theme tokens offered first), background (gradients in the GradientEditor), border and radius,
// effects (layered shadows, opacity, filters, transforms), motion (transitions with the EasingCurveEditor, animations
// tied to the file's @keyframes, a keyframe timeline), and every other declaration as name / value rows with property
// autocomplete. Checks in Turkish: unknown properties, values the browser refuses, raw colours where a token fits,
// duplicates, unknown @keyframes, selectors nothing in the project uses. "Yan yana" shows the CSS text beside the
// visual editor; both write the same text, formatted, keeping comments and anything not understood.
// Live preview: when the IDE offers the "css-preview" service, every change is applied to the running preview at once
// (its constructed stylesheet is replaced: no rebuild) and the rule under the pointer outlines its elements there.
import { h } from "../../dom/h.ts";
import { signal, computed, untrack, effect, onCleanup } from "../../core/reactive.ts";
import { t } from "../../core/i18n.ts";
import { TextInput } from "../../components/forms/text-input/index.ts";
import { Select } from "../../components/forms/select/index.ts";
import { Segmented } from "../../components/forms/segmented/index.ts";
import { ColorInput } from "../../components/forms/color-input/index.ts";
import { Combobox } from "../../components/forms/combobox/index.ts";
import { Toggle } from "../../components/forms/toggle/index.ts";
import { SearchBox } from "../../components/forms/search-box/index.ts";
import { Button } from "../../components/actions/button/index.ts";
import { IconButton } from "../../components/actions/icon-button/index.ts";
import { Badge } from "../../components/data/badge/index.ts";
import { Empty } from "../../components/feedback/empty/index.ts";
import { Disclosure } from "../../components/layout/disclosure/index.ts";
import { lazy } from "../../dom/lazy.ts";
import { isActivateKey } from "../../ui/behave.ts";
import { plus } from "../../icons/glyphs/plus.ts";
import { trash } from "../../icons/glyphs/trash.ts";
import { copy as copyIcon } from "../../icons/glyphs/copy.ts";
import {
  parseCss, formatCss, outline, nodeAt, updateAt, declsOf, getDecl, setDecl, sides, sidesText, parseShadows, shadowsText,
  parseTransitions, transitionsText, lintCss, usedNames, CSS_PROPS, type CssNode, type CssRule, type CssAt, type CssBlock, type ShadowLayer,
} from "../css-model.ts";
import { createEditorDoc, DocGuard, type AppFile, type EditorMountContext, type EditorDoc } from "../index.ts";

const GradientEditor = lazy(() => import("../../components/composite/gradient-editor/index.ts"), { pick: "GradientEditor", placeholder: "card", height: "12rem" });
const EasingCurveEditor = lazy(() => import("../../components/motion/easing-curve-editor/index.ts"), { pick: "EasingCurveEditor", placeholder: "card", height: "12rem" });

/** What the IDE offers for a live preview of a stylesheet. */
export interface CssPreviewService {
  /** Applies the file's new text to the running preview (no rebuild). */
  update(path: string, text: string): void;
  /** Outlines the elements a selector matches in the preview (null clears). */
  highlight(selector: string | null): void;
  /** Class and id names the project's sources use (unused-selector hints). */
  names?(): ReadonlySet<string>;
}

// ------------------------------------------------------------------------------------------------- tokens
/** Colour tokens offered first (before any raw colour). */
export const COLOR_TOKENS = ["--m-text", "--m-text-2", "--m-muted", "--m-bg", "--m-bg-subtle", "--m-surface", "--m-surface-2", "--m-surface-3", "--m-border", "--m-border-strong",
  "--m-accent", "--m-accent-soft", "--m-primary", "--m-primary-soft", "--m-success", "--m-success-soft", "--m-warn", "--m-warn-soft", "--m-danger", "--m-danger-soft", "--m-info", "--m-info-soft"];
export const SPACE_TOKENS = ["--m-space-0", "--m-space-1", "--m-space-2", "--m-space-3", "--m-space-4", "--m-space-5", "--m-space-6", "--m-space-8"];
export const RADIUS_TOKENS = ["--m-radius-1", "--m-radius-2", "--m-radius-3", "--m-radius-4", "--m-radius-full"];
export const TEXT_TOKENS = ["--m-text-xs", "--m-text-sm", "--m-text-md", "--m-text-lg", "--m-text-xl", "--m-text-2xl", "--m-text-3xl"];
export const SHADOW_TOKENS = ["--m-shadow-1", "--m-shadow-2", "--m-shadow-3", "--m-shadow-4"];
export const MOTION_TOKENS = ["--m-dur-fast", "--m-dur", "--m-dur-slow", "--m-ease", "--m-ease-out", "--m-ease-spring"];
const v = (tok: string): string => `var(${tok})`;
/** The colour token closest to a raw colour, as the page's theme resolves them (for "use a token" hints). The token's
 *  value is read from the root's computed style and both colours are normalised by a 2D canvas (nothing is added to
 *  the page). */
export function nearestToken(raw: string): string | undefined {
  if (typeof document === "undefined" || typeof getComputedStyle !== "function") return undefined;
  const ctx = document.createElement("canvas").getContext?.("2d");
  if (!ctx) return undefined;
  const rgb = (c: string): number[] | null => {
    if (!c) return null;
    ctx.fillStyle = "#000"; ctx.fillStyle = c;
    const s = String(ctx.fillStyle);
    const hex = /^#([0-9a-f]{6})$/i.exec(s);
    if (hex) { const n = parseInt(hex[1]!, 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
    const m = /(\d+(?:\.\d+)?)\D+(\d+(?:\.\d+)?)\D+(\d+(?:\.\d+)?)/.exec(s);
    return m ? [+m[1]!, +m[2]!, +m[3]!] : null;
  };
  const root = getComputedStyle(document.documentElement);
  const target = rgb(raw);
  if (!target) return undefined;
  let best: string | undefined, d = 40;
  for (const tok of COLOR_TOKENS) { const c = rgb(root.getPropertyValue(tok).trim()); if (!c) continue; const e = Math.hypot(c[0]! - target[0]!, c[1]! - target[1]!, c[2]! - target[2]!); if (e < d) { d = e; best = v(tok); } }
  return best;
}

// ------------------------------------------------------------------------------------------------- the inspector catalog
type Kind = "color" | "length" | "space" | "radius" | "text" | "select" | "number" | "shadow" | "gradient" | "transition" | "free";
interface Field { prop: string; label: string; kind: Kind; options?: readonly string[] }
interface Section { id: string; title: string; fields: readonly Field[]; extra?: "box" | "flex" | "grid" }
const F = (prop: string, label: string, kind: Kind, options?: readonly string[]): Field => (options ? { prop, label, kind, options } : { prop, label, kind });
const ALIGN = ["", "flex-start", "center", "flex-end", "stretch", "baseline", "space-between", "space-around", "space-evenly"];
/** The inspector's sections and their properties (the rest go to "Diğer"). */
export const SECTIONS: readonly Section[] = [
  { id: "layout", title: "Yerleşim", fields: [F("display", "Görünüm", "select", ["", "block", "inline", "inline-block", "flex", "inline-flex", "grid", "inline-grid", "contents", "none"]), F("position", "Konum", "select", ["", "static", "relative", "absolute", "fixed", "sticky"]), F("inset", "Kenarlara uzaklık", "length"), F("z-index", "Katman", "number"), F("overflow", "Taşma", "select", ["", "visible", "hidden", "auto", "scroll", "clip"])] },
  { id: "flex", title: "Esnek kutu (flex)", extra: "flex", fields: [F("flex-direction", "Yön", "select", ["", "row", "row-reverse", "column", "column-reverse"]), F("flex-wrap", "Sarma", "select", ["", "nowrap", "wrap", "wrap-reverse"]), F("justify-content", "Ana eksen", "select", ALIGN), F("align-items", "Çapraz eksen", "select", ALIGN), F("gap", "Aralık", "space"), F("flex", "Esneme (öğe)", "free")] },
  { id: "grid", title: "Izgara (grid)", extra: "grid", fields: [F("grid-template-columns", "Sütunlar", "free"), F("grid-template-rows", "Satırlar", "free"), F("grid-auto-flow", "Akış", "select", ["", "row", "column", "dense", "row dense"]), F("place-items", "Hücre hizası", "select", ["", "start", "center", "end", "stretch"]), F("gap", "Aralık", "space"), F("grid-column", "Sütun (öğe)", "free")] },
  { id: "box", title: "Kutu modeli", extra: "box", fields: [F("box-sizing", "Kutu ölçüsü", "select", ["", "border-box", "content-box"])] },
  { id: "size", title: "Boyut", fields: [F("width", "Genişlik", "length"), F("height", "Yükseklik", "length"), F("min-width", "En az genişlik", "length"), F("max-width", "En çok genişlik", "length"), F("min-height", "En az yükseklik", "length"), F("aspect-ratio", "En-boy oranı", "free")] },
  { id: "type", title: "Yazı", fields: [F("font-family", "Yazı tipi", "free"), F("font-size", "Boyut", "text"), F("font-weight", "Kalınlık", "select", ["", "300", "400", "500", "600", "700", "800", "900"]), F("line-height", "Satır yüksekliği", "free"), F("letter-spacing", "Harf aralığı", "length"), F("color", "Renk", "color"), F("text-align", "Hiza", "select", ["", "start", "center", "end", "justify"]), F("text-transform", "Büyük/küçük harf", "select", ["", "none", "uppercase", "lowercase", "capitalize"]), F("text-decoration", "Çizgi", "free"), F("white-space", "Boşluklar", "select", ["", "normal", "nowrap", "pre", "pre-wrap", "pre-line"])] },
  { id: "bg", title: "Arka plan", fields: [F("background-color", "Renk", "color"), F("background-image", "Görsel / degrade", "gradient"), F("background-size", "Boyut", "select", ["", "auto", "cover", "contain"]), F("background-position", "Konum", "free")] },
  { id: "border", title: "Kenarlık", fields: [F("border", "Kenarlık", "free"), F("border-color", "Renk", "color"), F("border-radius", "Köşe yuvarlaklığı", "radius"), F("outline", "Dış çizgi", "free")] },
  { id: "fx", title: "Efektler", fields: [F("box-shadow", "Gölge", "shadow"), F("opacity", "Opaklık", "number"), F("filter", "Süzgeç", "free"), F("backdrop-filter", "Arka süzgeç", "free"), F("transform", "Dönüşüm", "free"), F("mix-blend-mode", "Karışım", "select", ["", "normal", "multiply", "screen", "overlay", "darken", "lighten", "difference"])] },
  { id: "motion", title: "Hareket", fields: [F("transition", "Geçiş", "transition"), F("animation", "Animasyon", "free"), F("will-change", "Önceden hazırla", "free")] },
  { id: "ui", title: "Etkileşim", fields: [F("cursor", "İmleç", "select", ["", "auto", "pointer", "default", "text", "move", "grab", "not-allowed"]), F("pointer-events", "İşaretçi olayları", "select", ["", "auto", "none"]), F("user-select", "Seçim", "select", ["", "auto", "none", "text", "all"])] },
];
const CATALOG = new Set(SECTIONS.flatMap((s) => s.fields.map((f) => f.prop)).concat(["margin", "padding", "border-width", "border-style"]));
const validValue = (prop: string, value: string): boolean => { try { return !value || /var\(|env\(/.test(value) || typeof CSS === "undefined" || typeof CSS.supports !== "function" || CSS.supports(prop, value); } catch { return true; } };

// ------------------------------------------------------------------------------------------------- the editor
type Doc = EditorDoc<CssNode[]>;
interface Ctx { doc: Doc; nodes: () => CssNode[]; path: () => number[] | null; select(p: number[] | null): void; preview: CssPreviewService | undefined }

/** One property row: a label, its control, the reset button and the value's problem. */
function Row(c: Ctx, f: Field, node: () => CssRule | CssAt | null): Element {
  const value = (): string => { const n = node(); return n ? getDecl(n, f.prop)?.value ?? "" : ""; };
  const set = (x: string): void => { const p = untrack(c.path); if (p) c.doc.set(updateAt(untrack(c.nodes), p, (n) => setDecl(n as CssRule, f.prop, x)), { label: t`Set ${f.prop}`, merge: `${p.join(".")}:${f.prop}` }); };
  const bad = computed(() => (value() && !validValue(f.prop, value()) ? `"${value()}" bu özellik için geçerli değil.` : null));
  const chips = (toks: readonly string[]): unknown => h("span", { class: "m-ed-css-chips" }, toks.map((tok) => h("button", { type: "button", class: () => (value() === v(tok) ? "m-ed-css-chip is-on" : "m-ed-css-chip"), title: v(tok), onClick: () => set(v(tok)) }, tok.replace("--m-", ""))));
  const text = (): unknown => h(TextInput, { get value() { return value(); }, onChange: set, "aria-label": f.label, placeholder: "—", error: bad });
  let control: unknown;
  switch (f.kind) {
    case "select": control = h(Select, { get value() { return value(); }, onChange: (x: string | null) => set(x ?? ""), options: (f.options ?? []).map((o) => ({ value: o, label: o || "—" })), "aria-label": f.label }); break;
    case "color": control = h("div", { class: "m-ed-css-color" },
      h("span", { class: "m-ed-css-tokens", role: "group", "aria-label": t`Theme colours` }, COLOR_TOKENS.map((tok) => h("button", {
        type: "button", class: () => (value() === v(tok) ? "m-ed-css-tok is-on" : "m-ed-css-tok"), title: v(tok), "aria-label": tok, onClick: () => set(v(tok)),
        ref: (b: HTMLElement) => b.style.setProperty("--m-ed-c", v(tok)),
      }))),
      h("div", { class: "m-ed-css-line" }, h(ColorInput, { get value() { return /^var\(/.test(value()) ? "" : value(); }, onChange: set, "aria-label": f.label }), text())); break;
    case "space": control = h("div", null, text(), chips(SPACE_TOKENS)); break;
    case "radius": control = h("div", null, text(), chips(RADIUS_TOKENS)); break;
    case "text": control = h("div", null, text(), chips(TEXT_TOKENS)); break;
    case "shadow": control = ShadowField(value, set); break;
    case "gradient": control = h("div", null, text(), () => (/gradient\(/.test(value()) || !value()
      ? untrack(() => h(GradientEditor, { get value() { return value() || "linear-gradient(135deg, var(--m-accent), var(--m-primary))"; }, onChange: set, presets: false }))
      : null)); break;
    case "transition": control = TransitionField(value, set); break;
    default: control = text();
  }
  return h("div", { class: () => (value() ? "m-ed-css-row is-set" : "m-ed-css-row"), "data-prop": f.prop },
    h("label", { class: "m-ed-css-name", title: f.prop }, h("span", null, f.label), h("code", null, f.prop)),
    h("div", { class: "m-ed-css-ctl" }, control),
    h(IconButton, { icon: trash, size: "xs", variant: "ghost", label: t`Remove ${f.prop}`, disabled: () => !value(), onClick: () => set("") }));
}

/** box-shadow as layers (offset, blur, spread, colour, inset) plus the theme's shadow tokens. */
function ShadowField(value: () => string, set: (v: string) => void): Element {
  const layers = computed(() => (/^var\(/.test(value()) ? [] : parseShadows(value())));
  const put = (i: number, patch: Partial<ShadowLayer>): void => set(shadowsText(untrack(layers).map((l, k) => (k === i ? { ...l, ...patch } : l))));
  return h("div", { class: "m-ed-css-shadow" },
    h("span", { class: "m-ed-css-chips" }, SHADOW_TOKENS.map((tok) => h("button", { type: "button", class: () => (value() === v(tok) ? "m-ed-css-chip is-on" : "m-ed-css-chip"), onClick: () => set(v(tok)) }, tok.replace("--m-", "")))),
    () => layers().map((l, i) => h("div", { class: "m-ed-css-layer" },
      ...(["x", "y", "blur", "spread"] as const).map((k) => h(TextInput, { value: l[k], onChange: (x: string) => put(i, { [k]: x }), "aria-label": k, class: "m-ed-css-mini" })),
      h(TextInput, { value: l.color, onChange: (x: string) => put(i, { color: x }), "aria-label": t`Colour`, class: "m-ed-css-mini is-wide" }),
      h(Toggle, { value: l.inset, onChange: (x: boolean) => put(i, { inset: x }), label: "inset", size: "sm" }),
      h(IconButton, { icon: trash, size: "xs", variant: "ghost", label: t`Remove layer`, onClick: () => set(shadowsText(untrack(layers).filter((_, k) => k !== i))) }))),
    h(Button, { size: "sm", variant: "ghost", icon: plus, onClick: () => set(shadowsText([...untrack(layers), { inset: false, x: "0", y: "4px", blur: "12px", spread: "0", color: "color-mix(in oklab, var(--m-text) 20%, transparent)" }])) }, t`Shadow layer`));
}

/** transition as rows (property, duration, easing curve, delay); durations and easings from the motion tokens. */
function TransitionField(value: () => string, set: (v: string) => void): Element {
  const list = computed(() => parseTransitions(value()));
  const put = (i: number, patch: Record<string, string>): void => set(transitionsText(untrack(list).map((x, k) => (k === i ? { ...x, ...patch } : x))));
  return h("div", { class: "m-ed-css-shadow" },
    () => list().map((x, i) => h(Disclosure, { title: `${x.prop} · ${x.dur}${x.ease ? " · " + x.ease : ""}`, class: "m-ed-css-trans" },
      h("div", { class: "m-ed-css-layer" },
        h(Combobox, { value: x.prop, options: ["all", "opacity", "transform", "background-color", "color", "box-shadow", "border-color"], onChange: (p: unknown) => put(i, { prop: String(p ?? "all") }), "aria-label": t`Property` }),
        h(TextInput, { value: x.dur, onChange: (d: string) => put(i, { dur: d }), "aria-label": t`Duration`, class: "m-ed-css-mini" }),
        h(TextInput, { value: x.delay, onChange: (d: string) => put(i, { delay: d }), "aria-label": t`Delay`, placeholder: "0ms", class: "m-ed-css-mini" }),
        h(IconButton, { icon: trash, size: "xs", variant: "ghost", label: t`Remove`, onClick: () => set(transitionsText(untrack(list).filter((_, k) => k !== i))) })),
      h("span", { class: "m-ed-css-chips" }, MOTION_TOKENS.map((tok) => h("button", { type: "button", class: "m-ed-css-chip", onClick: () => put(i, tok.includes("dur") ? { dur: v(tok) } : { ease: v(tok) }) }, tok.replace("--m-", "")))),
      /^cubic-bezier\(/.test(x.ease) || !x.ease ? untrack(() => h(EasingCurveEditor, { value: x.ease || "cubic-bezier(.2,.8,.2,1)", onChange: (e: string) => put(i, { ease: e }), compact: true, preview: "move" })) : null)),
    h(Button, { size: "sm", variant: "ghost", icon: plus, onClick: () => set(transitionsText([...untrack(list), { prop: "all", dur: "var(--m-dur)", ease: "var(--m-ease-out)", delay: "" }])) }, t`Transition`));
}

/** margin, border width and padding drawn as nested boxes, each side its own small field. */
function BoxModel(c: Ctx, node: () => CssRule | CssAt | null): Element {
  const get = (prop: string): [string, string, string, string] => { const n = node(); return sides(n ? getDecl(n, prop)?.value ?? "" : ""); };
  const put = (prop: string, side: number, x: string): void => {
    const p = untrack(c.path); if (!p) return;
    const s = [...get(prop)]; s[side] = x;
    c.doc.set(updateAt(untrack(c.nodes), p, (n) => setDecl(n as CssRule, prop, s.every((y) => !y) ? "" : sidesText(s))), { label: t`Set ${prop}`, merge: `${p.join(".")}:${prop}${side}` });
  };
  const ring = (prop: string, label: string, inner: unknown): Element => h("div", { class: `m-ed-css-ring is-${prop.split("-")[0]}` },
    h("span", { class: "m-ed-css-ring-label" }, label),
    ...["top", "right", "bottom", "left"].map((side, i) => h("input", {
      class: `m-ed-css-side is-${side}`, "aria-label": `${prop} ${side}`, placeholder: "·", value: () => get(prop)[i],
      onChange: (e: Event) => put(prop, i, (e.target as HTMLInputElement).value.trim()),
    })),
    inner);
  return h("div", { class: "m-ed-css-box", role: "group", "aria-label": t`Box model` },
    ring("margin", "margin", ring("border-width", "border", ring("padding", "padding", h("div", { class: "m-ed-css-core" }, t`content`)))),
    h("span", { class: "m-ed-css-chips" }, SPACE_TOKENS.slice(1, 6).map((tok) => h("button", { type: "button", class: "m-ed-css-chip", title: t`All padding ${v(tok)}`, onClick: () => { const p = untrack(c.path); if (p) c.doc.set(updateAt(untrack(c.nodes), p, (n) => setDecl(n as CssRule, "padding", v(tok))), { label: t`Set padding` }); } }, `padding ${tok.replace("--m-space-", "")}`))));
}

/** Presets that set several layout properties at once. */
function LayoutPresets(c: Ctx, kind: "flex" | "grid"): Element {
  const apply = (decls: Record<string, string>): void => { const p = untrack(c.path); if (!p) return; c.doc.set(updateAt(untrack(c.nodes), p, (n) => Object.entries(decls).reduce((m, [k, x]) => setDecl(m, k, x), n as CssRule)), { label: t`Layout preset` }); };
  const presets: [string, Record<string, string>][] = kind === "flex"
    ? [["Satır, ortalı", { display: "flex", "align-items": "center", gap: "var(--m-space-2)" }], ["Sütun", { display: "flex", "flex-direction": "column", gap: "var(--m-space-3)" }], ["İki uca yay", { display: "flex", "justify-content": "space-between", "align-items": "center" }], ["Tam ortala", { display: "flex", "justify-content": "center", "align-items": "center" }]]
    : [["3 eşit sütun", { display: "grid", "grid-template-columns": "repeat(3, minmax(0, 1fr))", gap: "var(--m-space-4)" }], ["Sığdıkça kart", { display: "grid", "grid-template-columns": "repeat(auto-fill, minmax(16rem, 1fr))", gap: "var(--m-space-4)" }], ["Kenar çubuğu + içerik", { display: "grid", "grid-template-columns": "16rem 1fr", gap: "var(--m-space-5)" }], ["Ortala", { display: "grid", "place-items": "center" }]];
  return h("span", { class: "m-ed-css-chips" }, presets.map(([label, d]) => h("button", { type: "button", class: "m-ed-css-chip", title: Object.entries(d).map(([k, x]) => `${k}: ${x}`).join("; "), onClick: () => apply(d) }, label)));
}

/** Declarations outside the catalog (and custom properties): name / value rows, plus "add a property" with autocomplete. */
function OtherDecls(c: Ctx, node: () => CssRule | CssAt | null): Element {
  const others = computed(() => { const n = node(); return n ? declsOf(n).filter((d) => !CATALOG.has(d.prop)).map((d) => d.prop) : []; });
  const name = signal<string | null>(null), val = signal("");
  const add = (): void => {
    const p = untrack(c.path), k = (untrack(name) ?? "").trim(), x = untrack(val).trim();
    if (!p || !k || !x) return;
    c.doc.set(updateAt(untrack(c.nodes), p, (n) => setDecl(n as CssRule, k, x)), { label: t`Add ${k}` });
    name.set(null); val.set("");
  };
  return h("div", { class: "m-ed-css-other" },
    () => { const list = others(); return untrack(() => list.map((prop) => Row(c, F(prop, prop.startsWith("--") ? t`custom property` : prop, "free"), node))); },
    h("div", { class: "m-ed-css-add" },
      h(Combobox, { value: name, options: [...CSS_PROPS], placeholder: t`property`, "aria-label": t`New property`, creatable: true }),
      h(TextInput, { value: val, placeholder: t`value`, "aria-label": t`Value`, onKeyDown: (e: KeyboardEvent) => { if (e.key === "Enter") add(); } }),
      h(Button, { size: "sm", icon: plus, onClick: add }, t`Add`)));
}

/** @keyframes: its stops on a timeline bar, each stop's declarations as rows; add, move and remove stops. */
function Keyframes(c: Ctx, node: () => CssAt): Element {
  const steps = computed(() => (node().body ?? []).map((n, i) => ({ i, n })).filter((x): x is { i: number; n: CssRule } => x.n.t === "rule"));
  const pct = (sel: string): number => (sel === "from" ? 0 : sel === "to" ? 100 : parseFloat(sel) || 0);
  const at = signal(0);
  const setStep = (i: number, fn: (r: CssRule) => CssRule | null, label: string, merge?: string): void => { const p = untrack(c.path); if (p) c.doc.set(updateAt(untrack(c.nodes), [...p, i], (n) => fn(n as CssRule)), { label, ...(merge ? { merge } : {}) }); };
  const addStep = (): void => { const p = untrack(c.path); if (!p) return; const used = untrack(steps).map((s) => pct(s.n.sel)); const free = [50, 25, 75, 10, 90].find((x) => !used.includes(x)) ?? 60; c.doc.set(updateAt(untrack(c.nodes), p, (n) => ({ ...(n as CssAt), body: [...((n as CssAt).body ?? []), { t: "rule", sel: `${free}%`, body: [] } as CssRule].sort((a, b) => (a.t === "rule" && b.t === "rule" ? pct(a.sel) - pct(b.sel) : 0)) })), { label: t`Add keyframe` }); };
  return h("div", { class: "m-ed-css-kf" },
    h("div", { class: "m-ed-css-kf-bar", role: "tablist", "aria-label": t`Keyframes` },
      () => steps().map((s, k) => h("button", { type: "button", role: "tab", class: "m-ed-css-kf-stop", "aria-selected": () => String(at() === k), title: s.n.sel, onClick: () => at.set(k), ref: (b: HTMLElement) => b.style.setProperty("--m-ed-at", `${pct(s.n.sel)}%`) }, s.n.sel))),
    h("div", { class: "m-ed-i18n-tools" },
      h(Button, { size: "sm", variant: "ghost", icon: plus, onClick: addStep }, t`Keyframe`),
      h("span", { class: "m-ed-fill" }),
      h(IconButton, { icon: trash, size: "xs", variant: "ghost", label: t`Remove keyframe`, disabled: () => steps().length < 2, onClick: () => { const s = untrack(steps)[untrack(at)]; if (s) { setStep(s.i, () => null, t`Remove keyframe`); at.set(0); } } })),
    () => {
      const s = steps()[Math.min(at(), steps().length - 1)];
      if (!s) return h(Empty, { size: "sm", title: t`No keyframes yet` });
      const idx = s.i;
      return untrack(() => h("div", { class: "m-ed-css-kf-step" },
        h(TextInput, { value: s.n.sel, "aria-label": t`Position (from, to or %)`, onChange: (x: string) => setStep(idx, (r) => ({ ...r, sel: x.trim() || r.sel }), t`Move keyframe`, `kf${idx}`) }),
        ["transform", "opacity", "translate", "scale", "rotate", "filter", "color", "background-color"].map((prop) => {
          const sub: Ctx = { ...c, path: () => { const p = c.path(); return p ? [...p, idx] : null; } };
          return Row(sub, F(prop, prop, prop.includes("color") ? "color" : "free"), () => { const n = node().body?.[idx]; return n && n.t === "rule" ? n : null; });
        })));
    });
}

function CssEditor(props: { doc: Doc; nodes: () => CssNode[]; file: AppFile; ctx: EditorMountContext }): Element {
  const { doc, nodes, file, ctx } = props;
  const preview = ctx.service<CssPreviewService>("css-preview");
  const query = signal(""), view = signal<"visual" | "split">("visual"), sel = signal<number[] | null>(null);
  const blocks = computed(() => outline(nodes()));
  const findings = computed(() => lintCss(nodes(), { supports: validValue, tokens: (p, x) => { if (/shadow/.test(p)) return undefined; const m = /#[0-9a-f]{3,8}\b|rgba?\([^)]*\)|hsla?\([^)]*\)/i.exec(x); return m ? nearestToken(m[0]) : undefined; }, ...(preview?.names ? { usedNames: preview.names() } : {}) }));
  const countAt = (p: number[]): number => findings().filter((f) => f.path.join(".") === p.join(".") && f.level !== "info").length;
  const shown = computed(() => { const q = query().trim().toLowerCase(); return blocks().filter((b) => !q || b.label.toLowerCase().includes(q) || declsOf(b.node).some((d) => `${d.prop}: ${d.value}`.includes(q))); });
  const current = computed((): CssBlock | null => { const p = sel(); return (p && blocks().find((b) => b.path.join(".") === p.join("."))) || null; });
  // the first block is chosen when nothing is
  effect(() => { if (!sel() && blocks().length) sel.set(blocks()[0]!.path); });
  const c: Ctx = { doc, nodes, path: () => current()?.path ?? null, select: (p) => sel.set(p), preview };
  const node = (): CssRule | CssAt | null => { const p = c.path(); const n = p ? nodeAt(nodes(), p) : undefined; return n && (n.t === "rule" || n.t === "at") ? n : null; };
  // live preview: every change of the text reaches the running page at once
  if (preview) {
    effect(() => { const text = file.text(); untrack(() => preview.update(file.path, text)); });
    onCleanup(() => preview.highlight(null));
  }
  const hover = (label: string | null): void => { if (preview) preview.highlight(label && !label.startsWith("@") ? label : null); };
  const addRule = (): void => {
    const p = untrack(c.path), list = untrack(nodes);
    // a new rule goes after the chosen top-level block
    const top = p ? p[0]! + 1 : list.length;
    const next = [...list]; next.splice(top, 0, { t: "rule", sel: ".new-rule", body: [] });
    doc.set(next, { label: t`Add rule` }); sel.set([top]);
  };
  const addAt = (kind: string): void => {
    const list = untrack(nodes);
    const n: CssAt = kind === "keyframes" ? { t: "at", name: "keyframes", prelude: "fade-in", body: [{ t: "rule", sel: "from", body: [{ t: "decl", prop: "opacity", value: "0" }] }, { t: "rule", sel: "to", body: [{ t: "decl", prop: "opacity", value: "1" }] }] }
      : kind === "container" ? { t: "at", name: "container", prelude: "(max-width: 40rem)", body: [] } : kind === "layer" ? { t: "at", name: "layer", prelude: "components", body: [] } : { t: "at", name: "media", prelude: "(max-width: 40rem)", body: [] };
    doc.set([...list, n], { label: t`Add @${n.name}` }); sel.set([list.length]);
  };
  const rename = (x: string): void => { const p = untrack(c.path); if (!p || !x.trim()) return; doc.set(updateAt(untrack(nodes), p, (n) => (n.t === "rule" ? { ...n, sel: x.trim() } : n.t === "at" ? { ...n, prelude: x.trim() } : n)), { label: t`Rename`, merge: `sel${p.join(".")}` }); };
  const dup = (): void => { const p = untrack(c.path); if (!p || p.length !== 1) return; const list = [...untrack(nodes)]; list.splice(p[0]! + 1, 0, structuredClone(list[p[0]!]!)); doc.set(list, { label: t`Duplicate rule` }); sel.set([p[0]! + 1]); };
  const remove = (): void => { const p = untrack(c.path); if (!p) return; doc.set(updateAt(untrack(nodes), p, () => null), { label: t`Remove rule` }); sel.set(null); };

  const list = h("nav", { class: "m-ed-css-list", "aria-label": t`Rules` },
    h(SearchBox, { size: "sm", value: query, placeholder: t`Search rules and values`, label: t`Search rules` }),
    h("div", { class: "m-ed-css-acts" },
      h(Button, { size: "sm", icon: plus, onClick: addRule }, t`Rule`),
      h(Select, { value: null, placeholder: "@…", "aria-label": t`Add an at-rule`, options: [{ value: "media", label: "@media" }, { value: "container", label: "@container" }, { value: "layer", label: "@layer" }, { value: "keyframes", label: "@keyframes" }], onChange: (k: string | null) => { if (k) addAt(k); } })),
    h("ul", { class: "m-ed-css-rules", role: "listbox", "aria-label": t`Rules` },
      () => (shown().length ? shown().map((b) => h("li", {
        role: "option", "aria-selected": () => String(current()?.path.join(".") === b.path.join(".")),
        class: `m-ed-css-item is-${b.kind}`, "data-depth": String(b.depth), tabindex: "0",
        ref: (el: HTMLElement) => el.style.setProperty("--m-ed-depth", String(b.depth)),
        onClick: () => sel.set(b.path), onKeyDown: (e: KeyboardEvent) => { if (isActivateKey(e)) { e.preventDefault(); sel.set(b.path); } },
        onPointerEnter: () => hover(b.label), onPointerLeave: () => hover(null), onFocus: () => hover(b.label), onBlur: () => hover(null),
      }, h("code", null, b.label), b.kind !== "rule" ? h(Badge, { size: "xs" }, b.kind) : null, () => (countAt(b.path) ? h(Badge, { size: "xs", tone: "warning" }, String(countAt(b.path))) : null))) : h(Empty, { size: "sm", title: () => (blocks().length ? t`Nothing matches` : t`No rules yet`) }))));

  const inspector = h("section", { class: "m-ed-css-insp", "aria-label": t`Declarations` }, () => {
    const b = current();
    if (!b) return h(Empty, { size: "sm", title: t`Pick a rule` });
    const key = b.path.join(".") + b.kind;
    return untrack(() => h("div", { class: "m-ed-css-insp-in", "data-key": key },
      h("div", { class: "m-ed-css-head" },
        h(TextInput, { value: b.node.t === "rule" ? b.node.sel : (b.node as CssAt).prelude, onChange: rename, "aria-label": b.node.t === "rule" ? t`Selector` : t`@${(b.node as CssAt).name} condition`, prefix: b.node.t === "rule" ? undefined : `@${(b.node as CssAt).name}` }),
        h(IconButton, { icon: copyIcon, size: "sm", variant: "ghost", label: t`Duplicate rule`, disabled: b.path.length !== 1, onClick: dup }),
        h(IconButton, { icon: trash, size: "sm", variant: "ghost", label: t`Remove rule`, onClick: remove })),
      () => { const fs = findings().filter((f) => f.path.join(".") === b.path.join(".")); return fs.length ? h("ul", { class: "m-edf-problems", role: "status" }, fs.map((f) => h("li", { class: `is-${f.level}` }, f.message, f.fix && f.prop ? h(Button, { size: "sm", variant: "ghost", onClick: () => { const p = untrack(c.path); if (p) doc.set(updateAt(untrack(nodes), p, (n) => setDecl(n as CssRule, f.prop!, (getDecl(n as CssRule, f.prop!)?.value ?? "").replace(/#[0-9a-f]{3,8}\b|rgba?\([^)]*\)|hsla?\([^)]*\)/i, f.fix!))), { label: t`Use token` }); } }, t`Use the token`) : null))) : null; },
      b.kind === "keyframes" ? Keyframes(c, node as () => CssAt)
        : b.node.t === "at" ? h(Empty, { size: "sm", title: t`A block of rules`, action: h(Button, { size: "sm", icon: plus, onClick: () => { const p = untrack(c.path); if (p) { doc.set(updateAt(untrack(nodes), p, (n) => ({ ...(n as CssAt), body: [...((n as CssAt).body ?? []), { t: "rule", sel: ".inside", body: [] } as CssRule] })), { label: t`Add rule` }); } } }, t`Rule inside`) }, t`Pick a rule inside it in the list, or add one.`)
        : h("div", { class: "m-ed-css-sections" },
          SECTIONS.map((s) => h(Disclosure, { title: s.title, class: "m-ed-css-sec", open: () => s.fields.some((f) => !!getDecl(b.node as CssRule, f.prop)) || s.id === "layout" || (s.id === "box" && ["margin", "padding", "border-width"].some((p) => !!getDecl(b.node as CssRule, p))) },
            s.extra === "box" ? BoxModel(c, node) : null,
            s.extra === "flex" || s.extra === "grid" ? LayoutPresets(c, s.extra) : null,
            s.fields.map((f) => Row(c, f, node)))),
          h(Disclosure, { title: t`Other declarations`, class: "m-ed-css-sec", open: true }, OtherDecls(c, node)))));
  });

  return h("div", { class: "m-ed-css" },
    h("div", { class: "m-ed-i18n-tools m-ed-css-top" },
      h(Segmented, { size: "sm" as const, value: view, options: [{ value: "visual", label: t`Visual` }, { value: "split", label: t`Side by side` }], "aria-label": t`View` }),
      h("span", { class: "m-ed-fill" }),
      () => { const e = findings().filter((f) => f.level === "error").length, w = findings().filter((f) => f.level === "warning").length; return h(Badge, { tone: e ? "danger" : w ? "warning" : "success" }, e || w ? t`${e} errors · ${w} warnings` : t`No problems`); },
      h("span", { class: "m-ed-count" }, () => t`${blocks().length} blocks`)),
    h("div", { class: () => `m-ed-css-main is-${view()}` },
      list, inspector,
      () => (view() === "split" ? untrack(() => h("div", { class: "m-ed-css-code" }, ctx.textView())) : null)));
}

/** A .css file in the visual stylesheet editor. */
export function CssFile(props: { file: AppFile; ctx: EditorMountContext }): unknown {
  const doc = createEditorDoc<CssNode[]>(props.file, {
    parse: (text) => { const r = parseCss(text); if (r.problems.length) throw new Error(r.problems.map((p) => p.message).join(" ")); return r.nodes; },
    serialize: formatCss,
  });
  return DocGuard({ doc, ctx: props.ctx, children: (nodes: () => CssNode[]) => h(CssEditor, { doc, nodes, file: props.file, ctx: props.ctx }) });
}
