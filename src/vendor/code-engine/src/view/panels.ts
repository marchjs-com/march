// Small UI pieces shared by features: a quick pick (command palette, go to
// symbol, code actions), a bottom panel (problems, references), an inline
// rename box and a breadcrumbs bar. All keyboard-first and accessible.
import { fuzzyMatch } from '../features/complete/fuzzy.ts';
import type { Editor } from '../editor.ts';

export type PickItem = { label: string, detail?: string, hint?: string, icon?: string, swatch?: string, run: () => void, filterText?: string };
export type ListItem = { label: string, detail?: string, icon?: string, cls?: string, pos: number };

type FuzzyHit = NonNullable<ReturnType<typeof fuzzyMatch>>;

/**
 * Quick pick: a filter box over a list. Returns a promise for the chosen item.
 */
export function quickPick(ed: Editor, o: { placeholder: string, items: PickItem[] | Promise<PickItem[]>, onActive?: (it: PickItem | null) => void }): Promise<PickItem | null> {
  return new Promise((resolve) => {
    ed.host.querySelector('.ce-quickpick')?.remove();
    const box = document.createElement('div');
    box.className = 'ce-quickpick';
    box.setAttribute('role', 'dialog');
    const input = document.createElement('input');
    input.type = 'text';
    input.placeholder = o.placeholder;
    input.setAttribute('aria-label', o.placeholder);
    input.setAttribute('role', 'combobox');
    const list = document.createElement('div');
    list.className = 'ce-qp-list';
    list.setAttribute('role', 'listbox');
    list.id = 'ce-qp-' + Math.random().toString(36).slice(2, 8);
    input.setAttribute('aria-controls', list.id);
    box.append(input, list);
    ed.host.append(box);
    let all: PickItem[] = [];
    let shown: { it: PickItem, pos: number[] }[] = [];
    let active = 0;
    const draw = () => {
      const q = input.value.trim();
      shown = all.map((it) => ({ it, m: fuzzyMatch(q, it.filterText ?? it.label) })).filter((x) => x.m)
        .sort((a, b) => (q ? (b.m as FuzzyHit).score - (a.m as FuzzyHit).score : 0)).slice(0, 200)
        .map((x) => ({ it: x.it, pos: (x.m as FuzzyHit).positions }));
      active = Math.min(active, Math.max(0, shown.length - 1));
      list.replaceChildren(...shown.map(({ it, pos }, i) => {
        const row = document.createElement('div');
        row.className = 'ce-qp-item';
        row.id = list.id + '-' + i;
        row.setAttribute('role', 'option');
        row.setAttribute('aria-selected', String(i === active));
        if (it.icon) { const ic = document.createElement('span'); ic.className = 'ce-qp-icon'; ic.textContent = it.icon; row.append(ic); }
        if (it.swatch) { const sw = document.createElement('span'); sw.className = 'ce-qp-swatch'; sw.style.background = it.swatch; row.append(sw); }
        const lab = document.createElement('span');
        lab.className = 'ce-qp-label';
        const set = new Set(pos);
        for (let k = 0; k < it.label.length; k++) {
          if (set.has(k)) { const b = document.createElement('b'); b.textContent = it.label[k]; lab.append(b); } else lab.append(it.label[k]);
        }
        row.append(lab);
        if (it.detail) { const d = document.createElement('span'); d.className = 'ce-qp-detail'; d.textContent = it.detail; row.append(d); }
        if (it.hint) { const h = document.createElement('kbd'); h.textContent = it.hint; row.append(h); }
        row.addEventListener('mousedown', (e) => { e.preventDefault(); active = i; pick(); });
        return row;
      }));
      const row = list.children[active];
      row?.scrollIntoView({ block: 'nearest' });
      input.setAttribute('aria-activedescendant', row?.id ?? '');
      o.onActive?.(shown[active]?.it ?? null);
    };
    const close = (it: PickItem | null) => {
      box.remove();
      document.removeEventListener('mousedown', outside, true);
      ed.focus();
      if (it) it.run();
      resolve(it);
    };
    const pick = () => close(shown[active]?.it ?? null);
    const outside = (e: MouseEvent) => { if (!box.contains(e.target as Node)) close(null); };
    setTimeout(() => document.addEventListener('mousedown', outside, true), 0);
    input.addEventListener('input', () => { active = 0; draw(); });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); active = Math.min(shown.length - 1, active + 1); draw(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); active = Math.max(0, active - 1); draw(); }
      else if (e.key === 'Enter') { e.preventDefault(); pick(); }
      else if (e.key === 'Escape') { e.preventDefault(); close(null); }
    });
    Promise.resolve(o.items).then((items) => { all = items; draw(); });
    input.focus();
  });
}

