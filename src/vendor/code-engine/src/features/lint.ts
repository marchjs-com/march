// Lint without a language server: a few built-in rules (JavaScript: debugger, == / !=, var,
// empty catch) and a comment spell check (common typos in Turkish and English, a word written
// twice), plus the app's own sources (lintSources: ESLint in a worker, a spell checker with a
// real dictionary…). Problems appear like the server's: squiggles, gutter marks, the problems
// list, F8; most built-in ones have a fix ("Tüm lint düzeltmelerini uygula").
import { mapPos } from '../state/changes.ts';
import type { Editor, VisibleRow } from '../editor.ts';
import type { Change } from '../state/changes.ts';
import type { Token } from '../lang/registry.ts';
import type { Rect } from '../view/dom-renderer.ts';

export type Fix = { from: number, to: number, insert: string };
export type Diagnostic = { from: number, to: number, severity: number, message: string, source?: string, code?: string, fix?: Fix[] };
export type LintSource = (ctx: { text: string, lines: string[], language: string, tokens: (line: number) => Token[] }) => Diagnostic[] | Promise<Diagnostic[]>;

/** Common typos: wrong → right. */
export const TYPOS: Record<string, string> = {
  // English
  teh: 'the', recieve: 'receive', recieved: 'received', seperate: 'separate', occured: 'occurred', occurence: 'occurrence', untill: 'until', wich: 'which',
  lenght: 'length', widht: 'width', heigth: 'height', retrun: 'return', fucntion: 'function', paramter: 'parameter', paramters: 'parameters', calback: 'callback',
  adress: 'address', accross: 'across', begining: 'beginning', beleive: 'believe', definately: 'definitely', enviroment: 'environment', existant: 'existent',
  futher: 'further', goverment: 'government', independant: 'independent', neccessary: 'necessary', noticable: 'noticeable', publically: 'publicly',
  succesful: 'successful', successfull: 'successful', tommorow: 'tomorrow', truely: 'truly', wierd: 'weird', thier: 'their', alot: 'a lot', dependancy: 'dependency',
  // Türkçe
  birsey: 'bir şey', birşey: 'bir şey', herşey: 'her şey', hersey: 'her şey', yalnış: 'yanlış', yanlız: 'yalnız', şuanda: 'şu anda', herkez: 'herkes',
  orjinal: 'orijinal', sarmısak: 'sarımsak', egzos: 'egzoz', makina: 'makine', yada: 'ya da', hiçbirşey: 'hiçbir şey', düşünüyom: 'düşünüyorum',
  malesef: 'maalesef', tabiki: 'tabii ki', öbürgün: 'öbür gün', kolaycana: 'kolayca', yanlıs: 'yanlış',
};

/** JavaScript rules over the code tokens of a line. */
function jsRules(text: string, toks: Token[], ls: number, p: Record<string, string>): Diagnostic[] {
  const out: Diagnostic[] = [];
  const code = new Uint8Array(text.length + 1); // 1 inside strings, comments, regexes
  for (const t of toks) if (t.c === 's' || t.c === 'c' || t.c === 'r') code.fill(1, t.from, t.to);
  const free = (i: number) => !code[i];
  for (const m of text.matchAll(/\bdebugger\b\s*;?/g)) {
    if (m.index === undefined || !free(m.index)) continue;
    // Fixed only when it stands alone on its line (the whole line goes); elsewhere removing it could leave an empty if.
    const alone = /^\s*debugger\s*;?\s*$/.test(text);
    out.push({ from: ls + m.index, to: ls + m.index + 8, severity: 2, message: p.lintDebugger, source: 'lint', code: 'no-debugger', fix: alone ? [{ from: ls, to: ls + text.length + 1, insert: '' }] : undefined });
  }
  for (const m of text.matchAll(/(?<![=!<>])([!=])=(?!=)/g)) {
    if (m.index === undefined || !free(m.index)) continue;
    // "== null" checks both null and undefined on purpose: allowed.
    if (/^\s*(null|undefined)\b/.test(text.slice(m.index + 2)) || /\b(null|undefined)\s*$/.test(text.slice(0, m.index))) continue;
    const op = m[1] + '=';
    out.push({ from: ls + m.index, to: ls + m.index + 2, severity: 2, message: p.lintEqeq.replace('{op}', op).replace('{strict}', op + '='), source: 'lint', code: 'eqeqeq', fix: [{ from: ls + m.index, to: ls + m.index + 2, insert: op + '=' }] });
  }
  for (const m of text.matchAll(/\bvar\s+(?=[\p{L}_$])/gu)) {
    if (m.index === undefined || !free(m.index)) continue;
    out.push({ from: ls + m.index, to: ls + m.index + 3, severity: 3, message: p.lintVar, source: 'lint', code: 'no-var', fix: [{ from: ls + m.index, to: ls + m.index + 3, insert: 'let' }] });
  }
  for (const m of text.matchAll(/\bcatch\s*(\([^)]*\))?\s*\{\s*\}/g)) {
    if (m.index === undefined || !free(m.index)) continue;
    out.push({ from: ls + m.index, to: ls + m.index + m[0].length, severity: 2, message: p.lintEmptyCatch, source: 'lint', code: 'no-empty' });
  }
  return out;
}

