import type { Language } from './registry.ts';
/** A rule as written in the grammar JSON. */
export interface RawRule {
    match?: string;
    begin?: string;
    end?: string;
    while?: string;
    name?: string;
    contentName?: string;
    captures?: Record<string, RawRule>;
    beginCaptures?: Record<string, RawRule>;
    endCaptures?: Record<string, RawRule>;
    whileCaptures?: Record<string, RawRule>;
    patterns?: RawRule[];
    include?: string;
    repository?: Record<string, RawRule>;
    applyEndPatternLast?: boolean | number;
}
export type Grammar = RawRule & {
    scopeName: string;
    fileTypes?: string[];
    name?: string;
};
/** A rule with its expressions compiled. */
export interface Rule {
    id: number;
    name?: string;
    contentName?: string;
    match?: RegExp | null;
    begin?: RegExp | null;
    endSrc?: string;
    whileSrc?: string;
    endHasBackref?: boolean;
    end?: RegExp | null;
    whileRe?: RegExp | null;
    captures?: Record<string, Rule>;
    beginCaptures?: Record<string, Rule>;
    endCaptures?: Record<string, Rule>;
    patterns: Rule[];
    endLast: boolean;
    raw: RawRule;
    resolved: boolean;
    /** the grammar whose repository and $self the rule sees */
    g?: Grammar;
}
/**
 * An Oniguruma expression as a JavaScript one, or null. `\G` is reported: such a rule may only
 * match where the previous match ended.
 */
export declare function convertRegex(src: string): {
    re: RegExp;
    anchored: boolean;
} | null;
/** Class of a scope stack (innermost scope that has one wins). */
export declare function classOf(scopes: string[]): string;
/** Makes a grammar available to the includes of the others ("source.css" inside HTML). */
export declare function addGrammar(g: Grammar): void;
export declare class Compiled {
    g: Grammar;
    rules: Rule[];
    unsupported: number;
    byRaw: Map<RawRule, Rule>;
    /** back-referencing ends, made per begin match */
    dyn: Map<string, RegExp | null>;
    root: Rule;
    constructor(g: Grammar);
    re(src: string | undefined): RegExp | null;
    /**
     * The compiled rule of a raw one; includes are resolved lazily (grammars refer to themselves).
     * @param g grammar whose repository and $self it sees
     */
    rule(raw: RawRule, g: Grammar): Rule;
    /** Sub-rules with includes expanded (once per rule). */
    patterns(r: Rule): Rule[];
    /** End (or while) expression with the begin's captures put in for \1, \2…. */
    dynamic(src: string, m: RegExpExecArray): RegExp | null;
}
/** end: the end/while source after back-references (null: the rule's own) */
export type Frame = {
    rule: number;
    end: string | null;
    scopes: string[];
};
/**
 * A Language from a TextMate grammar.
 * @param extra editing facts the grammar does not have (comments, brackets…)
 */
export declare function textmateLanguage(grammar: Grammar, extra?: Partial<Language> & {
    name?: string;
}): Language & {
    unsupported: number;
    grammar: Compiled;
};