/** Bottom panel with a title and a clickable list (problems, references). */
export class BottomPanel {
  ed: Editor;
  el: HTMLDivElement;
  ro: ResizeObserver | null;
  head: HTMLDivElement;
  title: HTMLSpanElement;
  list: HTMLDivElement;
  items: ListItem[] = [];
  active = 0;
  kind = '';
  constructor(ed: Editor) {
    this.ed = ed;
    this.el = document.createElement('div');
    this.el.className = 'ce-bottom';
    this.el.hidden = true;
    this.el.setAttribute('role', 'region');
    // The text area ends where the panel starts, so a line picked in the list is scrolled into
    // the part that is still visible (the panel's height follows the editor's).
    this.ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => this.fit()) : null;
    this.ro?.observe(this.el);
    this.head = document.createElement('div');
    this.head.className = 'ce-bottom-head';
    this.title = document.createElement('span');
    const close = document.createElement('button');
    close.type = 'button';
    close.textContent = '✕';
    close.addEventListener('click', () => this.hide());
    this.head.append(this.title, close);
    this.list = document.createElement('div');
    this.list.className = 'ce-bottom-list';
    this.list.setAttribute('role', 'listbox');
    this.list.tabIndex = 0;
    this.el.append(this.head, this.list);
    ed.host.append(this.el);
    this.list.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); this.select(this.active + 1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); this.select(this.active - 1); }
      else if (e.key === 'Enter') { e.preventDefault(); this.go(this.active); }
      else if (e.key === 'Escape') { e.preventDefault(); this.hide(); }
    });
  }
  show(kind: string, title: string, items: ListItem[], empty: string): void {
    this.kind = kind;
    this.items = items;
    this.title.textContent = title;
    this.el.setAttribute('aria-label', title);
    this.close?.setAttribute('aria-label', this.ed.phrases.close);
    this.list.replaceChildren();
    if (!items.length) { const e = document.createElement('div'); e.className = 'ce-bottom-empty'; e.textContent = empty; this.list.append(e); }
    items.forEach((it, i) => {
      const row = document.createElement('div');
      row.className = 'ce-bottom-item' + (it.cls ? ' ' + it.cls : '');
      row.setAttribute('role', 'option');
      const pos = this.ed.doc.pos(Math.min(it.pos, this.ed.doc.length));
      row.replaceChildren();
      const ic = document.createElement('span'); ic.className = 'ce-bottom-icon'; ic.textContent = it.icon ?? '·';
      const lab = document.createElement('span'); lab.className = 'ce-bottom-label'; lab.textContent = it.label;
      const where = document.createElement('span'); where.className = 'ce-bottom-where'; where.textContent = `${pos.line + 1}:${pos.col + 1}`;
      row.append(ic, lab);
      if (it.detail) { const d = document.createElement('span'); d.className = 'ce-bottom-detail'; d.textContent = it.detail; row.append(d); }
      row.append(where);
      row.addEventListener('click', () => this.go(i));
      this.list.append(row);
    });
    this.el.hidden = false;
    this.ed.host.classList.add('ce-has-bottom');
    this.fit();
    this.select(0);
  }
  select(i: number): void {
    if (!this.items.length) return;
    this.active = (i + this.items.length) % this.items.length;
    [...this.list.children].forEach((r, k) => r.setAttribute('aria-selected', String(k === this.active)));
    this.list.children[this.active]?.scrollIntoView({ block: 'nearest' });
  }
  go(i: number): void {
    const it = this.items[i];
    if (!it) return;
    this.select(i);
    this.ed.setSelection([{ anchor: it.pos, head: it.pos }], 0, { scroll: 'center', kind: 'reveal' });
    this.ed.flashLine(this.ed.doc.lineAt(it.pos));
    this.ed.focus();
  }
  hide(): void { this.el.hidden = true; this.ed.host.classList.remove('ce-has-bottom'); this.fit(); this.ed.focus(); }
  /** Gives the text area the room above the panel. */
  fit(): void {
    const h = this.el.hidden ? 0 : this.el.offsetHeight;
    const v = h + 'px';
    if (this.ed.host.style.getPropertyValue('--ce-bottom-h') === v) return;
    this.ed.host.style.setProperty('--ce-bottom-h', v);
    this.ed.render();
  }
  get close(): HTMLElement | null { return this.head.querySelector('button'); }
}

/**
 * Inline rename box at a position. Resolves with the new name or null.
 */
