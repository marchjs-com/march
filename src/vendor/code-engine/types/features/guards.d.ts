import { LineMarks } from '../state/line-marks.ts';
import type { Editor } from '../editor.ts';
import type { Change } from '../state/changes.ts';
import type { InlineWidget } from '../view/row.ts';
export declare class Guards {
    ed: Editor;
    readOnly: {
        from: number;
        to: number;
    }[];
    notes: LineMarks<{
        text: string;
    }>;
    /** newest first */
    clips: string[];
    off: () => void;
    constructor(ed: Editor);
    dispose(): void;
    setReadOnlyRanges(ranges: {
        from: number;
        to: number;
    }[]): void;
    /** The read-only range a user edit would change, or null. */
    blocking(changes: Change[], kind: string): {
        from: number;
        to: number;
    } | null;
    /** Notes as [{line, text}]. */
    getNotes(): {
        line: number;
        text: string;
    }[];
    setNotes(notes: {
        line: number;
        text: string;
    }[]): void;
    /** Adds or edits the note of a line in a small box (empty text removes it). */
    editNote(line: number): Promise<void>;
    /** The note widget at a line's end. */
    noteWidget(line: number, lineText: string): InlineWidget | null;
    /** Removes the note of a line. */
    removeNote(line: number): boolean;
    showNotes(): boolean;
    remember(text: string): void;
    pasteFromHistory(): Promise<boolean>;
}
export declare const GUARDS_CSS = "\n.ce-readonly{position:absolute;background:repeating-linear-gradient(135deg,var(--ce-readonly,rgba(128,128,128,.18)) 0 5px,transparent 5px 10px)}\n.ce-note{cursor:pointer}\n.ce-note::after{content:attr(data-label);position:absolute;left:8px;right:0;top:2px;bottom:2px;display:flex;align-items:center;padding:0 7px;border-radius:6px;\n font-family:system-ui,sans-serif;font-size:.78em;white-space:nowrap;overflow:hidden;color:#713f12;background:var(--ce-note-bg,#fef3c7);box-shadow:0 1px 2px rgba(0,0,0,.12)}\n.ce-note:hover::after{box-shadow:0 0 0 1px #d97706}\n";
