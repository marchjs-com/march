// Values attached to places in the document (code lens, inlay hints, inline values) that must
// move with their text while the source that made them is still working on a fresh answer.
// Each mark keeps a document offset, mapped through every edit; lines are derived lazily.
import { mapPos } from './changes.ts';
import type { Change } from './changes.ts';
import type { Doc } from '../text/doc.ts';

/** pos: document offset; assoc: which side of an insertion at pos it stays on (see mapPos). */
export type LineMark<T> = { pos: number, assoc: number, value: T };

export class LineMarks<T> {
  items: LineMark<T>[] = [];
  /** marks per line, rebuilt on demand */
  byLine: Map<number, LineMark<T>[]> | null = null;
  doc: Doc | null = null;
  get size(): number { return this.items.length; }
  set(items: LineMark<T>[]): void { this.items = items; this.byLine = null; }
  clear(): void { this.set([]); }
  /** Positions in the document before the edit. */
  map(changes: Change[]): void {
    if (!this.items.length || !changes.length) return;
    for (const m of this.items) m.pos = mapPos(m.pos, changes, m.assoc);
    this.byLine = null;
  }
  /** Marks on a line (pos is current). */
  get(doc: Doc, line: number): LineMark<T>[] | undefined {
    if (!this.byLine || this.doc !== doc) {
      this.doc = doc;
      this.byLine = new Map();
      for (const m of this.items) {
        const l = doc.lineAt(Math.min(m.pos, doc.length));
        let a = this.byLine.get(l);
        if (!a) this.byLine.set(l, (a = []));
        a.push(m);
      }
    }
    return this.byLine.get(line);
  }
  /** Per line, a signature of its marks (offset in line + value), to find lines that changed.
   */
  signatures(doc: Doc, str: (v: T) => string): Map<number, string> {
    this.get(doc, -1);
    const out = new Map<number, string>();
    for (const [line, marks] of this.byLine as Map<number, LineMark<T>[]>) {
      const ls = doc.lineStart(line);
      out.set(line, marks.map((m) => (m.pos - ls) + ':' + str(m.value)).join('|'));
    }
    return out;
  }
  /** Lines that carry a mark (for a targeted re-layout). */
  lines(doc: Doc): number[] { this.get(doc, -1); return [...(this.byLine as Map<number, LineMark<T>[]>).keys()]; }
}