export function renameBox(ed: Editor, pos: number, value: string, opts: { allowEmpty?: boolean, hint?: string, label?: string } = {}): Promise<string | null> {
  return new Promise((resolve) => {
    const c = ed.layout.coordsAt(pos, 1), o = ed.els.layer.getBoundingClientRect(), hr = ed.host.getBoundingClientRect();
    const box = document.createElement('div');
    box.className = 'ce-rename';
    const input = document.createElement('input');
    input.type = 'text';
    input.value = value;
    input.setAttribute('aria-label', opts.label ?? ed.phrases.renameSymbol);
    const hint = document.createElement('span');
    hint.textContent = opts.hint ?? ed.phrases.renameHint;
    box.append(input, hint);
    box.style.left = o.left + c.x - hr.left - 4 + 'px';
    box.style.top = o.top + c.y - hr.top - 3 + 'px';
    ed.host.append(box);
    input.select();
    input.focus();
    let done = false;
    const end = (v: string | null) => { if (done) return; done = true; box.remove(); ed.focus(); resolve(v); };
    input.addEventListener('keydown', (e) => {
      // allowEmpty: an emptied box is an answer too ("" = remove), not a cancel.
      if (e.key === 'Enter') { e.preventDefault(); end(opts.allowEmpty ? (input.value.trim() !== value ? input.value.trim() : null) : input.value.trim() && input.value !== value ? input.value.trim() : null); }
      else if (e.key === 'Escape') { e.preventDefault(); end(null); }
    });
    input.addEventListener('blur', () => end(null));
  });
}

