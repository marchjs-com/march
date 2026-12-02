// C# tokenizer: comments, strings (verbatim @"…" and raw """…""" across lines,
// interpolated $"…"), chars, numbers, keywords, types, calls, attributes, directives.
import { registerLanguage } from './registry.ts';
import type { Language } from './registry.ts';
import { makeTokenizer, words, CLIKE } from './generic.ts';

const KEYWORDS = words('abstract as base break case catch checked class const continue default delegate do else enum ' +
  'event explicit extern false finally fixed for foreach goto if implicit in interface internal is lock namespace new null ' +
  'operator out override params private protected public readonly ref return sealed sizeof stackalloc static struct switch ' +
  'this throw true try typeof unchecked unsafe using virtual volatile while async await var get set init value record ' +
  'when where yield nameof global required');
const TYPES = words('bool byte sbyte char decimal double float int uint long ulong short ushort object string void dynamic nint nuint');

export const tokenizeCSharp = makeTokenizer({
  keywords: KEYWORDS,
  types: TYPES,
  capTypes: true,
  rules: [
    { re: /\/\/.*/y, c: 'c' },
    { re: /\/\*/y, c: 'c', close: '*/', multi: true },
    { re: /(?<=^\s*)#\s*[a-z]+.*/y, c: 'k' },
    { re: /\$*("{3,})/y, c: 's', close: (m) => m[1], multi: true },
    { re: /\$?@\$?"/y, c: 's', close: '"', esc: 2, multi: true },
    { re: /\$?"/y, c: 's', close: '"', esc: 1 },
    { re: /'/y, c: 's', close: "'", esc: 1 },
    { re: /(?<=^\s*)\[\s*(?:\w+:\s*)?[A-Z][\w.]*/y, c: 'r' },
  ],
});

export const csharp: Language = {
  name: 'csharp',
  aliases: ['cs', 'c#'],
  initialState: '',
  tokenize: tokenizeCSharp,
  lineComment: '//',
  blockComment: ['/*', '*/'],
  ...CLIKE,
  keywords: [...KEYWORDS, ...TYPES, 'Console', 'String', 'List', 'Task', 'Dictionary'],
  snippets: [
    { label: 'cw', detail: 'Console.WriteLine', body: 'Console.WriteLine($1);' },
    { label: 'class', detail: 'class', body: 'public class ${1:Name}\n{\n\t$0\n}' },
    { label: 'prop', detail: 'auto property', body: 'public ${1:int} ${2:Name} { get; set; }' },
    { label: 'foreach', detail: 'foreach', body: 'foreach (var ${1:item} in ${2:items})\n{\n\t$0\n}' },
    { label: 'try', detail: 'try … catch', body: 'try\n{\n\t$1\n}\ncatch (${2:Exception} ex)\n{\n\t$0\n}' },
  ],
};

registerLanguage(csharp);
