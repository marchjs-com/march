// Peek: a definition (or any place) shown in place, under the caret's line, in a small read-only
// editor of its own, without leaving the code being read. The panel follows its line while
// scrolling. Double-click or "Go" jumps there; Esc closes. Another file's text comes from the
// loadUri option.

import type { Editor } from '../editor.ts';

export type PeekTarget = { text: string, language: string, from: number, to: number, title: string, uri?: string };

const HEIGHT = 240;

export class Peek {
  ed: Editor;
  el: HTMLDivElement;
  inner: Editor | null = null;
  target: PeekTarget | null = null;
  line = 0;
  off: () => void;
  keys: (e: KeyboardEvent) => boolean;
  constructor(ed: Editor) {
    this.ed = ed;
    this.el = document.createElement('div');
    this.el.className = 'ce-peek';
    this.el.hidden = true;
    this.el.setAttribute('role', 'dialog');
    ed.host.append(this.el);
    const offs = [
      ed.on('update', () => this.place()),
      ed.on('change', (c: { kind?: string }) => { if (this.target && !this.target.uri && c.kind !== 'value-preview') this.close(false); }),
    ];
    this.off = () => offs.forEach((f) => f());
    this.keys = (e: KeyboardEvent) => { if (this.target && e.key === 'Escape') { this.close(); return true; } return false; };
    ed.keyInterceptors.unshift(this.keys);
  }
  dispose() {
    this.close(false);
    this.off();
    const i = this.ed.keyInterceptors.indexOf(this.keys);
    if (i >= 0) this.ed.keyInterceptors.splice(i, 1);
    this.el.remove();
  }
  get open() { return !!this.target; }

  show(target: PeekTarget) {
    const ed = this.ed, p = ed.phrases;
    this.close(false);
    this.target = target;
    this.line = ed.doc.lineAt(ed.mainRange.head);
    this.el.replaceChildren();
    const head = document.createElement('div');
    head.className = 'ce-peek-head';
    const title = document.createElement('span');
    title.textContent = target.title;
    const btn = (label: string, fn: () => void, cls = '') => {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = label; b.className = cls;
      b.addEventListener('mousedown', (e) => { e.preventDefault(); fn(); });
      return b;
    };
    head.append(title, btn(p.peekGo, () => this.go(), 'ce-primary'), btn('✕', () => this.close()));
    const body = document.createElement('div');
    body.className = 'ce-peek-body';
    this.el.append(head, body);
    this.el.hidden = false;
    this.place();
    // The inner editor: same look, read-only, without the heavy extras.
    const Ctor = ed.constructor as typeof Editor;
    const o = ed.options;
    this.inner = new Ctor(body, {
      value: target.text, language: target.language, readOnly: true, locale: o.locale, phrases: o.phrases,
      fontSize: o.fontSize, lineHeight: o.lineHeight, tabSize: o.tabSize, wrap: o.wrap, animations: o.animations,
      minimap: false, overviewRuler: false, stickyScroll: false, inlineValues: false, changeMarkers: false, completion: false,
      inlineSuggest: false, breadcrumbs: false, valueHandle: false, ariaLabel: target.title,
    });
    const inner = this.inner;
    inner.setSelection([{ anchor: target.from, head: target.to }], 0, { scroll: false });
    // Straight to the place (no smooth scroll on opening): its line a third down the panel.
    const il = inner.layout, line = inner.doc.lineAt(target.from);
    inner.els.scroller.scrollTop = Math.max(0, il.rowStart(line) * il.lineHeight - inner.els.scroller.clientHeight / 3);
    inner.render();
    inner.flashLine(inner.doc.lineAt(target.from));
    inner.keyInterceptors.unshift((e) => { if (e.key === 'Escape') { this.close(); return true; } if (e.key === 'Enter') { this.go(); return true; } return false; });
    body.addEventListener('dblclick', () => this.go(inner.mainRange.head));
    ed.announce(target.title);
  }

  /** Keeps the panel under its line while the editor scrolls (above it when there is no room). */
  place() {
    if (!this.target) return;
    const ed = this.ed, lay = ed.layout, s = ed.els.scroller, lh = lay.lineHeight;
    if (this.line >= ed.doc.lineCount) { this.close(false); return; }
    const rowBottom = (lay.rowStart(this.line) + (lay.rows[this.line] ?? 1)) * lh + 4 - s.scrollTop;
    const room = s.clientHeight;
    const h = Math.min(HEIGHT, Math.max(120, room - 2 * lh));
    let top = rowBottom;
    if (top + h > room) top = rowBottom - lh - h; // no room below: above the line
    this.el.style.top = s.offsetTop + Math.max(0, Math.min(top, room - h)) + 'px';
    this.el.style.height = h + 'px';
    this.el.style.left = ed.gutterWidth() + 'px';
    this.el.style.right = (ed.minimap?.on ? ed.minimap.width : 0) + 12 + 'px';
    this.el.classList.toggle('ce-peek-away', rowBottom < 0 || rowBottom > room + lh);
  }

  /** Goes to the peeked place (or the clicked one in it), in this file. */
  go(pos?: number) {
    const t = this.target, ed = this.ed;
    if (!t) return;
    const at = pos ?? t.from;
    this.close(false);
    if (t.uri) { ed.emit('openUri', { uri: t.uri, offset: at }); return; }
    ed.setSelection([{ anchor: at, head: pos === undefined ? t.to : at }], 0, { scroll: 'center', kind: 'reveal' });
    ed.flashLine(ed.doc.lineAt(at));
    ed.focus();
  }
  close(focus = true) {
    if (!this.target) return;
    this.target = null;
    this.inner?.dispose();
    this.inner = null;
    this.el.hidden = true;
    this.el.replaceChildren();
    if (focus) this.ed.focus();
  }
}

export const PEEK_CSS = `
.ce-peek{position:absolute;z-index:21;display:flex;flex-direction:column;overflow:hidden;border-radius:8px;
 background:var(--ce-bg,#fff);border:1px solid var(--ce-accent,#2563eb);box-shadow:0 10px 28px rgba(0,0,0,.18)}
.ce-peek[hidden]{display:none}
.ce-peek.ce-peek-away{opacity:0;pointer-events:none}
.ce-anim-full .ce-peek{animation:ce-fade .16s ease} /* no transform: the inner editor measures while it opens */
.ce-peek-head{display:flex;align-items:center;gap:4px;padding:3px 6px;font-family:system-ui,sans-serif;font-size:12px;
 background:var(--ce-panel-bg,#f6f8fb);border-bottom:1px solid var(--ce-panel-border,rgba(0,0,0,.1))}
.ce-peek-head span{flex:1;opacity:.85;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ce-peek-head button{font:inherit;border:0;background:transparent;color:inherit;border-radius:5px;padding:2px 8px;cursor:pointer}
.ce-peek-head button:hover{background:var(--ce-panel-hover,rgba(0,0,0,.08))}
.ce-peek-head button.ce-primary{background:var(--ce-accent,#2563eb);color:#fff}
.ce-peek-body{flex:1;min-height:0}
`;
