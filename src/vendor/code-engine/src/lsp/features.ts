// Language-server features on top of LspClient: formatting, rename,
// references, problems panel, symbols (go to symbol, breadcrumbs), code
// actions (light bulb), document highlights, inlay hints and code lenses.
import { quickPick, renameBox } from '../view/panels.ts';
import { LineMarks } from '../state/line-marks.ts';
import { mapPos, cleanChanges } from '../state/changes.ts';
import { overlay, classFor } from './semantic.ts';
import type { Token } from './semantic.ts';
import type { LspClient, LspLocation, LspRange, LspPosition, LspTextEdit } from './client.ts';
import type { Editor } from '../editor.ts';
import type { PickItem, ListItem } from '../view/panels.ts';
import type { LineMark } from '../state/line-marks.ts';
import type { Change } from '../state/changes.ts';
import type { InlineWidget } from '../view/row.ts';

/** A document symbol (the hierarchical form; flat symbol information is converted on load). */
export interface Sym { name: string, kind: number, detail?: string, range: LspRange, selectionRange: LspRange, children?: Sym[], location?: { range: LspRange } }
/** A workspace edit: edits per file, or a list of per-file edits. */
export interface LspWorkspaceEdit { changes?: Record<string, LspTextEdit[]>, documentChanges?: { textDocument?: { uri: string }, edits: LspTextEdit[] }[] }
export interface LspCodeAction { title: string, kind?: string, edit?: LspWorkspaceEdit, command?: unknown }
interface PrepareRename { range?: LspRange, placeholder?: string, start?: LspPosition, end?: LspPosition }
interface LspInlayHint { position: LspPosition, label: string | { value: string }[] }
interface LspCodeLens { range: LspRange, command?: { title: string, arguments?: unknown[] } }
interface LspHighlight { range: LspRange, kind?: number }
interface PasteChangeInfo { kind?: string, changes?: Change[] }

interface SemanticTokens { data?: number[] }

const SYM_ICON: Record<number, string> = { 2: 'M', 5: 'C', 6: 'ƒ', 7: 'P', 9: 'ƒ', 10: 'E', 11: 'I', 12: 'ƒ', 13: 'x', 14: 'c', 22: 'e', 26: 'T' };

export class LspFeatures {
  c: LspClient;
  ed: Editor;
  symbols: Sym[] = [];
  symbolsVersion = -1;
  highlights: { from: number, to: number, write: boolean }[] = [];
  inlays: LineMarks<{ label: string }>;
  lenses: LineMarks<{ label: string }>;
  /** Semantic tokens (length, highlighter class), anchored like the hints. */
  semantic: LineMarks<{ len: number, c: string }>;
  /** Lines the semantic tokens were asked for. */
  semRange: number[];
  actions: LspCodeAction[] = [];
  timers: Record<string, number>;
  widthCache: Map<string, number>;
  crumbs: HTMLElement;
  bulb: HTMLElement;
  /** Line the bulb belongs to; it is re-placed after every draw (inlay hints can widen the line). */
  bulbLine: number;
  offUpdate: () => void;
  offBefore: () => void;
  offZoom: () => void;
  offTypeFmt: () => void;
  offPasteFmt: () => void;
  offSet: () => void;
  offScroll: () => void;

