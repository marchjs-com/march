// Experimental canvas renderer. Text is painted on a viewport-sized canvas at
// the model's x for every cluster (alignment by construction). Gutter,
// selections and carets reuse the DOM renderer. Bidi rows are painted run by
// run with the canvas text direction, so Arabic keeps its joined forms.
import { DOMRenderer } from './dom-renderer.ts';
import type { DisplayList, ViewElements } from './dom-renderer.ts';
import type { Editor } from '../editor.ts';

export class CanvasRenderer extends DOMRenderer {
  canvas: HTMLCanvasElement;
  styles = new Map<string, { font: string, color: string, opacity: number }>();
  ed: Editor | null = null;
  constructor(els: ViewElements) {
    super(els);
    this.kind = 'canvas';
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'ce-canvas';
    els.text.appendChild(this.canvas);
  }
  /** Font and colour of a token class, read from the same CSS the DOM uses. */
  style(cls: string, reveal: boolean): { font: string, color: string, opacity: number } {
    const key = cls + (reveal ? '!' : '');
    let s = this.styles.get(key);
    if (!s) {
      const span = document.createElement('span');
      if (cls) span.className = 'ce-tok-' + cls + (reveal ? ' ce-reveal' : '');
      this.els.text.appendChild(span);
      const cs = getComputedStyle(span);
      s = { font: `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`, color: cs.color, opacity: Number(cs.opacity) };
      span.remove();
      this.styles.set(key, s);
    }
    return s;
  }
  override drawRows(dl: DisplayList): void {
    const ed = this.ed;
    const c = this.canvas, dpr = window.devicePixelRatio || 1;
    const w = Math.max(1, dl.layerWidth + 200), h = Math.max(1, dl.viewHeight + dl.lineHeight * 2);
    const top = Math.max(0, dl.scrollTop - dl.layerTop - dl.lineHeight);
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
      c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
      c.style.width = w + 'px'; c.style.height = h + 'px';
      this.styles.clear();
    }
    c.style.top = top + 'px';
    const ctx = c.getContext('2d') as CanvasRenderingContext2D;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.textBaseline = 'middle';
    ctx.fontKerning = 'none';
    if (!ed) return;
    const lh = dl.lineHeight;
    for (const row of dl.rows) {
      // A line in a bigger or smaller type: positions are already multiplied, the font follows.
      const sc = row.scale ?? 1, font = (f: string) => (sc === 1 ? f : f.replace(/([\d.]+)px/, (_: string, n: string) => Number(n) * sc + 'px'));
      const y = row.y - top + (lh * sc) / 2;
      if (y < -lh * sc || y > h + lh * sc) continue;
      const L = ed.layout.line(row.meta.line), r = L.rows[row.meta.k];
      const ls = row.meta.ls;
      for (const run of row.runs) {
        if (run.widget) {
          const x = L.cl[run.k0], ww = run.widget.width;
          if (run.widget.data?.color) {
            ctx.globalAlpha = 1;
            ctx.fillStyle = run.widget.data.color as string;
            ctx.fillRect(x + 2, y - 5, ww - 6, 10);
            ctx.strokeStyle = 'rgba(0,0,0,.25)';
            ctx.strokeRect(x + 2.5, y - 4.5, ww - 7, 9);
          } else if (run.widget.data?.label) {
            ctx.globalAlpha = 1;
            ctx.fillStyle = 'rgba(37,99,235,.12)';
            ctx.fillRect(x + 3, y - lh / 2 + 3, ww - 6, lh - 6);
            ctx.fillStyle = '#2563eb';
            ctx.font = font(this.style('', false).font);
            ctx.fillText(run.widget.data.label as string, x + 8, y);
          }
          continue;
        }
        if (run.tab) continue;
        const reveal = run.c === 'c' && dl.reveal.some(([f, t]) => ls + run.from < t && ls + run.to > f);
        const st = this.style(run.c, reveal);
        ctx.font = font(st.font);
        ctx.fillStyle = st.color;
        ctx.globalAlpha = run.c === 'c' && ed.options.dimComments && !reveal ? st.opacity : 1;
        if (!L.rtl) {
          for (let k = run.k0; k < run.k1; k++) {
            const s = L.text.slice(L.b[k], L.b[k + 1]);
            if (s !== ' ') ctx.fillText(s, L.cl[k], y);
          }
          continue;
        }
        // Bidi: group visually adjacent RTL clusters and paint them as one run.
        let k = run.k0;
        while (k < run.k1) {
          if (!ed.layout.clusterIsRtl(L, row.meta.k, k)) {
            const s = L.text.slice(L.b[k], L.b[k + 1]);
            ctx.direction = 'ltr';
            ctx.textAlign = 'left';
            if (s !== ' ') ctx.fillText(s, L.cl[k], y);
            k++; continue;
          }
          let e = k + 1;
          while (e < run.k1 && ed.layout.clusterIsRtl(L, row.meta.k, e) && Math.abs(L.cr[e] - L.cl[e - 1]) < 0.75) e++;
          ctx.direction = 'rtl';
          ctx.textAlign = 'right';
          ctx.fillText(L.text.slice(L.b[k], L.b[e]), L.cr[k], y);
          k = e;
        }
        ctx.direction = 'ltr';
        ctx.textAlign = 'left';
      }
      void r;
    }
    ctx.globalAlpha = 1;
    // Rows are not DOM elements, but keep their metadata for hit-testing helpers.
    this.rows.clear();
  }
  override dispose(): void { super.dispose(); this.canvas.remove(); }
}
