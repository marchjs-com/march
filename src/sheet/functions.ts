// Cell values, coercion rules and the built-in functions. A function receives its arguments already evaluated: a
// scalar, or a range as a flat list (`isRange(arg)`). Errors are values (never thrown), so IF / IFERROR can pass them by.
//   const FUNCTIONS = { ...DEFAULT_FUNCTIONS, DOUBLE: (args) => toNumber(args[0]) * 2 }
import type { ErrorCode } from "./formula.ts";

/** An error value (#DIV/0!, #REF! …); one shared object per code. */
export interface SheetError { readonly error: ErrorCode }
/** What a cell holds after evaluation: a number, text, a boolean, empty (null) or an error. */
export type Scalar = number | string | boolean | null | SheetError;
/** A range argument: its values row by row, marked so functions can tell it from a scalar. */
export type RangeArg = Scalar[] & { readonly range: true };
/** An evaluated function argument. */
export type Arg = Scalar | RangeArg;
/** A spreadsheet function: `(args, ctx) => value`. Return an error value instead of throwing. */
export type SheetFunction = (args: readonly Arg[], ctx: FunctionContext) => Scalar;
/** What a function may read besides its arguments. */
export interface FunctionContext { now: () => Date; /** Locale for case changes (Turkish i → İ). */ locale?: string | undefined }

const ERRORS = new Map<ErrorCode, SheetError>();
/** The error value of a code: `err("#DIV/0!")`. */
export function err(code: ErrorCode): SheetError {
  let e = ERRORS.get(code);
  if (!e) { e = Object.freeze({ error: code }); ERRORS.set(code, e); }
  return e;
}
/** Whether a value is a sheet error (#DIV/0!, #REF!…). */
export const isError = (v: unknown): v is SheetError => typeof v === "object" && v !== null && "error" in v;
/** Whether a function argument is a range (its values row by row). */
export const isRange = (v: unknown): v is RangeArg => Array.isArray(v) && (v as Partial<RangeArg>).range === true;
/** Marks a list of values as a range argument. */
export const asRange = (values: Scalar[]): RangeArg => Object.assign(values, { range: true as const });

/** A value as a number: booleans 1 / 0, empty 0, numeric text parsed, other text #VALUE!. */
export function toNumber(v: Arg): number | SheetError {
  if (isRange(v)) return v.length === 1 ? toNumber(v[0] ?? null) : err("#VALUE!");
  if (v === null) return 0;
  if (typeof v === "number") return v;
  if (typeof v === "boolean") return v ? 1 : 0;
  if (isError(v)) return v;
  const t = v.trim();
  if (t === "") return 0;
  const n = Number(t);
  return Number.isFinite(n) ? n : err("#VALUE!");
}
/** A value as text (numbers in plain JavaScript form, booleans TRUE / FALSE). */
export function toText(v: Arg): string | SheetError {
  if (isRange(v)) return v.length === 1 ? toText(v[0] ?? null) : err("#VALUE!");
  if (v === null) return "";
  if (isError(v)) return v;
  if (typeof v === "boolean") return v ? "TRUE" : "FALSE";
  return String(v);
}
/** A value as a boolean: numbers ≠ 0, "TRUE" / "FALSE" text, empty false. */
export function toBool(v: Arg): boolean | SheetError {
  if (isRange(v)) return v.length === 1 ? toBool(v[0] ?? null) : err("#VALUE!");
  if (v === null) return false;
  if (typeof v === "boolean") return v;
  if (typeof v === "number") return v !== 0;
  if (isError(v)) return v;
  const t = v.trim().toUpperCase();
  return t === "TRUE" ? true : t === "FALSE" ? false : err("#VALUE!");
}

