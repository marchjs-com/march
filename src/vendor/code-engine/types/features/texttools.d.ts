import type { Editor } from '../editor.ts';
/** Words of an identifier or phrase: "parseHTTPResponse2" → parse, HTTP, Response2. */
export declare function splitWords(s: string): string[];
export type NameCase = 'camel' | 'pascal' | 'snake' | 'kebab' | 'constant' | 'dot' | 'title';
export declare function toNameCase(s: string, kind: NameCase, locale?: string): string;
/** UTF-8 safe base64. */
export declare function base64Encode(s: string): string;
export declare function base64Decode(s: string): string;
/** Pretty or minified JSON (throws on invalid JSON). indent null = minify */
export declare function jsonFormat(s: string, indent: number | null): string;
/**
 * Pads lines so that their first separator ("=", ":", "=>"…) lines up. Lines without it stay.
 * `sep` is chosen automatically when omitted: "=" if any line has one, else ":"
 */
export declare function alignLines(lines: string[], sep?: string): string[];
/** Statistics of a text: lines, words, characters (graphemes), reading time in minutes (200 wpm). */
export declare function textStats(text: string): {
    lines: number;
    words: number;
    chars: number;
    minutes: number;
};
/** Does a text look like it holds a secret (key, token, password)? */
export declare function looksSecret(text: string): boolean;
/** Cyclomatic complexity estimate of a block of code: 1 + branches. */
export declare function complexity(code: string): number;
/** Commands added to the editor's command table. */
export declare const textCommands: Record<string, (ed: Editor) => unknown>;
