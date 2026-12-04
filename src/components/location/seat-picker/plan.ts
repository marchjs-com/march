// SeatPicker's plan model (documented JSON) and the helpers that build rows, arcs and tables from compact specs.
// Plain data, no DOM: a plan can come from a server as JSON, or be built with seatRow / seatRows / seatTable.
// Units are the plan's own (any scale); y grows downward, the stage usually sits at the top.
import type { ColorToken } from "../../../theme/colors.ts";

/** Availability of a seat. @tr Koltuğun durumu. */
export type SeatStatus = "available" | "taken" | "held" | "blocked";
/** What kind of seat: a standard one, a wheelchair place or the companion seat next to it. */
export type SeatKind = "standard" | "accessible" | "companion";

/** A price category (zone): name, price and colour token. */
export interface SeatCategory {
  id: string;
  name: string;
  /** Price of one seat in this category (in `currency`). */
  price: number;
  /** Theme colour token of its seats (default cat-1, cat-2… in order). */
  color?: ColorToken | undefined;
}

/** One seat (a chair at a table too). */
export interface Seat {
  /** Unique id in the plan (the value holds these). */
  id: string;
  /** Seat number or name shown and spoken ("12"). */
  label: string;
  x: number;
  y: number;
  /** Category id; default the row's, table's or section's. */
  category?: string | undefined;
  /** Own price instead of the category's. */
  price?: number | undefined;
  /** Availability from the plan (the `status` prop overrides it). Default "available". */
  status?: SeatStatus | undefined;
  kind?: SeatKind | undefined;
  /** Position in its row counting aisle gaps (adjacency for the gap rule and minTogether). Set by the helpers. */
  slot?: number | undefined;
}

/** A row of seats. */
export interface SeatRow {
  /** Row name ("C"). */
  label: string;
  seats: Seat[];
  category?: string | undefined;
}

/** A table with chairs: book single chairs, or only the whole table (`whole`). */
export interface SeatTable {
  id: string;
  label: string;
  shape: "round" | "rect";
  x: number;
  y: number;
  /** Radius of a round table, or half width / half height of a rectangle. */
  r?: number | undefined;
  w?: number | undefined;
  h?: number | undefined;
  /** The chairs (seats) around it. */
  seats: Seat[];
  category?: string | undefined;
  /** Only the whole table can be booked: a press on any chair takes (or frees) every free chair. */
  whole?: boolean | undefined;
}

/** A section (zone) of the plan: rows and / or tables. */
export interface SeatSection {
  id: string;
  name: string;
  category?: string | undefined;
  rows?: SeatRow[] | undefined;
  tables?: SeatTable[] | undefined;
}

/** A drawn shape that is not a seat: stage, screen, exit, bar, a free area or a text. */
export interface PlanShape {
  kind: "stage" | "screen" | "exit" | "bar" | "area" | "label";
  x: number;
  y: number;
  w?: number | undefined;
  h?: number | undefined;
  /** Text on it. */
  label?: string | undefined;
  /** "rect" (default), "round" (ellipse) or "arc" (a stage with a curved front). */
  shape?: "rect" | "round" | "arc" | undefined;
}

/** The whole plan. */
export interface SeatPlan {
  categories: SeatCategory[];
  sections: SeatSection[];
  shapes?: PlanShape[] | undefined;
  /** Optional drawing box; default the bounds of everything with a margin. */
  bounds?: { x: number; y: number; w: number; h: number } | undefined;
}

// ------------------------------------------------------------------ helpers

/** A row from a compact spec: count, spacing, aisle gaps, missing seats, an arc. */
export interface RowSpec {
  /** Row name ("A"). */
  label: string;
  /** Number of seats. */
  count: number;
  /** Middle of the row (x) and its baseline (y). */
  x: number;
  y: number;
  /** Distance between seat centres (default 30). */
  spacing?: number | undefined;
  /** Arc radius: the row bends around a centre `curve` units above it (toward the stage); 0 / absent = straight. */
  curve?: number | undefined;
  /** First seat number (default 1). */
  start?: number | undefined;
  /** Numbering direction: "ltr" (default, 1 on the left) or "rtl". */
  numbering?: "ltr" | "rtl" | undefined;
  /** Seat numbers after which an aisle opens (one empty slot each; `aisle` slots wide). */
  gaps?: readonly number[] | undefined;
  /** Width of an aisle in slots (default 1). */
  aisle?: number | undefined;
  /** Seat numbers that do not exist (a pillar): their slot stays empty. */
  skip?: readonly number[] | undefined;
  /** Id prefix (default `${label}-`). */
  id?: string | undefined;
  category?: string | undefined;
  /** Wheelchair places / companion seats by seat number. */
  accessible?: readonly number[] | undefined;
  companion?: readonly number[] | undefined;
  /** Plan status by seat number (sold, held, blocked). */
  status?: Readonly<Record<number, SeatStatus>> | undefined;
}

