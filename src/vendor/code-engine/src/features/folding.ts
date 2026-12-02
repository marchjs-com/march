// Folding: bracket blocks, multi-line block comments and strings, JSX elements, #region blocks,
// groups of line comments and of imports, indentation (Python, YAML), Markdown sections, and
// folds made by hand from a selection.
// A fold is stored as offsets so it moves with edits: from = end of the
// visible start line, to = end of the last hidden line. An edit inside a
// fold opens it.
import { mapPos } from '../state/changes.ts';
import { codeMask, matchAt } from './brackets.ts';
import { tagPairAt } from './tags.ts';
import type { Editor } from '../editor.ts';
import type { Change } from '../state/changes.ts';
import type { Doc } from '../text/doc.ts';

export type Fold = { from: number, to: number, label: string, kind: string };
/** Lines; hides start+1..end (closer: end is the closing line, shown in the label; soft: its end depends on the lines after it, as for groups and indentation). */
export type FoldRange = { start: number, end: number, label: string, kind: 'region' | 'block' | 'comment' | 'string' | 'imports' | 'manual', closer?: boolean, soft?: boolean };

export const REGION_START = /^\s*(?:\/\/|\/\*|#|<!--|--)\s*#?region\b[:\s]*(.*?)\s*(?:\*\/|-->)?\s*$/i;
export const REGION_END = /^\s*(?:\/\/|\/\*|#|<!--|--)\s*#?endregion\b.*$/i;
/** One import statement (JS/TS, Python, Java/Kotlin/Go single, C#, C/C++). */
const IMPORT_RE = /^\s*(?:import\s|from\s+[\w.]+\s+import\s|using\s+[\w.]+\s*;|#include\s)/;
/** Languages without braces: blocks are found by indentation. */
const INDENT_LANGS = new Set(['python', 'yaml']);
const isLineComment = (ed: Editor, text: string) => !!ed.lang.lineComment && text.trimStart().startsWith(ed.lang.lineComment) && !REGION_START.test(text) && !REGION_END.test(text);
const indentOf = (text: string) => { let n = 0; for (const ch of text) { if (ch === ' ') n++; else if (ch === '\t') n += 4; else break; } return n; };

/** Three or more line comments in a row, folded from the first. */
function commentGroupAt(ed: Editor, line: number): FoldRange | null {
  if (!isLineComment(ed, ed.doc.line(line)) || (line > 0 && isLineComment(ed, ed.doc.line(line - 1)))) return null;
  let end = line;
  while (end + 1 < ed.doc.lineCount && isLineComment(ed, ed.doc.line(end + 1))) end++;
  return end - line >= 2 ? { start: line, end, label: '⋯', kind: 'comment', soft: true } : null;
}
/** Two or more import statements in a row (multi-line ones included). */
function importGroupAt(ed: Editor, line: number): FoldRange | null {
  const doc = ed.doc;
  if (!IMPORT_RE.test(doc.line(line)) || (line > 0 && IMPORT_RE.test(doc.line(line - 1)))) return null;
  let i = line, count = 0, end = line;
  while (i < doc.lineCount && IMPORT_RE.test(doc.line(i))) {
    count++;
    // A multi-line import ("import {" … "} from 'x'") ends at its closing brace.
    let last = i;
    const open = doc.line(i).indexOf('{');
    if (open >= 0 && !doc.line(i).includes('}', open)) { const m = matchAt(ed, doc.lineStart(i) + open); if (m >= 0) last = doc.lineAt(m); }
    end = last;
    i = last + 1;
  }
  return count >= 2 && end > line ? { start: line, end, label: '⋯ ' + count + ' import', kind: 'imports', soft: true } : null;
}
/** Indentation block (Python, YAML) or Markdown section. */
function indentRangeAt(ed: Editor, line: number): FoldRange | null {
  const text = ed.doc.line(line);
  if (ed.lang.name === 'markdown') {
    const h = /^(#{1,6})\s/.exec(text);
    if (!h) return null;
    let end = ed.doc.lineCount - 1;
    for (let i = line + 1; i < ed.doc.lineCount; i++) { const g = /^(#{1,6})\s/.exec(ed.doc.line(i)); if (g && g[1].length <= h[1].length) { end = i - 1; break; } }
    while (end > line && !ed.doc.line(end).trim()) end--;
    return end > line ? { start: line, end, label: '⋯', kind: 'block', soft: true } : null;
  }
  if (!INDENT_LANGS.has(ed.lang.name) || !text.trim()) return null;
  const ind = indentOf(text);
  let end = line;
  for (let i = line + 1; i < ed.doc.lineCount && i - line < 20000; i++) {
    if (!ed.doc.line(i).trim()) continue;
    if (indentOf(ed.doc.line(i)) <= ind) break;
    end = i;
  }
  return end > line ? { start: line, end, label: '⋯', kind: 'block', soft: true } : null;
}

/** Could a line start a fold if later lines changed? Only when something opens on it and is not
 * closed on the same line: a bracket, a tag, a block comment, a template or triple-quoted string,
 * a region marker or a heredoc. */
function mayOpen(ed: Editor, line: number): boolean {
  const text = ed.doc.line(line);
  // Groups, indentation and Markdown sections: the line itself says little, the lines after decide.
  if (INDENT_LANGS.has(ed.lang.name) && text.trim()) return true;
  // The syntax tree knows of case clauses and statements that go on below.
  if (ed.syntax?.startingAt(line).some((n) => n.type === 'case' || n.type === 'statement')) return true;
  if (IMPORT_RE.test(text) || isLineComment(ed, text) || (ed.lang.name === 'markdown' && /^#{1,6}\s/.test(text))) return true;
  // A string or comment that runs to the end of the line may continue below (any language).
  const toks = ed.hl.tokens(line).tokens, last = toks[toks.length - 1];
  if (last && (last.c === 's' || last.c === 'c') && last.to === text.length) return true;
  const count = (re: RegExp) => (text.match(re) ?? []).length;
  if (REGION_START.test(text) || /<<-?\s*['"]?\w+['"]?\s*$/.test(text)) return true;
  if (text.includes('/*') && text.lastIndexOf('*/') < text.lastIndexOf('/*')) return true;
  if (count(/(?<!\\)`/g) % 2 || count(/"""/g) % 2 || count(/'''/g) % 2) return true;
  if (text.includes('<') && count(/<[A-Za-z]/g) > count(/<\//g) + count(/\/>/g)) return true;
  const mask = codeMask(ed, line);
  let depth = 0;
  for (let j = text.length - 1; j >= 0; j--) {
    if (mask[j]) continue;
    const c = text[j];
    if (c === ')' || c === ']' || c === '}') depth++;
    else if (c === '(' || c === '[' || c === '{') { if (depth > 0) depth--; else return true; }
  }
  return false;
}

/** Foldable range that starts at a line, or null. */
export function foldRangeAt(ed: Editor, line: number): FoldRange | null {
  const doc = ed.doc, text = doc.line(line);
  const rs = ed.options.regionFolding ? REGION_START.exec(text) : null;
  if (rs) {
    let depth = 0;
    for (let i = line + 1; i < doc.lineCount && i < line + 20000; i++) {
      const t = doc.line(i);
      if (REGION_START.test(t)) depth++;
      else if (REGION_END.test(t)) { if (depth === 0) return i > line ? { start: line, end: i, label: rs[1] || 'region', kind: 'region' } : null; depth--; }
    }
    return null;
  }
  // A block comment that starts here and closes on a later line.
  const toks = ed.hl.tokens(line).tokens;
  const lastTok = toks[toks.length - 1];
  const bc = ed.lang.blockComment;
  if (bc && lastTok && lastTok.c === 'c' && lastTok.to === text.length && text.slice(lastTok.from).startsWith(bc[0]) && !text.endsWith(bc[1])) {
    for (let i = line + 1; i < doc.lineCount && i < line + 5000; i++) {
      if (doc.line(i).includes(bc[1])) return i > line + 0 ? { start: line, end: i, label: '⋯', kind: 'comment' } : null;
    }
  }
  // A multi-line string (template literal, """…""", heredoc) that opens here.
  const str = stringRangeAt(ed, line);
  if (str) return str;
  // A JSX / HTML element whose closing tag is on a later line.
  const el = elementRangeAt(ed, line);
  if (el) return el;
  // Groups of line comments and of imports.
  const group = commentGroupAt(ed, line) ?? importGroupAt(ed, line);
  if (group) return group;
  return bracketRangeAt(ed, line) ?? ed.syntax?.foldAt(line) ?? indentRangeAt(ed, line);
}

/** The last unmatched opening bracket on the line, to its partner. */
function bracketRangeAt(ed: Editor, line: number): FoldRange | null {
  const doc = ed.doc, text = doc.line(line);
  const mask = codeMask(ed, line), ls = doc.lineStart(line);
  let depth = 0;
  for (let j = text.length - 1; j >= 0; j--) {
    if (mask[j]) continue;
    const c = text[j];
    if (c === ')' || c === ']' || c === '}') depth++;
    else if (c === '(' || c === '[' || c === '{') {
      if (depth > 0) { depth--; continue; }
      const m = matchAt(ed, ls + j);
      if (m < 0) return null;
      const endLine = doc.lineAt(m);
      if (endLine - line < 1) return null;
      // The closing line folds in too ("{ ⋯ }") when it holds only closers
      // and punctuation ("}", "});", "],"); a line like "} else {" stays visible.
      const closing = doc.line(endLine).trim();
      if (/^[}\])]+[;,)\]}]*$/.test(closing)) return { start: line, end: endLine, label: '⋯ ' + closing, kind: 'block', closer: true };
      if (endLine - line < 2) return null;
      return { start: line, end: endLine - 1, label: '⋯', kind: 'block' };
    }
  }
  return null;
}

export class FoldState {
  list: Fold[] = [];
  /** per line, with the highlighter state it was found in */
  rangeCache = new Map<number, { r: FoldRange | null, st: string }>();
  /**
   * Maps folds through changes; folds that were edited inside are dropped. Folds are moved in
   * place (no copies: "fold all" in a large file keeps tens of thousands, and this runs on every
   * keystroke). Returns, with offsets mapped into the new text, the folds whose lines need their
   * hidden state counted again: the dropped ones, and those an edit ended right at or started right
   * after (lines typed at the end of a folded header go into the fold; a line break at its end
   * starts a visible line after it). The lines of the other folds moved with the edit
   * already (Layout.splice).
   * `linesAfter(c)`: does change c leave the text of the line it starts on alone, only adding or
   * removing whole lines after it? Such a change at a fold's end (Enter on a folded header, its
   * undo, Backspace on the empty line after the block) keeps the fold.
   */
  map(changes: Change[], linesAfter: (c: Change) => boolean = (c) => c.from === c.to && c.insert[0] === '\n'): Fold[] {
    const list = this.list;
    const recount: Fold[] = [];
    if (!list.length || !changes.length) return recount;
    const first = changes[0].from;
    let w = 0;
    for (let i = 0; i < list.length; i++) {
      const f = list[i];
      // Ends before the first change: neither touched nor moved.
      if (f.to + 1 <= first) { list[w++] = f; continue; }
      // Lines added or removed right after a fold's end leave it as it is.
      const touched = changes.some((c) => c.from < f.to + 1 && c.to > f.from && !(c.from === f.to && linesAfter(c)));
      const atEdge = !touched && changes.some((c) => c.to === f.from || c.from === f.to);
      f.from = mapPos(f.from, changes, -1);
      f.to = mapPos(f.to, changes, touched ? 1 : -1);
      if (touched || atEdge) recount.push(f);
      if (!touched) list[w++] = f;
    }
    list.length = w;
    return recount;
  }
  hidden(doc: Doc): number[] {
    const h = new Array<number>(doc.lineCount).fill(0);
    for (const f of this.list) {
      if (f.kind === 'inline') continue; // inline folds hide text inside one line, not lines
      const a = doc.lineAt(f.from), b = doc.lineAt(f.to);
      for (let i = a + 1; i <= b; i++) h[i] = 1;
    }
    return h;
  }
  /**
   * Hidden flags for lines [a, b] only (1 = inside a fold), from the folds that reach them.
   */
  hiddenIn(doc: Doc, a: number, b: number): number[] {
    const h = new Array<number>(b - a + 1).fill(0), lo = doc.lineStart(a), hi = doc.lineEnd(b);
    for (const f of this.list) {
      if (f.kind === 'inline' || f.to < lo || f.from > hi) continue;
      const s = Math.max(a, doc.lineAt(f.from) + 1), e = Math.min(b, doc.lineAt(f.to));
      for (let i = s; i <= e; i++) h[i - a] = 1;
    }
    return h;
  }
  /** Folds part of a line (a long string or comment) to a summary. */
  addInline(from: number, to: number, label: string) {
    if (this.list.some((f) => f.kind === 'inline' && f.from === from)) return false;
    this.list.push({ from, to, label, kind: 'inline' });
    this.list.sort((a, b) => a.from - b.from);
    return true;
  }
  /** Fold whose visible start line is `line`. */
  foldAtLine(doc: Doc, line: number): Fold | null { return this.onLine(doc, line)[0] ?? null; }
  /**
   * Folds that start on a line, in order. The list is sorted by start: a binary search, not a scan
   * (every drawn line asks, and "fold all" in a large file makes tens of thousands of folds).
   */
  onLine(doc: Doc, line: number): Fold[] {
    const list = this.list, ls = doc.lineStart(line), le = ls + doc.line(line).length;
    let lo = 0, hi = list.length;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (list[mid].from < ls) lo = mid + 1; else hi = mid; }
    let end = lo;
    while (end < list.length && list[end].from <= le) end++;
    return lo === end ? [] : list.slice(lo, end);
  }
  range(ed: Editor, line: number): FoldRange | null {
    // The gutter asks for every visible line on every draw; finding a block's end scans ahead, so
    // results survive edits elsewhere (see splice) and are re-checked against the line's state.
    const st = ed.hl.stateBefore(line), c = this.rangeCache.get(line);
    if (c && c.st === st) return c.r;
    // Cheap local test first: most lines open nothing, and finding a block's end scans ahead.
    const r = mayOpen(ed, line) ? foldRangeAt(ed, line) : null;
    if (this.rangeCache.size > 20000) this.rangeCache.clear();
    this.rangeCache.set(line, { r, st });
    return r;
  }
  /**
   * Lines [line, line+removed) became `added` lines (document already updated): keeps the cached
   * ranges the edit cannot have changed and shifts those below it.
   */
  splice(ed: Editor, line: number, removed: number, added: number) {
    if (!this.rangeCache.size) return;
    // A big cache (a long scroll through a large file) is cheaper to drop than to shift: the
    // visible lines are asked again.
    if (this.rangeCache.size > 4000) { this.rangeCache.clear(); return; }
    const d = added - removed, out = new Map<number, { r: FoldRange | null, st: string }>();
    for (const [l, c] of this.rangeCache) {
      // Below the edit: shifted; the first line below is asked again (a group may start there now).
      if (l > line + removed) out.set(l + d, c.r ? { r: { ...c.r, start: c.r.start + d, end: c.r.end + d }, st: c.st } : c);
      else if (l < line) {
        // Above the edit: a block that ends above it is unchanged (not a group or an indentation
        // block: the edit may extend those); "no range" stays so only for a line with nothing that
        // could open one (the edit may have added the missing closer).
        if (c.r ? c.r.end < line && !c.r.soft : !mayOpen(ed, l)) out.set(l, c);
      }
    }
    this.rangeCache = out;
  }
  add(doc: Doc, r: FoldRange) {
    const from = doc.lineEnd(r.start), to = doc.lineEnd(r.end);
    // Sorted insert (binary search): "fold all" adds tens of thousands in a large file.
    const list = this.list;
    let lo = 0, hi = list.length;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (list[mid].from < from) lo = mid + 1; else hi = mid; }
    if (list[lo]?.from === from) return false;
    // Folds inside it are kept: opening the outer fold shows them still folded.
    list.splice(lo, 0, { from, to, label: r.label, kind: r.kind });
    return true;
  }
  remove(f: Fold) { this.list = this.list.filter((x) => x !== f); }
  clear() { this.list = []; this.rangeCache.clear(); }
}

/** Does a closing line hold only closers and punctuation (so it can fold into the label)? */
const closerOnly = (s: string) => /^[}\])>`'";,]*$/.test(s) || /^<\/[\w.:-]*>[;,)]*$/.test(s);

/**
 * A string that opens at the end of this line and closes on a later line.
 */
function stringRangeAt(ed: Editor, line: number): FoldRange | null {
  const doc = ed.doc, toks = ed.hl.tokens(line).tokens, last = toks[toks.length - 1];
  if (!last || last.c !== 's' || last.to !== doc.line(line).length) return null;
  // The string must continue on the next line: there the first token is a string from column 0.
  const cont = (i: number) => { const t = ed.hl.tokens(i).tokens[0]; return t && t.c === 's' && t.from === 0 ? t : null; };
  let end = -1;
  for (let i = line + 1; i < doc.lineCount && i < line + 5000; i++) {
    const t = cont(i);
    if (!t) break;
    end = i;
    if (t.to < doc.line(i).length || !(i + 1 < doc.lineCount && cont(i + 1))) break;
  }
  if (end < 0) return null;
  const tail = doc.line(end).trim();
  const t = cont(end);
  const rest = t ? doc.line(end).slice(t.to).trim() : '';
  const closing = t ? doc.line(end).slice(Math.max(0, t.to - 3), t.to).replace(/[^`'"]/g, '') : '';
  if (end > line && closerOnly(rest)) return { start: line, end, label: '⋯ ' + (closing + rest || tail.slice(-6)), kind: 'string', closer: true };
  return end - line >= 2 ? { start: line, end: end - 1, label: '⋯', kind: 'string' } : null;
}

/**
 * The last opening tag on the line whose element closes on a later line.
 */
function elementRangeAt(ed: Editor, line: number): FoldRange | null {
  if (!['javascript', 'html'].includes(ed.lang.name)) return null;
  const doc = ed.doc, text = doc.line(line), ls = doc.lineStart(line);
  const tagToks = ed.hl.tokens(line).tokens.filter((t) => t.c === 't' && text[t.from] === '<' && text[t.from + 1] !== '/');
  for (let k = tagToks.length - 1; k >= 0; k--) {
    const tok = tagToks[k];
    const name = /^<([A-Za-z][\w.:-]*)/.exec(text.slice(tok.from))?.[1];
    if (!name) continue;
    const pair = tagPairAt(ed, ls + tok.from + 1);
    if (!pair) continue;
    const endLine = doc.lineAt(pair.close[0]);
    if (endLine <= line) continue;
    const closing = doc.line(endLine).trim();
    if (closerOnly(closing)) return { start: line, end: endLine, label: '⋯ ' + closing, kind: 'block', closer: true };
    return endLine - line >= 2 ? { start: line, end: endLine - 1, label: '⋯', kind: 'block' } : null;
  }
  return null;
}

/**
 * A long string or comment on a soft-wrapped line that can fold to a
 * one-row summary. Prefers the token under the caret.
 */
export function inlineFoldCandidate(ed: Editor, line: number, col = -1): { from: number, to: number, label: string } | null {
  const L = ed.layout.line(line);
  if (L.rows.length < 2 && ed.layout.wrapWidth !== Infinity) return null;
  const doc = ed.doc, ls = doc.lineStart(line), text = doc.line(line);
  const cell = ed.measurer.cell('');
  const room = ed.layout.wrapWidth === Infinity ? 80 * cell : ed.layout.wrapWidth;
  const toks = ed.hl.tokens(line).tokens.filter((t) => (t.c === 's' || t.c === 'c') && (t.to - t.from) * cell > room * 0.6);
  if (!toks.length) return null;
  const tok = toks.find((t) => t.from <= col && col <= t.to) ?? toks.reduce((a, b) => (b.to - b.from > a.to - a.from ? b : a));
  // Summary: as much of the start as fits on the rest of the row, then "…" (and the closing quote).
  const startX = L.cl[Math.min(L.n - 1, tok.from)] % room;
  const chars = Math.max(8, Math.floor((room - startX) / cell) - 4);
  const body = text.slice(tok.from, tok.to);
  const quote = tok.c === 's' && /["'`]$/.test(body) ? body[body.length - 1] : '';
  const label = body.slice(0, chars - quote.length).trimEnd() + '…' + quote;
  return { from: ls + tok.from, to: ls + tok.to, label };
}