/** The numbers of the arguments: a range gives only its numbers, a scalar is coerced. The first error wins. */
export function numbers(args: readonly Arg[]): number[] | SheetError {
  const out: number[] = [];
  for (const a of args) {
    if (isRange(a)) { for (const v of a) { if (isError(v)) return v; if (typeof v === "number") out.push(v); } continue; }
    if (a === null) continue;
    const n = toNumber(a);
    if (isError(n)) return n;
    out.push(n);
  }
  return out;
}
const withNumbers = (fn: (ns: number[]) => Scalar): SheetFunction => (args) => { const ns = numbers(args); return isError(ns) ? ns : fn(ns); };
const firstError = (args: readonly Arg[]): SheetError | null => {
  for (const a of args) { if (isError(a)) return a; if (isRange(a)) for (const v of a) if (isError(v)) return v; }
  return null;
};
const flat = (args: readonly Arg[]): Scalar[] => args.flatMap((a) => (isRange(a) ? [...a] : [a]));

/** Days since 1899-12-30 (the spreadsheet date serial) of a local date. */
export function dateSerial(d: Date): number {
  return Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(1899, 11, 30)) / 864e5);
}
/** The local date of a serial number. */
export function serialDate(n: number): Date {
  const u = new Date(Date.UTC(1899, 11, 30) + Math.floor(n) * 864e5);
  return new Date(u.getUTCFullYear(), u.getUTCMonth(), u.getUTCDate());
}

/** The built-in functions (names upper case). Pass more, or replacements, in the `functions` prop. */
export const DEFAULT_FUNCTIONS: Readonly<Record<string, SheetFunction>> = {
  SUM: withNumbers((ns) => ns.reduce((a, b) => a + b, 0)),
  AVERAGE: withNumbers((ns) => (ns.length ? ns.reduce((a, b) => a + b, 0) / ns.length : err("#DIV/0!"))),
  MIN: withNumbers((ns) => (ns.length ? Math.min(...ns) : 0)),
  MAX: withNumbers((ns) => (ns.length ? Math.max(...ns) : 0)),
  PRODUCT: withNumbers((ns) => ns.reduce((a, b) => a * b, 1)),
  COUNT: (args) => flat(args).filter((v) => typeof v === "number").length,
  COUNTA: (args) => flat(args).filter((v) => v !== null && v !== "").length,
  IF: (args) => {
    const c = toBool(args[0] ?? null);
    if (isError(c)) return c;
    const pick = c ? args[1] ?? true : args[2] ?? false;
    return isRange(pick) ? pick[0] ?? null : pick;
  },
  IFERROR: (args) => { const v = args[0] ?? null, x = isRange(v) ? v[0] ?? null : v; const alt = args[1] ?? ""; return isError(x) ? (isRange(alt) ? alt[0] ?? null : alt) : x; },
  AND: (args) => { const e = firstError(args); if (e) return e; return flat(args).filter((v) => v !== null).every((v) => toBool(v) === true); },
  OR: (args) => { const e = firstError(args); if (e) return e; return flat(args).some((v) => v !== null && toBool(v) === true); },
  NOT: (args) => { const b = toBool(args[0] ?? null); return isError(b) ? b : !b; },
  ROUND: (args) => {
    const n = toNumber(args[0] ?? null), d = toNumber(args[1] ?? 0);
    if (isError(n)) return n;
    if (isError(d)) return d;
    const f = 10 ** Math.trunc(d);
    return (Math.sign(n) * Math.round(Math.abs(n) * f + 1e-9)) / f;
  },
  ABS: (args) => { const n = toNumber(args[0] ?? null); return isError(n) ? n : Math.abs(n); },
  CONCAT: (args) => {
    let s = "";
    for (const v of flat(args)) { const t = toText(v); if (isError(t)) return t; s += t; }
    return s;
  },
  LEN: (args) => { const t = toText(args[0] ?? null); return isError(t) ? t : [...t].length; },
  UPPER: (args, ctx) => { const t = toText(args[0] ?? null); return isError(t) ? t : t.toLocaleUpperCase(ctx.locale); },
  LOWER: (args, ctx) => { const t = toText(args[0] ?? null); return isError(t) ? t : t.toLocaleLowerCase(ctx.locale); },
  TODAY: (_args, ctx) => dateSerial(ctx.now()),
};
