export type Value = number | string | boolean | null | undefined;
/**
 * Evaluates a constant expression; throws on anything it does not support.
 */
export declare function evaluate(src: string, env?: Map<string, Value>): Value;
/** Display form of a value. */
export declare function formatValue(v: Value): string;
/**
/** Shown when a "// =" calculation adds different units. */
export declare const UNITS_MISMATCH = "birimler uyu\u015Fmuyor";
/** Values for every constant declaration in a document, in order (line → shown value). */
export declare function inlineValues(lines: string[]): Map<number, string>;
