// Bracket matching that skips strings, comments and regex literals.
import type { Editor } from '../editor.ts';

const PAIRS: Record<string, string> = { '(': ')', '[': ']', '{': '}', ')': '(', ']': '[', '}': '{' };
const SKIP = new Set(['c', 's', 'r']);

/** 1 for positions inside strings/comments. */
export function codeMask(ed: Editor, i: number): Uint8Array {
  const text = ed.doc.line(i), mask = new Uint8Array(text.length);
  for (const t of ed.hl.tokens(i).tokens) if (SKIP.has(t.c)) mask.fill(1, t.from, t.to);
  return mask;
}

/**
 * Offset of the bracket matching the one at `off`, or -1.
 */
export function matchAt(ed: Editor, off: number, maxLines = 5000): number {
  const doc = ed.doc;
  if (off < 0 || off >= doc.length) return -1;
  const line = doc.lineAt(off), col = off - doc.lineStart(line), ch = doc.line(line)[col];
  const brackets = ed.lang.brackets ?? '()[]{}';
  if (!ch || !brackets.includes(ch) || !PAIRS[ch] || codeMask(ed, line)[col]) return -1;
  const fwd = '([{'.includes(ch), want = PAIRS[ch];
  let depth = 0;
  for (let i = line, n = 0; i >= 0 && i < doc.lineCount && n < maxLines; i += fwd ? 1 : -1, n++) {
    const text = doc.line(i), mask = codeMask(ed, i), ls = doc.lineStart(i);
    let j = i === line ? col + (fwd ? 1 : -1) : fwd ? 0 : text.length - 1;
    for (; j >= 0 && j < text.length; j += fwd ? 1 : -1) {
      if (mask[j]) continue;
      const c = text[j];
      if (c === ch) depth++;
      else if (c === want) { if (depth === 0) return ls + j; depth--; }
    }
  }
  return -1;
}

/** The bracket pair touching a caret (before it first), or null. */
export function bracketPair(ed: Editor, pos: number): [number, number] | null {
  for (const off of [pos - 1, pos]) {
    const m = matchAt(ed, off);
    if (m >= 0) return [off, m];
  }
  return null;
}

/** Innermost bracket pair enclosing pos: [open, close] or null. */
export function enclosingPair(ed: Editor, pos: number): [number, number] | null {
  const doc = ed.doc;
  const stack: Record<string, number> = { ')': 0, ']': 0, '}': 0 };
  for (let i = doc.lineAt(pos), n = 0; i >= 0 && n < 5000; i--, n++) {
    const text = doc.line(i), mask = codeMask(ed, i), ls = doc.lineStart(i);
    let j = i === doc.lineAt(pos) ? pos - ls - 1 : text.length - 1;
    for (; j >= 0; j--) {
      if (mask[j]) continue;
      const c = text[j];
      if (c in stack) stack[c]++;
      else if (c in PAIRS && '([{'.includes(c)) {
        const close = PAIRS[c];
        if (stack[close] > 0) stack[close]--;
        else { const m = matchAt(ed, ls + j); if (m >= 0) return [ls + j, m]; }
      }
    }
  }
  return null;
}
