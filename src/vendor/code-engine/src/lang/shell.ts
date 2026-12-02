// Shell (sh/bash/zsh) tokenizer: # comments, '…' and "…" strings (across lines),
// variables (p), options (a), numbers, keywords, command names (f).
import { registerLanguage } from './registry.ts';
import type { Language } from './registry.ts';
import { makeTokenizer, words } from './generic.ts';

const KEYWORDS = words('if then else elif fi case esac for select while until do done in function time ' +
  'return break continue local export readonly declare unset shift source exit');
// After these keywords a new command starts.
const RESTART = words('if then else elif do while until time');

export const tokenizeShell = makeTokenizer({
  keywords: KEYWORDS,
  commands: RESTART,
  ident: /[A-Za-z_][\w.\-]*/y,
  rules: [
    { re: /(?<=^|[\s;|&(])#.*/y, c: 'c' },
    { re: /\$'/y, c: 's', close: "'", esc: 1 },
    { re: /'/y, c: 's', close: "'", multi: true },
    { re: /"/y, c: 's', close: '"', esc: 1, multi: true },
    { re: /\$(?:\{[^}]*\}?|[A-Za-z_]\w*|[@*#?$!\d-])/y, c: 'p' },
    { re: /(?<=\s)--?[A-Za-z][\w-]*/y, c: 'a' },
  ],
});

export const shell: Language = {
  name: 'shell',
  aliases: ['sh', 'bash', 'zsh', 'shellscript', 'console'],
  initialState: '',
  tokenize: tokenizeShell,
  lineComment: '#',
  brackets: '()[]{}',
  closePairs: { '(': ')', '[': ']', '{': '}', '"': '"', "'": "'" },
  indentAfter: /(?:\b(?:then|do|else|in)|[{(])\s*(#.*)?$/,
  outdentOn: /^\s*(?:fi|done|esac|else|\}|\))$/,
  keywords: [...KEYWORDS, 'echo', 'cd', 'ls', 'grep', 'sed', 'awk', 'cat', 'mkdir', 'rm', 'cp', 'mv', 'git', 'npm', 'node'],
  snippets: [
    { label: 'shebang', detail: '#!/usr/bin/env bash', body: '#!/usr/bin/env bash\nset -euo pipefail\n\n$0' },
    { label: 'if', detail: 'if … fi', body: 'if [[ ${1:condition} ]]; then\n\t$0\nfi' },
    { label: 'for', detail: 'for … done', body: 'for ${1:f} in ${2:*}; do\n\t$0\ndone' },
    { label: 'while', detail: 'while read', body: 'while IFS= read -r ${1:line}; do\n\t$0\ndone < ${2:file}' },
    { label: 'func', detail: 'function', body: '${1:name}() {\n\t$0\n}' },
    { label: 'case', detail: 'case … esac', body: 'case "\\$${1:1}" in\n\t${2:pattern}) $0 ;;\n\t*) ;;\nesac' },
  ],
};

registerLanguage(shell);
