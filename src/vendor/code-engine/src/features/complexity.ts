// Complexity hints: at the end of a function's first line, its cyclomatic complexity when it is
// high and its length when it is long ("karmaşıklık 12 · 85 satır"). Functions are found by their
// header (function, method, arrow with a block) and their bracket block.
import { complexity } from './texttools.ts';
import type { Editor } from '../editor.ts';
import type { InlineWidget } from '../view/row.ts';

const HEADER = /(?:\bfunction\b[^(]*\(|=>\s*\{\s*$|^\s*(?:async\s+|static\s+|get\s+|set\s+)*[\p{L}_$][\p{L}\p{N}_$]*\s*\([^)]*\)\s*\{\s*$)/u;
const NOT_HEADER = /^\s*(?:if|for|while|switch|catch|with)\b/;

export class ComplexityHints {
  ed: Editor;
  /**
   * Per header line: the function's last line and its numbers. Kept through edits that do not
   * touch the function (see splice): with folded code a screen shows a hundred headers or more,
   * and counting them all again on every keystroke cost several milliseconds.
   */
  cache = new Map<number, { end: number, r: { score: number, lines: number } }>();
  constructor(ed: Editor) {
    this.ed = ed;
  }
  info(line: number): { score: number, lines: number } | null {
    const ed = this.ed, text = ed.doc.line(line);
    if (!HEADER.test(text) || NOT_HEADER.test(text)) return null;
    // The block's end comes from the fold ranges (cached and checked against the highlighter
    // state there); the numbers are reused while the function spans the same lines.
    const f = ed.folds.range(ed, line);
    if (!f || f.kind !== 'block') return null;
    const end = f.closer ? f.end : f.end + 1;
    const c = this.cache.get(line);
    if (c && c.end === end) return c.r;
    const body = ed.doc.lineRange(line, end + 1).join('\n');
    const r = { score: complexity(body), lines: end - line + 1 };
    if (this.cache.size > 5000) this.cache.clear();
    this.cache.set(line, { end, r });
    return r;
  }
  /**
   * Lines [line, line+removed) became `added` lines: functions below the edit move, functions
   * that end above it stay, the rest are counted again when drawn.
   */
  splice(line: number, removed: number, added: number) {
    if (!this.cache.size) return;
    const d = added - removed, out = new Map<number, { end: number, r: { score: number, lines: number } }>();
    for (const [l, c] of this.cache) {
      if (l >= line + removed) out.set(l + d, { end: c.end + d, r: c.r });
      else if (c.end < line) out.set(l, c);
    }
    this.cache = out;
  }
  /** Widget for a function's first line, if it is complex or long. */
  widget(line: number, text: string): InlineWidget | null {
    const o = this.ed.options;
    if (!o.complexityHints || !['javascript', 'java', 'csharp', 'go', 'rust', 'php'].includes(this.ed.lang.name)) return null;
    const i = this.info(line);
    if (!i) return null;
    const p = this.ed.phrases, parts: string[] = [];
    if (i.score >= o.complexityLimit) parts.push(p.complexityScore.replace('{n}', String(i.score)));
    if (i.lines > o.functionLengthLimit) parts.push(p.functionLength.replace('{n}', String(i.lines)));
    if (!parts.length) return null;
    const label = parts.join(' · ');
    return { col: text.length, width: Math.ceil(this.ed.measurer.width(label, '') * 0.8) + 16, cls: 'ce-complexity' + (i.score >= o.complexityLimit * 2 ? ' ce-complexity-high' : ''), data: { kind: 'complexity', label }, title: this.ed.phrases.complexityHint };
  }
}

export const COMPLEXITY_CSS = `
.ce-complexity::after{content:attr(data-label);position:absolute;left:8px;right:0;top:3px;bottom:3px;display:flex;align-items:center;padding:0 6px;border-radius:9px;
 font-family:system-ui,sans-serif;font-size:.74em;white-space:nowrap;color:var(--ce-complexity,#a16207);background:var(--ce-complexity-bg,rgba(234,179,8,.14))}
.ce-complexity-high::after{color:var(--ce-complexity-high,#b91c1c);background:var(--ce-complexity-high-bg,rgba(229,72,77,.12))}
`;
