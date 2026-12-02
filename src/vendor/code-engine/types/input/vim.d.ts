import type { Editor } from '../editor.ts';
export type Motion = {
    to: number;
    linewise?: boolean;
    inclusive?: boolean;
    keepGoal?: boolean;
};
export type VimMode = 'normal' | 'insert' | 'visual' | 'vline';
export declare class Vim {
    ed: Editor;
    mode: VimMode;
    count: string;
    /** pending keys: an operator, "g", "f"/"t"… waiting for more */
    pending: string;
    register: {
        text: string;
        linewise: boolean;
    };
    goalCol: number;
    vAnchor: number;
    /** last f/t/F/T for ; and , */
    lastFind: {
        key: string;
        char: string;
    } | null;
    /** the moving end of a visual selection */
    visualHead: number | undefined;
    countGiven: boolean;
    busy: boolean;
    cmdline: HTMLElement | null;
    status: HTMLElement;
    keys: (e: KeyboardEvent) => boolean;
    prevCaret: Editor['options']['caretStyle'];
    offSel: () => void;
    constructor(ed: Editor);
    dispose(): void;
    setMode(mode: VimMode): void;
    show(): void;
    get doc(): import("../index.ts").Doc;
    get head(): number;
    lineOf(pos: number): number;
    /** Normal mode never rests on a line's end (unless the line is empty). */
    clamp(pos: number): number;
    clampCaret(): void;
    place(pos: number): void;
    /** Character at a document offset ('\n' between lines). */
    ch(pos: number): string | undefined;
    firstNonBlank(line: number): number;
    motion(key: string, n: number, pos: number): Motion | null;
    wordStart(p: number, big: boolean): number;
    wordBack(p: number, big: boolean): number;
    wordEnd(p: number, big: boolean): number;
    /** f t F T: a character on the line. */
    findMotion(key: string, char: string, n: number, pos: number): Motion | null;
    edit(from: number, to: number, insert: string, caret?: number): void;
    yank(text: string, linewise: boolean): void;
    /** Applies an operator to [from, to). */
    operate(op: string, from: number, to: number, linewise: boolean): void;
    /** p / P. */
    paste(before: boolean, n: number): void;
    onKey(e: KeyboardEvent): boolean;
    repeat(fn: () => void): void;
    moveTo(m: Motion): void;
    drawVisual(): void;
    /** The visual selection as [from, to). */
    visualRange(): {
        from: number;
        to: number;
        linewise: boolean;
    };
    handle(key: string): void;
    setVisual(mode: 'visual' | 'vline'): void;
    /** Keys that act on the visual selection. */
    visualKey(key: string, _n: number): void;
    applyMotion(op: string, m: Motion): void;
    replaceChars(c: string, n: number): void;
    toggleCase(from: number, to: number): void;
    openCmdline(prefix?: string): void;
    exCommand(cmd: string): void;
}
export declare class Emacs {
    ed: Editor;
    prefix: string;
    mark: number;
    kill: string;
    keys: (e: KeyboardEvent) => boolean;
    constructor(ed: Editor);
    dispose(): void;
    onKey(e: KeyboardEvent): boolean;
}
export declare const VIM_CSS = "\n.ce-vim-status{position:absolute;right:14px;bottom:8px;z-index:6;padding:2px 8px;border-radius:6px;font-family:system-ui,sans-serif;font-size:12px;font-weight:600;\n background:var(--ce-panel-bg,#fff);color:var(--ce-accent,#2563eb);box-shadow:0 1px 4px rgba(0,0,0,.15);pointer-events:none}\n.ce-vim-status[hidden]{display:none}\n.ce-vim-cmd{position:absolute;left:0;right:0;bottom:0;z-index:30;display:flex;align-items:center;gap:2px;padding:4px 10px;font-family:var(--ce-font,monospace);\n background:var(--ce-panel-bg,#fff);border-top:1px solid var(--ce-panel-border,rgba(0,0,0,.15))}\n.ce-vim-cmd input{flex:1;font:inherit;border:0;outline:none;background:transparent;color:inherit}\n";
