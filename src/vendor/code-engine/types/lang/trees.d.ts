import type { Node } from './js-tree.ts';
export type SyntaxError = {
    from: number;
    to: number;
    message: string;
};
export type ParseResult = {
    tree: Node;
    errors: SyntaxError[];
};
export declare function parseJson(text: string): ParseResult;
export declare function parseCss(text: string): ParseResult;
export type PyTok = {
    t: 'name' | 'num' | 'str' | 'op' | 'nl' | 'indent' | 'dedent' | 'end';
    v: string;
    from: number;
    to: number;
};
export declare function parsePython(text: string): ParseResult;
export declare function parseHtml(text: string): ParseResult;
export declare function parseMarkdown(text: string): ParseResult;
/** Parsers by editor language name. */
export declare const PARSERS: Record<string, (text: string) => ParseResult>;