/** Spelling in comments: typos and a word written twice. */
function spellRules(text: string, toks: Token[], ls: number, p: Record<string, string>, check?: (w: string) => string | null | undefined): Diagnostic[] {
  const out: Diagnostic[] = [];
  for (const t of toks) {
    if (t.c !== 'c') continue;
    const s = text.slice(t.from, t.to);
    for (const m of s.matchAll(/[\p{L}]+/gu)) {
      if (m.index === undefined) continue;
      const w = m[0], lower = w.toLocaleLowerCase('tr');
      let right: string | undefined = TYPOS[lower];
      if (right === lower) right = undefined;
      if (!right && check) right = check(w) ?? undefined;
      if (!right) continue;
      const fixed = w[0] === w[0].toLocaleUpperCase('tr') && w[0] !== w[0].toLocaleLowerCase('tr') ? right[0].toLocaleUpperCase('tr') + right.slice(1) : right;
      const from = ls + t.from + m.index;
      out.push({ from, to: from + w.length, severity: 3, message: p.lintTypo.replace('{word}', w).replace('{right}', fixed), source: 'spell', code: 'typo', fix: [{ from, to: from + w.length, insert: fixed }] });
    }
    for (const m of s.matchAll(/(?<![\p{L}])([\p{L}]{2,})(\s+)\1(?![\p{L}])/giu)) {
      if (m.index === undefined || /^\d/.test(m[1])) continue;
      const from = ls + t.from + m.index + m[1].length, to = from + m[2].length + m[1].length;
      out.push({ from: from + m[2].length, to, severity: 3, message: p.lintTwice.replace('{word}', m[1]), source: 'spell', code: 'repeated-word', fix: [{ from, to, insert: '' }] });
    }
  }
  return out;
}

