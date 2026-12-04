// The calculation engine: evaluates formulas, keeps a dependency graph (who reads whom, ranges included) and recalculates
// only what a change reaches, in dependency order. A loop of references gives #CYCLE! in every cell of the loop.
//   const e = createEngine({ functions })
//   e.load({ A1: { v: 2 }, A2: { f: "A1*3" } })   e.set("A1", { v: 5 }) → Set { "A1", "A2" }   e.value("A2") → 15
import { addr, parseRef, inRect, type Rect } from "./address.ts";
import { parse, refsOf, type Node } from "./formula.ts";
import { DEFAULT_FUNCTIONS, asRange, err, isError, isRange, toNumber, toText, type Arg, type Scalar, type SheetFunction } from "./functions.ts";

/** What a cell was given: a value `v`, or a formula `f` (with or without the leading "="). */
export interface CellInput { v?: Scalar | undefined; f?: string | undefined }

export interface EngineOptions {
  /** Functions by upper-case name, on top of the built-in ones. */
  functions?: Readonly<Record<string, SheetFunction>> | undefined;
  /** The clock of TODAY() (default: now). */
  now?: (() => Date) | undefined;
  /** Locale of UPPER / LOWER and text comparison (default: the runtime's). */
  locale?: (() => string | undefined) | undefined;
}

export interface SheetEngine {
  /** Replaces every cell; returns the addresses whose value changed. */
  load(cells: Readonly<Record<string, CellInput | null | undefined>>): Set<string>;
  /** Changes one cell (null clears it); returns the addresses whose value changed, the cell itself included. */
  set(address: string, input: CellInput | null): Set<string>;
  /** Changes several cells at once (one recalculation); returns the addresses whose value changed. */
  setMany(entries: Iterable<readonly [string, CellInput | null]>): Set<string>;
  /** The calculated value of a cell (null when empty). */
  value(address: string): Scalar;
  /** The formula of a cell, without "=", or undefined. */
  formula(address: string): string | undefined;
  /** Every address that has an input. */
  addresses(): string[];
  /** The cells a formula cell reads directly (ranges as "A1:B2"). */
  precedents(address: string): string[];
  /** Recalculates every formula (TODAY, new functions); returns the changed addresses. */
  recalc(): Set<string>;
  /** Replaces the extra functions and recalculates. */
  setFunctions(functions: Readonly<Record<string, SheetFunction>> | undefined): Set<string>;
}

const BIG_RANGE = 10000;
const DIRTY = 1, BUSY = 2, DONE = 3;

