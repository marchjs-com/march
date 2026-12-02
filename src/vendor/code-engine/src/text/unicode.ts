// Unicode helpers: grapheme clusters, words, script detection, small caches.

export const RTL_RE = /[֐-ࣿיִ-﷿ﹰ-﻿\u{10800}-\u{10FFF}\u{1E800}-\u{1EFFF}]/u;
export const NON_ASCII_RE = /[^\x00-\x7f]/;
export const SPACE_RE = /^\s+$/u;
export const WORD_CHAR_RE = /[\p{L}\p{N}_$]/u;

const graphemeSegmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
let wordSegmenter = new Intl.Segmenter(undefined, { granularity: 'word' });
/**
 * Language for word boundaries (double click, Ctrl+arrows, whole-word search). Thai, Japanese,
 * Chinese and Khmer have no spaces between words: the browser's dictionary finds them.
 * @param locale "" = the browser's
 */
export function setWordLocale(locale?: string): void {
  wordSegmenter = new Intl.Segmenter(locale || undefined, { granularity: 'word' });
  wordCache.clear();
}

/**
 * Map.set with insertion-order eviction.
 */
export function lruSet<K, V>(map: Map<K, V>, key: K, value: V, limit = 4000): void {
  map.set(key, value);
  if (map.size > limit) map.delete(map.keys().next().value as K);
}

/**
 * Array.splice that also works for very large inserts (spread has an argument limit).
 */
export function spliceArray<T>(arr: T[], start: number, removed: number, items: T[]): T[] {
  // Same count (typing inside a line): in place, nothing moves.
  if (items.length === removed) { for (let i = 0; i < removed; i++) arr[start + i] = items[i]; return arr; }
  if (items.length < 5000) { arr.splice(start, removed, ...items); return arr; }
  return arr.slice(0, start).concat(items, arr.slice(start + removed));
}

const boundsCache = new Map<string, Int32Array>();

/**
 * Grapheme cluster boundaries of a line: starts with 0, ends with text.length.
 */
export function clusterBounds(text: string): Int32Array {
  if (!NON_ASCII_RE.test(text)) {
    const b = new Int32Array(text.length + 1);
    for (let i = 0; i <= text.length; i++) b[i] = i;
    return b;
  }
  let b = boundsCache.get(text);
  if (b) return b;
  const list: number[] = [];
  for (const s of graphemeSegmenter.segment(text)) list.push(s.index);
  list.push(text.length);
  b = Int32Array.from(list);
  lruSet(boundsCache, text, b, 2000);
  return b;
}

/** Largest k with b[k] <= col. */
export function boundaryIndex(b: ArrayLike<number>, col: number): number {
  let lo = 0, hi = b.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (b[mid] <= col) lo = mid; else hi = mid - 1;
  }
  return lo;
}

export type WordSegment = { index: number, segment: string, isWordLike?: boolean };
const wordCache = new Map<string, WordSegment[]>();

/** Word segments of a line (cached). */
export function wordSegments(text: string): WordSegment[] {
  let s = wordCache.get(text);
  if (!s) { s = [...wordSegmenter.segment(text)]; lruSet(wordCache, text, s, 500); }
  return s;
}

/** Previous grapheme boundary in a line (col > 0). */
export function prevCluster(text: string, col: number): number {
  const b = clusterBounds(text), k = boundaryIndex(b, col);
  return b[k] === col ? b[k - 1] : b[k];
}

/** Next grapheme boundary in a line (col < length). */
export function nextCluster(text: string, col: number): number {
  const b = clusterBounds(text);
  return b[boundaryIndex(b, col) + 1];
}

/** Column of the word step from col in a line; null when the line edge is reached first. */
export function wordStepInLine(text: string, col: number, dir: number): number | null {
  const segs = wordSegments(text);
  if (dir < 0) {
    if (col === 0) return null;
    for (let i = segs.length - 1; i >= 0; i--) {
      const s = segs[i];
      if (s.index >= col || SPACE_RE.test(s.segment)) continue;
      return s.index;
    }
    return 0;
  }
  if (col >= text.length) return null;
  for (const s of segs) {
    const end = s.index + s.segment.length;
    if (end <= col || SPACE_RE.test(s.segment)) continue;
    return end;
  }
  return text.length;
}

/** Word segment around a column. */
export function wordAround(text: string, col: number): { from: number, to: number, text: string } | null {
  let pick: WordSegment | null = null;
  for (const s of wordSegments(text)) {
    const end = s.index + s.segment.length;
    if (s.index <= col && col < end) { pick = s; break; }
    if (end === col) pick = s;
  }
  return pick ? { from: pick.index, to: pick.index + pick.segment.length, text: pick.segment } : null;
}

/** Invisible or direction-changing characters shown as labelled boxes, and control characters. */
const INVISIBLE_NAMES: Record<string, string> = {
  '\u00A0': 'NBSP', '\u00AD': 'SHY', '\u200B': 'ZWSP', '\u200C': 'ZWNJ', '\u200D': 'ZWJ', '\u200E': 'LRM', '\u200F': 'RLM',
  '\u202A': 'LRE', '\u202B': 'RLE', '\u202C': 'PDF', '\u202D': 'LRO', '\u202E': 'RLO', '\u2060': 'WJ', '\u2061': 'FA', '\u2062': 'IT',
  '\u2063': 'IS', '\u2064': 'IP', '\u2066': 'LRI', '\u2067': 'RLI', '\u2068': 'FSI', '\u2069': 'PDI', '\uFEFF': 'BOM', '\u180E': 'MVS',
};
export const SUSPICIOUS_RE = /[\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF\u00AD\u180E]/;
/** Label for a cluster that should be drawn as a box, or null. */
export function invisibleLabel(s: string): string | null {
  if (s.length !== 1) return null;
  const name = INVISIBLE_NAMES[s];
  if (name) return name;
  const c = s.charCodeAt(0);
  if ((c < 32 && c !== 9) || c === 127) return String.fromCharCode(c === 127 ? 0x2421 : 0x2400 + c); // ␀ ␁ … ␡
  return null;
}