export class Linter {
  ed: Editor;
  diagnostics: Diagnostic[] = [];
  timer = 0;
  run = 0;
  tip: HTMLElement | null = null;
  hoverRaf = 0;
  off: () => void;
  constructor(ed: Editor) {
    this.ed = ed;
    const offs = [
      ed.on('beforeChange', (ch: Change[]) => {
        if (this.diagnostics.length) this.diagnostics = this.diagnostics.map((d) => ({ ...d, from: mapPos(d.from, ch, -1), to: mapPos(d.to, ch, 1), fix: undefined }));
      }),
      ed.on('change', () => this.schedule()),
    ];
    // Without a language server nobody else shows the message: a small tip under the pointer.
    const onMove = (e: MouseEvent) => {
      cancelAnimationFrame(this.hoverRaf);
      this.hoverRaf = requestAnimationFrame(() => this.hover(e.clientX, e.clientY));
    };
    const onLeave = () => this.hideTip();
    ed.els.scroller.addEventListener('mousemove', onMove);
    ed.els.scroller.addEventListener('mouseleave', onLeave);
    offs.push(() => { ed.els.scroller.removeEventListener('mousemove', onMove); ed.els.scroller.removeEventListener('mouseleave', onLeave); return true; });
    this.off = () => offs.forEach((f) => f());
    ed.decorationSources.push((e, visible, rects) => this.decorate(visible, rects));
    this.schedule(0);
  }
  dispose() { clearTimeout(this.timer); cancelAnimationFrame(this.hoverRaf); this.off(); this.hideTip(); }
  hover(x: number, y: number) {
    const ed = this.ed;
    if (ed.lsp || !this.diagnostics.length || !ed.options.diagnostics) { this.hideTip(); return; }
    const p = ed.posFromClient(x, y).pos;
    const hits = this.diagnostics.filter((d) => d.from <= p && p < Math.max(d.to, d.from + 1));
    if (!hits.length) { this.hideTip(); return; }
    if (!this.tip) { this.tip = document.createElement('div'); this.tip.className = 'ce-lint-tip'; this.tip.setAttribute('role', 'tooltip'); ed.host.append(this.tip); }
    this.tip.textContent = hits.map((d) => d.message + (d.fix ? ' · ' + ed.phrases.lintFixHint : '')).join('\n');
    const c = ed.layout.coordsAt(hits[0].from), lr = ed.els.layer.getBoundingClientRect(), hr = ed.host.getBoundingClientRect();
    this.tip.style.left = Math.max(4, lr.left - hr.left + c.x) + 'px';
    this.tip.style.top = lr.top - hr.top + c.y + c.h + 4 + 'px';
  }
  hideTip() { this.tip?.remove(); this.tip = null; }
  schedule(delay = 400) {
    clearTimeout(this.timer);
    this.timer = window.setTimeout(() => this.lint(), delay);
  }
  async lint() {
    const ed = this.ed, o = ed.options, p = ed.phrases, run = ++this.run;
    const lines = ed.doc.allLines();
    const out: Diagnostic[] = [];
    if ((o.lint || o.spellCheck) && lines.length <= 30000) {
      const js = ed.lang.name === 'javascript';
      let ls = 0;
      for (let i = 0; i < lines.length; i++) {
        const text = lines[i];
        if (text.length < 2000) {
          const toks = ed.hl.tokens(i).tokens;
          if (o.lint && js) out.push(...jsRules(text, toks, ls, p));
          if (o.spellCheck) out.push(...spellRules(text, toks, ls, p, o.spellChecker ?? undefined));
        }
        ls += text.length + 1;
      }
    }
    if (o.lint) {
      // Syntax errors from the language's own parser (JSON, CSS, Python, HTML, Markdown), without a server.
      const parsed = ed.syntax?.ensure?.() ? ed.syntax.errors : [];
      for (const e of parsed) out.push({ from: e.from, to: e.to, severity: 1, message: e.message, source: p.syntaxSource ?? 'sözdizimi', code: 'syntax' });
      for (const src of o.lintSources) {
        try { out.push(...(await src({ text: ed.doc.text(), lines, language: ed.lang.name, tokens: (l) => ed.hl.tokens(l).tokens }))); } catch { /* a broken source does not stop the others */ }
      }
    }
    if (run !== this.run) return; // a newer run started
    out.sort((a, b) => a.from - b.from);
    const sig = (l: Diagnostic[]) => l.map((d) => d.from + ':' + d.to + ':' + d.code).join('|');
    if (sig(out) === sig(this.diagnostics) && this.diagnostics.every((d) => d.fix || !out.find((x) => x.from === d.from)?.fix)) { this.diagnostics = out; return; }
    this.diagnostics = out;
    if (ed.options.diagnosticLines) ed.keepAnchor(() => ed.layout.invalidateAll());
    ed.render();
    ed.emit('lint', out);
    if (ed.bottom.kind === 'problems' && !ed.bottom.el.hidden) ed.execCommand('showProblems');
  }
  decorate(visible: VisibleRow[], rects: Rect[]) {
    const ed = this.ed;
    if (!this.diagnostics.length || !ed.options.diagnostics || !visible.length) return;
    const lo = visible[0].ls, hi = ed.doc.lineEnd(visible[visible.length - 1].line);
    for (const d of this.diagnostics) {
      if (d.to < lo || d.from > hi) continue;
      for (const v of visible) ed.rowRects(v, d.from, Math.max(d.to, d.from + 1), 'ce-diag ce-diag-' + d.severity + (d.source === 'spell' ? ' ce-diag-spell' : ''), rects);
    }
  }
  /** Fixes of every problem (or those at a position) in one edit. */
  fixAll(at?: number) {
    const ed = this.ed;
    const list = this.diagnostics.filter((d) => d.fix && (at === undefined || (d.from <= at && at <= d.to)));
    if (!list.length) return false;
    const changes: Fix[] = [];
    for (const d of list) for (const c of d.fix as Fix[]) if (!changes.some((x) => x.from < c.to && c.from < x.to)) changes.push(c);
    ed.dispatch({ changes, kind: 'lint-fix' });
    ed.toast(ed.phrases.lintFixed.replace('{n}', String(list.length)));
    this.schedule(0);
    return true;
  }
}

export const LINT_CSS = `
/* Squiggles (also without a language server). */
.ce-diag{background-repeat:repeat-x;background-position:0 100%;background-size:6px 3px}
.ce-diag-1{background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='6' height='3'%3E%3Cpath d='M0 3 L1.5 0 L3 3 L4.5 0 L6 3' fill='none' stroke='%23e11d48' stroke-width='1'/%3E%3C/svg%3E")}
.ce-diag-2{background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='6' height='3'%3E%3Cpath d='M0 3 L1.5 0 L3 3 L4.5 0 L6 3' fill='none' stroke='%23d97706' stroke-width='1'/%3E%3C/svg%3E")}
.ce-diag-3,.ce-diag-4{background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='6' height='3'%3E%3Cpath d='M0 2.5 H6' stroke='%232563eb' stroke-width='1' stroke-dasharray='1 2'/%3E%3C/svg%3E")}
.ce-diag.ce-diag-spell{background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='6' height='3'%3E%3Cpath d='M0 3 L1.5 0 L3 3 L4.5 0 L6 3' fill='none' stroke='%232f9e44' stroke-width='1'/%3E%3C/svg%3E")}
.ce-lint-tip{position:absolute;z-index:30;max-width:420px;padding:5px 9px;border-radius:7px;background:var(--ce-popup-bg,#fff);color:var(--ce-fg,#222);border:1px solid var(--ce-panel-border,rgba(0,0,0,.15));
 box-shadow:0 6px 18px rgba(0,0,0,.16);font:12px system-ui,sans-serif;pointer-events:none}
`;
