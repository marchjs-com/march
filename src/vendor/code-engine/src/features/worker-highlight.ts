// Colouring far down a big file without freezing the page: the highlighter hands long state
// chains to a worker (src/lang/highlight-worker.js) and draws the line provisionally; the worker's
// states come back, the lines are drawn again with the right colours. Ignored when the text has
// changed meanwhile (the next draw asks again).
import type { Editor } from '../editor.ts';
import type { Highlighter } from '../lang/highlighter.ts';

/** The worker's answer. */
type WorkerReply = { id: number; ms: number; states: string[] };

export class WorkerHighlight {
  ed: Editor;
  worker: Worker | null = null;
  pending: { id: number; upTo: number; version: number; hl: Highlighter } | null = null;
  seq = 0;
  version = 0;
  lastMs = 0;
  off: () => void;
  constructor(ed: Editor) {
    this.ed = ed;
    this.off = ed.on('change', () => { this.version++; });
  }
  dispose() { this.off(); this.worker?.terminate(); this.worker = null; }
  attach(hl: Highlighter) {
    hl.far = this.ed.options.workerHighlight && typeof Worker === 'function' ? (upTo: number) => this.request(hl, upTo) : null;
  }
  request(hl: Highlighter, upTo: number) {
    const p = this.pending;
    if (p && p.hl === hl && p.version === this.version && p.upTo >= upTo) return; // already asked
    const ed = this.ed;
    try { this.worker ??= new Worker(new URL('../lang/highlight-worker.ts', import.meta.url), { type: 'module' }); }
    catch { hl.far = null; return; }
    // Ask a little past the line (scrolling on needs the next lines too).
    const id = ++this.seq, want = Math.min(ed.doc.lineCount - 1, upTo + 2000);
    this.pending = { id, upTo: want, version: this.version, hl };
    this.worker.onmessage = (e: MessageEvent<WorkerReply>) => {
      const q = this.pending;
      if (!q || e.data.id !== q.id) return;
      this.pending = null;
      this.lastMs = e.data.ms;
      if (q.version !== this.version || q.hl !== ed.hl) { ed.requestRender(); return; }
      if (q.hl.adopt(e.data.states)) {
        // Lines drawn with the provisional state get their real colours.
        ed.folds.rangeCache.clear();
        ed.render();
        ed.emit('highlighted', { upTo: q.upTo, ms: e.data.ms });
      }
    };
    this.worker.postMessage({ id, text: ed.doc.text(), lang: ed.lang.name, bracketColors: hl.bracketColors, upTo: want });
  }
}
