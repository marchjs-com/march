// Safe expression language for animatable properties (march/video/pro/motion/expr): a small language of our own in
// the spirit of compositing-app expressions. Tokenizer + Pratt parser → AST → tree-walking interpreter. Never eval,
// new Function, with or Proxy: a name is either a local `let`, a whitelisted builtin, or a member of a whitelisted
// context object (own properties only; `constructor`, `__proto__`, `prototype`, `this`, `__*` are rejected).
//
// Pseudocode (semantic-map vocabulary):
//   READ prop source (≤ 4 KB)
//   DERIVE tokens → AST (Pratt; AST depth ≤ 64; forbidden names rejected at compile time)
//   READ prop time|value|index|fps|thisLayer|thisComp (context; own members only)
//   DERIVE value (tree walk; whitelisted builtins; arrow lambdas only as builtin arguments; step budget)
//   EMIT value | the input value + onError on a runtime error
//
// Language: numbers, 'strings', [vectors] (element-wise + - * / % with scalars and vectors), true/false, `let x = …`
// (also const/var; `;` or a newline between statements; the last expression is the result), `c ? a : b`,
// `if (c) a else b` / `if (c) { … } else { … }` as an expression, == != < <= > >= && || ! unary -, calls of builtins,
// member access on thisLayer / thisComp / Math, `a[i]`. No loops: `range(n)` (n ≤ 1000) with `map`, `filter`,
// `reduce`, `sum`; `x => …` / `(acc, x) => …` lambdas are allowed only as arguments of those builtins and can never be
// stored, returned or called by name, so nothing can recurse.

export type ExprValue = number | string | boolean | number[];

export interface ExprError {
  message: string;
  /** Character offset in the source. */
  at: number;
}

export interface ExprContext {
  time: number;
  /** The property's own (pre-expression) value at `time`. */
  value: ExprValue;
  /** Layer index (seeds wiggle / random / noise). */
  index: number;
  fps: number;
  /** The property's PRE-expression value at another time (must not re-run the expression). */
  valueAtTime?(t: number): ExprValue;
  /** Keyframe looping (loopOut / loopIn), implemented by the keyframe evaluator. */
  loop?(kind: "in" | "out", type: string, n: number): ExprValue;
  thisLayer?: Record<string, unknown> | undefined;
  thisComp?: {
    layer(name: string | number): Record<string, unknown> | undefined;
    width: number;
    height: number;
    duration: number;
  } | undefined;
  /** Runtime errors (the result is then the input `value`). */
  onError?: ((error: ExprError) => void) | undefined;
}

export interface CompileOptions {
  /** Node evaluations per run (default 10 000). */
  budget?: number | undefined;
  /** Runtime errors of every run of this compiled expression. */
  onError?: ((error: ExprError) => void) | undefined;
}

export type CompileResult =
  | { ok: true; fn: (ctx: ExprContext) => ExprValue }
  | { ok: false; error: ExprError };

export const MAX_SOURCE = 4096;
export const MAX_DEPTH = 64;
export const DEFAULT_BUDGET = 10_000;
export const MAX_RANGE = 1000;

class ExprFail {
  message: string;
  at: number;
  constructor(message: string, at: number) {
    this.message = message;
    this.at = at;
  }
}
const fail = (message: string, at: number): never => {
  throw new ExprFail(message, at);
};

// ---------------------------------------------------------------- tokens

type Tok =
  | { k: "num"; n: number; at: number }
  | { k: "str"; s: string; at: number }
  | { k: "id"; s: string; at: number }
  | { k: "op"; s: string; at: number }
  | { k: "eof"; at: number };

const FORBIDDEN = new Set(["constructor", "__proto__", "prototype", "this", "eval", "Function", "globalThis", "window", "self", "arguments", "caller", "callee"]);
export const isForbiddenName = (name: string): boolean => FORBIDDEN.has(name) || name.startsWith("__");
const OPS3 = ["===", "!=="];
const OPS2 = ["=>", "==", "!=", "<=", ">=", "&&", "||"];
const OPS1 = "+-*/%()[],.?:;=<>!{}";

const isIdStart = (c: string): boolean => (c >= "a" && c <= "z") || (c >= "A" && c <= "Z") || c === "_" || c === "$";
const isDigit = (c: string): boolean => c >= "0" && c <= "9";

