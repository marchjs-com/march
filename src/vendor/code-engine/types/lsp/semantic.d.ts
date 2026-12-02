export type Token = {
    from: number;
    to: number;
    c: string;
};
/** LSP token types and modifiers this client understands (the server's legend maps onto these). */
export declare const TOKEN_TYPES: string[];
export declare const TOKEN_MODIFIERS: string[];
/** Highlighter class for a semantic token, or null to keep the syntax colour. */
export declare function classFor(type: string, mods: string[]): string | null;
/** Lays semantic ranges (columns in the line) over the highlighter's tokens: tokens sorted (plain text may have none), ranges sorted. */
export declare function overlay(tokens: Token[], ranges: Token[]): Token[];
