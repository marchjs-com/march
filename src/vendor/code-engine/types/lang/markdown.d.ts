import type { Language, Token } from './registry.ts';
/**
 * state: '' text, or 'f<fence>|<lang>|<inner state>' inside a fenced block.
 */
export declare function tokenizeMarkdown(text: string, state: string): {
    tokens: Token[];
    end: string;
};
export declare const markdown: Language;
