/**
 * Token classes used by the default theme:
 * c comment · s string · k keyword · n number · t tag · a attribute · f function
 * y type · p property · r regex. A class only matters through its CSS
 * (`.ce-tok-<class>`); the layout measures every class's font separately.
 */
export type Token = {
    from: number;
    to: number;
    c: string;
};
/** stateless: every line is tokenized the same way whatever came before (no state to carry). */
export interface Language {
    name: string;
    aliases?: string[];
    initialState: string;
    tokenize: (text: string, state: string) => {
        tokens: Token[];
        end: string;
    };
    lineComment?: string;
    blockComment?: [string, string];
    brackets?: string;
    closePairs?: Record<string, string>;
    indentAfter?: RegExp;
    outdentOn?: RegExp;
    keywords?: string[];
    snippets?: {
        label: string;
        body: string;
        detail?: string;
    }[];
    valueTypes?: string[];
    stateless?: boolean;
}
export declare const plainText: Language;
export declare function registerLanguage(lang: Language): void;
export declare function getLanguage(name?: string | Language): Language;
export declare function languageNames(): string[];
