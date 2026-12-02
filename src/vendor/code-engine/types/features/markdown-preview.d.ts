import type { Editor } from '../editor.ts';
/** Inline Markdown: code, images, links, bold, italic, strike, autolinks. */
export declare function inline(s: string): string;
/** Markdown to HTML; every block has data-line (its first source line). */
export declare function markdownToHtml(md: string): string;
export declare class MarkdownPreview {
    ed: Editor;
    el: HTMLDivElement;
    timer: number;
    lastTop: number;
    offs: (() => void)[];
    blocks: HTMLElement[] | undefined;
    constructor(ed: Editor);
    draw(): void;
    /** Scrolls the preview to the block of the editor's top line. */
    follow(): void;
    dispose(): void;
}
export declare const MDPREVIEW_CSS = "\n.ce-mdpreview{flex:0 0 46%;order:5;min-width:0;overflow:auto;box-sizing:border-box;padding:14px 22px 40px;border-left:1px solid var(--ce-panel-border,rgba(0,0,0,.1));\n background:var(--ce-bg,#fff);color:var(--ce-fg,#1f2328);font:14.5px/1.6 system-ui,-apple-system,\"Segoe UI\",sans-serif;cursor:default}\n.ce-with-preview .ce-minimap{display:none}\n.ce-with-preview.ce-has-minimap .ce-scroller{margin-right:0}\n.ce-mdpreview :where(h1,h2,h3,h4,h5,h6){line-height:1.25;margin:1.1em 0 .5em;font-weight:650}\n.ce-mdpreview h1{font-size:1.8em;border-bottom:1px solid var(--ce-panel-border,rgba(0,0,0,.1));padding-bottom:.25em}\n.ce-mdpreview h2{font-size:1.4em;border-bottom:1px solid var(--ce-panel-border,rgba(0,0,0,.08));padding-bottom:.2em}\n.ce-mdpreview :where(p,ul,ol,blockquote,pre,table){margin:0 0 .9em}\n.ce-mdpreview code{font-family:var(--ce-font,Consolas,monospace);font-size:.88em;background:rgba(127,127,127,.14);padding:.1em .35em;border-radius:4px}\n.ce-mdpreview pre{background:rgba(127,127,127,.1);padding:10px 12px;border-radius:8px;overflow:auto}\n.ce-mdpreview pre code{background:none;padding:0;font-size:.86em;line-height:1.5}\n.ce-mdpreview blockquote{margin-left:0;padding:0 1em;border-left:4px solid rgba(127,127,127,.35);color:color-mix(in srgb,currentColor 75%,transparent)}\n.ce-mdpreview table{border-collapse:collapse}\n.ce-mdpreview :where(th,td){border:1px solid rgba(127,127,127,.3);padding:4px 10px}\n.ce-mdpreview th{background:rgba(127,127,127,.1)}\n.ce-mdpreview img{max-width:100%}\n.ce-mdpreview a{color:var(--ce-link,#2563eb)}\n.ce-mdpreview li.task{list-style:none;margin-left:-1.3em}\n.ce-mdpreview hr{border:0;border-top:1px solid rgba(127,127,127,.35);margin:1.4em 0}\n.ce-mdpreview [data-line]{cursor:pointer}\n";
