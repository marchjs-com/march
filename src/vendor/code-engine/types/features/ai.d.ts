import { sidePanel } from './plugins.ts';
import type { Editor } from '../editor.ts';
import type { GhostProvider } from './ghost.ts';
export type ChatMessage = {
    role: 'user' | 'assistant';
    content: string;
};
export type AiRequest = {
    task: 'explain' | 'edit' | 'chat' | 'complete';
    instruction?: string;
    selection: string;
    before: string;
    after: string;
    language: string;
    fileName: string;
    messages?: ChatMessage[];
    signal: AbortSignal;
};
export type AiProvider = (req: AiRequest) => AsyncIterable<string> | Promise<string> | string;
/** Text from a provider, chunk by chunk (it may stream or answer at once). */
export declare function runProvider(provider: AiProvider, req: AiRequest, onText: (text: string) => void): Promise<string>;
/** The code inside the first fenced block of an answer, or the answer. */
export declare function codeOf(s: string): string;
export declare class Ai {
    ed: Editor;
    messages: ChatMessage[];
    abort: AbortController | null;
    panel: ReturnType<typeof sidePanel> | null;
    constructor(ed: Editor);
    dispose(): void;
    get provider(): AiProvider | null;
    request(task: AiRequest['task'], instruction?: string): AiRequest;
    ready(): boolean;
    open(): {
        el: HTMLElement;
        body: HTMLElement;
        close: () => void;
    };
    /** Explains the selection (or the caret's line). */
    explain(): Promise<boolean>;
    /** Ctrl+I: an instruction for the selection; the answer becomes a change to accept or reject. */
    edit(): boolean;
    runEdit(instruction: string): Promise<void>;
    /** The chat beside the code. */
    chat(): boolean;
}
/**
 * Inline suggestions from the AI provider (for inlineSuggestProviders): the rest of the line or block.
 */
export declare function aiGhostProvider(provider: AiProvider): GhostProvider;
export declare const AI_CSS = "\n.ce-ai-ask{position:absolute;z-index:32;display:flex;align-items:center;gap:6px;width:min(460px,calc(100% - 24px));padding:5px 8px;border-radius:10px;background:var(--ce-panel-bg,#fff);\n border:1px solid #7c3aed;box-shadow:0 8px 24px rgba(124,58,237,.25);color:#7c3aed;font:13px system-ui,sans-serif}\n.ce-ai-ask input{flex:1;border:0;outline:none;background:transparent;color:var(--ce-fg,#222);font:inherit}\n.ce-ai-q{font-weight:600;color:#7c3aed;margin-bottom:6px}\n.ce-ai-diff{white-space:pre-wrap;font:12px/1.5 var(--ce-font,monospace);background:rgba(127,127,127,.08);border-radius:6px;padding:8px;max-height:50vh;overflow:auto}\n.ce-ai-diff ins{background:rgba(46,160,67,.22);text-decoration:none}\n.ce-ai-diff del{background:rgba(229,72,77,.2)}\n.ce-ai-diff hr{border:0;border-top:1px dashed rgba(127,127,127,.4);margin:6px 0}\n.ce-ai-bar{display:flex;gap:6px;margin-top:8px}\n.ce-ai-answer{font-size:13px}\n.ce-ai-answer pre,.ce-ai-msg pre{white-space:pre-wrap;font:12px/1.45 var(--ce-font,monospace);background:rgba(127,127,127,.1);padding:6px 8px;border-radius:6px}\n.ce-ai-log{display:flex;flex-direction:column;gap:8px;max-height:calc(100% - 110px);overflow:auto;margin-bottom:8px}\n.ce-ai-msg{padding:6px 9px;border-radius:10px;font-size:13px;line-height:1.45}\n.ce-ai-msg p{margin:0 0 6px}\n.ce-ai-user{align-self:flex-end;background:#7c3aed;color:#fff;max-width:85%;white-space:pre-wrap}\n.ce-ai-assistant{background:rgba(127,127,127,.1)}\n.ce-ai-insert{margin:2px 0 6px}\n.ce-ai-hint{font-size:11px;opacity:.6;margin-top:4px}\n";
