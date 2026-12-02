import { LineMarks } from '../state/line-marks.ts';
import type { Token } from './semantic.ts';
import type { LspClient, LspRange, LspTextEdit } from './client.ts';
import type { Editor } from '../editor.ts';
import type { Change } from '../state/changes.ts';
import type { InlineWidget } from '../view/row.ts';
/** A document symbol (the hierarchical form; flat symbol information is converted on load). */
export interface Sym {
    name: string;
    kind: number;
    detail?: string;
    range: LspRange;
    selectionRange: LspRange;
    children?: Sym[];
    location?: {
        range: LspRange;
    };
}
/** A workspace edit: edits per file, or a list of per-file edits. */
export interface LspWorkspaceEdit {
    changes?: Record<string, LspTextEdit[]>;
    documentChanges?: {
        textDocument?: {
            uri: string;
        };
        edits: LspTextEdit[];
    }[];
}
export interface LspCodeAction {
    title: string;
    kind?: string;
    edit?: LspWorkspaceEdit;
    command?: unknown;
}
export declare class LspFeatures {
    c: LspClient;
    ed: Editor;
    symbols: Sym[];
    symbolsVersion: number;
    highlights: {
        from: number;
        to: number;
        write: boolean;
    }[];
    inlays: LineMarks<{
        label: string;
    }>;
    lenses: LineMarks<{
        label: string;
    }>;
    /** Semantic tokens (length, highlighter class), anchored like the hints. */
    semantic: LineMarks<{
        len: number;
        c: string;
    }>;
    /** Lines the semantic tokens were asked for. */
    semRange: number[];
    actions: LspCodeAction[];
    timers: Record<string, number>;
    widthCache: Map<string, number>;
    crumbs: HTMLElement;
    bulb: HTMLElement;
    /** Line the bulb belongs to; it is re-placed after every draw (inlay hints can widen the line). */
    bulbLine: number;
    offUpdate: () => void;
    offBefore: () => void;
    offZoom: () => void;
    offTypeFmt: () => void;
    offPasteFmt: () => void;
    offSet: () => void;
    offScroll: () => void;
    constructor(client: LspClient);
    placeBulb(): void;
    get caps(): import("./client.ts").ServerCapabilities;
    later(key: string, ms: number, fn: () => void): void;
    /** Called when the document or the selection changes. */
    refresh(docChanged: boolean): void;
    dispose(): void;
    /** Applies LSP TextEdits for this document as one undoable step. */
    applyEdits(edits: LspTextEdit[], kind: string): number;
    applyWorkspaceEdit(we: LspWorkspaceEdit | null | undefined, kind: string): number;
    /** Formats the document or the selection. */
    format(selection: boolean): Promise<boolean>;
    /** @param ch the character just typed */
    formatOnType(ch: string): Promise<void>;
    /** @param changes the paste, in the text before it */
    formatPasted(changes: Change[]): Promise<void>;
    rename(): Promise<boolean>;
    /** Shift+F12. */
    references(at?: number): Promise<boolean>;
    loadSymbols(): Promise<void>;
    /** Symbols enclosing an offset, outermost first. */
    pathAt(pos: number): Sym[];
    drawCrumbs(): void;
    jump(s: Sym): void;
    /** Ctrl+Shift+O. */
    goToSymbol(): Promise<boolean>;
    loadHighlights(): Promise<void>;
    loadActions(): Promise<void>;
    /** Ctrl+. or the bulb. */
    showCodeActions(): Promise<boolean>;
    loadInlays(): Promise<void>;
    loadLenses(): Promise<void>;
    /** Width of a hint label (cached: the widget provider runs for every line drawn). */
    labelWidth(label: string, scale: number): number;
    /** Hints and lenses per line, to re-lay out only what changed. */
    sigs(): Map<number, string>;
    visibleLines(): number[];
    checkSemanticRange(): void;
    loadSemantic(): Promise<void>;
    /** The line's tokens with the semantic ones laid over. */
    semanticFor(line: number, tokens: Token[]): Token[];
    /** A signature of the semantic tokens on a line (part of the line's layout key). */
    semanticSig(line: number): string;
    /** Re-lays out only the lines whose hints or lenses changed (line keys include the widgets).
     * @param old sigs() before the update */
    relayout(old: Map<number, string>): void;
    /** Inline widgets for a line: inlay hints, and a code lens at the end. */
    widgets(line: number, text: string, limit?: number): InlineWidget[];
}
