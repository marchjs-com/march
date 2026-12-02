import type { Language, Token } from './registry.ts';
/** @param state "0" code, "1" block comment */
export declare function tokenizeJSON(text: string, state: string): {
    tokens: Token[];
    end: string;
};
export declare const json: Language;
