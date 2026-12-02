/** A stylesheet the document adopts (a constructable sheet: allowed by CSP, unlike a <style> element). */
export type LiveSheet = {
    textContent: string;
    remove(): void;
};
/** Adopts `css` as a stylesheet of the document; `textContent` replaces it, `remove()` drops it. */
export declare function liveSheet(css?: string): LiveSheet;
/**
 * Replaces the children of `target` with the nodes of `html`, built with DOM calls (no HTML parser sink, so it works
 * under Trusted Types). Meant for the engine's own markup (escaped text, plain tags): scripts, styles, frames, event
 * attributes and `javascript:` addresses are left out; a `style` attribute goes through the CSSOM.
 */
export declare function setHtml(target: Element | ShadowRoot, html: string): void;
