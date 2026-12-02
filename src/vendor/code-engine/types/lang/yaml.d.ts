import type { Language, Token } from './registry.ts';
/**
 * state: '' plain · 'b<n>' block scalar whose parent sits at indent n ·
 * 'q"' / "q'" quoted string continuing.
 */
export declare function tokenizeYAML(text: string, state: string): {
    tokens: Token[];
    end: string;
};
export declare const yaml: Language;
