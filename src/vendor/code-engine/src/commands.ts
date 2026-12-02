// Commands: named editor actions, bound to keys by the keymap and callable
// through editor.execCommand(name). A command returns false when it did nothing.
import { prevCluster, nextCluster, wordStepInLine, wordAround, SPACE_RE } from './text/unicode.ts';
import { mapPos } from './state/changes.ts';
import { guessDelimiter, splitCells } from './lang/csv.ts';
import { cursor, rFrom, rTo, isEmpty } from './state/selection.ts';
import { bracketPair, enclosingPair } from './features/brackets.ts';
import { builtInFormatter } from './features/format.ts';
import { quickPick } from './view/panels.ts';
import { textCommands } from './features/texttools.ts';
import { exportPng, exportSvg } from './features/export-image.ts';
import { showPalette } from './features/values/types-more.ts';
import { expandSelection, shrinkSelection } from './features/select-expand.ts';
import { emmetAt } from './features/emmet.ts';
import { toggleTabFocus } from './features/keyboard-help.ts';
import { printCode } from './features/print.ts';
import { ENCODINGS, encodingLabel } from './features/encoding.ts';
import { openThemeEditor } from './features/theme.ts';
import { openWorkspaceSearch } from './features/workspace-search.ts';
import { pickToken } from './features/design-tokens.ts';
import { changeCase, sortLines, joinLines, convertIndent, subwordStep, trimTrailing, detectIndent } from './features/textops.ts';

import type { Editor } from './editor.ts';
import type { Range as SelRange } from './state/selection.ts';
import type { Change } from './state/changes.ts';
import type { FoldRange } from './features/folding.ts';
import type { PickItem } from './view/panels.ts';

/* ----------------------------------------------------------------- steps */

export function clusterStep(ed: Editor, pos: number, dir: number): number {
  const doc = ed.doc, line = doc.lineAt(pos), ls = doc.lineStart(line), col = pos - ls, text = doc.line(line);
  if (dir < 0) {
    if (col > 0) return ls + prevCluster(text, col);
    let p = Math.max(0, pos - 1);
    if (ed.layout.hidden[doc.lineAt(p)]) p = doc.lineEnd(ed.layout.visibleLine(doc.lineAt(p))); // skip folded lines
    return p;
  }
  if (col < text.length) return ls + nextCluster(text, col);
  let next = line + 1;
  while (next < doc.lineCount && ed.layout.hidden[next]) next++;
  return next < doc.lineCount ? doc.lineStart(next) : pos;
}
export function wordStep(ed: Editor, pos: number, dir: number): number {
  const doc = ed.doc, line = doc.lineAt(pos), ls = doc.lineStart(line);
  const c = wordStepInLine(doc.line(line), pos - ls, dir);
  return c === null ? clusterStep(ed, pos, dir) : ls + c;
}
export function unitRange(ed: Editor, pos: number, unit: 'word' | 'line'): { from: number; to: number } {
  const doc = ed.doc, line = doc.lineAt(pos), ls = doc.lineStart(line), text = doc.line(line);
  if (unit === 'line') return { from: ls, to: line < doc.lineCount - 1 ? doc.lineStart(line + 1) : ls + text.length };
  const w = wordAround(text, pos - ls);
  if (!w) return { from: pos, to: pos };
  // CSV: a word never runs past its cell ("12,5" in a comma file is two cells, not one number).
  if (ed.lang.name === 'csv') {
    const [d, open] = ed.hl.stateBefore(line).split('|');
    const c = pos - ls, { cells } = splitCells(text, d || guessDelimiter(text), open === '1');
    // The cell starting at the click; at a separator, the cell before it.
    const cell = cells.find(([a, b]) => a <= c && c < b) ?? cells.find(([a, b]) => a <= c && c <= b);
    if (cell) return { from: ls + Math.max(w.from, cell[0]), to: ls + Math.min(w.to, cell[1]) };
  }
  return { from: ls + w.from, to: ls + w.to };
}

/* ------------------------------------------------------------- movement */

function moveH(ed: Editor, dir: number, extend: boolean, byWord: boolean) {
  const ranges = ed.sel.ranges.map((r) => {
    let p: number, side = 1;
    if (!extend && !byWord && !isEmpty(r)) p = dir < 0 ? rFrom(r) : rTo(r);
    else if (byWord) p = wordStep(ed, r.head, dir);
    else {
      const v = ed.options.bidiCursor === 'visual' ? ed.layout.visualStep(r.head, r.side ?? 1, dir) : null;
      if (v) { p = v.pos; side = v.side; } else p = clusterStep(ed, r.head, dir);
    }
    return extend ? { anchor: r.anchor, head: p, side } : cursor(p, { side });
  });
  ed.setSelection(ranges, ed.sel.main);
}
function moveV(ed: Editor, dir: number, extend: boolean, count = 1) {
  const lay = ed.layout, lh = lay.lineHeight, total = lay.totalRows();
  const ranges = ed.sel.ranges.map((r) => {
    const c = lay.coordsAt(r.head, r.side);
    const goalX = r.goalX ?? c.x;
    const ny = c.y + dir * count * lh + lh / 2;
    let res: { pos: number; side: number };
    if (ny < 0) res = { pos: 0, side: 1 };
    else if (ny >= total * lh) res = { pos: ed.doc.length, side: 1 };
    else res = lay.offsetAt(goalX, ny);
    return { anchor: extend ? r.anchor : res.pos, head: res.pos, side: res.side, goalX };
  });
  ed.setSelection(ranges, ed.sel.main);
}
function homeEnd(ed: Editor, end: boolean, extend: boolean, docLevel: boolean) {
  const ranges = ed.sel.ranges.map((r) => {
    let p: number, side = 1;
    if (docLevel) p = end ? ed.doc.length : 0;
    else {
      const c = ed.layout.coordsAt(r.head, r.side);
      const L = ed.layout.line(c.line), row = L.rows[c.row], ls = ed.doc.lineStart(c.line);
      if (end) { p = ls + row.to; if (c.row < L.rows.length - 1) side = -1; }
      else if (c.row === 0) {
        const fnw = ls + (/^[ \t]*/.exec(L.text)?.[0].length ?? 0);
        p = r.head === fnw ? ls : fnw;
      } else p = ls + row.from;
    }
    return { anchor: extend ? r.anchor : p, head: p, side };
  });
  ed.setSelection(ranges, ed.sel.main);
}
const pageRows = (ed: Editor) => Math.max(1, Math.floor(ed.els.scroller.clientHeight / ed.layout.lineHeight) - 1);

