import type { Editor } from '../editor.ts';
import type { Highlighter } from '../lang/highlighter.ts';
export declare class WorkerHighlight {
    ed: Editor;
    worker: Worker | null;
    pending: {
        id: number;
        upTo: number;
        version: number;
        hl: Highlighter;
    } | null;
    seq: number;
    version: number;
    lastMs: number;
    off: () => void;
    constructor(ed: Editor);
    dispose(): void;
    attach(hl: Highlighter): void;
    request(hl: Highlighter, upTo: number): void;
}
