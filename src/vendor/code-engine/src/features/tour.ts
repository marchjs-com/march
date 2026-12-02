// Code tour: a guided walk through the code. Each step highlights lines (the rest dims) and shows
// a note card beside them; ← / → (or the buttons) move, Esc ends. Steps come from the app
// (startTour) or from "// tour: …" comments in the text, in order ("// tour 2: …" sets the order).
import type { Editor, VisibleRow } from '../editor.ts';
import type { Rect } from '../view/dom-renderer.ts';

export type TourStep = { line: number; endLine?: number; title?: string; text: string };

const TOUR_RE = /(?:\/\/|#|--|\/\*|<!--)\s*tour(?:\s+(\d+))?\s*:\s*(.+?)\s*(?:\*\/|-->)?\s*$/i;

/** Steps from "// tour: text" comments: each covers the lines below it up to the next blank line. */
export function tourFromComments(lines: string[]): TourStep[] {
  const steps: (TourStep & { order: number; k: number })[] = [];
  lines.forEach((l, i) => {
    const m = TOUR_RE.exec(l);
    if (!m) return;
    let end = i + 1;
    while (end + 1 < lines.length && lines[end + 1].trim() && !TOUR_RE.test(lines[end + 1])) end++;
    const [title, ...rest] = m[2].split(/\s+[—–-]\s+/);
    steps.push({ line: Math.min(i + 1, lines.length - 1), endLine: Math.min(end, lines.length - 1), title: rest.length ? title : undefined, text: rest.length ? rest.join(' — ') : m[2], order: m[1] ? Number(m[1]) : steps.length + 1, k: steps.length });
  });
  return steps.sort((a, b) => a.order - b.order || a.k - b.k).map(({ order, k, ...s }) => s);
}

export class CodeTour {
  ed: Editor;
  steps: TourStep[] = [];
  at = -1;
  card: HTMLElement | null = null;
  keys: (e: KeyboardEvent) => boolean;
  offs: (() => void)[];
  constructor(ed: Editor) {
    this.ed = ed;
    this.keys = (e: KeyboardEvent) => {
      if (this.at < 0) return false;
      if (e.key === 'Escape') { this.stop(); return true; }
      if (e.altKey || e.ctrlKey || e.metaKey) return false;
      if (e.key === 'ArrowRight' && e.shiftKey) { this.go(this.at + 1); return true; }
      if (e.key === 'ArrowLeft' && e.shiftKey) { this.go(this.at - 1); return true; }
      return false;
    };
    ed.keyInterceptors.push(this.keys);
    this.offs = [ed.on('update', () => this.place())];
    ed.decorationSources.push((e, visible, rects) => this.decorate(visible, rects));
  }
  dispose() { this.stop(); this.offs.forEach((f) => f()); const i = this.ed.keyInterceptors.indexOf(this.keys); if (i >= 0) this.ed.keyInterceptors.splice(i, 1); }

  /** `steps` default: the "// tour:" comments */
  start(steps?: TourStep[]) {
    const ed = this.ed;
    this.steps = (steps ?? tourFromComments(ed.doc.allLines())).filter((s) => s.line >= 0 && s.line < ed.doc.lineCount);
    if (!this.steps.length) { ed.toast(ed.phrases.tourNone); return false; }
    ed.host.classList.add('ce-touring');
    this.go(0);
    ed.emit('tour', { step: 0, steps: this.steps.length });
    return true;
  }
  stop() {
    if (this.at < 0) return;
    this.at = -1;
    this.card?.remove();
    this.card = null;
    this.ed.host.classList.remove('ce-touring');
    this.ed.render();
    this.ed.emit('tour', null);
  }
  /** The lines of the current step (the rest is dimmed), or null. */
  range(): [number, number] | null { if (this.at < 0) return null; const s = this.steps[this.at]; return [s.line, s.endLine ?? s.line]; }
  go(i: number) {
    const ed = this.ed, p = ed.phrases;
    if (i < 0 || i >= this.steps.length) { if (i >= this.steps.length) this.stop(); return; }
    this.at = i;
    const s = this.steps[i], pos = ed.doc.lineStart(s.line);
    ed.setSelection([{ anchor: pos, head: pos }], 0, { scroll: 'center', kind: 'reveal' });
    if (!this.card) {
      const card = document.createElement('div');
      card.className = 'ce-tour';
      card.setAttribute('role', 'dialog');
      card.setAttribute('aria-live', 'polite');
      card.addEventListener('mousedown', (e) => { if (!(e.target as HTMLElement).closest('button')) e.preventDefault(); });
      ed.host.append(card);
      this.card = card;
    }
    const card = this.card;
    card.replaceChildren();
    const head = document.createElement('div');
    head.className = 'ce-tour-head';
    head.textContent = p.tourStep.replace('{n}', String(i + 1)).replace('{total}', String(this.steps.length));
    const dots = document.createElement('span');
    dots.className = 'ce-tour-dots';
    this.steps.forEach((_, k) => { const d = document.createElement('i'); if (k === i) d.className = 'on'; d.addEventListener('click', () => this.go(k)); dots.append(d); });
    head.append(dots);
    card.append(head);
    if (s.title) { const t = document.createElement('b'); t.textContent = s.title; card.append(t); }
    const body = document.createElement('p');
    body.textContent = s.text;
    card.append(body);
    const bar = document.createElement('div');
    bar.className = 'ce-tour-bar';
    const btn = (text: string, fn: () => void, cls = '') => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.className = cls; b.addEventListener('click', () => { fn(); ed.focus(); }); bar.append(b); return b; };
    btn('✕ ' + p.tourEnd, () => this.stop(), 'ce-tour-end');
    btn('← ' + p.tourPrev, () => this.go(i - 1)).disabled = i === 0;
    btn(i === this.steps.length - 1 ? p.tourFinish + ' ✓' : p.tourNext + ' →', () => this.go(i + 1), 'ce-primary');
    card.append(bar);
    ed.render();
    this.place();
    ed.announce(s.title ? s.title + '. ' + s.text : s.text);
  }
  /** Card under the highlighted lines (above them when there is no room). */
  place() {
    if (!this.card || this.at < 0) return;
    const ed = this.ed, s = this.steps[this.at], doc = ed.doc;
    const end = Math.min(s.endLine ?? s.line, doc.lineCount - 1);
    const a = ed.layout.coordsAt(doc.lineStart(s.line)), z = ed.layout.coordsAt(doc.lineEnd(end));
    const o = ed.els.layer.getBoundingClientRect(), hr = ed.host.getBoundingClientRect(), ch = this.card.offsetHeight;
    let top = o.top - hr.top + z.y + z.h + 6;
    if (top + ch > hr.height - 28) top = Math.max(6, o.top - hr.top + a.y - ch - 6);
    this.card.style.top = top + 'px';
    this.card.style.left = Math.max(8, o.left - hr.left + 16) + 'px';
  }
  decorate(visible: VisibleRow[], rects: Rect[]) {
    if (this.at < 0) return;
    const s = this.steps[this.at], end = s.endLine ?? s.line, lh = this.ed.layout.lineHeight, w = this.ed.view.width + 4000;
    for (const v of visible) if (v.line >= s.line && v.line <= end) rects.push({ x: -6, y: v.y, w, h: lh, cls: 'ce-tourline' });
  }
}

