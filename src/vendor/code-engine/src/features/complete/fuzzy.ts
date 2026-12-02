// Fuzzy matching for completion: the query must appear as a subsequence of
// the label. Word starts (camelCase, _, -, .), a match at the very start,
// consecutive letters and exact case score higher. Returns the matched
// positions so the list can bold them.

const isUpper = (c: string) => c !== c.toLowerCase() && c === c.toUpperCase();

export function fuzzyMatch(query: string, label: string): { score: number; positions: number[] } | null {
  if (!query) return { score: 0, positions: [] };
  const q = fold(query), l = fold(label);
  // Prefer a contiguous match at a word start; fall back to a greedy subsequence.
  let best: { score: number; positions: number[] } | null = null;
  for (let start = l.indexOf(q[0]); start >= 0; start = l.indexOf(q[0], start + 1)) {
    const positions: number[] = [];
    let li = start, score = 0, prev = -2;
    for (let qi = 0; qi < q.length; qi++) {
      // Next occurrence, preferring a word start ahead. An uppercase query
      // letter asks for a camelCase word start ("uS" → useState).
      let pos = -1;
      if (isUpper(query[qi])) for (let k = li; k < l.length; k++) if (label[k] === query[qi] && isWordStart(label, k)) { pos = k; break; }
      if (pos < 0) for (let k = li; k < l.length; k++) {
        if (l[k] !== q[qi]) continue;
        if (pos < 0) pos = k;
        if (k === prev + 1) { pos = k; break; }
        if (isWordStart(label, k)) { pos = k; break; }
      }
      if (pos < 0) { positions.length = 0; break; }
      positions.push(pos);
      score += 1;
      if (pos === prev + 1) score += 3;
      if (isWordStart(label, pos)) score += 4;
      if (label[pos] === query[qi]) score += 1;
      prev = pos;
      li = pos + 1;
    }
    if (positions.length !== q.length) continue;
    if (positions[0] === 0) score += 6;
    score -= (label.length - q.length) * 0.05; // shorter labels win ties
    if (!best || score > best.score) best = { score, positions };
    if (positions[0] === 0) break;
  }
  return best;
}

/**
 * Case fold that keeps the length (positions stay valid) and treats I, İ, ı and i alike, so
 * Turkish words and code names both match: a Turkish lower-case would turn the I of
 * HTMLImageElement into ı, and a plain one turns İ into two characters.
 */
function fold(s: string): string {
  let out = '';
  for (const c of s) {
    if (c === 'I' || c === 'İ' || c === 'ı') { out += 'i'; continue; }
    const d = c.toLowerCase();
    out += d.length === c.length ? d : c;
  }
  return out;
}

function isWordStart(s: string, i: number): boolean {
  if (i === 0) return true;
  const p = s[i - 1], c = s[i];
  // camelCase hump, or the last capital of an acronym before a lowercase letter (HTMLImage: I).
  return /[_\-.$/\s:0-9]/.test(p) || (isUpper(c) && (!isUpper(p) || /[a-z]/.test(s[i + 1] ?? '')));
}
