// A1 addresses: column letters ⇄ indexes, "B3" ⇄ { r, c }, "$A$1" absolute parts, rectangles ("A1:B5").
// Rows and columns are 0-based inside the engine; addresses are what people read (A1 = row 0, column 0).

/** A cell position (0-based). */
export interface CellPos { r: number; c: number }
/** A parsed reference: position plus which parts are absolute ($). */
export interface CellRef extends CellPos { absRow: boolean; absCol: boolean }
/** A rectangle of cells, inclusive on both ends, normalised (r1 <= r2, c1 <= c2). */
export interface Rect { r1: number; c1: number; r2: number; c2: number }

/** 0 → "A", 25 → "Z", 26 → "AA". */
export function colName(c: number): string {
  let s = "", n = Math.max(0, Math.floor(c)) + 1;
  while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); }
  return s;
}

/** "A" → 0, "AA" → 26 (case-insensitive); -1 for anything else. */
export function colIndex(name: string): number {
  if (!/^[A-Za-z]+$/.test(name)) return -1;
  let n = 0;
  for (const ch of name.toUpperCase()) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

/** The address of a cell: `addr(2, 1)` → "B3". */
export const addr = (r: number, c: number): string => `${colName(c)}${r + 1}`;

const REF = /^(\$?)([A-Za-z]{1,3})(\$?)(\d{1,7})$/;

/** "B3" / "$B$3" → { r: 2, c: 1, absRow, absCol }; null when it is not a reference. */
export function parseRef(text: string): CellRef | null {
  const m = REF.exec(text.trim());
  if (!m) return null;
  const c = colIndex(m[2] as string), r = Number(m[4]) - 1;
  if (c < 0 || r < 0) return null;
  return { r, c, absCol: m[1] === "$", absRow: m[3] === "$" };
}

/** A reference written back: absolute parts keep their "$". */
export const refText = (x: CellRef): string => `${x.absCol ? "$" : ""}${colName(x.c)}${x.absRow ? "$" : ""}${x.r + 1}`;

/** "A1:B5" (or one address) → a normalised rectangle; null when not valid. */
export function parseRange(text: string): Rect | null {
  const [a, b = a] = text.split(":");
  const p = parseRef(a ?? ""), q = parseRef(b ?? "");
  return p && q ? rect(p, q) : null;
}

/** The rectangle spanned by two corners (any order). */
export const rect = (a: CellPos, b: CellPos): Rect => ({ r1: Math.min(a.r, b.r), c1: Math.min(a.c, b.c), r2: Math.max(a.r, b.r), c2: Math.max(a.c, b.c) });

/** "A1:B5" (or "A1" for one cell). */
export const rangeText = (x: Rect): string => (x.r1 === x.r2 && x.c1 === x.c2 ? addr(x.r1, x.c1) : `${addr(x.r1, x.c1)}:${addr(x.r2, x.c2)}`);

/** Whether a cell lies inside a rectangle. */
export const inRect = (x: Rect, r: number, c: number): boolean => r >= x.r1 && r <= x.r2 && c >= x.c1 && c <= x.c2;

/** Each cell of a rectangle, row by row. */
export function* cellsOf(x: Rect): Generator<CellPos> {
  for (let r = x.r1; r <= x.r2; r++) for (let c = x.c1; c <= x.c2; c++) yield { r, c };
}
