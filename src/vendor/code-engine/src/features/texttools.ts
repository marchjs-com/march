// Text tools: naming styles (camelCase, snake_case…), base64 and URL coding, JSON pretty/minify,
// numbering carets 1…n, aligning "=" / ":" and carets, evaluating a selection, line links, and
// document statistics. Pure functions first (tested), then the commands that apply them.
import type { Editor } from '../editor.ts';

/** Words of an identifier or phrase: "parseHTTPResponse2" → parse, HTTP, Response2. */
export function splitWords(s: string): string[] {
  return s
    .replace(/([\p{Ll}\p{N}])(\p{Lu})/gu, '$1 $2')
    .replace(/(\p{Lu})(\p{Lu}\p{Ll})/gu, '$1 $2')
    .split(/[\s_\-.]+/u)
    .filter(Boolean);
}

export type NameCase = 'camel' | 'pascal' | 'snake' | 'kebab' | 'constant' | 'dot' | 'title';
export function toNameCase(s: string, kind: NameCase, locale = 'en'): string {
  const lead = /^\s*/.exec(s)?.[0] ?? '', trail = /\s*$/.exec(s)?.[0] ?? '';
  const words = splitWords(s.trim());
  if (!words.length) return s;
  // Code names are mostly ASCII: "user_first_name" must not become USER_FİRST_NAME in Turkish.
  // A word with letters of the locale's own (ğ ş ı İ…) follows the locale; others do not.
  const loc = (w: string) => (/[^\x00-\x7f]/.test(w) ? locale : 'en');
  const low = (w: string) => w.toLocaleLowerCase(loc(w));
  const up = (w: string) => w.toLocaleUpperCase(loc(w));
  const cap = (w: string) => w.charAt(0).toLocaleUpperCase(loc(w)) + w.slice(1).toLocaleLowerCase(loc(w));
  const out = {
    camel: () => low(words[0]) + words.slice(1).map(cap).join(''),
    pascal: () => words.map(cap).join(''),
    snake: () => words.map(low).join('_'),
    kebab: () => words.map(low).join('-'),
    constant: () => words.map(up).join('_'),
    dot: () => words.map(low).join('.'),
    title: () => words.map(cap).join(' '),
  }[kind]();
  return lead + out + trail;
}

/** UTF-8 safe base64. */
export function base64Encode(s: string): string {
  const bytes = new TextEncoder().encode(s);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}
export function base64Decode(s: string): string {
  const bin = atob(s.trim().replace(/-/g, '+').replace(/_/g, '/'));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

/** Pretty or minified JSON (throws on invalid JSON). indent null = minify */
export function jsonFormat(s: string, indent: number | null): string {
  const v = JSON.parse(s);
  return indent === null ? JSON.stringify(v) : JSON.stringify(v, null, indent);
}

/**
 * Pads lines so that their first separator ("=", ":", "=>"…) lines up. Lines without it stay.
 * `sep` is chosen automatically when omitted: "=" if any line has one, else ":"
 */
export function alignLines(lines: string[], sep?: string): string[] {
  const find = (l: string, s: string): number => {
    // The first separator outside strings; "==", "=>", "<=" etc. are not assignments.
    let q = '';
    for (let i = 0; i < l.length; i++) {
      const c = l[i];
      if (q) { if (c === '\\') i++; else if (c === q) q = ''; continue; }
      if (c === '"' || c === "'" || c === '`') { q = c; continue; }
      if (l.startsWith(s, i) && (s !== '=' || (!'=!<>+-*/%&|^'.includes(l[i - 1] ?? '') && l[i + 1] !== '=' && l[i + 1] !== '>'))) return i;
    }
    return -1;
  };
  const s = sep ?? (lines.some((l) => find(l, '=') >= 0) ? '=' : ':');
  const pos = lines.map((l) => find(l, s));
  // Align the text before the separator (trailing spaces before it are normalised).
  const heads = lines.map((l, i) => (pos[i] < 0 ? null : l.slice(0, pos[i]).trimEnd()));
  const width = Math.max(0, ...heads.map((h) => (h === null ? 0 : h.length)));
  return lines.map((l, i) => {
    const h = heads[i];
    if (h === null) return l;
    const value = l.slice(pos[i] + s.length).trimStart();
    // "=" lines up the operators (a   = 1); ":" keeps the colon on its key and lines up the values (a:   1).
    return s === ':' ? (h + ':').padEnd(width + 1) + ' ' + value : h.padEnd(width) + ' ' + s + ' ' + value;
  });
}

/** Statistics of a text: lines, words, characters (graphemes), reading time in minutes (200 wpm). */
export function textStats(text: string): { lines: number; words: number; chars: number; minutes: number } {
  const seg = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter(undefined, { granularity: 'word' }) : null;
  let words = 0;
  if (seg) { for (const w of seg.segment(text)) if (w.isWordLike) words++; } else words = (text.match(/\S+/g) ?? []).length;
  const chars = typeof Intl !== 'undefined' && Intl.Segmenter ? [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text)].length : [...text].length;
  return { lines: text ? text.split('\n').length : 0, words, chars, minutes: Math.max(words ? 1 : 0, Math.round(words / 200)) };
}

