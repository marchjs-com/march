// CSS tokenizer: selectors (y), pseudo classes (a), at-rules and !important (k),
// properties and custom properties (p), numbers/colours (n), functions (f), strings, comments.
import { registerLanguage } from './registry.ts';
import type { Language, Token } from './registry.ts';


/** @param state "m,depth" (m 1 = inside a block comment) */
export function tokenizeCSS(text: string, state: string) {
  let [m, depth] = state.split(',').map(Number);
  const tokens: Token[] = [];
  const n = text.length;
  const push = (a: number, b: number, c: string) => { if (b > a) tokens.push({ from: a, to: b, c }); };
  const IDENT = /-?-?[A-Za-z_][\w-]*/y, NUM = /#[0-9a-fA-F]{3,8}\b|-?\d*\.?\d+(?:[a-zA-Z%]+)?/y;
  let i = 0;
  while (i < n) {
    if (m === 1) {
      const e = text.indexOf('*/', i);
      if (e < 0) { push(i, n, 'c'); i = n; break; }
      push(i, e + 2, 'c'); i = e + 2; m = 0; continue;
    }
    const ch = text[i];
    if (ch === ' ' || ch === '\t') { i++; continue; }
    if (ch === '/' && text[i + 1] === '*') {
      const e = text.indexOf('*/', i + 2);
      if (e < 0) { push(i, n, 'c'); m = 1; i = n; break; }
      push(i, e + 2, 'c'); i = e + 2; continue;
    }
    if (ch === '"' || ch === "'") {
      let j = i + 1;
      for (; j < n; j++) { if (text[j] === '\\') { j++; continue; } if (text[j] === ch) { j++; break; } }
      push(i, Math.min(j, n), 's'); i = j; continue;
    }
    if (ch === '{') { depth++; i++; continue; }
    if (ch === '}') { depth = Math.max(0, depth - 1); i++; continue; }
    if (ch === '@') {
      IDENT.lastIndex = i + 1;
      const w = IDENT.exec(text);
      const len = 1 + (w ? w[0].length : 0);
      push(i, i + len, 'k'); i += len; continue;
    }
    if (ch === '!') {
      const w = /!\s*important/y; w.lastIndex = i;
      const mm = w.exec(text);
      if (mm) { push(i, i + mm[0].length, 'k'); i += mm[0].length; continue; }
    }
    if (depth > 0) {
      NUM.lastIndex = i;
      const num = /[#\d.-]/.test(ch) ? NUM.exec(text) : null;
      if (num && num[0].length && !(ch === '-' && !/[\d.]/.test(text[i + 1] || ''))) { push(i, i + num[0].length, 'n'); i += num[0].length; continue; }
      IDENT.lastIndex = i;
      const w = IDENT.exec(text);
      if (w) {
        let j = i + w[0].length;
        while (text[j] === ' ') j++;
        const c = text[j] === ':' && !/^\s*[\w-]+\s*:[^;]*\{/.test(text.slice(i)) ? 'p' : text[j] === '(' ? 'f' : '';
        push(i, i + w[0].length, c); i += w[0].length; continue;
      }
      i++; continue;
    }
    // Selector context.
    if (ch === ':') {
      const w = /::?[\w-]+/y; w.lastIndex = i;
      const mm = w.exec(text);
      if (mm) { push(i, i + mm[0].length, 'a'); i += mm[0].length; continue; }
    }
    const sel = /[.#]?-?[A-Za-z_][\w-]*/y; sel.lastIndex = i;
    const s = sel.exec(text);
    if (s) { push(i, i + s[0].length, 'y'); i += s[0].length; continue; }
    i++;
  }
  return { tokens, end: `${m},${depth}` };
}

export const css: Language = {
  name: 'css',
  aliases: ['scss', 'less'],
  initialState: '0,0',
  tokenize: tokenizeCSS,
  blockComment: ['/*', '*/'],
  brackets: '()[]{}',
  closePairs: { '(': ')', '[': ']', '{': '}', '"': '"', "'": "'" },
  indentAfter: /[{(]\s*$/,
  outdentOn: /^\s*[})]$/,
  keywords: ('align-items align-self animation animation-duration animation-name aspect-ratio backdrop-filter background ' +
    'background-color background-image border border-color border-radius border-width bottom box-shadow box-sizing color ' +
    'column-gap content cursor display filter flex flex-direction flex-wrap font font-family font-size font-style font-weight ' +
    'gap grid grid-area grid-column grid-row grid-template-areas grid-template-columns grid-template-rows height inset ' +
    'justify-content justify-items left letter-spacing line-height margin margin-block margin-inline max-height max-width ' +
    'min-height min-width object-fit opacity outline overflow overflow-x overflow-y padding padding-block padding-inline ' +
    'pointer-events position right rotate row-gap scale text-align text-decoration text-overflow text-transform top ' +
    'transform transition transition-duration transition-timing-function translate user-select vertical-align visibility ' +
    'white-space width will-change word-break z-index').split(' '),
  snippets: [
    { label: 'center', detail: 'flex centering', body: 'display: flex;\nalign-items: center;\njustify-content: center;' },
    { label: 'grid', detail: 'grid columns', body: 'display: grid;\ngrid-template-columns: repeat(${1:3}, 1fr);\ngap: ${2:16px};' },
    { label: 'media', detail: '@media', body: '@media (${1:max-width: 760px}) {\n\t$0\n}' },
    { label: 'motion', detail: 'reduced motion', body: '@media (prefers-reduced-motion: reduce) {\n\t$0\n}' },
    { label: 'region', detail: '/* #region */', body: '/* #region ${1:name} */\n$0\n/* #endregion */' },
  ],
};

registerLanguage(css);
