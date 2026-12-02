// Shared rule-driven line tokenizer for C-like and script languages (Python, Go,
// Rust, Java, C#, PHP, SQL, shell). A language is a list of sticky-regex rules
// tried in order at each position, plus identifier classification.
//
// State: '' at top level, otherwise "<rule index>:<nesting depth>:<closing text>"
// while a multi-line rule (block comment, multi-line string, heredoc) is open.

import type { Token } from './registry.ts';

/**
 * re is sticky (/y). Without `close` the match itself is the token. With `close`
 * the token runs to the closing text: esc 1 = backslash escapes, 2 = a doubled
 * close escapes (SQL '', C# ""), 0 = none. `multi` lets it continue on the next
 * line; `nest` counts nested openers (Rust block comments); `heredoc` closes only
 * on a line that starts with the closing word and begins on the next line.
 */
export interface Rule {
  re: RegExp;
  c: string;
  close?: string | ((m: RegExpExecArray) => string);
  esc?: 0 | 1 | 2;
  multi?: boolean;
  nest?: string;
  heredoc?: boolean;
}

/**
 * `bang`: name! is a macro call (Rust). `commands`: shell mode, the first word of a
 * command is a call (f); after a keyword in this set a command starts again.
 * `arrow`: a name after -> is a property (PHP). `tightCalls`: only name( with no space is a call (SQL).
 */
export interface Spec {
  rules: Rule[];
  keywords: Set<string>;
  types?: Set<string>;
  caseInsensitive?: boolean;
  capTypes?: boolean;
  ident?: RegExp;
  bang?: boolean;
  commands?: Set<string>;
  arrow?: boolean;
  tightCalls?: boolean;
}

export const NUMBER = /0[xX][\da-fA-F_]+[a-zA-Z\d]*|0[bB][01_]+[a-zA-Z\d]*|0[oO][0-7_]+[a-zA-Z\d]*|\d[\d_]*(?:\.\d[\d_]*)?(?:[eE][+-]?\d+)?[a-zA-Z_\d]*|\.\d[\d_]*(?:[eE][+-]?\d+)?[a-zA-Z]*/y;
const IDENT = /[A-Za-z_][\w]*/y;

/**
 * Finds where a span opened before `i` closes. Returns [end, depth]; end -1 = not on this line.
 */
function scanClose(text: string, i: number, close: string, esc: number, nest: string | undefined, depth: number): [number, number] {
  const n = text.length, cl = close.length;
  if (!cl) return [i, 0];
  if (esc === 0 && !nest) {
    const e = text.indexOf(close, i);
    return e < 0 ? [-1, depth] : [e + cl, 0];
  }
  for (let j = i; j < n;) {
    if (esc === 1 && text.charCodeAt(j) === 92) { j += 2; continue; }
    if (nest && text.startsWith(nest, j)) { depth++; j += nest.length; continue; }
    if (text.startsWith(close, j)) {
      if (esc === 2 && text.startsWith(close, j + cl)) { j += 2 * cl; continue; }
      depth--;
      j += cl;
      if (depth <= 0) return [j, 0];
      continue;
    }
    j++;
  }
  return [-1, depth];
}

