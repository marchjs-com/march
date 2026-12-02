// LSP client for the editor. Speaks JSON-RPC over any transport (Worker,
// MessagePort, WebSocket) and provides: incremental document sync,
// completion (as a completion source), hover cards, diagnostics (squiggles,
// F8 / Shift+F8), signature help and go to definition (F12).
import { JsonRpc } from './jsonrpc.ts';
import type { Transport } from './jsonrpc.ts';
import { renderMarkdown, MARKDOWN_CSS } from './markdown.ts';
import type { MarkdownContent, MarkupContent } from './markdown.ts';
import { mapPos } from '../state/changes.ts';
import type { Change } from '../state/changes.ts';
import { makeUi } from '../features/values/popup.ts';
import { LspFeatures } from './features.ts';
import type { Editor, VisibleRow } from '../editor.ts';
import type { Rect } from '../view/dom-renderer.ts';
import type { CompletionContext, CompletionItem, CompletionSource, ItemKind } from '../features/complete/sources.ts';
import { liveSheet } from '../march-csp.ts';

export type LspPosition = { line: number, character: number };
export type LspRange = { start: LspPosition, end: LspPosition };
export type Diagnostic = { from: number, to: number, severity: number, message: string, source?: string, code?: string | number };

/** A diagnostic as the server sends it. */
export interface LspDiagnostic { range: LspRange, severity?: number, message: string, source?: string, code?: string | number }
export interface PublishDiagnosticsParams { uri: string, diagnostics: LspDiagnostic[], version?: number | null }
export interface LspTextEdit { range: LspRange, newText: string }
export interface LspLocation { uri?: string, range?: LspRange, targetUri?: string, targetSelectionRange?: LspRange, targetRange?: LspRange }
export interface LspCompletionItem {
  label: string, kind?: number, detail?: string, labelDetails?: { description?: string },
  documentation?: string | MarkupContent, textEdit?: { newText: string }, insertText?: string, filterText?: string, insertTextFormat?: number,
}
export interface LspCompletionList { items?: LspCompletionItem[] }
export interface LspHover { contents?: MarkdownContent }
export interface LspParameter { label: string | [number, number], documentation?: string | MarkupContent }
export interface LspSignature { label: string, parameters?: LspParameter[], activeParameter?: number, documentation?: string | MarkupContent }
export interface LspSignatureHelp { signatures?: LspSignature[], activeSignature?: number, activeParameter?: number }
export interface LspSemanticLegend { tokenTypes: string[], tokenModifiers: string[] }
/** The parts of the server's capabilities this client reads. */
export interface ServerCapabilities {
  textDocumentSync?: number | { change?: number },
  completionProvider?: { triggerCharacters?: string[] },
  hoverProvider?: unknown,
  signatureHelpProvider?: { triggerCharacters?: string[], retriggerCharacters?: string[] },
  definitionProvider?: unknown,
  documentFormattingProvider?: unknown,
  documentRangeFormattingProvider?: unknown,
  documentOnTypeFormattingProvider?: { firstTriggerCharacter: string, moreTriggerCharacter?: string[] },
  renameProvider?: { prepareProvider?: boolean },
  referencesProvider?: unknown,
  documentSymbolProvider?: unknown,
  documentHighlightProvider?: unknown,
  codeActionProvider?: unknown,
  inlayHintProvider?: unknown,
  codeLensProvider?: unknown,
  semanticTokensProvider?: { range?: unknown, legend?: LspSemanticLegend },
}
export type LspState = 'starting' | 'ready' | 'error' | 'closed';
export interface LspOptions {
  transport: Transport, uri?: string, languageId?: string, rootUri?: string | null, initializationOptions?: unknown, name?: string,
}
/** The payload of the editor's change event, as far as the client reads it. */
export interface ChangeEventInfo { kind?: string, changes?: Change[] }
export interface SyncChange { range?: LspRange, text: string }