  constructor(client: LspClient) {
    this.c = client;
    this.ed = client.ed;
    // Anchored to document offsets: they move with their text until the server answers again
    // (Enter above a function must not leave its "2 references" on the empty line).
    this.inlays = new LineMarks();
    this.lenses = new LineMarks();
    this.semantic = new LineMarks();
    this.semRange = [0, -1];
    this.timers = {};
    this.widthCache = new Map();
    const ed = this.ed;
    // Breadcrumbs bar and light bulb.
    this.crumbs = document.createElement('div');
    this.crumbs.className = 'ce-crumbs';
    this.crumbs.setAttribute('role', 'navigation');
    this.crumbs.setAttribute('aria-label', ed.phrases.breadcrumbs);
    ed.host.append(this.crumbs);
    this.bulb = document.createElement('div');
    this.bulb.className = 'ce-bulb';
    this.bulb.textContent = '💡';
    this.bulb.hidden = true;
    this.bulb.title = ed.phrases.codeActions;
    this.bulb.addEventListener('mousedown', (e) => { e.preventDefault(); this.showCodeActions(); });
    ed.els.layer.append(this.bulb);
    this.bulbLine = -1;
    this.offUpdate = ed.on('update', () => this.placeBulb());
    this.offBefore = ed.on<Change[]>('beforeChange', (ch) => { this.inlays.map(ch); this.lenses.map(ch); this.semantic.map(ch); });
    this.offZoom = ed.on('zoom', () => this.widthCache.clear());
    // Formatting while typing ("}" and ";") and of pasted text, by the server's rules.
    this.offTypeFmt = ed.on<string>('typed', (ch) => this.formatOnType(ch));
    this.offPasteFmt = ed.on<PasteChangeInfo>('change', (c) => { if (c.kind === 'paste') this.formatPasted(c.changes as Change[]); });
    // A new text: hints and lenses of the old one must not linger until the server answers.
    this.offSet = ed.on<PasteChangeInfo>('change', (c) => { if (c.kind === 'setValue' && (this.inlays.size || this.lenses.size || this.semantic.size)) { this.inlays.clear(); this.lenses.clear(); this.semantic.clear(); ed.render(); } });
    // Scrolled far from the lines whose semantic tokens are known: ask for the new ones.
    this.offScroll = ed.on('update', () => this.checkSemanticRange());
  }
  placeBulb() {
    if (this.bulb.hidden || this.bulbLine < 0 || this.bulbLine >= this.ed.doc.lineCount) return;
    // In the text layer just past the end of the line, so it never covers the gutter
    // (diagnostic dot, line number, fold arrow) and scrolls with the text.
    const c = this.ed.layout.coordsAt(this.ed.doc.lineEnd(this.bulbLine), -1);
    const top = c.y + (c.h - 16) / 2 + 'px', left = c.x + 8 + 'px';
    if (this.bulb.style.top !== top) this.bulb.style.top = top;
    if (this.bulb.style.left !== left) this.bulb.style.left = left;
  }
  get caps() { return this.c.capabilities; }
  later(key: string, ms: number, fn: () => void) { clearTimeout(this.timers[key]); this.timers[key] = window.setTimeout(fn, ms); }

  /** Called when the document or the selection changes. */
  refresh(docChanged: boolean) {
    const ed = this.ed;
    if (docChanged) {
      this.highlights = [];
      this.later('inlay', 450, () => this.loadInlays());
      this.later('lens', 900, () => this.loadLenses());
      this.later('sem', 350, () => this.loadSemantic());
      this.later('symbols', 500, () => this.loadSymbols());
    }
    this.later('hl', 250, () => this.loadHighlights());
    this.later('bulb', 350, () => this.loadActions());
    this.later('crumbs', 80, () => this.drawCrumbs());
    void ed;
  }
  dispose() {
    for (const t of Object.values(this.timers)) clearTimeout(t);
    this.crumbs.remove();
    this.bulb.remove();
    this.offUpdate();
    this.offBefore();
    this.offZoom();
    this.offTypeFmt();
    this.offPasteFmt();
    this.offSet();
    this.offScroll();
    this.ed.host.classList.remove('ce-has-crumbs');
    this.inlays.clear();
    this.lenses.clear();
  }

  /* -------------------------------------------------------------- edits */

  /** Applies LSP TextEdits for this document as one undoable step. */
  applyEdits(edits: LspTextEdit[], kind: string) {
    if (!edits?.length) return 0;
    const ed = this.ed;
    const changes = cleanChanges(edits.map((e) => ({ from: this.c.offset(e.range.start), to: this.c.offset(e.range.end), insert: e.newText })));
    // Carets move with the text (formatting around the caret must not make it jump).
    const ranges = ed.sel.ranges.map((r) => ({ anchor: mapPos(r.anchor, changes, -1), head: mapPos(r.head, changes, -1) }));
    ed.dispatch({ changes, selection: { ranges, main: ed.sel.main }, kind, scroll: false });
    return changes.length;
  }
  applyWorkspaceEdit(we: LspWorkspaceEdit | null | undefined, kind: string) {
    const edits = we?.changes?.[this.c.uri] ?? (we?.documentChanges ?? []).filter((d) => d.textDocument?.uri === this.c.uri).flatMap((d) => d.edits);
    return this.applyEdits(edits ?? [], kind);
  }

