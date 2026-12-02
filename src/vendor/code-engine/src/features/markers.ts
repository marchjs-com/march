// Line markers in the gutter's left column: breakpoints (F9 or a click), bookmarks (Ctrl+Alt+K,
// Ctrl+Alt+L / J to go through them) and the line a debugger has stopped on (setExecutionLine).
// They are anchored to the start of their line, so they move with it while the text changes.
// A breakpoint can carry a condition ("stop only when i > 10") or a log message ("logpoint": print
// "i = {i}" and go on); both show as a small label at the end of the line. Test results
// (✓ / ✗ at the end of a line) and line coverage (a green / red strip beside the text) come from
// a test runner through setTestResults / setCoverage.
import { LineMarks } from '../state/line-marks.ts';
import { renameBox } from '../view/panels.ts';
import type { Editor, VisibleRow } from '../editor.ts';
import type { Change } from '../state/changes.ts';
import type { Rect } from '../view/dom-renderer.ts';
import type { Widget } from './plugins.ts';

export type BreakpointInfo = { condition?: string, log?: string };
export type TestResult = { line: number, status: 'pass' | 'fail' | 'skip', message?: string, duration?: number };

export class LineMarkers {
  ed: Editor;
  breakpoints: LineMarks<BreakpointInfo> = new LineMarks();
  tests: LineMarks<TestResult> = new LineMarks();
  /** hits per line (0 = not run) */
  coverage: LineMarks<number> = new LineMarks();
  bookmarks: LineMarks<{ label?: string }> = new LineMarks();
  /** document offset of the line being executed */
  exec: number | null = null;
  changedLater: boolean;
  off: () => void;
  constructor(ed: Editor) {
    this.ed = ed;
    const offs = [
      ed.on('beforeChange', (ch: Change[]) => {
        const n = this.breakpoints.size;
        this.breakpoints.map(ch);
        this.bookmarks.map(ch);
        if (this.tests.size) this.tests.map(ch);
        if (this.coverage.size) this.coverage.map(ch);
        if (this.exec !== null) this.exec = null; // the text changed: the stop position is stale
        if (n) this.changedLater = true;
      }),
      ed.on('change', (c: { kind?: string }) => {
        if (c.kind === 'setValue') { this.breakpoints.clear(); this.bookmarks.clear(); this.tests.clear(); this.coverage.clear(); this.exec = null; }
        if (this.changedLater) { this.changedLater = false; this.dedupe(); ed.emit('breakpoints', this.breakpointLines()); }
      }),
    ];
    this.changedLater = false;
    this.off = () => offs.forEach((f) => f());
  }
  dispose() { this.off(); }

  /** Lines merged by an edit keep one marker each. */
  dedupe() {
    for (const m of [this.breakpoints, this.bookmarks]) {
      const seen = new Set(), doc = this.ed.doc;
      const items = m.items.filter((x) => { const l = doc.lineAt(Math.min(x.pos, doc.length)); if (seen.has(l)) return false; seen.add(l); return true; });
      if (items.length !== m.items.length) m.set(items);
    }
  }
  has(m: LineMarks<unknown>, line: number) { return !!m.get(this.ed.doc, line)?.length; }
  toggle(m: LineMarks<unknown>, line: number) {
    const doc = this.ed.doc;
    if (this.has(m, line)) m.set(m.items.filter((x) => doc.lineAt(Math.min(x.pos, doc.length)) !== line));
    else m.set(m.items.concat({ pos: doc.lineStart(line), assoc: 1, value: {} }));
  }