export function makeTokenizer(spec: Spec): (text: string, state: string) => { tokens: Token[]; end: string } {
  const { rules, keywords, types, caseInsensitive: ci, capTypes, bang, commands, arrow, tightCalls } = spec;
  const ident = spec.ident ?? IDENT;
  return function tokenize(text: string, state: string) {
    const tokens: Token[] = [];
    const push = (a: number, b: number, c: string) => { if (b > a && c) tokens.push({ from: a, to: b, c }); };
    const n = text.length;
    let i = 0;
    // Open multi-line span: rule index (-1 none), depth, closing text.
    let ri = -1, depth = 0, close = '';
    let pending = '';
    if (state) {
      const a = state.indexOf(':'), b = state.indexOf(':', a + 1);
      ri = Number(state.slice(0, a));
      depth = Number(state.slice(a + 1, b));
      close = state.slice(b + 1);
      if (!(ri >= 0 && ri < rules.length) || b < 0) { ri = -1; depth = 0; close = ''; }
    }
    if (ri >= 0) {
      const r = rules[ri];
      if (r.heredoc) {
        let ws = 0;
        while (text[ws] === ' ' || text[ws] === '\t') ws++;
        if (text.startsWith(close, ws) && !/\w/.test(text[ws + close.length] || '')) {
          push(0, ws + close.length, r.c); i = ws + close.length; ri = -1;
        } else { push(0, n, r.c); return { tokens, end: state }; }
      } else {
        const [e, d] = scanClose(text, 0, close, r.esc ?? 0, r.nest, depth);
        if (e < 0) { push(0, n, r.c); return { tokens, end: `${ri}:${d}:${close}` }; }
        push(0, e, r.c); i = e; ri = -1;
      }
    }
    let prev = '', prev2 = '';
    let atCmd = true;
    outer: while (i < n) {
      const ch = text[i];
      if (ch === ' ' || ch === '\t') { i++; continue; }
      for (let k = 0; k < rules.length; k++) {
        const r = rules[k];
        r.re.lastIndex = i;
        const m = r.re.exec(text);
        if (!m || !m[0].length) continue;
        const start = i, open = m[0].length;
        if (r.close === undefined) { push(start, start + open, r.c); i = start + open; }
        else {
          const cl = typeof r.close === 'function' ? r.close(m) : r.close;
          if (r.heredoc) {
            push(start, start + open, r.c); i = start + open;
            if (!pending) pending = `${k}:1:${cl}`;
          } else {
            const [e, d] = scanClose(text, start + open, cl, r.esc ?? 0, r.nest, 1);
            if (e < 0) {
              push(start, n, r.c); i = n;
              if (r.multi) { ri = k; depth = d; close = cl; }
            } else { push(start, e, r.c); i = e; }
          }
        }
        prev2 = prev; prev = 's'; atCmd = false;
        continue outer;
      }
      if ((ch >= '0' && ch <= '9') || (ch === '.' && /\d/.test(text[i + 1] || ''))) {
        NUMBER.lastIndex = i;
        const num = NUMBER.exec(text), len = num && num[0].length ? num[0].length : 1;
        push(i, i + len, 'n'); i += len; prev2 = prev; prev = 'n'; atCmd = false; continue;
      }
      ident.lastIndex = i;
      const id = ident.exec(text);
      if (id && id[0].length) {
        const w = id[0], lw = ci ? w.toLowerCase() : w;
        let end = i + w.length, c = '';
        let j = end;
        if (!tightCalls) while (text[j] === ' ') j++;
        if (keywords.has(lw)) c = 'k';
        else if (types?.has(lw)) c = 'y';
        else if (commands && atCmd && text[end] !== '=') c = 'f';
        else if (text[j] === '(') c = 'f';
        else if (bang && text[end] === '!' && text[end + 1] !== '=') { c = 'f'; end++; }
        else if (prev === '.' || (arrow && prev === '>' && prev2 === '-')) c = 'p';
        else if (capTypes && w.charCodeAt(0) >= 65 && w.charCodeAt(0) <= 90) c = 'y';
        push(i, end, c);
        i = end; prev2 = prev; prev = 'w';
        atCmd = commands ? (c === 'k' && commands.has(lw)) || text[end] === '=' : false;
        continue;
      }
      if (commands && (ch === '|' || ch === ';' || ch === '&' || ch === '(' || ch === '{' || ch === '`')) atCmd = true;
      prev2 = prev; prev = ch;
      i++;
    }
    const end = ri >= 0 ? `${ri}:${depth}:${close}` : pending;
    return { tokens, end };
  };
}

export const words = (words: string): Set<string> => new Set(words.split(/\s+/).filter(Boolean));

/** Standard C-like brackets, pairs and indentation rules. */
export const CLIKE = {
  brackets: '()[]{}',
  closePairs: { '(': ')', '[': ']', '{': '}', '"': '"', "'": "'" },
  indentAfter: /[{([]\s*$/,
  outdentOn: /^\s*[}\])]$/,
};
