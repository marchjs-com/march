// calc(): the arithmetic a person types into a number field ("=12*3+4", "(1,5+2)×4", "200+18%"). A recursive-descent
// parser over the text (no eval, no new Function): + - * / ^ (power, right to left), parentheses, unary signs, and %
// (x% = x/100; after + or − it is a share of the left side: 200+18% = 236). × ÷ · − are read as * / * -. Numbers are
// read by `num` (NumberInput passes its locale-aware parser: "1,5" in Turkish, "1,000.5" in English).
// Loaded by NumberInput only when `calc` is on and an expression is typed.

/** Reads one number token ("12", "1,5", "1.000,25"); null / NaN for none. */
export type NumberReader = (text: string) => number | null;

interface Term { v: number; pct: boolean }
const ALIAS: Record<string, string> = { "×": "*", "·": "*", "÷": "/", "−": "-", "–": "-" };

/** Evaluate an expression (an optional leading "=" is skipped). Throws a SyntaxError for text that is not one, or a
 *  RangeError when the result is not a finite number (division by zero). */
export function calc(src: string, num: NumberReader = Number): number {
  const s = src.replace(/^\s*=/, "");
  let i = 0;
  const fail = (): never => { throw new SyntaxError(`calc: unexpected ${s[i] ? `"${s[i]}"` : "end"} at ${i}`); };
  const peek = (): string => { while (s[i] === " " || s[i] === " " || s[i] === "\t") i++; const c = s[i] ?? ""; return ALIAS[c] ?? c; };
  const sum = (): number => {
    let v = product().v;
    for (let o = peek(); o === "+" || o === "-"; o = peek()) {
      i++;
      const r = product(), b = r.pct ? v * r.v : r.v;
      v = o === "+" ? v + b : v - b;
    }
    return v;
  };
  const product = (): Term => {
    let r = unary();
    for (let o = peek(); o === "*" || o === "/"; o = peek()) {
      i++;
      const b = unary().v;
      r = { v: o === "*" ? r.v * b : r.v / b, pct: false };
    }
    return r;
  };
  const unary = (): Term => {
    const o = peek();
    if (o === "-" || o === "+") { i++; const r = unary(); return { v: o === "-" ? -r.v : r.v, pct: r.pct }; }
    const r = postfix();
    if (peek() === "^") { i++; return { v: r.v ** unary().v, pct: false }; }
    return r;
  };
  const postfix = (): Term => {
    const v = primary();
    if (peek() === "%") { i++; return { v: v / 100, pct: true }; }
    return { v, pct: false };
  };
  const primary = (): number => {
    if (peek() === "(") {
      i++;
      const v = sum();
      if (peek() !== ")") fail();
      i++;
      return v;
    }
    const m = /^(?:\d[\d.,]*|[.,]\d[\d.,]*)/.exec(s.slice(i));
    if (!m) return fail();
    const n = num(m[0]);
    if (n == null || !Number.isFinite(n)) return fail();
    i += m[0].length;
    return n;
  };
  const v = sum();
  if (peek() !== "") fail();
  if (!Number.isFinite(v)) throw new RangeError("calc: the result is not a finite number");
  return v;
}
