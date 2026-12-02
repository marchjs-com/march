/** offsets relative to the snippet start */
export type TabStop = {
    index: number;
    ranges: {
        from: number;
        to: number;
    }[];
};
/** stops in visiting order ($1, $2, …, $0 last) */
export type ParsedSnippet = {
    text: string;
    stops: TabStop[];
};
export declare function parseSnippet(body: string, indent?: string, indentUnit?: string): ParsedSnippet;
/** Plain text of a snippet (for multi-cursor insertion). */
export declare function snippetText(body: string): string;
