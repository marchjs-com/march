// Emmet abbreviations: Tab after "ul>li.item*3" (HTML) or "m10-20" (CSS) writes the markup.
// HTML: tag, #id, .class, [attr=value], {text}, > child, + sibling, ^ up, *n repeat, $ number,
// ( ) groups, implicit tags (li in ul, td in tr…), "!" for an HTML5 page. The result is a snippet:
// empty attributes and contents are tab stops. CSS: property shortcuts with values and units.
// A plain word is expanded only when it is a known tag (so Tab still indents in prose).

import type { Editor } from '../editor.ts';

export type Node = {
  tag: string, id: string, cls: string[], attrs: [string, string | null][], text: string | null,
  count: number, children: Node[], group: boolean,
};

const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const TAGS = new Set(('a abbr address article aside audio b blockquote body br button canvas caption code col dd details dialog div dl dt em ' +
  'fieldset figcaption figure footer form h1 h2 h3 h4 h5 h6 head header hr html i iframe img input label legend li link main mark meta nav ' +
  'ol optgroup option output p picture pre progress q s script section select small source span strong style sub summary sup table tbody ' +
  'td template textarea tfoot th thead time title tr u ul video').split(' '));
/** Attributes a tag gets when written without them. */
const DEFAULT_ATTRS: Record<string, [string, string | null][]> = {
  a: [['href', null]], img: [['src', null], ['alt', null]], input: [['type', 'text'], ['name', null]], link: [['rel', 'stylesheet'], ['href', null]],
  form: [['action', null]], label: [['for', null]], script: [['src', null]], iframe: [['src', null]], source: [['src', null]], meta: [['name', null], ['content', null]],
};
/** Tag of a child written without one, by its parent. */
const IMPLICIT: Record<string, string> = { ul: 'li', ol: 'li', table: 'tr', tbody: 'tr', thead: 'tr', tfoot: 'tr', tr: 'td', select: 'option', optgroup: 'option', dl: 'dt' };
const INLINE = new Set(['a', 'span', 'b', 'i', 'em', 'strong', 'small', 'code', 'label', 'button', 'abbr', 'q', 's', 'u', 'sub', 'sup', 'mark', 'time']);

const HTML5 = '<!DOCTYPE html>\n<html lang="${1:tr}">\n<head>\n\t<meta charset="UTF-8">\n\t<meta name="viewport" content="width=device-width, initial-scale=1.0">\n\t<title>${2:Belge}</title>\n</head>\n<body>\n\t$0\n</body>\n</html>';

/** Parses an HTML abbreviation into nodes; null when it is not one. */
export function parseAbbreviation(src: string): Node[] | null {
  let i = 0;
  const item = (): Node | null => {
    if (src[i] === '(') {
      i++;
      const children = seq();
      if (!children || src[i] !== ')') return null;
      i++;
      return { tag: '', id: '', cls: [], attrs: [], text: null, count: mult(), children, group: true };
    }
    const start = i;
    const tag = /^[A-Za-z][\w:-]*/.exec(src.slice(i))?.[0] ?? '';
    i += tag.length;
    const n: Node = { tag, id: '', cls: [], attrs: [], text: null, count: 1, children: [], group: false };
    for (;;) {
      const c = src[i];
      if (c === '#' || c === '.') {
        const m = /^[\w$@:-]+/.exec(src.slice(i + 1));
        if (!m) return null;
        if (c === '#') n.id = m[0]; else n.cls.push(m[0]);
        i += 1 + m[0].length;
      } else if (c === '[') {
        const end = src.indexOf(']', i);
        if (end < 0) return null;
        for (const m of src.slice(i + 1, end).matchAll(/([\w:@-]+)(?:=(?:"([^"]*)"|'([^']*)'|([^\s"']*)))?/g)) n.attrs.push([m[1], m[2] ?? m[3] ?? m[4] ?? null]);
        i = end + 1;
      } else if (c === '{') {
        let depth = 0, j = i;
        for (; j < src.length; j++) { if (src[j] === '{') depth++; else if (src[j] === '}' && --depth === 0) break; }
        if (j >= src.length) return null;
        n.text = src.slice(i + 1, j);
        i = j + 1;
      } else break;
    }
    if (i === start) return null;
    n.count = mult();
    return n;
  };
  const mult = () => {
    const m = /^\*(\d+)/.exec(src.slice(i));
    if (!m) return 1;
    i += m[0].length;
    return Math.min(1000, Number(m[1]));
  };
  const seq = (): Node[] | null => {
    const root: Node = { tag: '', id: '', cls: [], attrs: [], text: null, count: 1, children: [], group: true };
    const stack = [root];
    for (;;) {
      const n = item();
      if (!n) return null;
      stack[stack.length - 1].children.push(n);
      const op = src[i];
      if (op === '>') { i++; stack.push(n); }
      else if (op === '+') i++;
      else if (op === '^') { while (src[i] === '^') { i++; if (stack.length > 1) stack.pop(); } }
      else return root.children;
    }
  };
  if (!src || /\s/.test(src.replace(/\{[^}]*\}|\[[^\]]*\]/g, ''))) return null;
  const nodes = seq();
  return nodes && i === src.length ? nodes : null;
}

