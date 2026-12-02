import type { Language, Token } from './registry.ts';
/** @param state "m,depth" (m 1 = inside a block comment) */
export declare function tokenizeCSS(text: string, state: string): {
    tokens: Token[];
    end: string;
};
export declare const css: Language;
