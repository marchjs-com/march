/** LSP MarkedString: a string or a fenced code piece. */
export type MarkedString = string | {
    language: string;
    value: string;
};
/** LSP MarkupContent. */
export interface MarkupContent {
    kind?: string;
    value: string;
}
/** LSP hover contents / documentation: MarkupContent, MarkedString or MarkedString[]. */
export type MarkdownContent = MarkupContent | MarkedString | MarkedString[];
export declare function renderMarkdown(content: MarkdownContent, defaultLang?: string): HTMLElement;
export declare const MARKDOWN_CSS = "\n.ce-md{font:13px/1.45 system-ui,-apple-system,\"Segoe UI\",sans-serif;max-width:440px}\n.ce-md p{margin:4px 0}\n.ce-md ul{margin:4px 0;padding-left:18px}\n.ce-md hr{border:0;border-top:1px solid var(--ce-panel-border,rgba(0,0,0,.1));margin:6px 0}\n.ce-md code{font:12px var(--ce-font,Consolas,monospace);background:var(--ce-panel-hover,rgba(0,0,0,.06));padding:0 4px;border-radius:4px}\n.ce-md-code{margin:2px 0 6px;padding:6px 8px;border-radius:8px;background:var(--ce-bg,#fafafa);white-space:pre-wrap;word-break:break-word;\n font:12.5px/1.45 var(--ce-font,Consolas,monospace);max-height:220px;overflow:auto}\n.ce-md-link{color:var(--ce-accent,#2563eb);text-decoration:underline dotted}\n";
