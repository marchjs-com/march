// Formulas: tokenizer, parser (precedence climbing) and the reference rewriting a spreadsheet needs (fill / copy shift
// relative refs, inserting or deleting rows and columns moves every ref, a deleted target becomes #REF!).
//   tokenize("SUM(A1:B2)*2")       parse("=A1+1") → AST       shiftFormula("A1+$B$1", 1, 0) → "A2+$B$1"
import { parseRef, refText, type CellRef } from "./address.ts";

/** Error codes a cell can hold. */
export type ErrorCode = "#DIV/0!" | "#REF!" | "#NAME?" | "#VALUE!" | "#CYCLE!" | "#NUM!" | "#N/A";
/** Every error code a cell can show. */
export const ERROR_CODES: readonly ErrorCode[] = ["#DIV/0!", "#REF!", "#NAME?", "#VALUE!", "#CYCLE!", "#NUM!", "#N/A"];

export type TokenKind = "num" | "str" | "ref" | "name" | "err" | "op" | "lp" | "rp" | "sep" | "colon";
/** One token with its place in the source (`start`, `end`), so rewrites keep the rest of the text as written. */
export interface Token { kind: TokenKind; text: string; start: number; end: number }

const OPS = ["<>", "<=", ">=", "+", "-", "*", "/", "^", "&", "=", "<", ">", "%"];

/** Splits a formula (with or without the leading "=") into tokens; unknown characters become "err" tokens. */
export function tokenize(src: string): Token[] {
  const out: Token[] = [];
  let i = src.startsWith("=") ? 1 : 0;
  const push = (kind: TokenKind, start: number, end: number): void => { out.push({ kind, text: src.slice(start, end), start, end }); };
  while (i < src.length) {
    const ch = src[i] as string;
    if (/\s/.test(ch)) { i++; continue; }
    const start = i;
    if (/[0-9.]/.test(ch)) {
      const m = /^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/i.exec(src.slice(i));
      const len = m?.[0].length || 1;
      push("num", start, (i += len));
      continue;
    }
    if (ch === "\"") {
      i++;
      while (i < src.length && !(src[i] === "\"" && src[i + 1] !== "\"")) i += src[i] === "\"" ? 2 : 1;
      push("str", start, (i = Math.min(src.length, i + 1)));
      continue;
    }
    if (ch === "#") {
      const code = ERROR_CODES.find((c) => src.slice(i, i + c.length).toUpperCase() === c);
      push("err", start, (i += code ? code.length : 1));
      continue;
    }
    const word = /^\$?[A-Za-z_][A-Za-z0-9_.]*\$?\d*/.exec(src.slice(i));
    if (word) {
      const w = word[0];
      i += w.length;
      // a reference is letters + digits not followed by "(" (LOG10( is a function)
      push(parseRef(w) && src[i] !== "(" ? "ref" : "name", start, i);
      continue;
    }
    if (ch === "(") { push("lp", start, ++i); continue; }
    if (ch === ")") { push("rp", start, ++i); continue; }
    if (ch === "," || ch === ";") { push("sep", start, ++i); continue; }
    if (ch === ":") { push("colon", start, ++i); continue; }
    const op = OPS.find((o) => src.startsWith(o, i));
    if (op) { push("op", start, (i += op.length)); continue; }
    push("err", start, ++i);
  }
  return out;
}

/** Formula syntax tree. */
export type Node =
  | { k: "num"; v: number }
  | { k: "str"; v: string }
  | { k: "bool"; v: boolean }
  | { k: "err"; v: ErrorCode }
  | { k: "ref"; ref: CellRef }
  | { k: "range"; a: CellRef; b: CellRef }
  | { k: "call"; name: string; args: Node[] }
  | { k: "un"; op: string; x: Node }
  | { k: "pct"; x: Node }
  | { k: "bin"; op: string; a: Node; b: Node };

const LEVELS: readonly (readonly string[])[] = [["=", "<>", "<", ">", "<=", ">="], ["&"], ["+", "-"], ["*", "/"], ["^"]];

