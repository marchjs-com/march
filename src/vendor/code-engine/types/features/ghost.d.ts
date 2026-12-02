import type { Editor } from '../editor.ts';
import type { InlineWidget } from '../view/row.ts';
export type GhostContext = {
    editor: Editor;
    pos: number;
    line: number;
    col: number;
    lineText: string;
    before: string;
    signal: AbortSignal;
};
export type GhostProvider = (ctx: GhostContext) => string | null | undefined | Promise<string | null | undefined>;
export declare class GhostText {
    ed: Editor;
    current: {
        pos: number;
        text: string;
    } | null;
    timer: number;
    abort: AbortController | null;
    accepting: boolean;
    off: () => void;
    keys: (e: KeyboardEvent) => boolean;
    constructor(ed: Editor);
    dispose(): void;
    /** True while the caret sits at the suggestion, or just after typing its first characters. */
    typedInto(): boolean;
    get providers(): GhostProvider[];
    onTyped(): void;
    request(): Promise<void>;
    show(pos: number, text: string): void;
    cancel(): void;
    clear(): void;
    relayout(pos: number): void;
    /** The widget for a line, if the suggestion is on it. */
    widget(line: number): InlineWidget | null;
    /** Accepts all of it, or one word. */
    accept(word?: boolean): boolean;
    onKey(e: KeyboardEvent): boolean;
}
/**
 * Demo provider without a model: when the line so far starts like an earlier line of the
 * document, it proposes the rest of that line (the nearest one above wins). Good for repetitive
 * code; a real AI provider has the same shape.
 */
export declare function historyProvider(ctx: GhostContext): string | null;
export declare const GHOST_CSS = "\n.ce-ghost::after{content:attr(data-label);position:absolute;left:0;top:0;white-space:pre;color:var(--ce-ghost,var(--ce-fg,#222));opacity:var(--ce-ghost-opacity,.42)}\n.ce-ghost{cursor:text}\n";
