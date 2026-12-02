// Line annotations from outside the editor, all anchored to their lines (they move with edits):
// - blame: who last changed the caret's line and when ("Ayşe, 3 gün önce · Fix rounding"),
//   faint at its end (setBlame);
// - debug values: variables of a paused program at the end of their lines ("i = 3 · sum = 10",
//   setDebugValues);
// - review comments: threads on lines ("💬 2"); a click opens the thread to read, reply, resolve
//   or delete (addReviewComment, setReviewThreads / getReviewThreads, 'review' event).
import { LineMarks } from '../state/line-marks.ts';
import type { Editor } from '../editor.ts';
import type { Change } from '../state/changes.ts';
import type { InlineWidget } from '../view/row.ts';

export type BlameInfo = { line: number, author: string, date: string | number | Date, message?: string, commit?: string };
export type ReviewComment = { author: string, text: string, time: number };
export type ReviewThread = { id: string, line: number, comments: ReviewComment[], resolved?: boolean };

/** "3 gün önce" in the editor's language. */
export function relativeTime(t: number, locale: string): string {
  const s = (t - Date.now()) / 1000, a = Math.abs(s);
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
  if (a < 60) return rtf.format(Math.round(s), 'second');
  if (a < 3600) return rtf.format(Math.round(s / 60), 'minute');
  if (a < 86400) return rtf.format(Math.round(s / 3600), 'hour');
  if (a < 86400 * 30) return rtf.format(Math.round(s / 86400), 'day');
  if (a < 86400 * 365) return rtf.format(Math.round(s / (86400 * 30)), 'month');
  return rtf.format(Math.round(s / (86400 * 365)), 'year');
}

export class Annotations {
  ed: Editor;
  blame = new LineMarks<BlameInfo>();
  debug = new LineMarks<Record<string, unknown>>();
  threads = new LineMarks<ReviewThread>();
  /** the open thread card */
  card: HTMLElement | null = null;
  blameLine = -1;
  seq = 0;
  off: () => void;
  constructor(ed: Editor) {
    this.ed = ed;
    const offs = [
      ed.on('beforeChange', (ch: Change[]) => { for (const m of [this.blame, this.debug, this.threads]) if (m.size) m.map(ch); }),
      ed.on('change', (c: { kind?: string }) => { if (c.kind === 'setValue') { this.blame.clear(); this.debug.clear(); this.threads.clear(); this.closeCard(); } }),
      // The blame label follows the caret's line.
      ed.on('selection', () => {
        if (!this.blame.size || !ed.options.blame) return;
        const line = ed.doc.lineAt(ed.mainRange.head);
        // The widgets read the caret's line while the lines are laid out; this only catches a
        // caret move that changed no layout (the old line keeps its label otherwise).
        if (line !== this.blameLine) { this.blameLine = line; ed.requestRender(); }
      }),
    ];
    this.off = () => offs.forEach((f) => f());
  }
  dispose() { this.off(); this.closeCard(); }

  setBlame(list: BlameInfo[] | null) {
    const doc = this.ed.doc;
    this.blame.set((list ?? []).filter((b) => b.line >= 0 && b.line < doc.lineCount).map((b) => ({ pos: doc.lineStart(b.line), assoc: 1, value: b })));
    this.blameLine = doc.lineAt(this.ed.mainRange.head);
    this.refresh();
  }
  setDebugValues(list: { line: number, values: Record<string, unknown> }[] | null) {
    const doc = this.ed.doc;
    this.debug.set((list ?? []).filter((d) => d.line >= 0 && d.line < doc.lineCount).map((d) => ({ pos: doc.lineStart(d.line), assoc: 1, value: d.values })));
    this.refresh();
  }
  setReviewThreads(list: ReviewThread[] | null) {
    const doc = this.ed.doc;
    this.threads.set((list ?? []).filter((t) => t.line >= 0 && t.line < doc.lineCount).map((t) => ({ pos: doc.lineStart(t.line), assoc: 1, value: { ...t, id: t.id || 't' + ++this.seq } })));
    this.refresh();
  }
  getReviewThreads(): ReviewThread[] {
    const doc = this.ed.doc;
    return this.threads.items.map((x) => ({ ...x.value, line: doc.lineAt(Math.min(x.pos, doc.length)) })).sort((a, b) => a.line - b.line);
  }
  refresh() { this.ed.layout.lineCache.clear(); this.ed.render(); }

