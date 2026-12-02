// Search and replace across every open document (Ctrl+Shift+F): results grouped by document, each
// line with its match marked; a click opens the document there; "Değiştir" / "Tümünü değiştir"
// change every match (the shown document as one undoable edit, the others in their stored text).
// Case, whole word and regex like the find box; Turkish İ/ı folding too.
import { findMatches, expandReplacement } from './search.ts';
import { sidePanel } from './plugins.ts';
import type { Editor } from '../editor.ts';
import type { Model } from './workspace.ts';
import type { Query } from './search.ts';

export type SearchQuery = { query: string; caseSensitive?: boolean; wholeWord?: boolean; regex?: boolean };
export type SearchHit = { from: number; to: number; line: number; lineText: string; col: number };
export type SearchGroup = { key: Model | null; matches: SearchHit[] };
export type SearchAllResult = { groups: SearchGroup[]; error: string | null; total: number };

/** Every match in some texts. */
export function searchAll(docs: { key: Model | null; text: string }[], q: SearchQuery, locale?: string): SearchAllResult {
  const out: SearchGroup[] = [];
  let error: string | null = null, total = 0;
  for (const d of docs) {
    const r = findMatches(d.text, q as Query, { locale, limit: 5000 });
    if (r.error) { error = r.error; break; }
    if (!r.matches.length) continue;
    const starts = [0];
    for (let i = d.text.indexOf('\n'); i >= 0; i = d.text.indexOf('\n', i + 1)) starts.push(i + 1);
    let li = 0;
    const ms = r.matches.map((m) => {
      while (li + 1 < starts.length && starts[li + 1] <= m.from) li++;
      const end = li + 1 < starts.length ? starts[li + 1] - 1 : d.text.length;
      return { ...m, line: li, lineText: d.text.slice(starts[li], end), col: m.from - starts[li] };
    });
    total += ms.length;
    out.push({ key: d.key, matches: ms });
  }
  return { groups: out, error, total };
}

/** Replaces matches in a text (ascending, non-overlapping). */
export function replaceIn(text: string, ms: { from: number; to: number }[], q: Query, rep: string): string {
  let out = '', at = 0;
  for (const m of ms) { out += text.slice(at, m.from) + expandReplacement(text.slice(m.from, m.to), q, rep); at = m.to; }
  return out + text.slice(at);
}

