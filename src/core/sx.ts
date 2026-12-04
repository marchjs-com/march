// `sx` — design-token shorthands compiled to static utility classes (no inline styles, CSP safe).
// `sx={{ p: 2, gap: 1, cols: 3 }}` → class "m-p-2 m-gap-1 m-cols-3". The compiler resolves literal objects at build time;
// at runtime `sx(obj)` does the same for dynamic cases. Every class exists in css/march.css.
import { merr } from "./err.ts";
/** The sx scales: each key's number range (`[0, 8]`) or its words; tools read it to offer the values (a playground's sx group). @tr sx ölçekleri: her anahtarın sayı aralığı (`[0, 8]`) ya da sözcükleri; araçlar değerleri sunmak için okur (bir playground'un sx grubu). */
export const SX = {
  p: [0, 8], px: [0, 8], py: [0, 8], pt: [0, 8], pb: [0, 8],
  m: [0, 8], mx: [0, 8], my: [0, 8], mt: [0, 8], mb: [0, 8],
  gap: [0, 8], cols: [1, 12], span: [1, 12], radius: [0, 4], shadow: [0, 3], w: ["auto", "full", "sm", "md", "lg", "xl"],
  text: ["xs", "sm", "md", "lg", "xl", "2xl", "left", "center", "right", "mono", "bold"],
  // the text colour: the colour tokens (theme/colors.ts) and muted
  color: ["muted", "primary", "info", "success", "warn", "danger", "special", "warning", "neutral", "brand-orange", "brand-blue", "brand-green", "brand-purple", "brand-gold", "brand-pink", "gold", "cat-1", "cat-2", "cat-3", "cat-4", "cat-5", "cat-6", "cat-7", "cat-8"],
  flex: ["row", "col", "wrap", "center", "between", "end", "grow"], grid: ["auto", "fit"], hide: ["sm", "md", "lg"],
  display: ["block", "inline", "inline-block", "flex", "inline-flex", "grid", "none"],
} as const satisfies Record<string, readonly [number, number] | readonly string[]>;

type SxSpec = typeof SX;
type SxValue<S> = S extends readonly [number, number] ? number : S extends readonly (infer V)[] ? V | true : never;
/** Typed sx object: numeric scales take integers, word scales their listed tokens (`true` = the first one). */
export type Sx = { [K in keyof SxSpec]?: SxValue<SxSpec[K]> | false | null | undefined | ReadonlyArray<SxValue<SxSpec[K]> | false | null | undefined> };

/** Resolve an sx object to class names. Throws on unknown keys/values (caught at build time by the compiler). */
export function sx(obj: Sx | Record<string, unknown> | null | undefined): string {
  const out: string[] = [];
  for (const [k, raw] of Object.entries(obj ?? {})) {
    const spec: readonly (string | number)[] | undefined = (SX as Record<string, readonly (string | number)[]>)[k];
    if (!spec) throw merr("M2014", globalThis.__MARCH_DEV__ !== false && `unknown sx key "${k}". Fix: use one of ${Object.keys(SX).join(", ")}`);
    const vals: unknown[] = Array.isArray(raw) ? raw : [raw];
    for (const v of vals) {
      if (v === false || v == null) continue;
      const lo = spec[0], hi = spec[1];
      const ok = typeof lo === "number" ? Number.isInteger(v) && (v as number) >= lo && (v as number) <= (hi as number) : spec.includes((v === true ? lo : v) as string);
      if (!ok) throw merr("M2015", globalThis.__MARCH_DEV__ !== false && `sx ${k}=${JSON.stringify(v)} is out of range. Fix: use ${typeof lo === "number" ? `${lo}–${hi}` : spec.join(", ")}`);
      out.push(`m-${k}-${String(v === true ? lo : v)}`);
    }
  }
  return out.join(" ");
}
/**
 * Compiler helper for an `sx` prop that is not a literal object (`sx={$layout}`): turns an object into class names with
 * `sx()`, calls a function and converts its result, and passes a string through. Write `sx={…}` in JSX instead of calling it.
 */
export const sxValue = (v: unknown): string => (typeof v === "function" ? sxValue((v as () => unknown)()) : typeof v === "string" ? v : sx(v as Sx | null));