  toggleBreakpoint(line: number) {
    if (!this.ed.options.breakpoints) return false;
    this.toggle(this.breakpoints, line);
    this.ed.emit('breakpoints', this.breakpointLines());
    this.ed.announce(this.ed.phrases[this.has(this.breakpoints, line) ? 'breakpointSet' : 'breakpointCleared'].replace('{n}', String(line + 1)));
    this.ed.render();
    return true;
  }
  toggleBookmark(line: number) {
    if (!this.ed.options.bookmarks) return false;
    this.toggle(this.bookmarks, line);
    this.ed.announce(this.ed.phrases[this.has(this.bookmarks, line) ? 'bookmarkSet' : 'bookmarkCleared'].replace('{n}', String(line + 1)));
    this.ed.render();
    return true;
  }
  /**
   * Asks for a breakpoint's condition (kind 'condition') or log message (kind 'log') on a line.
   * An emptied box removes it (the breakpoint stays, as a plain one).
   */
  async editBreakpoint(line: number, kind: 'condition' | 'log') {
    const ed = this.ed, doc = ed.doc;
    if (!ed.options.breakpoints || line < 0 || line >= doc.lineCount) return false;
    const cur = this.breakpoints.get(doc, line)?.[0];
    const old = (kind === 'log' ? cur?.value.log : cur?.value.condition) ?? '';
    const text = await renameBox(ed, doc.lineEnd(line), old, {
      allowEmpty: !!old, label: ed.phrases[kind === 'log' ? 'bpLogLabel' : 'bpConditionLabel'], hint: ed.phrases[kind === 'log' ? 'bpLogHint' : 'bpConditionHint'],
    });
    if (text === null) return false;
    const now = this.breakpoints.get(ed.doc, line)?.[0];
    const value = { ...(now?.value ?? {}), [kind]: text || undefined };
    if (!text) delete value[kind];
    const rest = this.breakpoints.items.filter((x) => x !== now);
    this.breakpoints.set(rest.concat({ pos: ed.doc.lineStart(line), assoc: 1, value }));
    ed.layout.lineCache.clear();
    ed.render();
    ed.emit('breakpoints', this.breakpointLines());
    return true;
  }
  /** Breakpoints with their conditions and log messages, by line. */
  breakpointDetails(): (BreakpointInfo & { line: number })[] {
    const doc = this.ed.doc;
    return this.breakpoints.items.map((x) => ({ line: doc.lineAt(Math.min(x.pos, doc.length)), ...x.value })).sort((a, b) => a.line - b.line);
  }
  /** End-of-line label of a conditional breakpoint or a logpoint, and of a test result. */
  widgets(line: number, lineText: string) {
    const ed = this.ed, out: Widget[] = [];
    if (ed.options.breakpoints && this.breakpoints.size) {
      const v = this.breakpoints.get(ed.doc, line)?.[0]?.value;
      const label = v?.log ? '💬 ' + v.log : v?.condition ? '⏸ ' + v.condition : '';
      if (label) {
        const shown = label.length > 40 ? label.slice(0, 39) + '…' : label;
        out.push({ col: lineText.length, width: Math.ceil(ed.measurer.width(shown, '') * 0.82) + 18, cls: 'ce-bplabel' + (v?.log ? ' ce-bplog' : ''), data: { kind: 'bplabel', label: shown, line, log: !!v?.log }, title: label });
      }
    }
    if (ed.options.testResults && this.tests.size) {
      const t = this.tests.get(ed.doc, line)?.[0]?.value;
      if (t) {
        const p = ed.phrases;
        const label = (t.status === 'pass' ? '✓ ' + p.testPass : t.status === 'fail' ? '✗ ' + (t.message?.split('\n')[0] || p.testFail) : '○ ' + p.testSkip) + (t.duration !== undefined ? ' · ' + Math.round(t.duration) + ' ms' : '');
        const shown = label.length > 60 ? label.slice(0, 59) + '…' : label;
        out.push({ col: lineText.length, width: Math.ceil(ed.measurer.width(shown, '') * 0.82) + 18, cls: 'ce-test ce-test-' + t.status, data: { kind: 'test', label: shown, line }, title: t.message ?? label });
      }
    }
    return out;
  }
  setTestResults(list: TestResult[] | null) {
    const doc = this.ed.doc;
    if (list?.length) this.ed.a11y?.cue(list.some((t) => t.status === 'fail') ? 'testFail' : 'testPass');
    this.tests.set((list ?? []).filter((t) => t.line >= 0 && t.line < doc.lineCount).map((t) => ({ pos: doc.lineStart(t.line), assoc: 1, value: t })));
    this.ed.layout.lineCache.clear();
    this.ed.render();
  }
  /** Hits per line, e.g. from a coverage report; null clears. */
  setCoverage(list: { line: number, hits: number }[] | null) {
    const doc = this.ed.doc;
    this.coverage.set((list ?? []).filter((c) => c.line >= 0 && c.line < doc.lineCount).map((c) => ({ pos: doc.lineStart(c.line), assoc: 1, value: c.hits })));
    this.ed.render();
  }
  /** Coverage strip beside the text of covered (green) and missed (red) lines. */
  decorateCoverage(visible: VisibleRow[], rects: Rect[]) {
    if (!this.coverage.size || !this.ed.options.coverage) return;
    const lh = this.ed.layout.lineHeight;
    for (const v of visible) {
      const c = this.coverage.get(this.ed.doc, v.line)?.[0];
      if (c) rects.push({ x: -6, y: v.y, w: 3, h: lh, cls: c.value > 0 ? 'ce-cov ce-cov-hit' : 'ce-cov ce-cov-miss' });
    }
  }
  /** Lines with a breakpoint (0-based, sorted). */
  breakpointLines() { return this.breakpoints.lines(this.ed.doc).sort((a, b) => a - b); }
  bookmarkLines() { return this.bookmarks.lines(this.ed.doc).sort((a, b) => a - b); }
  setBreakpoints(lines: number[]) {
    const doc = this.ed.doc;
    this.breakpoints.set([...new Set(lines)].filter((l) => l >= 0 && l < doc.lineCount).map((l) => ({ pos: doc.lineStart(l), assoc: 1, value: {} })));
    this.ed.render();
  }
  /** Next / previous bookmark from the caret (wraps around). */
  goBookmark(dir: number) {
    const ed = this.ed, lines = this.bookmarkLines();
    if (!lines.length) return false;
    const cur = ed.doc.lineAt(ed.mainRange.head);
    const next = dir > 0 ? lines.find((l) => l > cur) ?? lines[0] : [...lines].reverse().find((l) => l < cur) ?? lines[lines.length - 1];
    const pos = ed.doc.lineStart(next);
    ed.setSelection([{ anchor: pos, head: pos }], 0, { scroll: 'center', kind: 'reveal' });
    ed.flashLine(next);
    return true;
  }
  /** The line a debugger stopped on (null clears it). */
  setExecutionLine(line: number | null) {
    const ed = this.ed;
    this.exec = line === null || line < 0 || line >= ed.doc.lineCount ? null : ed.doc.lineStart(line);
    if (this.exec !== null) { const p = this.exec; ed.setSelection([{ anchor: p, head: p }], 0, { scroll: 'center', kind: 'reveal' }); }
    ed.render();
  }
  get execLine() { return this.exec === null ? -1 : this.ed.doc.lineAt(this.exec); }

