/** Number + unit (angles, lengths, temperatures…). */
export type UnitValue = {
    n: number;
    text: string;
    unit: string;
    decimals: number;
};
/** A unit value with the separator written between number and unit. */
export type SpacedUnitValue = UnitValue & {
    sep: string;
};
export type ColorValue = {
    css: string;
};
export type EasingValue = {
    p: number[];
    keyword: string;
};
export type MoneyValue = {
    amount: number;
    currency: string;
    style: 'symbol' | 'code';
    locale: string;
    codeText?: string;
};
export type DateValue = {
    date: Date;
    time: boolean;
    seconds: boolean;
    sep: string;
};
export type TimeValue = {
    date: Date;
    seconds: boolean;
    padHour: boolean;
};
export type NumberValue = {
    n: number;
    base: number;
    decimals: number;
    upper: boolean;
};
export type BooleanValue = {
    b: boolean;
};
/** Returns rgba 0..255, alpha 0..1. */
export declare function parseColor(css: string): [number, number, number, number] | null;
export declare function formatColor(c: [number, number, number, number], fmt: string): string;
