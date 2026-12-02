import { Editor } from '../editor.ts';
export interface MergeLabels {
    ours?: string;
    theirs?: string;
    base?: string;
    showBase?: boolean;
}
export interface MergeOptions {
    base: string;
    ours: string;
    theirs: string;
    language?: string;
    labels?: {
        ours?: string;
        theirs?: string;
        base?: string;
    };
    locale?: string;
    showBase?: boolean;
}
/** diff3 over lines. */
export declare function merge3(base: string, ours: string, theirs: string, labels?: MergeLabels): {
    text: string;
    conflicts: number;
};
export declare class MergeView {
    host: HTMLElement;
    o: MergeOptions;
    t: Record<string, string>;
    resultHead: HTMLElement;
    left: Editor;
    right: Editor;
    result: Editor;
    count: HTMLElement;
    update: () => void;
    off: () => void;
    constructor(host: HTMLElement, o: MergeOptions);
    /** The merged text. */
    getValue(): string;
    dispose(): void;
}
export declare const MERGE_CSS = "\n.ce-merge{display:grid;grid-template-columns:1fr 1.2fr 1fr;gap:0;min-height:0}\n.ce-merge-col{display:flex;flex-direction:column;min-width:0;min-height:0;border-left:1px solid var(--ce-panel-border,rgba(0,0,0,.1))}\n.ce-merge-col:first-child{border-left:0}\n.ce-merge-head{display:flex;align-items:center;gap:6px;padding:6px 10px;font:600 12px system-ui,sans-serif;border-bottom:1px solid var(--ce-panel-border,rgba(0,0,0,.1))}\n.ce-merge-ours .ce-merge-head{color:#1971c2}.ce-merge-theirs .ce-merge-head{color:#2f9e44}\n.ce-merge-head button{margin-left:auto;font:inherit;font-weight:500;font-size:11.5px;padding:2px 8px;border-radius:6px;border:1px solid rgba(127,127,127,.35);background:transparent;color:inherit;cursor:pointer}\n.ce-merge-open{color:#e8590c}.ce-merge-done{color:#2f9e44}\n.ce-merge-ed{flex:1;min-height:0;display:flex}\n.ce-merge-ed>.ce,.ce-merge-ed.ce{flex:1;height:100%}\n.ce-merge-chg-ours{position:absolute;background:rgba(25,113,194,.1);box-shadow:inset 3px 0 0 #1971c2}\n.ce-merge-chg-theirs{position:absolute;background:rgba(47,158,68,.1);box-shadow:inset 3px 0 0 #2f9e44}\n";
