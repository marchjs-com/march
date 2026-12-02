// The editor's own context menu (right click, Shift+F10 or the Menu key): language server actions
// when there is a server, clipboard, comment / format / fold, breakpoint and bookmark, and the
// command palette, each with its shortcut. Shift+right click still opens the browser's menu.
// Apps add their own entries with the contextMenuItems option.
import { commandLabel, bindingOf } from '../commands.ts';
import { shortcutHint } from './keyboard-help.ts';
import type { Editor } from '../editor.ts';

/** Either a command name (label and shortcut come from it) or label + run. */
export type MenuItem = { label?: string, command?: string, run?: () => void, enabled?: boolean, key?: string, separator?: boolean };

export class ContextMenu {
  ed: Editor;
  el: HTMLDivElement;
  rows: { item: MenuItem, el: HTMLElement }[] = [];
  active = -1;
  outside: (e: MouseEvent) => void;
  constructor(ed: Editor) {
    this.ed = ed;
    this.el = document.createElement('div');
    this.el.className = 'ce-menu';
    this.el.setAttribute('role', 'menu');
    this.el.hidden = true;
    this.el.tabIndex = -1;
    ed.host.append(this.el);
    this.el.addEventListener('keydown', (e) => this.onKey(e));
    this.el.addEventListener('mousedown', (e) => e.preventDefault());
    this.outside = (e: MouseEvent) => { if (!this.el.contains(e.target as Node)) this.close(false); };
    this.el.addEventListener('focusout', () => setTimeout(() => { if (!this.el.contains(document.activeElement)) this.close(false); }, 0));
  }
  dispose() { this.close(false); this.el.remove(); }
  get open() { return !this.el.hidden; }

  /** The entries for the current place. */
  items(): MenuItem[] {
    const ed = this.ed, ro = ed.options.readOnly, hasSel = ed.sel.ranges.some((r) => r.anchor !== r.head);
    const lsp = ed.lsp?.state === 'ready' && ed.lsp.langName === ed.lang.name ? ed.lsp : null;
    const out: MenuItem[] = [];
    if (lsp) {
      const c = lsp.capabilities;
      if (c.definitionProvider) out.push({ command: 'goToDefinition' }, { command: 'peekDefinition' });
      if (c.referencesProvider) out.push({ command: 'findReferences' });
      if (c.renameProvider && !ro) out.push({ command: 'rename' });
      if (c.codeActionProvider && !ro) out.push({ command: 'codeActions' });
      out.push({ separator: true });
    }
    out.push(
      { label: ed.phrases.menuCut, key: 'Ctrl+X', run: () => this.cut(), enabled: hasSel && !ro },
      { label: ed.phrases.menuCopy, key: 'Ctrl+C', run: () => this.copy(), enabled: hasSel },
      { label: ed.phrases.menuPaste, key: 'Ctrl+V', run: () => this.paste(), enabled: !ro },
      { command: 'selectAll' },
      { separator: true },
    );
    if (!ro) out.push({ command: 'toggleComment' }, { command: 'formatDocument' });
    if (ed.options.aiProvider) out.push({ command: 'aiExplain' }, ...(ro ? [] : [{ command: 'aiEdit' }]));
    if (!ro && ed.lint?.diagnostics.some((d) => d.fix && d.from <= ed.mainRange.head && ed.mainRange.head <= d.to)) out.push({ command: 'fixLintHere' });
    if (ed.options.folding) out.push({ label: ed.phrases.menuFold, run: () => ed.toggleFold(ed.doc.lineAt(ed.mainRange.head)) });
    if (ed.options.breakpoints) out.push({ command: 'toggleBreakpoint' }, { command: 'addConditionalBreakpoint' }, { command: 'addLogpoint' });
    if (ed.options.bookmarks) out.push({ command: 'toggleBookmark' });
    if (ed.options.notes) out.push({ command: 'addNote' });
    if (ed.options.reviewComments && !ro) out.push({ command: 'addReviewComment' });
    if (ed.guards?.notes.get(ed.doc, ed.doc.lineAt(ed.mainRange.head))?.length) out.push({ command: 'removeNote' });
    const extra = ed.options.contextMenuItems?.(ed) ?? [];
    if (extra.length) out.push({ separator: true }, ...extra);
    const fromPlugins = ed.plugins?.menuItems() ?? [];
    if (fromPlugins.length) out.push({ separator: true }, ...fromPlugins);
    out.push({ separator: true }, { command: 'commandPalette' });
    return out;
  }

