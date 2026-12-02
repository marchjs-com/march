// Three-way merge: ours | result | theirs. The result starts as the automatic merge of the two
// sides against their common base (diff3): what only one side changed is taken, what both changed
// the same way once, and what both changed differently becomes a conflict block with
// <<<<<<< / ||||||| / ======= / >>>>>>> lines, which the result editor resolves with its conflict
// buttons (accept ours / theirs / both / compare). The side panes show what each side changed.
import { Editor } from '../editor.ts';
import { diffLines } from '../features/changes.ts';
import type { Hunk } from '../features/changes.ts';

export interface MergeLabels { ours?: string, theirs?: string, base?: string, showBase?: boolean }
export interface MergeOptions {
  base: string, ours: string, theirs: string, language?: string,
  labels?: { ours?: string, theirs?: string, base?: string }, locale?: string, showBase?: boolean,
}

/** diff3 over lines. */
export function merge3(base: string, ours: string, theirs: string, labels: MergeLabels = {}): { text: string, conflicts: number } {
  const B = base.split('\n'), O = ours.split('\n'), T = theirs.split('\n');
  const hA = diffLines(B, O).map((h) => ({ ...h, side: 0 })), hB = diffLines(B, T).map((h) => ({ ...h, side: 1 }));
  const all = [...hA, ...hB].sort((x, y) => x.oldFrom - y.oldFrom || x.oldTo - y.oldTo);
  const out: string[] = [];
  let at = 0, conflicts = 0;
  for (let i = 0; i < all.length; ) {
    // A cluster: hunks whose base ranges overlap, or insertions at the same point (changes on
    // neighbouring lines merge cleanly; Git would call them a conflict, nothing needs it here).
    let lo = all[i].oldFrom, hi = all[i].oldTo, j = i + 1;
    while (j < all.length && (all[j].oldFrom < hi || (all[j].oldFrom === hi && all[j].oldTo === hi && lo === hi))) { hi = Math.max(hi, all[j].oldTo); j++; }
    const cluster = all.slice(i, j);
    i = j;
    out.push(...B.slice(at, lo));
    at = hi;
    const inA = cluster.filter((h) => h.side === 0), inB = cluster.filter((h) => h.side === 1);
    const before = (hs: Hunk[]) => hs.filter((h) => h.oldTo <= lo && !(h.oldFrom === lo && h.oldTo === lo));
    const span = (all2: Hunk[], lines: string[], mine: Hunk[]) => {
      const shift = before(all2).reduce((d, h) => d + (h.to - h.from) - (h.oldTo - h.oldFrom), 0);
      const grow = mine.reduce((d, h) => d + (h.to - h.from) - (h.oldTo - h.oldFrom), 0);
      return lines.slice(lo + shift, hi + shift + grow);
    };
    const oursPart = inA.length ? span(hA, O, inA) : B.slice(lo, hi);
    const theirsPart = inB.length ? span(hB, T, inB) : B.slice(lo, hi);
    if (!inB.length) out.push(...oursPart);
    else if (!inA.length) out.push(...theirsPart);
    else if (oursPart.join('\n') === theirsPart.join('\n')) out.push(...oursPart);
    else {
      conflicts++;
      out.push('<<<<<<< ' + (labels.ours ?? 'ours'), ...oursPart);
      if (labels.showBase) out.push('||||||| ' + (labels.base ?? 'base'), ...B.slice(lo, hi));
      out.push('=======', ...theirsPart, '>>>>>>> ' + (labels.theirs ?? 'theirs'));
    }
  }
  out.push(...B.slice(at));
  return { text: out.join('\n'), conflicts };
}

export class MergeView {
  host: HTMLElement;
  o: MergeOptions;
  t: Record<string, string>;
  resultHead: HTMLElement;
  left: Editor;
  right: Editor;
  result: Editor;
  count: HTMLElement;
  update: () => void;
  off: () => void;

