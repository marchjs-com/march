import type { Editor } from '../../editor.ts';
export type ItemKind = 'keyword' | 'word' | 'snippet' | 'function' | 'method' | 'property' | 'variable' | 'class' | 'component' | 'module' | 'value' | 'color' | 'unit' | 'text';
/**
 * swatch: a CSS colour shown as the item's icon (design tokens, colour values).
 * insert: text to insert (default label); snippet: snippet body with $1/${1:x}/$0.
 */
export interface CompletionItem {
    label: string;
    kind?: ItemKind;
    detail?: string;
    doc?: string;
    insert?: string;
    snippet?: string;
    boost?: number;
    filterText?: string;
    swatch?: string;
}
export interface CompletionContext {
    editor: Editor;
    pos: number;
    line: number;
    col: number;
    lineText: string;
    prefix: string;
    explicit: boolean;
    triggerCharacter: string | null;
    signal: AbortSignal;
}
/**
 * inStrings: the source knows the values a string can take (a language server and literal types),
 * so it is still asked while typing inside quotes; word, keyword and snippet sources are not.
 */
export interface CompletionSource {
    id: string;
    triggerCharacters?: string[];
    inStrings?: boolean;
    complete: (ctx: CompletionContext) => CompletionItem[] | Promise<CompletionItem[]> | null;
}
/** Identifiers in the document near the caret (bounded so large files stay fast). */
export declare const wordSource: CompletionSource;
/** The language's keywords (CSS: property names). */
export declare const keywordSource: CompletionSource;
/** The language's snippets. */
export declare const snippetSource: CompletionSource;
export declare const builtInSources: CompletionSource[];
