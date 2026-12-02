import type { Token } from './registry.ts';
/**
 * re is sticky (/y). Without `close` the match itself is the token. With `close`
 * the token runs to the closing text: esc 1 = backslash escapes, 2 = a doubled
 * close escapes (SQL '', C# ""), 0 = none. `multi` lets it continue on the next
 * line; `nest` counts nested openers (Rust block comments); `heredoc` closes only
 * on a line that starts with the closing word and begins on the next line.
 */
export interface Rule {
    re: RegExp;
    c: string;
    close?: string | ((m: RegExpExecArray) => string);
    esc?: 0 | 1 | 2;
    multi?: boolean;
    nest?: string;
    heredoc?: boolean;
}
/**
 * `bang`: name! is a macro call (Rust). `commands`: shell mode, the first word of a
 * command is a call (f); after a keyword in this set a command starts again.
 * `arrow`: a name after -> is a property (PHP). `tightCalls`: only name( with no space is a call (SQL).
 */
export interface Spec {
    rules: Rule[];
    keywords: Set<string>;
    types?: Set<string>;
    caseInsensitive?: boolean;
    capTypes?: boolean;
    ident?: RegExp;
    bang?: boolean;
    commands?: Set<string>;
    arrow?: boolean;
    tightCalls?: boolean;
}
export declare const NUMBER: RegExp;
export declare function makeTokenizer(spec: Spec): (text: string, state: string) => {
    tokens: Token[];
    end: string;
};
export declare const words: (words: string) => Set<string>;
/** Standard C-like brackets, pairs and indentation rules. */
export declare const CLIKE: {
    brackets: string;
    closePairs: {
        '(': string;
        '[': string;
        '{': string;
        '"': string;
        "'": string;
    };
    indentAfter: RegExp;
    outdentOn: RegExp;
};