const round = (v: number): number => Math.round(v * 100) / 100;

/** Build one row: `seatRow({ label: "C", count: 14, x: 400, y: 260, gaps: [7], curve: 600 })`. */
export function seatRow(spec: RowSpec): SeatRow {
  const sp = spec.spacing ?? 30, aisle = spec.aisle ?? 1, start = spec.start ?? 1;
  const gaps = new Set(spec.gaps ?? []), skip = new Set(spec.skip ?? []);
  // slot of each seat number, counting aisle slots
  const slots: number[] = [];
  let slot = 0;
  for (let i = 0; i < spec.count; i++) { slots.push(slot); slot++; if (gaps.has(start + i)) slot += aisle; }
  const total = slot - 1;
  const R = spec.curve ?? 0;
  const pos = (s: number): { x: number; y: number } => {
    const off = (s - total / 2) * sp;
    if (!R) return { x: spec.x + off, y: spec.y };
    const a = off / R; // arc length → angle
    return { x: spec.x + R * Math.sin(a), y: spec.y - R + R * Math.cos(a) };
  };
  const seats: Seat[] = [];
  const acc = new Set(spec.accessible ?? []), comp = new Set(spec.companion ?? []);
  for (let i = 0; i < spec.count; i++) {
    const n = start + i;
    if (skip.has(n)) continue;
    const s = spec.numbering === "rtl" ? total - slots[i]! : slots[i]!;
    const p = pos(s);
    const seat: Seat = { id: `${spec.id ?? `${spec.label}-`}${n}`, label: String(n), x: round(p.x), y: round(p.y), slot: slots[i]! };
    if (acc.has(n)) seat.kind = "accessible"; else if (comp.has(n)) seat.kind = "companion";
    const st = spec.status?.[n];
    if (st) seat.status = st;
    seats.push(seat);
  }
  if (spec.numbering === "rtl") seats.sort((a, b) => a.x - b.x);
  return { label: spec.label, seats, category: spec.category };
}

/** Several rows behind each other: `seatRows({ labels: "ABCDEF", x: 400, y: 200, rowGap: 34, count: (i) => 16 + i, curve: 520 })`. */
export interface RowsSpec extends Omit<RowSpec, "label" | "count" | "y" | "curve" | "accessible" | "companion" | "status"> {
  /** Row names: a string of letters ("ABCD") or a list. */
  labels: string | readonly string[];
  /** Seats per row: one number, a list, or `(rowIndex) => n`. */
  count: number | readonly number[] | ((i: number) => number);
  /** Baseline of the first row. */
  y: number;
  /** Distance between rows (default 34). */
  rowGap?: number | undefined;
  /** Arc radius of the first row; the next rows share its centre (concentric). */
  curve?: number | undefined;
  /** Wheelchair places / companion seats per row name: `{ A: [1, 2] }`. */
  accessible?: Readonly<Record<string, readonly number[]>> | undefined;
  companion?: Readonly<Record<string, readonly number[]>> | undefined;
  status?: Readonly<Record<string, Readonly<Record<number, SeatStatus>>>> | undefined;
}

/** Several rows behind each other from one spec: names, seats per row, gap and a shared curve centre. */
export function seatRows(spec: RowsSpec): SeatRow[] {
  const names = typeof spec.labels === "string" ? [...spec.labels] : [...spec.labels];
  const gap = spec.rowGap ?? 34;
  return names.map((label, i) => {
    const count = typeof spec.count === "function" ? spec.count(i) : typeof spec.count === "number" ? spec.count : spec.count[i] ?? spec.count[spec.count.length - 1] ?? 0;
    const { labels: _l, count: _c, rowGap: _g, accessible, companion, status, ...rest } = spec;
    void _l; void _c; void _g;
    return seatRow({
      ...rest, label, count, y: spec.y + i * gap,
      curve: spec.curve ? spec.curve + i * gap : undefined,
      id: spec.id ? `${spec.id}${label}-` : undefined,
      accessible: accessible?.[label], companion: companion?.[label], status: status?.[label],
    });
  });
}

