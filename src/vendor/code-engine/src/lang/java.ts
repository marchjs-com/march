// Java tokenizer: comments, strings and text blocks ("""), chars, numbers,
// keywords, primitive and capitalised types, calls, annotations.
import { registerLanguage } from './registry.ts';
import type { Language } from './registry.ts';
import { makeTokenizer, words, CLIKE } from './generic.ts';

const KEYWORDS = words('abstract assert break case catch class const continue default do else enum extends final finally ' +
  'for goto if implements import instanceof interface native new package private protected public return static strictfp ' +
  'super switch synchronized this throw throws transient try volatile while var record yield sealed permits ' +
  'true false null');
const TYPES = words('boolean byte char short int long float double void');

export const tokenizeJava = makeTokenizer({
  keywords: KEYWORDS,
  types: TYPES,
  capTypes: true,
  rules: [
    { re: /\/\/.*/y, c: 'c' },
    { re: /\/\*/y, c: 'c', close: '*/', multi: true },
    { re: /"""/y, c: 's', close: '"""', esc: 1, multi: true },
    { re: /"/y, c: 's', close: '"', esc: 1 },
    { re: /'/y, c: 's', close: "'", esc: 1 },
    { re: /@[A-Za-z_][\w.]*/y, c: 'r' },
  ],
});

export const java: Language = {
  name: 'java',
  aliases: ['jav'],
  initialState: '',
  tokenize: tokenizeJava,
  lineComment: '//',
  blockComment: ['/*', '*/'],
  ...CLIKE,
  keywords: [...KEYWORDS, ...TYPES, 'String', 'Object', 'List', 'Map', 'System', 'Override'],
  snippets: [
    { label: 'main', detail: 'public static void main', body: 'public static void main(String[] args) {\n\t$0\n}' },
    { label: 'sout', detail: 'System.out.println', body: 'System.out.println($1);' },
    { label: 'class', detail: 'class', body: 'public class ${1:Name} {\n\t$0\n}' },
    { label: 'fori', detail: 'for (int i …)', body: 'for (int ${1:i} = 0; $1 < ${2:n}; $1++) {\n\t$0\n}' },
    { label: 'try', detail: 'try … catch', body: 'try {\n\t$1\n} catch (${2:Exception} e) {\n\t$0\n}' },
  ],
};

registerLanguage(java);
