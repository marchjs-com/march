// Small line-based JavaScript / TypeScript / JSX tokenizer. Not a parser: it
// colours comments, strings, templates, regex literals, numbers, keywords,
// calls, types, properties and JSX tags/attributes.
import { registerLanguage } from './registry.ts';
import type { Language, Token } from './registry.ts';


const KEYWORDS = new Set(('break case catch class const continue debugger default delete do else export extends ' +
  'finally for from function if import in instanceof let new of return static super switch this throw try typeof ' +
  'var void while with yield async await true false null undefined as type interface enum implements keyof ' +
  'readonly declare namespace abstract private protected public satisfies').split(' '));
// After these, "<" starts JSX and "/" starts a regex literal.
const EXPR_BEFORE = new Set(['', '(', ',', '=', ':', '?', '&', '|', '{', '}', '>', ';', '[', '!', '+', '-', '*', '%', '~', '^', 'return', 'kw']);

function scanQuoted(text: string, i: number, q: string): number {
  for (let j = i; j < text.length; j++) {
    if (text[j] === '\\') { j++; continue; }
    if (text[j] === q) return j + 1;
  }
  return -1;
}

function scanRegex(text: string, i: number): number {
  let inClass = false;
  for (let j = i + 1; j < text.length; j++) {
    const c = text[j];
    if (c === '\\') { j++; continue; }
    if (c === '[') inClass = true;
    else if (c === ']') inClass = false;
    else if (c === '/' && !inClass) {
      let e = j + 1;
      while (e < text.length && /[a-z]/.test(text[e])) e++;
      return e;
    }
  }
  return -1;
}

/**
 * state "m,tag,brace": m 0 code / 1 block comment / 2 template;
 * tag = inside a JSX tag; brace = {} depth inside that tag.
 */
export function tokenizeJS(text: string, state: string) {
  let [m, tag, brace] = state.split(',').map(Number);
  const tokens: Token[] = [];
  const push = (from: number, to: number, c: string) => { if (to > from && c) tokens.push({ from, to, c }); };
  const n = text.length;
  let i = 0, prev = '';
  const ID = /[A-Za-z_$][\w$]*/y, ATTR = /[A-Za-z_$][\w$\-:]*/y;
  const TAG = /<\/?[A-Za-z][\w.\-]*|<\/?(?=>)/y;
  const NUM = /0[xXbBoO][0-9a-fA-F_]+n?|\d[\d_]*(?:\.\d+)?(?:[eE][+-]?\d+)?n?|\.\d+/y;
  while (i < n) {
    if (m === 1) {
      const e = text.indexOf('*/', i);
      if (e < 0) { push(i, n, 'c'); i = n; break; }
      push(i, e + 2, 'c'); i = e + 2; m = 0; continue;
    }
    if (m === 2) {
      const e = scanQuoted(text, i, '`');
      if (e < 0) { push(i, n, 's'); i = n; break; }
      push(i, e, 's'); i = e; m = 0; prev = 's'; continue;
    }
    const ch = text[i];
    if (ch === ' ' || ch === '\t') { i++; continue; }
    if (ch === '/' && text[i + 1] === '/') { push(i, n, 'c'); i = n; break; }
    if (ch === '/' && text[i + 1] === '*') {
      const e = text.indexOf('*/', i + 2);
      if (e < 0) { push(i, n, 'c'); m = 1; i = n; break; }
      push(i, e + 2, 'c'); i = e + 2; continue;
    }
    if (ch === '"' || ch === "'") {
      const e = scanQuoted(text, i + 1, ch), end = e < 0 ? n : e;
      push(i, end, 's'); i = end; prev = 's'; continue;
    }
    if (ch === '`') {
      const e = scanQuoted(text, i + 1, '`');
      if (e < 0) { push(i, n, 's'); m = 2; i = n; break; }
      push(i, e, 's'); i = e; prev = 's'; continue;
    }
    if (tag && brace === 0) {
      if (ch === '>') { push(i, i + 1, 't'); i++; tag = 0; prev = '>'; continue; }
      if (ch === '/' && text[i + 1] === '>') { push(i, i + 2, 't'); i += 2; tag = 0; prev = '>'; continue; }
      if (ch === '{') { brace = 1; i++; prev = '{'; continue; }
      ATTR.lastIndex = i;
      const a = ATTR.exec(text);
      if (a) { push(i, i + a[0].length, 'a'); i += a[0].length; prev = 'w'; continue; }
      i++; prev = ch; continue;
    }
    if (tag && brace > 0) { if (ch === '{') brace++; else if (ch === '}') brace--; }
    if (ch === '<' && EXPR_BEFORE.has(prev)) {
      TAG.lastIndex = i;
      const t = TAG.exec(text);
      if (t) { push(i, i + t[0].length, 't'); i += t[0].length; tag = 1; brace = 0; prev = '<'; continue; }
    }
    if (ch === '/' && EXPR_BEFORE.has(prev)) {
      const e = scanRegex(text, i);
      if (e > 0) { push(i, e, 'r'); i = e; prev = 's'; continue; }
    }
    if ((ch >= '0' && ch <= '9') || (ch === '.' && /\d/.test(text[i + 1] || ''))) {
      NUM.lastIndex = i;
      const num = NUM.exec(text), len = num ? num[0].length || 1 : 1;
      push(i, i + len, 'n'); i += len; prev = 'n'; continue;
    }
    ID.lastIndex = i;
    const id = ID.exec(text);
    if (id) {
      const w = id[0];
      let c = '';
      if (KEYWORDS.has(w)) c = 'k';
      else {
        let j = i + w.length;
        while (text[j] === ' ') j++;
        if (text[j] === '(') c = 'f';
        else if (prev === '.') c = 'p';
        else if (/^[A-Z]/.test(w)) c = 'y';
      }
      push(i, i + w.length, c);
      i += w.length;
      prev = w === 'return' ? 'return' : c === 'k' && w !== 'this' && w !== 'true' && w !== 'false' && w !== 'null' ? 'kw' : 'w';
      continue;
    }
    prev = ch;
    i++;
  }
  return { tokens, end: `${m},${tag},${brace}` };
}