/** Secrets that should not be pasted into shared code (warning only). */
const SECRET_RES = [
  /AKIA[0-9A-Z]{16}/, // AWS access key id
  /gh[pousr]_[A-Za-z0-9]{36,}/, // GitHub token
  /sk-[A-Za-z0-9_-]{20,}/, // OpenAI-style secret key
  /xox[baprs]-[A-Za-z0-9-]{10,}/, // Slack token
  /AIza[0-9A-Za-z_-]{35}/, // Google API key
  /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/, // private key
  /eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/, // JWT
  /\b(?:password|passwd|pwd|secret|api[_-]?key|token)\s*[:=]\s*["']?[^\s"']{8,}/i, // password = "…"
];
/** Does a text look like it holds a secret (key, token, password)? */
export function looksSecret(text: string): boolean { return SECRET_RES.some((re) => re.test(text)); }

/** Cyclomatic complexity estimate of a block of code: 1 + branches. */
export function complexity(code: string): number {
  const stripped = code.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(["'`])(?:\\.|(?!\1).)*\1/g, '""');
  return 1 + (stripped.match(/\b(?:if|for|while|case|catch)\b|&&|\|\||\?\?|\?(?![.:])/g) ?? []).length;
}

/* ------------------------------------------------------------------ commands */

function mapSelections(ed: Editor, fn: (s: string) => string, kind: string): boolean {
  try {
    ed.changeByRange((r) => {
      let from = Math.min(r.anchor, r.head), to = Math.max(r.anchor, r.head);
      if (from === to) {
        // No selection: the word (identifier) under the caret.
        const line = ed.doc.lineAt(from), ls = ed.doc.lineStart(line), t = ed.doc.line(line);
        let a = from - ls, b = a;
        while (a > 0 && /[\p{L}\p{N}_$\-]/u.test(t[a - 1])) a--;
        while (b < t.length && /[\p{L}\p{N}_$\-]/u.test(t[b])) b++;
        from = ls + a; to = ls + b;
      }
      const out = fn(ed.doc.slice(from, to));
      return { changes: [{ from, to, insert: out }], range: { anchor: from, head: from + out.length } };
    }, kind);
    return true;
  } catch (e) {
    ed.toast(ed.phrases.textToolFailed.replace('{error}', String((e as Error).message ?? e)), 'warn');
    return false;
  }
}

/** Commands added to the editor's command table. */
export const textCommands: Record<string, (ed: Editor) => unknown> = {
  toCamelCase: (ed) => mapSelections(ed, (s) => toNameCase(s, 'camel', ed.options.locale), 'case'),
  toPascalCase: (ed) => mapSelections(ed, (s) => toNameCase(s, 'pascal', ed.options.locale), 'case'),
  toSnakeCase: (ed) => mapSelections(ed, (s) => toNameCase(s, 'snake', ed.options.locale), 'case'),
  toKebabCase: (ed) => mapSelections(ed, (s) => toNameCase(s, 'kebab', ed.options.locale), 'case'),
  toConstantCase: (ed) => mapSelections(ed, (s) => toNameCase(s, 'constant', ed.options.locale), 'case'),
  base64Encode: (ed) => mapSelections(ed, base64Encode, 'encode'),
  base64Decode: (ed) => mapSelections(ed, base64Decode, 'encode'),
  urlEncode: (ed) => mapSelections(ed, encodeURIComponent, 'encode'),
  urlDecode: (ed) => mapSelections(ed, decodeURIComponent, 'encode'),
  jsonPretty: (ed) => wholeOrSelection(ed, (s) => jsonFormat(s, ed.options.tabSize)),
  jsonMinify: (ed) => wholeOrSelection(ed, (s) => jsonFormat(s, null)),
  /** Each caret gets its number, 1…n in document order (a selection's text is replaced). */
  numberCarets: (ed) => {
    const order = ed.sel.ranges.map((r, i) => ({ r, i })).sort((a, b) => Math.min(a.r.anchor, a.r.head) - Math.min(b.r.anchor, b.r.head));
    const num = new Map(order.map((o, k) => [o.r, k + 1]));
    ed.changeByRange((r) => {
      const from = Math.min(r.anchor, r.head), to = Math.max(r.anchor, r.head), t = String(num.get(r) ?? 1);
      return { changes: [{ from, to, insert: t }], range: { anchor: from + t.length, head: from + t.length } };
    }, 'number');
    return true;
  },
  /** Several carets: spaces before each one so they share a column. Otherwise the selected lines on "=" / ":". */
  alignCarets: (ed) => {
    if (ed.sel.ranges.length > 1) {
      const doc = ed.doc, cols = ed.sel.ranges.map((r) => r.head - doc.lineStart(doc.lineAt(r.head)));
      const max = Math.max(...cols);
      ed.changeByRange((r) => {
        const pad = ' '.repeat(max - (r.head - doc.lineStart(doc.lineAt(r.head))));
        return { changes: [{ from: r.head, to: r.head, insert: pad }], range: { anchor: r.head + pad.length, head: r.head + pad.length } };
      }, 'align');
      return true;
    }
    const doc = ed.doc, m = ed.mainRange;
    let a = doc.lineAt(Math.min(m.anchor, m.head)), b = doc.lineAt(Math.max(m.anchor, m.head));
    if (a === b) { // no selection: the block of neighbouring non-empty lines
      while (a > 0 && doc.line(a - 1).trim()) a--;
      while (b + 1 < doc.lineCount && doc.line(b + 1).trim()) b++;
    }
    const lines = doc.lineRange(a, b + 1), out = alignLines(lines);
    if (out.join('\n') === lines.join('\n')) return false;
    ed.dispatch({ changes: [{ from: doc.lineStart(a), to: doc.lineEnd(b), insert: out.join('\n') }], kind: 'align' });
    return true;
  },
  /** Ctrl+Shift+=: the selection (or the expression before the caret on its line) is computed and replaced by its value. */
  evaluateSelection: (ed) => {
    const evaluate = ed.evaluateExpression;
    let ok = false;
    ed.changeByRange((r) => {
      const from = Math.min(r.anchor, r.head), to = Math.max(r.anchor, r.head);
      const src = from === to ? '' : ed.doc.slice(from, to);
      const v = src ? evaluate(src) : null;
      if (v === null) return { changes: [], range: r };
      ok = true;
      return { changes: [{ from, to, insert: v }], range: { anchor: from, head: from + v.length } };
    }, 'evaluate');
    if (!ok) ed.toast(ed.phrases.evaluateFailed, 'warn');
    return ok;
  },
  /** Copies a link to the selected lines: page address (or the fileUrl option) + #L10-L20. */
  copyLineLink: (ed) => {
    const m = ed.mainRange, a = ed.doc.lineAt(Math.min(m.anchor, m.head)) + 1, b = ed.doc.lineAt(Math.max(m.anchor, m.head)) + 1;
    const base = (ed.options.fileUrl || location.href).replace(/#.*$/, '');
    const link = base + '#L' + a + (b > a ? '-L' + b : '');
    navigator.clipboard?.writeText(link).then(() => ed.toast(ed.phrases.linkCopied.replace('{link}', link)), () => ed.toast(link));
    return true;
  },
};

function wholeOrSelection(ed: Editor, fn: (s: string) => string): boolean {
  const m = ed.mainRange;
  if (m.anchor === m.head && ed.sel.ranges.length === 1) {
    try {
      const out = fn(ed.getValue());
      ed.dispatch({ changes: [{ from: 0, to: ed.doc.length, insert: out }], kind: 'format' });
      return true;
    } catch (e) { ed.toast(ed.phrases.textToolFailed.replace('{error}', String((e as Error).message ?? e)), 'warn'); return false; }
  }
  return mapSelections(ed, fn, 'format');
}
