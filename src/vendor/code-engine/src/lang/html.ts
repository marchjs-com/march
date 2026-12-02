// HTML tokenizer: tags (t), attributes (a), attribute values (s), comments,
// entities (n), doctype (k). <style> bodies use the CSS tokenizer and <script>
// bodies the JavaScript tokenizer; their state is carried inside ours.
import { registerLanguage } from './registry.ts';
import type { Language, Token } from './registry.ts';
import { tokenizeCSS, css } from './css.ts';
import { tokenizeJS, javascript } from './javascript.ts';


/** Elements that never take a closing tag (no auto-close for these). */
export const VOID_ELEMENTS = ['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr'];

const OPEN = /<([A-Za-z][\w:.-]*)/y;
const CLOSE = /<\/[A-Za-z][\w:.-]*\s*>?/y;
const DOCTYPE = /<![A-Za-z][^>]*>?|<!\[CDATA\[|\]\]>/y;
const ENTITY = /&(?:#\d+|#[xX][\da-fA-F]+|[A-Za-z][\w]*);/y;
const ATTR = /[^\s"'>\/=]+/y;
const UNQUOTED = /[^\s>]+/y;

/**
 * state:
 *   'h'               text
 *   'c'               inside <!-- -->
 *   't<q><name>'      inside a start tag; q is '-' or the open quote of a value
 *   'S<css state>'    inside <style>
 *   'J<js state>'     inside <script>
 */
export function tokenizeHTML(text: string, state: string) {
  const tokens: Token[] = [];
  const push = (a: number, b: number, c: string) => { if (b > a && c) tokens.push({ from: a, to: b, c }); };
  const n = text.length;
  let mode = state[0] || 'h';
  let rest = state.slice(1);
  let i = 0;
  let afterEq = false;
  while (i < n) {
    if (mode === 'c') {
      const e = text.indexOf('-->', i);
      if (e < 0) { push(i, n, 'c'); i = n; break; }
      push(i, e + 3, 'c'); i = e + 3; mode = 'h'; continue;
    }
    if (mode === 'S' || mode === 'J') {
      const re = mode === 'S' ? /<\/style\b/ig : /<\/script\b/ig;
      re.lastIndex = i;
      const m = re.exec(text);
      const stop = m ? m.index : n;
      const inner = (mode === 'S' ? tokenizeCSS : tokenizeJS)(text.slice(i, stop), rest);
      for (const t of inner.tokens) push(t.from + i, t.to + i, t.c);
      if (!m) { rest = inner.end; i = n; break; }
      i = stop; mode = 'h'; rest = ''; continue;
    }
    if (mode === 't') {
      const q = rest[0] || '-';
      const name = rest.slice(1);
      if (q !== '-') {
        const e = text.indexOf(q, i);
        if (e < 0) { push(i, n, 's'); i = n; break; }
        push(i, e + 1, 's'); i = e + 1; rest = '-' + name; afterEq = false; continue;
      }
      const ch = text[i];
      if (ch === ' ' || ch === '\t') { i++; continue; }
      if (ch === '>' || (ch === '/' && text[i + 1] === '>')) {
        const len = ch === '>' ? 1 : 2;
        push(i, i + len, 't'); i += len;
        const lower = name.toLowerCase();
        if (len === 1 && lower === 'style') { mode = 'S'; rest = css.initialState; }
        else if (len === 1 && lower === 'script') { mode = 'J'; rest = javascript.initialState; }
        else { mode = 'h'; rest = ''; }
        continue;
      }
      if (ch === '=') { afterEq = true; i++; continue; }
      if (ch === '"' || ch === "'") {
        const e = text.indexOf(ch, i + 1);
        if (e < 0) { push(i, n, 's'); rest = ch + name; i = n; break; }
        push(i, e + 1, 's'); i = e + 1; afterEq = false; continue;
      }
      if (afterEq) {
        UNQUOTED.lastIndex = i;
        const u = UNQUOTED.exec(text);
        const len = u ? u[0].length : 1;
        push(i, i + len, 's'); i += len; afterEq = false; continue;
      }
      ATTR.lastIndex = i;
      const a = ATTR.exec(text);
      if (a && a[0].length) { push(i, i + a[0].length, 'a'); i += a[0].length; continue; }
      i++; continue;
    }
    // Text content.
    const lt = text.indexOf('<', i), amp = text.indexOf('&', i);
    const next = lt < 0 ? amp : amp < 0 ? lt : Math.min(lt, amp);
    if (next < 0) break;
    i = next;
    if (text[i] === '&') {
      ENTITY.lastIndex = i;
      const e = ENTITY.exec(text);
      if (e) { push(i, i + e[0].length, 'n'); i += e[0].length; } else i++;
      continue;
    }
    if (text.startsWith('<!--', i)) {
      const e = text.indexOf('-->', i + 4);
      if (e < 0) { push(i, n, 'c'); mode = 'c'; i = n; break; }
      push(i, e + 3, 'c'); i = e + 3; continue;
    }
    DOCTYPE.lastIndex = i;
    const d = DOCTYPE.exec(text);
    if (d) { push(i, i + d[0].length, 'k'); i += d[0].length; continue; }
    CLOSE.lastIndex = i;
    const c = CLOSE.exec(text);
    if (c) { push(i, i + c[0].length, 't'); i += c[0].length; continue; }
    OPEN.lastIndex = i;
    const o = OPEN.exec(text);
    if (o) { push(i, i + o[0].length, 't'); i += o[0].length; mode = 't'; rest = '-' + o[1]; afterEq = false; continue; }
    i++;
  }
  return { tokens, end: mode === 'h' ? 'h' : mode + rest };
}

export const html: Language = {
  name: 'html',
  aliases: ['htm', 'xhtml', 'svg', 'xml'],
  initialState: 'h',
  tokenize: tokenizeHTML,
  blockComment: ['<!--', '-->'],
  brackets: '()[]{}<>',
  closePairs: { '"': '"', "'": "'", '<': '>' },
  indentAfter: new RegExp(`<(?!\\/|!|(?:${VOID_ELEMENTS.join('|')})\\b)[A-Za-z][^>]*(?<!\\/)>\\s*$|[{([]\\s*$`),
  outdentOn: /^\s*(?:<\/[\w:.-]+>?|[}\])])$/,
  keywords: ['a', 'abbr', 'article', 'aside', 'audio', 'body', 'button', 'canvas', 'code', 'details', 'dialog', 'div',
    'em', 'footer', 'form', 'h1', 'h2', 'h3', 'head', 'header', 'html', 'iframe', 'label', 'li', 'main', 'nav', 'ol',
    'option', 'p', 'pre', 'script', 'section', 'select', 'span', 'strong', 'style', 'summary', 'table', 'tbody', 'td',
    'template', 'textarea', 'th', 'thead', 'title', 'tr', 'ul', 'video', ...VOID_ELEMENTS,
    'class', 'id', 'href', 'src', 'alt', 'type', 'name', 'value', 'placeholder', 'rel', 'lang', 'charset', 'content'],
  snippets: [
    { label: 'html5', detail: 'HTML document', body: '<!doctype html>\n<html lang="${1:en}">\n<head>\n\t<meta charset="utf-8">\n\t<meta name="viewport" content="width=device-width, initial-scale=1">\n\t<title>${2:Title}</title>\n</head>\n<body>\n\t$0\n</body>\n</html>' },
    { label: 'div', detail: '<div class>', body: '<div class="${1:name}">$0</div>' },
    { label: 'a', detail: '<a href>', body: '<a href="${1:#}">${2:text}</a>$0' },
    { label: 'script', detail: '<script type=module>', body: '<script type="module">\n\t$0\n</script>' },
    { label: 'style', detail: '<style>', body: '<style>\n\t$0\n</style>' },
    { label: 'ul', detail: '<ul><li>', body: '<ul>\n\t<li>${1:item}</li>\n\t$0\n</ul>' },
  ],
};

registerLanguage(html);
