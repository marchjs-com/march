// Python tokenizer: comments, (triple-quoted, prefixed) strings, numbers,
// keywords, builtin types, calls, decorators.
import { registerLanguage } from './registry.ts';
import type { Language } from './registry.ts';
import { makeTokenizer, words } from './generic.ts';

const KEYWORDS = words('False None True and as assert async await break class continue def del elif else except ' +
  'finally for from global if import in is lambda nonlocal not or pass raise return try while with yield match case self cls');
const TYPES = words('int float complex str bytes bytearray bool list dict set frozenset tuple object type range memoryview');

export const tokenizePython = makeTokenizer({
  keywords: KEYWORDS,
  types: TYPES,
  capTypes: true,
  rules: [
    { re: /#.*/y, c: 'c' },
    { re: /[rRbBuUfF]{0,2}("""|''')/y, c: 's', close: (m) => m[1], esc: 1, multi: true },
    { re: /[rRbBuUfF]{0,2}(["'])/y, c: 's', close: (m) => m[1], esc: 1 },
    { re: /(?<=^\s*)@[A-Za-z_][\w.]*/y, c: 'r' },
  ],
});

export const python: Language = {
  name: 'python',
  aliases: ['py', 'python3', 'pyw'],
  initialState: '',
  tokenize: tokenizePython,
  lineComment: '#',
  brackets: '()[]{}',
  closePairs: { '(': ')', '[': ']', '{': '}', '"': '"', "'": "'" },
  indentAfter: /(?::|[{([])\s*(#.*)?$/,
  outdentOn: /^\s*[}\])]$/,
  keywords: [...KEYWORDS, ...TYPES, 'print', 'len', 'enumerate', 'zip', 'isinstance', 'super'],
  snippets: [
    { label: 'def', detail: 'function', body: 'def ${1:name}(${2:args}):\n\t${0:pass}' },
    { label: 'class', detail: 'class', body: 'class ${1:Name}:\n\tdef __init__(self${2}):\n\t\t${0:pass}' },
    { label: 'for', detail: 'for … in', body: 'for ${1:item} in ${2:items}:\n\t${0:pass}' },
    { label: 'ifmain', detail: "if __name__ == '__main__'", body: "if __name__ == '__main__':\n\t${0:main()}" },
    { label: 'try', detail: 'try … except', body: 'try:\n\t$1\nexcept ${2:Exception} as ${3:e}:\n\t${0:raise}' },
    { label: 'with', detail: 'with open', body: 'with open(${1:path}) as ${2:f}:\n\t$0' },
  ],
};

registerLanguage(python);
