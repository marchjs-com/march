// Selection: a list of ranges (anchor, head) and the index of the main one.

/**
 * side: -1 shows a caret at a wrap point at the end of the previous row.
 * goalX: remembered x for vertical movement.
 */
export type Range = { anchor: number, head: number, side?: number, goalX?: number };
export type Selection = { ranges: Range[], main: number };

export const cursor = (p: number, extra?: Partial<Range>): Range => ({ anchor: p, head: p, ...extra });
export const rFrom = (r: Range): number => Math.min(r.anchor, r.head);
export const rTo = (r: Range): number => Math.max(r.anchor, r.head);
export const isEmpty = (r: Range): boolean => r.anchor === r.head;

/**
 * Clamps, sorts and merges ranges (overlapping, or touching an empty one).
 */
export function normalizeSelection(selection: { ranges: Range[], main?: number }, length: number): Selection {
  const clamp = (p: number) => Math.max(0, Math.min(length, p));
  const main = selection.main ?? 0;
  const rs = selection.ranges.map((r, i) => ({ anchor: clamp(r.anchor), head: clamp(r.head), side: r.side, goalX: r.goalX, isMain: i === main }));
  rs.sort((a, b) => rFrom(a) - rFrom(b) || rTo(a) - rTo(b));
  const out: typeof rs = [];
  for (const r of rs) {
    const prev = out[out.length - 1];
    if (prev) {
      const pf = rFrom(prev), pt = rTo(prev), f = rFrom(r), t = rTo(r);
      if (f < pt || (f === pt && (f === t || pf === pt))) {
        const from = Math.min(pf, f), to = Math.max(pt, t);
        const keep = r.isMain ? r : prev;
        const forward = keep.head >= keep.anchor;
        prev.anchor = forward ? from : to;
        prev.head = forward ? to : from;
        if (r.isMain) { prev.isMain = true; prev.side = r.side; prev.goalX = r.goalX; }
        continue;
      }
    }
    out.push(r);
  }
  let m = out.findIndex((r) => r.isMain);
  if (m < 0) m = 0;
  return {
    ranges: out.map(({ anchor, head, side, goalX }) => {
      const r: Range = { anchor, head };
      if (side !== undefined) r.side = side;
      if (goalX !== undefined) r.goalX = goalX;
      return r;
    }),
    main: m,
  };
}