  /** End-of-line widgets of a line. */
  widgets(line: number, lineText: string) {
    const ed = this.ed, o = ed.options, out: InlineWidget[] = [];
    const w = (label: string, cls: string, data: Record<string, unknown>, title: string) => out.push({ col: lineText.length, width: Math.ceil(ed.measurer.width(label, '') * (cls === 'ce-dbgval' ? 0.86 : 0.8)) + 28, cls, data: { label, line, ...data }, title });
    if (o.debugValues && this.debug.size) {
      const v = this.debug.get(ed.doc, line)?.[0]?.value;
      if (v) {
        const text = Object.entries(v).map(([k, x]) => k + ' = ' + fmt(x)).join(' · ');
        w(text.length > 70 ? text.slice(0, 69) + '…' : text, 'ce-dbgval', { kind: 'debug' }, text);
      }
    }
    if (o.reviewComments && this.threads.size) {
      const t = this.threads.get(ed.doc, line)?.[0]?.value;
      if (t) {
        const first = t.comments[0];
        const label = (t.resolved ? '✓ ' : '💬 ') + t.comments.length + (first ? ' · ' + first.author + ': ' + (first.text.length > 30 ? first.text.slice(0, 29) + '…' : first.text) : '');
        w(label, 'ce-review' + (t.resolved ? ' ce-review-done' : ''), { kind: 'review', id: t.id }, first?.text ?? '');
      }
    }
    if (o.blame && this.blame.size && line === ed.doc.lineAt(ed.mainRange.head)) {
      const b = this.blame.get(ed.doc, line)?.[0]?.value;
      if (b) {
        const when = relativeTime(new Date(b.date).getTime(), o.locale);
        const label = `${b.author}, ${when}` + (b.message ? ' · ' + (b.message.length > 48 ? b.message.slice(0, 47) + '…' : b.message) : '');
        w(label, 'ce-blame', { kind: 'blame' }, [b.author, new Date(b.date).toLocaleString(o.locale), b.commit, b.message].filter(Boolean).join('\n'));
      }
    }
    return out;
  }
  /** A widget was clicked. */
  click(data: { kind: string, line: number }) {
    const ed = this.ed;
    if (data.kind === 'review') { this.openThread(data.line); return true; }
    if (data.kind === 'blame') {
      const b = this.blame.get(ed.doc, data.line)?.[0]?.value;
      if (b) { ed.emit('blameClick', b); ed.toast([b.commit && b.commit.slice(0, 8), b.author, new Date(b.date).toLocaleString(ed.options.locale), b.message].filter(Boolean).join(' · ')); }
      return true;
    }
    return false;
  }

  /** Starts a review thread on a line (or opens the existing one). */
  addComment(line: number) {
    if (!this.ed.options.reviewComments) return false;
    this.openThread(line, true);
    return true;
  }
  openThread(line: number, create = false) {
    const ed = this.ed, doc = ed.doc, p = ed.phrases;
    this.closeCard();
    let mark = this.threads.get(doc, line)?.[0];
    if (!mark && !create) return;
    const card = document.createElement('div');
    card.className = 'ce-thread';
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-label', p.reviewTitle);
    const list = document.createElement('div');
    list.className = 'ce-thread-list';
    const input = document.createElement('textarea');
    input.rows = 2;
    input.placeholder = mark ? p.reviewReply : p.reviewNew;
    const bar = document.createElement('div');
    bar.className = 'ce-thread-bar';
    const btn = (text: string, fn: () => void, primary = false) => {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = text; if (primary) b.className = 'ce-primary';
      b.addEventListener('click', fn);
      bar.append(b);
      return b;
    };
    const draw = () => {
      const t = mark?.value;
      list.replaceChildren(...(t?.comments ?? []).map((c) => {
        const row = document.createElement('div');
        row.className = 'ce-thread-c';
        const head = document.createElement('b');
        head.textContent = c.author;
        const when = document.createElement('span');
        when.textContent = relativeTime(c.time, ed.options.locale);
        const body = document.createElement('p');
        body.textContent = c.text;
        row.append(head, when, body);
        return row;
      }));
      card.classList.toggle('ce-thread-done', !!t?.resolved);
    };
    const changed = () => { ed.emit('review', this.getReviewThreads()); this.refresh(); };
    const send = () => {
      const text = input.value.trim();
      if (!text) return;
      const c = { author: ed.options.userName || p.reviewMe, text, time: Date.now() };
      if (mark) mark.value.comments.push(c);
      else {
        mark = { pos: doc.lineStart(line), assoc: 1, value: { id: 't' + ++this.seq, line, comments: [c], resolved: false } };
        this.threads.set(this.threads.items.concat(mark));
        input.placeholder = p.reviewReply;
        resolveBtn.hidden = false; delBtn.hidden = false;
      }
      input.value = '';
      draw();
      changed();
    };
    btn(p.reviewSend, send, true);
    const resolveBtn = btn(mark?.value.resolved ? p.reviewReopen : p.reviewResolve, () => {
      if (!mark) return;
      mark.value.resolved = !mark.value.resolved;
      resolveBtn.textContent = mark.value.resolved ? p.reviewReopen : p.reviewResolve;
      draw();
      changed();
    });
    const delBtn = btn(p.reviewDelete, () => {
      if (!mark) return;
      this.threads.set(this.threads.items.filter((x) => x !== mark));
      this.closeCard();
      changed();
    });
    resolveBtn.hidden = !mark; delBtn.hidden = !mark;
    btn('✕', () => this.closeCard()).setAttribute('aria-label', p.close ?? 'Kapat');
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); send(); }
      else if (e.key === 'Escape') { e.preventDefault(); this.closeCard(); }
    });
    card.append(list, input, bar);
    // Under the line, inside the editor.
    const c = ed.layout.coordsAt(doc.lineStart(Math.min(line, doc.lineCount - 1))), o = ed.els.layer.getBoundingClientRect(), hr = ed.host.getBoundingClientRect();
    card.style.left = Math.max(8, o.left - hr.left + 24) + 'px';
    card.style.top = o.top - hr.top + c.y + c.h + 2 + 'px';
    ed.host.append(card);
    this.card = card;
    draw();
    input.focus();
  }
  closeCard() {
    if (!this.card) return;
    this.card.remove();
    this.card = null;
    this.ed.focus();
  }
}

