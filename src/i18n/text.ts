// The static texts of a template in an i18n build (march build's `i18n` option). A compiled element's fixed texts and
// fixed text attributes (title, placeholder, alt, aria-label…) stay in its template, so a page carries each text once,
// as data, not as code. When a clone is made, _trt finds them and keeps them in the active locale: one effect per
// clone, which writes a text only when it changes (in the language the page is written in, nothing is written).
import { _tr } from "../core/i18n.ts";
import { effect } from "../core/reactive.ts";

const ATTRS = ["title", "placeholder", "alt", "aria-label", "aria-description", "label"];
const LETTER = /\p{L}/u;

/** Compiler output (not for direct use): a template clone's fixed texts and text attributes, shown in the active locale. */
export function _trt(root: Node): void {
  // [node, attribute (null: the text itself), what comes before the text, the text (its key), what comes after]
  const parts: [Node, string | null, string, string, string][] = [];
  const add = (n: Node, attr: string | null, s: string): void => {
    const key = s.trim();
    if (!LETTER.test(key)) return;
    const at = s.indexOf(key);
    parts.push([n, attr, s.slice(0, at), key, s.slice(at + key.length)]);
  };
  const visit = (n: Node): void => {
    if (n.nodeType === 3) { add(n, null, (n as Text).data); return; }
    if (n.nodeType !== 1) return;
    for (const a of ATTRS) { const v = (n as Element).getAttribute(a); if (v) add(n, a, v); }
    for (let c = n.firstChild; c; c = c.nextSibling) visit(c);
  };
  visit(root);
  if (!parts.length) return;
  effect(() => {
    for (const [n, attr, lead, key, trail] of parts) {
      const v = lead + (_tr(key) as string) + trail;
      if (attr) { if ((n as Element).getAttribute(attr) !== v) (n as Element).setAttribute(attr, v); }
      else if ((n as Text).data !== v) (n as Text).data = v;
    }
  });
}