  /** Formats the document or the selection. */
  async format(selection: boolean) {
    const ed = this.ed, o = { tabSize: ed.options.tabSize, insertSpaces: ed.options.insertSpaces };
    const m = ed.mainRange;
    const ranged = selection && m.anchor !== m.head && this.caps.documentRangeFormattingProvider;
    if (!ranged && !this.caps.documentFormattingProvider) return false;
    const edits = await this.c.rpc.request<LspTextEdit[] | null>(ranged ? 'textDocument/rangeFormatting' : 'textDocument/formatting', {
      textDocument: { uri: this.c.uri }, options: o,
      ...(ranged ? { range: { start: this.c.position(Math.min(m.anchor, m.head)), end: this.c.position(Math.max(m.anchor, m.head)) } } : {}),
    }).catch(() => null);
    const n = this.applyEdits(edits ?? [], 'format');
    ed.announce(n ? ed.phrases.formatted : ed.phrases.alreadyFormatted);
    return true;
  }

  /** @param ch the character just typed */
  async formatOnType(ch: string) {
    const ed = this.ed, prov = this.caps.documentOnTypeFormattingProvider;
    if (!ed.options.formatOnType || !prov || this.c.state !== 'ready' || ed.sel.ranges.length !== 1) return;
    // A JavaScript server must not format a CSS document ("var(--a-b)" became "var(--a - b)").
    if (ed.lang.name !== this.c.langName) return;
    if (ch !== prov.firstTriggerCharacter && !(prov.moreTriggerCharacter ?? []).includes(ch)) return;
    const v = this.c.version, pos = ed.mainRange.head;
    const edits = await this.c.rpc.request<LspTextEdit[] | null>('textDocument/onTypeFormatting', {
      textDocument: { uri: this.c.uri }, position: this.c.position(pos), ch, options: { tabSize: ed.options.tabSize, insertSpaces: ed.options.insertSpaces },
    }).catch(() => null);
    if (v !== this.c.version || !edits?.length) return; // typed on meanwhile: too late
    this.applyEdits(edits, 'format-on-type');
  }
  /** @param changes the paste, in the text before it */
  async formatPasted(changes: Change[]) {
    const ed = this.ed;
    if (!ed.options.formatOnPaste || !this.caps.documentRangeFormattingProvider || this.c.state !== 'ready' || !changes?.length) return;
    if (ed.lang.name !== this.c.langName) return;
    // The pasted text in the document now: from the first change to the end of the last one.
    let d = 0, from = Infinity, to = 0;
    for (const c of changes) { const a = c.from + d; from = Math.min(from, a); to = Math.max(to, a + c.insert.length); d += c.insert.length - (c.to - c.from); }
    if (!(to > from)) return;
    const v = this.c.version;
    const edits = await this.c.rpc.request<LspTextEdit[] | null>('textDocument/rangeFormatting', {
      textDocument: { uri: this.c.uri }, range: { start: this.c.position(from), end: this.c.position(to) },
      options: { tabSize: ed.options.tabSize, insertSpaces: ed.options.insertSpaces },
    }).catch(() => null);
    if (v !== this.c.version || !edits?.length) return;
    this.applyEdits(edits, 'format-on-paste');
  }

  /* -------------------------------------------------------------- rename, references */

