// Plugins: one object adds commands (with keys and their names in both languages), gutter
// columns, status bar items, end-of-line widgets, decorations, context menu entries and side
// panels to an editor, and ed.use(plugin) returns a function that takes all of it away again.
// Built-in features use the same pieces (the props panel and the workspace search are side panels).
//
//   const off = editor.use({
//     name: 'todo-count',
//     commands: { countTodos: (ed) => ed.toast(String(ed.getValue().split('TODO').length - 1)) },
//     keys: { 'Mod-Alt-t': 'countTodos' },
//     phrases: { tr: { cmd_countTodos: 'TODO say' }, en: { cmd_countTodos: 'Count TODOs' } },
//     gutter: [{ id: 'len', width: 26, render: (line, text) => ({ text: String(text.length) }) }],
//     status: [{ id: 'chars', text: (ed) => ed.doc.length + ' kr' }],
//   });

import type { Editor, VisibleRow } from '../editor.ts';
import type { Rect } from '../view/dom-renderer.ts';
import type { MenuItem } from './context-menu.ts';
import { liveSheet } from '../march-csp.ts';

export type GutterCell = { text?: string, cls?: string, title?: string } | null | undefined;
export type GutterColumn = { id: string, width: number, render: (line: number, text: string, ed: Editor) => GutterCell, onClick?: (line: number, ed: Editor) => void };
export type StatusItem = { id: string, text: (ed: Editor) => string, title?: string, onClick?: (ed: Editor) => void };
export type WidgetData = Record<string, unknown>;
export type Widget = { col: number, width: number, cls: string, data?: WidgetData, title?: string, to?: number };
export type Plugin = {
  name: string,
  commands?: Record<string, (ed: Editor) => unknown>,
  keys?: Record<string, string>,
  phrases?: Record<string, Record<string, string>>,
  gutter?: GutterColumn[],
  status?: StatusItem[],
  widgets?: (line: number, text: string, ed: Editor) => Widget[],
  onWidgetClick?: (data: WidgetData, ed: Editor) => boolean | void,
  decorations?: (ed: Editor, visible: VisibleRow[], rects: Rect[]) => void,
  menu?: (ed: Editor) => MenuItem[],
  css?: string,
  setup?: (ed: Editor) => (() => void) | void,
};

export class Plugins {
  ed: Editor;
  list: Plugin[] = [];
  commands: Record<string, (ed: Editor) => unknown> = {};
  gutter: GutterColumn[] = [];
  status: StatusItem[] = [];
  constructor(ed: Editor) {
    this.ed = ed;
  }
  use(p: Plugin): () => void {
    const ed = this.ed, undo: (() => void)[] = [];
    if (this.list.some((x) => x.name === p.name)) throw new Error('plugin already in use: ' + p.name);
    this.list.push(p);
    undo.push(() => { this.list = this.list.filter((x) => x !== p); });
    for (const [name, fn] of Object.entries(p.commands ?? {})) { this.commands[name] = fn; undo.push(() => { delete this.commands[name]; }); }
    for (const [key, cmd] of Object.entries(p.keys ?? {})) {
      const before = ed.keymap.map.get(key);
      ed.keymap.bind(key, cmd);
      undo.push(() => ed.keymap.bind(key, before ?? null));
    }
    const lang = ed.options.locale?.startsWith('tr') ? 'tr' : 'en';
    const words = p.phrases?.[lang] ?? p.phrases?.en ?? p.phrases?.tr ?? {};
    for (const [k, v] of Object.entries(words)) if (!(k in ed.phrases)) { ed.phrases[k] = v; undo.push(() => { delete ed.phrases[k]; }); }
    for (const g of p.gutter ?? []) { this.gutter.push(g); undo.push(() => { this.gutter = this.gutter.filter((x) => x !== g); }); }
    for (const s of p.status ?? []) { this.status.push(s); undo.push(() => { this.status = this.status.filter((x) => x !== s); }); }
    if (p.decorations) {
      const fn = p.decorations;
      ed.decorationSources.push(fn);
      undo.push(() => { const i = ed.decorationSources.indexOf(fn); if (i >= 0) ed.decorationSources.splice(i, 1); });
    }
    if (p.css) {
      const st = liveSheet(p.css);
      undo.push(() => st.remove());
    }
    const off = p.setup?.(ed);
    if (off) undo.push(off);
    this.refresh();
    ed.emit('plugins', this.list.map((x) => x.name));
    let done = false;
    return () => {
      if (done) return;
      done = true;
      for (const f of undo.reverse()) f();
      this.refresh();
      ed.emit('plugins', this.list.map((x) => x.name));
    };
  }
  refresh() {
    const ed = this.ed;
    ed.els.gutter.style.width = ed.gutterWidth() + 'px';
    ed.layout.lineCache.clear();
    ed.status?.redraw();
    ed.render();
  }
  /** Width the plugins' gutter columns take. */
  gutterWidth() { return this.gutter.reduce((w, g) => w + g.width, 0); }
  /** Cells of a line for the renderer: left offsets inside the gutter. */
  gutterCells(line: number, left: number) {
    if (!this.gutter.length) return undefined;
    const ed = this.ed, text = ed.doc.line(line), out: { id: string, x: number, w: number, text: string, cls: string, title: string }[] = [];
    let x = left;
    for (const g of this.gutter) {
      let c: GutterCell = null;
      try { c = g.render(line, text, ed); } catch { /* a broken column draws nothing */ }
      out.push({ id: g.id, x, w: g.width, text: c?.text ?? '', cls: c?.cls ?? '', title: c?.title ?? '' });
      x += g.width;
    }
    return out;
  }
  widgets(line: number, text: string) {
    const out: Widget[] = [];
    for (const p of this.list) {
      if (!p.widgets) continue;
      try { for (const w of p.widgets(line, text, this.ed)) out.push({ ...w, data: { ...(w.data ?? {}), plugin: p.name } }); } catch { /* skip */ }
    }
    return out;
  }
  widgetClick(data: WidgetData | null | undefined) {
    const p = this.list.find((x) => x.name === data?.plugin);
    return !!p?.onWidgetClick && p.onWidgetClick(data as WidgetData, this.ed) !== false;
  }
  menuItems() { return this.list.flatMap((p) => { try { return p.menu?.(this.ed) ?? []; } catch { return []; } }); }
}

