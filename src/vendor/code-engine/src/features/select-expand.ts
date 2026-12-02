// Smart selection (Shift+Alt+Right / Shift+Alt+Left): each step selects the next larger unit
// around every caret: word → dotted name → string contents → string → bracket contents (trimmed,
// then whole) → brackets → line text → line → document. Without a syntax tree this is built from
// the tokens and bracket matching the editor already has. Shrinking walks the same steps back.
import { wordAround } from '../text/unicode.ts';
import { rFrom, rTo } from '../state/selection.ts';
import { enclosingPair } from './brackets.ts';
import type { Editor } from '../editor.ts';

export type Span = [number, number];

/** Every unit around [f, t] (unsorted; may contain duplicates). */
export function spansAround(ed: Editor, f: number, t: number): Span[] {
  const doc = ed.doc, line = doc.lineAt(f), ls = doc.lineStart(line), text = doc.line(line);
  const out: Span[] = [];
  const sameLine = doc.lineAt(t) === line;
  if (sameLine) {
    // Word, then a dotted name ("this.options.tabSize").
    const w = wordAround(text, f - ls);
    if (w && /[\p{L}\p{N}_$]/u.test(w.text)) out.push([ls + w.from, ls + w.to]);
    const dotted = /[\p{L}\p{N}_$]+(?:\.[\p{L}\p{N}_$]+)+/gu;
    for (let m: RegExpExecArray | null; (m = dotted.exec(text)); ) out.push([ls + m.index, ls + m.index + m[0].length]);
    // Strings: the token runs of class "s"; contents without the quotes, then the whole string.
    const toks = ed.hl.tokens(line).tokens;
    for (let i = 0; i < toks.length; i++) {
      if (toks[i].c !== 's') continue;
      let j = i;
      while (j + 1 < toks.length && toks[j + 1].c === 's' && toks[j + 1].from === toks[j].to) j++;
      const a = toks[i].from, b = toks[j].to, q = text[a];
      out.push([ls + a, ls + b]);
      if (b - a >= 2 && /["'`]/.test(q) && text[b - 1] === q) out.push([ls + a + 1, ls + b - 1]);
      i = j;
    }
    // The line's text without its indentation, then the whole line.
    const lead = /^\s*/.exec(text)?.[0].length ?? 0, trail = text.length - text.trimEnd().length;
    out.push([ls + lead, ls + text.length - trail], [ls, ls + text.length]);
  }
  // Brackets, outwards: contents (trimmed, then as is), then with the brackets.
  // A selection that starts on an opening bracket ("(…)" itself) still counts as inside it.
  let pos = '([{'.includes(doc.slice(f, f + 1)) ? f + 1 : f;
  for (let n = 0; n < 40; n++) {
    const p = enclosingPair(ed, pos);
    if (!p) break;
    const [o, c] = p[0] < p[1] ? p : [p[1], p[0]];
    const inner = doc.slice(o + 1, c);
    const lead = inner.length - inner.trimStart().length, trail = inner.length - inner.trimEnd().length;
    if (inner.trim()) out.push([o + 1 + lead, c - trail]);
    out.push([o + 1, c], [o, c + 1]);
    // A call or index with its name: "foo(…)", "this.items[…]".
    const ol = doc.lineAt(o), before = doc.line(ol).slice(0, o - doc.lineStart(ol));
    const callee = /[\p{L}\p{N}_$]+(?:\.[\p{L}\p{N}_$]+)*$/u.exec(before);
    if (callee && doc.line(ol)[o - doc.lineStart(ol)] !== '{') out.push([o - callee[0].length, c + 1]);
    // Whole lines of a block that spans several ("if (x) {" … "}").
    const la = doc.lineAt(o), lc = doc.lineAt(c);
    if (lc > la) out.push([doc.lineStart(la), doc.lineEnd(lc)]);
    pos = o;
  }
  // Statement, function, class… from the syntax tree (JavaScript).
  for (const s of ed.syntax?.spansAround(f, t) ?? []) out.push(s);
  out.push([0, doc.length]);
  return out;
}

/** The smallest unit strictly larger than [f, t], or null. */
export function expandSpan(ed: Editor, f: number, t: number): Span | null {
  let best: Span | null = null;
  for (const s of spansAround(ed, f, t)) {
    if (s[0] > f || s[1] < t || s[1] - s[0] <= t - f) continue;
    if (!best || s[1] - s[0] < best[1] - best[0]) best = s;
  }
  return best;
}

export function expandSelection(ed: Editor) {
  const before = ed.sel;
  const ranges = before.ranges.map((r) => {
    const s = expandSpan(ed, rFrom(r), rTo(r));
    return s ? { anchor: s[0], head: s[1] } : { anchor: r.anchor, head: r.head };
  });
  if (ranges.every((r, i) => r.anchor === before.ranges[i].anchor && r.head === before.ranges[i].head)) return false;
  const stack = (ed.expandStack ??= []);
  const top = stack[stack.length - 1];
  if (!top || !sameSel(top.after, before.ranges)) stack.length = 0; // a new walk
  stack.push({ before: before.ranges.map((r) => ({ anchor: r.anchor, head: r.head })), main: before.main, after: ranges });
  ed.setSelection(ranges, before.main, { scroll: false });
  return true;
}

export function shrinkSelection(ed: Editor) {
  const stack = ed.expandStack ?? [], top = stack[stack.length - 1];
  if (!top || !sameSel(top.after, ed.sel.ranges)) return false;
  stack.pop();
  ed.setSelection(top.before, top.main, { scroll: false });
  return true;
}

const sameSel = (a: { anchor: number; head: number }[], b: readonly { anchor: number; head: number }[]) => a.length === b.length && a.every((r, i) => r.anchor === b[i].anchor && r.head === b[i].head);