  async rename() {
    const ed = this.ed, pos = ed.mainRange.head;
    if (!this.caps.renameProvider) return false;
    let prep: PrepareRename | null = null;
    if (this.caps.renameProvider?.prepareProvider) {
      prep = await this.c.rpc.request<PrepareRename | null>('textDocument/prepareRename', { textDocument: { uri: this.c.uri }, position: this.c.position(pos) }).catch(() => null);
      if (!prep) { ed.announce(ed.phrases.cannotRename); return true; }
    }
    const range = prep?.range ?? prep;
    const from = range?.start ? this.c.offset(range.start) : pos;
    const current = prep?.placeholder ?? (range?.start ? ed.doc.slice(from, this.c.offset(range.end as LspPosition)) : '');
    const name = await renameBox(ed, from, current);
    if (!name) return true;
    const we = await this.c.rpc.request<LspWorkspaceEdit | null>('textDocument/rename', { textDocument: { uri: this.c.uri }, position: this.c.position(pos), newName: name }).catch(() => null);
    const n = this.applyWorkspaceEdit(we, 'lsp-edit');
    ed.announce(ed.phrases.renamed.replace('{n}', String(n)));
    return true;
  }
  /** Shift+F12. */
  async references(at?: number) {
    const ed = this.ed, pos = at ?? ed.mainRange.head;
    if (!this.caps.referencesProvider) return false;
    const res = await this.c.rpc.request<LspLocation[] | null>('textDocument/references', { textDocument: { uri: this.c.uri }, position: this.c.position(pos), context: { includeDeclaration: true } }).catch(() => null) ?? [];
    const items: ListItem[] = res.filter((l) => l.uri === this.c.uri).map((l) => {
      const from = this.c.offset((l.range as LspRange).start), line = ed.doc.lineAt(from);
      return { label: ed.doc.line(line).trim(), pos: from, icon: '↗' };
    });
    const word = ed.doc.slice(...wordSpan(ed, pos));
    ed.bottom.show('references', ed.phrases.referencesTitle.replace('{name}', word).replace('{n}', String(items.length)), items, ed.phrases.noResults);
    return true;
  }

  /* -------------------------------------------------------------- symbols */

  async loadSymbols() {
    if (!this.caps.documentSymbolProvider || this.c.state !== 'ready') return;
    const v = this.c.version;
    const res = await this.c.rpc.request<Sym[] | null>('textDocument/documentSymbol', { textDocument: { uri: this.c.uri } }).catch(() => null);
    if (v !== this.c.version || !Array.isArray(res)) return;
    this.symbols = res.map((s): Sym => (s.location ? { name: s.name, kind: s.kind, range: s.location.range, selectionRange: s.location.range, children: [] } : s));
    this.symbolsVersion = v;
    this.drawCrumbs();
  }
  /** Symbols enclosing an offset, outermost first. */
  pathAt(pos: number) {
    const path: Sym[] = [];
    let list = this.symbols;
    for (;;) {
      const s = list.find((x) => this.c.offset(x.range.start) <= pos && pos <= this.c.offset(x.range.end));
      if (!s) break;
      path.push(s);
      list = s.children ?? [];
    }
    return path;
  }
  drawCrumbs() {
    const ed = this.ed, on = ed.options.breadcrumbs && this.symbols.length > 0;
    ed.host.classList.toggle('ce-has-crumbs', on);
    this.crumbs.hidden = !on;
    if (!on) return;
    const path = this.pathAt(ed.mainRange.head);
    const parts: HTMLElement[] = [];
    const file = document.createElement('button');
    file.type = 'button';
    file.textContent = this.c.uri.split('/').pop() ?? '';
    file.addEventListener('click', () => this.goToSymbol());
    parts.push(file);
    for (const s of path) {
      const sep = document.createElement('span'); sep.className = 'ce-sep'; sep.textContent = '›';
      const b = document.createElement('button'); b.type = 'button';
      b.textContent = (SYM_ICON[s.kind] ? SYM_ICON[s.kind] + ' ' : '') + s.name;
      b.addEventListener('click', () => this.jump(s));
      parts.push(sep, b);
    }
    this.crumbs.replaceChildren(...parts);
  }
  jump(s: Sym) {
    const ed = this.ed, at = this.c.offset(s.selectionRange.start);
    ed.setSelection([{ anchor: at, head: this.c.offset(s.selectionRange.end) }], 0, { scroll: 'center', kind: 'reveal' });
    ed.flashLine(ed.doc.lineAt(at));
  }
  /** Ctrl+Shift+O. */
  async goToSymbol() {
    if (this.symbolsVersion !== this.c.version) await this.loadSymbols();
    const items: PickItem[] = [];
    const walk = (list: Sym[], parent: string) => {
      for (const s of list) {
        items.push({ label: s.name, detail: parent, icon: SYM_ICON[s.kind] ?? '·', run: () => this.jump(s) });
        walk(s.children ?? [], parent ? parent + ' › ' + s.name : s.name);
      }
    };
    walk(this.symbols, '');
    await quickPick(this.ed, { placeholder: this.ed.phrases.goToSymbol, items });
    return true;
  }

