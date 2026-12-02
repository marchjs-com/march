import type { InlineWidget } from '../view/row.ts';
import type { Token } from '../lang/registry.ts';
export declare const NAMED_COLORS: Set<string>;
/**
 * Colour literals in a line. In CSS anywhere outside comments; elsewhere only
 * inside strings. Named colours only count in CSS values or as a whole string.
 */
export declare function findColors(text: string, tokens: Token[], langName: string): {
    from: number;
    to: number;
    color: string;
}[];
/**
 * Widget provider for the layout.
 */
export declare function colorWidgetProvider(langName: () => string, width: () => number): (text: string, tokens: Token[]) => InlineWidget[];
