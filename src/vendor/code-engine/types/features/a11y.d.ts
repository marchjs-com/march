import type { Editor } from '../editor.ts';
/** A soft tone (or two). `len` is in seconds. */
export declare function tone(freqs: number[], len?: number, type?: OscillatorType): void;
/** Sounds per event. */
export declare const CUES: Record<string, () => void>;
export declare class Accessibility {
    ed: Editor;
    line: number;
    viewEl: HTMLElement | null;
    off: () => void;
    constructor(ed: Editor);
    dispose(): void;
    cue(name: string): void;
    /** What is special about a line: problems, breakpoint, fold. */
    lineFacts(line: number): {
        diags: import("../lsp/client.ts").Diagnostic[];
        worst: number;
        breakpoint: boolean;
        folded: boolean;
    };
    onCaret(): void;
    /** Alt+F2: the whole text as a plain read-only text box. */
    openView(): boolean;
    /** `pos`: the caret to take back. */
    closeView(pos?: number): void;
}
export declare const A11Y_CSS = "\n.ce-a11yview{position:absolute;inset:0;z-index:40;display:flex;flex-direction:column;background:var(--ce-bg,#fff)}\n.ce-a11yview-head{padding:6px 10px;font:12px system-ui,sans-serif;color:var(--ce-gutter-fg,#777);border-bottom:1px solid var(--ce-panel-border,rgba(0,0,0,.1))}\n.ce-a11yview textarea{flex:1;resize:none;border:0;outline:none;padding:8px 12px;font:inherit;font-size:var(--ce-font-size,14px);line-height:var(--ce-line-height,20px);\n background:transparent;color:inherit;white-space:pre;tab-size:4}\n.ce-sr .ce-row,.ce-sr .ce-caret{transition:none!important;animation:none!important}\n";