  /* -------------------------------------------------------------- highlights, actions */

  async loadHighlights() {
    const ed = this.ed;
    if (!this.caps.documentHighlightProvider || !ed.options.highlightOccurrences || this.c.state !== 'ready') return;
    const m = ed.mainRange;
    if (m.anchor !== m.head) { if (this.highlights.length) { this.highlights = []; ed.render(); } return; }
    const v = this.c.version;
    const res = await this.c.rpc.request<LspHighlight[] | null>('textDocument/documentHighlight', { textDocument: { uri: this.c.uri }, position: this.c.position(m.head) }).catch(() => null);
    if (v !== this.c.version) return;
    this.highlights = (res ?? []).map((h) => ({ from: this.c.offset(h.range.start), to: this.c.offset(h.range.end), write: h.kind === 3 }));
    ed.render();
  }
  async loadActions() {
    const ed = this.ed;
    if (!this.caps.codeActionProvider || !ed.options.codeActions || this.c.state !== 'ready') { this.bulb.hidden = true; return; }
    const m = ed.mainRange, line = ed.doc.lineAt(m.head);
    const from = Math.min(m.anchor, m.head), to = Math.max(m.anchor, m.head);
    const diags = this.c.diagnostics.filter((d) => ed.doc.lineAt(d.from) === line || (d.from <= to && d.to >= from));
    const v = this.c.version;
    const res = await this.c.rpc.request<LspCodeAction[] | null>('textDocument/codeAction', {
      textDocument: { uri: this.c.uri }, range: { start: this.c.position(from), end: this.c.position(to) },
      context: { diagnostics: diags.map((d) => ({ range: { start: this.c.position(d.from), end: this.c.position(d.to) }, message: d.message, code: d.code, severity: d.severity })) },
    }).catch(() => null);
    if (v !== this.c.version) return;
    // Only show the bulb for fixes and refactors at the caret; organize imports goes in the palette.
    this.actions = (res ?? []).filter((a) => a.edit || a.command);
    const useful = this.actions.filter((a) => a.kind !== 'source.organizeImports');
    if (!useful.length) { this.bulb.hidden = true; return; }
    this.bulbLine = line;
    this.bulb.hidden = false;
    this.placeBulb();
    this.bulb.dataset.fix = String(useful.some((a) => a.kind === 'quickfix'));
  }
  /** Ctrl+. or the bulb. */
  async showCodeActions() {
    if (!this.actions.length) await this.loadActions();
    const ed = this.ed;
    await quickPick(ed, {
      placeholder: ed.phrases.codeActions,
      items: this.actions.map((a) => ({ label: a.title, icon: a.kind === 'quickfix' ? '💡' : a.kind?.startsWith('source') ? '⚙' : '✎', detail: a.kind,
        run: () => { const n = this.applyWorkspaceEdit(a.edit, 'lsp-edit'); if (n) ed.announce(a.title); } })),
    });
    return true;
  }

  /* -------------------------------------------------------------- inlay hints, code lens */

