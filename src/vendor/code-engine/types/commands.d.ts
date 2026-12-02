import type { Editor } from './editor.ts';
export declare function clusterStep(ed: Editor, pos: number, dir: number): number;
export declare function wordStep(ed: Editor, pos: number, dir: number): number;
export declare function unitRange(ed: Editor, pos: number, unit: 'word' | 'line'): {
    from: number;
    to: number;
};
export declare function insertText(ed: Editor, text: string, kind?: string): void;
/** Lines covered by the selection (a range ending at column 0 does not take that line). */
export declare function coveredLines(ed: Editor): number[];
export declare const escapeRe: (s: string) => string;
/** Human label for a command name ("sortLinesAsc" → "Sort lines asc"). */
export declare function commandLabel(ed: Editor, name: string): string;
/** Key binding shown next to a command. */
export declare function bindingOf(ed: Editor, name: string): string;
export declare const commands: Record<string, (ed: Editor) => boolean | void>;
