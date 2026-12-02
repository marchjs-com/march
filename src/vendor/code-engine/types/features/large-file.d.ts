import type { Editor, EditorOptions } from '../editor.ts';
/** Features that read the whole text or every visible character, off in large file mode. */
export declare const HEAVY: readonly ["wrap", "minimap", "overviewRuler", "stickyScroll", "inlineValues", "lint", "spellCheck", "semanticHighlighting", "changeMarkers", "complexityHints", "bracketColors", "highlightOccurrences", "codeLens", "inlayHints", "csvAlign", "dataUriFolding", "imageThumbnails", "todoHighlights", "valueEditors", "colorSwatches", "indentGuides", "mergeConflicts", "timeMachine"];
/** An option the mode turns off (each is a boolean option of the editor). */
type HeavyOption = (typeof HEAVY)[number];
export declare class LargeFile {
    ed: Editor;
    on: boolean;
    /** user settings before the mode */
    saved: Partial<Pick<EditorOptions, HeavyOption>> | null;
    /** language the document really has (colouring is off in the mode) */
    language: string;
    forced: boolean;
    applying: boolean;
    off: () => void;
    constructor(ed: Editor);
    dispose(): void;
    /** Enters or leaves the mode for the current size. */
    check(): void;
    enter(): void;
    /** Back to the user's settings (forced: for this document even though it is large). */
    leave(forced?: boolean): boolean;
    toggle(): boolean;
}
export {};
