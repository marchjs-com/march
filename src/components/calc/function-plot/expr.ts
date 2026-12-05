// compileExpression(): the formula a person types into a plotter ("sin(x)^2", "2x + 1", "a·cos(b x)") turned into a
// function, without eval or new Function: a recursive-descent parser builds a tree of small closures once, so plotting
// 240 samples does not parse 240 times. + - * / ^ (power, right to left), parentheses, unary signs, implicit
// multiplication ("2x", "3(x+1)", "x sin(x)"), functions (sin … log, min / max with commas), constants pi, π, e, tau.
// Unknown names are variables (x and the plotter's parameters); `vars` lists the ones used. "y =" / "f(x) =" in front
// is skipped. × ÷ · − are read as * / * -.

/** The values of the variables at one point. @tr Bir noktadaki değişken değerleri. */
export type ExprScope = Readonly<Record<string, number>>;
/** A compiled formula: call it with a scope; `vars` names the variables it reads. @tr Derlenmiş bir formül: bir kapsamla çağır; `vars` okuduğu değişkenlerin adlarıdır. */
export type CompiledExpression = ((scope: ExprScope) => number) & { readonly vars: readonly string[]; readonly source: string };

type Node = (s: ExprScope) => number;
const F1: Record<string, (x: number) => number> = {
  sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, acos: Math.acos, atan: Math.atan,
  sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh, sqrt: Math.sqrt, cbrt: Math.cbrt, abs: Math.abs,
  ln: Math.log, log: Math.log10, log2: Math.log2, exp: Math.exp, floor: Math.floor, ceil: Math.ceil, round: Math.round, sign: Math.sign,
};
const FN: Record<string, (...a: number[]) => number> = { min: Math.min, max: Math.max, pow: Math.pow, hypot: Math.hypot, atan2: Math.atan2 };
const CONST: Record<string, number> = { pi: Math.PI, "π": Math.PI, e: Math.E, tau: Math.PI * 2 };
const ALIAS: Record<string, string> = { "×": "*", "·": "*", "÷": "/", "−": "-", "–": "-", "²": "^2", "³": "^3" };

/** The function names a formula may call. @tr Bir formülün çağırabileceği fonksiyon adları. */
export const EXPRESSION_FUNCTIONS: readonly string[] = [...Object.keys(F1), ...Object.keys(FN)];

/** Compile a formula; throws a SyntaxError (with the position) for text that is not one. @tr Bir formülü derler; formül olmayan metinde (konumuyla) SyntaxError fırlatır. */
export function compileExpression(source: string): CompiledExpression {
  const s = source.replace(/[×·÷−–²³]/g, (c) => ALIAS[c] ?? c).replace(/^\s*(?:y|[a-z]\s*\(\s*x\s*\))\s*=/i, "");
  const vars = new Set<string>();
  let i = 0;
  const fail = (what?: string): never => { throw new SyntaxError(what ?? `unexpected ${s[i] ? `"${s[i]}"` : "end"} at ${i + 1}`); };
  const peek = (): string => { while (/\s/.test(s[i] ?? "")) i++; return s[i] ?? ""; };
  const startsTerm = (): boolean => { const c = peek(); return /[\d.(a-zπ]/i.test(c); };
  const sum = (): Node => {
    let a = product();
    for (let o = peek(); o === "+" || o === "-"; o = peek()) {
      i++;
      const l = a, r = product();
      a = o === "+" ? (x) => l(x) + r(x) : (x) => l(x) - r(x);
    }
    return a;
  };
  const product = (): Node => {
    let a = unary();
    for (;;) {
      const o = peek();
      if (o === "*" || o === "/") {
        i++;
        const l = a, r = unary();
        a = o === "*" ? (x) => l(x) * r(x) : (x) => l(x) / r(x);
      } else if (startsTerm()) {
        // implicit multiplication: 2x, 3(x+1), x sin(x)
        const l = a, r = power();
        a = (x) => l(x) * r(x);
      } else return a;
    }
  };
  const unary = (): Node => {
    const o = peek();
    if (o === "-" || o === "+") { i++; const r = unary(); return o === "-" ? (x) => -r(x) : r; }
    return power();
  };
  const power = (): Node => {
    const b = primary();
    if (peek() === "^") { i++; const e = unary(); return (x) => b(x) ** e(x); }
    return b;
  };
  const args = (): Node[] => {
    if (peek() !== "(") fail();
    i++;
    const list = [sum()];
    while (peek() === ",") { i++; list.push(sum()); }
    if (peek() !== ")") fail();
    i++;
    return list;
  };
  const primary = (): Node => {
    const c = peek();
    if (c === "(") { i++; const v = sum(); if (peek() !== ")") fail(); i++; return v; }
    if (c === "|") { i++; const v = sum(); if (peek() !== "|") fail(); i++; return (x) => Math.abs(v(x)); }
    const num = /^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/i.exec(s.slice(i));
    if (num) { i += num[0].length; const n = Number(num[0]); return () => n; }
    const id = /^(?:π|[a-z_][a-z_0-9]*)/i.exec(s.slice(i));
    if (!id) return fail();
    i += id[0].length;
    const name = id[0];
    const f1 = F1[name.toLowerCase()], fn = FN[name.toLowerCase()];
    if (f1 || fn) {
      if (peek() !== "(") {
        // sin x, ln 2: one factor as the argument
        if (!f1) fail();
        const a = power();
        return (x) => f1!(a(x));
      }
      const a = args();
      if (f1) { if (a.length !== 1) fail(`${name} takes one value`); const a0 = a[0]!; return (x) => f1(a0(x)); }
      return (x) => fn!(...a.map((g) => g(x)));
    }
    const k = CONST[name] ?? CONST[name.toLowerCase()];
    if (k !== undefined && name !== "E") return () => k;
    vars.add(name);
    return (x) => x[name] ?? Number.NaN;
  };
  if (!peek()) fail("empty formula");
  const root = sum();
  if (peek() !== "") fail();
  const fn = ((scope: ExprScope) => root(scope)) as CompiledExpression;
  Object.defineProperty(fn, "vars", { value: [...vars] });
  Object.defineProperty(fn, "source", { value: source });
  return fn;
}
