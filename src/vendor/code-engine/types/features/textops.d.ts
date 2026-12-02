export declare function changeCase(s: string, mode: 'upper' | 'lower' | 'title', locale?: string): string;
export declare function sortLines(lines: string[], mode: 'asc' | 'desc' | 'unique' | 'reverse' | 'shuffle', locale?: string): string[];
/** Joins lines with single spaces (trims the joined parts). */
export declare function joinLines(lines: string[]): string;
/**
 * Guesses indentation: tabs vs spaces and the width, from line-to-line indent changes.
 */
export declare function detectIndent(lines: string[]): {
    insertSpaces: boolean;
    tabSize: number;
} | null;
/** Converts leading indentation. */
export declare function convertIndent(lines: string[], toSpaces: boolean, tabSize: number): string[];
/**
 * Re-indents pasted multi-line text so its block sits at `indent`
 * (the first line goes where the caret is; the rest keep their relative depth).
 */
export declare function reindentPaste(text: string, indent: string): string;
/** Replacement that follows the case pattern of the matched text. */
export declare function preserveCase(matched: string, replacement: string, locale?: string): string;
/**
 * Next subword boundary (camelCase, snake_case, kebab, digits) from col.
 */
export declare function subwordStep(text: string, col: number, dir: number): number;
/** Majority line ending of a raw text. */
export declare function detectEol(raw: string): '\n' | '\r\n';
/** Lines with trailing whitespace removed. */
export declare const trimTrailing: (lines: string[]) => string[];
/** Plain text from an HTML clipboard fragment (rich paste). */
export declare function htmlToText(html: string): string;