/** A table from a compact spec: `seatTable({ id: "t4", label: "4", x: 300, y: 200, chairs: 6 })`. */
export interface TableSpec {
  id: string;
  label: string;
  x: number;
  y: number;
  /** Number of chairs. */
  chairs: number;
  /** "round" (default) or "rect". */
  shape?: "round" | "rect" | undefined;
  /** Radius of a round table (default 10 + 4 per chair, at least 22). */
  r?: number | undefined;
  /** Half width / half height of a rectangle (default fits the chairs). */
  w?: number | undefined;
  h?: number | undefined;
  category?: string | undefined;
  whole?: boolean | undefined;
  /** Plan status by chair number. */
  status?: Readonly<Record<number, SeatStatus>> | undefined;
  accessible?: readonly number[] | undefined;
}

/** A round or rectangular table with its chairs placed around it (numbered clockwise from the top). */
export function seatTable(spec: TableSpec): SeatTable {
  const n = spec.chairs, shape = spec.shape ?? "round";
  const seats: Seat[] = [];
  const mk = (i: number, x: number, y: number): void => {
    const seat: Seat = { id: `${spec.id}-${i + 1}`, label: String(i + 1), x: round(x), y: round(y), slot: i };
    const st = spec.status?.[i + 1];
    if (st) seat.status = st;
    if (spec.accessible?.includes(i + 1)) seat.kind = "accessible";
    seats.push(seat);
  };
  if (shape === "round") {
    const r = spec.r ?? Math.max(22, 10 + 4 * n);
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 - Math.PI / 2; mk(i, spec.x + (r + 16) * Math.cos(a), spec.y + (r + 16) * Math.sin(a)); }
    return { id: spec.id, label: spec.label, shape, x: spec.x, y: spec.y, r, seats, category: spec.category, whole: spec.whole };
  }
  // a rectangle: chairs along the two long sides (clockwise from the top left), one at each end when odd
  const ends = n % 2, side = (n - ends) / 2;
  const w = spec.w ?? Math.max(24, side * 15), h = spec.h ?? 18;
  const step = (2 * w) / Math.max(1, side);
  let i = 0;
  for (let k = 0; k < side; k++) mk(i++, spec.x - w + step * (k + 0.5), spec.y - h - 16);
  if (ends) mk(i++, spec.x + w + 16, spec.y);
  for (let k = side - 1; k >= 0; k--) mk(i++, spec.x - w + step * (k + 0.5), spec.y + h + 16);
  return { id: spec.id, label: spec.label, shape, x: spec.x, y: spec.y, w, h, seats, category: spec.category, whole: spec.whole };
}

/** Every seat of a plan in order (sections → rows → tables). */
export function planSeats(plan: SeatPlan): Seat[] {
  const out: Seat[] = [];
  for (const s of plan.sections) {
    for (const r of s.rows ?? []) out.push(...r.seats);
    for (const t of s.tables ?? []) out.push(...t.seats);
  }
  return out;
}

/** The box around a set of points / shapes. */
export interface Box { x: number; y: number; w: number; h: number }
/** The box around points, seats or tables (their width, height or radius counted), grown by `pad`. */
export function boxOf(points: Iterable<{ x: number; y: number; w?: number | undefined; h?: number | undefined; r?: number | undefined }>, pad = 0): Box {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of points) {
    const hw = p.r ?? (p.w ?? 0) / 2, hh = p.r ?? (p.h ?? 0) / 2;
    x0 = Math.min(x0, p.x - hw); y0 = Math.min(y0, p.y - hh); x1 = Math.max(x1, p.x + hw); y1 = Math.max(y1, p.y + hh);
  }
  if (x0 === Infinity) return { x: 0, y: 0, w: 100, h: 100 };
  return { x: x0 - pad, y: y0 - pad, w: x1 - x0 + pad * 2, h: y1 - y0 + pad * 2 };
}

/** The drawing box of a plan: its `bounds`, else everything (seats, tables, shapes) with a margin. */
export function planBounds(plan: SeatPlan, pad = 30): Box {
  if (plan.bounds) return plan.bounds;
  const pts: { x: number; y: number; w?: number; h?: number; r?: number }[] = planSeats(plan).map((s) => ({ x: s.x, y: s.y, r: 12 }));
  for (const sh of plan.shapes ?? []) pts.push({ x: sh.x, y: sh.y, w: sh.w ?? 0, h: sh.h ?? 0 });
  return boxOf(pts, pad);
}
