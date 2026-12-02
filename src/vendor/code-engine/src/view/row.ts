// Builds one visual row as DOM: one span per run, tabs as fixed-width
// inline blocks. Shared by the DOM renderer and the hidden RTL measurer so
// that what is measured is exactly what is drawn.

/**
 * An inline widget takes width in the layout but has no text (e.g. a colour swatch).
 * to: when set, the widget stands in for the text col..to (an inline fold); otherwise it adds width only.
 */
export type InlineWidget = { col: number, to?: number, width: number, cls: string, data?: Record<string, unknown>, title?: string };
/**
 * label: an invisible/control character drawn as a box with this name (width in tab).
 * k0..k1: the clusters this run covers.
 */
export type Run = { from: number, to: number, text: string, c: string, tab: number, k0: number, k1: number, widget?: InlineWidget, label?: string };

export type RunSpan = HTMLSpanElement & { _from: number, _to: number, _tab: boolean, _k1: number, _widget?: InlineWidget };

export function buildRow(runs: Run[]): HTMLDivElement {
  const el = document.createElement('div');
  el.className = 'ce-row';
  for (const r of runs) {
    const s = document.createElement('span') as RunSpan;
    if (r.widget) {
      s.className = 'ce-widget ' + r.widget.cls;
      s.style.width = r.widget.width + 'px';
      if (r.widget.data?.color) s.style.setProperty('--ce-swatch', r.widget.data.color as string);
      if (r.widget.data?.icon) s.style.setProperty('--ce-icon', r.widget.data.icon as string);
      if (r.widget.title) s.title = r.widget.title;
      if (r.widget.data?.label) s.dataset.label = r.widget.data.label as string;
      s._widget = r.widget;
    } else if (r.label) {
      s.className = 'ce-inv';
      s.style.width = r.tab + 'px';
      s.dataset.label = r.label;
      s.title = 'U+' + (r.text.codePointAt(0) ?? 0).toString(16).toUpperCase().padStart(4, '0');
    } else if (r.tab) { s.className = 'ce-tab' + (r.c ? ' ce-tok-' + r.c : ''); s.style.width = r.tab + 'px'; }
    else if (r.c) s.className = 'ce-tok-' + r.c;
    s.textContent = r.text;
    s._from = r.from; s._to = r.to; s._tab = !!r.tab || !!r.widget || !!r.label; s._k1 = r.k1;
    el.appendChild(s);
  }
  return el;
}

/**
 * Client rect of the cluster [a, z) in a built row.
 */
export function clusterClientRect(rowEl: HTMLElement, a: number, z: number, range: Range): DOMRect | null {
  for (const child of rowEl.children) {
    const s = child as RunSpan;
    if (s._to <= a) continue;
    if (s._tab) return s.getBoundingClientRect();
    const node = s.firstChild as Text;
    range.setStart(node, a - s._from);
    range.setEnd(node, z - s._from);
    return range.getBoundingClientRect();
  }
  return null;
}
