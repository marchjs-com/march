import type { Editor } from '../editor.ts';
export declare function toggleTabFocus(ed: Editor): boolean;
/** Focusable parts of the editor in visiting order, the text first. */
export declare function focusRegions(ed: Editor): HTMLElement[];
/** Moves the focus to the next (dir 1) or previous (-1) part. */
export declare function cycleFocus(ed: Editor, dir: number): boolean;
/** F6 anywhere inside the editor (the parts outside the text area have no keymap). */
export declare function installKeyboardHelp(ed: Editor): () => void;
/**
 * After a command done with the mouse: "Tip: Ctrl+/ does this too", once per command.
 */
export declare function shortcutHint(ed: Editor, command: string): boolean;
/** Forgets which hints were shown (tests). */
export declare function resetShortcutHints(): void;