/* -------------------------------------------------------------- editing */

const indentUnit = (ed: Editor) => (ed.options.insertSpaces ? ' '.repeat(ed.options.tabSize) : '\t');

export function insertText(ed: Editor, text: string, kind = 'input') {
  ed.changeByRange((r) => ({ changes: [{ from: rFrom(r), to: rTo(r), insert: text }], range: cursor(rFrom(r) + text.length) }), kind);
}
function deleteDir(ed: Editor, dir: number, byWord: boolean) {
  const pairs = ed.options.autoCloseBrackets ? ed.lang.closePairs ?? {} : {};
  ed.changeByRange((r) => {
    if (!isEmpty(r)) return { changes: [{ from: rFrom(r), to: rTo(r), insert: '' }], range: cursor(rFrom(r)) };
    // Backspace between an empty auto-closed pair deletes both.
    if (dir < 0 && !byWord) {
      const before = ed.doc.charAt(r.head - 1), after = ed.doc.charAt(r.head);
      if (pairs[before] && pairs[before] === after) return { changes: [{ from: r.head - 1, to: r.head + 1, insert: '' }], range: cursor(r.head - 1) };
    }
    // An empty line right after a folded block (Backspace on it, Delete just after the block) goes
    // away and the block stays folded: no text joins its hidden last line.
    if (!byWord && ed.folds.list.length) {
      const nl = dir < 0 ? r.head - 1 : r.head;
      const line = ed.doc.lineAt(Math.max(0, nl));
      const empty = ed.doc.charAt(nl) === '\n' && ed.doc.line(line + 1) === '';
      if (empty && ed.layout.hidden[line] && ed.folds.list.some((f) => f.to === nl && f.kind !== 'inline')) return { changes: [{ from: nl, to: nl + 1, insert: '' }], range: cursor(nl) };
    }
    const p = byWord ? wordStep(ed, r.head, dir) : clusterStep(ed, r.head, dir);
    const a = Math.min(p, r.head), z = Math.max(p, r.head);
    return { changes: [{ from: a, to: z, insert: '' }], range: cursor(a) };
  }, 'delete');
}
function newline(ed: Editor) {
  const unit = indentUnit(ed);
  ed.changeByRange((r) => {
    const from = rFrom(r), to = rTo(r);
    const line = ed.doc.lineAt(from), ls = ed.doc.lineStart(line), text = ed.doc.line(line);
    // At the end of a folded header the new line goes after the folded block, at the header's
    // indentation; the block stays folded (its lines are not where the caret is).
    const fold = from === to ? ed.folds.onLine(ed.doc, line).find((f) => f.kind !== 'inline' && f.from === from) : undefined;
    if (fold) {
      const ins = '\n' + (/^[ \t]*/.exec(text)?.[0] ?? '');
      return { changes: [{ from: fold.to, to: fold.to, insert: ins }], range: cursor(fold.to + ins.length) };
    }
    const indent = (/^[ \t]*/.exec(text)?.[0] ?? '').slice(0, from - ls);
    const before = text.slice(0, from - ls);
    const after = ed.doc.charAt(to);
    const opens = ed.lang.indentAfter?.test(before);
    const open = before.trimEnd().slice(-1);
    if (opens) {
      if (after && ed.lang.closePairs?.[open] === after) {
        const ins = '\n' + indent + unit + '\n' + indent;
        return { changes: [{ from, to, insert: ins }], range: cursor(from + 1 + indent.length + unit.length) };
      }
      const ins = '\n' + indent + unit;
      return { changes: [{ from, to, insert: ins }], range: cursor(from + ins.length) };
    }
    const ins = '\n' + indent;
    return { changes: [{ from, to, insert: ins }], range: cursor(from + ins.length) };
  }, 'newline');
}
/** Lines covered by the selection (a range ending at column 0 does not take that line). */
export function coveredLines(ed: Editor): number[] {
  const set = new Set<number>();
  for (const r of ed.sel.ranges) {
    const a = ed.doc.lineAt(rFrom(r));
    let b = ed.doc.lineAt(rTo(r));
    if (b > a && rTo(r) === ed.doc.lineStart(b)) b--;
    for (let i = a; i <= b; i++) set.add(i);
  }
  // A folded block moves, copies and deletes as a whole.
  for (const s of ed.foldSpans()) {
    const a = ed.doc.lineAt(s.start), b = ed.doc.lineAt(s.end);
    let touched = false;
    for (let i = a; i <= b && !touched; i++) touched = set.has(i);
    if (touched) for (let i = a; i <= b; i++) set.add(i);
  }
  return [...set].sort((x, y) => x - y);
}
/** Applies line-start changes and maps the selection through them. */
function dispatchMapped(ed: Editor, changes: Change[], kind: string) {
  if (!changes.length) return false;
  const ranges = ed.sel.ranges.map((r) => {
    const fwd = r.head >= r.anchor;
    const f = mapPos(rFrom(r), changes, -1), t = mapPos(rTo(r), changes, 1);
    return fwd ? { anchor: f, head: t } : { anchor: t, head: f };
  });
  ed.dispatch({ changes, selection: { ranges, main: ed.sel.main }, kind });
  return true;
}
function indentLines(ed: Editor, dir: number) {
  const unit = indentUnit(ed), changes: Change[] = [];
  for (const i of coveredLines(ed)) {
    const ls = ed.doc.lineStart(i), text = ed.doc.line(i);
    if (dir > 0) { if (text.length) changes.push({ from: ls, to: ls, insert: unit }); continue; }
    const m = new RegExp(`^(\\t| {1,${ed.options.tabSize}})`).exec(text);
    if (m) changes.push({ from: ls, to: ls + m[0].length, insert: '' });
  }
  return dispatchMapped(ed, changes, 'indent');
}
function moveLines(ed: Editor, dir: number) {
  const doc = ed.doc, lines = coveredLines(ed);
  if (!lines.length) return false;
  // Move each contiguous block of selected lines past its neighbour.
  const blocks: [number, number][] = [];
  for (const l of lines) { const b = blocks[blocks.length - 1]; if (b && b[1] === l - 1) b[1] = l; else blocks.push([l, l]); }
  if (dir < 0 && blocks[0][0] === 0) return false;
  if (dir > 0 && blocks[blocks.length - 1][1] === doc.lineCount - 1) return false;
  const changes: Change[] = [];
  let shift = 0;
  for (const [a, b] of blocks) {
    const block = doc.lineRange(a, b + 1).join('\n');
    if (dir < 0) {
      const prev = doc.line(a - 1);
      changes.push({ from: doc.lineStart(a - 1), to: doc.lineEnd(b), insert: block + '\n' + prev });
      shift = -(prev.length + 1);
    } else {
      const next = doc.line(b + 1);
      changes.push({ from: doc.lineStart(a), to: doc.lineEnd(b + 1), insert: next + '\n' + block });
      shift = next.length + 1;
    }
  }
  const ranges = ed.sel.ranges.map((r) => ({ anchor: r.anchor + shift, head: r.head + shift }));
  // The moved lines and the line they jumped over swap places by gliding.
  const oldLineOf = (l: number) => {
    for (const [a, b] of blocks) {
      if (dir < 0) { if (l >= a - 1 && l <= b - 1) return l + 1; if (l === b) return a - 1; }
      else { if (l >= a + 1 && l <= b + 1) return l - 1; if (l === a) return b + 1; }
    }
    return l;
  };
  ed.withMotion(() => ed.dispatch({ changes, selection: { ranges, main: ed.sel.main }, kind: 'moveLine' }), oldLineOf);
  const [a, b] = blocks[0];
  ed.flashLine(a + dir, b + dir);
  return true;
}
function copyLines(ed: Editor, dir: number) {
  const doc = ed.doc, lines = coveredLines(ed);
  const a = lines[0], b = lines[lines.length - 1];
  const block = doc.lineRange(a, b + 1).join('\n');
  const len = block.length + 1;
  const changes = [{ from: doc.lineEnd(b), to: doc.lineEnd(b), insert: '\n' + block }];
  const ranges = ed.sel.ranges.map((r) => (dir > 0 ? { anchor: r.anchor + len, head: r.head + len } : { anchor: r.anchor, head: r.head }));
  ed.dispatch({ changes, selection: { ranges, main: ed.sel.main }, kind: 'copyLine' });
  ed.flashLine(dir > 0 ? b + 1 : a, dir > 0 ? b + 1 + (b - a) : b);
  return true;
}
function deleteLines(ed: Editor) {
  const doc = ed.doc, lines = coveredLines(ed);
  const changes: Change[] = [];
  for (const i of lines) {
    if (i < doc.lineCount - 1) changes.push({ from: doc.lineStart(i), to: doc.lineStart(i + 1), insert: '' });
    else if (i > 0) changes.push({ from: doc.lineEnd(i - 1), to: doc.lineEnd(i), insert: '' });
    else changes.push({ from: 0, to: doc.lineEnd(0), insert: '' });
  }
  const ranges = ed.sel.ranges.map((r) => cursor(mapPos(r.head, changes.slice().sort((x, y) => x.from - y.from), -1)));
  ed.dispatch({ changes, selection: { ranges, main: ed.sel.main }, kind: 'deleteLine' });
  return true;
}
function insertLine(ed: Editor, dir: number) {
  const unit = indentUnit(ed);
  ed.changeByRange((r) => {
    const line = ed.doc.lineAt(r.head), text = ed.doc.line(line);
    let indent = /^[ \t]*/.exec(text)?.[0] ?? '';
    if (dir > 0 && ed.lang.indentAfter?.test(text)) indent += unit;
    if (dir > 0) { const p = ed.doc.lineEnd(line); return { changes: [{ from: p, to: p, insert: '\n' + indent }], range: cursor(p + 1 + indent.length) }; }
    const p = ed.doc.lineStart(line);
    return { changes: [{ from: p, to: p, insert: indent + '\n' }], range: cursor(p + indent.length) };
  }, 'newline');
  return true;
}
function toggleComment(ed: Editor): boolean {
  const token = ed.lang.lineComment;
  if (!token) return toggleBlockComment(ed);
  const doc = ed.doc, lines = coveredLines(ed).filter((i) => doc.line(i).trim());
  if (!lines.length) return false;
  const allCommented = lines.every((i) => doc.line(i).trimStart().startsWith(token));
  const minIndent = Math.min(...lines.map((i) => (/^[ \t]*/.exec(doc.line(i))?.[0].length ?? 0)));
  const changes: Change[] = [];
  for (const i of lines) {
    const ls = doc.lineStart(i), text = doc.line(i);
    if (allCommented) {
      const at = text.indexOf(token);
      const len = token.length + (text[at + token.length] === ' ' ? 1 : 0);
      changes.push({ from: ls + at, to: ls + at + len, insert: '' });
    } else changes.push({ from: ls + minIndent, to: ls + minIndent, insert: token + ' ' });
  }
  return dispatchMapped(ed, changes, 'comment');
}
function toggleBlockComment(ed: Editor): boolean {
  const bc = ed.lang.blockComment;
  if (!bc) return false;
  const [open, close] = bc;
  ed.changeByRange((r) => {
    let from = rFrom(r), to = rTo(r);
    if (from === to) { const line = ed.doc.lineAt(from); from = ed.doc.lineStart(line); to = ed.doc.lineEnd(line); }
    const text = ed.doc.slice(from, to);
    const m = new RegExp(`^(\\s*)${escapeRe(open)} ?([\\s\\S]*?) ?${escapeRe(close)}(\\s*)$`).exec(text);
    if (m) {
      const inner = m[1] + m[2] + m[3];
      return { changes: [{ from, to, insert: inner }], range: { anchor: from, head: from + inner.length } };
    }
    const ins = `${open} ${text} ${close}`;
    return { changes: [{ from, to, insert: ins }], range: { anchor: from, head: from + ins.length } };
  }, 'comment');
  return true;
}
export const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/* ------------------------------------------------------------ selection */

