// The stylesheet of a flat page (motion.flat(true)), loaded only when a page turns flat on.
// While flat nothing moves on the page: transitions and CSS animations end at once (their final look), smooth
// scrolling is off. One constructed sheet under `:root[data-m-flat]` (no <style>: CSP-safe), added once.
const FLAT_CSS = ":root[data-m-flat], :root[data-m-flat] *, :root[data-m-flat] *::before, :root[data-m-flat] *::after { transition: none !important; animation-duration: 0s !important; animation-delay: 0s !important; animation-iteration-count: 1 !important; scroll-behavior: auto !important; }"
  // revealed parts (march/landing Reveal) in their final place: here, not in reveal.css, so pages that never go flat
  // do not download the rule
  + ":root[data-m-flat] .m-reveal.is-pending > *, :root[data-m-flat] .m-reveal.is-pending:not(:has(> *)), :root[data-m-flat] .m-reveal.is-pending .m-reveal-item { opacity: 1; transform: none; filter: none; }";
let sheetDone = false;
export function flatSheet(): void {
  const d = globalThis.document as (Document & { adoptedStyleSheets?: CSSStyleSheet[] }) | undefined;
  if (sheetDone || !d?.adoptedStyleSheets || typeof CSSStyleSheet !== "function") return;
  sheetDone = true;
  try { const sh = new CSSStyleSheet(); sh.replaceSync(FLAT_CSS); d.adoptedStyleSheets = [...d.adoptedStyleSheets, sh]; } catch { /* an old browser */ }
}