const KIND: Record<number, ItemKind> = {
  1: 'text', 2: 'method', 3: 'function', 4: 'function', 5: 'property', 6: 'variable', 7: 'class', 8: 'class', 9: 'module',
  10: 'property', 11: 'unit', 12: 'value', 13: 'class', 14: 'keyword', 15: 'snippet', 16: 'color', 17: 'text', 18: 'text',
  19: 'text', 20: 'value', 21: 'variable', 22: 'class', 23: 'property', 24: 'keyword', 25: 'class',
};

let cssInjected = false;

export class LspClient {
  ed: Editor;
  uri: string;
  languageId: string;
  /** The editor language this server is for (its features stay quiet for other languages). */
  langName: string;
  name: string;
  /** set by dispose (a start still in flight must not bind afterwards) */
  disposed: boolean;
  rpc: JsonRpc;
  opts: LspOptions;
  version: number;
  capabilities: ServerCapabilities;
  state: LspState;
  diagnostics: Diagnostic[];
  /** incremental changes collected before an edit */
  pendingChanges: SyncChange[] | null;
  disposers: (() => void)[];
  sigEl: HTMLElement;
  source: CompletionSource | null;
  hoverEl: HTMLElement | null;
  features: LspFeatures | null;
  hoverAbort: AbortController | null;
  sigAbort: AbortController | null;
  hoverHide: number;
  ready: Promise<void>;

  constructor(ed: Editor, opts: LspOptions) {
    this.ed = ed;
    this.uri = opts.uri ?? 'file:///main.ts';
    this.languageId = opts.languageId ?? 'typescript';
    this.langName = ed.lang.name;
    this.name = opts.name ?? 'lsp';
    this.disposed = false;
    this.rpc = new JsonRpc(opts.transport);
    this.opts = opts;
    this.version = 1;
    this.capabilities = {};
    this.state = 'starting';
    this.diagnostics = [];
    this.pendingChanges = null;
    this.disposers = [];
    if (!cssInjected) {
      cssInjected = true;
      liveSheet(MARKDOWN_CSS + LSP_CSS);
    }
    this.sigEl = document.createElement('div');
    this.sigEl.className = 'ce-vpop ce-sighelp';
    this.sigEl.hidden = true;
    ed.host.append(this.sigEl);
    this.source = null;
    this.hoverEl = null;
    this.features = null;
    this.hoverAbort = null;
    this.sigAbort = null;
    this.hoverHide = 0;
    this.ready = this.start();
  }

  /* ------------------------------------------------------------ lifecycle */

  async start() {
    const ed = this.ed;
    this.rpc.onNotification<PublishDiagnosticsParams>('textDocument/publishDiagnostics', (p) => this.onDiagnostics(p));
    this.rpc.onNotification<{ message: string }>('window/logMessage', (p) => console.debug(`[${this.name}]`, p.message));
    this.rpc.onRequest<{ items?: unknown[] }>('workspace/configuration', (p) => (p.items ?? []).map(() => null));
    this.rpc.onRequest('client/registerCapability', () => null);
    this.rpc.onRequest('window/workDoneProgress/create', () => null);
    try {
      const res = await this.rpc.request<{ capabilities?: ServerCapabilities } | null>('initialize', {
        processId: null,
        clientInfo: { name: 'march-editor' },
        rootUri: this.opts.rootUri ?? null,
        initializationOptions: this.opts.initializationOptions,
        capabilities: {
          textDocument: {
            synchronization: { dynamicRegistration: false, didSave: false },
            completion: { completionItem: { snippetSupport: true, documentationFormat: ['markdown', 'plaintext'] }, contextSupport: true },
            hover: { contentFormat: ['markdown', 'plaintext'] },
            signatureHelp: { signatureInformation: { documentationFormat: ['markdown', 'plaintext'], parameterInformation: { labelOffsetSupport: true } } },
            definition: {},
            publishDiagnostics: { relatedInformation: false },
          },
          general: { positionEncodings: ['utf-16'] },
        },
      });
      // Disposed while the server was answering (the demo switched to CSS right after opening a
      // JavaScript sample): binding now would leave its listeners on an editor it no longer serves.
      if (this.disposed) return;
      this.capabilities = res?.capabilities ?? {};
      this.rpc.notify('initialized', {});
      this.rpc.notify('textDocument/didOpen', { textDocument: { uri: this.uri, languageId: this.languageId, version: this.version, text: ed.getValue() } });
      this.state = 'ready';
    } catch (e) {
      this.state = 'error';
      ed.emit('lspStatus', this.status());
      throw e;
    }
    this.bind();
    ed.emit('lspStatus', this.status());
  }
  status() {
    const c = [0, 0, 0, 0, 0];
    for (const d of this.diagnostics) c[d.severity] = (c[d.severity] ?? 0) + 1;
    return { state: this.state, name: this.name, errors: c[1], warnings: c[2], infos: c[3] + c[4] };
  }
  async dispose() {
    this.disposed = true;
    for (const d of this.disposers) d();
    this.disposers = [];
    this.diagnostics = [];
    this.hideHover();
    this.sigEl.remove();
    const ed = this.ed;
    const i = this.source ? ed.options.completionSources.indexOf(this.source) : -1;
    if (i >= 0) ed.options.completionSources.splice(i, 1);
    if (ed.lsp === this) ed.lsp = null;
    ed.render();
    if (this.state === 'ready') {
      try { this.rpc.notify('textDocument/didClose', { textDocument: { uri: this.uri } }); await Promise.race([this.rpc.request('shutdown', null), new Promise((r) => setTimeout(r, 300))]); this.rpc.notify('exit', null); } catch { /* closing */ }
    }
    this.state = 'closed';
    this.rpc.close();
    ed.emit('lspStatus', this.status());
  }

