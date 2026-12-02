import { evalQuantity } from './values/physics.ts';
// Inline values: constant expressions are evaluated ahead of time and shown
// faintly at the end of the line ("const total = 0x1f + 3.5e2 + 42;  = 423").
// A small, safe evaluator (no eval): number/string/boolean literals,
// arithmetic, comparison and logical operators, ternaries, parentheses, Math,
// and constants declared earlier in the document.

export type Value = number | string | boolean | null | undefined;

const MATH_FNS: Record<string, (...a: number[]) => number> = {
  abs: Math.abs, ceil: Math.ceil, floor: Math.floor, round: Math.round, trunc: Math.trunc, sign: Math.sign, sqrt: Math.sqrt, cbrt: Math.cbrt,
  min: Math.min, max: Math.max, pow: Math.pow, hypot: Math.hypot, exp: Math.exp, log: Math.log, log2: Math.log2, log10: Math.log10,
  sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, acos: Math.acos, atan: Math.atan, atan2: Math.atan2,
};
const MATH_CONSTS: Record<string, number> = { PI: Math.PI, E: Math.E, LN2: Math.LN2, LN10: Math.LN10, SQRT2: Math.SQRT2 };
const TOKEN = /\s*(?:(0[xX][0-9a-fA-F_]+|0[bB][01_]+|0[oO][0-7_]+|(?:\d[\d_]*\.?[\d_]*|\.\d[\d_]*)(?:[eE][+-]?\d+)?)|("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`[^`$\\]*`)|([A-Za-z_$][\w$]*)|(\*\*|===|!==|==|!=|<=|>=|&&|\|\||\?\?|<<|>>>|>>|[-+*/%<>!~&|^()?:.,]))/y;

/**
 * Evaluates a constant expression; throws on anything it does not support.
 */
export function evaluate(src: string, env: Map<string, Value> = new Map()): Value {
  const toks: { t: string, v: string | number }[] = [];
  TOKEN.lastIndex = 0;
  let at = 0;
  while (at < src.length) {
    if (/^\s*$/.test(src.slice(at))) break;
    TOKEN.lastIndex = at;
    const m = TOKEN.exec(src);
    if (!m) throw new Error('token');
    at = TOKEN.lastIndex;
    if (m[1] !== undefined) {
      const s = m[1].replace(/_/g, '');
      toks.push({ t: 'num', v: /^0[bBoOxX]/.test(s) ? Number(s) : parseFloat(s) });
    } else if (m[2] !== undefined) toks.push({ t: 'str', v: JSON.parse(m[2][0] === '"' ? m[2] : '"' + m[2].slice(1, -1).replace(/\\'/g, "'").replace(/"/g, '\\"') + '"') as string });
    else if (m[3] !== undefined) toks.push({ t: 'id', v: m[3] });
    else toks.push({ t: 'op', v: m[4] });
  }
  let i = 0;
  const peek = () => toks[i], next = () => toks[i++];
  const expect = (v: string) => { const k = next(); if (!k || k.v !== v) throw new Error('expected ' + v); };
  // Operands are numbers or strings at run time; the casts only tell the checker so.
  const BIN: [string[], (a: Value, b: Value, op: string) => Value][] = [
    [['??'], (a, b) => a ?? b], [['||'], (a, b) => a || b], [['&&'], (a, b) => a && b],
    [['|'], (a, b) => (a as number) | (b as number)], [['^'], (a, b) => (a as number) ^ (b as number)], [['&'], (a, b) => (a as number) & (b as number)],
    [['===', '!==', '==', '!='], (a, b, op) => (op === '===' || op === '==' ? a === b : a !== b)],
    [['<', '>', '<=', '>='], (a, b, op) => (op === '<' ? (a as number) < (b as number) : op === '>' ? (a as number) > (b as number) : op === '<=' ? (a as number) <= (b as number) : (a as number) >= (b as number))],
    [['<<', '>>', '>>>'], (a, b, op) => (op === '<<' ? (a as number) << (b as number) : op === '>>' ? (a as number) >> (b as number) : (a as number) >>> (b as number))],
    [['+', '-'], (a, b, op) => (op === '+' ? (a as number) + (b as number) : (a as number) - (b as number))],
    [['*', '/', '%'], (a, b, op) => (op === '*' ? (a as number) * (b as number) : op === '/' ? (a as number) / (b as number) : (a as number) % (b as number))],
  ];
  const ternary = (): Value => {
    const c = binary(0);
    if (peek()?.v === '?') { next(); const a = ternary(); expect(':'); const b = ternary(); return c ? a : b; }
    return c;
  };
  const binary = (level: number): Value => {
    if (level >= BIN.length) return power();
    let a = binary(level + 1);
    const [ops, fn] = BIN[level];
    while (peek()?.t === 'op' && ops.includes(peek().v as string)) { const op = next().v as string; const b = binary(level + 1); a = fn(a, b, op); }
    return a;
  };
  const power = (): Value => {
    const a = unary();
    if (peek()?.v === '**') { next(); return (a as number) ** (power() as number); }
    return a;
  };
  const unary = (): Value => {
    const k = peek();
    if (k?.t === 'op' && ['-', '+', '!', '~'].includes(k.v as string)) { next(); const v = unary(); return k.v === '-' ? -(v as number) : k.v === '+' ? +(v as number) : k.v === '!' ? !v : ~(v as number); }
    return postfix();
  };
  const postfix = (): Value => {
    let v = primary();
    while (peek()?.v === '.' && toks[i + 1]?.v === 'length' && typeof v === 'string') { i += 2; v = v.length; }
    return v;
  };
  const primary = (): Value => {
    const k = next();
    if (!k) throw new Error('end');
    if (k.t === 'num' || k.t === 'str') return k.v;
    if (k.v === '(') { const v = ternary(); expect(')'); return v; }
    if (k.t === 'id') {
      if (k.v === 'true') return true;
      if (k.v === 'false') return false;
      if (k.v === 'null') return null;
      if (k.v === 'Infinity') return Infinity;
      if (k.v === 'Math' && peek()?.v === '.') {
        next();
        const name = next()?.v as string;
        if (name in MATH_CONSTS) return MATH_CONSTS[name];
        const fn = MATH_FNS[name];
        if (!fn) throw new Error('Math.' + name);
        expect('(');
        const args: Value[] = [];
        if (peek()?.v !== ')') { args.push(ternary()); while (peek()?.v === ',') { next(); args.push(ternary()); } }
        expect(')');
        return fn(...args.map(Number));
      }
      if (env.has(k.v as string)) return env.get(k.v as string);
    }
    throw new Error('unsupported ' + k.v);
  };
  const v = ternary();
  if (i < toks.length) throw new Error('trailing');
  return v;
}

/** Display form of a value. */
export function formatValue(v: Value): string {
  if (typeof v === 'number') {
    if (Number.isInteger(v)) return String(v);
    if (!isFinite(v)) return String(v);
    return String(Number(v.toPrecision(10)));
  }
  if (typeof v === 'string') return JSON.stringify(v.length > 40 ? v.slice(0, 40) + '…' : v);
  return String(v);
}

const DECL = /^\s*(?:export\s+)?(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*(?::\s*[\w$<>[\]|\s]+)?=\s*(.+?);?\s*(?:\/\/.*)?$/;
const PLAIN = /^(?:-?\d[\d_]*(?:\.\d+)?|"[^"\\]*"|'[^'\\]*'|true|false|null)$/;

/**
/** Shown when a "// =" calculation adds different units. */
export const UNITS_MISMATCH = 'birimler uyuşmuyor';

/** Values for every constant declaration in a document, in order (line → shown value). */
export function inlineValues(lines: string[]): Map<number, string> {
  const env = new Map<string, Value>();
  const out = new Map<number, string>();
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line.includes('=') || line.length > 400) continue;
    // A "// = 2 * 3.5" comment (or "# = …") shows its result: a calculator inside the code.
    const calc = /(?:\/\/|#)\s*=\s*(.+?)\s*$/.exec(line);
    if (calc) {
      try { const v = evaluate(calc[1], env); if (v !== undefined && (typeof v !== 'object' || v === null)) out.set(i, formatValue(v)); } catch { /* not a plain expression */ }
      // With units: "// = 2 kg * 9.81 m/s²" → 19.62 N (mismatched units say so).
      if (!out.has(i)) {
        const q = evalQuantity(calc[1]);
        if (q) out.set(i, 'error' in q ? UNITS_MISMATCH : formatValue(+q.value.toPrecision(6)) + (q.label ? ' ' + q.label : ''));
      }
      if (!DECL.test(line)) continue;
    }
    const m = DECL.exec(line);
    if (!m) continue;
    const expr = m[2].trim();
    try {
      const v = evaluate(expr, env);
      if (v === undefined || typeof v === 'object' && v !== null) continue;
      env.set(m[1], v);
      if (!PLAIN.test(expr) && !out.has(i)) out.set(i, formatValue(v)); // a "// =" result on the line wins
    } catch { /* not a constant expression */ }
  }
  return out;
}