function selectNextOccurrence(ed: Editor, skip = false) {
  if (!ed.options.multiCursor) return false;
  const m = ed.mainRange;
  if (isEmpty(m)) {
    const w = unitRange(ed, m.head, 'word');
    if (w.from === w.to || SPACE_RE.test(ed.doc.slice(w.from, w.to))) return false;
    const ranges = ed.sel.ranges.slice();
    ranges[ed.sel.main] = { anchor: w.from, head: w.to };
    ed.setSelection(ranges, ed.sel.main);
    return true;
  }
  const needle = ed.doc.slice(rFrom(m), rTo(m));
  const hay = ed.doc.text();
  let start = rTo(m);
  for (let tries = 0; tries < 2; tries++) {
    for (let idx = hay.indexOf(needle, start); idx >= 0; idx = hay.indexOf(needle, idx + 1)) {
      const taken = ed.sel.ranges.some((r) => rFrom(r) < idx + needle.length && rTo(r) > idx);
      if (taken) continue;
      let ranges = [...ed.sel.ranges, { anchor: idx, head: idx + needle.length }];
      if (skip) ranges = ranges.filter((r) => r !== m);
      ed.setSelection(ranges, ranges.length - 1, { scroll: 'center', kind: 'reveal' });
      ed.flash(idx, idx + needle.length);
      ed.announce(ed.phrases.cursors.replace('{n}', String(ed.sel.ranges.length)));
      return true;
    }
    start = 0;
  }
  return false;
}
function selectAllOccurrences(ed: Editor) {
  if (!ed.options.multiCursor) return false;
  const m = ed.mainRange;
  const w = isEmpty(m) ? unitRange(ed, m.head, 'word') : { from: rFrom(m), to: rTo(m) };
  const needle = ed.doc.slice(w.from, w.to);
  if (!needle.trim()) return false;
  const hay = ed.doc.text();
  const ranges: SelRange[] = [];
  let main = 0;
  for (let idx = hay.indexOf(needle); idx >= 0 && ranges.length < 10000; idx = hay.indexOf(needle, idx + needle.length)) {
    if (idx === w.from) main = ranges.length;
    ranges.push({ anchor: idx, head: idx + needle.length });
  }
  ed.setSelection(ranges, main, { scroll: false });
  ed.announce(ed.phrases.cursors.replace('{n}', String(ranges.length)));
  return true;
}
function addCursorVertical(ed: Editor, dir: number) {
  if (!ed.options.multiCursor) return false;
  const lay = ed.layout, lh = lay.lineHeight;
  const extra: SelRange[] = [];
  for (const r of ed.sel.ranges) {
    const c = lay.coordsAt(r.head, r.side);
    const y = c.y + dir * lh + lh / 2;
    if (y < 0 || y >= lay.totalRows() * lh) continue;
    const p = lay.offsetAt(r.goalX ?? c.x, y);
    extra.push(cursor(p.pos, { side: p.side, goalX: r.goalX ?? c.x }));
  }
  if (!extra.length) return false;
  const ranges = [...ed.sel.ranges, ...extra];
  ed.setSelection(ranges, ranges.length - 1);
  return true;
}