export const javascript: Language = {
  name: 'javascript',
  aliases: ['js', 'jsx', 'ts', 'tsx', 'typescript', 'mjs', 'cjs'],
  initialState: '0,0,0',
  tokenize: tokenizeJS,
  lineComment: '//',
  blockComment: ['/*', '*/'],
  brackets: '()[]{}',
  closePairs: { '(': ')', '[': ']', '{': '}', '"': '"', "'": "'", '`': '`' },
  indentAfter: /[{([]\s*$/,
  outdentOn: /^\s*[}\])]$/,
  keywords: [...KEYWORDS],
  snippets: [
    { label: 'log', detail: 'console.log()', body: 'console.log($1);' },
    { label: 'for', detail: 'for (let i …)', body: 'for (let ${1:i} = 0; $1 < ${2:items}.length; $1++) {\n\t$0\n}' },
    { label: 'forof', detail: 'for … of', body: 'for (const ${1:item} of ${2:items}) {\n\t$0\n}' },
    { label: 'if', detail: 'if', body: 'if (${1:condition}) {\n\t$0\n}' },
    { label: 'ifelse', detail: 'if … else', body: 'if (${1:condition}) {\n\t$2\n} else {\n\t$0\n}' },
    { label: 'function', detail: 'function', body: 'function ${1:name}(${2:params}) {\n\t$0\n}' },
    { label: 'arrow', detail: 'const f = () => {}', body: 'const ${1:name} = (${2}) => {\n\t$0\n};' },
    { label: 'try', detail: 'try … catch', body: 'try {\n\t$1\n} catch (${2:error}) {\n\t$0\n}' },
    { label: 'import', detail: "import { } from ''", body: "import { $2 } from '${1:module}';" },
    { label: 'class', detail: 'class', body: 'class ${1:Name} {\n\tconstructor($2) {\n\t\t$0\n\t}\n}' },
    { label: 'component', detail: 'JSX component', body: 'export function ${1:Component}({ ${2:children} }) {\n\treturn (\n\t\t<${3:div}>$0</$3>\n\t);\n}' },
    { label: 'region', detail: '// #region … #endregion', body: '// #region ${1:name}\n$0\n// #endregion' },
  ],
};

registerLanguage(javascript);
