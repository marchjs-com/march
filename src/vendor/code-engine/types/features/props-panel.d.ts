import { sidePanel } from './plugins.ts';
import type { Editor } from '../editor.ts';
export type Attr = {
    name: string;
    from: number;
    to: number;
    kind: 'string' | 'expr' | 'bool';
    value: string;
    quote?: string;
};
/** unclosed: still being written (tagAt with open) */
export type Tag = {
    name: string;
    from: number;
    to: number;
    nameTo: number;
    attrs: Attr[];
    selfClosing: boolean;
    unclosed?: boolean;
};
export type PropInfo = {
    name: string;
    type?: 'string' | 'number' | 'boolean' | 'expr';
    values?: string[];
    doc?: string;
};
/**
 * The opening tag around (or right before) an offset, or null. Strings and {…} with nested braces
 * are skipped while looking for its end.
 */
export declare function tagAt(text: string, pos: number, open?: boolean): Tag | null;
/** Source text of an attribute. */
export declare function attrSource(name: string, kind: 'string' | 'expr' | 'bool', value: string, quote?: string): string;
export declare class PropsPanel {
    ed: Editor;
    panel: ReturnType<typeof sidePanel> | null;
    tag: Tag | null;
    sig: string;
    /** true while the panel itself writes (the change must not redraw the box being typed in) */
    writing: boolean;
    offs: (() => void)[];
    constructor(ed: Editor);
    dispose(): void;
    toggle(): boolean;
    sync(force?: boolean): void;
    draw(): void;
    /** One attribute row. */
    row(name: string, a: Attr | null, info?: PropInfo): HTMLLabelElement;
    /** Writes an attribute (replacing it, or adding it at the end of the tag). */
    set(name: string, kind: 'string' | 'expr' | 'bool', value: string, typing?: boolean): void;
    remove(name: string): void;
}
export declare const PROPS_CSS = "\n.ce-props-tag{font:600 13px var(--ce-font,monospace);color:var(--ce-tag,#c0392b);margin:2px 0 8px}\n.ce-props-row{display:grid;grid-template-columns:96px 1fr 18px;gap:6px;align-items:center;padding:3px 0}\n.ce-props-row span{font:12px var(--ce-font,monospace);color:var(--ce-attr,#986801);overflow:hidden;text-overflow:ellipsis}\n.ce-props-row input[type=checkbox]{justify-self:start;width:auto}\n.ce-props-unset span{opacity:.55}\n.ce-props-code{color:var(--ce-func,#2c5fd6)}\n.ce-props-x{border:0;background:transparent;color:inherit;opacity:.5;cursor:pointer;font-size:14px;padding:0}\n.ce-props-x:hover{opacity:1}\n.ce-props-sub{margin:10px 0 2px;font-size:11px;text-transform:uppercase;letter-spacing:.05em;opacity:.55}\n.ce-props-add{margin-top:10px}\n.ce-props-empty{opacity:.6}\n";
