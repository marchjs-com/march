// CSV / TSV: every column in its own colour (six repeating), quoted fields with their separators
// and line breaks kept inside. The separator (comma, semicolon, tab or bar) is found on the first
// line and carried in the state, with the column number and whether a quote is still open.
import { registerLanguage } from './registry.ts';
import type { Language, Token } from './registry.ts';


/** The separator a line uses most (outside quotes). */
export function guessDelimiter(text: string): string {
  const n: Record<string, number> = { ',': 0, ';': 0, '\t': 0, '|': 0 };
  let q = false;
  for (const ch of text) { if (ch === '"') q = !q; else if (!q && ch in n) n[ch]++; }
  let best = ',', max = 0;
  for (const [d, c] of Object.entries(n)) if (c > max) { best = d; max = c; }
  return best;
}

/**
 * Cells of a line: [from, to) of each, quotes included. A quote left open continues on the next line.
 */
export function splitCells(text: string, delim: string, inQuote = false): { cells: [number, number][]; open: boolean } {
  const cells: [number, number][] = [];
  let start = 0, q = inQuote;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '"') { if (q && text[i + 1] === '"') i++; else q = !q; }
    else if (!q && ch === delim) { cells.push([start, i]); start = i + 1; }
  }
  cells.push([start, text.length]);
  return { cells, open: q };
}

/** @param state "" (first line) or "<delim>|<open>|<column>" */
function tokenize(text: string, state: string) {
  const [d0, open0, col0] = state ? state.split('|') : ['', '0', '0'];
  const delim = d0 || guessDelimiter(text);
  const { cells, open } = splitCells(text, delim, open0 === '1');
  const tokens: Token[] = [];
  const first = Number(col0) || 0;
  cells.forEach(([a, b], k) => { if (b > a) tokens.push({ from: a, to: b, c: 'v' + ((first + k) % 6) }); });
  // A field still open goes on in the same column on the next line.
  return { tokens, end: `${delim}|${open ? 1 : 0}|${open ? first + cells.length - 1 : 0}` };
}

export const csv: Language = {
  name: 'csv',
  aliases: ['tsv'],
  initialState: '',
  tokenize,
  keywords: [],
  closePairs: { '"': '"' },
};

registerLanguage(csv);
