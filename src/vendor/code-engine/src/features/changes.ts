// Change markers ("dirty diff"): the document is compared line by line with a base text (the
// text it was opened with, or one given with setBaseline, e.g. the file at git HEAD). The gutter
// shows added (green), modified (blue) and deleted (red wedge) lines; a click on a marker shows
// the old lines with "Revert"; Alt+F5 / Shift+Alt+F5 go to the next / previous change.

import type { Editor } from '../editor.ts';

/** A changed block: new lines [from, to) replaced old lines [oldFrom, oldTo). */
export type Hunk = { from: number, to: number, oldFrom: number, oldTo: number, kind: 'add' | 'mod' | 'del' };

/**
 * Line diff: common prefix and suffix are trimmed, the middle is aligned by longest common
 * subsequence; a middle too large for that (both sides > 2000 lines) becomes one block.
 * `a`: old lines, `b`: new lines.
 */
export function diffLines(a: string[], b: string[]): Hunk[] {
  let s = 0;
  while (s < a.length && s < b.length && a[s] === b[s]) s++;
  let ea = a.length, eb = b.length;
  while (ea > s && eb > s && a[ea - 1] === b[eb - 1]) { ea--; eb--; }
  const n = ea - s, m = eb - s;
  const out: Hunk[] = [];
  const push = (oa: number, ob: number, na: number, nb: number) => {
    if (oa === ob && na === nb) return;
    out.push({ from: na, to: nb, oldFrom: oa, oldTo: ob, kind: oa === ob ? 'add' : na === nb ? 'del' : 'mod' });
  };
  if (!n || !m || n * m > 4e6) { push(s, ea, s, eb); return out; }
  // LCS table over the middle (Uint16 lengths are enough below 65536 lines).
  const W = m + 1, L = new Uint16Array((n + 1) * W);
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--)
    L[i * W + j] = a[s + i] === b[s + j] ? L[(i + 1) * W + j + 1] + 1 : Math.max(L[(i + 1) * W + j], L[i * W + j + 1]);
  let i = 0, j = 0, oa = 0, na = 0;
  while (i < n && j < m) {
    if (a[s + i] === b[s + j]) { push(s + oa, s + i, s + na, s + j); i++; j++; oa = i; na = j; }
    else if (L[(i + 1) * W + j] > L[i * W + j + 1]) i++; // on a tie, take the new line first: matches stay early
    else j++;
  }
  push(s + oa, ea, s + na, eb);
  return out;
}

export class ChangeMarkers {
  ed: Editor;
  base: string[];
  hunks: Hunk[] = [];
  /** marker per line ('del': lines were removed above it) */
  byLine = new Map<number, 'add' | 'mod' | 'del'>();
  timer = 0;
  popup: HTMLDivElement;
  off: () => void;
  keepBase = false;
  shown: Hunk | null = null;
  constructor(ed: Editor) {
    this.ed = ed;
    this.base = ed.doc.lineRange();
    this.popup = document.createElement('div');
    this.popup.className = 'ce-chgpop';
    this.popup.hidden = true;
    ed.host.append(this.popup);
    const offs = [
      ed.on('change', (c: { kind?: string }) => {
        if (c.kind === 'setValue' && !this.keepBase) { this.base = ed.doc.lineRange(); this.update(); return; }
        clearTimeout(this.timer);
        this.timer = window.setTimeout(() => this.update(), 200);
        this.hide();
      }),
    ];
    this.off = () => offs.forEach((f) => f());
  }
  dispose() { clearTimeout(this.timer); this.off(); this.popup.remove(); }

  /** Compares with another text from now on (e.g. the committed version). */
  setBaseline(text: string) { this.base = text.split(/\r\n|\r|\n/); this.update(); }

  update() {
    const ed = this.ed;
    this.hunks = ed.options.changeMarkers ? diffLines(this.base, ed.doc.allLines()) : [];
    this.byLine.clear();
    for (const h of this.hunks) {
      if (h.kind === 'del') this.byLine.set(Math.min(h.from, ed.doc.lineCount - 1), 'del');
      else for (let l = h.from; l < h.to; l++) this.byLine.set(l, h.kind);
    }
    ed.render();
  }

  /** The hunk shown at a line. */
  hunkAt(line: number): Hunk | null {
    const n = this.ed.doc.lineCount;
    return this.hunks.find((h) => (h.kind === 'del' ? Math.min(h.from, n - 1) === line : line >= h.from && line < h.to)) ?? null;
  }

  /** Puts the old lines back. */
  revert(h: Hunk) {
    const ed = this.ed, doc = ed.doc, old = this.base.slice(h.oldFrom, h.oldTo);
    const n = doc.lineCount;
    let from: number, to: number, insert: string;
    if (h.kind === 'add') {
      // Remove the added lines with one of their line breaks.
      from = h.to < n ? doc.lineStart(h.from) : h.from > 0 ? doc.lineEnd(h.from - 1) : 0;
      to = h.to < n ? doc.lineStart(h.to) : doc.length;
      insert = '';
    } else if (h.kind === 'del') {
      if (h.from < n) { from = to = doc.lineStart(h.from); insert = old.join('\n') + '\n'; }
      else { from = to = doc.length; insert = '\n' + old.join('\n'); }
    } else {
      from = doc.lineStart(h.from); to = doc.lineEnd(h.to - 1); insert = old.join('\n');
    }
    ed.dispatch({ changes: [{ from, to, insert }], kind: 'revert-change' });
    this.hide();
    this.update();
    ed.focus();
  }