  constructor(host: HTMLElement, o: MergeOptions) {
    this.host = host;
    this.o = o;
    const tr = (o.locale ?? 'tr').startsWith('tr');
    this.t = tr ? { ours: 'Bizimki', theirs: 'Onlarınki', result: 'Sonuç', conflicts: '{n} çakışma', none: 'Çakışma yok', next: 'Sonraki çakışma' }
      : { ours: 'Ours', theirs: 'Theirs', result: 'Result', conflicts: '{n} conflicts', none: 'No conflicts', next: 'Next conflict' };
    host.classList.add('ce-merge');
    host.replaceChildren();
    const col = (title: string, cls: string) => {
      const c = document.createElement('div');
      c.className = 'ce-merge-col ' + cls;
      const h = document.createElement('div');
      h.className = 'ce-merge-head';
      h.textContent = title;
      const box = document.createElement('div');
      box.className = 'ce-merge-ed';
      c.append(h, box);
      host.append(c);
      return { c, h, box };
    };
    const L = col(o.labels?.ours ?? this.t.ours, 'ce-merge-ours'), M = col(this.t.result, 'ce-merge-result'), R = col(o.labels?.theirs ?? this.t.theirs, 'ce-merge-theirs');
    this.resultHead = M.h;
    const common = { language: o.language ?? 'javascript', minimap: false, stickyScroll: false, codeLens: false, inlayHints: false, complexityHints: false, statusBar: false, locale: o.locale ?? 'tr' };
    this.left = new Editor(L.box, { ...common, value: o.ours, readOnly: true });
    this.right = new Editor(R.box, { ...common, value: o.theirs, readOnly: true });
    const m = merge3(o.base, o.ours, o.theirs, { ours: o.labels?.ours ?? 'ours', theirs: o.labels?.theirs ?? 'theirs', base: o.labels?.base ?? 'base', showBase: o.showBase });
    this.result = new Editor(M.box, { ...common, value: m.text, mergeConflicts: true });
    // What each side changed against the base, as coloured lines.
    const mark = (ed: Editor, text: string, cls: string) => {
      const hunks = diffLines(o.base.split('\n'), text.split('\n'));
      ed.decorationSources.push((e, visible, rects) => {
        const lh = e.layout.lineHeight;
        for (const v of visible) if (hunks.some((h) => v.line >= h.from && v.line < h.to)) rects.push({ x: -6, y: v.y, w: e.view.width + 4000, h: lh, cls });
      });
      ed.render();
    };
    mark(this.left, o.ours, 'ce-merge-chg-ours');
    mark(this.right, o.theirs, 'ce-merge-chg-theirs');
    // The result's header counts the conflicts left; F7 goes to the next one.
    const next = document.createElement('button');
    next.type = 'button';
    next.textContent = this.t.next + ' (F7)';
    next.addEventListener('click', () => { this.result.execCommand('nextConflict'); this.result.focus(); });
    this.count = document.createElement('span');
    M.h.append(' · ', this.count, next);
    this.update = () => {
      const n = (this.result.getValue().match(/^<<<<<<< /gm) || []).length;
      this.count.textContent = n ? this.t.conflicts.replace('{n}', String(n)) : '✓ ' + this.t.none;
      this.count.className = n ? 'ce-merge-open' : 'ce-merge-done';
      next.hidden = !n;
    };
    this.off = this.result.on('change', this.update);
    this.update();
    // Scrolling one side scrolls the others.
    let syncing = false;
    for (const ed of [this.left, this.result, this.right]) {
      ed.els.scroller.addEventListener('scroll', () => {
        if (syncing) return;
        syncing = true;
        for (const other of [this.left, this.result, this.right]) if (other !== ed) other.els.scroller.scrollTop = ed.els.scroller.scrollTop;
        requestAnimationFrame(() => { syncing = false; });
      });
    }
  }
  /** The merged text. */
  getValue() { return this.result.getValue(); }
  dispose() { this.off(); this.left.dispose(); this.result.dispose(); this.right.dispose(); this.host.replaceChildren(); this.host.classList.remove('ce-merge'); }
}

export const MERGE_CSS = `
.ce-merge{display:grid;grid-template-columns:1fr 1.2fr 1fr;gap:0;min-height:0}
.ce-merge-col{display:flex;flex-direction:column;min-width:0;min-height:0;border-left:1px solid var(--ce-panel-border,rgba(0,0,0,.1))}
.ce-merge-col:first-child{border-left:0}
.ce-merge-head{display:flex;align-items:center;gap:6px;padding:6px 10px;font:600 12px system-ui,sans-serif;border-bottom:1px solid var(--ce-panel-border,rgba(0,0,0,.1))}
.ce-merge-ours .ce-merge-head{color:#1971c2}.ce-merge-theirs .ce-merge-head{color:#2f9e44}
.ce-merge-head button{margin-left:auto;font:inherit;font-weight:500;font-size:11.5px;padding:2px 8px;border-radius:6px;border:1px solid rgba(127,127,127,.35);background:transparent;color:inherit;cursor:pointer}
.ce-merge-open{color:#e8590c}.ce-merge-done{color:#2f9e44}
.ce-merge-ed{flex:1;min-height:0;display:flex}
.ce-merge-ed>.ce,.ce-merge-ed.ce{flex:1;height:100%}
.ce-merge-chg-ours{position:absolute;background:rgba(25,113,194,.1);box-shadow:inset 3px 0 0 #1971c2}
.ce-merge-chg-theirs{position:absolute;background:rgba(47,158,68,.1);box-shadow:inset 3px 0 0 #2f9e44}
`;
