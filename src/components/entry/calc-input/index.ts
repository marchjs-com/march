// CalcInput (march/entry): a number field that is also a small calculator. Type "12*3+4", "=1,5×4" or "200+18%" and a
// live "= 40" floats over the field's end; Enter or leaving the field keeps the result (clamped and rounded like a typed
// number), Escape drops the expression. Plain numbers work as in NumberInput: the locale's way of typing them ("12,5"
// in Turkish), min / max / decimals, ArrowUp / ArrowDown steps. The field is a TextInput (prefix, suffix, Field wiring);
// the parser (calc.ts: recursive descent, no eval / new Function) is its own module, loaded the first time an
// expression is typed. Folder: src/components/entry/calc-input/.
//
// Pseudocode (semantic map vocabulary):
//   STATE value (model) ; STATE text, expression { text, result }
//   COMPOSE TextInput                      the field (prefix, suffix, Field / Form wiring)
//   LOAD lazily                            import("./calc.ts") on the first expression
//   PARSE expression                       + - * / ^ %, parentheses, unary signs, locale decimals
//   SHOW preview                           "= 40" pill (aria-hidden) + polite role=status
//   ON key Enter (commit) | Escape (drop) | ArrowUp/Down (step)
//   ON focus-out                           commit, show the formatted value
//   ANIMATE                                play(): the pill pops in ; RESPECT motion off / reduced motion (still)
//   TRANSLATE text                         t`` + tr.ts
import "./calc-input.css";
import { signal, computed, effect, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { locale, messages } from "../../../core/i18n.ts";
import { cx, val, type MaybeFn } from "../../../core/util.ts";
import { model, extend, parseNumber, formatNumber, type ControlProps } from "../../../forms/util.ts";
import type { AffixProps, TextAttrProps } from "../../../forms/affix.ts";
import { play, type PlayFrames } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { locked } from "../../../ui/behave.ts";
import { TextInput, type TextInputProps } from "../../forms/text-input/index.ts";
import tr from "./tr.ts";

messages("tr", tr);

export { calc, type NumberReader } from "./calc.ts";

/** The pill's entrance: keyframes, duration (ms), easing; `false` shows it without motion. */
export interface CalcMotion { frames?: PlayFrames | undefined; duration?: number | undefined; easing?: string | undefined }

export interface CalcInputProps extends ControlProps<number | null>, TextAttrProps, AffixProps {
  /** Smallest value (the result is clamped to it). @tr En küçük değer (sonuç buna kırpılır). */
  min?: number | undefined;
  /** Largest value (the result is clamped to it). @tr En büyük değer (sonuç buna kırpılır). */
  max?: number | undefined;
  /** ArrowUp / ArrowDown step (default 1). @tr ArrowUp / ArrowDown adımı (varsayılan 1). */
  step?: number | undefined;
  /** Decimal places the value is rounded to (default: as typed, up to 10). @tr Değerin yuvarlandığı ondalık basamak (varsayılan: yazıldığı gibi, en çok 10). */
  decimals?: number | undefined;
  /** Group thousands in the shown value ("1.250,5"). @tr Gösterilen değerde binlikleri ayır ("1.250,5"). */
  grouping?: boolean | undefined;
  /** Locale of the numbers (default: the app locale). @tr Sayıların dili (varsayılan: uygulamanın dili). */
  locale?: string | undefined;
  /** What starts an expression: "any" (an operator after a number: "12*3") or "=" (only text that starts with "="). @tr İfadeyi ne başlatır: "any" (sayıdan sonra işleç: "12*3") ya da "=" (yalnız "=" ile başlayan metin). */
  trigger?: "any" | "=" | undefined;
  /** The live result: `(result, text) => node` (result null while the expression is unfinished) or `false` (hidden; still announced). @tr Canlı sonuç: `(sonuç, metin) => düğüm` (ifade bitmemişken sonuç null) ya da `false` (gizli; yine duyurulur). */
  preview?: false | ((result: number | null, text: string) => unknown) | undefined;
  /** The pill's pop-in: `false` turns it off, an object replaces it. @tr Hapın belirme hareketi: `false` kapatır, bir nesne değiştirir. */
  motion?: MaybeFn<boolean | CalcMotion | undefined>;
  /** Called when an expression is committed: `(result, text)`. @tr Bir ifade onaylanınca çağrılır: `(sonuç, metin)`. */
  onCalc?: ((result: number, text: string) => void) | undefined;
  /** Called with the input element. @tr Girdi öğesiyle çağrılır. */
  ref?: ((el: HTMLInputElement) => void) | undefined;
}

// an expression, not a number: an operator after a number or a parenthesis, or a parenthesis anywhere
const EXPR = /[\d.,)%]\s*[-+*/×÷·^%−–(]|[()]/;
const precise = (n: number): number => Number(n.toPrecision(15));
type Calc = typeof import("./calc.ts");
let parser: Calc | null = null;

/**
 * A number field that evaluates typed arithmetic with a live result: `<CalcInput bind:value={$total} suffix="₺" />`.
 * The value is a `number` or `null`, never NaN.
 */
export function CalcInput(props: CalcInputProps): unknown {
  const [get, set] = model<number | null>(props, null);
  const loc = (): string => props.locale ?? locale();
  const text = signal("");
  const expr = signal<{ text: string; v: number | null } | null>(null);
  const bad = signal(false);
  let focused = false;

  const shown = (v: number | null): string => formatNumber(v, loc(), { decimals: props.decimals, grouping: !!props.grouping });
  const toRange = (v: number): number => {
    if (props.min != null && v < props.min) v = props.min;
    if (props.max != null && v > props.max) v = props.max;
    if (props.decimals != null) { const f = 10 ** props.decimals; v = Math.round(v * f) / f; }
    return precise(v);
  };
  const isExpr = (s: string): boolean => /^\s*=/.test(s) || ((props.trigger ?? "any") === "any" && EXPR.test(s.trim().replace(/^[-+−]/, "")));
  const evaluate = (s: string): void => {
    if (!parser) {
      // the parser is its own module, loaded the first time an expression is typed
      expr.set({ text: s, v: null });
      void import("./calc.ts").then((m) => { parser = m; if (untrack(text) === s) evaluate(s); });
      return;
    }
    let v: number | null = null;
    try { v = precise(parser.calc(s, (n) => parseNumber(n, loc()))); } catch { /* not a whole expression yet */ }
    expr.set({ text: s, v });
  };
  const input = (s: string): void => {
    text.set(s);
    if (isExpr(s)) { bad.set(false); evaluate(s); return; }
    expr.set(null);
    const n = parseNumber(s, loc());
    if (n === null) { bad.set(false); set(null); return; }
    if (Number.isNaN(n)) { bad.set(!/^[-+−]$/.test(s.trim())); return; }
    bad.set(false);
    set(precise(n));
  };
  const reshow = (): void => { text.set(shown(untrack(get))); };
  const commit = (): void => {
    const x = untrack(expr);
    expr.set(null);
    if (x?.v != null) { const v = toRange(x.v); set(v); props.onCalc?.(v, x.text); }
    else { const v = untrack(get); if (v != null) { const c = toRange(v); if (c !== v) set(c); } }
    bad.set(false);
    reshow();
  };
  // the bound value in: shown formatted unless the person is typing
  effect(() => { const v = get(); if (!focused) untrack(() => text.set(shown(v))); });

  const onKeyDown = (e: KeyboardEvent): void => {
    if (untrack(expr) && (e.key === "Enter" || e.key === "Escape")) {
      // Enter keeps the result (and does not submit the form yet), Escape drops the expression
      e.preventDefault();
      if (e.key === "Enter") commit(); else { expr.set(null); reshow(); }
      return;
    }
    if ((e.key !== "ArrowUp" && e.key !== "ArrowDown") || locked(props)) return;
    e.preventDefault();
    const step = props.step ?? 1, v = toRange((untrack(get) ?? 0) + (e.key === "ArrowUp" ? step : -step));
    set(v); expr.set(null); text.set(shown(v));
  };

  // TextInput with the caller's props (live getters kept) and the calculator's own value, keys and checks
  const ref = (x: HTMLInputElement): void => {
    x.addEventListener("focus", () => { focused = true; });
    x.addEventListener("blur", () => { focused = false; commit(); });
    props.ref?.(x);
  };
  const field = h(TextInput, extend(props as unknown as TextInputProps, {
    value: () => text(), setValue: () => undefined, onChange: () => input, onKeyDown: () => onKeyDown, ref: () => ref,
    class: () => cx("m-calc-input", val(props.class)), inputmode: () => props.inputmode ?? "decimal", autocomplete: () => props.autocomplete ?? "off",
    invalid: () => bad() || !!val(props.invalid),
  }));
  const own = props.preview;
  const pop = (p: HTMLElement): void => {
    const m = val(props.motion);
    if (still(m)) return;
    const o = typeof m === "object" ? m : {};
    play(p, o.frames ?? [{ opacity: 0, transform: "translateY(4px) scale(.92)" }, { opacity: 1, transform: "none" }], { duration: o.duration ?? 180, easing: o.easing ?? "out", fill: "none" });
  };
  const result = (): string => { const x = expr(); return x?.v != null ? `= ${shown(x.v)}` : ""; };
  const typing = computed(() => !!expr());
  return h("span", { class: "m-calc" }, field,
    h("span", { class: "m-sr-only", role: "status", "aria-live": "polite" }, result),
    own === false ? null : () => (typing() ? h("span", { class: () => cx("m-calc-preview", expr()?.v == null && "is-pending"), "aria-hidden": "true", ref: pop },
      () => { const x = expr(); return !x ? null : typeof own === "function" ? own(x.v, x.text) : x.v != null ? result() : "= …"; }) : null));
}
