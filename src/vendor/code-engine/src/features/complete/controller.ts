// Completion popup and snippet sessions.
//
// Completion: opens while typing a word (or on Ctrl+Space / a trigger
// character), asks every source (sync or async), fuzzy-filters and ranks the
// items, and inserts the chosen one. Snippet sessions: after inserting a
// snippet, Tab / Shift+Tab move between its placeholders; placeholders with
// the same number are edited together (multi-cursor); Escape or leaving the
// snippet ends the session.
import { tokenSource } from '../design-tokens.ts';
import { fuzzyMatch } from './fuzzy.ts';
import { parseSnippet } from './snippet.ts';
import { builtInSources } from './sources.ts';
import { mapPos } from '../../state/changes.ts';
import { rFrom, rTo } from '../../state/selection.ts';
import type { Editor } from '../../editor.ts';
import type { Change } from '../../state/changes.ts';
import type { CompletionItem as Item, CompletionSource as Source } from './sources.ts';
import type { TabStop } from './snippet.ts';
import { liveSheet, setHtml } from '../../march-csp.ts';

/** The editor's 'change' event. */
export type ChangeEvent = { changes: Change[]; kind: string };

export type Ranked = { item: Item; score: number; positions: number[]; source: string };

const globalSources: Source[] = [];
/** Adds a source for every editor (e.g. an LSP adapter, March's component list). */
export function registerCompletionSource(s: Source) { globalSources.push(s); }

const KIND_ICON: Record<string, string> = {
  keyword: 'K', word: 'ab', snippet: '{}', function: 'ƒ', method: 'ƒ', property: 'P', variable: 'x', class: 'C',
  component: '<>', module: 'M', value: 'v', color: '■', unit: 'u', text: 'T',
};
const KIND_BOOST: Record<string, number> = { snippet: 0.6, keyword: 0.4, property: 0.5, component: 0.7, function: 0.5 };

let cssInjected = false;

export class CompletionController {
  ed: Editor;
  open: boolean;
  items: Ranked[];
  selected: number;
  /** start of the word being completed */
  from: number;
  explicit: boolean;
  abort: AbortController | null;
  version: number;
  el: HTMLDivElement;
  list: HTMLDivElement;
  docEl: HTMLDivElement;
  snippet: { stops: TabStop[]; at: number } | null;
  lastResults?: Map<string, Item[]>;
  lastPrefix?: string;
  inserting?: boolean;
  moving?: boolean;
  constructor(ed: Editor) {
    this.ed = ed;
    if (!cssInjected) { cssInjected = true; liveSheet(COMPLETE_CSS); }
    this.open = false;
    this.items = [];
    this.selected = 0;
    this.from = 0;
    this.explicit = false;
    this.abort = null;
    this.version = 0;
    this.el = document.createElement('div');
    this.el.className = 'ce-complete';
    this.el.hidden = true;
    this.el.setAttribute('role', 'listbox');
    this.el.id = 'ce-complete-' + Math.random().toString(36).slice(2, 8);
    this.list = document.createElement('div');
    this.list.className = 'ce-complete-list';
    this.docEl = document.createElement('div');
    this.docEl.className = 'ce-complete-doc';
    this.el.append(this.list, this.docEl);
    ed.host.append(this.el);
    this.el.addEventListener('mousedown', (e) => {
      e.preventDefault(); // keep focus in the editor
      const row = (e.target as HTMLElement).closest<HTMLElement>('.ce-complete-item');
      if (row) { this.selected = Number(row.dataset.i); this.accept(); }
    });
    this.snippet = null;
    ed.keyInterceptors.push((e) => this.onKey(e));
    ed.on('typed', (text: string) => this.onTyped(text));
    ed.on('change', (c: ChangeEvent) => this.onChange(c));
    ed.on('selection', () => this.onSelection());
    ed.on('blur', () => setTimeout(() => { if (!ed.focused) this.close(); }, 120));
    ed.els.scroller.addEventListener('scroll', () => { if (this.open) this.place(); });
    // Snippet placeholders are drawn as boxes.
    ed.decorationSources.push((_ed, visible, out) => {
      const s = this.snippet;
      if (!s) return;
      s.stops.forEach((stop, i) => {
        if (stop.index === 0) return;
        for (const r of stop.ranges) for (const v of visible) ed.rowRects(v, r.from, Math.max(r.to, r.from + 1), i === s.at ? 'ce-snip ce-snip-on' : 'ce-snip', out);
      });
    });
  }

