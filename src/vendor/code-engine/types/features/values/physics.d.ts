/** Exponents of m, kg, s, A, K, mol, cd. */
export type Dim = number[];
export type Q = {
    v: number;
    d: Dim;
};
/**
 * Evaluates an expression with units. Returns null when there is no unit or constant in it (a plain
 * number calculation is not ours) or it cannot be parsed; {error} when dimensions do not match.
 */
export declare function evalQuantity(src: string): {
    value: number;
    dim: Dim;
    label: string;
} | {
    error: string;
} | null;
/** Name of a dimension: a derived unit, or base units with exponents ("kg·m²/s³"). */
export declare function label(d: Dim): string;
/** A constant by its symbol: name, value and unit. */
export declare function constantInfo(sym: string, locale?: string): {
    symbol: string;
    name: string;
    value: number;
    unit: string;
} | null;