  async loadInlays() {
    const ed = this.ed;
    if (!this.caps.inlayHintProvider || !ed.options.inlayHints || this.c.state !== 'ready') { if (this.inlays.size) { const old = this.sigs(); this.inlays.clear(); this.relayout(old); } return; }
    const v = this.c.version;
    const first = Math.max(0, ed.layout.lineAtRow(Math.floor(ed.els.scroller.scrollTop / ed.lineHeight)) - 300);
    const last = Math.min(ed.doc.lineCount - 1, first + 900);
    const res = await this.c.rpc.request<LspInlayHint[] | null>('textDocument/inlayHint', { textDocument: { uri: this.c.uri }, range: { start: { line: first, character: 0 }, end: { line: last, character: ed.doc.line(last).length } } }).catch(() => null);
    if (v !== this.c.version) return;
    const old = this.sigs();
    this.inlays.set((res ?? []).map((h) => ({
      pos: this.c.offset(h.position), assoc: 1,
      value: { label: (typeof h.label === 'string' ? h.label : h.label.map((p) => p.value).join('')).trim() },
    })));
    this.relayout(old);
  }
  async loadLenses() {
    const ed = this.ed;
    if (!this.caps.codeLensProvider || !ed.options.codeLens || this.c.state !== 'ready') { if (this.lenses.size) { const old = this.sigs(); this.lenses.clear(); this.relayout(old); } return; }
    const v = this.c.version;
    const res = await this.c.rpc.request<LspCodeLens[] | null>('textDocument/codeLens', { textDocument: { uri: this.c.uri } }).catch(() => null);
    if (v !== this.c.version) return;
    const old = this.sigs();
    const marks: LineMark<{ label: string }>[] = [];
    for (const l of res ?? []) {
      if (!l.command) continue;
      const n = Number(l.command.arguments?.[0]);
      const label = Number.isFinite(n) ? ed.phrases.referencesCount.replace('{n}', String(n)) : l.command.title;
      // assoc 1: a line break typed right before the declaration pushes the lens down with it.
      marks.push({ pos: this.c.offset(l.range.start), assoc: 1, value: { label } });
    }
    this.lenses.set(marks);
    this.relayout(old);
  }
  /** Width of a hint label (cached: the widget provider runs for every line drawn). */
  labelWidth(label: string, scale: number) {
    const k = scale + label;
    let w = this.widthCache.get(k);
    if (w === undefined) { w = Math.ceil(this.ed.measurer.width(label, '') * scale); if (this.widthCache.size > 2000) this.widthCache.clear(); this.widthCache.set(k, w); }
    return w;
  }
  /** Hints and lenses per line, to re-lay out only what changed. */
  sigs(): Map<number, string> {
    const doc = this.ed.doc, label = (v: { label: string }) => v.label, out = this.inlays.signatures(doc, label);
    for (const [l, s] of this.lenses.signatures(doc, label)) out.set(l, (out.get(l) ?? '') + '#' + s);
    for (const [l, s] of this.semantic.signatures(doc, (v) => v.len + v.c)) out.set(l, (out.get(l) ?? '') + '$' + s);
    return out;
  }

  /* -------------------------------------------------------------- semantic tokens */