/** Parses a formula into a tree. Syntax errors give an `err` node (#NAME? for unknown words, #VALUE! otherwise). */
export function parse(src: string): Node {
  const toks = tokenize(src);
  let p = 0;
  const peek = (): Token | undefined => toks[p];
  const fail = (code: ErrorCode = "#VALUE!"): never => { throw new ParseError(code); };
  const level = (n: number): Node => {
    if (n >= LEVELS.length) return unary();
    let left = level(n + 1);
    for (let t = peek(); t?.kind === "op" && (LEVELS[n] as readonly string[]).includes(t.text); t = peek()) {
      p++;
      left = { k: "bin", op: t.text, a: left, b: level(n + 1) };
    }
    return left;
  };
  const unary = (): Node => {
    const t = peek();
    if (t?.kind === "op" && (t.text === "-" || t.text === "+")) { p++; return { k: "un", op: t.text, x: unary() }; }
    let x = primary();
    while (peek()?.kind === "op" && peek()?.text === "%") { p++; x = { k: "pct", x }; }
    return x;
  };
  const primary = (): Node => {
    const t = toks[p++];
    if (!t) return fail();
    switch (t.kind) {
      case "num": { const v = Number(t.text); return Number.isFinite(v) ? { k: "num", v } : fail(); }
      case "str": return { k: "str", v: t.text.slice(1, t.text.endsWith("\"") && t.text.length > 1 ? -1 : undefined).replace(/""/g, "\"") };
      case "err": return ERROR_CODES.includes(t.text.toUpperCase() as ErrorCode) ? { k: "err", v: t.text.toUpperCase() as ErrorCode } : fail();
      case "ref": {
        const a = parseRef(t.text) as CellRef;
        if (peek()?.kind === "colon") {
          p++;
          const u = toks[p++];
          const b = u?.kind === "ref" ? parseRef(u.text) : null;
          return b ? { k: "range", a, b } : fail("#REF!");
        }
        return { k: "ref", ref: a };
      }
      case "name": {
        const name = t.text.toUpperCase();
        if (peek()?.kind !== "lp") {
          if (name === "TRUE" || name === "FALSE") return { k: "bool", v: name === "TRUE" };
          return fail("#NAME?");
        }
        p++;
        const args: Node[] = [];
        if (peek()?.kind !== "rp") {
          for (;;) {
            args.push(peek()?.kind === "sep" || peek()?.kind === "rp" ? { k: "str", v: "" } : level(0));
            if (peek()?.kind === "sep") { p++; continue; }
            break;
          }
        }
        if (toks[p++]?.kind !== "rp") fail();
        return { k: "call", name, args };
      }
      case "lp": {
        const x = level(0);
        if (toks[p++]?.kind !== "rp") fail();
        return x;
      }
      default: return fail();
    }
  };
  try {
    const node = level(0);
    if (p < toks.length) fail();
    return node;
  } catch (e) {
    if (e instanceof ParseError) return { k: "err", v: e.code };
    throw e;
  }
}
class ParseError { code: ErrorCode; constructor(code: ErrorCode) { this.code = code; } }

/** Every cell reference and range a tree reads. */
export function refsOf(node: Node, out: { cells: CellRef[]; ranges: [CellRef, CellRef][] } = { cells: [], ranges: [] }): { cells: CellRef[]; ranges: [CellRef, CellRef][] } {
  switch (node.k) {
    case "ref": out.cells.push(node.ref); break;
    case "range": out.ranges.push([node.a, node.b]); break;
    case "call": for (const a of node.args) refsOf(a, out); break;
    case "un": case "pct": refsOf(node.x, out); break;
    case "bin": refsOf(node.a, out); refsOf(node.b, out); break;
    default: break;
  }
  return out;
}

// ------------------------------------------------------------------ rewriting references

/** Rewrites every reference token: `fn` returns the new ref, or null for #REF!. Ranges come as a pair. */
function rewrite(src: string, one: (x: CellRef) => CellRef | null, two: (a: CellRef, b: CellRef) => [CellRef, CellRef] | null): string {
  const toks = tokenize(src);
  let out = "", last = 0;
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i] as Token;
    if (t.kind !== "ref") continue;
    const colon = toks[i + 1], u = toks[i + 2];
    if (colon?.kind === "colon" && u?.kind === "ref") {
      const r = two(parseRef(t.text) as CellRef, parseRef(u.text) as CellRef);
      out += src.slice(last, t.start) + (r ? `${refText(r[0])}:${refText(r[1])}` : "#REF!");
      last = u.end;
      i += 2;
      continue;
    }
    const r = one(parseRef(t.text) as CellRef);
    out += src.slice(last, t.start) + (r ? refText(r) : "#REF!");
    last = t.end;
  }
  return out + src.slice(last);
}

/** Moves the relative parts of every reference by (dr, dc), as copying or filling a formula does. Refs pushed off the sheet become #REF!. */
export function shiftFormula(src: string, dr: number, dc: number): string {
  const move = (x: CellRef): CellRef | null => {
    const r = x.absRow ? x.r : x.r + dr, c = x.absCol ? x.c : x.c + dc;
    return r < 0 || c < 0 ? null : { ...x, r, c };
  };
  return rewrite(src, move, (a, b) => { const p = move(a), q = move(b); return p && q ? [p, q] : null; });
}

/**
 * Rows or columns inserted (`count` > 0) or deleted (`count` < 0) at index `at`: every reference after them moves
 * (absolute ones too), a reference to a deleted cell becomes #REF!, a range shrinks or grows.
 */
export function moveRefs(src: string, axis: "row" | "col", at: number, count: number): string {
  const get = (x: CellRef): number => (axis === "row" ? x.r : x.c);
  const put = (x: CellRef, v: number): CellRef => (axis === "row" ? { ...x, r: v } : { ...x, c: v });
  if (count > 0) {
    const move = (x: CellRef): CellRef => (get(x) >= at ? put(x, get(x) + count) : x);
    // a range grows when the insertion is inside it (its end moves, its start stays)
    return rewrite(src, move, (a, b) => [move(a), move(b)]);
  }
  const n = -count, end = at + n;
  const one = (x: CellRef): CellRef | null => { const v = get(x); return v >= at && v < end ? null : v >= end ? put(x, v - n) : x; };
  return rewrite(src, one, (a, b) => {
    const first = get(a) <= get(b) ? a : b, second = first === a ? b : a;
    let lo = get(first), hi = get(second);
    lo = lo >= end ? lo - n : lo >= at ? at : lo;
    hi = hi >= end ? hi - n : hi >= at ? at - 1 : hi;
    if (hi < lo) return null;
    return first === a ? [put(a, lo), put(b, hi)] : [put(a, hi), put(b, lo)];
  });
}