/** Snippet text for an HTML abbreviation, or null. */
export function expandHtml(abbr: string): string | null {
  if (abbr === '!' || abbr === 'html:5') return HTML5;
  const nodes = parseAbbreviation(abbr);
  if (!nodes) return null;
  let stop = 0;
  const esc = (s: string) => s.replace(/[$}\\]/g, '\\$&');
  const num = (s: string, k: number) => s.replace(/\$+/g, (d) => String(k).padStart(d.length, '0'));
  const tab = () => '${' + ++stop + '}';
  /** Renders to lines. */
  const render = (list: Node[], parent: string, k: number): string[] => {
    const out: string[] = [];
    for (const n of list) {
      for (let r = 1; r <= n.count; r++) {
        const idx = n.count > 1 ? r : k;
        if (n.group) { out.push(...render(n.children, parent, idx)); continue; }
        const tag = num(n.tag || IMPLICIT[parent] || (INLINE.has(parent) ? 'span' : 'div'), idx);
        const attrs: [string, string | null][] = [];
        if (n.id) attrs.push(['id', num(n.id, idx)]);
        if (n.cls.length) attrs.push(['class', n.cls.map((c) => num(c, idx)).join(' ')]);
        for (const [a, v] of n.attrs) attrs.push([a, v === null ? null : num(v, idx)]);
        for (const [a, v] of n.tag ? DEFAULT_ATTRS[tag] ?? [] : []) if (!attrs.some((x) => x[0] === a)) attrs.push([a, v]);
        const open = '<' + tag + attrs.map(([a, v]) => ' ' + a + '="' + (v === null || v === '' ? tab() : esc(v)) + '"').join('') + '>';
        if (VOID.has(tag)) { out.push(open); continue; }
        const kids = n.children.length ? render(n.children, tag, idx) : null;
        const text = n.text !== null ? esc(num(n.text, idx)) : '';
        if (!kids) out.push(open + (text || tab()) + '</' + tag + '>');
        else if (kids.length === 1 && INLINE.has(tag)) out.push(open + text + kids[0] + '</' + tag + '>');
        else out.push(open + text, ...kids.map((l) => '\t' + l), '</' + tag + '>');
      }
    }
    return out;
  };
  const lines = render(nodes, '', 1);
  return lines.join('\n') + (stop ? '' : '$0');
}

