import { JsonRpc } from './jsonrpc.ts';
import type { Transport } from './jsonrpc.ts';
import type { MarkdownContent, MarkupContent } from './markdown.ts';
import type { Change } from '../state/changes.ts';
import { LspFeatures } from './features.ts';
import type { Editor } from '../editor.ts';
import type { CompletionContext, CompletionItem, CompletionSource } from '../features/complete/sources.ts';
export type LspPosition = {
    line: number;
    character: number;
};
export type LspRange = {
    start: LspPosition;
    end: LspPosition;
};
export type Diagnostic = {
    from: number;
    to: number;
    severity: number;
    message: string;
    source?: string;
    code?: string | number;
};
/** A diagnostic as the server sends it. */
export interface LspDiagnostic {
    range: LspRange;
    severity?: number;
    message: string;
    source?: string;
    code?: string | number;
}
export interface PublishDiagnosticsParams {
    uri: string;
    diagnostics: LspDiagnostic[];
    version?: number | null;
}
export interface LspTextEdit {
    range: LspRange;
    newText: string;
}
export interface LspLocation {
    uri?: string;
    range?: LspRange;
    targetUri?: string;
    targetSelectionRange?: LspRange;
    targetRange?: LspRange;
}
export interface LspCompletionItem {
    label: string;
    kind?: number;
    detail?: string;
    labelDetails?: {
        description?: string;
    };
    documentation?: string | MarkupContent;
    textEdit?: {
        newText: string;
    };
    insertText?: string;
    filterText?: string;
    insertTextFormat?: number;
}
export interface LspCompletionList {
    items?: LspCompletionItem[];
}
export interface LspHover {
    contents?: MarkdownContent;
}
export interface LspParameter {
    label: string | [number, number];
    documentation?: string | MarkupContent;
}
export interface LspSignature {
    label: string;
    parameters?: LspParameter[];
    activeParameter?: number;
    documentation?: string | MarkupContent;
}
export interface LspSignatureHelp {
    signatures?: LspSignature[];
    activeSignature?: number;
    activeParameter?: number;
}
export interface LspSemanticLegend {
    tokenTypes: string[];
    tokenModifiers: string[];
}
/** The parts of the server's capabilities this client reads. */
export interface ServerCapabilities {
    textDocumentSync?: number | {
        change?: number;
    };
    completionProvider?: {
        triggerCharacters?: string[];
    };
    hoverProvider?: unknown;
    signatureHelpProvider?: {
        triggerCharacters?: string[];
        retriggerCharacters?: string[];
    };
    definitionProvider?: unknown;
    documentFormattingProvider?: unknown;
    documentRangeFormattingProvider?: unknown;
    documentOnTypeFormattingProvider?: {
        firstTriggerCharacter: string;
        moreTriggerCharacter?: string[];
    };
    renameProvider?: {
        prepareProvider?: boolean;
    };
    referencesProvider?: unknown;
    documentSymbolProvider?: unknown;
    documentHighlightProvider?: unknown;
    codeActionProvider?: unknown;
    inlayHintProvider?: unknown;
    codeLensProvider?: unknown;
    semanticTokensProvider?: {
        range?: unknown;
        legend?: LspSemanticLegend;
    };
}
export type LspState = 'starting' | 'ready' | 'error' | 'closed';
export interface LspOptions {
    transport: Transport;
    uri?: string;
    languageId?: string;
    rootUri?: string | null;
    initializationOptions?: unknown;
    name?: string;
}
/** The payload of the editor's change event, as far as the client reads it. */
export interface ChangeEventInfo {
    kind?: string;
    changes?: Change[];
}
export interface SyncChange {
    range?: LspRange;
    text: string;
}
export declare class LspClient {
    ed: Editor;
    uri: string;
    languageId: string;
    /** The editor language this server is for (its features stay quiet for other languages). */
    langName: string;
    name: string;
    /** set by dispose (a start still in flight must not bind afterwards) */
    disposed: boolean;
    rpc: JsonRpc;
    opts: LspOptions;
    version: number;
    capabilities: ServerCapabilities;
    state: LspState;
    diagnostics: Diagnostic[];
    /** incremental changes collected before an edit */
    pendingChanges: SyncChange[] | null;
    disposers: (() => void)[];
    sigEl: HTMLElement;
    source: CompletionSource | null;
    hoverEl: HTMLElement | null;
    features: LspFeatures | null;
    hoverAbort: AbortController | null;
    sigAbort: AbortController | null;
    hoverHide: number;
    ready: Promise<void>;
    constructor(ed: Editor, opts: LspOptions);
    start(): Promise<void>;
    status(): {
        state: LspState;
        name: string;
        errors: number;
        warnings: number;
        infos: number;
    };
    dispose(): Promise<void>;
    position(off: number): LspPosition;
    offset(p: LspPosition): number;
    bind(): void;
    complete(ctx: CompletionContext): Promise<CompletionItem[]>;
    /** Hover card: diagnostics under the pointer and the server's hover. */
    hoverAt(x: number, y: number): Promise<void>;
    hideHoverSoon(): void;
    hideHover(): void;
    onTyped(text: string): void;
    signatureHelp(retrigger: boolean): Promise<void>;
    hideSignature(): void;
    onDiagnostics(p: PublishDiagnosticsParams): void;
    /** F8 / Shift+F8. */
    nextProblem(dir: number): boolean;
    /** Alt+F12: shows the definition in place (another file's text comes from the loadUri option). */
    peekDefinition(): Promise<boolean>;
    /** F12: jumps to the definition (other files are reported with the openUri event). */
    goToDefinition(): Promise<boolean>;
}
/** Connects an editor to a language server. */
export declare function connectLsp(ed: Editor, opts: LspOptions): LspClient;
