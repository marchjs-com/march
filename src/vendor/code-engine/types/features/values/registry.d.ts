import type { Token } from '../../lang/registry.ts';
import type { Editor } from '../../editor.ts';
import type { UiKit } from './popup.ts';
/** One recognised value; from/to are columns in the line. */
export interface Found<V = unknown> {
    from: number;
    to: number;
    text: string;
    value: V;
}
export type ValueMatch<V = unknown> = Found<V> & {
    type: ValueType<V>;
};
/** What an editor gets: the value, ways to change it and the UI kit. */
export interface EditorContext<V = unknown> {
    value: V;
    text: string;
    type: ValueType<V>;
    phrases: Record<string, string>;
    set(value: V): void;
    setText(text: string): void;
    commit(): void;
    cancel(): void;
    onPreview(fn: (value: V) => void): void;
    ui: UiKit;
    editor: Editor;
}
/** What a hover card gets. */
export interface HoverContext<V = unknown> {
    value: V;
    text: string;
    type: ValueType<V>;
    phrases: Record<string, string>;
    ui: UiKit;
    editor: Editor;
    reposition(): void;
}
/**
 * tokens: token classes a match may start in ('' = plain code). Default: strings, numbers, plain.
 * click: types without an editor change on click (e.g. booleans).
 * hover: a preview card shown on hover (images, links). link: URL opened by Ctrl+click.
 */
export interface ValueType<V = unknown> {
    name: string;
    label: string;
    priority?: number;
    languages?: string[] | null;
    tokens?: string[];
    find(text: string, tokens: Token[], lang: string): Found<V>[];
    format(value: V, previous: Found<V>): string;
    inline?(value: V): {
        cls: string;
        width: number;
        color?: string;
        icon?: string;
    } | null;
    editor?(ctx: EditorContext<V>): HTMLElement;
    scrub?(value: V, steps: number, fine: boolean): V;
    click?(value: V): V;
    hover?(ctx: HoverContext<V>): HTMLElement;
    link?(value: V, text: string): string | null;
}
export declare function registerValueType<V>(t: ValueType<V>): void;
export declare function getValueType(name: string): ValueType<unknown> | null;
export declare function valueTypes(): ValueType<unknown>[];
/** Token class at a column ('' when outside every token). */
export declare function tokenClassAt(tokens: Token[], col: number): string;
export declare function matchAll<V>(re: RegExp, text: string, parse: (m: RegExpExecArray) => V | null | undefined): Found<V>[];
/**
 * Typed values in one line, without overlaps (higher priority, then longer, wins).
 * lineTokens is the highlighter's (cached) token object.
 */
export declare function findValues(text: string, lineTokens: {
    tokens: Token[];
}, lang: {
    name: string;
    valueTypes?: string[];
}, enabled?: string[] | null): ValueMatch[];
