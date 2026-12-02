import type { Editor } from '../editor.ts';
export type Node = {
    tag: string;
    id: string;
    cls: string[];
    attrs: [string, string | null][];
    text: string | null;
    count: number;
    children: Node[];
    group: boolean;
};
/** Parses an HTML abbreviation into nodes; null when it is not one. */
export declare function parseAbbreviation(src: string): Node[] | null;
/** Snippet text for an HTML abbreviation, or null. */
export declare function expandHtml(abbr: string): string | null;
/** Snippet text for a CSS abbreviation ("m10-20", "d:f", "c#333"), or null. */
export declare function expandCss(abbr: string): string | null;
/**
 * The abbreviation ending at the caret and its snippet, or null.
 */
export declare function emmetAt(ed: Editor, pos: number): {
    from: number;
    snippet: string;
} | null;
