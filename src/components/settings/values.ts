// Shared by the settings components (march/settings): how a setting's value reads as short text, for a reset tip
// ("Reset to: Light"), a diff row ("Light → Dark") or a search. Pure, no DOM, no texts of its own (the words for on /
// off / empty come from the caller, translated there).
import { normOptions, type OptionsProp } from "../../forms/util.ts";

/** The words a value text needs: a boolean and an empty value. */
export interface ValueWords { on: string; off: string; empty: string }

/** A value as short text: an option's label when `options` names it, On / Off, "—" for empty, JSON for objects (cut at `max`). */
export function valueText(v: unknown, words: ValueWords, options?: OptionsProp, max = 60): string {
  if (options != null) {
    const o = normOptions(options).find((x) => Object.is(x.value, v));
    if (o) return o.label;
  }
  if (v == null || v === "") return words.empty;
  if (typeof v === "boolean") return v ? words.on : words.off;
  const s = typeof v === "object" ? JSON.stringify(v) : String(v);
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}