  get sources() {
    const o = this.ed.options;
    return [...(o.completionBuiltIns ? builtInSources : []), ...(o.designTokens ? [tokenSource] : []), ...globalSources, ...(o.completionSources ?? [])];
  }
  /** Word characters before the caret (CSS also allows "-"). */
  prefix() {
    const ed = this.ed, m = ed.mainRange, line = ed.doc.lineAt(m.head), ls = ed.doc.lineStart(line);
    const before = ed.doc.line(line).slice(0, m.head - ls);
    const re = ed.lang.name === 'css' ? /[\p{L}\p{N}_$-]+$/u : /[\p{L}\p{N}_$]+$/u;
    const w = re.exec(before)?.[0] ?? '';
    return { text: w, from: m.head - w.length, line, col: m.head - ls, lineText: ed.doc.line(line), pos: m.head };
  }

  /** 'string' or 'comment' when the caret is inside such a token. */
  inProse(): 'string' | 'comment' | null {
    const ed = this.ed, m = ed.mainRange, line = ed.doc.lineAt(m.head), col = m.head - ed.doc.lineStart(line);
    const t = ed.hl.tokens(line).tokens.find((x) => x.from < col && col <= x.to);
    return t?.c === 's' ? 'string' : t?.c === 'c' ? 'comment' : null;
  }

  /* ------------------------------------------------------------ triggers */

  onTyped(text: string) {
    const o = this.ed.options;
    if (!o.completion || this.ed.input.composition) return;
    const trigger = this.sources.some((s) => s.triggerCharacters?.includes(text)) ? text : null;
    if (/^[\p{L}\p{N}_$-]$/u.test(text) || trigger) {
      if (!this.open && !o.completeOnType && !trigger) return;
      // Prose inside a string or comment is not code: no suggestions popping up while writing it.
      // In a string only sources that know its possible values are asked (literal types from the
      // language server, from the first letter); they stay quiet when there are none.
      // Ctrl+Space still asks everyone.
      const prose = o.quietInStrings ? this.inProse() : null;
      if (prose === 'comment' && !trigger) { if (this.open) this.close(); return; }
      if (!this.open && !trigger && prose !== 'string' && this.prefix().text.length < 2) return;
      this.trigger(false, trigger, prose === 'string');
    } else if (this.open) this.close();
  }
  /** @param inString only sources that know string values */
  trigger(explicit: boolean, triggerCharacter: string | null = null, inString = false) {
    const ed = this.ed;
    if (!ed.options.completion || ed.sel.ranges.some((r) => r.anchor !== r.head)) return false;
    const p = this.prefix();
    this.explicit = explicit || this.explicit && this.open;
    this.from = p.from;
    const version = ++this.version;
    this.abort?.abort();
    this.abort = new AbortController();
    const ctx = { editor: ed, pos: p.pos, line: p.line, col: p.col, lineText: p.lineText, prefix: p.text, explicit, triggerCharacter, signal: this.abort.signal };
    const results = new Map<string, Item[]>();
    let pending = 0;
    const refresh = () => { if (version === this.version) this.rank(p.text, results, pending); };
    // A trigger character ("<", ".") right before the caret asks only the sources tied to it.
    let sources = triggerCharacter && !p.text ? this.sources.filter((s) => s.triggerCharacters?.includes(triggerCharacter)) : this.sources;
    if (inString && !explicit) sources = sources.filter((s) => s.inStrings);
    for (const s of sources) {
      let r: ReturnType<Source['complete']>;
      try { r = s.complete(ctx); } catch (e) { console.error(e); continue; }
      if (r && typeof (r as Partial<Promise<Item[]>>).then === 'function') {
        pending++;
        (r as Promise<Item[]>).then((items) => { pending--; results.set(s.id, items ?? []); refresh(); }, () => { pending--; });
      } else results.set(s.id, (r as Item[] | null) ?? []);
    }
    refresh();
    return true;
  }
  /** Filters and ranks; opens, updates or closes the popup.
   * @param pending async sources still answering */
  rank(prefix: string, results: Map<string, Item[]>, pending = 0) {
    const out: Ranked[] = [];
    /** label → its place in out: one item per label, the best scored (a component library's
     * "type" prop over the language's "type" keyword) */
    const seen = new Map<string, number>();
    for (const [source, items] of results) {
      for (const item of items) {
        // The word being typed itself is no suggestion; a keyword or snippet with that name is.
        if (item.label === prefix && (item.kind ?? 'word') === 'word') continue;
        const m = fuzzyMatch(prefix, item.filterText ?? item.label);
        if (!m) continue;
        const r = { item, source, positions: m.positions, score: m.score + (item.boost ?? 0) + (KIND_BOOST[item.kind ?? ''] ?? 0) };
        const at = seen.get(item.label);
        if (at === undefined) { seen.set(item.label, out.length); out.push(r); }
        else if (r.score > out[at].score) out[at] = r;
      }
    }
    out.sort((a, b) => b.score - a.score || a.item.label.localeCompare(b.item.label));
    this.items = out.slice(0, 200);
    this.lastResults = results;
    this.lastPrefix = prefix;
    // No match yet: hide, but keep waiting for slower sources ("fde" → FormDataEvent comes from the server).
    if (!this.items.length) { if (this.explicit) this.show(true); else this.close(pending > 0); return; }
    this.selected = 0;
    this.show(false);
  }