/** Short display of a debug value. */
function fmt(v: unknown): string {
  if (typeof v === 'string') return JSON.stringify(v.length > 30 ? v.slice(0, 30) + '…' : v);
  if (Array.isArray(v)) return `Array(${v.length})`;
  if (v && typeof v === 'object') { const k = Object.keys(v); return '{' + k.slice(0, 3).join(', ') + (k.length > 3 ? ', …' : '') + '}'; }
  return String(v);
}

export const ANNOTATIONS_CSS = `
.ce-blame::after,.ce-dbgval::after,.ce-review::after{content:attr(data-label);position:absolute;left:10px;right:2px;top:2px;bottom:2px;display:flex;align-items:center;padding:0 6px;
 white-space:pre;overflow:hidden;border-radius:4px;font:11.5px system-ui,sans-serif;cursor:pointer}
.ce-blame::after{color:color-mix(in srgb,currentColor 45%,transparent);padding-left:12px}
.ce-dbgval::after{color:#8a5a00;background:rgba(245,180,0,.16);font-family:var(--ce-font,monospace)}
.ce-review::after{color:#5b3fd1;background:rgba(112,72,232,.12)}
.ce-review-done::after{color:color-mix(in srgb,currentColor 45%,transparent);background:rgba(127,127,127,.1)}
.ce-thread{position:absolute;z-index:30;width:min(440px,calc(100% - 40px));box-sizing:border-box;padding:10px;border-radius:10px;
 background:var(--ce-popup-bg,#fff);color:var(--ce-fg,#1f2328);border:1px solid var(--ce-panel-border,rgba(0,0,0,.12));box-shadow:0 10px 30px rgba(0,0,0,.18);
 font:13px/1.45 system-ui,sans-serif;animation:ce-pop .16s var(--ce-ease,ease)}
.ce-anim-none .ce-thread{animation:none}
.ce-thread-list{max-height:220px;overflow:auto}
.ce-thread-c{padding:6px 2px;border-bottom:1px solid rgba(127,127,127,.15)}
.ce-thread-c b{margin-right:8px}
.ce-thread-c span{font-size:11.5px;opacity:.6}
.ce-thread-c p{margin:3px 0 0;white-space:pre-wrap}
.ce-thread-done .ce-thread-list{opacity:.65}
.ce-thread textarea{width:100%;box-sizing:border-box;margin-top:8px;resize:vertical;font:inherit;padding:6px 8px;border-radius:6px;border:1px solid rgba(127,127,127,.35);background:transparent;color:inherit}
.ce-thread-bar{display:flex;gap:6px;margin-top:6px}
.ce-thread-bar button{font:inherit;font-size:12px;padding:3px 10px;border-radius:6px;border:1px solid rgba(127,127,127,.35);background:transparent;color:inherit;cursor:pointer}
.ce-thread-bar button.ce-primary{background:#5b3fd1;border-color:#5b3fd1;color:#fff}
.ce-thread-bar button:last-child{margin-left:auto}
@keyframes ce-pop{from{opacity:0;transform:translateY(-4px)}}
`;