  visibleLines() {
    const ed = this.ed, lay = ed.layout, s = ed.els.scroller;
    const a = lay.lineAtRow(Math.floor(s.scrollTop / lay.lineHeight));
    return [a, lay.lineAtRow(Math.floor((s.scrollTop + s.clientHeight) / lay.lineHeight))];
  }
  checkSemanticRange() {
    if (!this.caps.semanticTokensProvider?.range || !this.ed.options.semanticHighlighting) return;
    const [a, b] = this.visibleLines();
    if (a < this.semRange[0] || b > this.semRange[1]) this.later('sem', 120, () => this.loadSemantic());
  }
  async loadSemantic() {
    const ed = this.ed, prov = this.caps.semanticTokensProvider;
    if (!prov || !ed.options.semanticHighlighting || this.c.state !== 'ready') {
      if (this.semantic.size) { const old = this.sigs(); this.semantic.clear(); this.relayout(old); }
      return;
    }
    const v = this.c.version, [va, vb] = this.visibleLines();
    const first = Math.max(0, va - 300), last = Math.min(ed.doc.lineCount - 1, vb + 300);
    const res = prov.range
      ? await this.c.rpc.request<SemanticTokens | null>('textDocument/semanticTokens/range', { textDocument: { uri: this.c.uri }, range: { start: { line: first, character: 0 }, end: { line: last, character: ed.doc.line(last).length } } }).catch(() => null)
      : await this.c.rpc.request<SemanticTokens | null>('textDocument/semanticTokens/full', { textDocument: { uri: this.c.uri } }).catch(() => null);
    if (v !== this.c.version || !res) return;
    const types = prov.legend?.tokenTypes ?? [], mods = prov.legend?.tokenModifiers ?? [];
    const marks: LineMark<{ len: number, c: string }>[] = [];
    const d = res.data ?? [];
    for (let i = 0, line = 0, ch = 0; i + 4 < d.length; i += 5) {
      line += d[i]; ch = d[i] ? d[i + 1] : ch + d[i + 1];
      const names = mods.filter((_m, k) => d[i + 4] & (1 << k));
      const c = classFor(types[d[i + 3]] ?? '', names);
      if (c) marks.push({ pos: this.c.offset({ line, character: ch }), assoc: 1, value: { len: d[i + 2], c } });
    }
    const old = this.sigs();
    this.semantic.set(marks);
    this.semRange = prov.range ? [first, last] : [0, ed.doc.lineCount];
    this.relayout(old);
  }
  /** The line's tokens with the semantic ones laid over. */
  semanticFor(line: number, tokens: Token[]) {
    const marks = this.ed.options.semanticHighlighting ? this.semantic.get(this.ed.doc, line) : undefined;
    if (!marks) return tokens;
    const ls = this.ed.doc.lineStart(line), len = this.ed.doc.line(line).length;
    const ranges = marks.map((m) => ({ from: m.pos - ls, to: Math.min(len, m.pos - ls + m.value.len), c: m.value.c }))
      .filter((r) => r.from >= 0 && r.to > r.from).sort((x, y) => x.from - y.from);
    return overlay(tokens, ranges);
  }
  /** A signature of the semantic tokens on a line (part of the line's layout key). */
  semanticSig(line: number) {
    const marks = this.ed.options.semanticHighlighting ? this.semantic.get(this.ed.doc, line) : undefined;
    if (!marks) return '';
    const ls = this.ed.doc.lineStart(line);
    return marks.map((m) => (m.pos - ls) + m.value.c + m.value.len).join(',');
  }
  /** Re-lays out only the lines whose hints or lenses changed (line keys include the widgets).
   * @param old sigs() before the update */
  relayout(old: Map<number, string>) {
    const ed = this.ed, n = ed.doc.lineCount, now = this.sigs();
    let any = false;
    for (const i of new Set([...old.keys(), ...now.keys()])) if (i < n && old.get(i) !== now.get(i)) { ed.layout.exact[i] = 0; any = true; }
    if (!any) return;
    ed.keepAnchor(() => {});
    ed.render();
    ed.scheduleMeasure();
  }
  /** Inline widgets for a line: inlay hints, and a code lens at the end. */
  widgets(line: number, text: string, limit = text.length) {
    const ed = this.ed, out: InlineWidget[] = [];
    const ls = ed.doc.lineStart(line);
    for (const h of ed.options.inlayHints ? this.inlays.get(ed.doc, line) ?? [] : []) {
      const col = h.pos - ls;
      if (col < 0 || col > limit) continue; // past the end, or in the hidden rest of a long line
      out.push({ col, width: this.labelWidth(h.value.label, 0.82) + 10, cls: 'ce-inlay', data: { kind: 'inlay', label: h.value.label } });
    }
    // Above the line (a block of its own) instead, when codeLensPosition is 'above'.
    const lens = ed.options.codeLens && ed.options.codeLensPosition !== 'above' ? this.lenses.get(ed.doc, line)?.[0] : null;
    if (lens) out.push({ col: text.length, width: this.labelWidth(lens.value.label, 0.8) + 16, cls: 'ce-lens', data: { kind: 'lens', label: lens.value.label, pos: lens.pos } });
    return out;
  }
}

/** Word span around a position. */
function wordSpan(ed: Editor, pos: number): [number, number] {
  const line = ed.doc.lineAt(pos), ls = ed.doc.lineStart(line), text = ed.doc.line(line);
  let a = pos - ls, b = a;
  while (a > 0 && /[\w$]/.test(text[a - 1])) a--;
  while (b < text.length && /[\w$]/.test(text[b])) b++;
  return [ls + a, ls + b];
}