export const TOUR_CSS = `
.ce-tourline{position:absolute;background:rgba(37,99,235,.08);box-shadow:inset 3px 0 0 #2563eb}
.ce-tour{position:absolute;z-index:30;width:min(420px,calc(100% - 32px));box-sizing:border-box;padding:10px 12px;border-radius:12px;background:var(--ce-popup-bg,#fff);
 color:var(--ce-fg,#1f2328);border:1px solid rgba(37,99,235,.35);box-shadow:0 12px 32px rgba(0,0,0,.2);font:13px/1.5 system-ui,sans-serif;transition:top .25s var(--ce-ease,ease)}
.ce-anim-none .ce-tour{transition:none}
.ce-tour-head{display:flex;justify-content:space-between;align-items:center;font-size:11.5px;color:#2563eb;font-weight:600}
.ce-tour-dots{display:flex;gap:4px}
.ce-tour-dots i{width:7px;height:7px;border-radius:50%;background:rgba(37,99,235,.25);cursor:pointer}
.ce-tour-dots i.on{background:#2563eb}
.ce-tour b{display:block;margin-top:4px;font-size:14px}
.ce-tour p{margin:4px 0 8px;white-space:pre-wrap}
.ce-tour-bar{display:flex;gap:6px}
.ce-tour-bar button{font:inherit;font-size:12px;padding:3px 10px;border-radius:7px;border:1px solid rgba(127,127,127,.35);background:transparent;color:inherit;cursor:pointer}
.ce-tour-bar button:disabled{opacity:.4;cursor:default}
.ce-tour-bar .ce-tour-end{margin-right:auto}
.ce-tour-bar .ce-primary{background:#2563eb;border-color:#2563eb;color:#fff}
`;
