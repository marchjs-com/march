// Shared by the money calculators of march/calc (LoanCalculator, BudgetPlanner, BillSplitter): an amount in a currency
// in the page's language, and a figure that glides to its new value on the motion engine (or jumps when motion is off).
// These are display helpers only: no calculator moves money or gives advice.
import { computed, untrack } from "../../core/reactive.ts";
import { locale } from "../../core/i18n.ts";
import { tween } from "../../motion/values.ts";
import { still } from "../../motion/engine/parts.ts";
import type { MaybeFn } from "../../core/util.ts";

const fmts = new Map<string, Intl.NumberFormat>();
/** An amount in a currency, in the page's language ("₺1.250,00"). @tr Sayfanın dilinde bir para birimindeki tutar ("₺1.250,00"). */
export function formatMoney(v: number, currency: string, loc: string = untrack(locale), decimals?: number): string {
  const key = `${loc}|${currency}|${decimals ?? ""}`;
  let f = fmts.get(key);
  if (!f) {
    try { f = new Intl.NumberFormat(loc, { style: "currency", currency, ...(decimals != null ? { minimumFractionDigits: decimals, maximumFractionDigits: decimals } : {}) }); }
    catch { f = new Intl.NumberFormat(loc, { maximumFractionDigits: decimals ?? 2 }); }
    fmts.set(key, f);
  }
  return f.format(Number.isFinite(v) ? v : 0);
}

/** The minor-unit digits of a currency (2 for TRY, 0 for JPY). @tr Bir para biriminin küsurat basamağı (TRY için 2, JPY için 0). */
export const currencyDigits = (currency: string): number => { try { return new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 2; } catch { return 2; } };

/** A number that glides to `source()` (motion engine), or follows it at once when motion is off. @tr `source()` değerine kayan bir sayı (hareket motoru); hareket kapalıyken hemen izler. */
export function glide(source: () => number, motion: MaybeFn<unknown>, duration = 420): () => number {
  const tw = tween(() => (Number.isFinite(source()) ? source() : 0), { duration });
  return computed(() => (still(motion) ? source() : tw()));
}
