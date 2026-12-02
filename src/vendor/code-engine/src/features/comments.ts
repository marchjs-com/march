// Comment dimming: comments are drawn faded and come back to full strength
// while the caret is in one or the pointer is over one. A multi-line block
// comment is revealed as a whole, not line by line.

import type { Editor } from '../editor.ts';

/** Comment token around a column (end inclusive). */
function commentToken(ed: Editor, line: number, col: number) {
  return ed.hl.tokens(line).tokens.find((t) => t.c === 'c' && t.from <= col && col <= t.to) ?? null;
}

/** Does this line continue a block comment from the line above? */
function continuesBlock(ed: Editor, line: number): boolean {
  const t = ed.hl.tokens(line).tokens[0];
  if (!t || t.c !== 'c' || t.from !== 0) return false;
  const trimmed = ed.doc.line(line).trimStart();
  const lc = ed.lang.lineComment, bc = ed.lang.blockComment;
  if (lc && trimmed.startsWith(lc)) return false;
  if (bc && trimmed.startsWith(bc[0])) return false;
  return true;
}

/**
 * The whole comment containing pos: one line comment, or a block comment
 * across all of its lines.
 */
export function commentRangeAt(ed: Editor, pos: number): [number, number] | null {
  const doc = ed.doc;
  let line = doc.lineAt(pos);
  const t = commentToken(ed, line, pos - doc.lineStart(line));
  if (!t) return null;
  let from = doc.lineStart(line) + t.from, to = doc.lineStart(line) + t.to;
  // A block comment still open at the end of line i.
  const openAtEnd = (i: number) => {
    const toks = ed.hl.tokens(i).tokens, last = toks[toks.length - 1], bc = ed.lang.blockComment;
    if (!bc || !last || last.c !== 'c' || last.to !== doc.line(i).length) return false;
    return !doc.line(i).slice(last.from).trimEnd().endsWith(bc[1]) || doc.line(i).slice(last.from).trim() === bc[0];
  };
  // Upwards while the line continues a block comment from above.
  if (t.from === 0) {
    for (let i = line, n = 0; i > 0 && n < 2000 && continuesBlock(ed, i); i--, n++) {
      const toks = ed.hl.tokens(i - 1).tokens, last = toks[toks.length - 1];
      if (!last || last.c !== 'c') break;
      from = doc.lineStart(i - 1) + last.from;
    }
  }
  // Downwards while the comment is still open at the end of the line.
  if (t.to === doc.line(line).length) {
    for (let i = line, n = 0; i < doc.lineCount - 1 && n < 2000 && openAtEnd(i) && continuesBlock(ed, i + 1); i++, n++) {
      to = doc.lineStart(i + 1) + ed.hl.tokens(i + 1).tokens[0].to;
    }
  }
  return [from, to];
}
