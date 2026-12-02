// Go tokenizer: comments, strings (raw backtick strings span lines), runes,
// numbers, keywords, builtin and exported types, calls.
import { registerLanguage } from './registry.ts';
import type { Language } from './registry.ts';
import { makeTokenizer, words, CLIKE } from './generic.ts';

const KEYWORDS = words('break case chan const continue default defer else fallthrough for func go goto if import ' +
  'interface map package range return select struct switch type var true false nil iota');
const TYPES = words('bool byte complex64 complex128 error float32 float64 int int8 int16 int32 int64 rune string ' +
  'uint uint8 uint16 uint32 uint64 uintptr any comparable');

export const tokenizeGo = makeTokenizer({
  keywords: KEYWORDS,
  types: TYPES,
  capTypes: true,
  rules: [
    { re: /\/\/.*/y, c: 'c' },
    { re: /\/\*/y, c: 'c', close: '*/', multi: true },
    { re: /`/y, c: 's', close: '`', multi: true },
    { re: /"/y, c: 's', close: '"', esc: 1 },
    { re: /'/y, c: 's', close: "'", esc: 1 },
  ],
});

export const go: Language = {
  name: 'go',
  aliases: ['golang'],
  initialState: '',
  tokenize: tokenizeGo,
  lineComment: '//',
  blockComment: ['/*', '*/'],
  ...CLIKE,
  closePairs: { ...CLIKE.closePairs, '`': '`' },
  keywords: [...KEYWORDS, ...TYPES, 'make', 'new', 'len', 'cap', 'append', 'copy', 'delete', 'panic', 'recover'],
  snippets: [
    { label: 'func', detail: 'func', body: 'func ${1:name}(${2}) ${3:error} {\n\t$0\n}' },
    { label: 'main', detail: 'package main', body: 'package main\n\nimport "fmt"\n\nfunc main() {\n\t${0:fmt.Println("hello")}\n}' },
    { label: 'iferr', detail: 'if err != nil', body: 'if err != nil {\n\treturn ${1:err}\n}' },
    { label: 'forr', detail: 'for … range', body: 'for ${1:_}, ${2:v} := range ${3:items} {\n\t$0\n}' },
    { label: 'struct', detail: 'type … struct', body: 'type ${1:Name} struct {\n\t$0\n}' },
  ],
};

registerLanguage(go);
