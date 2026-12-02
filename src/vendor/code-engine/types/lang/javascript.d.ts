import type { Language, Token } from './registry.ts';
/**
 * state "m,tag,brace": m 0 code / 1 block comment / 2 template;
 * tag = inside a JSX tag; brace = {} depth inside that tag.
 */
export declare function tokenizeJS(text: string, state: string): {
    tokens: Token[];
    end: string;
};
export declare const javascript: Language;
