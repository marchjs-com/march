// CodeInput: one-time code / PIN boxes (paste, Backspace, arrows; HADİ colors and display font in the HADİ theme).
import "./code-input.css";
import { signal, effect, untrack, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { animateEl, reducedMotion } from "../../../motion/env.ts";
import { t } from "../../../core/i18n.ts";
import { model, ctl, cx, uid, syncValue, formValue, labelledBy, useField, itemColor, type ControlProps } from "../../../forms/util.ts";
import { inputOf } from "../../../forms/affix.ts";
import { type ColorToken } from "../../../theme/colors.ts";
import { clamp, type Handler } from "../../../core/util.ts";
import { ownPart } from "../../../ui/parts.ts";
import { text as textMask } from "../../../mask/text.ts";

export interface CodeInputProps extends ControlProps<string> {
  /** Number of boxes, 3–12 (default 6). @tr Kutu sayısı, 3–12 (varsayılan 6). */
  length?: number | undefined;
  /** Characters allowed: "numeric" (default; numeric keypad, one-time-code autofill), "alpha" or "alphanumeric". @tr İzin verilen karakterler: "numeric" (varsayılan; sayısal tuş takımı, tek kullanımlık kod otomatik doldurma), "alpha" ya da "alphanumeric". */
  pattern?: "numeric" | "alpha" | "alphanumeric" | undefined;
  /** Digits only. @deprecated use pattern: `false` = "alphanumeric". @tr Yalnız rakam. */
  numeric?: boolean | undefined;
  /** Force capitals (default true for letters). @tr Büyük harfe çevirir (harflerde varsayılan true). */
  uppercase?: boolean | undefined;
  /** Visual groups, e.g. [3, 3] → "123 456" with a separator between the groups; a number is the boxes per group (3 → "123 456" for six boxes). @tr Görsel gruplar, ör. [3, 3] → "123 456", gruplar arasında ayraç; bir sayı grup başına kutu sayısıdır (altı kutuda 3 → "123 456"). */
  groups?: readonly number[] | number | undefined;
  /** Hide the characters (PINs). @tr Karakterleri gizler (PIN'ler). */
  mask?: boolean | (() => boolean) | undefined;
  /** Hides the characters. @deprecated alias of mask. @tr Karakterleri gizler. */
  masked?: boolean | (() => boolean) | undefined;
  /**
   * Box colors: "single" (the accent / `color`), "brand" (the four HADİ colors in turn — the HADİ theme's default), "palette"
   * (the theme's categorical colors) or a list of color tokens.
   * @tr Kutu renkleri: "single" (vurgu rengi / `color`), "brand" (sırayla dört HADİ rengi — HADİ temasında varsayılan), "palette" (temanın kategorik renkleri) ya da renk token'ları listesi.
   */
  colors?: "single" | "brand" | "palette" | readonly ColorToken[] | undefined;
  /** Digits font: "display" (the theme's display face — HADİ: Bricolage; the HADİ default), "mono" or "body". @tr Rakamların yazı tipi: "display" (temanın display yazı tipi — HADİ: Bricolage; HADİ varsayılanı), "mono" ya da "body". */
  font?: "display" | "mono" | "body" | undefined;
  /** Box size: `sm`, `md` (default) or `lg`. @tr Kutu boyutu: `sm`, `md` (varsayılan) ya da `lg`. */
  size?: "sm" | "md" | "lg" | undefined;
  /** "outline" (default), "filled" or "underline". @tr "outline" (varsayılan), "filled" ya da "underline". */
  variant?: "outline" | "filled" | "underline" | undefined;
  /** Pop the character in (default true; off with prefers-reduced-motion). `false`: no motion; a function: your own (`(box) => animate(box, …)`). @tr Karakteri zıplatarak gösterir (varsayılan true; prefers-reduced-motion ile kapalı). `false`: hareket yok; fonksiyon: kendi hareketiniz (`(box) => animate(box, …)`). */
  animate?: boolean | ((box: HTMLElement) => void) | undefined;
  /** The mark between groups: `false` removes it, a node / text / `() => node` replaces the drawn dash. @tr Gruplar arasındaki işaret: `false` kaldırır, düğüm / metin / `() => node` çizilen çizginin yerine geçer. */
  separator?: unknown;
  /** Accessible name of a box: `(position, length) => text` (default "Character 2 of 6"). @tr Bir kutunun erişilebilir adı: `(position, length) => text` (varsayılan "Character 2 of 6"). */
  boxLabel?: ((position: number, length: number) => string) | undefined;
  /** Called once with the code when every box is filled. @tr Tüm kutular dolunca kodla bir kez çağrılır. */
  onComplete?: Handler<[code: string]> | undefined;
  /** Focuses the first box on mount. @tr Açılışta ilk kutuya odaklanır. */
  autofocus?: boolean | undefined;
}

const PALETTE = ["cat-1", "cat-2", "cat-3", "cat-4", "cat-5", "cat-6", "cat-7", "cat-8"];

/**
 * One-time code / PIN boxes: `<CodeInput length={6} groups={[3, 3]} onComplete={verify} />`. Typing moves forward, Backspace
 * back, ← → move, paste fills from the box (extra characters are cut). Colors, font, size and variant are props; in the HADİ
 * theme each box takes the next HADİ color and the display font, as in the HADİ apps.
 */
export function CodeInput(props: CodeInputProps): unknown {
  const n = clamp(props.length ?? 6, 3, 12);
  const [get, set] = model(props, "");
  const kind = props.pattern ?? (props.numeric === false ? "alphanumeric" : "numeric");
  const upper = props.uppercase ?? kind !== "numeric";
  // the characters a box takes, filtered by march/mask (other keyboards' digits read as 0–9, capitals in the locale)
  const filter = textMask({ allow: kind === "numeric" ? /^[0-9]$/ : kind === "alpha" ? /^\p{L}$/u : /^[\p{L}\p{N}]$/u, case: upper ? "upper" : undefined });
  const clean = (s: unknown): string => filter.parse(String(s ?? ""));
  const masked = (): boolean => { const m = props.mask ?? props.masked; return typeof m === "function" ? m() : !!m; };
  const cells = signal(Array.from({ length: n }, (_, i) => clean(untrack(get))[i] ?? ""));
  let completed: string | null = null;
  const boxes: HTMLInputElement[] = [];
  const field = useField();
  const baseId = props.id ?? field?.id ?? uid("m-code");
  const c = ctl(props);
  const write = (arr: string[]) => {
    cells.set(arr);
    const code = arr.join("");
    set(code);
    if (arr.every(Boolean)) { if (completed !== code) { completed = code; props.onComplete?.(code); } } else completed = null;
  };
  const pop = (el: HTMLElement): void => {
    if (props.animate === false || reducedMotion()) return;
    if (typeof props.animate === "function") { props.animate(el); return; }
    animateEl(el, [{ transform: "scale(.82)" }, { transform: "scale(1)" }], { duration: 180, easing: "cubic-bezier(.34, 1.56, .64, 1)" });
  };
  const fill = (i: number, text: string) => {
    const chars = [...clean(text)];
    if (!chars.length) return;
    if (chars.length >= n) i = 0;
    const arr = [...cells.peek()];
    let j = i;
    for (const ch of chars) { if (j >= n) break; arr[j] = ch; pop(boxes[j] as HTMLElement); j++; }
    write(arr);
    boxes[Math.min(j, n - 1)]?.focus();
  };
  effect(() => {
    const v = clean(get());
    if (v !== cells.peek().join("")) cells.set(Array.from({ length: n }, (_, i) => v[i] ?? ""));
  });
  const colorOf = (i: number): string | null => itemColor(props.colors === "palette" ? PALETTE : props.colors === "brand" || Array.isArray(props.colors) ? props.colors : null, i);
  for (let i = 0; i < n; i++) {
    const el = h("input", {
      type: () => (masked() ? "password" : "text"), class: () => cx("m-otp-box", `m-otp-b${(i % 4) + 1}`, cells()[i] && "is-filled"), id: i ? `${baseId}-${i}` : baseId,
      "data-m-color": colorOf(i), inputmode: kind === "numeric" ? "numeric" : "text", pattern: kind === "numeric" ? "[0-9]*" : null, maxlength: 2,
      autocapitalize: upper ? "characters" : "off", spellcheck: "false",
      autocomplete: i === 0 ? "one-time-code" : "off", "aria-label": () => props.boxLabel?.(i + 1, n) ?? t`Character ${i + 1} of ${n}`, "aria-invalid": c["aria-invalid"],
      disabled: () => !!props.disabled, readonly: () => !!props.readonly, required: c.required, onBlur: props.onBlur, autofocus: i === 0 && props.autofocus ? true : null,
      onFocus: (e: FocusEvent) => inputOf(e).select?.(),
      onInput: (e: Event) => {
        const prev = cells.peek()[i];
        let v = clean(inputOf(e).value);
        if (v.length === 2 && prev && v.includes(prev)) v = (v[0] === prev ? v[1] : v[0])!;
        if (v.length > 1) { fill(i, v); return; }
        const arr = [...cells.peek()];
        arr[i] = v;
        write(arr);
        inputOf(e).value = v;
        if (v) pop(inputOf(e));
        if (v && i < n - 1) boxes[i + 1]!.focus();
      },
      onKeyDown: (e: KeyboardEvent) => {
        if (e.key === "Backspace" && !props.readonly && !cells.peek()[i] && i > 0) { e.preventDefault(); const arr = [...cells.peek()]; arr[i - 1] = ""; write(arr); boxes[i - 1]!.focus(); }
        else if (e.key === "ArrowLeft" && i > 0) { e.preventDefault(); boxes[i - 1]!.focus(); }
        else if (e.key === "ArrowRight" && i < n - 1) { e.preventDefault(); boxes[i + 1]!.focus(); }
      },
      onPaste: (e: ClipboardEvent) => { const text = e.clipboardData?.getData("text") ?? ""; if (text && !props.readonly) { e.preventDefault(); fill(i, text); } },
    }) as HTMLInputElement;
    syncValue(el, () => cells()[i]);
    boxes.push(el);
  }
  // groups: a separator between them ([3, 3] → 123–456)
  const parts: unknown[] = [];
  const g = props.groups;
  const sizes = typeof g === "number" ? Array.from({ length: Math.ceil(n / Math.max(1, Math.floor(g))) }, () => Math.max(1, Math.floor(g))) : g?.length ? g : [n];
  let k = 0;
  sizes.forEach((g, gi) => {
    if (gi && props.separator !== false && props.separator !== null) parts.push(props.separator === undefined || props.separator === true ? h("span", { class: "m-otp-sep", "aria-hidden": "true" })
      : h("span", { class: "m-otp-sep-own", "aria-hidden": "true" }, ownPart(props.separator, () => null)));
    for (let x = 0; x < g && k < n; x++) parts.push(boxes[k++]);
  });
  while (k < n) parts.push(boxes[k++]);
  onCleanup(() => { boxes.length = 0; });
  // codes read left to right in every language
  return h("div", {
    "data-m-colors": props.colors && props.colors !== "single" ? (Array.isArray(props.colors) ? "custom" : props.colors) : null, role: "group", dir: "ltr",
    class: () => cx("m-otp", `m-otp-${props.size ?? "md"}`, `m-otp-${props.variant ?? "outline"}`, props.font && `m-otp-font-${props.font}`, props.colors === "single" && "m-otp-single", props.class),
    "aria-labelledby": labelledBy(props), "aria-label": c["aria-label"], "aria-describedby": c["aria-describedby"],
  }, parts, formValue(props, get));
}
