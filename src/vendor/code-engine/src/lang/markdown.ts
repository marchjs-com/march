// Markdown tokenizer: headings (k), emphasis (y) and strong (p), inline code (s),
// links (f text, s url), list / quote markers (t), inline HTML tags (t), comments,
// and fenced code blocks whose body is coloured by the language named on the fence.
import { registerLanguage, getLanguage, plainText } from './registry.ts';
import type { Language, Token } from './registry.ts';

const FENCE = /^( {0,3})(`{3,}|~{3,})\s*([^\s`{]*)/;
const LIST = /^(\s*)([-*+]|\d{1,9}[.)])(?=\s|$)(\s+\[[ xX]\](?=\s))?/;
const QUOTE = /^(\s*>)+/;
const HEADING = /^ {0,3}#{1,6}(?=\s|$)/;
const RULE = /^ {0,3}(?:(?:-\s*){3,}|(?:\*\s*){3,}|(?:_\s*){3,}|=+\s*)$/;
const LINKDEF = /^ {0,3}(\[[^\]]+\]):\s*(\S+)/;
const TAG = /<\/?[A-Za-z][\w-]*(?:\s[^<>]*)?\/?>|<(?:https?:|mailto:)[^\s>]+>/y;
const EM = /\*(?=[^\s*])[^*]*?[^\s*\\]\*|\*[^\s*]\*|(?<!\w)_(?=[^\s_])[^_]*?[^\s_\\]_(?!\w)|(?<!\w)_[^\s_]_(?!\w)/y;

/**
 * state: '' text, or 'f<fence>|<lang>|<inner state>' inside a fenced block.
 */
export function tokenizeMarkdown(text: string, state: string) {
  const tokens: Token[] = [];
  const push = (a: number, b: number, c: string) => { if (b > a) tokens.push({ from: a, to: b, c }); };
  const n = text.length;
  if (state[0] === 'f') {
    const a = state.indexOf('|'), b = state.indexOf('|', a + 1);
    const fence = state.slice(1, a), name = state.slice(a + 1, b), inner = state.slice(b + 1);
    const m = FENCE.exec(text);
    if (m && m[2][0] === fence[0] && m[2].length >= fence.length && !m[3] && text.trim() === m[2]) {
      push(0, n, 'k');
      return { tokens, end: '' };
    }
    const lang = name ? getLanguage(name) : plainText;
    if (lang === plainText) { push(0, n, 's'); return { tokens, end: state }; }
    const r = lang.tokenize(text, inner);
    return { tokens: r.tokens, end: `f${fence}|${name}|${r.end}` };
  }
  const f = FENCE.exec(text);
  if (f && !(f[2][0] === '`' && text.indexOf('`', f[0].length) >= 0)) {
    push(0, n, 'k');
    const name = f[3].toLowerCase().replace(/\|/g, '');
    const lang = name ? getLanguage(name) : plainText;
    return { tokens, end: `f${f[2]}|${name}|${lang.initialState}` };
  }
  if (HEADING.test(text) || RULE.test(text)) { push(0, n, 'k'); return { tokens, end: '' }; }
  let i = 0;
  const q = QUOTE.exec(text);
  if (q) { push(0, q[0].length, 't'); i = q[0].length; }
  const l = LIST.exec(text.slice(i));
  if (l) { push(i + l[1].length, i + l[0].length, 't'); i += l[0].length; }
  const def = i === 0 ? LINKDEF.exec(text) : null;
  if (def) {
    const at = text.indexOf(def[1]);
    push(at, at + def[1].length, 'f');
    const u = text.indexOf(def[2], at + def[1].length + 1);
    push(u, u + def[2].length, 's');
    return { tokens, end: '' };
  }
  inline(text, i, push);
  return { tokens, end: '' };
}

function inline(text: string, i: number, push: (a: number, b: number, c: string) => void) {
  const n = text.length;
  while (i < n) {
    const ch = text[i];
    if (ch === '\\') { i += 2; continue; }
    if (ch === '`') {
      let k = i;
      while (text[k] === '`') k++;
      const ticks = text.slice(i, k);
      const e = text.indexOf(ticks, k);
      if (e < 0) { i = k; continue; }
      push(i, e + ticks.length, 's'); i = e + ticks.length; continue;
    }
    if (ch === '<') {
      if (text.startsWith('<!--', i)) {
        const e = text.indexOf('-->', i + 4);
        const end = e < 0 ? n : e + 3;
        push(i, end, 'c'); i = end; continue;
      }
      TAG.lastIndex = i;
      const t = TAG.exec(text);
      if (t) { push(i, i + t[0].length, t[0][1] === 'h' || t[0][1] === 'm' ? 's' : 't'); i += t[0].length; continue; }
      i++; continue;
    }
    if (ch === '[' || (ch === '!' && text[i + 1] === '[')) {
      const open = ch === '!' ? i + 1 : i;
      const close = findClose(text, open, '[', ']');
      if (close > 0 && (text[close + 1] === '(' || text[close + 1] === '[')) {
        const end = findClose(text, close + 1, text[close + 1], text[close + 1] === '(' ? ')' : ']');
        if (end > 0) {
          push(i, close + 1, 'f');
          push(close + 1, end + 1, 's');
          i = end + 1; continue;
        }
      }
      i++; continue;
    }
    if ((ch === '*' && text[i + 1] === '*') || (ch === '_' && text[i + 1] === '_' && !/\w/.test(text[i - 1] || ''))) {
      const mark = ch + ch;
      const e = text.indexOf(mark, i + 2);
      if (e > i + 2 && !/\s/.test(text[i + 2]) && !/\s/.test(text[e - 1])) { push(i, e + 2, 'p'); i = e + 2; continue; }
      i += 2; continue;
    }
    if (ch === '*' || ch === '_') {
      EM.lastIndex = i;
      const m = EM.exec(text);
      if (m) { push(i, i + m[0].length, 'y'); i += m[0].length; continue; }
    }
    if (ch === '~' && text[i + 1] === '~') {
      const e = text.indexOf('~~', i + 2);
      if (e > i + 2) { push(i, e + 2, 'c'); i = e + 2; continue; }
    }
    i++;
  }
}

/** @param i index of the opener */
function findClose(text: string, i: number, o: string, c: string): number {
  let depth = 0;
  for (let j = i; j < text.length; j++) {
    const ch = text[j];
    if (ch === '\\') { j++; continue; }
    if (ch === o) depth++;
    else if (ch === c && --depth === 0) return j;
  }
  return -1;
}

export const markdown: Language = {
  name: 'markdown',
  aliases: ['md', 'mdx', 'mkd'],
  initialState: '',
  tokenize: tokenizeMarkdown,
  blockComment: ['<!--', '-->'],
  brackets: '()[]',
  closePairs: { '(': ')', '[': ']', '`': '`', '"': '"' },
  keywords: [],
  snippets: [
    { label: 'code', detail: '```lang fence', body: '```${1:js}\n$0\n```' },
    { label: 'link', detail: '[text](url)', body: '[${1:text}](${2:https://})$0' },
    { label: 'img', detail: '![alt](src)', body: '![${1:alt}](${2:src})$0' },
    { label: 'table', detail: 'table', body: '| ${1:Column} | ${2:Column} |\n| --- | --- |\n| $3 | $0 |' },
    { label: 'task', detail: '- [ ] task', body: '- [ ] ${1:task}\n- [ ] $0' },
    { label: 'details', detail: '<details>', body: '<details>\n<summary>${1:Summary}</summary>\n\n$0\n\n</details>' },
  ],
};

registerLanguage(markdown);
