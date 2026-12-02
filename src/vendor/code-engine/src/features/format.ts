// Built-in formatters that need no language server: JSON (keeps key order;
// JSONC comments are kept by a tolerant re-indenter) and CSS. A language
// server's formatting (e.g. TypeScript) is used instead when connected.

/**
 * Re-indents bracketed text (JSON/JSONC): one item per line, strings and
 * comments untouched, a space after ":" and none before ",".
 */
export function formatJSON(text: string, unit: string): string {
  let out = '', depth = 0, i = 0;
  const n = text.length;
  const nl = () => { out = out.replace(/[ \t]+$/, ''); out += '\n' + unit.repeat(depth); };
  while (i < n) {
    const ch = text[i];
    if (ch === '"') { let j = i + 1; while (j < n && text[j] !== '"') { if (text[j] === '\\') j++; j++; } out += text.slice(i, j + 1); i = j + 1; continue; }
    const atLineStart = () => /\n[ \t]*$/.test(out);
    if (ch === '/' && text[i + 1] === '/') { const e = text.indexOf('\n', i); const end = e < 0 ? n : e; out += text.slice(i, end); i = end; nl(); continue; }
    if (ch === '/' && text[i + 1] === '*') {
      const e = text.indexOf('*/', i + 2); const end = e < 0 ? n : e + 2;
      out += text.slice(i, end); i = end;
      if (/^[ \t]*\n/.test(text.slice(i))) nl();
      continue;
    }
    if (/\s/.test(ch)) {
      // A newline before a comment keeps the comment on its own line.
      if (ch === '\n' && /^\s*\/[/*]/.test(text.slice(i))) { i += text.slice(i).search(/\S/); if (!atLineStart()) nl(); continue; }
      i++; continue;
    }
    if (ch === '{' || ch === '[') {
      const close = ch === '{' ? '}' : ']';
      const rest = text.slice(i + 1).search(/\S/);
      if (text[i + 1 + rest] === close) { out += ch + close; i += rest + 2; continue; } // {} / []
      out += ch; depth++; nl(); i++; continue;
    }
    if (ch === '}' || ch === ']') { depth = Math.max(0, depth - 1); nl(); out += ch; i++; continue; }
    if (ch === ',') { out += ','; nl(); i++; continue; }
    if (ch === ':') { out += ': '; i++; continue; }
    out += ch; i++;
  }
  return out.trim() + '\n';
}

/** CSS: one declaration per line, rules separated by blank lines. */
export function formatCSS(text: string, unit: string): string {
  let out = '', depth = 0, i = 0, paren = 0;
  const n = text.length;
  const nl = () => { out = out.replace(/[ \t]+$/, ''); if (!out.endsWith('\n')) out += '\n'; out += unit.repeat(depth); };
  while (i < n) {
    const ch = text[i];
    if (ch === '"' || ch === "'") { let j = i + 1; while (j < n && text[j] !== ch) { if (text[j] === '\\') j++; j++; } out += text.slice(i, j + 1); i = j + 1; continue; }
    if (ch === '/' && text[i + 1] === '*') { const e = text.indexOf('*/', i + 2); const end = e < 0 ? n : e + 2; out += text.slice(i, end); i = end; if (depth === 0 || /\n/.test(text.slice(end, end + 2))) nl(); continue; }
    if (/\s/.test(ch)) { if (!/[\s{(]$/.test(out) && out) out += ' '; i++; continue; }
    if (ch === '(') paren++;
    if (ch === ')') paren = Math.max(0, paren - 1);
    if (ch === '{') { out = out.replace(/\s+$/, '') + ' {'; depth++; nl(); i++; continue; }
    if (ch === '}') { depth = Math.max(0, depth - 1); out = out.replace(/\s+$/, ''); nl(); out += '}'; i++; if (depth === 0) out += '\n\n'; else nl(); continue; }
    if (ch === ';' && !paren) { out = out.replace(/\s+$/, '') + ';'; nl(); i++; continue; }
    if (ch === ':' && depth > 0 && !paren) { out = out.replace(/\s+$/, '') + ': '; i++; while (/\s/.test(text[i] ?? '')) i++; continue; }
    if (ch === ',' && !paren && depth === 0) { out = out.replace(/\s+$/, '') + ','; nl(); i++; continue; }
    if (ch === ',') { out = out.replace(/\s+$/, '') + ', '; i++; while (/\s/.test(text[i] ?? '')) i++; continue; }
    out += ch; i++;
  }
  return out.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
}

/** Formatter for a language name, or null. */
export function builtInFormatter(lang: string): ((text: string, unit: string) => string) | null {
  if (lang === 'json') return formatJSON;
  if (lang === 'css') return formatCSS;
  return null;
}