const CSS_PROPS: Record<string, string> = {
  m: 'margin', mt: 'margin-top', mr: 'margin-right', mb: 'margin-bottom', ml: 'margin-left', p: 'padding', pt: 'padding-top', pr: 'padding-right',
  pb: 'padding-bottom', pl: 'padding-left', w: 'width', h: 'height', mw: 'max-width', mh: 'max-height', miw: 'min-width', mih: 'min-height',
  t: 'top', r: 'right', b: 'bottom', l: 'left', d: 'display', pos: 'position', fz: 'font-size', fw: 'font-weight', ff: 'font-family', lh: 'line-height',
  c: 'color', bg: 'background', bgc: 'background-color', ta: 'text-align', td: 'text-decoration', tt: 'text-transform', jc: 'justify-content',
  ai: 'align-items', ac: 'align-content', fd: 'flex-direction', fw_: 'flex-wrap', fx: 'flex', gap: 'gap', g: 'gap', br: 'border-radius', bd: 'border',
  op: 'opacity', z: 'z-index', ov: 'overflow', cur: 'cursor', bxz: 'box-sizing', gtc: 'grid-template-columns', ins: 'inset', trs: 'transition', o: 'outline',
};
const CSS_VALUES: Record<string, Record<string, string>> = {
  display: { b: 'block', f: 'flex', g: 'grid', i: 'inline', ib: 'inline-block', if: 'inline-flex', n: 'none' },
  position: { a: 'absolute', r: 'relative', f: 'fixed', s: 'sticky', st: 'static' },
  'font-weight': { b: 'bold', n: 'normal', l: 'lighter' },
  'text-align': { c: 'center', l: 'left', r: 'right', j: 'justify' },
  'text-decoration': { n: 'none', u: 'underline' }, 'text-transform': { u: 'uppercase', l: 'lowercase', c: 'capitalize' },
  'justify-content': { c: 'center', sb: 'space-between', sa: 'space-around', se: 'space-evenly', fs: 'flex-start', fe: 'flex-end' },
  'align-items': { c: 'center', s: 'stretch', fs: 'flex-start', fe: 'flex-end', b: 'baseline' },
  'flex-direction': { r: 'row', c: 'column', rr: 'row-reverse', cr: 'column-reverse' },
  overflow: { h: 'hidden', a: 'auto', s: 'scroll', v: 'visible' }, cursor: { p: 'pointer', d: 'default', t: 'text' }, 'box-sizing': { bb: 'border-box', cb: 'content-box' },
};
const UNITLESS = new Set(['opacity', 'z-index', 'line-height', 'font-weight', 'flex']);
const UNIT: Record<string, string> = { p: '%', e: 'em', r: 'rem', x: 'ex' };

/** Snippet text for a CSS abbreviation ("m10-20", "d:f", "c#333"), or null. */
export function expandCss(abbr: string): string | null {
  const m = /^([a-z]+)(?::([a-z]+)|(#[0-9a-fA-F]{1,8})|(-?\d.*))?$/.exec(abbr);
  if (!m) return null;
  const prop = CSS_PROPS[m[1]];
  if (!prop) return null;
  let value = '${1}';
  if (m[2]) { const v = CSS_VALUES[prop]?.[m[2]]; if (!v) return null; value = v; }
  else if (m[3]) value = m[3].length === 4 || m[3].length === 7 ? m[3] : m[3].length === 2 ? m[3] + m[3].slice(1).repeat(2) : m[3];
  else if (m[4]) {
    const parts = m[4].split(/-(?=\d)/).map((p) => {
      const pm = /^(-?\d*\.?\d+)([a-z%]*)$/.exec(p);
      if (!pm) return null;
      if (UNITLESS.has(prop) || pm[1] === '0') return pm[1] + (pm[2] ? UNIT[pm[2]] ?? pm[2] : '');
      return pm[1] + (pm[2] ? UNIT[pm[2]] ?? pm[2] : 'px');
    });
    if (parts.some((p) => p === null)) return null;
    value = parts.join(' ');
  }
  return prop + ': ' + value + ';$0';
}

/**
 * The abbreviation ending at the caret and its snippet, or null.
 */
export function emmetAt(ed: Editor, pos: number): { from: number, snippet: string } | null {
  const lang = ed.lang.name, doc = ed.doc, line = doc.lineAt(pos), ls = doc.lineStart(line), before = doc.line(line).slice(0, pos - ls);
  if (!before || /\s$/.test(before)) return null;
  if (lang === 'css') {
    const m = /(^|[\s;{])([a-z]+(?::[a-z]+|#[0-9a-fA-F]{1,8}|-?\d[\w.%-]*)?)$/.exec(before);
    if (!m || /:\s/.test(before.slice(0, m.index + m[1].length))) return null;
    const snippet = expandCss(m[2]);
    return snippet ? { from: pos - m[2].length, snippet } : null;
  }
  if (lang !== 'html') return null;
  // Inside a tag ("<div cl|") there is nothing to expand.
  if (before.lastIndexOf('<') > before.lastIndexOf('>')) return null;
  // The leftmost start (after a space or a tag's ">") whose rest parses.
  for (let s = 0; s < before.length; s++) {
    if (s > 0 && !/[\s>]/.test(before[s - 1])) continue;
    if (s > 0 && before[s - 1] === '>' && !/<[^>]*>$/.test(before.slice(0, s))) continue;
    const abbr = before.slice(s);
    if (/^[\s<]/.test(abbr)) continue;
    const plain = /^[a-z][a-z0-9]*$/.test(abbr);
    if (plain && !TAGS.has(abbr)) continue;
    const snippet = expandHtml(abbr);
    if (snippet) return { from: pos - abbr.length, snippet };
  }
  return null;
}