function tokenize(src: string): Tok[] {
  const out: Tok[] = [];
  let i = 0;
  const n = src.length;
  while (i < n) {
    const c = src[i]!;
    if (c === " " || c === "\t" || c === "\n" || c === "\r") { i++; continue; }
    if (c === "/" && src[i + 1] === "/") { while (i < n && src[i] !== "\n") i++; continue; }
    if (c === "/" && src[i + 1] === "*") {
      const end = src.indexOf("*/", i + 2);
      if (end < 0) fail("unterminated comment", i);
      i = end + 2;
      continue;
    }
    const at = i;
    if (isDigit(c) || (c === "." && isDigit(src[i + 1] ?? ""))) {
      while (i < n && isDigit(src[i]!)) i++;
      if (src[i] === "." ) { i++; while (i < n && isDigit(src[i]!)) i++; }
      if (src[i] === "e" || src[i] === "E") {
        let j = i + 1;
        if (src[j] === "+" || src[j] === "-") j++;
        if (isDigit(src[j] ?? "")) { i = j; while (i < n && isDigit(src[i]!)) i++; }
      }
      out.push({ k: "num", n: Number(src.slice(at, i)), at });
      continue;
    }
    if (c === "'" || c === '"') {
      i++;
      let s = "";
      for (;;) {
        if (i >= n) fail("unterminated string", at);
        const d = src[i++]!;
        if (d === c) break;
        if (d === "\n") fail("unterminated string", at);
        if (d === "\\") {
          const e = src[i++] ?? "";
          s += e === "n" ? "\n" : e === "t" ? "\t" : e;
        } else s += d;
      }
      out.push({ k: "str", s, at });
      continue;
    }
    if (isIdStart(c)) {
      while (i < n && (isIdStart(src[i]!) || isDigit(src[i]!))) i++;
      const s = src.slice(at, i);
      if (isForbiddenName(s)) fail(`"${s}" is not allowed`, at);
      out.push({ k: "id", s, at });
      continue;
    }
    const three = src.slice(i, i + 3);
    if (OPS3.includes(three)) { out.push({ k: "op", s: three.slice(0, 2), at }); i += 3; continue; }
    const two = src.slice(i, i + 2);
    if (OPS2.includes(two)) { out.push({ k: "op", s: two, at }); i += 2; continue; }
    if (OPS1.includes(c)) { out.push({ k: "op", s: c, at }); i++; continue; }
    fail(`unexpected character "${c}"`, at);
  }
  out.push({ k: "eof", at: n });
  return out;
}

// ---------------------------------------------------------------- AST

type Node =
  | { t: "num"; v: number; at: number; d: number }
  | { t: "str"; v: string; at: number; d: number }
  | { t: "bool"; v: boolean; at: number; d: number }
  | { t: "arr"; items: Node[]; at: number; d: number }
  | { t: "id"; name: string; at: number; d: number }
  | { t: "un"; op: string; a: Node; at: number; d: number }
  | { t: "bin"; op: string; a: Node; b: Node; at: number; d: number }
  | { t: "cond"; c: Node; a: Node; b: Node; at: number; d: number }
  | { t: "call"; f: Node; args: Node[]; at: number; d: number }
  | { t: "mem"; o: Node; name: string; at: number; d: number }
  | { t: "idx"; o: Node; i: Node; at: number; d: number }
  | { t: "block"; body: Stmt[]; at: number; d: number }
  | { t: "lam"; params: string[]; body: Node; at: number; d: number };
type Stmt = Node | { t: "let"; name: string; v: Node; at: number; d: number };

const KEYWORDS = new Set(["let", "const", "var", "if", "else", "true", "false"]);
const BP: Record<string, number> = Object.assign(Object.create(null) as Record<string, number>, {
  "?": 1, "||": 2, "&&": 3, "==": 4, "!=": 4, "<": 5, "<=": 5, ">": 5, ">=": 5,
  "+": 6, "-": 6, "*": 7, "/": 7, "%": 7, "(": 9, "[": 9, ".": 9,
});
const UNARY_BP = 8;

const depthOf = (...kids: { d: number }[]): number => {
  let m = 0;
  for (const k of kids) if (k.d > m) m = k.d;
  return m + 1;
};

