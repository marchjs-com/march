// Rust tokenizer: nested block comments, strings and raw strings (r#"…"#) across
// lines, chars and lifetimes, numbers, keywords, types, calls, macros, attributes.
import { registerLanguage } from './registry.ts';
import type { Language } from './registry.ts';
import { makeTokenizer, words, CLIKE } from './generic.ts';

const KEYWORDS = words('as async await break const continue crate dyn else enum extern false fn for if impl in let loop ' +
  'match mod move mut pub ref return self Self static struct super trait true type unsafe use where while union macro_rules');
const TYPES = words('i8 i16 i32 i64 i128 isize u8 u16 u32 u64 u128 usize f32 f64 bool char str');

export const tokenizeRust = makeTokenizer({
  keywords: KEYWORDS,
  types: TYPES,
  capTypes: true,
  bang: true,
  rules: [
    { re: /\/\/.*/y, c: 'c' },
    { re: /\/\*/y, c: 'c', close: '*/', nest: '/*', multi: true },
    { re: /b?r(#*)"/y, c: 's', close: (m) => '"' + m[1], multi: true },
    { re: /b?"/y, c: 's', close: '"', esc: 1, multi: true },
    { re: /b?'(?:\\(?:x[\da-fA-F]{2}|u\{[\da-fA-F]{1,6}\}|.)|[^\\'])'/y, c: 's' },
    { re: /'[A-Za-z_]\w*/y, c: 'r' },
    { re: /#!?\[[^\]]*\]?/y, c: 'r' },
  ],
});

export const rust: Language = {
  name: 'rust',
  aliases: ['rs'],
  initialState: '',
  tokenize: tokenizeRust,
  lineComment: '//',
  blockComment: ['/*', '*/'],
  ...CLIKE,
  closePairs: { '(': ')', '[': ']', '{': '}', '"': '"' },
  keywords: [...KEYWORDS, ...TYPES, 'String', 'Vec', 'Option', 'Result', 'Some', 'None', 'Ok', 'Err', 'Box', 'println!', 'vec!'],
  snippets: [
    { label: 'fn', detail: 'fn', body: 'fn ${1:name}(${2}) -> ${3:()} {\n\t$0\n}' },
    { label: 'main', detail: 'fn main', body: 'fn main() {\n\t${0:println!("hello");}\n}' },
    { label: 'struct', detail: 'struct', body: '#[derive(Debug, Clone)]\nstruct ${1:Name} {\n\t$0\n}' },
    { label: 'impl', detail: 'impl', body: 'impl ${1:Name} {\n\t$0\n}' },
    { label: 'match', detail: 'match', body: 'match ${1:value} {\n\t${2:_} => $0,\n}' },
    { label: 'test', detail: '#[test]', body: '#[test]\nfn ${1:it_works}() {\n\t$0\n}' },
  ],
};

registerLanguage(rust);
