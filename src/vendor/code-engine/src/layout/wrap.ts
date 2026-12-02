// Soft wrap over clusters. Breaks after whitespace when possible, otherwise
// before the cluster that does not fit. Whitespace may hang past the edge.

/**
 * @param n cluster count
 * @param widthAt width of cluster k when it starts at x
 * @param breakable true for whitespace clusters
 * @param W wrap width
 * @returns cluster indices that start a new row
 */
export function wrapClusters(n: number, widthAt: (k: number, x: number) => number, breakable: (k: number) => boolean, W: number): number[] {
  const breaks: number[] = [];
  let start = 0, x = 0, lastBreak = -1;
  for (let k = 0; k < n; k++) {
    let w = widthAt(k, x);
    if (x + w > W && k > start && !breakable(k)) {
      const brk = lastBreak > start ? lastBreak : k;
      breaks.push(brk);
      start = brk; lastBreak = -1; x = 0;
      for (let j = brk; j < k; j++) x += widthAt(j, x);
      w = widthAt(k, x);
    }
    x += w;
    if (breakable(k)) lastBreak = k + 1;
  }
  return breaks;
}

/** Width of a tab that starts at x. */
export function tabAdvance(x: number, tabW: number): number {
  let w = tabW - (x % tabW);
  if (w < 0.5) w += tabW;
  return w;
}
