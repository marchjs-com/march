// A component library's API as editor features: from its metadata (the list of components with
// their props, events and slots — March publishes one; any library can give one in this shape) the
// editor gets
// - completion: component names after "<" (with a snippet of the required props), prop names
//   inside a tag (what is not written yet), the allowed values inside a prop's quotes;
// - the props panel (propsFor) and a documentation card on a component's name;
// - lint: unknown component, unknown prop, a required prop left out, a value not in the list.
//
// The metadata comes as an object or from any EditorSource (a NetworkSource to the library's
// published file): `componentApi(meta)` / `await loadComponentApi(source)`, then `api.install(editor)`.

import { tagAt } from './props-panel.ts';
import { readAll } from '../source/sources.ts';
import type { Editor } from '../editor.ts';
import type { EditorSource } from '../source/sources.ts';
import type { CompletionSource, CompletionItem } from './complete/sources.ts';
import type { PropInfo } from './props-panel.ts';
import type { Diagnostic, LintSource } from './lint.ts';

// The shape of the metadata. Events are props too (onClick); a prop of type 'expr' / 'function' /
// 'number' / 'boolean' is written in braces ({…}), strings in quotes.
export type PropMeta = {
  name: string, type?: 'string' | 'number' | 'boolean' | 'expr' | 'function' | 'node', values?: string[],
  default?: string | number | boolean, required?: boolean, description?: string, deprecated?: string,
};
export type ComponentMeta = {
  name: string, description?: string, props?: PropMeta[], events?: { name: string, description?: string }[],
  slots?: { name: string, description?: string }[], example?: string, docUrl?: string, since?: string,
};
export type ApiMeta = { library?: string, version?: string, components: ComponentMeta[] };

