// JSON / JSONC tokenizer: keys (p), strings (s), numbers (n), literals (k), comments (c).
import { registerLanguage } from './registry.ts';
import type { Language, Token } from './registry.ts';


/** @param state "0" code, "1" block comment */
export function tokenizeJSON(text: string, state: string) {
  let m = state === '1' ? 1 : 0;
  const tokens: Token[] = [];
  const n = text.length;
  const NUM = /-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/y, WORD = /true|false|null/y;
  let i = 0;
  while (i < n) {
    if (m === 1) {
      const e = text.indexOf('*/', i);
      if (e < 0) { tokens.push({ from: i, to: n, c: 'c' }); i = n; break; }
      tokens.push({ from: i, to: e + 2, c: 'c' }); i = e + 2; m = 0; continue;
    }
    const ch = text[i];
    if (ch === '/' && text[i + 1] === '/') { tokens.push({ from: i, to: n, c: 'c' }); break; }
    if (ch === '/' && text[i + 1] === '*') { m = 1; continue; }
    if (ch === '"') {
      let j = i + 1;
      for (; j < n; j++) { if (text[j] === '\\') { j++; continue; } if (text[j] === '"') { j++; break; } }
      let k = j;
      while (text[k] === ' ' || text[k] === '\t') k++;
      tokens.push({ from: i, to: Math.min(j, n), c: text[k] === ':' ? 'p' : 's' });
      i = j; continue;
    }
    NUM.lastIndex = i;
    const num = NUM.exec(text);
    if (num && num[0].length) { tokens.push({ from: i, to: i + num[0].length, c: 'n' }); i += num[0].length; continue; }
    WORD.lastIndex = i;
    const w = WORD.exec(text);
    if (w) { tokens.push({ from: i, to: i + w[0].length, c: 'k' }); i += w[0].length; continue; }
    i++;
  }
  return { tokens, end: String(m) };
}

export const json: Language = {
  name: 'json',
  aliases: ['jsonc'],
  initialState: '0',
  tokenize: tokenizeJSON,
  lineComment: '//',
  blockComment: ['/*', '*/'],
  brackets: '[]{}',
  closePairs: { '[': ']', '{': '}', '"': '"' },
  indentAfter: /[{[]\s*$/,
  outdentOn: /^\s*[}\]]$/,
  keywords: ['true', 'false', 'null'],
};

registerLanguage(json);
