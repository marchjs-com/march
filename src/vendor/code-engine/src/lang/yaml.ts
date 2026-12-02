// YAML tokenizer: comments, keys (p), anchors/aliases/tags (r), quoted strings
// (across lines), block scalars (| and >) as strings, numbers, literals,
// document markers (k), list dashes (t).
import { registerLanguage } from './registry.ts';
import type { Language, Token } from './registry.ts';


const LITERAL = /(?:true|false|yes|no|on|off|null|True|False|Yes|No|On|Off|Null|TRUE|FALSE|NULL|~)(?=\s*(?:#|$|[,\]}]))/y;
const NUM = /[-+]?(?:0x[\da-fA-F]+|0o[0-7]+|\d[\d_]*(?:\.\d*)?(?:[eE][+-]?\d+)?|\.\d+|\.inf|\.nan)(?=\s*(?:#|$|[,\]}]))/y;
const KEY = /(?:"(?:[^"\\]|\\.)*"|'(?:[^']|'')*'|[^\s#'"\-?:,\[\]{}&*!|>%@`][^#:]*?|-(?=\S)[^#:]*?|\?)\s*:(?=\s|$)/y;
const PROP = /[&*][^\s,\[\]{}]+|![^\s,\[\]{}]*/y;
const PLAIN = /[^\s#,\[\]{}]+/y;

/**
 * state: '' plain · 'b<n>' block scalar whose parent sits at indent n ·
 * 'q"' / "q'" quoted string continuing.
 */
export function tokenizeYAML(text: string, state: string) {
  const tokens: Token[] = [];
  const push = (a: number, b: number, c: string) => { if (b > a) tokens.push({ from: a, to: b, c }); };
  const n = text.length;
  let i = 0;
  let ind = 0;
  while (text[ind] === ' ') ind++;
  if (state[0] === 'b') {
    const parent = Number(state.slice(1)) || 0;
    if (ind === n || ind > parent) { push(ind, n, 's'); return { tokens, end: state }; }
  } else if (state[0] === 'q') {
    const q = state[1];
    const e = scanQuote(text, 0, q);
    if (e < 0) { push(0, n, 's'); return { tokens, end: state }; }
    push(0, e, 's'); i = e;
  }
  let end = '';
  let keyIndent = ind;
  if (i === 0 && /^(?:---|\.\.\.)(?=\s|$)/.test(text)) { push(0, 3, 'k'); i = 3; }
  else if (i === 0 && text[ind] === '%') { push(ind, n, 'k'); return { tokens, end: '' }; }
  let lineStart = i === 0;
  while (i < n) {
    const ch = text[i];
    if (ch === ' ' || ch === '\t') { i++; continue; }
    if (ch === '#' && (i === 0 || /\s/.test(text[i - 1]))) { push(i, n, 'c'); break; }
    if (lineStart && ch === '-' && (text[i + 1] === ' ' || i + 1 === n)) {
      push(i, i + 1, 't'); i++; keyIndent = i; continue;
    }
    if (lineStart) {
      KEY.lastIndex = i;
      const k = KEY.exec(text);
      if (k) {
        const colon = i + k[0].length - 1;
        push(i, text.slice(i, colon).trimEnd().length + i, 'p');
        keyIndent = Math.min(keyIndent, i);
        i = colon + 1;
        lineStart = false;
        continue;
      }
    }
    lineStart = false;
    if (ch === '"' || ch === "'") {
      const e = scanQuote(text, i + 1, ch);
      if (e < 0) { push(i, n, 's'); end = 'q' + ch; i = n; break; }
      push(i, e, 's'); i = e; continue;
    }
    if (ch === '&' || ch === '*' || ch === '!') {
      PROP.lastIndex = i;
      const m = PROP.exec(text);
      if (m && m[0].length) { push(i, i + m[0].length, 'r'); i += m[0].length; continue; }
    }
    if ((ch === '|' || ch === '>') && /^[|>][-+\d]*\s*(?:#.*)?$/.test(text.slice(i))) {
      push(i, i + 1, 'k');
      end = 'b' + keyIndent;
      const hash = text.indexOf('#', i);
      if (hash > 0) push(hash, n, 'c');
      break;
    }
    if (ch === '[' || ch === '{' || ch === ',' || ch === ']' || ch === '}') { i++; continue; }
    LITERAL.lastIndex = i;
    const lit = LITERAL.exec(text);
    if (lit) { push(i, i + lit[0].length, 'k'); i += lit[0].length; continue; }
    NUM.lastIndex = i;
    const num = NUM.exec(text);
    if (num && num[0].length) { push(i, i + num[0].length, 'n'); i += num[0].length; continue; }
    // Flow-map keys ({a: 1}) and plain scalars.
    PLAIN.lastIndex = i;
    const p = PLAIN.exec(text);
    if (p && p[0].length) {
      const w = p[0];
      const ci = w.indexOf(':');
      if (ci > 0 && ci === w.length - 1) { push(i, i + ci, 'p'); i += w.length; continue; }
      i += w.length; continue;
    }
    i++;
  }
  return { tokens, end };
}

/** Returns the end after the quote, -1 if open. */
function scanQuote(text: string, i: number, q: string): number {
  for (let j = i; j < text.length; j++) {
    const c = text[j];
    if (q === '"' && c === '\\') { j++; continue; }
    if (c === q) {
      if (q === "'" && text[j + 1] === "'") { j++; continue; }
      return j + 1;
    }
  }
  return -1;
}

export const yaml: Language = {
  name: 'yaml',
  aliases: ['yml'],
  initialState: '',
  tokenize: tokenizeYAML,
  lineComment: '#',
  brackets: '[]{}',
  closePairs: { '[': ']', '{': '}', '"': '"', "'": "'" },
  indentAfter: /(?::|^\s*-|[|>][-+]?)\s*(#.*)?$/,
  keywords: ['true', 'false', 'null', 'yes', 'no'],
  snippets: [
    { label: 'map', detail: 'key: nested map', body: '${1:key}:\n\t${2:child}: $0' },
    { label: 'list', detail: 'key: list', body: '${1:key}:\n\t- ${2:item}\n\t- $0' },
    { label: 'block', detail: 'multi-line string', body: '${1:key}: |\n\t$0' },
    { label: 'anchor', detail: '&anchor / <<: *alias', body: '${1:defaults}: &$1\n\t$2\n${3:name}:\n\t<<: *$1\n\t$0' },
    { label: 'gha', detail: 'GitHub Actions job', body: 'jobs:\n\t${1:build}:\n\t\truns-on: ${2:ubuntu-latest}\n\t\tsteps:\n\t\t\t- uses: actions/checkout@v4\n\t\t\t- run: ${0:npm test}' },
  ],
};

registerLanguage(yaml);