/* ------------------------------------------------------ block selection */

/** Last line of a fold range including its closing line. */
const blockEnd = (r: FoldRange) => (r.kind === 'block' && !r.closer ? r.end + 1 : r.end);

/**
 * Ctrl+Shift+Down: the line, then the line with its block, then the enclosing
 * block, and so on. Ctrl+Shift+Up walks back.
 */
function expandBlock(ed: Editor) {
  const doc = ed.doc, m = ed.mainRange;
  let a = doc.lineAt(rFrom(m)), b = doc.lineAt(rTo(m));
  if (b > a && rTo(m) === doc.lineStart(b)) b--;
  const whole = rFrom(m) === doc.lineStart(a) && rTo(m) >= doc.lineEnd(b) && !isEmpty(m);
  let na = a, nb = b;
  if (!whole) { /* first step: the whole lines */ }
  else {
    const own = ed.folds.range(ed, a);
    if (own && blockEnd(own) > b) nb = blockEnd(own);
    else {
      // The nearest block that starts above and reaches past the selection.
      for (let i = a - 1, n = 0; i >= 0 && n < 5000; i--, n++) {
        const r = ed.folds.range(ed, i);
        if (r && blockEnd(r) >= b) { na = i; nb = Math.max(b, blockEnd(r)); break; }
      }
      if (na === a && nb === b) { na = 0; nb = doc.lineCount - 1; }
    }
  }
  const stack = (ed.blockStack ??= []);
  const top = stack[stack.length - 1];
  if (!top || top.after.anchor !== m.anchor || top.after.head !== m.head) stack.length = 0; // a new walk
  const next = { anchor: doc.lineStart(na), head: doc.lineEnd(nb) };
  if (next.anchor === m.anchor && next.head === m.head) return false;
  stack.push({ before: { anchor: m.anchor, head: m.head }, after: next });
  ed.setSelection([next], 0, { scroll: false });
  ed.flash(next.anchor, next.head);
  return true;
}
function shrinkBlock(ed: Editor) {
  const stack = ed.blockStack ?? [], m = ed.mainRange, top = stack[stack.length - 1];
  if (!top || top.after.anchor !== m.anchor || top.after.head !== m.head) return false;
  stack.pop();
  ed.setSelection([top.before], 0, { scroll: false });
  return true;
}

/* ------------------------------------------------------ text operations */

