// SourceControl › history graph: lanes for a list of commits (newest first) and the SVG of one row. Each row knows its
// own lane and the lines that pass through it, so rows render independently (virtual scrolling stays possible).
import { h } from "../../../dom/h.ts";

export interface GraphRow {
  /** The commit's lane. */
  lane: number;
  /** Lines from the top edge of the row to its middle: [fromLane, toLane] (toLane is the commit's lane for joins). */
  top: [number, number][];
  /** Lines from the middle to the bottom edge: [fromLane, toLane]. */
  bottom: [number, number][];
  /** Lanes in use at this row (width). */
  width: number;
  merge: boolean;
}

/** Lays commits (newest first, each with its parents) out in lanes. */
export function layoutGraph(commits: readonly { oid: string; parents: readonly string[] }[]): GraphRow[] {
  let lanes: (string | null)[] = [];
  const out: GraphRow[] = [];
  for (const c of commits) {
    let lane = lanes.indexOf(c.oid);
    if (lane < 0) { lane = lanes.indexOf(null); if (lane < 0) lane = lanes.length; lanes[lane] = c.oid; }
    const top: [number, number][] = [];
    lanes.forEach((o, i) => { if (o === null) return; top.push([i, o === c.oid ? lane : i]); });
    // other lanes waiting for this same commit join here
    const next = lanes.map((o) => (o === c.oid ? null : o));
    next[lane] = c.parents[0] ?? null;
    for (const p of c.parents.slice(1)) {
      if (next.includes(p)) continue;
      let free = next.indexOf(null); if (free < 0) free = next.length;
      next[free] = p;
    }
    const bottom: [number, number][] = [];
    next.forEach((o, i) => {
      if (o === null) return;
      const from = c.parents.includes(o) && (i === lane || !lanes.includes(o)) ? lane : i;
      bottom.push([from, i]);
    });
    // a parent already on another lane: the commit also draws a line to it
    for (const p of c.parents.slice(1)) { const i = next.indexOf(p); if (i >= 0 && !bottom.some(([f, t]) => f === lane && t === i)) bottom.push([lane, i]); }
    while (next.length && next[next.length - 1] === null) next.pop();
    out.push({ lane, top, bottom, width: Math.max(lanes.length, next.length, lane + 1), merge: c.parents.length > 1 });
    lanes = next;
  }
  return out;
}

const LANE = 14, ROW = 28;
/** The SVG of one graph row (colors follow --m-cat-1…8 by lane). */
export function graphCell(row: GraphRow, width: number, head: boolean): Element {
  const x = (l: number) => LANE / 2 + l * LANE, mid = ROW / 2;
  const color = (l: number) => `var(--m-cat-${(l % 8) + 1})`;
  const path = (d: string, l: number) => h("path", { d, stroke: color(l), "stroke-width": 2, fill: "none", "stroke-linecap": "round" });
  const parts: unknown[] = [];
  for (const [f, t] of row.top) parts.push(path(`M${x(f)} 0 C${x(f)} ${mid * 0.6} ${x(t)} ${mid * 0.4} ${x(t)} ${mid}`, f));
  for (const [f, t] of row.bottom) parts.push(path(`M${x(f)} ${mid} C${x(f)} ${mid + mid * 0.6} ${x(t)} ${mid + mid * 0.4} ${x(t)} ${ROW}`, t));
  parts.push(h("circle", { cx: x(row.lane), cy: mid, r: head ? 5 : row.merge ? 3 : 4, fill: head ? "var(--m-bg)" : color(row.lane), stroke: color(row.lane), "stroke-width": head ? 3 : 0 }));
  return h("svg", { class: "m-scm-graph", width: Math.max(1, width) * LANE, height: ROW, viewBox: `0 0 ${Math.max(1, width) * LANE} ${ROW}`, "aria-hidden": "true" }, ...parts);
}