export const PANELS_CSS = `
.ce-qp-swatch{flex:none;width:14px;height:14px;border-radius:4px;margin-right:8px;box-shadow:inset 0 0 0 1px rgba(0,0,0,.18)}
.ce-quickpick{position:absolute;z-index:40;top:8px;left:50%;transform:translateX(-50%);width:min(560px,calc(100% - 24px));border-radius:12px;
 background:var(--ce-panel-bg,#fff);box-shadow:0 14px 40px rgba(0,0,0,.25),0 0 0 1px var(--ce-panel-border,rgba(0,0,0,.08));padding:6px;
 font:13px/1.3 system-ui,-apple-system,"Segoe UI",sans-serif;color:var(--ce-fg,#222)}
.ce-anim-full .ce-quickpick,.ce-anim-subtle .ce-quickpick{animation:ce-slide .16s var(--ce-ease)}
.ce-quickpick input{width:100%;box-sizing:border-box;font:inherit;font-size:14px;padding:7px 10px;border-radius:8px;border:1px solid var(--ce-panel-border,rgba(0,0,0,.15));
 background:var(--ce-bg,#fff);color:inherit;outline:none}
.ce-quickpick input:focus{border-color:var(--ce-accent,#2563eb)}
.ce-qp-list{max-height:320px;overflow:auto;margin-top:4px}
.ce-qp-item{display:flex;align-items:center;gap:8px;padding:5px 10px;border-radius:7px;cursor:pointer}
.ce-qp-item[aria-selected=true]{background:var(--ce-accent-soft,rgba(37,99,235,.14))}
.ce-qp-item b{color:var(--ce-accent,#2563eb)}
.ce-qp-icon{width:18px;text-align:center;color:var(--ce-gutter-fg,#888)}
.ce-qp-label{flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ce-qp-detail{color:var(--ce-gutter-fg,#999);font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:45%}
.ce-qp-item kbd{font:11px system-ui,sans-serif;color:var(--ce-gutter-fg,#888);border:1px solid var(--ce-panel-border,rgba(0,0,0,.12));border-radius:4px;padding:0 4px}
.ce-bottom{position:absolute;z-index:20;left:0;right:0;bottom:0;height:34%;min-height:90px;display:flex;flex-direction:column;
 background:var(--ce-panel-bg,#fff);border-top:1px solid var(--ce-panel-border,rgba(0,0,0,.1));font:13px/1.35 system-ui,-apple-system,"Segoe UI",sans-serif;color:var(--ce-fg,#222)}
.ce-bottom[hidden]{display:none}
.ce-anim-full .ce-bottom{animation:ce-up .18s var(--ce-ease)}
@keyframes ce-up{from{transform:translateY(20px);opacity:0}}
.ce-bottom-head{display:flex;justify-content:space-between;align-items:center;padding:4px 10px;font-weight:600;font-size:12px;text-transform:uppercase;letter-spacing:.04em;color:var(--ce-gutter-fg,#777)}
.ce-bottom-head button{border:0;background:transparent;color:inherit;cursor:pointer;font-size:13px;border-radius:6px;padding:2px 6px}
.ce-bottom-head button:hover{background:var(--ce-panel-hover,rgba(0,0,0,.06))}
.ce-bottom-list{flex:1;overflow:auto;outline:none;padding:0 4px 4px}
.ce-bottom-item{display:flex;gap:8px;align-items:baseline;padding:3px 8px;border-radius:6px;cursor:pointer}
.ce-bottom-item[aria-selected=true]{background:var(--ce-accent-soft,rgba(37,99,235,.12))}
.ce-bottom-label{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ce-bottom-detail{color:var(--ce-gutter-fg,#999);font:12px var(--ce-font,Consolas,monospace);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:50%}
.ce-bottom-where{color:var(--ce-gutter-fg,#999);font:12px var(--ce-font,Consolas,monospace)}
.ce-bottom-icon{width:14px;text-align:center}
.ce-sev-1 .ce-bottom-icon{color:#e11d48} .ce-sev-2 .ce-bottom-icon{color:#d97706} .ce-sev-3 .ce-bottom-icon,.ce-sev-4 .ce-bottom-icon{color:#2563eb}
.ce-bottom-empty{padding:8px 10px;color:var(--ce-gutter-fg,#999)}
.ce-has-bottom .ce-scroller,.ce-has-bottom .ce-gutter{margin-bottom:var(--ce-bottom-h,0px)}
.ce-rename{position:absolute;z-index:30;display:flex;align-items:center;gap:8px;padding:2px;border-radius:8px;background:var(--ce-panel-bg,#fff);
 box-shadow:0 8px 24px rgba(0,0,0,.22),0 0 0 2px var(--ce-accent,#2563eb)}
.ce-rename input{font:var(--ce-font-size,14px) var(--ce-font,Consolas,monospace);border:0;outline:none;padding:2px 6px;min-width:160px;background:transparent;color:var(--ce-fg,#222)}
.ce-rename span{font:11px system-ui,sans-serif;color:var(--ce-gutter-fg,#999);padding-right:8px}
.ce-crumbs{position:absolute;z-index:4;left:0;right:0;top:0;height:24px;display:flex;align-items:center;gap:2px;padding:0 10px;overflow:hidden;white-space:nowrap;
 background:var(--ce-bg,#fff);border-bottom:1px solid var(--ce-panel-border,rgba(0,0,0,.06));font:12px system-ui,-apple-system,"Segoe UI",sans-serif;color:var(--ce-gutter-fg,#777)}
.ce-crumbs[hidden]{display:none}
.ce-crumbs button{border:0;background:transparent;color:inherit;font:inherit;cursor:pointer;padding:1px 4px;border-radius:5px}
.ce-crumbs button:hover{background:var(--ce-panel-hover,rgba(0,0,0,.06));color:var(--ce-fg,#222)}
.ce-crumbs button:last-child{color:var(--ce-fg,#222)}
.ce-crumbs .ce-sep{opacity:.5}
.ce-has-crumbs .ce-scroller,.ce-has-crumbs .ce-gutter{margin-top:24px}
.ce-bulb{position:absolute;z-index:3;width:16px;height:16px;display:flex;align-items:center;justify-content:center;cursor:pointer;font-size:12px;border-radius:4px}
.ce-bulb:hover{background:var(--ce-panel-hover,rgba(0,0,0,.08))}
.ce-bulb[hidden]{display:none}
.ce-anim-full .ce-bulb{animation:ce-pop .2s var(--ce-ease)}
.ce-ln.ce-ln-1::before,.ce-ln.ce-ln-2::before{content:"";position:absolute;left:-8px;top:50%;width:6px;height:6px;margin-top:-3px;border-radius:50%}
.ce-ln.ce-ln-1{color:#e11d48} .ce-ln.ce-ln-1::before{background:#e11d48}
.ce-ln.ce-ln-2{color:#d97706} .ce-ln.ce-ln-2::before{background:#d97706}
.ce-dochl{background:var(--ce-dochl,rgba(100,116,139,.18));border-radius:2px}
.ce-dochl-w{background:var(--ce-dochl-w,rgba(234,88,12,.18));border-radius:2px}
.ce-inlay::after{content:attr(data-label);position:absolute;left:2px;right:2px;top:3px;bottom:3px;display:flex;align-items:center;justify-content:center;
 border-radius:4px;background:var(--ce-inlay-bg,rgba(100,116,139,.12));color:var(--ce-inlay-fg,#64748b);font-size:.82em;white-space:pre;overflow:hidden}
.ce-lens::after{content:attr(data-label);position:absolute;left:10px;right:0;top:0;bottom:0;display:flex;align-items:center;color:var(--ce-gutter-fg,#999);
 font:11px system-ui,sans-serif;white-space:pre;cursor:pointer}
.ce-inline-value::after{content:attr(data-label);position:absolute;left:12px;right:0;top:0;bottom:0;display:flex;align-items:center;white-space:pre;
 font-style:italic;color:var(--ce-inline-value,#94a3b8);opacity:.85;font-size:.92em}
.ce-lens:hover::after{color:var(--ce-accent,#2563eb);text-decoration:underline}
`;
