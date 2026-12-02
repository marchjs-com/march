// Changes: {from, to, insert} in offsets of the document they apply to.

export type Change = { from: number, to: number, insert: string };

/**
 * Sorts changes, clips overlaps, drops no-ops.
 */
export function cleanChanges(changes: Change[]): Change[] {
  const sorted = changes.map((c) => ({ from: c.from, to: c.to, insert: c.insert })).sort((a, b) => a.from - b.from || a.to - b.to);
  const out: Change[] = [];
  let end = -1;
  for (const c of sorted) {
    if (c.from < end) { c.from = end; if (c.to < c.from) c.to = c.from; }
    if (c.from === c.to && !c.insert) continue;
    out.push(c);
    end = c.to;
  }
  return out;
}

/**
 * Maps a position through ascending, non-overlapping changes.
 * assoc < 0 keeps a position at an insertion point before the inserted text.
 */
export function mapPos(pos: number, changes: Change[], assoc = 1): number {
  let d = 0;
  for (const c of changes) {
    if (pos < c.from) break;
    if (pos > c.to) { d += c.insert.length - (c.to - c.from); continue; }
    if (pos === c.from && c.to > c.from) return pos + d;
    if (pos === c.from && assoc < 0) return pos + d;
    return c.from + d + c.insert.length;
  }
  return pos + d;
}

/** True when a change touches the open range (from, to). */
export function touchesRange(changes: Change[], from: number, to: number): boolean {
  return changes.some((c) => c.from < to && c.to > from);
}
