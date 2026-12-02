// Component preview: hovering a component's name in JSX ("<Button variant="primary">") shows it
// rendered with the props written there, in a card. The app draws it (componentPreview:
// (tag, props) => element or HTML) — with March, the real March component; the card puts it in a
// shadow root so the page's styles and the preview's do not mix. Each change of the props shows
// on the next hover.
import { registerValueType, matchAll } from './values/registry.ts';
import { tagAt } from './props-panel.ts';
import type { Tag } from './props-panel.ts';
import { setHtml } from '../march-csp.ts';

/** Props of a tag as plain values: strings, numbers, booleans; other expressions as their text. */
export function propsOf(tag: Tag): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const a of tag.attrs) {
    if (a.kind === 'bool') out[a.name] = true;
    else if (a.kind === 'string') out[a.name] = a.value;
    else if (/^-?\d+(\.\d+)?$/.test(a.value)) out[a.name] = Number(a.value);
    else if (a.value === 'true' || a.value === 'false') out[a.name] = a.value === 'true';
    else if (/^(["'`])[^"'`]*\1$/.test(a.value)) out[a.name] = a.value.slice(1, -1);
    else out[a.name] = { expression: a.value };
  }
  return out;
}

registerValueType({
  name: 'component', label: 'component', priority: 3, tokens: ['t', 'y', '', 'f', 'k'],
  find: (text) => matchAll(/<([A-Z][\w.]*)/g, text, (m) => {
    const tag = tagAt(text, m.index + 1);
    return tag ? { tag: m[1], props: propsOf(tag), children: childrenText(text, tag.to) } : null;
  }).map((f) => ({ ...f, from: f.from + 1, text: f.text.slice(1) })),
  format: (v, prev) => prev.text,
  hover(ctx) {
    const { ui } = ctx, ed = ctx.editor, v = ctx.value;
    const make = ed.options.componentPreview;
    const box = ui.el('div', 'ce-cprev', []);
    box.append(ui.el('div', 'ce-vhint', [ed.phrases.componentPreview + ' · <' + v.tag + '>']));
    // The library's documentation of the component (componentDocs, e.g. from componentApi).
    const docs = ed.options.componentDocs?.(v.tag);
    if (docs) { const d = ui.el('div', 'ce-cprev-doc', [docs]); box.append(d); }
    if (!make) { box.append(ui.el('div', 'ce-vhint', [ed.phrases.componentPreviewNone])); return box; }
    const stage = ui.el('div', 'ce-cprev-stage', []);
    const root = stage.attachShadow({ mode: 'open' });
    try {
      const r = make(v.tag, v.props, v.children);
      if (r == null) return box.appendChild(ui.el('div', 'ce-vhint', [ed.phrases.componentPreviewNone])) && box;
      if (typeof r === 'string') setHtml(root, r); else root.append(r);
    } catch (e) { root.textContent = String((e as Error).message ?? e); }
    box.append(stage);
    const keys = Object.keys(v.props);
    if (keys.length) box.append(ui.el('div', 'ce-cprev-props', [keys.map((k) => k + '=' + (typeof v.props[k] === 'object' ? '{…}' : JSON.stringify(v.props[k]))).join('  ')]));
    return box;
  },
});

/** Text between ">" and the next "<" on the line (a component's simple children). */
function childrenText(text: string, at: number): string {
  const end = text.indexOf('<', at);
  return text.slice(at, end < 0 ? text.length : end).trim();
}

export const CPREV_CSS = `
.ce-cprev-doc{white-space:pre-wrap;font:12px/1.5 system-ui,sans-serif;max-width:420px;max-height:220px;overflow:auto;margin:4px 0;color:var(--ce-fg,#24292f)}
.ce-cprev{min-width:220px;max-width:420px}
.ce-cprev-stage{display:block;margin:8px 0;padding:14px;border-radius:8px;background:repeating-conic-gradient(rgba(127,127,127,.07) 0 25%,transparent 0 50%) 0 0/16px 16px;border:1px dashed rgba(127,127,127,.3)}
.ce-cprev-props{font:11px var(--ce-font,monospace);opacity:.65;white-space:normal;word-break:break-word}
`;
