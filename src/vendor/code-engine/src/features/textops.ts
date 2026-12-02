// Pure text operations behind editing commands: case changes, line sorting,
// indentation detection/conversion, smart-paste reindenting, case-preserving
// replacement, subword boundaries, line-ending detection.

const loc = (locale: string) => (locale === 'tr' ? 'tr-TR' : locale || undefined);

export function changeCase(s: string, mode: 'upper' | 'lower' | 'title', locale?: string): string {
  const l = loc(locale ?? '');
  if (mode === 'upper') return s.toLocaleUpperCase(l);
  if (mode === 'lower') return s.toLocaleLowerCase(l);
  return s.replace(/(^|[^\p{L}\p{N}'’])(\p{L})(\p{L}*)/gu, (_m: string, pre: string, a: string, rest: string) => pre + a.toLocaleUpperCase(l) + rest.toLocaleLowerCase(l));
}

export function sortLines(lines: string[], mode: 'asc' | 'desc' | 'unique' | 'reverse' | 'shuffle', locale?: string): string[] {
  const coll = new Intl.Collator(loc(locale ?? ''), { numeric: true, sensitivity: 'base' });
  if (mode === 'asc') return [...lines].sort(coll.compare);
  if (mode === 'desc') return [...lines].sort((a, b) => coll.compare(b, a));
  if (mode === 'reverse') return [...lines].reverse();
  if (mode === 'unique') { const seen = new Set<string>(); return lines.filter((l) => (seen.has(l) ? false : (seen.add(l), true))); }
  const out = [...lines];
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}

/** Joins lines with single spaces (trims the joined parts). */
export function joinLines(lines: string[]): string {
  return lines.map((l, i) => (i ? l.trim() : l.replace(/\s+$/, ''))).filter((l, i) => i === 0 || l).join(' ');
}

/**
 * Guesses indentation: tabs vs spaces and the width, from line-to-line indent changes.
 */
export function detectIndent(lines: string[]): { insertSpaces: boolean; tabSize: number } | null {
  let tabs = 0, spaces = 0;
  const deltas = new Map<number, number>();
  let prev = 0;
  for (const line of lines.slice(0, 2000)) {
    if (!line.trim()) continue;
    const m = /^[ \t]*/.exec(line)?.[0] ?? '';
    if (m.startsWith('\t')) tabs++;
    else if (m.length >= 2) spaces++;
    if (!m.includes('\t')) {
      const d = Math.abs(m.length - prev);
      if (d >= 2 && d <= 8) deltas.set(d, (deltas.get(d) ?? 0) + 1);
      prev = m.length;
    }
  }
  if (!tabs && !spaces) return null;
  if (tabs >= spaces) return { insertSpaces: false, tabSize: 4 };
  let best = 4, n = -1;
  for (const [d, c] of deltas) if (c > n || (c === n && d < best)) { best = d; n = c; }
  return { insertSpaces: true, tabSize: best };
}

/** Converts leading indentation. */
export function convertIndent(lines: string[], toSpaces: boolean, tabSize: number): string[] {
  return lines.map((line) => {
    const m = /^[ \t]*/.exec(line)?.[0] ?? '';
    let cols = 0;
    for (const ch of m) cols = ch === '\t' ? cols + tabSize - (cols % tabSize) : cols + 1;
    const ind = toSpaces ? ' '.repeat(cols) : '\t'.repeat(Math.floor(cols / tabSize)) + ' '.repeat(cols % tabSize);
    return ind + line.slice(m.length);
  });
}

/**
 * Re-indents pasted multi-line text so its block sits at `indent`
 * (the first line goes where the caret is; the rest keep their relative depth).
 */
export function reindentPaste(text: string, indent: string): string {
  const lines = text.split('\n');
  if (lines.length < 2) return text;
  const rest = lines.slice(1).filter((l) => l.trim());
  if (!rest.length) return text;
  const width = (s: string) => (/^[ \t]*/.exec(s)?.[0] ?? '');
  const base = rest.map(width).reduce((a, b) => (b.length < a.length ? b : a));
  // When the first line opens a block, the base is the first line's own indent level.
  const first = width(lines[0]);
  const min = first && lines[0].trim() && first.length <= base.length ? first : base;
  return lines.map((l, i) => {
    if (i === 0) return l.slice(first.length);
    if (!l.trim()) return '';
    return indent + (l.startsWith(min) ? l.slice(min.length) : l.trimStart());
  }).join('\n');
}

/** Replacement that follows the case pattern of the matched text. */
export function preserveCase(matched: string, replacement: string, locale?: string): string {
  const l = loc(locale ?? '');
  if (matched === matched.toLocaleUpperCase(l) && matched !== matched.toLocaleLowerCase(l)) return replacement.toLocaleUpperCase(l);
  if (matched === matched.toLocaleLowerCase(l)) return replacement.toLocaleLowerCase(l);
  if (matched[0] === matched[0].toLocaleUpperCase(l)) return replacement[0].toLocaleUpperCase(l) + replacement.slice(1);
  return replacement;
}

/**
 * Next subword boundary (camelCase, snake_case, kebab, digits) from col.
 */
export function subwordStep(text: string, col: number, dir: number): number {
  const kind = (c: string | undefined) => (!c ? 0 : /\p{Lu}/u.test(c) ? 1 : /[\p{Ll}]/u.test(c) ? 2 : /\p{N}/u.test(c) ? 3 : /[_\-$]/.test(c) ? 4 : /\s/.test(c) ? 5 : 6);
  if (dir > 0) {
    let i = col;
    while (i < text.length && kind(text[i]) >= 4) i++; // separators and spaces
    if (i >= text.length) return text.length;
    const k0 = kind(text[i]);
    i++;
    if (k0 === 1) { // "XMLHttp": run of capitals then lowercase
      if (kind(text[i]) === 1) { while (i < text.length && kind(text[i]) === 1) i++; if (kind(text[i]) === 2) i--; return Math.max(i, col + 1); }
      while (i < text.length && kind(text[i]) === 2) i++;
      return i;
    }
    while (i < text.length && kind(text[i]) === k0) i++;
    return i;
  }
  let i = col;
  while (i > 0 && kind(text[i - 1]) >= 4) i--;
  if (i <= 0) return 0;
  const k0 = kind(text[i - 1]);
  i--;
  if (k0 === 2) { while (i > 0 && kind(text[i - 1]) === 2) i--; if (i > 0 && kind(text[i - 1]) === 1) i--; return i; }
  while (i > 0 && kind(text[i - 1]) === k0) i--;
  return i;
}

/** Majority line ending of a raw text. */
export function detectEol(raw: string): '\n' | '\r\n' {
  const crlf = (raw.match(/\r\n/g) ?? []).length;
  const lf = (raw.match(/\n/g) ?? []).length - crlf;
  return crlf > lf ? '\r\n' : '\n';
}

/** Lines with trailing whitespace removed. */
export const trimTrailing = (lines: string[]): string[] => lines.map((l) => l.replace(/[ \t]+$/, ''));

/** Plain text from an HTML clipboard fragment (rich paste). */
export function htmlToText(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  for (const br of doc.querySelectorAll('br')) br.replaceWith('\n');
  for (const b of doc.querySelectorAll('p, div, li, tr, h1, h2, h3, h4, h5, h6, pre')) b.append('\n');
  return (doc.body.textContent ?? '').replace(/\n{3,}/g, '\n\n').replace(/ /g, ' ').trimEnd();
}
