// Matching for find / replace, with no DOM and no editor: the find box, the workspace search and
// the search worker (big documents) all use it.

export type Query = { query: string, caseSensitive?: boolean, wholeWord?: boolean, regex?: boolean };

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * All matches of a query in a text. Case-insensitive search uses Turkish-aware
 * folding when the locale is Turkish (İ/i, I/ı).
 */
export function findMatches(text: string, q: Query, opts: { locale?: string, limit?: number } = {}): { matches: { from: number, to: number }[], error: string | null, re: RegExp | null } {
  const limit = opts.limit ?? 20000;
  if (!q.query) return { matches: [], error: null, re: null };
  let source = q.regex ? q.query : escapeRe(q.query);
  if (q.wholeWord) source = `(?<![\\p{L}\\p{N}_$])(?:${source})(?![\\p{L}\\p{N}_$])`;
  let re: RegExp;
  try { re = new RegExp(source, 'gu' + (q.caseSensitive ? '' : 'i') + (q.regex ? 'm' : '')); }
  catch (e) { return { matches: [], error: String((e as Error).message), re: null }; }
  let hay = text;
  // Turkish folding keeps string length, so offsets stay valid.
  if (!q.caseSensitive && opts.locale === 'tr') {
    hay = text.replace(/[İI]/g, (c) => (c === 'İ' ? 'i' : 'ı'));
    re = new RegExp(re.source.replace(/[İI]/g, (c) => (c === 'İ' ? 'i' : 'ı')), re.flags);
  }
  const matches: { from: number, to: number }[] = [];
  for (let m; (m = re.exec(hay)) && matches.length < limit; ) {
    if (m[0].length === 0) { re.lastIndex++; continue; }
    matches.push({ from: m.index, to: m.index + m[0].length });
  }
  return { matches, error: null, re };
}