/** Opens the panel. */
export function openWorkspaceSearch(ed: Editor) {
  const p = ed.phrases, ws = ed.workspace;
  const { el, body } = sidePanel(ed, { name: 'search', title: p.wsTitle, width: 320 });
  const q: Query = { query: ed.selectedText().split('\n')[0] || '', caseSensitive: false, wholeWord: false, regex: false };
  body.replaceChildren();
  const find = document.createElement('input');
  find.type = 'text'; find.placeholder = p.wsFind; find.value = q.query; find.setAttribute('aria-label', p.wsFind);
  const rep = document.createElement('input');
  rep.type = 'text'; rep.placeholder = p.wsReplace; rep.setAttribute('aria-label', p.wsReplace);
  const bar = document.createElement('div');
  bar.className = 'ce-ws-bar';
  const toggle = (k: 'caseSensitive' | 'wholeWord' | 'regex', label: string, title: string) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'ce-btn ce-toggle'; b.textContent = label; b.title = title; b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', () => { q[k] = !q[k]; b.setAttribute('aria-pressed', String(q[k])); run(); });
    bar.append(b);
  };
  toggle('caseSensitive', 'Aa', p.wsCase);
  toggle('wholeWord', 'ab', p.wsWord);
  toggle('regex', '.*', p.wsRegex);
  const replaceAll = document.createElement('button');
  replaceAll.type = 'button'; replaceAll.className = 'ce-btn ce-primary'; replaceAll.textContent = p.wsReplaceAll;
  bar.append(replaceAll);
  const info = document.createElement('div');
  info.className = 'ce-ws-info';
  const list = document.createElement('div');
  list.className = 'ce-ws-list';
  list.setAttribute('role', 'tree');
  body.append(find, rep, bar, info, list);

  /** The documents with their current text (the shown one from the editor). */
  const docs = () => {
    const models: (Model | null)[] = ws.models.length ? ws.models : [null];
    return models.map((m) => ({ key: m, text: !m || m === ws.current ? ed.doc.text() : m.value }));
  };
  let result: SearchAllResult | null = null;
  let timer = 0;
  const run = () => {
    q.query = find.value;
    result = q.query ? searchAll(docs(), q, ed.options.locale) : null;
    list.replaceChildren();
    if (!result) { info.textContent = ''; return; }
    if (result.error) { info.textContent = result.error; return; }
    info.textContent = p.wsCount.replace('{n}', String(result.total)).replace('{files}', String(result.groups.length));
    for (const g of result.groups) {
      const m = g.key;
      const head = document.createElement('div');
      head.className = 'ce-ws-file';
      head.textContent = (m?.name ?? p.wsThisDoc) + '  ';
      const n = document.createElement('span'); n.textContent = String(g.matches.length); head.append(n);
      list.append(head);
      for (const x of g.matches.slice(0, 300)) {
        const row = document.createElement('div');
        row.className = 'ce-ws-hit';
        row.tabIndex = 0;
        row.setAttribute('role', 'treeitem');
        const lead = x.lineText.slice(Math.max(0, x.col - 30), x.col).replace(/^\s+/, ''), hit = x.lineText.slice(x.col, x.col + (x.to - x.from)), tail = x.lineText.slice(x.col + (x.to - x.from), x.col + (x.to - x.from) + 60);
        const num = document.createElement('i'); num.textContent = String(x.line + 1);
        const mark = document.createElement('mark'); mark.textContent = hit;
        row.append(num, document.createTextNode(lead), mark, document.createTextNode(tail));
        const go = () => {
          if (m && m !== ws.current) ed.setModel(m);
          ed.setSelection([{ anchor: x.from, head: x.to }], 0, { scroll: 'center', kind: 'reveal' });
          ed.flash(x.from, x.to);
        };
        row.addEventListener('click', go);
        row.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); go(); } });
        list.append(row);
      }
    }
  };
  find.addEventListener('input', () => { clearTimeout(timer); timer = window.setTimeout(run, 120); });
  find.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); list.querySelector<HTMLElement>('.ce-ws-hit')?.click(); } });
  replaceAll.addEventListener('click', () => {
    run();
    if (!result?.total) return;
    let n = 0;
    for (const g of result.groups) {
      const m = g.key;
      if (!m || m === ws.current) {
        // The shown document: one edit, undoable.
        const text = ed.doc.text();
        ed.dispatch({ changes: g.matches.map((x) => ({ from: x.from, to: x.to, insert: expandReplacement(text.slice(x.from, x.to), q, rep.value) })), kind: 'replaceAll' });
      } else {
        m.value = replaceIn(m.value, g.matches, q, rep.value);
        m.history = null; // the old undo steps belong to the old text
      }
      n += g.matches.length;
    }
    ed.emit('models', ws.models);
    ed.toast(p.wsReplaced.replace('{n}', String(n)).replace('{files}', String(result.groups.length)));
    run();
  });
  find.focus();
  find.select();
  run();
  return { el, run };
}

export const WSEARCH_CSS = `
.ce-side .ce-ws-bar{display:flex;gap:4px;margin:6px 0}
.ce-side .ce-ws-bar .ce-primary{margin-left:auto}
.ce-side input+input{margin-top:6px}
.ce-ws-info{font-size:11.5px;opacity:.65;margin:2px 0 6px}
.ce-ws-file{font-weight:600;margin:8px 0 2px;display:flex;justify-content:space-between}
.ce-ws-file span{font-weight:400;opacity:.6}
.ce-ws-hit{font:12px var(--ce-font,monospace);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:2px 4px;border-radius:4px;cursor:pointer}
.ce-ws-hit:hover,.ce-ws-hit:focus{background:var(--ce-panel-hover,rgba(0,0,0,.06));outline:none}
.ce-ws-hit i{font-style:normal;opacity:.5;margin-right:8px;display:inline-block;min-width:2.2em;text-align:right}
.ce-ws-hit mark{background:var(--ce-match,rgba(250,160,40,.35));color:inherit;border-radius:2px}
`;
