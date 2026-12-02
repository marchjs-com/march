// Merge conflicts in the text (<<<<<<< ours / ||||||| base / ======= / >>>>>>> theirs) are found,
// coloured (ours blue, theirs green, base grey) and get actions on their first line: accept the
// current change, the incoming one, both, or compare them in a diff view. F7 / Shift+F7 go to the
// next / previous conflict.

import type { Editor, VisibleRow } from '../editor.ts';
import type { InlineWidget } from '../view/row.ts';
import type { Rect } from '../view/dom-renderer.ts';

/** Lines of one conflict: start (<<<<<<<), base (||||||| or -1), sep (=======), end (>>>>>>>). */
export type Conflict = { start: number, base: number, sep: number, end: number, ours: string, theirs: string };

const START = /^<{7}(?:\s|$)/, BASE = /^\|{7}(?:\s|$)/, SEP = /^={7}\s*$/, END = /^>{7}(?:\s|$)/;

export function findConflicts(lines: string[]): Conflict[] {
  const out: Conflict[] = [];
  for (let i = 0; i < lines.length; i++) {
    if (!START.test(lines[i])) continue;
    let base = -1, sep = -1, end = -1;
    for (let j = i + 1; j < lines.length; j++) {
      if (START.test(lines[j])) break; // nested or broken: start again there
      if (base < 0 && sep < 0 && BASE.test(lines[j])) base = j;
      else if (sep < 0 && SEP.test(lines[j])) sep = j;
      else if (sep >= 0 && END.test(lines[j])) { end = j; break; }
    }
    if (sep < 0 || end < 0) continue;
    out.push({ start: i, base, sep, end, ours: lines[i].slice(7).trim() || 'HEAD', theirs: lines[end].slice(7).trim() || '' });
    i = end;
  }
  return out;
}

export class Conflicts {
  ed: Editor;
  list: Conflict[] = [];
  timer = 0;
  off: () => void;
  constructor(ed: Editor) {
    this.ed = ed;
    const offs = [ed.on('change', () => { clearTimeout(this.timer); this.timer = window.setTimeout(() => this.update(), 120); })];
    this.off = () => offs.forEach((f) => f());
    ed.decorationSources.push((e, visible, rects) => this.decorate(visible, rects));
    this.update(false);
  }
  dispose() { clearTimeout(this.timer); this.off(); }

  update(draw = true) {
    const ed = this.ed, before = this.list.length;
    // Cheap test first: most documents have no conflict markers at all.
    // Scanned only when idle after an edit; most files have no "<<<<<<<" at all.
    const lines = ed.options.mergeConflicts ? ed.doc.allLines() : [];
    this.list = lines.some((l) => l.charCodeAt(0) === 60 && START.test(l)) ? findConflicts(lines) : [];
    if (draw && (before || this.list.length)) { ed.layout.lineCache.clear(); ed.render(); }
  }
  /** The conflict whose marker line this is. */
  at(line: number): Conflict | null { return this.list.find((c) => c.start === line) ?? null; }
  /** The conflict around a line. */
  around(line: number): Conflict | null { return this.list.find((c) => line >= c.start && line <= c.end) ?? null; }

  /** Action buttons on the <<<<<<< line. */
  widgets(line: number, text: string): InlineWidget[] {
    const c = this.at(line);
    if (!c) return [];
    const p = this.ed.phrases, out: InlineWidget[] = [];
    for (const [action, label] of [['ours', p.conflictOurs], ['theirs', p.conflictTheirs], ['both', p.conflictBoth], ['compare', p.conflictCompare]] as [string, string][]) {
      out.push({ col: text.length, width: Math.ceil(this.ed.measurer.width(label, '') * 0.82) + 16, cls: 'ce-conflict-btn', data: { kind: 'conflict', action, label, line } });
    }
    return out;
  }

