/**
 * An inline widget takes width in the layout but has no text (e.g. a colour swatch).
 * to: when set, the widget stands in for the text col..to (an inline fold); otherwise it adds width only.
 */
export type InlineWidget = {
    col: number;
    to?: number;
    width: number;
    cls: string;
    data?: Record<string, unknown>;
    title?: string;
};
/**
 * label: an invisible/control character drawn as a box with this name (width in tab).
 * k0..k1: the clusters this run covers.
 */
export type Run = {
    from: number;
    to: number;
    text: string;
    c: string;
    tab: number;
    k0: number;
    k1: number;
    widget?: InlineWidget;
    label?: string;
};
export type RunSpan = HTMLSpanElement & {
    _from: number;
    _to: number;
    _tab: boolean;
    _k1: number;
    _widget?: InlineWidget;
};
export declare function buildRow(runs: Run[]): HTMLDivElement;
/**
 * Client rect of the cluster [a, z) in a built row.
 */
export declare function clusterClientRect(rowEl: HTMLElement, a: number, z: number, range: Range): DOMRect | null;
