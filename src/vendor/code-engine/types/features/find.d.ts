export type Query = {
    query: string;
    caseSensitive?: boolean;
    wholeWord?: boolean;
    regex?: boolean;
};
/**
 * All matches of a query in a text. Case-insensitive search uses Turkish-aware
 * folding when the locale is Turkish (İ/i, I/ı).
 */
export declare function findMatches(text: string, q: Query, opts?: {
    locale?: string;
    limit?: number;
}): {
    matches: {
        from: number;
        to: number;
    }[];
    error: string | null;
    re: RegExp | null;
};