export function componentApi(meta: ApiMeta) {
  const byName = new Map<string, ComponentMeta>(meta.components.map((c) => [c.name, c]));
  /** Props and events of a component as one list. */
  const allProps = (c: ComponentMeta): PropMeta[] => [...(c.props ?? []), ...(c.events ?? []).map((e): PropMeta => ({ name: e.name, type: 'function', description: e.description }))];
  const braced = (p: PropMeta) => p.type === 'expr' || p.type === 'function' || p.type === 'number' || p.type === 'boolean' || p.type === 'node';
  /** "name=…" as a snippet with a placeholder. */
  const propSnippet = (p: PropMeta, n: number): string => {
    if (p.type === 'boolean' && !p.required) return p.name;
    // The default (or the first allowed value) as the placeholder; inside the quotes the list comes up.
    if (p.values?.length) return `${p.name}="\${${n}:${p.default ?? p.values[0]}}"`;
    const def = p.default !== undefined ? String(p.default) : p.type === 'function' ? '() => {}' : '';
    return braced(p) ? `${p.name}={\${${n}:${def}}}` : `${p.name}="\${${n}:${def}}"`;
  };
  /** Documentation of a component (markdown-ish text for the completion item and the card). */
  const docOf = (c: ComponentMeta): string => {
    const lines = [c.description ?? ''];
    for (const p of allProps(c)) lines.push(`• ${p.name}${p.required ? '*' : ''}${p.values ? ': ' + p.values.join(' | ') : p.type ? ': ' + p.type : ''}${p.default !== undefined ? ' = ' + p.default : ''}${p.description ? ' — ' + p.description : ''}`);
    if (c.example) lines.push('', c.example);
    return lines.filter((l, i) => l || i).join('\n').trim();
  };

  const source: CompletionSource = {
    id: 'component-api',
    triggerCharacters: ['<', ' ', '"'],
    inStrings: true,
    complete(ctx) {
      const ed = ctx.editor;
      const text = ed.doc.text(), pos = ctx.pos;
      const before = ctx.lineText.slice(0, ctx.col - ctx.prefix.length);
      // "<" + name: the components.
      if (/<$/.test(before)) {
        return meta.components.map((c): CompletionItem => {
          const req = allProps(c).filter((p) => p.required);
          const attrs = req.map((p, k) => ' ' + propSnippet(p, k + 1)).join('');
          const hasChildren = !!c.slots?.length;
          // Right after "<" these are what is meant: above the language server's names.
          return { label: c.name, kind: 'component', boost: 10, detail: (meta.library ?? '') + (c.since ? ' · ' + c.since : ''), doc: docOf(c),
            snippet: hasChildren ? `${c.name}${attrs}>$0</${c.name}>` : `${c.name}${attrs} />` };
        });
      }
      const tag = tagAt(text, pos, true); // the tag is usually still being written
      if (!tag || pos < tag.nameTo) return null;
      const c = byName.get(tag.name);
      if (!c) return null;
      // Inside a prop's quotes: its values.
      const inAttr = tag.attrs.find((a) => a.from < pos && pos <= a.to && a.kind === 'string');
      if (inAttr) {
        const p = allProps(c).find((x) => x.name === inAttr.name);
        // The only values that fit here: above everything else.
        return p?.values ? p.values.map((v) => ({ label: v, kind: 'value', detail: p.name, boost: 4 + (v === p.default ? 1 : 0) })) : null;
      }
      // Between props: the props not written yet (required first).
      if (!/(^|\s)[\w-]*$/.test(before)) return null;
      const written = new Set(tag.attrs.map((a) => a.name));
      return allProps(c).filter((p) => !written.has(p.name)).map((p, k) => ({
        label: p.name, kind: 'property', detail: (p.required ? '* ' : '') + (p.values ? p.values.join(' | ') : p.type ?? 'string'),
        doc: [p.description, p.deprecated ? '⚠ ' + p.deprecated : ''].filter(Boolean).join('\n'), snippet: propSnippet(p, 1), boost: 3 + (p.required ? 2 : p.deprecated ? -1 : 0) - k * 0.001, // inside the tag: above the language's names
      }));
    },
  };

  /** Props panel entries. */
  const propsFor = (tag: string): PropInfo[] => {
    const c = byName.get(tag);
    if (!c) return [];
    return allProps(c).map((p) => ({ name: p.name, type: p.type === 'function' || p.type === 'node' ? 'expr' : p.type, values: p.values, doc: p.description }));
  };

  /** Problems of the components used in a text. */
  const lint: LintSource = ({ text, language }) => {
    if (!/javascript|typescript|jsx|tsx|html/.test(language)) return [];
    const out: Diagnostic[] = [];
    const re = /<([A-Z][\w.]*)/g;
    for (let m; (m = re.exec(text)); ) {
      const tag = tagAt(text, m.index + 1);
      if (!tag || tag.from !== m.index) continue;
      const c = byName.get(tag.name);
      const nameSpan = { from: tag.from + 1, to: tag.nameTo };
      if (!c) {
        // A capitalised name that is close to a known one: a typo of the library's component.
        const near = closest(tag.name, [...byName.keys()]);
        if (near) out.push({ ...nameSpan, severity: 2, message: `"${tag.name}" bileşeni yok; "${near}" mi?`, source: meta.library ?? 'components', code: 'unknown-component', fix: [{ from: nameSpan.from, to: nameSpan.to, insert: near }] });
        continue;
      }
      const props = allProps(c), known = new Map(props.map((p) => [p.name, p]));
      for (const a of tag.attrs) {
        if (a.name.startsWith('data-') || a.name.startsWith('aria-') || a.name === 'key' || a.name === 'ref' || a.name === 'class' || a.name === 'className' || a.name === 'style' || a.name === 'id') continue;
        const p = known.get(a.name);
        if (!p) {
          const near = closest(a.name, [...known.keys()]);
          out.push({ from: a.from, to: a.from + a.name.length, severity: 2, message: `<${c.name}> "${a.name}" özelliğini tanımıyor` + (near ? `; "${near}" mi?` : ''), source: meta.library ?? 'components', code: 'unknown-prop',
            ...(near ? { fix: [{ from: a.from, to: a.from + a.name.length, insert: near }] } : {}) });
          continue;
        }
        if (p.deprecated) out.push({ from: a.from, to: a.from + a.name.length, severity: 3, message: `"${a.name}" eskidi: ${p.deprecated}`, source: meta.library ?? 'components', code: 'deprecated-prop' });
        if (p.values && a.kind === 'string' && !p.values.includes(a.value)) {
          const vFrom = text.indexOf(a.value, a.from + a.name.length);
          out.push({ from: vFrom, to: vFrom + a.value.length, severity: 1, message: `"${a.value}" geçersiz; ${a.name}: ${p.values.join(' | ')}`, source: meta.library ?? 'components', code: 'invalid-value',
            ...(closest(a.value, p.values) ? { fix: [{ from: vFrom, to: vFrom + a.value.length, insert: closest(a.value, p.values) as string }] } : {}) });
        }
      }
      const written = new Set(tag.attrs.map((a) => a.name));
      for (const p of props) if (p.required && !written.has(p.name)) out.push({ ...nameSpan, severity: 1, message: `<${c.name}> için "${p.name}" gerekli`, source: meta.library ?? 'components', code: 'missing-prop' });
    }
    return out;
  };

  return {
    meta, source, propsFor, lint, docOf,
    component: (name: string) => byName.get(name) ?? null,
    /**
     * Puts the features into an editor: completion, props panel, lint and the documentation in the
     * component card. Returns a function that takes them out again.
     */
    install(ed: Editor) {
      const o = ed.options;
      const prev = { completionSources: o.completionSources, lintSources: o.lintSources, propsFor: o.propsFor, componentDocs: o.componentDocs };
      ed.setOption('completionSources', [...o.completionSources.filter((s) => s.id !== 'component-api'), source]);
      ed.setOption('lintSources', [...o.lintSources.filter((s) => (s as LintSource & { componentApi?: boolean }).componentApi !== true), Object.assign(lint, { componentApi: true })]);
      const own = prev.propsFor;
      ed.setOption('propsFor', (tag) => { const r = propsFor(tag); return r.length ? r : own ? own(tag) : []; });
      ed.setOption('componentDocs', (tag) => { const c = byName.get(tag); return c ? docOf(c) : (prev.componentDocs?.(tag) ?? null); });
      return () => {
        ed.setOption('completionSources', prev.completionSources);
        ed.setOption('lintSources', prev.lintSources);
        ed.setOption('propsFor', prev.propsFor);
        ed.setOption('componentDocs', prev.componentDocs);
      };
    },
  };
}

/** Metadata from a source (JSON). */
export async function loadComponentApi(source: EditorSource) {
  return componentApi(JSON.parse(await readAll(source)));
}

/** The nearest name by edit distance (at most a third of the length), or null. */
export function closest(word: string, names: string[]): string | null {
  let best: string | null = null, bestD = Math.max(1, Math.floor(word.length / 3)) + 1;
  for (const n of names) {
    const d = distance(word.toLowerCase(), n.toLowerCase());
    if (d < bestD) { bestD = d; best = n; }
  }
  return best;
}
/** Levenshtein distance. */
function distance(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 3) return 99;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur: number[] = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}
