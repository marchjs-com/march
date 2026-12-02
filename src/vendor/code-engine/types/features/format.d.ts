/**
 * Re-indents bracketed text (JSON/JSONC): one item per line, strings and
 * comments untouched, a space after ":" and none before ",".
 */
export declare function formatJSON(text: string, unit: string): string;
/** CSS: one declaration per line, rules separated by blank lines. */
export declare function formatCSS(text: string, unit: string): string;
/** Formatter for a language name, or null. */
export declare function builtInFormatter(lang: string): ((text: string, unit: string) => string) | null;
