// Added by March's sync (tools/code-engine/sync.mjs), not part of the upstream engine.
// March pages run under a strict Content Security Policy: `style-src` without 'unsafe-inline' (no <style> elements,
// no style attributes) and `require-trusted-types-for 'script'` (no string assigned to innerHTML). The sync rewrites
// the engine's few places that did either to these two helpers, which reach the same result with DOM calls only.

/** A stylesheet the document adopts (a constructable sheet: allowed by CSP, unlike a <style> element). */
export type LiveSheet = { textContent: string; remove(): void };

/** Adopts `css` as a stylesheet of the document; `textContent` replaces it, `remove()` drops it. */
export function liveSheet(css: string = ''): LiveSheet {
  if (typeof document === 'undefined' || typeof CSSStyleSheet === 'undefined' || !('adoptedStyleSheets' in document)) {
    return { textContent: css, remove() {} };
  }
  const sheet = new CSSStyleSheet();
  let text = css;
  sheet.replaceSync(css);
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
  return {
    get textContent() { return text; },
    set textContent(v: string) { text = v; sheet.replaceSync(v); },
    remove() { document.adoptedStyleSheets = document.adoptedStyleSheets.filter((s) => s !== sheet); },
  };
}

const VOID = new Set(['area', 'br', 'col', 'hr', 'img', 'input', 'source', 'track', 'wbr']);
const DROP = new Set(['script', 'style', 'iframe', 'object', 'embed', 'frame', 'frameset', 'template', 'link', 'meta', 'base']);
const SVG_NS = 'http://www.w3.org/2000/svg';
const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'" };

function decode(s: string): string {
  return s.indexOf('&') < 0 ? s : s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m: string, e: string) => {
    if (e[0] === '#') {
      const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : m;
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });
}

const ATTR_RE = /([^\s"'<>\/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;

/**
 * Replaces the children of `target` with the nodes of `html`, built with DOM calls (no HTML parser sink, so it works
 * under Trusted Types). Meant for the engine's own markup (escaped text, plain tags): scripts, styles, frames, event
 * attributes and `javascript:` addresses are left out; a `style` attribute goes through the CSSOM.
 */
export function setHtml(target: Element | ShadowRoot, html: string): void {
  const doc = target.ownerDocument ?? document;
  const root = doc.createDocumentFragment();
  const stack: { node: ParentNode; tag: string }[] = [{ node: root, tag: '' }];
  let drop: string | null = null;
  const tagRe = /<!--[\s\S]*?-->|<\/?([a-zA-Z][\w-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/g;
  let last = 0;
  let m: RegExpExecArray | null;
  const text = (s: string) => { if (s && !drop) stack[stack.length - 1]!.node.appendChild(doc.createTextNode(decode(s))); };
  while ((m = tagRe.exec(html))) {
    text(html.slice(last, m.index));
    last = tagRe.lastIndex;
    const raw = m[0];
    const name = (m[1] ?? '').toLowerCase();
    if (!name) continue; // comment
    if (raw[1] === '/') {
      if (drop) { if (name === drop) drop = null; continue; }
      for (let i = stack.length - 1; i > 0; i--) if (stack[i]!.tag === name) { stack.length = i; break; }
      continue;
    }
    if (drop) continue;
    if (DROP.has(name)) { if (!raw.endsWith('/>') && !VOID.has(name)) drop = name; continue; }
    const parent = stack[stack.length - 1]!;
    const inSvg = name === 'svg' || (parent.node instanceof Element && parent.node.namespaceURI === SVG_NS);
    const el = inSvg ? doc.createElementNS(SVG_NS, name) : doc.createElement(name);
    const attrs = m[2] ?? '';
    ATTR_RE.lastIndex = 0;
    let a: RegExpExecArray | null;
    while ((a = ATTR_RE.exec(attrs))) {
      const an = a[1]!;
      const lower = an.toLowerCase();
      const av = decode(a[2] ?? a[3] ?? a[4] ?? '');
      if (lower.startsWith('on') || lower === 'srcdoc') continue;
      if ((lower === 'href' || lower === 'src' || lower === 'xlink:href' || lower === 'action' || lower === 'formaction') && /^\s*(javascript|vbscript|data:text\/html)/i.test(av)) continue;
      if (lower === 'style') { (el as HTMLElement).style.cssText = av; continue; }
      try { el.setAttribute(an, av); } catch { /* an attribute name the DOM refuses */ }
    }
    parent.node.appendChild(el);
    if (!VOID.has(name) && !raw.endsWith('/>')) stack.push({ node: el, tag: name });
  }
  text(html.slice(last));
  target.replaceChildren(root);
}
