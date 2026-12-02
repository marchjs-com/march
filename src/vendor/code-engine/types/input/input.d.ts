import type { Editor } from '../editor.ts';
export declare class InputHandler {
    ed: Editor;
    composition: {
        ranges: {
            from: number;
            to: number;
        }[];
    } | null;
    mirror: {
        value: string;
        start: number;
    };
    /** what several carets copied last (one piece each) */
    lastCopy: {
        text: string;
        parts: string[];
    } | null;
    menuMode: boolean;
    bound: [EventTarget, string, EventListener][];
    constructor(ed: Editor);
    /** Puts the caret's line (or the selected lines) into the textarea with the real selection. */
    sync(): void;
    onKeyDown(e: KeyboardEvent): void;
    onBeforeInput(e: InputEvent): void;
    onInput(): void;
    /** Typing; tells listeners (completion) what was typed. */
    typeText(text: string): void;
    /** Typing with auto-close, type-over and wrap-selection. */
    typeTextInner(text: string): void;
    onCompositionStart(): void;
    onCompositionUpdate(data: string): void;
    onCompositionEnd(data: string): void;
    cancelComposition(): void;
    onCopy(e: ClipboardEvent, cut: boolean): void;
    onPaste(e: ClipboardEvent): void;
    /** Pastes plain text at every caret (warnings, smart indentation, one piece per caret). */
    pasteText(text: string): void;
    openContextMenu(e: MouseEvent): void;
    endMenuMode(): void;
    onSelectAllCheck(): void;
    dispose(): void;
}