  /** Classes of the marker column for a line; undefined when the column is off. */
  classes(line: number) {
    const o = this.ed.options;
    if (!o.breakpoints && !o.bookmarks) return undefined;
    let c = '';
    if (o.breakpoints && this.breakpoints.size && this.has(this.breakpoints, line)) {
      const v = this.breakpoints.get(this.ed.doc, line)?.[0]?.value;
      c += ' ce-bp' + (v?.log ? ' ce-bp-log' : v?.condition ? ' ce-bp-cond' : '');
    }
    if (o.bookmarks && this.bookmarks.size && this.has(this.bookmarks, line)) c += ' ce-bm';
    if (this.exec !== null && line === this.execLine) c += ' ce-exec';
    return c.trim();
  }
}

export const MARKERS_CSS = `
.ce-gmark{position:absolute;left:1px;width:14px;height:var(--ce-line-height,20px);cursor:pointer}
.ce-gmark::before{content:"";position:absolute;left:3px;top:50%;width:9px;height:9px;margin-top:-4.5px;border-radius:50%;background:var(--ce-bp,#e5484d);opacity:0;transition:opacity .12s,transform .12s}
.ce-gmark:hover::before{opacity:.35}
.ce-gmark.ce-bp::before{opacity:1}
.ce-anim-full .ce-gmark.ce-bp::before{animation:ce-bp-in .18s var(--ce-ease)}
@keyframes ce-bp-in{from{transform:scale(.2)}}
.ce-gmark.ce-bm::after{content:"";position:absolute;left:4px;top:2px;width:7px;height:11px;background:var(--ce-bm,#2563eb);clip-path:polygon(0 0,100% 0,100% 100%,50% 75%,0 100%)}
.ce-gmark.ce-bp.ce-bm::after{left:7px;top:1px;width:6px;height:9px}
.ce-gmark.ce-exec::after{content:"";position:absolute;left:1px;top:50%;margin-top:-6px;border:6px solid transparent;border-left:10px solid var(--ce-exec,#f5b400);border-right:0}
.ce-execline{position:absolute;background:var(--ce-exec-bg,rgba(245,180,0,.18))}
.ce-gmark.ce-bp-cond::before{border-radius:2px;transform:rotate(45deg) scale(.85)}
.ce-gmark.ce-bp-log::before{border-radius:2px;transform:rotate(45deg) scale(.85);background:var(--ce-bplog,#d9822b)}
.ce-bplabel::after,.ce-test::after{content:attr(data-label);position:absolute;left:8px;right:2px;top:2px;bottom:2px;display:flex;align-items:center;padding:0 6px;white-space:pre;overflow:hidden;
 border-radius:4px;font:11.5px system-ui,sans-serif;cursor:pointer}
.ce-bplabel::after{color:var(--ce-bp,#e5484d);background:color-mix(in srgb,var(--ce-bp,#e5484d) 10%,transparent)}
.ce-bplog::after{color:var(--ce-bplog,#b8650f);background:color-mix(in srgb,var(--ce-bplog,#d9822b) 12%,transparent)}
.ce-test::after{cursor:default}
.ce-test-pass::after{color:#1a7f37;background:rgba(26,127,55,.1)}
.ce-test-fail::after{color:#cf222e;background:rgba(207,34,46,.1)}
.ce-test-skip::after{color:#8a8a8a;background:rgba(128,128,128,.1)}
.ce-cov{position:absolute;border-radius:1px}
.ce-cov-hit{background:rgba(46,160,67,.55)}
.ce-cov-miss{background:rgba(229,72,77,.6)}
`;