/** Lines a command works on: the selected lines, or every line when nothing is selected. */
function targetLines(ed: Editor, allWhenEmpty = true): [number, number] {
  const m = ed.mainRange, doc = ed.doc;
  if (isEmpty(m) && ed.sel.ranges.length === 1 && allWhenEmpty) return [0, doc.lineCount - 1];
  const lines = coveredLines(ed);
  return [lines[0], lines[lines.length - 1]];
}
/** Replaces lines a..b and selects the result. */
function replaceLines(ed: Editor, a: number, b: number, next: string[], kind: string) {
  const doc = ed.doc, from = doc.lineStart(a), to = doc.lineEnd(b), text = next.join('\n');
  if (text === doc.slice(from, to)) return false;
  ed.dispatch({ changes: [{ from, to, insert: text }], selection: { ranges: [{ anchor: from, head: from + text.length }] }, kind });
  ed.flash(from, from + text.length);
  return true;
}
function onLines(ed: Editor, fn: (lines: string[]) => string[], kind: string, allWhenEmpty = true) {
  const [a, b] = targetLines(ed, allWhenEmpty);
  return replaceLines(ed, a, b, fn(ed.doc.lineRange(a, b + 1)), kind);
}
/** Case change on each selection (or the word at the caret). */
function caseChange(ed: Editor, mode: 'upper' | 'lower' | 'title') {
  ed.changeByRange((r) => {
    const span = isEmpty(r) ? unitRange(ed, r.head, 'word') : { from: rFrom(r), to: rTo(r) };
    const text = changeCase(ed.doc.slice(span.from, span.to), mode, ed.options.locale);
    return { changes: [{ from: span.from, to: span.to, insert: text }], range: { anchor: span.from, head: span.from + text.length } };
  }, 'case');
}
/** Swaps the clusters around the caret (at a line end: the two before it). */
function transpose(ed: Editor) {
  ed.changeByRange((r) => {
    if (!isEmpty(r)) return { changes: [], range: r };
    const doc = ed.doc, line = doc.lineAt(r.head), ls = doc.lineStart(line), text = doc.line(line);
    let col = r.head - ls;
    if (col === 0 || text.length < 2) return { changes: [], range: r };
    if (col >= text.length) col = prevCluster(text, text.length);
    const a = prevCluster(text, col), b = nextCluster(text, col);
    const left = text.slice(a, col), right = text.slice(col, b);
    return { changes: [{ from: ls + a, to: ls + b, insert: right + left }], range: cursor(ls + b) };
  }, 'transpose');
}
/** Selects what is inside the enclosing brackets; again: the brackets too. */
function selectInsideBrackets(ed: Editor) {
  const m = ed.mainRange;
  const pair = enclosingPair(ed, isEmpty(m) ? m.head : rFrom(m));
  if (!pair) return false;
  let [a, b] = pair;
  if (rFrom(m) === a + 1 && rTo(m) === b) { ed.setSelection([{ anchor: a, head: b + 1 }], 0); return true; } // already inside → include brackets
  if (rFrom(m) === a && rTo(m) === b + 1) { const outer = enclosingPair(ed, a); if (!outer) return false; [a, b] = outer; }
  ed.setSelection([{ anchor: a + 1, head: b }], 0);
  return true;
}
function subword(ed: Editor, dir: number, extend: boolean) {
  const ranges = ed.sel.ranges.map((r) => {
    const doc = ed.doc, line = doc.lineAt(r.head), ls = doc.lineStart(line), col = r.head - ls, text = doc.line(line);
    const p = (dir < 0 && col === 0) || (dir > 0 && col >= text.length) ? clusterStep(ed, r.head, dir) : ls + subwordStep(text, col, dir);
    return extend ? { anchor: r.anchor, head: p } : cursor(p);
  });
  ed.setSelection(ranges, ed.sel.main);
}

/* ------------------------------------------------- formatting, palette */

/** Formats with the language server, else a built-in formatter (JSON, CSS). */
function format(ed: Editor, selection: boolean) {
  const f = ed.lsp?.features;
  if (f && ed.lsp?.langName === ed.lang.name && (f.caps.documentFormattingProvider || f.caps.documentRangeFormattingProvider)) { f.format(selection); return true; }
  const fn = builtInFormatter(ed.lang.name);
  if (!fn) { ed.announce(ed.phrases.noFormatter); return false; }
  const unit = ed.options.insertSpaces ? ' '.repeat(ed.options.tabSize) : '\t';
  const text = ed.doc.text(), out = fn(text, unit);
  if (out === text) { ed.announce(ed.phrases.alreadyFormatted); return true; }
  const head = ed.mainRange.head;
  ed.dispatch({ changes: [{ from: 0, to: text.length, insert: out }], selection: { ranges: [cursor(Math.min(head, out.length))] }, kind: 'format', scroll: false });
  ed.announce(ed.phrases.formatted);
  return true;
}
/** Tab after an Emmet abbreviation ("ul>li*3", "m10"): the markup as a snippet. */
function expandEmmet(ed: Editor) {
  const m = ed.mainRange;
  if (!ed.options.emmet || ed.sel.ranges.length !== 1 || !isEmpty(m) || ed.options.readOnly) return false;
  const hit = emmetAt(ed, m.head);
  if (!hit) return false;
  ed.completion.insertSnippet(hit.snippet, hit.from, m.head);
  return true;
}
/** Status bar › encoding: save in another encoding, or read the file again in one. */
function changeEncoding(ed: Editor) {
  const p = ed.phrases;
  const items: PickItem[] = [];
  for (const name of ENCODINGS) {
    if (ed.sourceBytes) items.push({ label: p.encodingReopen.replace('{enc}', encodingLabel({ name, bom: false })), filterText: 'reopen ' + name, run: () => ed.reopenWithEncoding(name) });
  }
  for (const name of ENCODINGS) {
    for (const bom of name === 'utf-8' || name.startsWith('utf-16') ? [false, true] : [false]) {
      items.push({ label: p.encodingSave.replace('{enc}', encodingLabel({ name, bom })), hint: ed.encoding.name === name && ed.encoding.bom === bom ? '✓' : '', filterText: 'save ' + name, run: () => ed.setEncoding(name, bom) });
    }
  }
  quickPick(ed, { placeholder: p.encodingPick.replace('{enc}', encodingLabel(ed.encoding)), items });
  return true;
}
/** F8 without a language server: the linter's problems. */
function goProblem(ed: Editor, dir: number) {
  const list = ed.allDiagnostics();
  if (!list.length || !ed.options.diagnostics) return false;
  const head = ed.mainRange.head;
  const d = (dir > 0 ? list.find((x) => x.from > head) : [...list].reverse().find((x) => x.from < head)) ?? (dir > 0 ? list[0] : list[list.length - 1]);
  ed.setSelection([{ anchor: d.from, head: d.from }], 0, { scroll: 'center', kind: 'reveal' });
  ed.flash(d.from, Math.max(d.to, d.from + 1));
  ed.announce(d.message);
  ed.toast(d.message);
  return true;
}
/** Human label for a command name ("sortLinesAsc" → "Sort lines asc"). */
export function commandLabel(ed: Editor, name: string): string {
  const p = ed.phrases['cmd_' + name];
  if (p) return p;
  const words = name.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
  return words[0].toUpperCase() + words.slice(1);
}
/** Key binding shown next to a command. */
export function bindingOf(ed: Editor, name: string): string {
  for (const [k, v] of ed.keymap.map) if (v === name) {
    return k.replace(/Mod/g, /Mac/.test(navigator.platform) ? '⌘' : 'Ctrl').replace(/-/g, '+').replace(/Arrow/g, '')
      .replace(/(^|\+)([a-z])(?=$| )/g, (_m: string, p: string, c: string) => p + c.toUpperCase()); // Ctrl+a → Ctrl+A
  }
  return '';
}
const HIDDEN_IN_PALETTE = /^(cursor|select)(Left|Right|Up|Down|Word|Subword|Page|Line(Start|End)|Doc)|^(delete(Left|Right|Word)|newline|indentOrTab|escape|commandPalette)/;
/** F1 / Ctrl+Shift+P. */
function commandPalette(ed: Editor) {
  const items = [...Object.keys(commands), ...Object.keys(ed.plugins?.commands ?? {})].filter((n) => !HIDDEN_IN_PALETTE.test(n)).map((n) => ({
    label: commandLabel(ed, n), hint: bindingOf(ed, n), filterText: commandLabel(ed, n) + ' ' + n, run: () => ed.execCommand(n),
  })).sort((a, b) => a.label.localeCompare(b.label, ed.options.locale));
  quickPick(ed, { placeholder: ed.phrases.commandPalette, items });
}
/** Ctrl+Shift+M: diagnostics in the bottom panel. */
function showProblems(ed: Editor) {
  const list = ed.allDiagnostics();
  const items = list.map((d) => ({ label: d.message.split('\n')[0], detail: [d.source, d.code].filter(Boolean).join(' '), pos: d.from,
    icon: d.severity === 1 ? '●' : d.severity === 2 ? '▲' : 'i', cls: 'ce-sev-' + d.severity }));
  ed.bottom.show('problems', ed.phrases.problemsTitle.replace('{n}', String(items.length)), items, ed.phrases.noProblems);
  ed.bottom.list.focus();
  return true;
}