function parse(src: string): Node {
  const toks = tokenize(src);
  let p = 0;
  let nest = 0;
  const peek = (o = 0): Tok => toks[Math.min(p + o, toks.length - 1)]!;
  const isOp = (s: string, o = 0): boolean => { const t = peek(o); return t.k === "op" && t.s === s; };
  const isKw = (s: string): boolean => { const t = peek(); return t.k === "id" && t.s === s; };
  const expect = (s: string): void => {
    const t = peek();
    if (!(t.k === "op" && t.s === s)) fail(`expected "${s}"`, t.at);
    p++;
  };
  const check = <N extends { d: number; at: number }>(node: N): N => {
    if (node.d > MAX_DEPTH) fail("expression is nested too deeply", node.at);
    return node;
  };
  const ident = (): string => {
    const t = peek();
    if (t.k !== "id" || KEYWORDS.has(t.s)) fail("expected a name", t.at);
    p++;
    return (t as { s: string }).s;
  };

  function stmts(close: string | null): Stmt[] {
    const body: Stmt[] = [];
    for (;;) {
      const t = peek();
      if (t.k === "eof") { if (close) fail(`expected "${close}"`, t.at); break; }
      if (close && isOp(close)) break;
      if (isOp(";")) { p++; continue; }
      if (isKw("let") || isKw("const") || isKw("var")) {
        p++;
        const name = ident();
        expect("=");
        const v = expr(0);
        body.push(check({ t: "let", name, v, at: t.at, d: depthOf(v) }));
        continue;
      }
      body.push(expr(0));
    }
    const last = body[body.length - 1];
    if (!last || last.t === "let") fail("the expression has no result", peek().at);
    return body;
  }

  function block(at: number, close: string | null): Node {
    const body = stmts(close);
    if (body.length === 1 && body[0]!.t !== "let") return body[0] as Node;
    return check({ t: "block", body, at, d: depthOf(...body) });
  }

  function expr(rbp: number): Node {
    if (++nest > MAX_DEPTH) fail("expression is nested too deeply", peek().at);
    let left = prefix();
    for (;;) {
      const t = peek();
      if (t.k !== "op") break;
      const bp = BP[t.s];
      if (bp === undefined || bp <= rbp) break;
      p++;
      if (t.s === "?") {
        const a = expr(0);
        expect(":");
        const b = expr(0);
        left = check({ t: "cond", c: left, a, b, at: t.at, d: depthOf(left, a, b) });
      } else if (t.s === "(") {
        const args: Node[] = [];
        while (!isOp(")")) {
          args.push(lambdaOrExpr());
          if (!isOp(")")) expect(",");
        }
        p++;
        left = check({ t: "call", f: left, args, at: t.at, d: depthOf(left, ...args) });
      } else if (t.s === "[") {
        const i = expr(0);
        expect("]");
        left = check({ t: "idx", o: left, i, at: t.at, d: depthOf(left, i) });
      } else if (t.s === ".") {
        const name = ident();
        left = check({ t: "mem", o: left, name, at: t.at, d: depthOf(left) });
      } else {
        const b = expr(bp);
        left = check({ t: "bin", op: t.s, a: left, b, at: t.at, d: depthOf(left, b) });
      }
    }
    nest--;
    return left;
  }

  function lambdaOrExpr(): Node {
    const t = peek();
    let params: string[] | null = null;
    if (t.k === "id" && isOp("=>", 1)) { params = [ident()]; }
    else if (isOp("(")) {
      // ( a , b ) =>
      let j = 1;
      const names: string[] = [];
      let ok = true;
      if (!isOp(")", j)) {
        for (;;) {
          const q = peek(j);
          if (q.k !== "id" || KEYWORDS.has(q.s)) { ok = false; break; }
          names.push(q.s);
          j++;
          if (isOp(",", j)) { j++; continue; }
          break;
        }
      }
      if (ok && isOp(")", j) && isOp("=>", j + 1)) { params = names; p += j + 1; }
    }
    if (!params) return expr(0);
    expect("=>");
    if (params.length > 3) fail("a lambda takes at most 3 parameters", t.at);
    const body = isOp("{") ? (p++, blockThen("}")) : expr(0);
    return check({ t: "lam", params, body, at: t.at, d: depthOf(body) });
  }

  function blockThen(close: string): Node {
    const at = peek().at;
    const b = block(at, close);
    expect(close);
    return b;
  }

  function prefix(): Node {
    const t = peek();
    p++;
    if (t.k === "num") return { t: "num", v: t.n, at: t.at, d: 1 };
    if (t.k === "str") return { t: "str", v: t.s, at: t.at, d: 1 };
    if (t.k === "id") {
      if (t.s === "true" || t.s === "false") return { t: "bool", v: t.s === "true", at: t.at, d: 1 };
      if (t.s === "if") {
        expect("(");
        const c = expr(0);
        expect(")");
        const a = branch();
        if (!isKw("else")) fail('an "if" expression needs an "else"', peek().at);
        p++;
        const b = branch();
        return check({ t: "cond", c, a, b, at: t.at, d: depthOf(c, a, b) });
      }
      if (KEYWORDS.has(t.s)) fail(`unexpected "${t.s}"`, t.at);
      return { t: "id", name: t.s, at: t.at, d: 1 };
    }
    if (t.k === "op") {
      if (t.s === "(") {
        const e = expr(0);
        expect(")");
        return e;
      }
      if (t.s === "[") {
        const items: Node[] = [];
        while (!isOp("]")) {
          items.push(expr(0));
          if (!isOp("]")) expect(",");
        }
        p++;
        return check({ t: "arr", items, at: t.at, d: depthOf(...items) });
      }
      if (t.s === "-" || t.s === "+" || t.s === "!") {
        const a = expr(UNARY_BP);
        return check({ t: "un", op: t.s, a, at: t.at, d: depthOf(a) });
      }
    }
    return fail(t.k === "eof" ? "unexpected end of expression" : "unexpected token", t.at);
  }

  function branch(): Node {
    if (isOp("{")) { p++; return blockThen("}"); }
    return expr(0);
  }

  const root = block(0, null);
  if (peek().k !== "eof") fail("unexpected token", peek().at);
  return root;
}

// ---------------------------------------------------------------- values

interface Obj { k: "obj"; get(name: string, at: number): Val }
interface Fn { k: "fn"; name: string; call(args: Val[], st: State, at: number): Val }
interface Lam { k: "lam"; node: Extract<Node, { t: "lam" }>; env: Env | null }
type Val = ExprValue | Obj | Fn | Lam;
interface Env { n: string; v: Val; up: Env | null }

