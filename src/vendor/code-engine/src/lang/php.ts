// PHP tokenizer (code only; HTML outside <?php ?> is coloured as PHP): open/close
// tags, comments, strings across lines, heredoc/nowdoc, variables (p), numbers,
// keywords, types, calls, #[attributes].
import { registerLanguage } from './registry.ts';
import type { Language } from './registry.ts';
import { makeTokenizer, words, CLIKE } from './generic.ts';

const KEYWORDS = words('abstract and array as break callable case catch class clone const continue declare default do ' +
  'echo else elseif empty enddeclare endfor endforeach endif endswitch endwhile enum extends final finally fn for foreach ' +
  'function global goto if implements include include_once instanceof insteadof interface isset list match namespace new ' +
  'or print private protected public readonly require require_once return static switch throw trait try unset use var ' +
  'while xor yield true false null self parent');
const TYPES = words('int float bool string void mixed object iterable never');

export const tokenizePHP = makeTokenizer({
  keywords: KEYWORDS,
  types: TYPES,
  caseInsensitive: true,
  capTypes: true,
  arrow: true,
  rules: [
    { re: /<\?(?:php|=)?|\?>/y, c: 'k' },
    { re: /\/\/.*|#(?!\[).*/y, c: 'c' },
    { re: /#\[[^\]]*\]?/y, c: 'r' },
    { re: /\/\*/y, c: 'c', close: '*/', multi: true },
    { re: /<<<\s*(["']?)([A-Za-z_]\w*)\1/y, c: 's', close: (m) => m[2], heredoc: true },
    { re: /"/y, c: 's', close: '"', esc: 1, multi: true },
    { re: /'/y, c: 's', close: "'", esc: 1, multi: true },
    { re: /\$[A-Za-z_]\w*/y, c: 'p' },
  ],
});

export const php: Language = {
  name: 'php',
  aliases: ['php8', 'phtml'],
  initialState: '',
  tokenize: tokenizePHP,
  lineComment: '//',
  blockComment: ['/*', '*/'],
  ...CLIKE,
  keywords: [...KEYWORDS, ...TYPES, 'strlen', 'count', 'array_map', 'in_array', 'json_encode', 'sprintf'],
  snippets: [
    { label: 'php', detail: '<?php', body: '<?php\n\ndeclare(strict_types=1);\n\n$0' },
    { label: 'function', detail: 'function', body: 'function ${1:name}(${2}): ${3:void}\n{\n\t$0\n}' },
    { label: 'class', detail: 'class', body: 'class ${1:Name}\n{\n\tpublic function __construct(${2})\n\t{\n\t\t$0\n\t}\n}' },
    { label: 'foreach', detail: 'foreach', body: 'foreach (\\$${1:items} as \\$${2:item}) {\n\t$0\n}' },
    { label: 'if', detail: 'if', body: 'if (${1:condition}) {\n\t$0\n}' },
  ],
};

registerLanguage(php);
