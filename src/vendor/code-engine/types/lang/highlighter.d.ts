import type { Doc } from '../text/doc.ts';
/** What the highlighter reads of a document: its lines (a worker passes plain lines). */
export type LineSource = Pick<Doc, 'line' | 'lineCount'>;
import type { Language, Token } from './registry.ts';
export type LineTokens = {
    tokens: Token[];
    end: string;
};
export declare class Highlighter {
    doc: LineSource;
    lang: Language;
    cache: Map<string, LineTokens>;
    bracketColors: boolean;
    /** state before line i */
    states: (string | null)[];
    validTo: number;
    staleFrom: number;
    staleValidTo: number;
    /** asks a worker for the states up to a far line */
    far: ((upTo: number) => void) | null;
    constructor(doc: LineSource, lang: Language);
    reset(): void;
    setLanguage(lang: Language): void;
    setBracketColors(on: boolean): void;
    stateBefore(i: number): string;
    /**
     * States worked out elsewhere (the worker), from line 0: taken as far as they go.
     */
    adopt(states: string[]): boolean;
    tokensWith(text: string, state: string): LineTokens;
    /**
     * Language tokens plus bracket tokens (b1/b2/b3 by depth) for brackets in
     * plain code (not in strings, comments or regexes).
     */
    withBrackets(text: string, state: string): LineTokens;
    tokens(i: number): LineTokens;
    /** Lines [line, line+removed) were replaced by `added` lines. */
    splice(line: number, removed: number, added: number): void;
}