  /* ------------------------------------------------------------ positions */

  position(off: number): LspPosition { const p = this.ed.doc.pos(off); return { line: p.line, character: p.col }; }
  offset(p: LspPosition) {
    const doc = this.ed.doc, line = Math.max(0, Math.min(doc.lineCount - 1, p.line));
    return doc.lineStart(line) + Math.max(0, Math.min(doc.line(line).length, p.character));
  }

  /* ------------------------------------------------------------ wiring */

  bind() {
    const ed = this.ed;
    const on = <P = unknown>(name: string, fn: (payload: P) => void) => this.disposers.push(ed.on<P>(name, fn));
    const full = this.capabilities.textDocumentSync === 1 || (this.capabilities.textDocumentSync as { change?: number } | undefined)?.change === 1;
    // Incremental sync: ranges are taken from the document *before* the edit,
    // sent last-first so each range is still valid when the server applies it.
    on<Change[]>('beforeChange', (changes) => {
      if (full) return;
      const out: SyncChange[] = [];
      for (let i = changes.length - 1; i >= 0; i--) {
        const c = changes[i];
        out.push({ range: { start: this.position(c.from), end: this.position(c.to) }, text: c.insert });
      }
      (this.pendingChanges ??= []).push(...out);
    });
    on<ChangeEventInfo>('change', (c) => {
      const contentChanges: SyncChange[] = full || c.kind === 'setValue' || !this.pendingChanges ? [{ text: ed.getValue() }] : this.pendingChanges;
      this.pendingChanges = null;
      this.version++;
      this.rpc.notify('textDocument/didChange', { textDocument: { uri: this.uri, version: this.version }, contentChanges });
      // Keep squiggles in place until the server sends new ones.
      if (c.changes?.length) {
        this.diagnostics = this.diagnostics.map((d) => ({ ...d, from: mapPos(d.from, c.changes as Change[], -1), to: mapPos(d.to, c.changes as Change[], 1) }));
      }
    });
    on<string>('typed', (text) => this.onTyped(text));
    on('selection', () => { if (!this.sigEl.hidden) this.signatureHelp(true); this.features?.refresh(false); });
    on<ChangeEventInfo>('change', (c) => { if (c.kind !== 'value-preview') this.features?.refresh(true); });
    this.features = new LspFeatures(this);
    this.features.refresh(true);
    this.disposers.push(() => { this.features?.dispose(); this.features = null; });
    on('blur', () => { this.hideSignature(); this.hideHover(); });
    // Completion source.
    const source: CompletionSource = {
      id: this.name,
      triggerCharacters: this.capabilities.completionProvider?.triggerCharacters ?? [],
      inStrings: true, // literal types: type Size = "small" | "large" → suggestions inside the quotes
      complete: (ctx: CompletionContext) => this.complete(ctx),
    };
    this.source = source;
    if (this.capabilities.completionProvider) ed.options.completionSources.push(source);
    // Squiggles.
    const deco = (_ed: Editor, visible: VisibleRow[], out: Rect[]) => {
      if (!ed.options.diagnostics || !this.diagnostics.length || !visible.length) return;
      const lo = visible[0].ls, hi = ed.doc.lineEnd(visible[visible.length - 1].line);
      for (const d of this.diagnostics) {
        if (d.to < lo || d.from > hi) continue;
        const to = d.to > d.from ? d.to : Math.min(ed.doc.length, d.from + 1);
        for (const v of visible) ed.rowRects(v, d.from, to, 'ce-diag ce-diag-' + d.severity, out);
      }
    };
    ed.decorationSources.push(deco);
    this.disposers.push(() => { const i = ed.decorationSources.indexOf(deco); if (i >= 0) ed.decorationSources.splice(i, 1); });
    // Hover.
    const scroller = ed.els.scroller;
    let timer = 0;
    const move = (e: MouseEvent) => {
      clearTimeout(timer);
      if (e.buttons) return;
      if (this.hoverEl && this.hoverEl.contains(e.target as Node)) return;
      const x = e.clientX, y = e.clientY;
      timer = window.setTimeout(() => this.hoverAt(x, y), 350);
    };
    const leave = (e: MouseEvent) => { clearTimeout(timer); if (!this.hoverEl?.contains(e.relatedTarget as Node | null)) this.hideHoverSoon(); };
    scroller.addEventListener('mousemove', move);
    scroller.addEventListener('mouseleave', leave);
    this.disposers.push(() => { scroller.removeEventListener('mousemove', move); scroller.removeEventListener('mouseleave', leave); clearTimeout(timer); });
    const keys = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !this.sigEl.hidden) { this.hideSignature(); return true; }
      this.hideHover();
      return false;
    };
    ed.keyInterceptors.unshift(keys);
    this.disposers.push(() => { const i = ed.keyInterceptors.indexOf(keys); if (i >= 0) ed.keyInterceptors.splice(i, 1); });
    ed.lsp = this;
  }

  /* ------------------------------------------------------------ features */

  async complete(ctx: CompletionContext): Promise<CompletionItem[]> {
    if (this.state !== 'ready') return [];
    const res = await this.rpc.request<LspCompletionItem[] | LspCompletionList | null>('textDocument/completion', {
      textDocument: { uri: this.uri }, position: this.position(ctx.pos),
      context: ctx.triggerCharacter ? { triggerKind: 2, triggerCharacter: ctx.triggerCharacter } : { triggerKind: ctx.explicit ? 1 : 3 },
    }, ctx.signal).catch(() => null);
    const items = Array.isArray(res) ? res : res?.items ?? [];
    return items.slice(0, 1000).map((x, i): CompletionItem => {
      const text = x.textEdit?.newText ?? x.insertText ?? x.label;
      const doc = typeof x.documentation === 'string' ? x.documentation : x.documentation?.value;
      return {
        label: x.label, kind: KIND[x.kind as number] ?? 'text', detail: x.detail ?? x.labelDetails?.description,
        doc: [x.detail, doc].filter(Boolean).join('\n\n') || undefined,
        filterText: x.filterText,
        ...(x.insertTextFormat === 2 ? { snippet: text } : { insert: text }),
        boost: 1.2 - Math.min(1, i / 400), // the server's order (sortText) counts
      };
    });
  }

  /** Hover card: diagnostics under the pointer and the server's hover. */
  async hoverAt(x: number, y: number) {
    const ed = this.ed;
    if (this.state !== 'ready' || ed.values.card) return; // value previews (images, links) win
    const p = ed.posFromClient(x, y);
    const o = ed.els.layer.getBoundingClientRect(), c = ed.layout.coordsAt(p.pos, p.side);
    if (Math.abs(o.left + c.x - x) > ed.measurer.cell('') * 1.5 || y < o.top + c.y || y > o.top + c.y + c.h) { this.hideHoverSoon(); return; }
    const diags = ed.options.diagnostics ? ed.allDiagnostics().filter((d) => d.from <= p.pos && p.pos <= Math.max(d.to, d.from + 1)) : [];
    let hover: LspHover | null = null;
    if (ed.options.hoverInfo && this.capabilities.hoverProvider) {
      this.hoverAbort?.abort();
      this.hoverAbort = new AbortController();
      hover = await this.rpc.request<LspHover | null>('textDocument/hover', { textDocument: { uri: this.uri }, position: this.position(p.pos) }, this.hoverAbort.signal).catch(() => null);
    }
    if (!diags.length && !hover?.contents) { this.hideHoverSoon(); return; }
    const ui = makeUi();
    const card = ui.el('div', 'ce-vpop ce-hovercard ce-lsphover');
    card.setAttribute('role', 'tooltip');
    for (const d of diags) {
      const row = ui.el('div', 'ce-diagmsg ce-diagmsg-' + d.severity, [ui.el('span', 'ce-diagicon', [d.severity === 1 ? '●' : d.severity === 2 ? '▲' : 'i']), d.message]);
      if (d.source || d.code) row.append(ui.el('span', 'ce-diagsrc', [` ${d.source ?? ''}${d.code ? `(${d.code})` : ''}`]));
      card.append(row);
    }
    if (hover?.contents) card.append(renderMarkdown(hover.contents, 'ts'));
    this.hideHover();
    this.hoverEl = card;
    card.addEventListener('mouseleave', () => this.hideHoverSoon());
    card.addEventListener('mouseenter', () => clearTimeout(this.hoverHide));
    ed.host.append(card);
    const hr = ed.host.getBoundingClientRect(), pr = card.getBoundingClientRect();
    let top = o.top + c.y - hr.top - pr.height - 4;
    if (top < 4) top = o.top + c.y + c.h - hr.top + 4;
    card.style.left = Math.max(4, Math.min(o.left + c.x - hr.left - 8, hr.width - pr.width - 4)) + 'px';
    card.style.top = top + 'px';
  }
  hideHoverSoon() { clearTimeout(this.hoverHide); this.hoverHide = window.setTimeout(() => { if (!this.hoverEl?.matches(':hover')) this.hideHover(); }, 200); }
  hideHover() { this.hoverEl?.remove(); this.hoverEl = null; }

  onTyped(text: string) {
    const sh = this.capabilities.signatureHelpProvider;
    if (!sh || !this.ed.options.signatureHelp) return;
    const triggers = [...(sh.triggerCharacters ?? []), ...(sh.retriggerCharacters ?? [])];
    if (triggers.includes(text)) this.signatureHelp(!this.sigEl.hidden);
    else if (text === ')' && !this.sigEl.hidden) this.signatureHelp(true);
  }
  async signatureHelp(retrigger: boolean) {
    const ed = this.ed;
    if (this.state !== 'ready' || !ed.options.signatureHelp) return;
    this.sigAbort?.abort();
    this.sigAbort = new AbortController();
    const pos = ed.mainRange.head;
    const res = await this.rpc.request<LspSignatureHelp | null>('textDocument/signatureHelp', {
      textDocument: { uri: this.uri }, position: this.position(pos), context: { triggerKind: retrigger ? 3 : 2, isRetrigger: retrigger },
    }, this.sigAbort.signal).catch(() => null);
    if (!res?.signatures?.length) { this.hideSignature(); return; }
    const sig = res.signatures[res.activeSignature ?? 0] ?? res.signatures[0];
    const active = sig.activeParameter ?? res.activeParameter ?? 0;
    const ui = makeUi();
    const label = ui.el('div', 'ce-siglabel');
    const param = sig.parameters?.[active];
    let range: number[] | null = null;
    if (param) range = Array.isArray(param.label) ? param.label : [sig.label.indexOf(param.label), sig.label.indexOf(param.label) + String(param.label).length];
    if (range && range[0] >= 0) label.append(sig.label.slice(0, range[0]), ui.el('b', '', [sig.label.slice(range[0], range[1])]), sig.label.slice(range[1]));
    else label.append(sig.label);
    const parts = [label];
    if (res.signatures.length > 1) parts.unshift(ui.el('span', 'ce-sigcount', [`${(res.activeSignature ?? 0) + 1}/${res.signatures.length}`]));
    const pdoc = param?.documentation, sdoc = sig.documentation;
    if (pdoc) parts.push(renderMarkdown(typeof pdoc === 'string' ? pdoc : pdoc));
    else if (sdoc) parts.push(renderMarkdown(typeof sdoc === 'string' ? sdoc : sdoc));
    this.sigEl.replaceChildren(...parts);
    this.sigEl.hidden = false;
    const c = ed.layout.coordsAt(pos, 1), o = ed.els.layer.getBoundingClientRect(), hr = ed.host.getBoundingClientRect();
    const h = this.sigEl.offsetHeight;
    let top = o.top + c.y - hr.top - h - 4;
    if (top < 4) top = o.top + c.y + c.h - hr.top + 4;
    this.sigEl.style.left = Math.max(4, Math.min(o.left + c.x - hr.left - 12, hr.width - this.sigEl.offsetWidth - 4)) + 'px';
    this.sigEl.style.top = top + 'px';
  }
  hideSignature() { this.sigEl.hidden = true; }

  onDiagnostics(p: PublishDiagnosticsParams) {
    if (p.uri !== this.uri) return;
    if (p.version !== undefined && p.version !== null && p.version < this.version) return; // stale
    this.diagnostics = p.diagnostics.map((d) => ({
      from: this.offset(d.range.start), to: this.offset(d.range.end), severity: d.severity ?? 1, message: d.message, source: d.source, code: d.code,
    })).sort((a, b) => a.from - b.from);
    if (this.ed.options.diagnosticLines) this.ed.keepAnchor(() => this.ed.layout.invalidateAll());
    this.ed.render();
    this.ed.emit('lspStatus', this.status());
    if (this.ed.bottom.kind === 'problems' && !this.ed.bottom.el.hidden) this.ed.execCommand('showProblems');
  }
  /** F8 / Shift+F8. */
  nextProblem(dir: number) {
    const ed = this.ed, list = ed.allDiagnostics();
    if (!list.length || !ed.options.diagnostics) return false;
    const head = ed.mainRange.head;
    let d = dir > 0 ? list.find((x) => x.from > head) : [...list].reverse().find((x) => x.from < head);
    d ??= dir > 0 ? list[0] : list[list.length - 1];
    ed.setSelection([{ anchor: d.from, head: d.from }], 0, { scroll: 'center', kind: 'reveal' });
    ed.flash(d.from, Math.max(d.to, d.from + 1));
    ed.announce(d.message);
    // Show the message next to the caret.
    setTimeout(() => {
      const c = ed.layout.coordsAt(d.from, 1), o = ed.els.layer.getBoundingClientRect();
      this.hoverAt(o.left + c.x + 2, o.top + c.y + c.h / 2);
    }, 60);
    return true;
  }
  /** Alt+F12: shows the definition in place (another file's text comes from the loadUri option). */
  async peekDefinition() {
    const ed = this.ed;
    if (this.state !== 'ready' || !this.capabilities.definitionProvider) return false;
    const res = await this.rpc.request<LspLocation | LspLocation[] | null>('textDocument/definition', { textDocument: { uri: this.uri }, position: this.position(ed.mainRange.head) }).catch(() => null);
    const loc = Array.isArray(res) ? res[0] : res;
    if (!loc) { ed.announce(ed.phrases.noDefinition); return false; }
    const uri = (loc.uri ?? loc.targetUri) as string, range = (loc.range ?? loc.targetSelectionRange ?? loc.targetRange) as LspRange;
    const name = uri.split('/').pop() ?? uri;
    const title = ed.phrases.peekTitle.replace('{file}', name).replace('{n}', String(range.start.line + 1));
    if (uri === this.uri) {
      ed.peek.show({ text: ed.getValue(), language: ed.lang.name, from: this.offset(range.start), to: this.offset(range.end), title });
      return true;
    }
    const text = ed.options.loadUri ? await ed.options.loadUri(uri) : null;
    if (text == null) { ed.emit('openUri', { uri, range }); return true; }
    // Offsets in the other text, from its own line starts.
    const lines = text.split('\n'), at = (p: LspPosition) => lines.slice(0, p.line).reduce((n, l) => n + l.length + 1, 0) + p.character;
    ed.peek.show({ text, language: ed.lang.name, from: at(range.start), to: at(range.end), title, uri });
    return true;
  }
  /** F12: jumps to the definition (other files are reported with the openUri event). */
  async goToDefinition() {
    const ed = this.ed;
    if (this.state !== 'ready' || !this.capabilities.definitionProvider) return false;
    const res = await this.rpc.request<LspLocation | LspLocation[] | null>('textDocument/definition', { textDocument: { uri: this.uri }, position: this.position(ed.mainRange.head) }).catch(() => null);
    const loc = Array.isArray(res) ? res[0] : res;
    if (!loc) { ed.announce(ed.phrases.noDefinition); return false; }
    const uri = (loc.uri ?? loc.targetUri) as string, range = (loc.range ?? loc.targetSelectionRange ?? loc.targetRange) as LspRange;
    if (uri !== this.uri) { ed.emit('openUri', { uri, range }); return true; }
    const at = this.offset(range.start);
    ed.setSelection([{ anchor: at, head: this.offset(range.end) }], 0, { scroll: 'center', kind: 'reveal' });
    ed.flashLine(range.start.line);
    return true;
  }
}