/** A panel on the right side of the editor (the text area gets narrower). One at a time per name. */
export function sidePanel(ed: Editor, o: { name: string, title: string, width?: number }): { el: HTMLElement, body: HTMLElement, close: () => void } {
  ed.host.querySelector(`.ce-side[data-name="${o.name}"]`)?.remove();
  const el = document.createElement('div');
  el.className = 'ce-side';
  el.dataset.name = o.name;
  el.setAttribute('role', 'complementary');
  el.setAttribute('aria-label', o.title);
  if (o.width) el.style.flexBasis = o.width + 'px';
  const head = document.createElement('div');
  head.className = 'ce-side-head';
  const title = document.createElement('b');
  title.textContent = o.title;
  const x = document.createElement('button');
  x.type = 'button';
  x.textContent = '✕';
  x.setAttribute('aria-label', ed.phrases.close ?? 'Kapat');
  head.append(title, x);
  const body = document.createElement('div');
  body.className = 'ce-side-body';
  el.append(head, body);
  ed.host.append(el);
  ed.host.classList.add('ce-with-side');
  const close = () => {
    el.remove();
    if (!ed.host.querySelector('.ce-side')) ed.host.classList.remove('ce-with-side');
    ed.emit('sidePanel', { name: o.name, open: false });
    ed.focus();
  };
  x.addEventListener('click', close);
  el.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); close(); } });
  ed.emit('sidePanel', { name: o.name, open: true });
  return { el, body, close };
}

export const PLUGINS_CSS = `
.ce-gcols{position:absolute;left:0;top:0;right:0;pointer-events:none}
.ce-gcell{position:absolute;height:var(--ce-line-height,20px);display:flex;align-items:center;justify-content:center;font:11px system-ui,sans-serif;overflow:hidden;white-space:nowrap;pointer-events:auto}
.ce-side{flex:0 0 300px;order:6;min-width:0;display:flex;flex-direction:column;box-sizing:border-box;border-left:1px solid var(--ce-panel-border,rgba(0,0,0,.1));
 background:var(--ce-panel-bg,#fff);color:var(--ce-fg,#222);font:12.5px/1.45 system-ui,sans-serif;cursor:default;margin-bottom:var(--ce-status-h,0)}
.ce-has-status .ce-side{margin-bottom:22px}
.ce-with-side .ce-minimap{display:none}
.ce-with-side.ce-has-minimap .ce-scroller{margin-right:0}
.ce-side-head{display:flex;align-items:center;gap:6px;padding:7px 10px;border-bottom:1px solid var(--ce-panel-border,rgba(0,0,0,.1))}
.ce-side-head b{flex:1;font-size:12px;text-transform:uppercase;letter-spacing:.05em;opacity:.75}
.ce-side-head button{border:0;background:transparent;color:inherit;cursor:pointer;font-size:13px;opacity:.7}
.ce-side-body{flex:1;min-height:0;overflow:auto;padding:8px 10px}
.ce-side input[type=text],.ce-side textarea,.ce-side select{box-sizing:border-box;width:100%;font:12.5px var(--ce-font,monospace);padding:4px 7px;border-radius:6px;border:1px solid rgba(127,127,127,.35);background:transparent;color:inherit}
.ce-side button.ce-btn{font:inherit;font-size:12px;padding:3px 10px;border-radius:6px;border:1px solid rgba(127,127,127,.35);background:transparent;color:inherit;cursor:pointer}
.ce-side button.ce-btn.ce-primary{background:var(--ce-accent,#2563eb);border-color:var(--ce-accent,#2563eb);color:#fff}
.ce-side button.ce-toggle[aria-pressed=true]{background:var(--ce-accent-soft,rgba(37,99,235,.15));border-color:var(--ce-accent,#2563eb)}
`;
