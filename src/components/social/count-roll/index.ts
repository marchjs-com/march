// CountRoll (march/ui): a number that rolls when it changes. Only the digits that changed move, upward when the
// value grows and downward when it shrinks (an odometer), on the motion engine. Compact by default (1,2 B / 12K) in the
// active locale; screen readers get the full value once, never the moving pieces. This is the one odometer: the
// landing Counter's `mode="roll"` draws through it (the digits themselves are motion/digits.ts).
import { effect, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { locale } from "../../../core/i18n.ts";
import { val, cx, type MaybeFn, type ClassProp } from "../../../ui/util.ts";
import { still } from "../../../motion/engine/parts.ts";
import { formatCount, type CountFormat } from "../../../ui/format.ts";
import { drawDigits, rollDigits } from "../../../motion/digits.ts";
import "./count-roll.css";

export interface CountRollProps {
  /** The number shown; digits roll when it changes. @tr Gösterilen sayı; değişince rakamlar yuvarlanır. */
  value: MaybeFn<number | null | undefined>;
  /** compact: 1,2 B · full: 1.234 (grouped) · Intl options: `{ format: { notation: "compact", maximumFractionDigits: 1 } }` (32,8 B). Default compact. @tr compact: 1,2 B · full: 1.234 (gruplu) · Intl seçenekleri: `{ format: { notation: "compact", maximumFractionDigits: 1 } }` (32,8 B). Varsayılan compact. */
  format?: MaybeFn<"compact" | "full" | CountFormat | undefined>;
  /** Hide at 0 (an empty count next to an icon). @tr 0 iken gizlenir (bir ikonun yanındaki boş sayaç). */
  hideZero?: MaybeFn<boolean | undefined>;
  /** Roll duration (ms). Default 320. @tr Yuvarlanma süresi (ms). Varsayılan 320. */
  duration?: number | undefined;
  /** Your own visible text for a value: `(n) => "1.2k likes"` (screen readers still get the full number). @tr Bir değer için kendi görünen metniniz: `(n) => "1.2k beğeni"` (ekran okuyucular yine tam sayıyı alır). */
  formatter?: ((n: number) => string) | undefined;
  /** Your own text for screen readers: `(n) => "1,234 likes"` (default: the full grouped number). @tr Ekran okuyucular için kendi metniniz: `(n) => "1.234 beğeni"` (varsayılan: tam, gruplu sayı). */
  spoken?: ((n: number) => string) | undefined;
  /** Roll on change. Default true; false swaps the digits at once (as reduced motion does). @tr Değişince yuvarlanır. Varsayılan true; false rakamları hemen değiştirir (azaltılmış harekette olduğu gibi). */
  roll?: MaybeFn<boolean | undefined>;
  /** Delay between neighbouring digits (ms). Default 24. @tr Komşu rakamlar arasındaki gecikme (ms). Varsayılan 24. */
  stagger?: number | undefined;
  /** Extra class on the root. @tr Köke eklenen sınıf. */
  class?: ClassProp;
}

export { formatCount };

/** A number that rolls like an odometer when it changes: only the changed digits move, up when it grows and down when it shrinks. Compact by default; screen readers get the full number: `<CountRoll value={$likes} />`. */
export function CountRoll(props: CountRollProps): Element {
  let box!: HTMLElement;
  let prev: number | null = null, shown = "";
  const text = (n: number): string => (n === 0 && val(props.hideZero) ? "" : props.formatter ? props.formatter(n) : formatCount(n, val(props.format) ?? "compact"));
  const root = h("span", { class: () => cx("m-roll", val(props.class)) },
    h("span", { class: "m-roll-vis", "aria-hidden": "true", ref: (x: HTMLElement) => { box = x; } }),
    h("span", { class: "m-sr-only" }, () => { const n = val(props.value); return n == null || (n === 0 && val(props.hideZero)) ? "" : props.spoken ? props.spoken(n) : formatCount(n, "full"); })) as HTMLElement;
  effect(() => {
    const v = val(props.value), n = Number(v ?? 0);
    val(props.format); val(props.hideZero); locale(); // a new format or language redraws the same value
    untrack(() => {
      // no value: nothing shown (as nothing is spoken); the first value after it is drawn, not rolled
      if (v == null) { if (shown !== "") drawDigits(box, ""); prev = null; shown = ""; return; }
      const next = text(n);
      // first paint, a detached box, `roll={false}` (or reduced motion) or a new format of the same value: draw; a new value: roll
      if (prev === null || !box.isConnected || still(props.roll) || n === prev) { if (prev === null || shown !== next) drawDigits(box, next); }
      else if (shown !== next) rollDigits(box, shown, next, { up: n >= prev, duration: props.duration ?? 320, ...(props.stagger != null ? { stagger: props.stagger } : {}) });
      prev = n; shown = next;
    });
  });
  return root;
}