interface State {
  ctx: ExprContext;
  steps: number;
  budget: number;
}

const isBox = (v: Val): v is Obj | Fn | Lam => typeof v === "object" && !Array.isArray(v);
const typeName = (v: Val): string =>
  Array.isArray(v) ? "vector" : isBox(v) ? (v.k === "obj" ? "object" : "function") : typeof v;

const tick = (st: State, at: number, n = 1): void => {
  st.steps += n;
  if (st.steps > st.budget) fail("evaluation step budget exceeded", at);
};

function num(v: Val, at: number, what = "argument"): number {
  if (typeof v !== "number") fail(`${what} must be a number, got ${typeName(v)}`, at);
  return v as number;
}
function numOrVec(v: Val, at: number, what = "argument"): number | number[] {
  if (typeof v === "number" || Array.isArray(v)) return v as number | number[];
  return fail(`${what} must be a number or a vector, got ${typeName(v)}`, at);
}
function vec(v: Val, at: number, what = "argument"): number[] {
  if (!Array.isArray(v)) fail(`${what} must be a vector, got ${typeName(v)}`, at);
  return v as number[];
}
function str(v: Val): string {
  if (Array.isArray(v)) return v.join(",");
  if (isBox(v)) return `[${v.k}]`;
  return String(v);
}
function truthy(v: Val): boolean {
  if (typeof v === "boolean") return v;
  if (typeof v === "number") return v !== 0 && !Number.isNaN(v);
  if (typeof v === "string" || Array.isArray(v)) return v.length > 0;
  return true;
}
function equal(a: Val, b: Val): boolean {
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => x === b[i]);
  return a === b;
}

/** Element-wise map of a number or vector. */
const each = (v: number | number[], f: (x: number) => number): number | number[] =>
  typeof v === "number" ? f(v) : v.map(f);

function arith(op: string, a: Val, b: Val, at: number): Val {
  if (op === "+" && (typeof a === "string" || typeof b === "string")) return str(a) + str(b);
  const x = numOrVec(a, at, `left side of ${op}`);
  const y = numOrVec(b, at, `right side of ${op}`);
  const f = op === "+" ? (p: number, q: number) => p + q
    : op === "-" ? (p: number, q: number) => p - q
      : op === "*" ? (p: number, q: number) => p * q
        : op === "/" ? (p: number, q: number) => p / q
          : (p: number, q: number) => p % q;
  if (typeof x === "number" && typeof y === "number") return f(x, y);
  if (typeof x === "number") return (y as number[]).map((q) => f(x, q));
  if (typeof y === "number") return x.map((q) => f(q, y));
  const additive = op === "+" || op === "-";
  const n = additive ? Math.max(x.length, y.length) : Math.min(x.length, y.length);
  const out = new Array<number>(n);
  for (let i = 0; i < n; i++) out[i] = f(x[i] ?? 0, y[i] ?? 0);
  return out;
}

function compare(op: string, a: Val, b: Val, at: number): boolean {
  if (!((typeof a === "number" && typeof b === "number") || (typeof a === "string" && typeof b === "string"))) {
    fail(`cannot compare ${typeName(a)} with ${typeName(b)}`, at);
  }
  const p = a as number | string, q = b as number | string;
  return op === "<" ? p < q : op === "<=" ? p <= q : op === ">" ? p > q : p >= q;
}

// ---------------------------------------------------------------- host objects

const hasOwn = (o: object, k: string): boolean => Object.prototype.hasOwnProperty.call(o, k);
const PROP_KEYS = new Set(["value", "keys", "expr"]);

/** Host data → a language value; plain `{ value }` props are unwrapped; functions become callable members. */
function fromHost(x: unknown, at: number, name: string): Val {
  if (typeof x === "number" || typeof x === "string" || typeof x === "boolean") return x;
  if (Array.isArray(x)) {
    if (!x.every((e) => typeof e === "number")) fail(`"${name}" is not a number vector`, at);
    return (x as number[]).slice();
  }
  if (typeof x === "function") {
    const f = x as (...a: unknown[]) => unknown;
    return {
      k: "fn", name,
      call(args, _st, cat) {
        const plain = args.map((a) => (isBox(a) ? fail(`cannot pass a ${typeName(a)} to ${name}()`, cat) : Array.isArray(a) ? a.slice() : a));
        return fromHost(f(...plain), cat, name);
      },
    };
  }
  if (x !== null && typeof x === "object") {
    const rec = x as Record<string, unknown>;
    if (hasOwn(rec, "value") && Object.keys(rec).every((k) => PROP_KEYS.has(k))) return fromHost(rec["value"], at, name);
    return record(rec, name);
  }
  return fail(`"${name}" has no usable value`, at);
}

function record(rec: Record<string, unknown>, label: string): Obj {
  return {
    k: "obj",
    get(name, at) {
      if (isForbiddenName(name) || !hasOwn(rec, name)) return fail(`${label} has no member "${name}"`, at);
      return fromHost(rec[name], at, name);
    },
  };
}

