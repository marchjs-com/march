// Semantic tokens: the language server knows what a name is (a type, a parameter, a constant, a
// function from the standard library…), the syntax highlighter only sees its spelling. Server
// tokens are laid over the highlighter's tokens of a line, splitting them where needed, and only
// over names: strings, comments, keywords and numbers keep their syntax colour.

export type Token = { from: number, to: number, c: string };

/** Highlighter classes a semantic token may recolour (plain text, names, functions, types, properties). */
const OVERRIDABLE = new Set(['', 'f', 'y', 'p', 'v']);

/** LSP token types and modifiers this client understands (the server's legend maps onto these). */
export const TOKEN_TYPES = ['namespace', 'class', 'enum', 'interface', 'struct', 'typeParameter', 'type', 'parameter', 'variable',
  'property', 'enumMember', 'event', 'function', 'method', 'macro', 'keyword', 'modifier', 'comment', 'string', 'number', 'regexp', 'operator', 'decorator'];
export const TOKEN_MODIFIERS = ['declaration', 'definition', 'readonly', 'static', 'deprecated', 'abstract', 'async', 'modification', 'documentation', 'defaultLibrary'];

/** Highlighter class for a semantic token, or null to keep the syntax colour. */
export function classFor(type: string, mods: string[]): string | null {
  switch (type) {
    case 'namespace': case 'class': case 'enum': case 'interface': case 'struct': case 'typeParameter': case 'type': return 'y';
    case 'function': case 'method': case 'macro': return 'f';
    case 'property': return mods.includes('readonly') ? 'cn' : 'p';
    case 'parameter': return 'pa';
    case 'enumMember': return 'cn';
    case 'variable': return mods.includes('readonly') && !mods.includes('local') ? 'cn' : mods.includes('defaultLibrary') ? 'y' : null;
    case 'decorator': return 'f';
    default: return null;
  }
}

/** Lays semantic ranges (columns in the line) over the highlighter's tokens: tokens sorted (plain text may have none), ranges sorted. */
export function overlay(tokens: Token[], ranges: Token[]): Token[] {
  if (!ranges.length) return tokens;
  // The highlighter leaves plain text without tokens: those gaps count as plain ('') tokens here.
  const full: Token[] = [];
  let pos = 0;
  for (const t of tokens) { if (t.from > pos) full.push({ from: pos, to: t.from, c: '' }); full.push(t); pos = Math.max(pos, t.to); }
  const end = ranges[ranges.length - 1].to;
  if (end > pos) full.push({ from: pos, to: end, c: '' });
  const out: Token[] = [];
  let k = 0;
  for (const t of full) {
    if (!OVERRIDABLE.has(t.c)) { out.push(t); continue; }
    let at = t.from;
    while (k < ranges.length && ranges[k].to <= t.from) k++;
    for (let j = k; j < ranges.length && ranges[j].from < t.to; j++) {
      const r = ranges[j];
      // Only ranges inside this token (a name never spans two highlighter tokens).
      if (r.from < t.from || r.to > t.to) continue;
      if (r.from > at && t.c !== '') out.push({ from: at, to: r.from, c: t.c }); // plain text stays token-less
      out.push({ from: r.from, to: r.to, c: r.c });
      at = r.to;
    }
    if (at < t.to && t.c !== '') out.push(at === t.from ? t : { from: at, to: t.to, c: t.c });
  }
  return out;
}