  /** Background of each part. */
  decorate(visible: VisibleRow[], rects: Rect[]) {
    if (!this.list.length) return;
    const ed = this.ed, full = ed.els.scroller.scrollWidth + 40, lh = ed.layout.lineHeight;
    for (const v of visible) {
      const c = this.around(v.line);
      if (!c) continue;
      const part = v.line === c.start || v.line === c.sep || v.line === c.end || v.line === c.base ? 'mark'
        : v.line < (c.base >= 0 ? c.base : c.sep) ? 'ours' : c.base >= 0 && v.line < c.sep ? 'base' : 'theirs';
      const cls = part !== 'mark' ? 'ce-conflict-' + part : v.line === c.start ? 'ce-conflict-ours-head' : v.line === c.end ? 'ce-conflict-theirs-head' : 'ce-conflict-sep';
      rects.push({ x: -6, y: v.y, w: full, h: lh, cls });
    }
  }

  /** Replaces the conflict with one side, both, or opens a diff. */
  resolve(line: number, action: string) {
    const ed = this.ed, c = this.at(line) ?? this.around(line);
    if (!c) return false;
    const ours = ed.doc.lineRange(c.start + 1, c.base >= 0 ? c.base : c.sep), theirs = ed.doc.lineRange(c.sep + 1, c.end);
    if (action === 'compare') { ed.emit('compareConflict', { ours: ours.join('\n'), theirs: theirs.join('\n'), conflict: c }); return true; }
    const keep = action === 'ours' ? ours : action === 'theirs' ? theirs : ours.concat(theirs);
    const from = ed.doc.lineStart(c.start);
    const to = c.end + 1 < ed.doc.lineCount ? ed.doc.lineStart(c.end + 1) : ed.doc.length;
    const tail = c.end + 1 < ed.doc.lineCount ? '\n' : '';
    const insert = keep.length ? keep.join('\n') + tail : '';
    ed.dispatch({ changes: [{ from, to, insert }], selection: { ranges: [{ anchor: from, head: from }], main: 0 }, kind: 'resolve-conflict' });
    ed.flashLine(ed.doc.lineAt(from), ed.doc.lineAt(from) + Math.max(0, keep.length - 1));
    ed.announce(ed.phrases.conflictResolved);
    this.update();
    return true;
  }
  go(dir: number) {
    const ed = this.ed;
    if (!this.list.length) return false;
    const cur = ed.doc.lineAt(ed.mainRange.head);
    const c = dir > 0 ? this.list.find((x) => x.start > cur) ?? this.list[0] : [...this.list].reverse().find((x) => x.start < cur) ?? this.list[this.list.length - 1];
    const pos = ed.doc.lineStart(c.start);
    ed.setSelection([{ anchor: pos, head: pos }], 0, { scroll: 'center', kind: 'reveal' });
    return true;
  }
}

export const CONFLICT_CSS = `
.ce-conflict-ours{position:absolute;background:var(--ce-conflict-ours,rgba(37,99,235,.10))}
.ce-conflict-ours-head{position:absolute;background:var(--ce-conflict-ours-head,rgba(37,99,235,.22))}
.ce-conflict-theirs{position:absolute;background:var(--ce-conflict-theirs,rgba(46,160,67,.10))}
.ce-conflict-theirs-head{position:absolute;background:var(--ce-conflict-theirs-head,rgba(46,160,67,.22))}
.ce-conflict-sep{position:absolute;background:var(--ce-conflict-sep,rgba(128,128,128,.2))}
.ce-conflict-base{position:absolute;background:var(--ce-conflict-base,rgba(128,128,128,.10))}
.ce-conflict-btn{cursor:pointer}
.ce-conflict-btn::after{content:attr(data-label);position:absolute;left:6px;right:0;top:2px;bottom:2px;display:flex;align-items:center;justify-content:center;
 border-radius:5px;font-family:system-ui,sans-serif;font-size:.78em;color:var(--ce-accent,#2563eb);background:var(--ce-panel-bg,rgba(255,255,255,.7));box-shadow:inset 0 0 0 1px rgba(37,99,235,.35)}
.ce-conflict-btn:hover::after{background:var(--ce-accent,#2563eb);color:#fff}
`;
