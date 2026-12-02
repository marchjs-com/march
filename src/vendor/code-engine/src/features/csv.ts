// CSV columns lined up without changing the text: before each separator a blank widget as wide
// as the cell is short of its column's widest cell, so the separators stand in straight columns
// (csvAlign). The status bar names the caret's column by its header.
import { guessDelimiter, splitCells } from '../lang/csv.ts';
import type { Editor } from '../editor.ts';
import type { InlineWidget } from '../view/row.ts';

const MAX_LINES = 20000, MAX_CELL = 48;

export class CsvColumns {
  ed: Editor;
  /** widest cell per column (characters) */
  widths: number[] | null = null;
  delim = ',';
  /** cell lengths by line text */
  cellCache = new Map<string, number[]>();
  off: () => void;
  constructor(ed: Editor) {
    this.ed = ed;
    this.off = ed.on('change', () => { this.widths = null; });
  }
  dispose() { this.off(); }
  get active() {
    const ed = this.ed;
    return ed.options.csvAlign && ed.lang.name === 'csv' && ed.doc.lineCount <= MAX_LINES;
  }
  lengths(text: string): number[] {
    let l = this.cellCache.get(text);
    if (!l) {
      l = splitCells(text, this.delim).cells.map(([a, b]) => Math.min(MAX_CELL, b - a));
      if (this.cellCache.size > 50000) this.cellCache.clear();
      this.cellCache.set(text, l);
    }
    return l;
  }
  compute() {
    const lines = this.ed.doc.allLines(), delim = guessDelimiter(lines[0] ?? '');
    if (delim !== this.delim) { this.delim = delim; this.cellCache.clear(); }
    const w: number[] = [];
    for (const t of lines) {
      const l = this.lengths(t);
      for (let k = 0; k < l.length; k++) if (!(l[k] <= w[k])) w[k] = l[k];
    }
    this.widths = w;
    return w;
  }
  /** Padding widgets of a line. */
  widgets(line: number, text: string): InlineWidget[] {
    if (!this.active || !text) return [];
    const w = this.widths ?? this.compute(), cw = this.ed.measurer.cell('');
    const { cells } = splitCells(text, this.delim);
    const out: InlineWidget[] = [];
    for (let k = 0; k < cells.length - 1; k++) {
      const pad = (w[k] ?? 0) - Math.min(MAX_CELL, cells[k][1] - cells[k][0]);
      if (pad > 0) out.push({ col: cells[k][1], width: Math.round(pad * cw), cls: 'ce-csvpad', data: { kind: 'csvpad' } });
      // A little air after the separator.
      out.push({ col: cells[k][1] + 1, width: Math.round(cw * 0.6), cls: 'ce-csvpad', data: { kind: 'csvpad' } });
    }
    return out;
  }
  /** "Sütun 3 · price" for the status bar, or null. */
  statusText(): string | null {
    if (!this.active) return null;
    const ed = this.ed, head = ed.mainRange.head, line = ed.doc.lineAt(head), col = head - ed.doc.lineStart(line);
    const { cells } = splitCells(ed.doc.line(line), this.delim);
    const k = Math.max(0, cells.findIndex(([, b]) => col <= b));
    const header = splitCells(ed.doc.line(0), this.delim).cells[k];
    const name = header ? ed.doc.line(0).slice(header[0], header[1]).replace(/^"|"$/g, '') : '';
    return ed.phrases.csvColumn.replace('{n}', String(k + 1)) + (name && line > 0 ? ' · ' + name : '');
  }
}

export const CSV_CSS = `
.ce-tok-v0{color:var(--ce-csv0,#2c5fd6)}
.ce-tok-v1{color:var(--ce-csv1,#b35900)}
.ce-tok-v2{color:var(--ce-csv2,#0a7d32)}
.ce-tok-v3{color:var(--ce-csv3,#a626a4)}
.ce-tok-v4{color:var(--ce-csv4,#0f7c8c)}
.ce-tok-v5{color:var(--ce-csv5,#c0392b)}
.ce-csvpad{pointer-events:none}
`;
