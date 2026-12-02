/**
 * @param n cluster count
 * @param widthAt width of cluster k when it starts at x
 * @param breakable true for whitespace clusters
 * @param W wrap width
 * @returns cluster indices that start a new row
 */
export declare function wrapClusters(n: number, widthAt: (k: number, x: number) => number, breakable: (k: number) => boolean, W: number): number[];
/** Width of a tab that starts at x. */
export declare function tabAdvance(x: number, tabW: number): number;