  /* ------------------------------------------------------------ popup */

  show(empty: boolean) {
    const ed = this.ed, p = ed.phrases;
    this.open = true;
    this.el.hidden = false;
    this.list.replaceChildren();
    if (empty) {
      const e = document.createElement('div');
      e.className = 'ce-complete-empty';
      e.textContent = p.noSuggestions;
      this.list.append(e);
    }
    this.items.forEach((r, i) => {
      const row = document.createElement('div');
      row.className = 'ce-complete-item';
      row.dataset.i = String(i);
      row.id = this.el.id + '-' + i;
      row.setAttribute('role', 'option');
      const icon = document.createElement('span');
      icon.className = 'ce-ci ce-ci-' + (r.item.kind ?? 'text');
      icon.textContent = KIND_ICON[r.item.kind ?? 'text'] ?? '·';
      if (r.item.swatch) { icon.textContent = '■'; icon.style.color = r.item.swatch; } else icon.style.color = '';
      icon.title = p['kind_' + (r.item.kind ?? 'text')] ?? r.item.kind ?? '';
      const label = document.createElement('span');
      label.className = 'ce-cl';
      const set = new Set(r.positions);
      let html = '';
      for (let k = 0; k < r.item.label.length; k++) {
        const ch = r.item.label[k].replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c] ?? c);
        html += set.has(k) ? `<b>${ch}</b>` : ch;
      }
      setHtml(label, html);
      const detail = document.createElement('span');
      detail.className = 'ce-cd';
      detail.textContent = r.item.detail ?? '';
      row.append(icon, label, detail);
      this.list.append(row);
    });
    ed.els.input.setAttribute('aria-expanded', 'true');
    ed.els.input.setAttribute('aria-controls', this.el.id);
    this.select(this.selected);
    this.place();
  }
  /** Below the start of the word, or above when there is no room. */
  place() {
    const ed = this.ed;
    const c = ed.layout.coordsAt(this.from, 1), o = ed.els.layer.getBoundingClientRect(), hr = ed.host.getBoundingClientRect();
    const el = this.el;
    let left = o.left + c.x - hr.left - 26, top = o.top + c.y + c.h - hr.top + 2;
    const h = el.offsetHeight, w = el.offsetWidth;
    if (top + h > hr.height && o.top + c.y - hr.top - h - 2 > 0) top = o.top + c.y - hr.top - h - 2;
    left = Math.max(2, Math.min(left, hr.width - w - 4));
    el.style.left = left + 'px';
    el.style.top = top + 'px';
  }
  select(i: number) {
    if (!this.items.length) { this.docEl.hidden = true; return; }
    this.selected = (i + this.items.length) % this.items.length;
    const rows = this.list.children;
    for (let k = 0; k < rows.length; k++) rows[k].setAttribute('aria-selected', String(k === this.selected));
    const row = rows[this.selected] as HTMLElement;
    row?.scrollIntoView({ block: 'nearest' });
    this.ed.els.input.setAttribute('aria-activedescendant', row?.id ?? '');
    const it = this.items[this.selected].item;
    this.docEl.hidden = !it.doc;
    this.docEl.textContent = it.doc ?? '';
    this.ed.announce(it.label + (it.detail ? ', ' + it.detail : ''));
  }
  /** @param keepRequests hide only; let pending source requests finish */
  close(keepRequests = false) {
    if (!this.open) return;
    this.open = false;
    this.explicit = false;
    // Answers still on their way must not open the list again (keepRequests: they may).
    if (!keepRequests) { this.abort?.abort(); this.version++; }
    this.el.hidden = true;
    this.ed.els.input.setAttribute('aria-expanded', 'false');
    this.ed.els.input.removeAttribute('aria-activedescendant');
  }
  /** Inserts the selected item at every caret that has the same word before it. */
  accept() {
    const ed = this.ed, r = this.items[this.selected];
    if (!r) { this.close(); return; }
    const it = r.item;
    const p = this.prefix();
    const len = p.text.length;
    this.close();
    const single = ed.sel.ranges.length === 1;
    if (it.snippet && ed.options.snippets && single) { this.insertSnippet(it.snippet, p.from, p.pos); return; }
    const text = it.insert ?? (it.snippet ? parseSnippet(it.snippet).text : it.label);
    ed.changeByRange((range) => {
      const from = range.head - len;
      const ok = ed.doc.slice(from, range.head) === p.text;
      const a = ok ? from : range.head;
      return { changes: [{ from: a, to: range.head, insert: text }], range: { anchor: a + text.length, head: a + text.length } };
    }, 'complete');
    ed.history.close();
  }

  /* ------------------------------------------------------------ snippets */

  insertSnippet(body: string, from: number, to: number) {
    const ed = this.ed;
    const line = ed.doc.lineAt(from);
    const indent = /^[ \t]*/.exec(ed.doc.line(line))?.[0] ?? '';
    const unit = ed.options.insertSpaces ? ' '.repeat(ed.options.tabSize) : '\t';
    const s = parseSnippet(body, indent, unit);
    this.snippet = { stops: s.stops.map((st) => ({ index: st.index, ranges: st.ranges.map((x) => ({ from: from + x.from, to: from + x.to })) })), at: -1 };
    this.inserting = true;
    this.moving = true; // the insertion's own selection event must not end the session
    ed.dispatch({ changes: [{ from, to, insert: s.text }], selection: { ranges: [{ anchor: from + s.text.length, head: from + s.text.length }] }, kind: 'snippet' });
    this.inserting = false;
    this.moving = false;
    ed.history.close();
    this.goto(0);
  }
  /** Selects the placeholders of stop i (all of them: mirrors become carets). */
  goto(i: number) {
    const s = this.snippet, ed = this.ed;
    if (!s) return;
    if (i < 0) i = 0;
    s.at = i;
    const stop = s.stops[i];
    if (!stop) { this.endSnippet(); return; }
    this.moving = true;
    ed.setSelection(stop.ranges.map((r) => ({ anchor: r.from, head: r.to })), 0);
    this.moving = false;
    if (stop.index === 0) this.endSnippet();
  }
  endSnippet() { if (this.snippet) { this.snippet = null; this.ed.render(); } }

  /* ------------------------------------------------------------ events */

  onChange(c: ChangeEvent) {
    const s = this.snippet;
    if (s && !this.inserting) {
      if (!c.changes?.length) { this.endSnippet(); }
      else {
        // Placeholders grow with typing inside them; they end where they ended.
        for (const stop of s.stops) for (const r of stop.ranges) {
          r.from = mapPos(r.from, c.changes, -1);
          r.to = mapPos(r.to, c.changes, 1);
        }
      }
    }
    if (this.open && c.kind !== 'complete' && c.kind !== 'input' && c.kind !== 'delete') this.close();
    if (this.open && c.kind === 'delete') {
      const p = this.prefix();
      if (!p.text && !this.explicit) this.close(); else this.trigger(this.explicit, null, !!this.ed.options.quietInStrings && this.inProse() === 'string');
    }
  }
  onSelection() {
    const ed = this.ed;
    if (this.open) {
      const m = ed.mainRange;
      if (m.anchor !== m.head || m.head < this.from || ed.doc.lineAt(m.head) !== ed.doc.lineAt(this.from)) this.close();
    }
    // Leaving every placeholder ends the snippet session.
    const s = this.snippet;
    if (s && !this.moving) {
      const inside = ed.sel.ranges.every((r) => s.stops.some((st) => st.ranges.some((x) => rFrom(r) >= x.from && rTo(r) <= x.to)));
      if (!inside) this.endSnippet();
    }
  }
  /** Keys while the popup is open or a snippet is active. */
  onKey(e: KeyboardEvent) {
    const ed = this.ed;
    if (this.open && !e.altKey && !e.ctrlKey && !e.metaKey) {
      const page = 8;
      switch (e.key) {
        case 'ArrowDown': this.select(this.selected + 1); return true;
        case 'ArrowUp': this.select(this.selected - 1); return true;
        case 'PageDown': this.select(Math.min(this.items.length - 1, this.selected + page)); return true;
        case 'PageUp': this.select(Math.max(0, this.selected - page)); return true;
        case 'Enter': case 'Tab': if (this.items.length) { this.accept(); return true; } this.close(); return false;
        case 'Escape': this.close(); return true;
      }
    }
    if (this.snippet && e.key === 'Tab' && !e.ctrlKey && !e.altKey && !e.metaKey) {
      this.goto(this.snippet.at + (e.shiftKey ? -1 : 1));
      return true;
    }
    if (this.snippet && e.key === 'Escape') { this.endSnippet(); return false; }
    return false;
  }

  dispose() { this.close(); this.el.remove(); this.abort?.abort(); }
}

