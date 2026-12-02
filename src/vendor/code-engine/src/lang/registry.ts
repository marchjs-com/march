// Language registry. A language is a line tokenizer with a carried string
// state, plus editing facts (comments, brackets, auto-close pairs).

/**
 * Token classes used by the default theme:
 * c comment · s string · k keyword · n number · t tag · a attribute · f function
 * y type · p property · r regex. A class only matters through its CSS
 * (`.ce-tok-<class>`); the layout measures every class's font separately.
 */
export type Token = { from: number; to: number; c: string };

/** stateless: every line is tokenized the same way whatever came before (no state to carry). */
export interface Language {
  name: string;
  aliases?: string[];
  initialState: string;
  tokenize: (text: string, state: string) => { tokens: Token[]; end: string };
  lineComment?: string;
  blockComment?: [string, string];
  brackets?: string;
  closePairs?: Record<string, string>;
  indentAfter?: RegExp;
  outdentOn?: RegExp;
  keywords?: string[];
  snippets?: { label: string; body: string; detail?: string }[];
  valueTypes?: string[];
  stateless?: boolean;
}

const languages = new Map<string, Language>();

export const plainText: Language = {
  name: 'text',
  initialState: '',
  stateless: true,
  tokenize: (_text, state) => ({ tokens: [], end: state }),
  brackets: '()[]{}',
  closePairs: { '(': ')', '[': ']', '{': '}', '"': '"' },
  indentAfter: /[{([]\s*$/,
};

export function registerLanguage(lang: Language) {
  languages.set(lang.name, lang);
  for (const a of lang.aliases ?? []) languages.set(a, lang);
}

export function getLanguage(name?: string | Language): Language {
  if (!name) return plainText;
  if (typeof name === 'object') return name;
  return languages.get(name) ?? plainText;
}

export function languageNames() { return [...new Set([...languages.values()].map((l) => l.name))]; }

registerLanguage(plainText);