  /** Next or previous change from the caret. */
  go(dir: number) {
    const ed = this.ed, line = ed.doc.lineAt(ed.mainRange.head), n = ed.doc.lineCount;
    if (!this.hunks.length) return false;
    const starts = this.hunks.map((h) => Math.min(h.from, n - 1));
    let i = dir > 0 ? starts.findIndex((s) => s > line) : starts.length - 1 - [...starts].reverse().findIndex((s) => s < line);
    if (i < 0 || i >= starts.length) i = dir > 0 ? 0 : starts.length - 1; // wrap around
    const pos = ed.doc.lineStart(starts[i]);
    ed.setSelection([{ anchor: pos, head: pos }], 0, { scroll: 'center', kind: 'reveal' });
    this.show(this.hunks[i]);
    return true;
  }

  /** The old lines of a change, under its first line, with Revert. */
  show(h: Hunk) {
    const ed = this.ed, p = ed.phrases, n = ed.doc.lineCount;
    const line = Math.min(h.from, n - 1), lay = ed.layout, s = ed.els.scroller;
    // Under the block (its last row, wrapped lines included); a deletion opens at its wedge.
    const below = h.kind === 'del' ? lay.rowStart(line) : h.to < n ? lay.rowStart(h.to) : lay.totalRows();
    const y = below * lay.lineHeight + 4 - s.scrollTop + s.offsetTop;
    this.popup.replaceChildren();
    const head = document.createElement('div');
    head.className = 'ce-chgpop-head';
    const title = document.createElement('span');
    const i = this.hunks.indexOf(h);
    title.textContent = (h.kind === 'add' ? p.changeAdded : h.kind === 'del' ? p.changeDeleted : p.changeModified).replace('{n}', String(h.kind === 'add' ? h.to - h.from : h.oldTo - h.oldFrom)) + `  ·  ${i + 1}/${this.hunks.length}`;
    const btn = (label: string, fn: () => void, cls = '') => {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = label; b.className = cls;
      b.addEventListener('mousedown', (e) => { e.preventDefault(); fn(); });
      return b;
    };
    head.append(title, btn('↑', () => this.go(-1)), btn('↓', () => this.go(1)), btn(p.revert, () => this.revert(h), 'ce-primary'), btn('✕', () => this.hide()));
    this.popup.append(head);
    if (h.oldTo > h.oldFrom) {
      const pre = document.createElement('pre');
      pre.className = 'ce-chgpop-old';
      pre.textContent = this.base.slice(h.oldFrom, Math.min(h.oldTo, h.oldFrom + 200)).join('\n');
      this.popup.append(pre);
    }
    this.popup.style.top = Math.max(0, y) + 'px';
    this.popup.style.left = ed.gutterWidth() + 'px';
    this.popup.style.right = (ed.minimap?.on ? ed.minimap.width : 0) + 12 + 'px';
    this.popup.hidden = false;
    this.shown = h;
  }
  hide() { if (!this.popup.hidden) { this.popup.hidden = true; this.shown = null; } }
}

export const CHANGES_CSS = `
.ce-ln.ce-chg-add::after,.ce-ln.ce-chg-mod::after{content:"";position:absolute;right:-6px;top:1px;bottom:1px;width:3px;border-radius:1px;cursor:pointer}
.ce-ln.ce-chg-add::after{background:var(--ce-chg-add,#2ea043)}
.ce-ln.ce-chg-mod::after{background:var(--ce-chg-mod,#3b82f6)}
.ce-ln.ce-chg-del::after{content:"";position:absolute;right:-7px;top:-4px;border:4px solid transparent;border-left:5px solid var(--ce-chg-del,#e5484d);cursor:pointer}
.ce-chgpop{position:absolute;z-index:22;max-height:50%;display:flex;flex-direction:column;overflow:hidden;border-radius:8px;
 background:var(--ce-panel-bg,#fff);border:1px solid var(--ce-panel-border,rgba(0,0,0,.15));box-shadow:0 8px 24px rgba(0,0,0,.16);font-family:system-ui,sans-serif;font-size:12px}
.ce-chgpop[hidden]{display:none}
.ce-anim-full .ce-chgpop{animation:ce-pop .16s var(--ce-ease)}
.ce-chgpop-head{display:flex;align-items:center;gap:4px;padding:4px 6px;border-bottom:1px solid var(--ce-panel-border,rgba(0,0,0,.1))}
.ce-chgpop-head span{flex:1;opacity:.8}
.ce-chgpop-head button{font:inherit;border:0;background:transparent;color:inherit;border-radius:5px;padding:2px 7px;cursor:pointer}
.ce-chgpop-head button:hover{background:var(--ce-panel-hover,rgba(0,0,0,.08))}
.ce-chgpop-head button.ce-primary{background:var(--ce-accent,#2563eb);color:#fff}
.ce-chgpop-old{margin:0;padding:6px 10px;overflow:auto;font-family:var(--ce-font,monospace);font-size:var(--ce-font-size,14px);line-height:var(--ce-line-height,20px);
 background:var(--ce-chg-old-bg,rgba(229,72,77,.08));text-decoration:line-through;text-decoration-color:rgba(229,72,77,.5);white-space:pre}
`;
