import type { Editor } from '../editor.ts';
/** Print document for the editor's text. */
export declare function printHtml(ed: Editor, o?: {
    title?: string;
    maxLines?: number;
}): string;
/** Opens the print dialog. */
export declare function printCode(ed: Editor): boolean;
