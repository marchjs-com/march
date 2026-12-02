import type { Editor, VisibleRow } from '../editor.ts';
import type { Token } from '../lang/registry.ts';
import type { Rect } from '../view/dom-renderer.ts';
export type Fix = {
    from: number;
    to: number;
    insert: string;
};
export type Diagnostic = {
    from: number;
    to: number;
    severity: number;
    message: string;
    source?: string;
    code?: string;
    fix?: Fix[];
};
export type LintSource = (ctx: {
    text: string;
    lines: string[];
    language: string;
    tokens: (line: number) => Token[];
}) => Diagnostic[] | Promise<Diagnostic[]>;
/** Common typos: wrong → right. */
export declare const TYPOS: Record<string, string>;
export declare class Linter {
    ed: Editor;
    diagnostics: Diagnostic[];
    timer: number;
    run: number;
    tip: HTMLElement | null;
    hoverRaf: number;
    off: () => void;
    constructor(ed: Editor);
    dispose(): void;
    hover(x: number, y: number): void;
    hideTip(): void;
    schedule(delay?: number): void;
    lint(): Promise<void>;
    decorate(visible: VisibleRow[], rects: Rect[]): void;
    /** Fixes of every problem (or those at a position) in one edit. */
    fixAll(at?: number): boolean;
}
export declare const LINT_CSS = "\n/* Squiggles (also without a language server). */\n.ce-diag{background-repeat:repeat-x;background-position:0 100%;background-size:6px 3px}\n.ce-diag-1{background-image:url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='6' height='3'%3E%3Cpath d='M0 3 L1.5 0 L3 3 L4.5 0 L6 3' fill='none' stroke='%23e11d48' stroke-width='1'/%3E%3C/svg%3E\")}\n.ce-diag-2{background-image:url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='6' height='3'%3E%3Cpath d='M0 3 L1.5 0 L3 3 L4.5 0 L6 3' fill='none' stroke='%23d97706' stroke-width='1'/%3E%3C/svg%3E\")}\n.ce-diag-3,.ce-diag-4{background-image:url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='6' height='3'%3E%3Cpath d='M0 2.5 H6' stroke='%232563eb' stroke-width='1' stroke-dasharray='1 2'/%3E%3C/svg%3E\")}\n.ce-diag.ce-diag-spell{background-image:url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='6' height='3'%3E%3Cpath d='M0 3 L1.5 0 L3 3 L4.5 0 L6 3' fill='none' stroke='%232f9e44' stroke-width='1'/%3E%3C/svg%3E\")}\n.ce-lint-tip{position:absolute;z-index:30;max-width:420px;padding:5px 9px;border-radius:7px;background:var(--ce-popup-bg,#fff);color:var(--ce-fg,#222);border:1px solid var(--ce-panel-border,rgba(0,0,0,.15));\n box-shadow:0 6px 18px rgba(0,0,0,.16);font:12px system-ui,sans-serif;pointer-events:none}\n";