/* ----------------------------------------------------------- the table */

export const commands: Record<string, (ed: Editor) => boolean | void> = {
  ...textCommands,
  showTodos: (ed) => ed.status.showTodos(),
  showColorPalette: (ed) => showPalette(ed),
  exportImage: (ed) => exportPng(ed),
  exportImageSvg: (ed) => exportSvg(ed),
  save: (ed) => { ed.save(); return true; },
  addNote: (ed) => { ed.guards.editNote(ed.doc.lineAt(ed.mainRange.head)); return true; },
  showNotes: (ed) => ed.guards.showNotes(),
  removeNote: (ed) => ed.guards.removeNote(ed.doc.lineAt(ed.mainRange.head)),
  pasteFromHistory: (ed) => { if (ed.options.readOnly) return false; ed.guards.pasteFromHistory(); return true; },
  toggleFunMode: (ed) => { ed.setOption('funMode', !ed.options.funMode); return true; },
  toggleFocusMode: (ed) => { ed.setOption('focusMode', !ed.options.focusMode); return true; },
  toggleTypewriter: (ed) => { ed.setOption('typewriter', !ed.options.typewriter); return true; },
  toggleZenMode: (ed) => { ed.setOption('zenMode', !ed.options.zenMode); return true; },
  cursorLeft: (ed) => moveH(ed, -1, false, false),
  cursorRight: (ed) => moveH(ed, 1, false, false),
  selectLeft: (ed) => moveH(ed, -1, true, false),
  selectRight: (ed) => moveH(ed, 1, true, false),
  cursorWordLeft: (ed) => moveH(ed, -1, false, true),
  cursorWordRight: (ed) => moveH(ed, 1, false, true),
  selectWordLeft: (ed) => moveH(ed, -1, true, true),
  selectWordRight: (ed) => moveH(ed, 1, true, true),
  cursorUp: (ed) => moveV(ed, -1, false),
  cursorDown: (ed) => moveV(ed, 1, false),
  selectUp: (ed) => moveV(ed, -1, true),
  selectDown: (ed) => moveV(ed, 1, true),
  cursorPageUp: (ed) => moveV(ed, -1, false, pageRows(ed)),
  cursorPageDown: (ed) => moveV(ed, 1, false, pageRows(ed)),
  selectPageUp: (ed) => moveV(ed, -1, true, pageRows(ed)),
  selectPageDown: (ed) => moveV(ed, 1, true, pageRows(ed)),
  cursorLineStart: (ed) => homeEnd(ed, false, false, false),
  cursorLineEnd: (ed) => homeEnd(ed, true, false, false),
  selectLineStart: (ed) => homeEnd(ed, false, true, false),
  selectLineEnd: (ed) => homeEnd(ed, true, true, false),
  cursorDocStart: (ed) => homeEnd(ed, false, false, true),
  cursorDocEnd: (ed) => homeEnd(ed, true, false, true),
  selectDocStart: (ed) => homeEnd(ed, false, true, true),
  selectDocEnd: (ed) => homeEnd(ed, true, true, true),
  deleteLeft: (ed) => deleteDir(ed, -1, false),
  deleteRight: (ed) => deleteDir(ed, 1, false),
  deleteWordLeft: (ed) => deleteDir(ed, -1, true),
  deleteWordRight: (ed) => deleteDir(ed, 1, true),
  newline,
  insertLineBelow: (ed) => insertLine(ed, 1),
  insertLineAbove: (ed) => insertLine(ed, -1),
  indentOrTab: (ed) => {
    if (ed.tabFocusMode) return false; // the browser moves the focus
    if (expandEmmet(ed)) return true;
    const multi = ed.sel.ranges.some((r) => ed.doc.lineAt(r.anchor) !== ed.doc.lineAt(r.head));
    if (multi) return indentLines(ed, 1);
    insertText(ed, indentUnit(ed), 'input');
  },
  outdent: (ed) => (ed.tabFocusMode ? false : indentLines(ed, -1)),
  expandSelection,
  shrinkSelection,
  toggleTabFocus,
  expandEmmet,
  print: (ed) => printCode(ed),
  toggleMarkdownPreview: (ed) => ed.toggleMarkdownPreview(),
  addConditionalBreakpoint: (ed) => { ed.markers.editBreakpoint(ed.doc.lineAt(ed.mainRange.head), 'condition'); return ed.options.breakpoints; },
  addLogpoint: (ed) => { ed.markers.editBreakpoint(ed.doc.lineAt(ed.mainRange.head), 'log'); return ed.options.breakpoints; },
  changeEncoding,
  accessibleView: (ed) => ed.a11y.openView(),
  toggleScreenReaderMode: (ed) => { ed.setOption('screenReaderMode', !ed.options.screenReaderMode); ed.announce(ed.options.screenReaderMode ? ed.phrases.srOn : ed.phrases.srOff); return true; },
  toggleAudioCues: (ed) => { ed.setOption('audioCues', !ed.options.audioCues); ed.toast(ed.options.audioCues ? ed.phrases.audioOn : ed.phrases.audioOff); return true; },
  themeEditor: (ed) => openThemeEditor(ed),
  fixAllLint: (ed) => ed.lint.fixAll(),
  searchWorkspace: (ed) => { openWorkspaceSearch(ed); return true; },
  runLive: (ed) => { ed.live.run(); return ed.options.liveValues; },
  clearLive: (ed) => { ed.live.clear(); return true; },
  togglePropsPanel: (ed) => ed.props.toggle(),
  dictate: (ed) => ed.dictation.toggle(),
  toggleLargeFileMode: (ed) => ed.large.toggle(),
  aiExplain: (ed) => { ed.ai.explain(); return true; },
  aiEdit: (ed) => ed.ai.edit(),
  aiChat: (ed) => ed.ai.chat(),
  insertDesignToken: (ed) => pickToken(ed),
  showOutline: (ed) => ed.syntax.showOutline(),
  fixLintHere: (ed) => ed.lint.fixAll(ed.mainRange.head),
  addReviewComment: (ed) => ed.notes2.addComment(ed.doc.lineAt(ed.mainRange.head)),
  showReviewComments: (ed) => {
    const list = ed.getReviewThreads();
    ed.bottom.show('review', ed.phrases.reviewListTitle.replace('{n}', String(list.length)),
      list.map((t) => ({ label: t.comments[0]?.text ?? '', detail: (t.comments[0]?.author ?? '') + (t.resolved ? ' · ✓' : '') + ' · ' + t.comments.length, pos: ed.doc.lineStart(t.line), icon: t.resolved ? '✓' : '💬' })), ed.phrases.reviewNone);
    return true;
  },
  timeMachine: (ed) => (ed.options.timeMachine ? ed.timeMachine.open() : false),
  takeSnapshot: (ed) => ed.timeMachine.snapshot(),
  startTour: (ed) => ed.tour.start(),
  indentMore: (ed) => indentLines(ed, 1),
  indentLess: (ed) => indentLines(ed, -1),
  moveLineUp: (ed) => moveLines(ed, -1),
  moveLineDown: (ed) => moveLines(ed, 1),
  copyLineUp: (ed) => copyLines(ed, -1),
  copyLineDown: (ed) => copyLines(ed, 1),
  deleteLine: deleteLines,
  toggleComment,
  toggleBlockComment,
  selectAll: (ed) => ed.setSelection([{ anchor: 0, head: ed.doc.length }], 0, { scroll: false }),
  selectLine: (ed) => {
    const ranges = ed.sel.ranges.map((r) => {
      const a = unitRange(ed, rFrom(r), 'line'), b = unitRange(ed, Math.max(rFrom(r), rTo(r) - (isEmpty(r) ? 0 : 1)), 'line');
      const extend = !isEmpty(r) && rFrom(r) === a.from && rTo(r) === b.to;
      const end = extend ? unitRange(ed, Math.min(ed.doc.length, b.to), 'line').to : b.to;
      return { anchor: a.from, head: end };
    });
    ed.setSelection(ranges, ed.sel.main);
  },
  undo: (ed) => ed.historyStep(true),
  redo: (ed) => ed.historyStep(false),
  selectNextOccurrence: (ed) => selectNextOccurrence(ed),
  skipOccurrence: (ed) => selectNextOccurrence(ed, true),
  selectAllOccurrences,
  addCursorAbove: (ed) => addCursorVertical(ed, -1),
  addCursorBelow: (ed) => addCursorVertical(ed, 1),
  escape: (ed) => {
    if (ed.search.open) { ed.search.close(); return; }
    const m = ed.mainRange;
    if (ed.sel.ranges.length > 1 || !isEmpty(m)) ed.setSelection([cursor(m.head)], 0);
    else return false;
  },
  jumpToBracket: (ed) => {
    const m = ed.mainRange;
    const pair = bracketPair(ed, m.head) ?? enclosingPair(ed, m.head);
    if (!pair) return false;
    const [a, b] = pair;
    const target = m.head === a || m.head === a + 1 ? b : a;
    ed.setSelection([cursor(target)], 0, { scroll: 'center' });
    ed.flash(target, target + 1);
  },
  find: (ed) => (ed.options.search ? ed.search.show('find') : false),
  replace: (ed) => (ed.options.search && !ed.options.readOnly ? ed.search.show('replace') : false),
  findNext: (ed) => (ed.options.search ? ed.search.next(1) : false),
  findPrev: (ed) => (ed.options.search ? ed.search.next(-1) : false),
  gotoLine: (ed) => ed.search.show('goto'),
  fold: (ed) => ed.foldLine(ed.doc.lineAt(ed.mainRange.head)),
  unfold: (ed) => ed.unfoldLine(ed.doc.lineAt(ed.mainRange.head)),
  foldAll: (ed) => ed.foldAll(),
  unfoldAll: (ed) => ed.unfoldAll(),
  foldRegions: (ed) => ed.foldAll((r) => r.kind === 'region'),
  foldComments: (ed) => ed.foldAll((r) => r.kind === 'comment'),
  foldSelection: (ed) => ed.foldSelection(),
  ...Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map((n) => ['foldLevel' + n, (ed: Editor) => ed.foldLevel(n)])),
  editValue: (ed) => ed.values.openAtCaret(),
  triggerCompletion: (ed) => ed.completion.trigger(true),
  expandBlockSelection: expandBlock,
  formatDocument: (ed) => format(ed, false),
  formatSelection: (ed) => format(ed, true),
  rename: (ed) => (ed.lsp?.features ? (ed.lsp.features.rename(), true) : false),
  findReferences: (ed) => (ed.lsp?.features ? (ed.lsp.features.references(), true) : false),
  // Without a language server the syntax tree's outline.
  goToSymbol: (ed) => (ed.lsp?.features ? (ed.lsp.features.goToSymbol(), true) : ed.syntax.showOutline()),
  codeActions: (ed) => (ed.lsp?.features ? (ed.lsp.features.showCodeActions(), true) : false),
  organizeImports: (ed) => {
    const f = ed.lsp?.features;
    if (!f) return false;
    f.loadActions().then(() => { const a = f.actions.find((x) => x.kind === 'source.organizeImports'); if (a) f.applyWorkspaceEdit(a.edit, 'lsp-edit'); });
    return true;
  },
  showProblems,
  zoomIn: (ed) => ed.zoom(1),
  zoomOut: (ed) => ed.zoom(-1),
  zoomReset: (ed) => ed.zoom(0),
  toggleInvisibles: (ed) => { ed.setOption('showInvisibles', !ed.options.showInvisibles); },
  commandPalette,
  upperCase: (ed) => caseChange(ed, 'upper'),
  lowerCase: (ed) => caseChange(ed, 'lower'),
  titleCase: (ed) => caseChange(ed, 'title'),
  transpose,
  sortLinesAsc: (ed) => onLines(ed, (l) => sortLines(l, 'asc', ed.options.locale), 'sort'),
  sortLinesDesc: (ed) => onLines(ed, (l) => sortLines(l, 'desc', ed.options.locale), 'sort'),
  uniqueLines: (ed) => onLines(ed, (l) => sortLines(l, 'unique'), 'sort'),
  reverseLines: (ed) => onLines(ed, (l) => sortLines(l, 'reverse'), 'sort'),
  shuffleLines: (ed) => onLines(ed, (l) => sortLines(l, 'shuffle'), 'sort'),
  joinLines: (ed) => {
    const [a, b0] = targetLines(ed, false);
    const b = b0 === a ? Math.min(a + 1, ed.doc.lineCount - 1) : b0;
    return replaceLines(ed, a, b, [joinLines(ed.doc.lineRange(a, b + 1))], 'join');
  },
  trimTrailingWhitespace: (ed) => onLines(ed, trimTrailing, 'trim'),
  insertFinalNewline: (ed) => { const n = ed.doc.length; if (ed.doc.line(ed.doc.lineCount - 1) === '') return false; ed.dispatch({ changes: [{ from: n, to: n, insert: '\n' }], kind: 'eol', scroll: false }); },
  convertIndentToSpaces: (ed) => { const r = onLines(ed, (l) => convertIndent(l, true, ed.options.tabSize), 'indent'); ed.setOption('insertSpaces', true); return r; },
  convertIndentToTabs: (ed) => { const r = onLines(ed, (l) => convertIndent(l, false, ed.options.tabSize), 'indent'); ed.setOption('insertSpaces', false); return r; },
  detectIndentation: (ed) => { const d = detectIndent(ed.doc.lineRange(0, 2000)); if (!d) return false; ed.setOption('insertSpaces', d.insertSpaces); ed.setOption('tabSize', d.tabSize); ed.announce((d.insertSpaces ? d.tabSize + ' ' : '') + (d.insertSpaces ? ed.phrases.spaces : ed.phrases.tabs)); },
  selectInsideBrackets,
  cursorSubwordLeft: (ed) => subword(ed, -1, false),
  cursorSubwordRight: (ed) => subword(ed, 1, false),
  selectSubwordLeft: (ed) => subword(ed, -1, true),
  selectSubwordRight: (ed) => subword(ed, 1, true),
  cursorBack: (ed) => ed.navigateHistory(-1),
  cursorForward: (ed) => ed.navigateHistory(1),
  toggleLineEnding: (ed) => { ed.setOption('lineEnding', ed.eol === '\r\n' ? 'lf' : 'crlf'); ed.announce(ed.eol === '\r\n' ? 'CRLF' : 'LF'); },
  goToDefinition: (ed) => { if (!ed.lsp) return false; ed.lsp.goToDefinition(); },
  peekDefinition: (ed) => { if (!ed.lsp) return false; ed.lsp.peekDefinition(); },
  nextConflict: (ed) => ed.conflicts.go(1),
  prevConflict: (ed) => ed.conflicts.go(-1),
  acceptCurrentChange: (ed) => ed.conflicts.resolve(ed.doc.lineAt(ed.mainRange.head), 'ours'),
  acceptIncomingChange: (ed) => ed.conflicts.resolve(ed.doc.lineAt(ed.mainRange.head), 'theirs'),
  acceptBothChanges: (ed) => ed.conflicts.resolve(ed.doc.lineAt(ed.mainRange.head), 'both'),
  contextMenu: (ed) => (ed.options.contextMenu ? (ed.menu.show(), true) : false),
  toggleBreakpoint: (ed) => ed.markers.toggleBreakpoint(ed.doc.lineAt(ed.mainRange.head)),
  toggleBookmark: (ed) => ed.markers.toggleBookmark(ed.doc.lineAt(ed.mainRange.head)),
  nextBookmark: (ed) => ed.markers.goBookmark(1),
  prevBookmark: (ed) => ed.markers.goBookmark(-1),
  nextChange: (ed) => ed.changes.go(1),
  prevChange: (ed) => ed.changes.go(-1),
  nextProblem: (ed) => (ed.lsp ? ed.lsp.nextProblem(1) : goProblem(ed, 1)),
  prevProblem: (ed) => (ed.lsp ? ed.lsp.nextProblem(-1) : goProblem(ed, -1)),
  signatureHelp: (ed) => { if (!ed.lsp) return false; ed.lsp.signatureHelp(false); },
  shrinkBlockSelection: shrinkBlock,
};