/** A new, empty calculation engine. */
export function createEngine(o: EngineOptions = {}): SheetEngine {
  let fns: Record<string, SheetFunction> = { ...DEFAULT_FUNCTIONS, ...upper(o.functions) };
  const inputs = new Map<string, CellInput>();
  const asts = new Map<string, Node>();
  const values = new Map<string, Scalar>();
  const readers = new Map<string, Set<string>>(); // cell → formulas reading it directly
  const reads = new Map<string, string[]>(); // formula → cells it reads directly
  const ranges = new Map<string, Rect[]>(); // formula → ranges it reads
  const state = new Map<string, number>();
  const stack: string[] = [];
  const cyc = new Set<string>();
  const ctx = { now: o.now ?? ((): Date => new Date()), get locale(): string | undefined { return o.locale?.(); } };

  const unlink = (a: string): void => {
    for (const p of reads.get(a) ?? []) readers.get(p)?.delete(a);
    reads.delete(a); ranges.delete(a); asts.delete(a);
  };
  const link = (a: string, input: CellInput): void => {
    const f = input.f?.replace(/^=/, "").trim();
    if (!f) return;
    const ast = parse(f);
    asts.set(a, ast);
    const r = refsOf(ast);
    const cells = r.cells.map((x) => addr(x.r, x.c));
    reads.set(a, cells);
    for (const p of cells) { let s = readers.get(p); if (!s) readers.set(p, (s = new Set())); s.add(a); }
    if (r.ranges.length) ranges.set(a, r.ranges.map(([p, q]) => ({ r1: Math.min(p.r, q.r), c1: Math.min(p.c, q.c), r2: Math.max(p.r, q.r), c2: Math.max(p.c, q.c) })));
  };
  const store = (a: string, input: CellInput | null): void => {
    unlink(a);
    const empty = !input || ((input.v === null || input.v === undefined || input.v === "") && !input.f?.replace(/^=/, "").trim());
    if (empty) { inputs.delete(a); return; }
    inputs.set(a, input);
    link(a, input);
  };
  const readersOf = (a: string): string[] => {
    const out = [...(readers.get(a) ?? [])];
    if (ranges.size) {
      const p = parseRef(a);
      if (p) for (const [f, list] of ranges) if (list.some((x) => inRect(x, p.r, p.c))) out.push(f);
    }
    return out;
  };

  // ------------------------------------------------------------------ evaluation
  const compute = (a: string): Scalar => {
    const st = state.get(a);
    if (st === undefined || st === DONE) return values.get(a) ?? null;
    if (st === BUSY) { for (const x of stack.slice(stack.indexOf(a))) cyc.add(x); return err("#CYCLE!"); }
    state.set(a, BUSY);
    stack.push(a);
    let v: Scalar;
    const ast = asts.get(a);
    if (ast) {
      let r: Arg;
      try { r = evalNode(ast); } catch { r = err("#VALUE!"); }
      v = isRange(r) ? r[0] ?? null : r;
      if (v === null) v = 0;
      if (typeof v === "number" && !Number.isFinite(v)) v = err("#NUM!");
    } else v = inputs.get(a)?.v ?? null;
    stack.pop();
    if (cyc.has(a)) v = err("#CYCLE!");
    state.set(a, DONE);
    if (v === null) values.delete(a); else values.set(a, v);
    return v;
  };
  const scalar = (x: Arg): Scalar => (isRange(x) ? (x.length === 1 ? x[0] ?? null : err("#VALUE!")) : x);
  const evalNode = (n: Node): Arg => {
    switch (n.k) {
      case "num": case "str": case "bool": return n.v;
      case "err": return err(n.v);
      case "ref": return compute(addr(n.ref.r, n.ref.c));
      case "range": {
        const x: Rect = { r1: Math.min(n.a.r, n.b.r), c1: Math.min(n.a.c, n.b.c), r2: Math.max(n.a.r, n.b.r), c2: Math.max(n.a.c, n.b.c) };
        const out: Scalar[] = [];
        if ((x.r2 - x.r1 + 1) * (x.c2 - x.c1 + 1) <= BIG_RANGE) {
          for (let r = x.r1; r <= x.r2; r++) for (let c = x.c1; c <= x.c2; c++) out.push(compute(addr(r, c)));
        } else {
          for (const a of inputs.keys()) { const p = parseRef(a); if (p && inRect(x, p.r, p.c)) out.push(compute(a)); }
        }
        return asRange(out);
      }
      case "call": {
        const fn = fns[n.name];
        if (!fn) return err("#NAME?");
        const v = fn(n.args.map(evalNode), ctx);
        return v === undefined ? null : v;
      }
      case "un": {
        const x = toNumber(scalar(evalNode(n.x)));
        return isError(x) ? x : n.op === "-" ? -x : x;
      }
      case "pct": {
        const x = toNumber(scalar(evalNode(n.x)));
        return isError(x) ? x : x / 100;
      }
      case "bin": {
        const a = scalar(evalNode(n.a)), b = scalar(evalNode(n.b));
        if (isError(a)) return a;
        if (isError(b)) return b;
        if (n.op === "&") { const s = toText(a), t = toText(b); return isError(s) ? s : isError(t) ? t : s + t; }
        if (["=", "<>", "<", ">", "<=", ">="].includes(n.op)) {
          const c = compare(a, b, ctx.locale);
          return n.op === "=" ? c === 0 : n.op === "<>" ? c !== 0 : n.op === "<" ? c < 0 : n.op === ">" ? c > 0 : n.op === "<=" ? c <= 0 : c >= 0;
        }
        const x = toNumber(a), y = toNumber(b);
        if (isError(x)) return x;
        if (isError(y)) return y;
        switch (n.op) {
          case "+": return x + y;
          case "-": return x - y;
          case "*": return x * y;
          case "/": return y === 0 ? err("#DIV/0!") : x / y;
          case "^": return x ** y;
          default: return err("#VALUE!");
        }
      }
    }
  };

  // ------------------------------------------------------------------ recalculation
  const recalcFrom = (starts: Iterable<string>): Set<string> => {
    const dirty = new Set<string>(), queue = [...starts];
    while (queue.length) {
      const a = queue.pop() as string;
      if (dirty.has(a)) continue;
      dirty.add(a);
      for (const r of readersOf(a)) if (!dirty.has(r)) queue.push(r);
    }
    const before = new Map<string, Scalar>();
    for (const a of dirty) { before.set(a, values.get(a) ?? null); state.set(a, DIRTY); }
    cyc.clear();
    for (const a of dirty) compute(a);
    state.clear();
    const changed = new Set<string>();
    for (const a of dirty) if (!Object.is(before.get(a), values.get(a) ?? null)) changed.add(a);
    return changed;
  };

  const engine: SheetEngine = {
    load(cells) {
      const old = [...values.keys()];
      for (const a of [...inputs.keys()]) unlink(a);
      inputs.clear();
      for (const [k, v] of Object.entries(cells)) if (v) store(k.toUpperCase(), v);
      return recalcFrom(new Set([...old, ...inputs.keys()]));
    },
    set: (a, input) => engine.setMany([[a, input]]),
    setMany(entries) {
      const touched: string[] = [];
      for (const [a, input] of entries) { const k = a.toUpperCase(); store(k, input); touched.push(k); }
      return recalcFrom(touched);
    },
    value: (a) => values.get(a.toUpperCase()) ?? null,
    formula: (a) => { const f = inputs.get(a.toUpperCase())?.f?.replace(/^=/, "").trim(); return f || undefined; },
    addresses: () => [...inputs.keys()],
    precedents: (a) => {
      const k = a.toUpperCase();
      return [...(reads.get(k) ?? []), ...(ranges.get(k) ?? []).map((x) => `${addr(x.r1, x.c1)}:${addr(x.r2, x.c2)}`)];
    },
    recalc: () => recalcFrom([...asts.keys()]),
    setFunctions(f) { fns = { ...DEFAULT_FUNCTIONS, ...upper(f) }; return engine.recalc(); },
  };
  return engine;
}

const upper = (f: Readonly<Record<string, SheetFunction>> | undefined): Record<string, SheetFunction> =>
  Object.fromEntries(Object.entries(f ?? {}).map(([k, v]) => [k.toUpperCase(), v]));

const rank = (v: Scalar): number => (typeof v === "number" || v === null ? 0 : typeof v === "string" ? 1 : 2);
/** Spreadsheet ordering: numbers < text < booleans; text without case; empty equals 0 or "". */
export function compare(a: Scalar, b: Scalar, locale?: string): number {
  if (a === null) a = typeof b === "string" ? "" : typeof b === "boolean" ? false : 0;
  if (b === null) b = typeof a === "string" ? "" : typeof a === "boolean" ? false : 0;
  const ra = rank(a), rb = rank(b);
  if (ra !== rb) return ra - rb;
  if (typeof a === "string" && typeof b === "string") return a.localeCompare(b, locale, { sensitivity: "base" });
  const x = Number(a), y = Number(b);
  return x < y ? -1 : x > y ? 1 : 0;
}