function compObj(c: NonNullable<ExprContext["thisComp"]>, fps: number): Obj {
  const layer: Fn = {
    k: "fn", name: "layer",
    call(args, _st, at) {
      const a = args[0];
      if (typeof a !== "string" && typeof a !== "number") return fail("layer() needs a name or an index", at);
      const rec = c.layer(a);
      if (!rec || typeof rec !== "object") return fail(`no layer ${JSON.stringify(a)}`, at);
      return record(rec, `layer ${JSON.stringify(a)}`);
    },
  };
  return {
    k: "obj",
    get(name, at) {
      if (name === "layer") return layer;
      if (name === "width") return num(c.width, at, "thisComp.width");
      if (name === "height") return num(c.height, at, "thisComp.height");
      if (name === "duration") return num(c.duration, at, "thisComp.duration");
      if (name === "frameDuration") return 1 / fps;
      return fail(`thisComp has no member "${name}"`, at);
    },
  };
}

// ---------------------------------------------------------------- noise (deterministic)

function hash2(a: number, b: number): number {
  let h = Math.imul((a | 0) ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul((b | 0) + 0x7f4a7c15, 0xc2b2ae35);
  h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 12; h = Math.imul(h, 0x297a2d39);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296; // [0, 1)
}
/** 1D value noise in [-1, 1], smooth, deterministic per seed. */
export function noise1(seed: number, x: number): number {
  const i = Math.floor(x);
  const f = x - i;
  const a = hash2(seed, i) * 2 - 1;
  const b = hash2(seed, i + 1) * 2 - 1;
  const s = f * f * (3 - 2 * f);
  return a + (b - a) * s;
}
const seedOf = (x: number): number => (Number.isInteger(x) ? x : Math.floor(x * 65536)) | 0;

// ---------------------------------------------------------------- builtins

type Impl = (args: Val[], st: State, at: number) => Val;
const BUILTINS = new Map<string, Fn>();
const MATH = new Map<string, Val>();
const def = (name: string, impl: Impl, math = false): void => {
  const fn: Fn = { k: "fn", name, call: impl };
  BUILTINS.set(name, fn);
  if (math) MATH.set(name, fn);
};
const arg = (args: Val[], i: number): Val | undefined => args[i];
const need = (args: Val[], i: number, at: number, name: string): Val => {
  const v = args[i];
  if (v === undefined) fail(`${name}() is missing argument ${i + 1}`, at);
  return v as Val;
};

for (const [name, f] of [
  ["sin", Math.sin], ["cos", Math.cos], ["tan", Math.tan], ["asin", Math.asin], ["acos", Math.acos],
  ["atan", Math.atan], ["abs", Math.abs], ["floor", Math.floor], ["ceil", Math.ceil], ["round", Math.round],
  ["sqrt", Math.sqrt], ["exp", Math.exp], ["log", Math.log], ["sign", Math.sign], ["trunc", Math.trunc],
] as const) {
  def(name, (a, _s, at) => each(numOrVec(need(a, 0, at, name), at), f), true);
}
def("pow", (a, _s, at) => Math.pow(num(need(a, 0, at, "pow"), at), num(need(a, 1, at, "pow"), at)), true);
def("atan2", (a, _s, at) => Math.atan2(num(need(a, 0, at, "atan2"), at), num(need(a, 1, at, "atan2"), at)), true);
const minmax = (pick: (...n: number[]) => number) => (a: Val[], _s: State, at: number): Val => {
  const list = a.length === 1 && Array.isArray(a[0]) ? a[0] : a.map((v) => num(v, at));
  if (list.length === 0) return fail("min/max need at least one number", at);
  return pick(...list);
};
def("min", minmax(Math.min), true);
def("max", minmax(Math.max), true);
const clamp01 = (x: number, lo: number, hi: number): number => (x < lo ? lo : x > hi ? hi : x);
def("clamp", (a, _s, at) => {
  const v = numOrVec(need(a, 0, at, "clamp"), at);
  const lo = numOrVec(need(a, 1, at, "clamp"), at);
  const hi = numOrVec(need(a, 2, at, "clamp"), at);
  const pick = (b: number | number[], i: number): number => (typeof b === "number" ? b : b[i] ?? 0);
  return typeof v === "number" ? clamp01(v, pick(lo, 0), pick(hi, 0)) : v.map((x, i) => clamp01(x, pick(lo, i), pick(hi, i)));
});
MATH.set("PI", Math.PI);
MATH.set("E", Math.E);

function interp(name: string, curve: (u: number) => number): Impl {
  return (a, _s, at) => {
    const t = num(need(a, 0, at, name), at);
    let t0 = 0, t1 = 1, va: Val, vb: Val;
    if (a.length >= 5) { t0 = num(a[1]!, at); t1 = num(a[2]!, at); va = a[3]!; vb = a[4]!; }
    else if (a.length === 3) { va = a[1]!; vb = a[2]!; }
    else return fail(`${name}() takes (t, v1, v2) or (t, tMin, tMax, v1, v2)`, at);
    const u = t1 === t0 ? (t >= t1 ? 1 : 0) : clamp01((t - t0) / (t1 - t0), 0, 1);
    const k = curve(u);
    const x = numOrVec(va, at), y = numOrVec(vb, at);
    return arith("+", x, arith("*", arith("-", y, x, at), k, at), at);
  };
}
const easeInCurve = (u: number): number => u * u * (2 - u);
def("linear", interp("linear", (u) => u));
def("ease", interp("ease", (u) => u * u * (3 - 2 * u)));
def("easeIn", interp("easeIn", easeInCurve));
def("easeOut", interp("easeOut", (u) => 1 - easeInCurve(1 - u)));

def("wiggle", (a, st, at) => {
  const freq = num(need(a, 0, at, "wiggle"), at);
  const amp = num(need(a, 1, at, "wiggle"), at);
  const oct = Math.max(1, Math.min(10, Math.floor(a[2] === undefined ? 1 : num(a[2], at))));
  const mult = a[3] === undefined ? 0.5 : num(a[3], at);
  const t = a[4] === undefined ? st.ctx.time : num(a[4], at);
  const base = numOrVec(st.ctx.value, at, "wiggle's property value");
  const seed = Math.imul(seedOf(st.ctx.index) + 1, 1013);
  const dim = (d: number): number => {
    let s = 0, w = amp, f = freq;
    for (let o = 0; o < oct; o++) {
      s += noise1(seed + d * 7919 + o * 104729, t * f) * w;
      w *= mult;
      f *= 2;
    }
    return s;
  };
  tick(st, at, oct);
  return typeof base === "number" ? base + dim(0) : base.map((v, d) => v + dim(d));
});
def("random", (a, st, at) => {
  const s = a[0] === undefined ? Math.floor(st.ctx.time * st.ctx.fps + 1e-6) : seedOf(num(a[0], at));
  return hash2(seedOf(st.ctx.index) * 31 + 17, s);
});
def("noise", (a, st, at) => {
  const x = numOrVec(need(a, 0, at, "noise"), at);
  const v = typeof x === "number" ? x : (x[0] ?? 0) + 31.7 * (x[1] ?? 0) + 17.3 * (x[2] ?? 0);
  return noise1(seedOf(st.ctx.index) ^ 0x5bd1e995, v);
});
const LOOP_TYPES = new Set(["cycle", "pingpong", "offset", "continue"]);
const loop = (kind: "in" | "out"): Impl => (a, st, at) => {
  const type = a[0] === undefined ? "cycle" : a[0];
  if (typeof type !== "string" || !LOOP_TYPES.has(type)) return fail(`unknown loop type ${str(type)}`, at);
  const n = a[1] === undefined ? 0 : Math.max(0, Math.floor(num(a[1], at)));
  return st.ctx.loop ? fromHost(st.ctx.loop(kind, type, n), at, `loop${kind === "in" ? "In" : "Out"}`) : st.ctx.value;
};
def("loopOut", loop("out"));
def("loopIn", loop("in"));
def("valueAtTime", (a, st, at) => {
  const t = num(need(a, 0, at, "valueAtTime"), at);
  return st.ctx.valueAtTime ? fromHost(st.ctx.valueAtTime(t), at, "valueAtTime") : st.ctx.value;
});
const len = (v: number[]): number => Math.sqrt(v.reduce((s, x) => s + x * x, 0));
def("length", (a, _s, at) => {
  const x = numOrVec(need(a, 0, at, "length"), at);
  if (a[1] === undefined) return typeof x === "number" ? Math.abs(x) : len(x);
  const d = arith("-", x, numOrVec(a[1], at), at) as number | number[];
  return typeof d === "number" ? Math.abs(d) : len(d);
});
def("normalize", (a, _s, at) => {
  const v = vec(need(a, 0, at, "normalize"), at);
  const l = len(v);
  return l === 0 ? v.map(() => 0) : v.map((x) => x / l);
});
const R2D = 180 / Math.PI;
def("lookAt", (a, _s, at) => {
  // Orientation [x, y, z] in degrees that points the z axis from `from` to `at` (z rotation 0).
  const f = vec(need(a, 0, at, "lookAt"), at), to = vec(need(a, 1, at, "lookAt"), at);
  const dx = (to[0] ?? 0) - (f[0] ?? 0), dy = (to[1] ?? 0) - (f[1] ?? 0), dz = (to[2] ?? 0) - (f[2] ?? 0);
  return [0 - Math.atan2(dy, Math.hypot(dx, dz)) * R2D, Math.atan2(dx, dz) * R2D, 0];
});
def("degreesToRadians", (a, _s, at) => each(numOrVec(need(a, 0, at, "degreesToRadians"), at), (x) => x / R2D));
def("radiansToDegrees", (a, _s, at) => each(numOrVec(need(a, 0, at, "radiansToDegrees"), at), (x) => x * R2D));

/** HSL (all 0..1) → RGB (0..1). */
export function hslToRgb01(h: number, s: number, l: number): [number, number, number] {
  h = ((h % 1) + 1) % 1;
  if (s === 0) return [l, l, l];
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const ch = (t: number): number => {
    t = ((t % 1) + 1) % 1;
    return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p;
  };
  return [ch(h + 1 / 3), ch(h), ch(h - 1 / 3)];
}
def("hsl", (a, _s, at) => {
  const [r, g, b] = hslToRgb01(num(need(a, 0, at, "hsl"), at) / 360, num(need(a, 1, at, "hsl"), at), num(need(a, 2, at, "hsl"), at));
  return [r, g, b, a[3] === undefined ? 1 : num(a[3], at)];
});
def("rgb", (a, _s, at) => [
  num(need(a, 0, at, "rgb"), at) / 255, num(need(a, 1, at, "rgb"), at) / 255, num(need(a, 2, at, "rgb"), at) / 255,
  a[3] === undefined ? 1 : num(a[3], at),
]);
def("hslToRgb", (a, _s, at) => {
  const v = vec(need(a, 0, at, "hslToRgb"), at);
  return [...hslToRgb01(v[0] ?? 0, v[1] ?? 0, v[2] ?? 0), v[3] ?? 1];
});
def("rgbToHsl", (a, _s, at) => {
  const v = vec(need(a, 0, at, "rgbToHsl"), at);
  const r = v[0] ?? 0, g = v[1] ?? 0, b = v[2] ?? 0;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  let h = 0, s = 0;
  if (d !== 0) {
    s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h /= 6;
  }
  return [h, s, l, v[3] ?? 1];
});
def("fixed", (a, _s, at) => num(need(a, 0, at, "fixed"), at).toFixed(Math.max(0, Math.min(20, Math.floor(a[1] === undefined ? 0 : num(a[1], at))))));
def("string", (a, _s, at) => str(need(a, 0, at, "string")));
def("range", (a, st, at) => {
  const n = num(need(a, 0, at, "range"), at);
  if (!(n >= 0 && n <= MAX_RANGE) || !Number.isInteger(n)) return fail(`range(n) needs an integer 0..${MAX_RANGE}`, at);
  tick(st, at, n);
  return Array.from({ length: n }, (_, i) => i);
});
def("sum", (a, st, at) => {
  const v = vec(need(a, 0, at, "sum"), at);
  tick(st, at, v.length);
  return v.reduce((s, x) => s + x, 0);
});
const lam = (v: Val | undefined, at: number, name: string): Lam => {
  if (v === undefined || !isBox(v) || v.k !== "lam") return fail(`${name}() needs a lambda like x => x * 2`, at);
  return v;
};
def("map", (a, st, at) => {
  const v = vec(need(a, 0, at, "map"), at), f = lam(a[1], at, "map");
  return v.map((x, i) => num(callLam(f, [x, i], st), f.node.at, "map result"));
});
def("filter", (a, st, at) => {
  const v = vec(need(a, 0, at, "filter"), at), f = lam(a[1], at, "filter");
  return v.filter((x, i) => truthy(callLam(f, [x, i], st)));
});
def("reduce", (a, st, at) => {
  const v = vec(need(a, 0, at, "reduce"), at), f = lam(a[1], at, "reduce");
  let acc: Val = need(a, 2, at, "reduce");
  for (let i = 0; i < v.length; i++) acc = plain(callLam(f, [acc, v[i]!, i], st), f.node.at);
  return acc;
});

// ---------------------------------------------------------------- interpreter

/** A value that may be stored (let, array, result): never a function or a lambda. */
function plain(v: Val, at: number): Val {
  if (isBox(v) && v.k !== "obj") fail(`"${(v as Fn).k === "fn" ? (v as Fn).name : "lambda"}" is a function; call it`, at);
  return v;
}

function callLam(f: Lam, args: Val[], st: State): Val {
  let env = f.env;
  f.node.params.forEach((n, i) => { env = { n, v: args[i] ?? 0, up: env }; });
  return plain(ev(f.node.body, env, st), f.node.at);
}

function lookup(name: string, env: Env | null, st: State, at: number): Val {
  for (let e = env; e; e = e.up) if (e.n === name) return e.v;
  const c = st.ctx;
  switch (name) {
    case "time": return c.time;
    case "value": return c.value;
    case "index": return c.index;
    case "fps": return c.fps;
    case "frame": return Math.floor(c.time * c.fps + 1e-6);
    case "PI": return Math.PI;
    case "Math": return { k: "obj", get: (n, a) => MATH.get(n) ?? fail(`Math has no member "${n}"`, a) };
    case "thisLayer": return c.thisLayer ? record(c.thisLayer, "thisLayer") : fail("thisLayer is not available here", at);
    case "thisComp": return c.thisComp ? compObj(c.thisComp, c.fps) : fail("thisComp is not available here", at);
  }
  return BUILTINS.get(name) ?? fail(`unknown name "${name}"`, at);
}

function ev(node: Node | Stmt, env: Env | null, st: State): Val {
  tick(st, node.at);
  switch (node.t) {
    case "num": case "str": case "bool": return node.v;
    case "arr": return node.items.map((it) => {
      const v = ev(it, env, st);
      if (typeof v !== "number") fail(`vector items must be numbers, got ${typeName(v)}`, it.at);
      return v as number;
    });
    case "id": return lookup(node.name, env, st, node.at);
    case "un": {
      const a = plain(ev(node.a, env, st), node.a.at);
      if (node.op === "!") return !truthy(a);
      const x = numOrVec(a, node.at, `operand of ${node.op}`);
      return node.op === "-" ? each(x, (q) => -q) : x;
    }
    case "bin": {
      if (node.op === "&&" || node.op === "||") {
        const a = plain(ev(node.a, env, st), node.a.at);
        if (node.op === "&&" ? !truthy(a) : truthy(a)) return a;
        return plain(ev(node.b, env, st), node.b.at);
      }
      const a = plain(ev(node.a, env, st), node.a.at);
      const b = plain(ev(node.b, env, st), node.b.at);
      switch (node.op) {
        case "==": return equal(a, b);
        case "!=": return !equal(a, b);
        case "<": case "<=": case ">": case ">=": return compare(node.op, a, b, node.at);
        default: return arith(node.op, a, b, node.at);
      }
    }
    case "cond": return truthy(plain(ev(node.c, env, st), node.c.at)) ? ev(node.a, env, st) : ev(node.b, env, st);
    case "call": {
      const f = ev(node.f, env, st);
      if (!isBox(f) || f.k !== "fn") return fail(`${typeName(f)} is not callable`, node.at);
      const args = node.args.map((x) => (x.t === "lam" ? ({ k: "lam", node: x, env } as Lam) : plain(ev(x, env, st), x.at)));
      return f.call(args, st, node.at);
    }
    case "mem": {
      const o = ev(node.o, env, st);
      if (!isBox(o) || o.k !== "obj") return fail(`cannot read "${node.name}" of a ${typeName(o)}`, node.at);
      return o.get(node.name, node.at);
    }
    case "idx": {
      const o = plain(ev(node.o, env, st), node.o.at);
      const i = num(plain(ev(node.i, env, st), node.i.at), node.i.at, "index");
      if (!Array.isArray(o)) return fail(`cannot index a ${typeName(o)}`, node.at);
      if (!Number.isInteger(i) || i < 0 || i >= o.length) return fail(`index ${i} is out of range`, node.at);
      return o[i]!;
    }
    case "block": {
      let e = env;
      let last: Val = 0;
      for (const s of node.body) {
        if (s.t === "let") e = { n: s.name, v: plain(ev(s.v, e, st), s.v.at), up: e };
        else last = ev(s, e, st);
      }
      return last;
    }
    case "let": return fail("unexpected let", node.at);
    case "lam": return fail("a lambda can only be an argument of map, filter or reduce", node.at);
  }
}

function result(v: Val, at: number): ExprValue {
  if (typeof v === "number") { if (!Number.isFinite(v)) fail("the result is not a finite number", at); return v; }
  if (typeof v === "string" || typeof v === "boolean") return v;
  if (Array.isArray(v)) { if (!v.every(Number.isFinite)) fail("the result has a non-finite item", at); return v; }
  return fail(`the result is a ${typeName(v)}, not a value`, at);
}

let active = 0;

/** Compiles an expression; the returned function never throws (runtime errors give back `ctx.value`). */
export function compile(src: string, options?: CompileOptions): CompileResult {
  if (typeof src !== "string") return { ok: false, error: { message: "the expression must be a string", at: 0 } };
  if (src.length > MAX_SOURCE) return { ok: false, error: { message: `the expression is longer than ${MAX_SOURCE} characters`, at: MAX_SOURCE } };
  let ast: Node;
  try {
    ast = parse(src);
  } catch (e) {
    if (e instanceof ExprFail) return { ok: false, error: { message: e.message, at: e.at } };
    return { ok: false, error: { message: "the expression could not be parsed", at: 0 } };
  }
  const budget = Math.max(1, Math.min(1_000_000, Math.floor(options?.budget ?? DEFAULT_BUDGET)));
  const onError = options?.onError;
  return {
    ok: true,
    fn: (ctx) => {
      if (active > 4) {
        const err = { message: "expressions call each other too deeply", at: 0 };
        onError?.(err); ctx.onError?.(err);
        return ctx.value;
      }
      active++;
      try {
        return result(ev(ast, null, { ctx, steps: 0, budget }), ast.at);
      } catch (e) {
        const err = e instanceof ExprFail ? { message: e.message, at: e.at }
          : { message: e instanceof RangeError ? "evaluation is too deep" : `host error: ${e instanceof Error ? e.message : String(e)}`, at: 0 };
        onError?.(err);
        ctx.onError?.(err);
        return ctx.value;
      } finally {
        active--;
      }
    },
  };
}

/** For keys.ts `setExpressionEngine`. */
export const ENGINE = { compile } as const;