/** Connects an editor to a language server. */
export function connectLsp(ed: Editor, opts: LspOptions) {
  ed.lsp?.dispose();
  return new LspClient(ed, opts);
}

const LSP_CSS = `
.ce-diag{background-repeat:repeat-x;background-position:0 100%;background-size:6px 3px}
.ce-diag-1{background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='6' height='3'%3E%3Cpath d='M0 3 L1.5 0 L3 3 L4.5 0 L6 3' fill='none' stroke='%23e11d48' stroke-width='1'/%3E%3C/svg%3E")}
.ce-diag-2{background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='6' height='3'%3E%3Cpath d='M0 3 L1.5 0 L3 3 L4.5 0 L6 3' fill='none' stroke='%23d97706' stroke-width='1'/%3E%3C/svg%3E")}
.ce-diag-3,.ce-diag-4{background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='6' height='3'%3E%3Cpath d='M0 2.5 H6' stroke='%232563eb' stroke-width='1' stroke-dasharray='1 2'/%3E%3C/svg%3E")}
.ce-lsphover{max-width:460px;max-height:320px;overflow:auto;gap:6px}
.ce-diagmsg{display:flex;gap:6px;align-items:baseline;font:13px/1.35 system-ui,sans-serif}
.ce-diagicon{flex:none;font-size:11px}
.ce-diagmsg-1 .ce-diagicon{color:#e11d48} .ce-diagmsg-2 .ce-diagicon{color:#d97706} .ce-diagmsg-3 .ce-diagicon,.ce-diagmsg-4 .ce-diagicon{color:#2563eb}
.ce-diagsrc{color:var(--ce-gutter-fg,#999);font-size:12px}
.ce-sighelp{position:absolute;z-index:26;max-width:520px;padding:6px 10px;gap:4px}
.ce-sighelp[hidden]{display:none}
.ce-siglabel{font:13px var(--ce-font,Consolas,monospace)}
.ce-siglabel b{color:var(--ce-accent,#2563eb);text-decoration:underline}
.ce-sigcount{font-size:11px;color:var(--ce-gutter-fg,#999)}
`;