  /** Opens at a point (client coordinates) or at the caret. */
  show(x?: number, y?: number) {
    const ed = this.ed;
    if (x === undefined || y === undefined) {
      const c = ed.layout.coordsAt(ed.mainRange.head, ed.mainRange.side), lr = ed.els.layer.getBoundingClientRect();
      x = lr.left + c.x; y = lr.top + c.y + c.h - ed.els.scroller.scrollTop;
    }
    this.el.replaceChildren();
    this.rows = [];
    let lastSep = true;
    for (const item of this.items()) {
      if (item.separator) { if (!lastSep) { const s = document.createElement('div'); s.className = 'ce-menu-sep'; this.el.append(s); lastSep = true; } continue; }
      const row = document.createElement('div');
      row.className = 'ce-menu-item';
      row.setAttribute('role', 'menuitem');
      const enabled = item.enabled ?? true;
      if (!enabled) row.setAttribute('aria-disabled', 'true');
      const label = document.createElement('span');
      label.textContent = item.label ?? commandLabel(ed, item.command as string);
      const key = document.createElement('kbd');
      key.textContent = item.key ?? (item.command ? bindingOf(ed, item.command) : '');
      row.append(label, key);
      const i = this.rows.length;
      row.addEventListener('mouseenter', () => this.select(i));
      row.addEventListener('click', () => this.run(i, true));
      this.el.append(row);
      this.rows.push({ item, el: row });
      lastSep = false;
    }
    if (lastSep) this.el.lastElementChild?.remove();
    this.el.hidden = false;
    // Inside the editor and the window.
    const hr = ed.host.getBoundingClientRect(), mw = this.el.offsetWidth, mh = this.el.offsetHeight;
    let left = x - hr.left, top = y - hr.top;
    if (x + mw > Math.min(window.innerWidth, hr.right)) left = Math.max(0, left - mw);
    if (y + mh > Math.min(window.innerHeight, hr.bottom)) top = Math.max(0, top - mh);
    this.el.style.left = left + 'px';
    this.el.style.top = top + 'px';
    this.active = -1;
    this.el.focus({ preventScroll: true });
    document.addEventListener('mousedown', this.outside, true);
  }
  select(i: number) {
    this.active = i;
    this.rows.forEach((r, k) => r.el.classList.toggle('ce-active', k === i));
  }
  /** `mouse`: chosen with the mouse: remind of the shortcut */
  run(i: number, mouse = false) {
    const r = this.rows[i];
    if (!r || r.el.getAttribute('aria-disabled') === 'true') return;
    this.close();
    if (r.item.run) r.item.run();
    else if (r.item.command) { this.ed.execCommand(r.item.command); if (mouse) shortcutHint(this.ed, r.item.command); }
  }
  onKey(e: KeyboardEvent) {
    const n = this.rows.length;
    const step = (d: number) => {
      for (let k = 1; k <= n; k++) { const i = (this.active + d * k + n * 2) % n; if (this.rows[i].el.getAttribute('aria-disabled') !== 'true') { this.select(i); return; } }
    };
    if (e.key === 'ArrowDown') step(1);
    else if (e.key === 'ArrowUp') step(-1);
    else if (e.key === 'Home') { this.active = -1; step(1); }
    else if (e.key === 'End') { this.active = 0; step(-1); }
    else if (e.key === 'Enter' || e.key === ' ') { if (this.active >= 0) this.run(this.active); }
    else if (e.key === 'Escape' || e.key === 'Tab') this.close();
    else return;
    e.preventDefault();
    e.stopPropagation();
  }
  close(focus = true) {
    if (this.el.hidden) return;
    this.el.hidden = true;
    document.removeEventListener('mousedown', this.outside, true);
    if (focus) this.ed.focus();
  }

  copy() {
    const t = this.ed.selectedText();
    navigator.clipboard?.writeText(t).catch(() => this.ed.toast(this.ed.phrases.clipboardBlocked, 'warn'));
  }
  cut() {
    const ed = this.ed, t = ed.selectedText();
    navigator.clipboard?.writeText(t).then(() => {
      ed.changeByRange((r) => ({ changes: [{ from: Math.min(r.anchor, r.head), to: Math.max(r.anchor, r.head), insert: '' }], range: { anchor: Math.min(r.anchor, r.head), head: Math.min(r.anchor, r.head) } }), 'cut');
    }, () => ed.toast(ed.phrases.clipboardBlocked, 'warn'));
  }
  /** Reads the clipboard (the browser may ask) and pastes through the normal paste path. */
  paste() {
    const ed = this.ed;
    if (!navigator.clipboard?.readText) { ed.toast(ed.phrases.clipboardBlocked, 'warn'); return; }
    navigator.clipboard.readText().then((text) => {
      const dt = new DataTransfer();
      dt.setData('text/plain', text);
      ed.els.input.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
    }, () => ed.toast(ed.phrases.clipboardBlocked, 'warn'));
  }
}

export const MENU_CSS = `
.ce-menu{position:absolute;z-index:40;min-width:220px;max-width:340px;padding:4px;border-radius:8px;outline:none;font-family:system-ui,sans-serif;font-size:13px;
 background:var(--ce-panel-bg,#fff);color:var(--ce-fg,#222);border:1px solid var(--ce-panel-border,rgba(0,0,0,.15));box-shadow:0 10px 30px rgba(0,0,0,.18)}
.ce-menu[hidden]{display:none}
.ce-anim-full .ce-menu{animation:ce-fade .12s ease}
.ce-menu-item{display:flex;align-items:center;gap:16px;padding:5px 10px;border-radius:5px;cursor:default;white-space:nowrap}
.ce-menu-item span{flex:1;overflow:hidden;text-overflow:ellipsis}
.ce-menu-item kbd{font:inherit;font-size:11px;opacity:.55}
.ce-menu-item.ce-active{background:var(--ce-accent,#2563eb);color:#fff}
.ce-menu-item.ce-active kbd{opacity:.85}
.ce-menu-item[aria-disabled=true]{opacity:.4}
.ce-menu-item[aria-disabled=true].ce-active{background:transparent;color:inherit}
.ce-menu-sep{height:1px;margin:4px 6px;background:var(--ce-panel-border,rgba(0,0,0,.1))}
`;
