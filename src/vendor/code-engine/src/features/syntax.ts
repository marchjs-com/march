// The syntax tree (src/lang/js-tree.js) for an editor: parsed when the browser is idle after a
// change (never while typing), kept until the text changes, re-read only for the pieces that
// changed. Used by folding (case clauses, multi-line statements), smart selection (statement,
// function, class) and the outline (Ctrl+Shift+O without a language server, and F1 › "Yapı").
import { JsTree, nodesAround, outline, walk } from '../lang/js-tree.ts';
import { PARSERS } from '../lang/trees.ts';
import { quickPick } from '../view/panels.ts';
import type { Editor } from '../editor.ts';
import type { Node } from '../lang/js-tree.ts';
import type { SyntaxError } from '../lang/trees.ts';
import type { FoldRange } from './folding.ts';

const LANGS = new Set(['javascript', 'typescript', 'jsx', 'tsx']);

export type OutlineItem = { type: string; name: string; from: number; to: number; depth: number };

export class Syntax {
  ed: Editor;
  parser: JsTree = new JsTree();
  /** tree of the current text */
  current: Node | null = null;
  /** syntax errors of the current text (languages with a parser in trees.js) */
  errors: SyntaxError[] = [];
  /** nodes by the line they start on (folding asks per line) */
  byLine: Map<number, Node[]> | null = null;
  version = 0;
  idle = 0;
  lastMs = 0;
  off: () => void;
  constructor(ed: Editor) {
    this.ed = ed;
    this.off = ed.on('change', () => { this.current = null; this.byLine = null; this.version++; this.schedule(); });
    this.schedule();
  }
  dispose() { this.off(); cancel(this.idle); }
  get active() { const o = this.ed.options, l = this.ed.lang.name; return o.syntaxTree && (LANGS.has(l) || l in PARSERS) && this.ed.doc.length <= o.syntaxTreeMaxSize; }
  schedule() {
    cancel(this.idle);
    if (!this.active) return;
    this.idle = later(() => {
      if (this.current || !this.active) return;
      this.ensure();
      // Folding arrows that may now exist: draw again.
      this.ed.folds.rangeCache.clear();
      this.ed.render();
    });
  }
  /** The tree now (parsed here if it is out of date). */
  ensure(): Node | null {
    if (!this.active) return null;
    if (!this.current) {
      const t0 = performance.now();
      const own = PARSERS[this.ed.lang.name];
      if (own) { const r = own(this.ed.doc.text()); this.current = r.tree; this.errors = r.errors; }
      else { this.current = this.parser.tree(this.ed.doc.text()); this.errors = []; }
      this.lastMs = performance.now() - t0;
      this.byLine = null;
    }
    return this.current;
  }
  /** Nodes starting on a line, only if the tree is ready (folding must not parse). */
  startingAt(line: number): Node[] {
    if (!this.current) return [];
    if (!this.byLine) {
      const m = new Map<number, Node[]>();
      const doc = this.ed.doc;
      walk(this.current, (n) => {
        if (n.type === 'program') return;
        const l = doc.lineAt(Math.min(n.from, doc.length));
        let a = m.get(l);
        if (!a) m.set(l, (a = []));
        a.push(n);
      });
      this.byLine = m;
    }
    return this.byLine.get(line) ?? [];
  }
  /**
   * A fold by structure that brackets do not give: a case clause, or a statement that goes on over
   * lines without an open bracket (a promise chain, a long condition).
   */
  foldAt(line: number): FoldRange | null {
    if (!this.ed.options.syntaxFolding) return null;
    const doc = this.ed.doc;
    for (const n of this.startingAt(line)) {
      if (n.type !== 'case' && n.type !== 'statement') continue;
      const end = doc.lineAt(Math.min(n.to, doc.length));
      if (end > line) return { start: line, end, label: '⋯', kind: 'block' };
    }
    return null;
  }
  /** Spans of the nodes around [from, to), for smart selection. */
  spansAround(from: number, to: number): [number, number][] {
    const t = this.ensure();
    if (!t) return [];
    return nodesAround(t, from, to).filter((n) => n.type !== 'program').map((n): [number, number] => [n.from, n.to]);
  }
  /** The outline as a pick list. */
  showOutline() {
    const ed = this.ed, t = this.ensure();
    if (!t) { ed.toast(ed.phrases.syntaxNone); return false; }
    const items = outlineOf(t, this.ed.lang.name, this.ed.doc.text());
    if (!items.length) { ed.toast(ed.phrases.syntaxNoOutline); return false; }
    const icon: Record<string, string> = { function: 'ƒ', method: 'm', class: 'C' };
    quickPick(ed, {
      placeholder: ed.phrases.syntaxOutline.replace('{n}', String(items.length)),
      items: items.map((o) => ({
        label: '  '.repeat(o.depth) + o.name, icon: icon[o.type] ?? '·', hint: String(ed.doc.lineAt(o.from) + 1), filterText: o.name,
        run: () => { const p = ed.doc.lineStart(ed.doc.lineAt(o.from)); ed.setSelection([{ anchor: p, head: p }], 0, { scroll: 'center', kind: 'reveal' }); ed.flashLine(ed.doc.lineAt(o.from)); },
      })),
    });
    return true;
  }
}

/**
 * The outline of a tree: functions and classes, and per language what names a part of the file
 * (CSS rules and at-rules, JSON keys of the first two levels, Markdown sections, HTML elements with an id).
 */
function outlineOf(root: Node, lang: string, text: string): OutlineItem[] {
  if (lang === 'javascript' || lang === 'python' || LANGS.has(lang)) return outline(root);
  const out: OutlineItem[] = [];
  const visit = (n: Node, depth: number): void => {
    let named = '';
    if (lang === 'css' && (n.type === 'rule' || n.type === 'at-rule')) named = n.name ?? '';
    else if (lang === 'json' && n.type === 'property' && depth < 2) named = n.name ?? '';
    else if (lang === 'markdown' && n.type === 'section') named = n.name ?? '';
    else if (lang === 'html' && n.type === 'element') { const id = n.children.find((c) => c.type === 'attribute' && c.name === 'id'); if (id || /^(?:h[1-6]|section|article|nav|header|footer|main|form)$/.test(n.name ?? '')) named = n.name + (id ? '#' + text.slice(id.from, id.to).replace(/^id\s*=\s*["']?|["']$/g, '') : ''); }
    if (named) out.push({ type: n.type, name: named, from: n.from, to: n.to, depth });
    for (const c of n.children) visit(c, depth + (named ? 1 : 0));
  };
  visit(root, 0);
  return out;
}

function later(fn: () => void): number { return typeof requestIdleCallback === 'function' ? requestIdleCallback(fn, { timeout: 1500 }) : setTimeout(fn, 200); }
function cancel(id: number): void { if (!id) return; if (typeof cancelIdleCallback === 'function') cancelIdleCallback(id); else clearTimeout(id); }
