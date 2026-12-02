import type { Editor } from '../editor.ts';
import type { EditorSource } from '../source/sources.ts';
import type { CompletionSource } from './complete/sources.ts';
import type { PropInfo } from './props-panel.ts';
import type { LintSource } from './lint.ts';
export type PropMeta = {
    name: string;
    type?: 'string' | 'number' | 'boolean' | 'expr' | 'function' | 'node';
    values?: string[];
    default?: string | number | boolean;
    required?: boolean;
    description?: string;
    deprecated?: string;
};
export type ComponentMeta = {
    name: string;
    description?: string;
    props?: PropMeta[];
    events?: {
        name: string;
        description?: string;
    }[];
    slots?: {
        name: string;
        description?: string;
    }[];
    example?: string;
    docUrl?: string;
    since?: string;
};
export type ApiMeta = {
    library?: string;
    version?: string;
    components: ComponentMeta[];
};
export declare function componentApi(meta: ApiMeta): {
    meta: ApiMeta;
    source: CompletionSource;
    propsFor: (tag: string) => PropInfo[];
    lint: LintSource;
    docOf: (c: ComponentMeta) => string;
    component: (name: string) => ComponentMeta | null;
    /**
     * Puts the features into an editor: completion, props panel, lint and the documentation in the
     * component card. Returns a function that takes them out again.
     */
    install(ed: Editor): () => void;
};
/** Metadata from a source (JSON). */
export declare function loadComponentApi(source: EditorSource): Promise<{
    meta: ApiMeta;
    source: CompletionSource;
    propsFor: (tag: string) => PropInfo[];
    lint: LintSource;
    docOf: (c: ComponentMeta) => string;
    component: (name: string) => ComponentMeta | null;
    /**
     * Puts the features into an editor: completion, props panel, lint and the documentation in the
     * component card. Returns a function that takes them out again.
     */
    install(ed: Editor): () => void;
}>;
/** The nearest name by edit distance (at most a third of the length), or null. */
export declare function closest(word: string, names: string[]): string | null;