export const COMPLETE_CSS = `
.ce-complete{position:absolute;z-index:25;display:flex;align-items:flex-start;gap:6px;max-width:min(640px,calc(100% - 8px))}
.ce-complete[hidden]{display:none}
.ce-complete-list{min-width:220px;max-width:380px;max-height:228px;overflow:auto;padding:4px;border-radius:10px;background:var(--ce-panel-bg,#fff);
 box-shadow:0 10px 30px rgba(0,0,0,.2),0 0 0 1px var(--ce-panel-border,rgba(0,0,0,.08));font:13px/1.2 var(--ce-font,Consolas,monospace)}
.ce-anim-full .ce-complete-list,.ce-anim-subtle .ce-complete-list{animation:ce-vpop .12s var(--ce-ease)}
.ce-complete-item{display:flex;align-items:center;gap:8px;padding:3px 8px;border-radius:6px;cursor:pointer;white-space:nowrap}
.ce-complete-item[aria-selected=true]{background:var(--ce-accent-soft,rgba(37,99,235,.14))}
.ce-complete-item b{color:var(--ce-accent,#2563eb);font-weight:700}
.ce-ci{flex:none;width:20px;height:18px;border-radius:5px;display:inline-flex;align-items:center;justify-content:center;font:600 10px system-ui,sans-serif;
 background:var(--ce-panel-hover,rgba(0,0,0,.06));color:var(--ce-gutter-fg,#777)}
.ce-ci-keyword{color:var(--ce-keyword,#a626a4)} .ce-ci-snippet{color:var(--ce-tag,#c0392b)} .ce-ci-property{color:var(--ce-prop,#3b6cb4)}
.ce-ci-function,.ce-ci-method{color:var(--ce-func,#2c5fd6)} .ce-ci-component,.ce-ci-class{color:var(--ce-type,#0f7c8c)}
.ce-cl{flex:1;overflow:hidden;text-overflow:ellipsis}
.ce-cd{color:var(--ce-gutter-fg,#999);font-size:11px;overflow:hidden;text-overflow:ellipsis;max-width:160px}
.ce-complete-empty{padding:6px 10px;color:var(--ce-gutter-fg,#999);font:12px system-ui,sans-serif}
.ce-complete-doc{max-width:260px;max-height:228px;overflow:auto;white-space:pre-wrap;padding:8px 10px;border-radius:10px;background:var(--ce-panel-bg,#fff);
 box-shadow:0 10px 30px rgba(0,0,0,.2),0 0 0 1px var(--ce-panel-border,rgba(0,0,0,.08));font:12px/1.4 var(--ce-font,Consolas,monospace);color:var(--ce-fg,#333)}
.ce-complete-doc[hidden]{display:none}
.ce-snip{box-shadow:inset 0 0 0 1px var(--ce-snip,rgba(37,99,235,.35));border-radius:3px}
.ce-snip-on{background:var(--ce-snip-on,rgba(37,99,235,.10));box-shadow:inset 0 0 0 1px var(--ce-accent,#2563eb)}
`;
