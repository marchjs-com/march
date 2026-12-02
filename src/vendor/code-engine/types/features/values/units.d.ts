export type UnitDef = {
    factor?: number;
    to?: (v: number) => number;
    from?: (v: number) => number;
    label?: string;
};
export type Dimension = {
    name: string;
    base: string;
    units: Record<string, UnitDef>;
    decimals?: number;
};
export declare const DIMENSIONS: Record<string, Dimension>;
export declare function convert(dim: Dimension, v: number, from: string, to: string): number;
/** Dimension that has this unit (the first one; ambiguous symbols prefer `prefer`). */
export declare function dimensionOf(unit: string, prefer?: string[]): Dimension | null;
/**
 * Formats a number like the source did: keeps the original decimal count
 * when possible, trims trailing zeros, never uses exponent for normal sizes.
 */
export declare function formatNumber(v: number, maxDecimals?: number): string;
/** Number of decimals in a numeric literal. */
export declare const decimalsOf: (s: string) => number;
/** A sensible drag/slider step for a value written with these decimals. */
export declare function stepFor(literal: string): number;
