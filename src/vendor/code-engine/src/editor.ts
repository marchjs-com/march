// Editor: wires the document, highlighter, layout model, renderer, input and
// features together. Everything on screen is positioned from Layout.
import { Doc } from './text/doc.ts';
import { wordAround, WORD_CHAR_RE, clusterBounds, boundaryIndex } from './text/unicode.ts';
import { cleanChanges } from './state/changes.ts';
import type { Change } from './state/changes.ts';
import { cursor, rFrom, rTo, isEmpty, normalizeSelection } from './state/selection.ts';
import type { Range as SelRange, Selection } from './state/selection.ts';
import { History } from './state/history.ts';
import { getLanguage } from './lang/registry.ts';
import type { Language, Token } from './lang/registry.ts';
import './lang/all.ts';
import { Highlighter } from './lang/highlighter.ts';
import { Measurer } from './layout/measure.ts';
import { Layout } from './layout/layout.ts';
import type { LineLayout, WidgetProvider, Block } from './layout/layout.ts';
import { DOMRenderer } from './view/dom-renderer.ts';
import type { Rect, RowItem, GutterItem, BlockItem, FlashItem, CaretItem, ViewElements } from './view/dom-renderer.ts';
import type { InlineWidget } from './view/row.ts';
import { CanvasRenderer } from './view/canvas-renderer.ts';
import { WebGLRenderer } from './view/webgl-renderer.ts';
import { injectStyles } from './view/styles.ts';
import { clusterClientRect } from './view/row.ts';
import { Keymap } from './input/keymap.ts';
import { InputHandler } from './input/input.ts';
import { PointerHandler } from './input/pointer.ts';
import { commands } from './commands.ts';
import { FoldState, inlineFoldCandidate } from './features/folding.ts';
import type { Fold, FoldRange } from './features/folding.ts';
import { bracketPair } from './features/brackets.ts';
import { LineMarks } from './state/line-marks.ts';
import { ValueController } from './features/values/controller.ts';
import type { PickerFactory } from './features/values/pickers.ts';
import { CompletionController } from './features/complete/controller.ts';
import type { CompletionSource } from './features/complete/sources.ts';
import { LinkedTags } from './features/tags.ts';
import { inlineValues, evaluate, formatValue } from './features/inline-values.ts';
import { commentRangeAt } from './features/comments.ts';
import { SearchPanel } from './features/search.ts';
import { BottomPanel, PANELS_CSS } from './view/panels.ts';
import { phrasesFor } from './phrases.ts';
import { StickyScroll } from './features/sticky.ts';
import { Minimap } from './features/minimap.ts';
import { GhostText } from './features/ghost.ts';
import type { GhostProvider } from './features/ghost.ts';
import { ChangeMarkers } from './features/changes.ts';
import { Peek } from './features/peek.ts';
import { LineMarkers } from './features/markers.ts';
import type { TestResult } from './features/markers.ts';
import { ContextMenu } from './features/context-menu.ts';
import type { MenuItem } from './features/context-menu.ts';
import { Conflicts } from './features/conflicts.ts';
import { Vim, Emacs } from './input/vim.ts';
import { Touch } from './input/touch.ts';
import { StatusBar } from './features/statusbar.ts';
import { ComplexityHints } from './features/complexity.ts';
import { Motion } from './features/motion.ts';
import { Workspace } from './features/workspace.ts';
import type { ViewState, HistoryData, Model } from './features/workspace.ts';
import { Guards } from './features/guards.ts';
import { installKeyboardHelp } from './features/keyboard-help.ts';
import { CsvColumns } from './features/csv.ts';
import { MarkdownPreview } from './features/markdown-preview.ts';
import { decodeBytes, encodeText } from './features/encoding.ts';
import type { Encoding } from './features/encoding.ts';
import { RemoteCursors } from './features/remote.ts';
import type { RemoteUser } from './features/remote.ts';
import { Annotations } from './features/annotations.ts';
import type { BlameInfo, ReviewThread } from './features/annotations.ts';
import { TimeMachine } from './features/time-machine.ts';
import { CodeTour } from './features/tour.ts';
import type { TourStep } from './features/tour.ts';
import { Accessibility } from './features/a11y.ts';
import { Linter } from './features/lint.ts';
import type { LintSource } from './features/lint.ts';
import { applyTheme } from './features/theme.ts';
import { setWordLocale } from './text/unicode.ts';
import { Plugins } from './features/plugins.ts';
import type { Plugin } from './features/plugins.ts';
import { LiveValues } from './features/live-values.ts';
import { PropsPanel } from './features/props-panel.ts';
import type { PropInfo } from './features/props-panel.ts';
import { Pen } from './input/pen.ts';
import { Dictation } from './features/dictation.ts';
import { LargeFile } from './features/large-file.ts';
import { Ai } from './features/ai.ts';
import type { AiProvider } from './features/ai.ts';
import { Syntax } from './features/syntax.ts';
import { WorkerHighlight } from './features/worker-highlight.ts';
import { lineBlocks } from './features/blocks.ts';
import './features/component-preview.ts';
import { detectEol, detectIndent } from './features/textops.ts';
import type { EditorSource } from './source/sources.ts';
import type { LspClient } from './lsp/client.ts';

export type VisibleRow = { line: number, L: LineLayout, k: number, y: number, ls: number };

export const PAD_TOP = 4;
export const PAD_LEFT = 6;
export const PAD_RIGHT = 16;

export type EditorOptions = {
  value: string, language: string | Language,
  tabSize: number, insertSpaces: boolean, wrap: boolean, lineHeight: number, fontSize: number,
  lineNumbers: 'on' | 'relative' | 'off', readOnly: boolean, renderer: 'dom' | 'canvas' | 'webgl',
  animations: 'full' | 'subtle' | 'none', caretBlink: 'blink' | 'smooth' | 'phase' | 'expand' | 'solid',
  caretStyle: 'line' | 'block' | 'underline',
  autoCloseBrackets: boolean, highlightOccurrences: boolean, bracketMatching: boolean, folding: boolean,
  colorSwatches: boolean, indentGuides: boolean, renderWhitespace: 'none' | 'tabs' | 'all',
  highlightActiveLine: boolean, bidiCursor: 'visual' | 'logical', dragAndDrop: boolean, dimComments: boolean,
  valueEditors: boolean, valueTypes: string[] | Record<string, boolean> | null,
  hoverPreviews: boolean, valueHandle: boolean, ctrlClickLinks: boolean, multiCursor: boolean, boxSelection: boolean,
  regionFolding: boolean, search: boolean, flashChanges: boolean,
  completion: boolean, completeOnType: boolean, quietInStrings: boolean, wordCompletion: boolean, snippets: boolean, completionBuiltIns: boolean,
  completionSources: CompletionSource[],
  diagnostics: boolean, hoverInfo: boolean, signatureHelp: boolean,
  lineEnding: 'auto' | 'lf' | 'crlf', detectIndentation: boolean, smartPaste: boolean, cursorHistory: boolean,
  trimOnSave: boolean, finalNewlineOnSave: boolean, autoCloseTags: boolean, linkedTagEditing: boolean,
  breadcrumbs: boolean, codeActions: boolean, inlayHints: boolean, codeLens: boolean, gutterDiagnostics: boolean, inlineValues: boolean,
  showInvisibles: boolean, imageThumbnails: boolean, dataUriFolding: boolean, notes: boolean, clipboardHistory: boolean, autosave: number, autosaveKey: string, formatOnSave: boolean, funMode: boolean, funSound: boolean, complexityHints: boolean, complexityLimit: number, functionLengthLimit: number, statusBar: boolean, todoHighlights: boolean, focusMode: boolean, typewriter: boolean, zenMode: boolean, fileUrl: string, touch: boolean, keymapMode: 'default' | 'vim' | 'emacs', mergeConflicts: boolean, contextMenu: boolean, contextMenuItems: ((ed: Editor) => MenuItem[]) | null, breakpoints: boolean, bookmarks: boolean, formatOnType: boolean, formatOnPaste: boolean, changeMarkers: boolean, loadUri: ((uri: string) => Promise<string | null> | string | null) | null, maxLineLength: number, horizontalVirtualization: boolean, semanticHighlighting: boolean, inlineSuggest: boolean, inlineSuggestDelay: number, inlineSuggestProviders: GhostProvider[], stickyScroll: boolean, stickyScrollMaxLines: number, minimap: boolean, overviewRuler: boolean, pasteWarnings: boolean, emmet: boolean, shortcutHints: boolean, panelFocusKeys: boolean, largePasteConfirm: number, multiCursorPaste: boolean, csvAlign: boolean, coverage: boolean, testResults: boolean, markdownPreview: boolean, encodingFallback: string, remoteCursors: boolean, blame: boolean, debugValues: boolean, reviewComments: boolean, timeMachine: boolean, userName: string, screenReaderMode: boolean, audioCues: boolean, fontFamily: string, fontLigatures: boolean, wordLocale: string, touchMagnifier: boolean,
  lint: boolean, spellCheck: boolean, lintSources: LintSource[], spellChecker: ((word: string) => string | null | undefined) | null,
  liveValues: boolean, liveAuto: boolean, liveTimeout: number, propsPanel: boolean, pen: boolean, dictation: boolean, largeFileSize: number, workerSearchSize: number, syntaxTree: boolean, syntaxFolding: boolean, workerHighlight: boolean, codeLensPosition: 'end' | 'above', diagnosticLines: boolean, imageBlocks: boolean, imageBlockHeight: number, headingSizes: boolean, lineScale: ((line: number, text: string) => number | null | undefined) | null, syntaxTreeMaxSize: number, direction: 'ltr' | 'rtl',
  aiProvider: AiProvider | null, aiLabel: string, designTokens: boolean, pageTokens: boolean, themeTokens: Record<string, string> | null,
  componentPreview: ((tag: string, props: Record<string, unknown>, children: string) => HTMLElement | string | null) | null, propsFor: ((tag: string) => PropInfo[]) | null, componentDocs: ((tag: string) => string | null) | null,
  linkPreview: ((url: string) => Promise<{title?: string, description?: string, image?: string, siteName?: string} | null>) | null, openPath: ((path: string, url: string) => void) | null, rulers: number[], mouseWheelZoom: boolean, bracketColors: boolean, activeIndentGuide: boolean, previewRemote: boolean, assetBase: string,
  pickers: Partial<Record<'date' | 'time' | 'datetime', PickerFactory>> | null,
  keymap: Record<string, string | null>, locale: string, phrases: Record<string, string>, ariaLabel: string,
};

export const DEFAULT_OPTIONS: EditorOptions = {
  value: '', language: 'javascript',
  tabSize: 4, insertSpaces: false, wrap: true, lineHeight: 20, fontSize: 14,
  lineNumbers: 'on', readOnly: false, renderer: 'dom',
  animations: 'full', caretBlink: 'blink', caretStyle: 'line',
  autoCloseBrackets: true, highlightOccurrences: true, bracketMatching: true, folding: true,
  colorSwatches: true, indentGuides: true, renderWhitespace: 'tabs',
  highlightActiveLine: true, bidiCursor: 'visual', dragAndDrop: true, dimComments: true,
  valueEditors: true, valueTypes: null,
  hoverPreviews: true, valueHandle: true, ctrlClickLinks: true, multiCursor: true, boxSelection: true,
  regionFolding: true, search: true, flashChanges: true,
  completion: true, completeOnType: true, quietInStrings: true, wordCompletion: true, snippets: true, completionBuiltIns: true, completionSources: [],
  diagnostics: true, hoverInfo: true, signatureHelp: true,
  lineEnding: 'auto', detectIndentation: true, smartPaste: true, cursorHistory: true,
  trimOnSave: true, finalNewlineOnSave: true, autoCloseTags: true, linkedTagEditing: true,
  breadcrumbs: true, codeActions: true, inlayHints: true, codeLens: true, gutterDiagnostics: true, inlineValues: true,
  showInvisibles: true, imageThumbnails: true, dataUriFolding: true, notes: true, clipboardHistory: true, autosave: 1500, autosaveKey: '', formatOnSave: true, funMode: false, funSound: false, complexityHints: true, complexityLimit: 10, functionLengthLimit: 60, statusBar: true, todoHighlights: true, focusMode: false, typewriter: false, zenMode: false, fileUrl: '', touch: true, keymapMode: 'default', mergeConflicts: true, contextMenu: true, contextMenuItems: null, breakpoints: true, bookmarks: true, formatOnType: true, formatOnPaste: true, changeMarkers: true, loadUri: null, maxLineLength: 10000, horizontalVirtualization: true, semanticHighlighting: true, inlineSuggest: true, inlineSuggestDelay: 300, inlineSuggestProviders: [], stickyScroll: true, stickyScrollMaxLines: 5, minimap: true, overviewRuler: true, pasteWarnings: true, emmet: true, shortcutHints: true, panelFocusKeys: true, largePasteConfirm: 2000000, multiCursorPaste: true, csvAlign: true, coverage: true, testResults: true, markdownPreview: true, encodingFallback: 'windows-1254', remoteCursors: true, blame: true, debugValues: true, reviewComments: true, timeMachine: true, userName: '', screenReaderMode: false, audioCues: false, fontFamily: '', fontLigatures: false, wordLocale: '', touchMagnifier: true,
  lint: true, spellCheck: true, lintSources: [], spellChecker: null,
  liveValues: true, liveAuto: false, liveTimeout: 2000, propsPanel: true, pen: true, dictation: true, largeFileSize: 5000000, workerSearchSize: 1000000, syntaxTree: true, syntaxFolding: true, workerHighlight: true, codeLensPosition: 'end', diagnosticLines: false, imageBlocks: false, imageBlockHeight: 120, headingSizes: true, lineScale: null, syntaxTreeMaxSize: 2000000, direction: 'ltr',
  aiProvider: null, aiLabel: '', designTokens: true, pageTokens: true, themeTokens: null, componentPreview: null, propsFor: null, componentDocs: null, linkPreview: null, openPath: null, rulers: [80], mouseWheelZoom: true, bracketColors: true, activeIndentGuide: true, previewRemote: true, assetBase: '', pickers: null,
  keymap: {}, locale: 'tr', phrases: {}, ariaLabel: '',
};

let flashId = 0;

/** Edits that may change a folded block (they open it instead of being refused). */
/** Markdown heading sizes against the normal type (#, ##, ###). */
const HEADING_SCALE = [1.6, 1.35, 1.15];
const FOLD_FREE_KINDS = new Set(['load', 'remote', 'api', 'replace', 'replaceAll', 'value', 'value-preview', 'color', 'setValue', 'format', 'lsp-edit']);

export class Editor {
  options: EditorOptions;
  host: HTMLElement;
  els: ViewElements & { measure: HTMLElement, live: HTMLElement };
  phrases: Record<string, string>;
  lang: Language;
  /** line ending of the document (kept on getValue) */
  eol: '\n' | '\r\n';
  doc: Doc;
  hl: Highlighter;
  measurer: Measurer;
  folds: FoldState;
  /** Whole-row blocks of a line (code lens above, problems and images below). */
  blocks: (line: number, text: string) => Block[] | null;
  /** Type size of a line against the normal one: Markdown headings, or the `lineScale` option. */
  lineScale: (line: number, text: string) => number;
  widgets: WidgetProvider;
  layout: Layout;
  renderer: DOMRenderer;
  sel: Selection;
  history: History;
  keymap: Keymap;
  lastTransaction: { kind: string, changes: Change[], changeCount: number } | null;
  focused: boolean;
  disposed: boolean;
  flashList: { id: number, from: number, to: number, cls: string, until: number, line: boolean }[];
  /** drop position while dragging text */
  dropPos: number | null;
  /** running smooth scroll (animateScroll), 0 = none */
  scrollAnim: number;
  scrollAnimId: number;
  zenWired: boolean;
  inMotion: boolean;
  /** the scroller's box at the last render */
  view: { top: number, width: number, height: number, scrollTop: number, scrollLeft: number, hostWidth: number };
  /** text being dragged and where it would land (a gap opens there) */
  dropPreview: { pos: number, text: string } | null;
  /** document offset under the pointer (comment reveal) */
  hoverPos: number | null;
  prevHeads: Set<number>;
  listeners: Map<string, Set<(payload: unknown, ed: Editor) => void>>;
  decorationSources: ((ed: Editor, visible: VisibleRow[], out: Rect[]) => void)[];
  /** lines a translation patch wrote (PatchedSource): a bar at the left edge */
  patchMarks: Set<number>;
  /** first look at keys (completion, snippets) */
  keyInterceptors: ((e: KeyboardEvent) => boolean)[];
  /** block selection steps (Ctrl+Shift+Up/Down) */
  blockStack: { before: SelRange, after: SelRange }[] | undefined;
  /** smart selection steps (Shift+Alt+Right/Left) */
  expandStack: { before: SelRange[], main: number, after: SelRange[] }[] | undefined;
  /** connected language server (connectLsp) */
  lsp: LspClient | null;
  /** caret positions for Alt+Left / Alt+Right */
  cursorHistory: { back: number[], forward: number[] };
  renderQueued: boolean;
  measureQueued: boolean;
  input: InputHandler;
  pointer: PointerHandler;
  search: SearchPanel;
  bottom: BottomPanel;
  values: ValueController;
  completion: CompletionController;
  tags: LinkedTags;
  sticky: StickyScroll;
  minimap: Minimap;
  plugins: Plugins;
  ghost: GhostText;
  changes: ChangeMarkers;
  peek: Peek;
  markers: LineMarkers;
  menu: ContextMenu;
  conflicts: Conflicts;
  /** Vim or Emacs keys, when keymapMode asks for them */
  keyMode: Vim | Emacs | null;
  touch: Touch;
  status: StatusBar;
  complexity: ComplexityHints;
  motion: Motion;
  workspace: Workspace;
  guards: Guards;
  /** Tab moves the focus instead of indenting (Ctrl+M). */
  tabFocusMode: boolean;
  disposeKeyboardHelp: () => void;
  csv: CsvColumns;
  mdPreview: MarkdownPreview | null;
  /** encoding the text is saved in (openBytes / getBytes) */
  encoding: Encoding;
  /** bytes of the file last opened with openBytes (to reopen in another encoding) */
  sourceBytes: Uint8Array | null;
  remote: RemoteCursors;
  notes2: Annotations;
  timeMachine: TimeMachine;
  tour: CodeTour;
  a11y: Accessibility;
  lint: Linter;
  live: LiveValues;
  props: PropsPanel;
  pen: Pen;
  dictation: Dictation;
  large: LargeFile;
  ai: Ai;
  syntax: Syntax;
  workerHl: WorkerHighlight;
  /** theme variables set with setTheme */
  themeVars: Record<string, string> | undefined;
  inlineMarks: LineMarks<string>;
  /** Data URIs the user opened in full. */
  dataOpen: LineMarks<boolean>;
  /** Long lines the user opened in full (see maxLineLength). */
  longOpen: LineMarks<boolean>;
  inlineTimer: number;
  /** lines the inline values were computed for */
  inlineRange: [number, number];
  toastTimer: number;
  guideVal: { from: number, to: number, level: number } | null;
  guideKey: string;
  resizeObserver: ResizeObserver;
  /** the source opened with open() */
  source: EditorSource | undefined;
  stopWatch: (() => void) | undefined;
  openToken: number | undefined;
  loading: boolean | undefined;
  savedVersion: number | undefined;
  readOnlyBySource: boolean | undefined;

  constructor(host: HTMLElement, options: Partial<EditorOptions> = {}) {
    injectStyles();
    this.options = { ...DEFAULT_OPTIONS, ...options };
    this.host = host;
    host.classList.add('ce');
    host.textContent = '';
    const el = (cls: string, tag: string, parent: HTMLElement): HTMLElement => {
      const e = document.createElement(tag);
      if (cls) e.className = cls;
      parent.appendChild(e);
      return e;
    };
    const gutter = el('ce-gutter', 'div', host);
    const gutterInner = el('ce-gutter-inner', 'div', gutter);
    const scroller = el('ce-scroller', 'div', host);
    const sizer = el('ce-sizer', 'div', scroller);
    const layer = el('ce-layer', 'div', scroller);
    const back = el('ce-back', 'div', layer);
    const text = el('ce-text', 'div', layer);
    const flashes = el('ce-flashes', 'div', layer);
    const front = el('ce-front ce-blinking', 'div', layer);
    const input = el('ce-input', 'textarea', layer) as HTMLTextAreaElement;
    const measure = el('ce-measure', 'div', host);
    measure.setAttribute('aria-hidden', 'true');
    const live = el('ce-live', 'div', host);
    live.setAttribute('aria-live', 'polite');
    live.setAttribute('role', 'status');
    this.els = { gutter, gutterInner, scroller, sizer, layer, back, text, flashes, front, input, measure, live };

    this.phrases = phrasesFor(this.options.locale, this.options.phrases);
    this.lang = getLanguage(this.options.language);
    this.eol = this.options.lineEnding === 'crlf' ? '\r\n' : this.options.lineEnding === 'lf' ? '\n' : detectEol(this.options.value);
    this.doc = new Doc(this.options.value);
    this.hl = new Highlighter(this.doc, this.lang);
    this.hl.setBracketColors(this.options.bracketColors);
    this.measurer = new Measurer(measure);
    this.folds = new FoldState();
    this.blocks = (line, text) => (this.options.codeLensPosition === 'above' || this.options.diagnosticLines || this.options.imageBlocks ? lineBlocks(this, line, text) : null);
    this.lineScale = (line, text) => {
      const own = this.options.lineScale?.(line, text);
      if (own) return Math.max(0.5, Math.min(4, own));
      if (this.options.headingSizes && this.lang.name === 'markdown') { const h = /^(#{1,3})\s/.exec(text); if (h) return HEADING_SCALE[h[1].length - 1]; }
      return 1;
    };
    this.widgets = (lineText, tokens, line) => {
      const out: InlineWidget[] = this.values ? this.values.widgets(line) : [];
      if (this.folds.list.length) {
        const ls = this.doc.lineStart(line);
        for (const f of this.folds.onLine(this.doc, line)) {
          if (f.kind === 'inline') {
            // An inline fold stands in for the folded text with its summary.
            out.push({ col: f.from - ls, to: f.to - ls, width: Math.ceil(this.measurer.width(f.label, '')) + 8, cls: 'ce-fold-inline', data: { kind: 'fold', label: f.label, from: f.from }, title: this.phrases.unfold });
            continue;
          }
          const label = f.kind === 'region' ? `${f.label} ⋯` : f.label || '⋯';
          out.push({ col: lineText.length, width: Math.ceil(this.measurer.width(label, '') * 0.8) + 16, cls: 'ce-fold-ph', data: { kind: 'fold', label, from: f.from }, title: this.phrases.unfold });
        }
        out.sort((a, b) => a.col - b.col);
      }
      // Constant expressions evaluated ahead of time ("= 423").
      const iv = this.options.inlineValues && this.lang.name === 'javascript' ? this.inlineMarks.get(this.doc, line)?.[0]?.value : undefined;
      if (iv !== undefined) { const label = '= ' + iv; out.push({ col: lineText.length, width: Math.ceil(this.measurer.width(label, '') * 0.85) + 18, cls: 'ce-inline-value', data: { kind: 'inline-value', label } }); }
      // Language server: inlay hints and code lenses.
      if (this.lsp?.features) { out.push(...this.lsp.features.widgets(line, lineText, this.visibleLength(line))); out.sort((a, b) => a.col - b.col); }
      // Drag and drop: an imaginary gap with the carried text where it would land.
      const dp = this.dropPreview;
      if (dp && this.doc.lineAt(dp.pos) === line) {
        const lines = dp.text.split('\n');
        const first = lines[0].length > 48 ? lines[0].slice(0, 48) + '…' : lines[0];
        const label = first + (lines.length > 1 ? ' ⏎ +' + (lines.length - 1) : '');
        out.push({ col: dp.pos - this.doc.lineStart(line), width: Math.ceil(this.measurer.width(label || ' ', '')) + 12, cls: 'ce-dropgap', data: { kind: 'drop', label } });
        out.sort((a, b) => a.col - b.col);
      }
      // A long data URI shows its kind and size instead of its payload ("… 12 KB").
      if (this.options.dataUriFolding && lineText.includes('data:')) {
        const ls = this.doc.lineStart(line), re = /data:([\w.+-]+\/[\w.+-]+)((?:;[\w=.+-]+)*?)(;base64)?,([A-Za-z0-9+/=%._~-]{100,})/g;
        for (let m; (m = re.exec(lineText)); ) {
          const from = m.index + m[0].length - m[4].length, to = m.index + m[0].length;
          if (this.dataOpen.get(this.doc, line)?.some((x) => x.pos === ls + from)) continue;
          if (out.some((w) => (w.to ?? w.col) > from && w.col < to && w.to)) continue;
          const bytes = m[3] ? Math.floor((m[4].replace(/=+$/, '').length * 3) / 4) : m[4].length;
          const label = '… ' + (bytes < 1024 ? bytes + ' B' : (bytes / 1024).toFixed(1) + ' KB');
          for (let k = out.length - 1; k >= 0; k--) if (out[k].col > from && out[k].col < to) out.splice(k, 1);
          out.push({ col: from, to, width: Math.ceil(this.measurer.width(label, '') * 0.85) + 16, cls: 'ce-truncated', data: { kind: 'datauri', label, line, pos: ls + from }, title: this.phrases.showWholeLine });
          out.sort((a, b) => a.col - b.col);
        }
      }
      // Sticky note at the end of the line.
      const nw = this.guards?.noteWidget(line, lineText);
      if (nw) { out.push(nw); out.sort((a, b) => a.col - b.col); }
      // Conditional breakpoints, logpoints and test results: a label at the end of the line.
      if (this.markers?.breakpoints.size || this.markers?.tests.size) { const mw = this.markers.widgets(line, lineText); if (mw.length) { out.push(...mw); out.sort((a, b) => a.col - b.col); } }
      // Live values and plugins' widgets.
      if (this.live?.marks.size) { const lw = this.live.widgets(line, lineText); if (lw.length) { out.push(...lw); out.sort((a, b) => a.col - b.col); } }
      if (this.plugins?.list.length) { const pw = this.plugins.widgets(line, lineText); if (pw.length) { out.push(...pw); out.sort((a, b) => a.col - b.col); } }
      // Blame, debug values, review threads.
      if (this.notes2) { const aw = this.notes2.widgets(line, lineText); if (aw.length) { out.push(...aw); out.sort((a, b) => a.col - b.col); } }
      // CSV: blank widths before the separators so the columns line up.
      if (this.lang.name === 'csv' && this.csv) { const cw = this.csv.widgets(line, lineText); if (cw.length) { out.push(...cw); out.sort((a, b) => a.col - b.col); } }
      // Complexity: "karmaşıklık 12 · 85 satır" at the end of a complex or long function's first line.
      const xw = this.complexity?.widget(line, lineText);
      if (xw) { out.push(xw); out.sort((a, b) => a.col - b.col); }
      // Merge conflicts: accept buttons on the <<<<<<< line.
      if (this.conflicts?.list.length) { const cw = this.conflicts.widgets(line, lineText); if (cw.length) { out.push(...cw); out.sort((a, b) => a.col - b.col); } }
      // Inline suggestion (ghost text) at the caret.
      const gw = this.ghost?.widget(line);
      if (gw) { out.push(gw); out.sort((a, b) => a.col - b.col || (a === gw ? -1 : b === gw ? 1 : 0)); } // right at the caret
      // A very long line (minified code, data) is drawn up to maxLineLength characters, then
      // "… 12.000 more characters"; a click or a caret in the rest shows the whole line.
      const cut = this.visibleLength(line);
      if (cut < lineText.length) {
        const label = this.phrases.truncatedMore.replace('{n}', (lineText.length - cut).toLocaleString(this.options.locale));
        const kept = out.filter((w) => w.col <= cut && (w.to ?? 0) <= cut);
        kept.push({ col: cut, to: lineText.length, width: Math.ceil(this.measurer.width(label, '') * 0.85) + 18, cls: 'ce-truncated', data: { kind: 'truncated', label, line }, title: this.phrases.showWholeLine });
        return kept;
      }
      return out;
    };
    this.layout = new Layout(this);
    this.renderer = this.createRenderer();
    this.sel = { ranges: [cursor(0)], main: 0 };
    this.history = new History();
    this.keymap = new Keymap(this.options.keymap);
    this.lastTransaction = null;
    this.focused = false;
    this.disposed = false;
    this.flashList = [];
    this.dropPos = null;
    this.scrollAnim = 0;
    this.scrollAnimId = 0;
    this.zenWired = false;
    this.inMotion = false;
    this.view = { top: 0, width: 0, height: 0, scrollTop: 0, scrollLeft: 0, hostWidth: 0 };
    this.dropPreview = null;
    this.hoverPos = null;
    this.prevHeads = new Set();
    this.listeners = new Map();
    this.decorationSources = [];
    this.patchMarks = new Set();
    this.decorationSources.push((e, visible, rects) => {
      if (!this.patchMarks.size) return;
      for (const v of visible) if (v.k === 0 && this.patchMarks.has(v.line)) rects.push({ x: -PAD_LEFT, y: v.y, w: 3, h: this.layout.lineHeight * (v.L.scale ?? 1) * v.L.rows.length, cls: 'ce-patched' });
    });
    this.keyInterceptors = [];
    this.blockStack = undefined;
    this.expandStack = undefined;
    this.lsp = null;
    this.eol = '\n';
    this.cursorHistory = { back: [], forward: [] };
    this.renderQueued = false;
    this.measureQueued = false;

    this.input = new InputHandler(this);
    this.pointer = new PointerHandler(this);
    this.search = new SearchPanel(this);
    this.bottom = new BottomPanel(this);
    this.values = new ValueController(this);
    this.completion = new CompletionController(this);
    this.tags = new LinkedTags(this);
    this.sticky = new StickyScroll(this);
    this.minimap = new Minimap(this);
    this.plugins = new Plugins(this);
    this.ghost = new GhostText(this);
    this.changes = new ChangeMarkers(this);
    this.peek = new Peek(this);
    this.markers = new LineMarkers(this);
    this.menu = new ContextMenu(this);
    this.conflicts = new Conflicts(this);
    this.keyMode = null;
    this.applyKeymapMode();
    this.touch = new Touch(this);
    this.status = new StatusBar(this);
    this.complexity = new ComplexityHints(this);
    this.motion = new Motion(this);
    this.workspace = new Workspace(this);
    this.guards = new Guards(this);
    this.tabFocusMode = false;
    this.disposeKeyboardHelp = installKeyboardHelp(this);
    this.csv = new CsvColumns(this);
    this.mdPreview = null;
    this.encoding = { name: 'utf-8', bom: false };
    this.sourceBytes = null;
    this.decorationSources.push((e, visible, rects) => this.markers.decorateCoverage(visible, rects));
    this.remote = new RemoteCursors(this);
    this.notes2 = new Annotations(this);
    this.timeMachine = new TimeMachine(this);
    this.tour = new CodeTour(this);
    this.a11y = new Accessibility(this);
    this.lint = new Linter(this);
    this.live = new LiveValues(this);
    this.props = new PropsPanel(this);
    this.pen = new Pen(this);
    this.dictation = new Dictation(this);
    this.large = new LargeFile(this);
    this.ai = new Ai(this);
    this.syntax = new Syntax(this);
    this.workerHl = new WorkerHighlight(this);
    this.workerHl.attach(this.hl);
    this.themeVars = undefined;
    if (this.options.wordLocale) setWordLocale(this.options.wordLocale);
    // The browser's own menu is not wanted over the editor's (Shift+right click still gets it).
    host.addEventListener('contextmenu', (e) => { if (this.options.contextMenu && !e.shiftKey) e.preventDefault(); });
    // Evaluated constants ("= 423"), anchored to the end of their line so they move with it
    // until the next evaluation (end of line, assoc -1: Enter there keeps the value on its line).
    this.inlineMarks = new LineMarks();
    this.dataOpen = new LineMarks();
    this.longOpen = new LineMarks();
    this.inlineTimer = 0;
    this.on('beforeChange', (ch: Change[]) => { this.inlineMarks.map(ch); this.longOpen.map(ch); this.dataOpen.map(ch); });
    this.on('change', (c: { kind: string }) => { if (c.kind === 'setValue') this.longOpen.clear(); });
    const recompute = () => { this.computeInlineValues(); this.render(); };
    this.inlineRange = [0, Infinity];
    // A long file computes only around the view: scrolled away, compute again.
    this.on('update', () => {
      const [a, z] = this.inlineRange;
      if (z === Infinity || !this.options.inlineValues) return;
      // The view snapshot of this render, not scroller.scrollTop (reading that after drawing forced a
      // layout: 4 ms of every keystroke).
      const lh = this.layout.lineHeight, top = this.layout.lineAtRow(Math.floor(this.view.scrollTop / lh));
      if (top < a + 100 || top > z - 100) { clearTimeout(this.inlineTimer); this.inlineTimer = window.setTimeout(recompute, 150); }
    });
    this.on('change', (c: { kind: string }) => { clearTimeout(this.inlineTimer); if (c.kind === 'setValue') recompute(); else this.inlineTimer = window.setTimeout(recompute, 150); });
    // First values without drawing: the layout is set up further below.
    this.computeInlineValues();
    this.applyHostClasses();
    this.measureAll();
    this.els.scroller.addEventListener('scroll', () => this.render());
    // The user scrolling takes over from an animated scroll.
    for (const ev of ['wheel', 'touchstart', 'mousedown']) this.els.scroller.addEventListener(ev, () => { this.scrollAnim = 0; }, { passive: true });
    this.toastTimer = 0;
    this.guideVal = null;
    this.guideKey = '';
    this.els.scroller.addEventListener('wheel', (e) => {
      if (!this.options.mouseWheelZoom || !(e.ctrlKey || e.metaKey)) return;
      e.preventDefault();
      this.zoom(e.deltaY < 0 ? 1 : -1);
    }, { passive: false });
    this.resizeObserver = new ResizeObserver(() => {
      const w = this.computeWrapWidth(), aw = this.textWidth();
      if (w !== this.layout.wrapWidth || (this.options.direction === 'rtl' && aw !== this.layout.alignWidth)) this.keepAnchor(() => this.layout.configure({ wrapWidth: w, alignWidth: aw }));
      this.render();
      this.scheduleMeasure();
    });
    this.resizeObserver.observe(scroller);
    this.render();
    document.fonts?.ready.then(() => { if (!this.disposed) { this.measureAll(); this.render(); } });
  }

  /* ------------------------------------------------------------ options */

  createRenderer() {
    if (this.options.renderer === 'canvas' || this.options.renderer === 'webgl') {
      const r = this.options.renderer === 'webgl' ? new WebGLRenderer(this.els) : new CanvasRenderer(this.els);
      r.ed = this;
      return r;
    }
    return new DOMRenderer(this.els);
  }
  applyHostClasses() {
    const o = this.options, h = this.host;
    h.className = h.className.replace(/\bce-(anim|blink|caret-style|ws)-\S+/g, '').trim();
    h.classList.add('ce', `ce-anim-${o.animations}`, `ce-blink-${o.caretBlink}`, `ce-caret-style-${o.caretStyle}`, `ce-ws-${o.renderWhitespace}`);
    h.classList.toggle('ce-dim-comments', o.dimComments);
    h.style.setProperty('--ce-line-height', o.lineHeight + 'px');
    h.style.setProperty('--ce-font-size', o.fontSize + 'px');
    if (o.fontFamily) h.style.setProperty('--ce-font', o.fontFamily); else h.style.removeProperty('--ce-font');
    h.classList.toggle('ce-ligatures', o.fontLigatures);
    h.classList.toggle('ce-sr', o.screenReaderMode);
    h.classList.toggle('ce-dir-rtl', o.direction === 'rtl');
    const input = this.els.input;
    input.readOnly = o.readOnly;
    for (const [k, v] of Object.entries({ autocomplete: 'off', autocorrect: 'off', autocapitalize: 'off', spellcheck: 'false', wrap: 'off',
      'aria-label': o.ariaLabel || this.phrases.editorLabel, 'aria-multiline': 'true', 'aria-roledescription': this.phrases.roleDescription })) input.setAttribute(k, v);
  }
  setOption<K extends keyof EditorOptions>(name: K, value: EditorOptions[K]) {
    this.options[name] = value;
    switch (name) {
      case 'value': this.setValue(value as string); return;
      case 'language': this.setLanguage(value as string | Language); return;
      case 'renderer': this.renderer.dispose(); this.renderer = this.createRenderer(); break;
      case 'keymap': this.keymap = new Keymap(value as Record<string, string | null>); break;
      case 'locale': case 'phrases': this.phrases = phrasesFor(this.options.locale, this.options.phrases); this.search.relabel(); break;
      case 'folding': if (!value) this.unfoldAll(); break;
      case 'regionFolding': this.folds.rangeCache.clear(); if (!value) { this.folds.list = this.folds.list.filter((f) => f.kind !== 'region'); this.applyFolds(); } break;
      case 'hoverPreviews': if (!value) this.values.hideCard(); break;
      case 'valueHandle': case 'valueEditors': this.values.update(); this.values.hideCard(); break;
      case 'search': if (!value && this.search.open) this.search.close(); break;
      case 'breadcrumbs': this.lsp?.features?.drawCrumbs(); break;
      case 'codeActions': if (!value && this.lsp?.features) this.lsp.features.bulb.hidden = true; break;
      case 'maxLineLength': this.keepAnchor(() => this.layout.invalidateAll()); this.scheduleMeasure(); break;
      case 'changeMarkers': this.changes.update(); break;
      case 'breakpoints': case 'bookmarks': this.layout.lineCache.clear(); this.render(); break;
      case 'coverage': this.render(); break;
      case 'remoteCursors': this.render(); break;
      case 'codeLensPosition': case 'diagnosticLines': case 'imageBlocks': case 'imageBlockHeight': case 'headingSizes': case 'lineScale': this.keepAnchor(() => this.layout.invalidateAll()); this.render(); break;
      case 'workerHighlight': this.workerHl.attach(this.hl); break;
      case 'syntaxTree': case 'syntaxFolding': this.syntax.current = null; this.folds.rangeCache.clear(); this.syntax.schedule(); this.render(); break;
      case 'liveValues': if (!value) this.live.clear(); break;
      case 'dictation': if (!value) this.dictation.stop(); break;
      case 'propsPanel': if (!value && this.props.panel) this.props.toggle(); break;
      case 'lint': case 'spellCheck': case 'lintSources': case 'spellChecker': this.lint.schedule(0); break;
      case 'wordLocale': setWordLocale(value as string); break;
      case 'screenReaderMode': this.a11y.line = -1; break;
      // A web font arrives later: measure again once it is there.
      case 'fontFamily': if (value && document.fonts) document.fonts.load(this.options.fontSize + 'px ' + value).then(() => { this.measureAll(); this.render(); }, () => {}); break;
      case 'blame': case 'debugValues': case 'reviewComments': this.layout.lineCache.clear(); this.render(); break;
      case 'markdownPreview': if (!value) this.toggleMarkdownPreview(false); break;
      case 'mergeConflicts': this.conflicts.update(); break;
      case 'keymapMode': this.applyKeymapMode(); break;
      case 'focusMode': case 'statusBar': case 'todoHighlights': this.render(); break;
      case 'csvAlign': case 'testResults': case 'notes': case 'imageThumbnails': case 'dataUriFolding': this.layout.lineCache.clear(); this.render(); break;
      case 'complexityHints': case 'complexityLimit': case 'functionLengthLimit': this.layout.lineCache.clear(); this.render(); break;
      case 'typewriter': if (value) this.scrollToCaret(true); break;
      case 'zenMode': this.applyZen(); break;
      case 'inlineSuggest': if (!value) this.ghost.clear(); break;
      case 'semanticHighlighting': this.lsp?.features?.loadSemantic(); break;
      case 'stickyScroll': case 'stickyScrollMaxLines': case 'minimap': case 'overviewRuler': this.render(); break;
      case 'inlayHints': this.lsp?.features?.loadInlays(); break;
      case 'codeLens': this.lsp?.features?.loadLenses(); break;
      case 'bracketColors': this.hl.setBracketColors(!!value); this.keepAnchor(() => this.layout.invalidateAll()); this.scheduleMeasure(); break;
      case 'inlineValues': this.computeInlineValues(); break;
      case 'completion': if (!value) { this.completion.close(); this.completion.endSnippet(); } break;
      case 'signatureHelp': if (!value) this.lsp?.hideSignature(); break;
      case 'hoverInfo': if (!value) this.lsp?.hideHover(); break;
      case 'lineEnding': this.eol = value === 'crlf' ? '\r\n' : value === 'lf' ? '\n' : this.eol; this.emit('change', { kind: 'eol', changes: [] }); break;
    }
    this.applyHostClasses();
    if (['wrap', 'tabSize', 'lineHeight', 'fontSize', 'showInvisibles', 'colorSwatches', 'lineNumbers', 'folding', 'valueEditors', 'valueTypes', 'regionFolding', 'fontFamily', 'fontLigatures', 'direction'].includes(name)) {
      requestAnimationFrame(() => {}); // let the CSS variables apply before measuring
      this.measureAll();
    }
    this.render();
  }
  getOption<K extends keyof EditorOptions>(name: K): EditorOptions[K] { return this.options[name]; }

  setLanguage(name: string | Language) {
    this.lang = getLanguage(name);
    this.options.language = name;
    this.hl.setLanguage(this.lang);
    if (this.syntax) { this.syntax.current = null; this.syntax.schedule(); }
    this.keepAnchor(() => this.layout.invalidateAll());
    this.render();
    this.scheduleMeasure();
  }

  /* ------------------------------------------------------------ events */

  on<P = unknown>(name: string, fn: (payload: P, ed: Editor) => void) {
    let set = this.listeners.get(name);
    if (!set) this.listeners.set(name, (set = new Set()));
    const listener = fn as (payload: unknown, ed: Editor) => void;
    set.add(listener);
    return () => set?.delete(listener);
  }
  emit(name: string, payload?: unknown) { for (const fn of this.listeners.get(name) ?? []) fn(payload, this); }
  /** Where a long line is cut (see maxLineLength), or its length when it is shown whole.
   * Features that scan a line (value types, hints) stop here. */
  visibleLength(line: number) {
    const text = this.doc.line(line), max = this.options.maxLineLength;
    if (!(max > 0) || text.length <= max || this.longOpen.get(this.doc, line)) return text.length;
    // Only the text around the cut is segmented (a grapheme is never split): cheap on huge lines.
    const lo = Math.max(0, max - 32), b = clusterBounds(text.slice(lo, max + 32));
    return lo + b[boundaryIndex(b, max - lo)];
  }
  /** Layout hook: the line's tokens with a language server's semantic tokens laid over.
   */
  decorateTokens(line: number, tokens: Token[]): Token[] {
    const f = this.lsp?.features;
    return f && f.semantic.size ? (f.semanticFor(line, tokens) as Token[]) : tokens;
  }
  tokenSig(line: number) { return this.lsp?.features?.semanticSig(line) ?? ''; }
  /** Parts of the text typing cannot change (the app's own edits still can). */
  setReadOnlyRanges(ranges: { from: number, to: number }[]) { this.guards.setReadOnlyRanges(ranges); }
  /** Sticky notes as [{line, text}]. */
  getNotes() { return this.guards.getNotes(); }
  setNotes(notes: { line: number, text: string }[]) { this.guards.setNotes(notes); }
  /** Scroll, selection and folds, to restore later (setViewState). */
  getViewState() { return this.workspace.getViewState(); }
  setViewState(v: ViewState) { this.workspace.setViewState(v); }
  /** The undo history as data, for the same text later (setHistory). */
  getHistory() { return this.workspace.getHistory(); }
  setHistory(h: HistoryData) { return this.workspace.setHistory(h); }
  /** Save transforms (trim, final newline, format), then the "save" event. */
  save() { return this.workspace.save(); }
  /** Another document in this editor (see setModel). */
  createModel(o?: { value?: string, language?: string, uri?: string, name?: string }) { return this.workspace.createModel(o); }
  setModel(m: Model) { this.workspace.setModel(m); }
  /** Call just before switching theme colours: they cross-fade instead of flipping. */
  themeChange() { this.motion?.themeChange(); }
  /** Full motion is on: animations "full" and the system does not ask for less motion. */
  get motionOn() {
    return this.options.animations === 'full' && !(typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  }
  /**
   * Runs a change that moves lines (fold, unfold, move lines) and lets the rows glide from where
   * they were to where they are now; rows that were not on screen fade in. FLIP: positions are
   * read before, the change is drawn, then each row starts at its old place and moves to the new.
   * `oldLineOf` says where a line was before (default: same number).
   */
  withMotion<T>(fn: () => T, oldLineOf: (line: number) => number = (l) => l): T {
    // The canvas renderers keep no row elements (their map stays empty): nothing to move.
    const rows = this.renderer.rows;
    if (!this.motionOn || !(rows instanceof Map)) return fn();
    // line → y of its first row
    const before = new Map<number, number>();
    const entries = rows;
    for (const e of entries.values()) if (e.meta.k === 0) before.set(e.meta.line, e.y);
    const result = fn();
    const lh = this.layout.lineHeight, easing = 'cubic-bezier(.2,.7,.3,1)';
    const anims: Animation[] = [];
    for (const e of entries.values()) {
      const was = before.get(oldLineOf(e.meta.line));
      if (was === undefined) { anims.push(e.el.animate([{ opacity: 0, transform: 'translateY(' + (-lh / 2) + 'px)' }, { opacity: 1, transform: 'none' }], { duration: 200, easing })); continue; }
      const dy = was + e.meta.k * lh - e.y;
      if (Math.abs(dy) > 0.5) anims.push(e.el.animate([{ transform: 'translateY(' + dy + 'px)' }, { transform: 'none' }], { duration: 180, easing }));
    }
    // A page in the background does not run animations: rows must not stay where they were.
    if (anims.length) setTimeout(() => { for (const a of anims) if (a.playState !== 'finished') a.finish(); }, 400);
    return result;
  }
  /** A constant expression's value as text ("12*4" → "48"), or null. Arrow functions are
   * declared so that the command can be passed as text tools need it. */
  evaluateExpression = (src: string): string | null => {
    try { const v = evaluate(src.trim()); return v === undefined || (typeof v === 'object' && v !== null) ? null : formatValue(v); } catch { return null; }
  };
  /** Lines kept bright in focus mode: the caret's block (header to closing line) or paragraph. */
  focusRange(line: number): [number, number] {
    const g = this.activeGuide();
    if (g && g.from <= line && line <= g.to) return [g.from, Math.min(g.to, this.doc.lineCount - 1)];
    let a = line, b = line;
    while (a > 0 && this.doc.line(a - 1).trim()) a--;
    while (b + 1 < this.doc.lineCount && this.doc.line(b + 1).trim()) b++;
    return [a, b];
  }
  /** Zen mode: the editor fills the window, without the page around it (Esc leaves). */
  applyZen() {
    const on = !!this.options.zenMode;
    this.host.classList.toggle('ce-zen', on);
    if (!this.zenWired) {
      this.zenWired = true;
      // Leaving full screen (Esc in the browser) leaves zen mode; Esc in the editor too.
      document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && this.options.zenMode) this.setOption('zenMode', false); });
      this.keyInterceptors.push((e) => { if (e.key === 'Escape' && this.options.zenMode) { this.setOption('zenMode', false); return true; } return false; });
    }
    if (on && this.host.requestFullscreen && document.fullscreenElement !== this.host) this.host.requestFullscreen().catch(() => {});
    if (!on && document.fullscreenElement === this.host) document.exitFullscreen().catch(() => {});
    this.measureAll?.();
    this.render();
  }
  /** Turns Vim or Emacs keys on or off (keymapMode). */
  applyKeymapMode() {
    const m = this.options.keymapMode;
    const want = m === 'vim' ? Vim : m === 'emacs' ? Emacs : null;
    if (this.keyMode && this.keyMode.constructor === want) return;
    this.keyMode?.dispose();
    this.keyMode = want ? new want(this) : null;
  }
  /**
   * Horizontal virtualization: a row far wider than the view (an opened minified line, a long data
   * line with wrapping off) is drawn only around the visible columns, in steps of one view width,
   * after a blank of the skipped width. Positions come from the layout, so nothing else changes.
   */
  horizontalWindow(L: LineLayout, k: number) {
    const row = L.rows[k], W = Math.max(400, this.view.width || 800);
    if (this.options.wrap || L.rtl || !this.options.horizontalVirtualization || row.width < Math.max(20000, W * 6)) return null;
    const step = W, left = Math.max(0, Math.floor(this.view.scrollLeft / step) * step - step), right = left + step * 4;
    // First cluster ending after left, first starting at or after right (binary search on x).
    const find = (x: number) => { let lo = row.c0, hi = row.c1; while (lo < hi) { const m = (lo + hi) >> 1; if (L.cr[m] <= x) lo = m + 1; else hi = m; } return lo; };
    const k0 = find(left), k1 = Math.min(row.c1, Math.max(k0 + 1, find(right) + 1));
    if (k0 <= row.c0 && k1 >= row.c1) return null;
    return { k0, x0: L.cl[k0] - (row.c0 < L.cl.length ? L.cl[row.c0] : 0), runs: this.layout.runs(L, k0, k1) };
  }
  /** Lines with a breakpoint (0-based). */
  getBreakpoints() { return this.markers.breakpointLines(); }
  /** @param lines 0-based */
  setBreakpoints(lines: number[]) { this.markers.setBreakpoints(lines); }
  /** Marks the line a debugger stopped on; null clears it. @param line 0-based */
  setExecutionLine(line: number | null) { this.markers.setExecutionLine(line); }
  /** Breakpoints with their conditions and log messages. */
  getBreakpointDetails() { return this.markers.breakpointDetails(); }
  /** Test results shown at the end of their lines (null clears). */
  setTestResults(list: TestResult[] | null) { this.markers.setTestResults(list); }
  /** Line coverage: a green (run) or red (not run) strip beside the text (null clears). */
  setCoverage(list: {line: number, hits: number}[] | null) { this.markers.setCoverage(list); }
  /** Problems from the language server and the linter together, sorted. */
  allDiagnostics() {
    const a = this.lsp?.diagnostics ?? [], b = this.lint?.diagnostics ?? [];
    return !b.length ? a : !a.length ? b : [...a, ...b].sort((x, y) => x.from - y.from);
  }
  /** Adds a plugin; returns a function that removes it. */
  use(plugin: Plugin) { return this.plugins.use(plugin); }
  /** Runs the JavaScript in a worker and shows values, console output and errors on their lines. */
  runLive() { return this.live.run(); }
  /** Theme colours as CSS variables ("--ce-bg": "#1e1e1e"); null goes back to the page's. */
  setTheme(vars: Record<string, string> | null) { applyTheme(this, vars); }
  /** Other people's carets and selections. */
  setRemoteCursors(users: RemoteUser[]) { this.remote.set(users); }
  /** Who last changed each line (shown for the caret's line). */
  setBlame(list: BlameInfo[] | null) { this.notes2.setBlame(list); }
  /** Variable values of a paused program, at the end of their lines. */
  setDebugValues(list: {line: number, values: Record<string, unknown>}[] | null) { this.notes2.setDebugValues(list); }
  setReviewThreads(list: ReviewThread[] | null) { this.notes2.setReviewThreads(list); }
  getReviewThreads() { return this.notes2.getReviewThreads(); }
  /** Starts a code tour (default: the "// tour:" comments). */
  startTour(steps?: TourStep[]) { return this.tour.start(steps); }
  /** Markdown preview beside the text (on: true / false, or toggles). */
  toggleMarkdownPreview(on?: boolean) {
    const want = on ?? !this.mdPreview;
    if (want && !this.options.markdownPreview) return false;
    if (!want) { this.mdPreview?.dispose(); this.mdPreview = null; }
    else if (!this.mdPreview) this.mdPreview = new MarkdownPreview(this);
    this.emit('markdownPreview', !!this.mdPreview);
    return true;
  }
  /**
   * Opens a file's bytes: the encoding is detected (BOM, UTF-8, UTF-16, else encodingFallback) and kept for getBytes.
   */
  openBytes(bytes: Uint8Array | ArrayBuffer): {binary: boolean, encoding: Encoding} {
    const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    const r = decodeBytes(b, { fallback: this.options.encodingFallback });
    this.sourceBytes = b;
    this.encoding = r.encoding;
    this.setValue(r.text);
    this.emit('encoding', this.encoding);
    return { binary: r.binary, encoding: r.encoding };
  }
  /** The text as bytes in its encoding (BOM and line endings kept); lost: characters the encoding cannot hold. */
  getBytes() {
    const r = encodeText(this.getValue(), this.encoding);
    if (r.lost) this.toast(this.phrases.encodingLost.replace('{n}', String(r.lost)).replace('{enc}', this.encoding.name), 'warn');
    return r;
  }
  /** The encoding to save in. */
  setEncoding(name: string, bom: boolean = false) { this.encoding = { name, bom }; this.emit('encoding', this.encoding); this.status?.redraw(); }
  /** Reads the last opened bytes again in another encoding (a file that was guessed wrong). */
  reopenWithEncoding(name: string) {
    if (!this.sourceBytes) return false;
    let b = this.sourceBytes, bom = false;
    if (name === 'utf-8' && b[0] === 0xef && b[1] === 0xbb && b[2] === 0xbf) { b = b.subarray(3); bom = true; }
    else if (/^utf-16/.test(name) && ((b[0] === 0xff && b[1] === 0xfe) || (b[0] === 0xfe && b[1] === 0xff))) { b = b.subarray(2); bom = true; }
    const text = new TextDecoder(name, { ignoreBOM: true }).decode(b);
    this.encoding = { name, bom };
    this.dispatch({ changes: [{ from: 0, to: this.doc.length, insert: text.replace(/\r\n?/g, '\n') }], kind: 'api' });
    this.emit('encoding', this.encoding);
    this.status?.redraw();
    return true;
  }
  /** Change markers compare with this text from now on (e.g. the committed file). */
  setBaseline(text: string) { this.changes.setBaseline(text); }
  /** Shows a truncated long line in full. */
  openLongLine(line: number) {
    if (this.longOpen.get(this.doc, line)) return;
    this.longOpen.set(this.longOpen.items.concat({ pos: this.doc.lineStart(line), assoc: 1, value: true }));
    this.keepAnchor(() => this.layout.ensureExact(line));
    this.render();
  }
  /** A caret that lands in the hidden rest of a long line opens it. */
  revealLongLines() {
    const max = this.options.maxLineLength;
    if (!(max > 0)) return;
    for (const r of this.sel.ranges) {
      const line = this.doc.lineAt(r.head), col = r.head - this.doc.lineStart(line), text = this.doc.line(line);
      if (text.length > max && col > max && col < text.length && !this.longOpen.get(this.doc, line)) this.openLongLine(line);
    }
  }
  computeInlineValues() {
    const on = this.options.inlineValues && this.lang.name === 'javascript';
    // A long file: only the lines around the view (constants above it are not known there; the
    // full pass takes ~100 ms on 20 000 lines and would run after every pause in typing).
    let from = 0, to = this.doc.lineCount;
    if (on && to > 3000 && this.layout) {
      const s = this.els.scroller, lh = this.layout.lineHeight;
      const a = this.layout.lineAtRow(Math.floor(s.scrollTop / lh)), b = this.layout.lineAtRow(Math.floor((s.scrollTop + s.clientHeight) / lh));
      from = Math.max(0, a - 300);
      to = Math.min(to, b + 300);
    }
    const whole = from === 0 && to === this.doc.lineCount;
    const map = on ? inlineValues(this.doc.lineRange(from, to)) : new Map();
    this.inlineMarks.set([...map].map(([line, value]) => ({ pos: this.doc.lineEnd(line + from), assoc: -1, value })));
    this.inlineRange = whole ? [0, Infinity] : [from, to];
  }
  /** Screen-reader announcement. */
  announce(text: string) { this.els.live.textContent = ''; setTimeout(() => { this.els.live.textContent = text; }, 30); }

  /* ------------------------------------------------------------ public API */

  focus() { this.els.input.focus({ preventScroll: true }); }
  /** The text with the document's line ending. */
  getValue() { const t = this.doc.text(); return this.eol === '\n' ? t : t.replace(/\n/g, this.eol); }
  /** The text as it should be saved: trailing spaces trimmed and a final newline, when those options are on. */
  prepareSave() {
    if (this.options.trimOnSave) this.execCommandSilently('trimTrailingWhitespace');
    if (this.options.finalNewlineOnSave) this.execCommandSilently('insertFinalNewline');
    return this.getValue();
  }
  /** Runs a command on the whole document without moving the selection. */
  execCommandSilently(name: string) {
    const sel = this.sel;
    this.sel = { ranges: [cursor(0)], main: 0 };
    commands[name]?.(this);
    this.setSelection(sel.ranges.map((r) => ({ anchor: Math.min(r.anchor, this.doc.length), head: Math.min(r.head, this.doc.length) })), sel.main, { scroll: false });
  }
  setValue(text: string) {
    if (this.options.lineEnding === 'auto') this.eol = detectEol(text);
    this.doc = new Doc(text);
    this.cursorHistory = { back: [], forward: [] };
    if (this.options.detectIndentation) { const d = detectIndent(this.doc.lineRange(0, 2000)); if (d) { this.options.insertSpaces = d.insertSpaces; this.options.tabSize = d.tabSize; } }
    this.hl = new Highlighter(this.doc, this.lang);
    this.hl.setBracketColors(this.options.bracketColors);
    this.workerHl?.attach(this.hl);
    this.folds.clear();
    this.complexity?.cache.clear();
    this.layout.hidden = [];
    this.history.clear();
    this.sel = { ranges: [cursor(0)], main: 0 };
    this.input.cancelComposition();
    this.lastTransaction = null;
    this.els.scroller.scrollTop = 0;
    this.els.scroller.scrollLeft = 0;
    this.measureAll();
    this.afterChange(false);
    this.emit('change', { kind: 'setValue', changes: [] });
  }

  /* ------------------------------------------------------------ sources */

  /**
   * Opens a source (text in memory, a network or local file, a base with translation patches).
   * A large source that can stream shows its first part at once; the rest is added at the end as it
   * arrives (not in the undo history). Resolves when all of it is in.
   * @param o streamAbove: sizes above this stream in (default 2 MB)
   */
  async open(source: EditorSource, o: {streamAbove?: number} = {}) {
    this.stopWatch?.();
    const token = (this.openToken = (this.openToken ?? 0) + 1);
    this.source = source;
    this.patchMarks = new Set();
    // A read-only source (a patched view) makes the editor read-only while it is open.
    if (source.readOnly && !this.options.readOnly) { this.readOnlyBySource = true; this.setOption('readOnly', true); }
    else if (!source.readOnly && this.readOnlyBySource) { this.readOnlyBySource = false; this.setOption('readOnly', false); }
    if (source.language) this.setLanguage(source.language);
    this.loading = true;
    this.emit('source', { source, state: 'loading' });
    const size = await source.size().catch(() => null);
    const streamAbove = o.streamAbove ?? 2e6;
    if (source.stream && (size === null || size > streamAbove)) {
      let first = true;
      for await (const part of source.stream()) {
        if (token !== this.openToken) return; // another open() started
        if (first) { this.setValue(part); first = false; continue; }
        // Appended at the end: no undo step, the caret and the view stay where they are.
        const end = this.doc.length;
        this.dispatch({ changes: [{ from: end, to: end, insert: part }], kind: 'load', record: false, scroll: false, force: true });
        await new Promise((r) => setTimeout(r, 0)); // let the page draw and take input between parts
      }
      if (first) this.setValue('');
    } else {
      const text = await source.text();
      if (token !== this.openToken) return;
      this.setValue(text);
    }
    this.loading = false;
    this.savedVersion = this.history.done.length;
    this.patchMarks = new Set((source as { changed?: number[] }).changed ?? []);
    const info = source.info?.();
    if (info && typeof info.failed === 'number' && info.failed > 0) this.toast(this.phrases.patchFailed.replace('{n}', String(info.failed)), 'warn');
    this.stopWatch = source.watch?.(() => this.emit('source', { source, state: 'changed', dirty: this.isDirty() }));
    this.render();
    this.emit('source', { source, state: 'open' });
  }
  /** Edits since the source was opened or saved. */
  isDirty() { return !!this.source && this.history.done.length !== this.savedVersion; }
  /** The source's text again (after a change elsewhere). */
  reload() { return this.source ? this.open(this.source) : Promise.resolve(); }

  getSelection() { return this.sel; }
  /** Selected text of every range, joined by newlines. */
  selectedText() {
    return this.sel.ranges.filter((r) => !isEmpty(r)).map((r) => this.doc.slice(rFrom(r), rTo(r))).join('\n');
  }
  get mainRange() { return this.sel.ranges[this.sel.main]; }
  replaceRange(from: number, to: number, text: string) { this.dispatch({ changes: [{ from, to, insert: text }], kind: 'api' }); }
  /** Used by colour-picker plugins. */
  replaceColor(from: number, to: number, color: string) { this.dispatch({ changes: [{ from, to, insert: color }], kind: 'color' }); this.flash(from, from + color.length); }
  execCommand(name: string) {
    const cmd = commands[name] ?? this.plugins?.commands[name];
    if (!cmd) return false;
    const r = cmd(this);
    return r !== false;
  }

  /* ------------------------------------------------------------ geometry */

  get lineHeight() { return this.layout.lineHeight; }
  gutterWidth() {
    const o = this.options;
    const foldW = (o.folding ? 18 : 6) + (o.breakpoints || o.bookmarks ? 16 : 0); // + the marker column
    const extra = this.plugins?.gutterWidth() ?? 0;
    if (o.lineNumbers === 'off') return foldW + 4 + extra;
    const digits = Math.max(2, String(this.doc.lineCount).length);
    return Math.ceil(digits * this.measurer.cell('')) + foldW + 14 + extra;
  }
  /** Width of the text area (where right-to-left rows end when wrapping is off). */
  textWidth() { return Math.max(40, this.els.scroller.clientWidth - PAD_LEFT - PAD_RIGHT); }
  computeWrapWidth() {
    return this.options.wrap ? Math.max(40, this.els.scroller.clientWidth - PAD_LEFT - PAD_RIGHT) : Infinity;
  }
  measureAll() {
    this.measurer.reset();
    this.els.gutter.style.width = this.gutterWidth() + 'px';
    this.layout.tabSize = this.options.tabSize;
    this.layout.lineHeight = this.options.lineHeight;
    this.layout.wrapWidth = this.computeWrapWidth();
    this.layout.direction = this.options.direction;
    this.layout.alignWidth = this.textWidth();
    this.layout.invalidateAll();
    this.layout.setHidden(this.folds.hidden(this.doc));
    this.scheduleMeasure();
  }
  posFromClient(cx: number, cy: number) {
    const r = this.els.layer.getBoundingClientRect();
    return this.layout.offsetAt(cx - r.left, cy - r.top);
  }
  /** Runs fn and keeps the first visible line where it was on screen. */
  keepAnchor(fn: () => void) {
    const s = this.els.scroller, lh = this.layout.lineHeight;
    const top = Math.max(0, s.scrollTop - PAD_TOP);
    const line = this.layout.lineAtRow(Math.floor(top / lh));
    const delta = top - this.layout.rowStart(line) * lh;
    fn();
    const want = this.layout.rowStart(line) * lh + delta + PAD_TOP;
    if (Math.abs(want - s.scrollTop) > 0.5 && s.scrollTop > 0) {
      this.els.sizer.style.height = this.contentHeight() + 'px';
      s.scrollTop = want;
    }
  }
  contentHeight() { return this.layout.totalRows() * this.layout.lineHeight + PAD_TOP * 2 + this.layout.lineHeight; }
  /** Measures the rest of the document when the browser is idle. */
  scheduleMeasure() {
    if (this.measureQueued || this.disposed) return;
    this.measureQueued = true;
    const run = () => {
      this.measureQueued = false;
      if (this.disposed) return;
      let res = { changed: false, done: true };
      this.keepAnchor(() => { res = this.layout.measureSome(12); });
      if (res.changed) this.requestRender();
      if (!res.done) this.scheduleMeasure();
    };
    if ('requestIdleCallback' in window) window.requestIdleCallback(run, { timeout: 300 });
    else setTimeout(run, 30);
  }

  /* ------------------------------------------------------------ transactions */

  /** Applies ascending changes; returns their inverse. */
  applyRaw(changes: Change[]) {
    this.emit('beforeChange', changes); // positions in the document before the edit (LSP sync)
    const doc = this.doc;
    const inverse: Change[] = [];
    let d = 0;
    for (const c of changes) {
      inverse.push({ from: c.from + d, to: c.from + d + c.insert.length, insert: doc.slice(c.from, c.to) });
      d += c.insert.length - (c.to - c.from);
    }
    let minLine = Infinity;
    for (let i = changes.length - 1; i >= 0; i--) {
      const c = changes[i];
      const r = this.doc.replace(c.from, c.to, c.insert);
      this.hl.splice(r.line, r.removed, r.added);
      this.folds.splice(this, r.line, r.removed, r.added);
      this.complexity?.splice(r.line, r.removed, r.added);
      this.layout.splice(r.line, r.removed, r.added);
      minLine = Math.min(minLine, r.line);
    }
    // Folds that stay moved with their lines (Layout.splice); only lines under a dropped fold may
    // show again (or stay hidden under a fold nested inside it).
    // A change that only adds or removes whole lines after the line it starts on: what it removed
    // and what it inserted each start with a line break, and after it a line ends.
    const after = new Map(changes.map((c, i) => [c, inverse[i]]));
    const linesAfter = (c: Change) => {
      const inv = after.get(c);
      if (!inv || (!c.insert && !inv.insert) || (c.insert && c.insert[0] !== '\n') || (inv.insert && inv.insert[0] !== '\n')) return false;
      const next = this.doc.charAt(inv.to);
      return next === '' || next === '\n';
    };
    for (const f of this.folds.map(changes, linesAfter)) {
      if (f.kind === 'inline') continue;
      const a = this.doc.lineAt(f.from), b = this.doc.lineAt(f.to);
      if (b > a) this.layout.setHiddenLines(a + 1, this.folds.hiddenIn(this.doc, a + 1, b));
    }
    const last = inverse[inverse.length - 1];
    this.layout.afterEdit(minLine, this.doc.lineAt(last.to));
    this.scheduleMeasure();
    return inverse;
  }

  /**
   * The one way to change the document or the selection.
   */
  dispatch({ changes = null, selection = null, kind = 'select', record = true, scroll = true, force = false }: {
    changes?: Change[] | null, selection?: { ranges: SelRange[], main?: number } | null, kind?: string,
    record?: boolean, scroll?: boolean | 'center', force?: boolean,
  }) {
    const before = this.sel;
    let applied: Change[] | null = null;
    if (changes && changes.length && (!this.options.readOnly || force)) {
      applied = cleanChanges(changes);
      // A folded block is one read-only unit until it is unfolded.
      const blocked = this.foldBlocking(applied, kind);
      if (blocked) { this.onFoldBlocked(blocked, kind); return; }
      // Read-only ranges: typing, pasting and deleting into them is refused.
      if (this.guards?.blocking(applied, kind)) { this.toast(this.phrases.readOnlyRange, 'warn'); this.flashLine(this.doc.lineAt(this.guards.blocking(applied, kind)?.from ?? 0)); return; }
      if (applied.length) {
        const inverse = this.applyRaw(applied);
        this.sel = normalizeSelection(selection ?? before, this.doc.length);
        if (record) this.history.push(applied, inverse, before, this.sel, kind);
      } else if (selection) this.sel = normalizeSelection(selection, this.doc.length);
    } else {
      if (kind !== 'compose') this.history.close();
      if (selection) {
        const next = normalizeSelection(selection, this.doc.length);
        this.recordJump(before.ranges[before.main].head, next.ranges[next.main].head, kind);
        this.sel = next;
      }
    }
    if (kind === 'reveal') this.revealFoldsAtSelection();
    else this.snapOutOfFolds(before.ranges[before.main].head); // before revealHidden: stepping over a fold must not open it
    this.revealHidden();
    this.revealLongLines();
    this.lastTransaction = {
      kind,
      changes: (applied || []).slice(0, 8).map((c) => ({ from: c.from, to: c.to, insert: c.insert.length > 40 ? c.insert.slice(0, 40) + '…' : c.insert })),
      changeCount: applied ? applied.length : 0,
    };
    this.afterChange(scroll);
    if (applied) this.emit('change', { kind, changes: applied });
    this.emit('selection', this.sel);
  }
  /**
   * fn(range) returns {changes, range} with range in coordinates after only its own changes.
   */
  changeByRange(fn: (r: SelRange) => {changes: Change[], range: SelRange}, kind: string) {
    if (this.options.readOnly) { this.announce(this.phrases.readOnly); return; }
    const changes: Change[] = [];
    const ranges: SelRange[] = [];
    let delta = 0;
    for (const r of this.sel.ranges) {
      const res = fn(r);
      for (const c of res.changes) changes.push(c);
      ranges.push({ anchor: res.range.anchor + delta, head: res.range.head + delta, side: res.range.side });
      for (const c of res.changes) delta += c.insert.length - (c.to - c.from);
    }
    this.dispatch({ changes, selection: { ranges, main: this.sel.main }, kind });
  }
  setSelection(ranges: SelRange[], main: number, opts: {scroll?: boolean | 'center', kind?: string} = {}) {
    this.dispatch({ selection: { ranges, main }, kind: opts.kind || 'select', scroll: opts.scroll ?? true });
  }
  /* ------------------------------------------------------------ folded blocks are units */

  /**
   * Each fold as a span from the start of its header line to the end of its last hidden line.
   * `inner` is where the hidden part begins (the end of the header's visible text): the header
   * line before it is ordinary text, typed into and stepped through like any other.
   */
  foldSpans() { return this.folds.list.map((f) => this.foldSpan(f)); }
  foldSpan(f: Fold) {
    const doc = this.doc;
    return { start: f.kind === 'inline' ? f.from : doc.lineStart(doc.lineAt(f.from)), inner: f.from, end: f.to, fold: f };
  }
  /**
   * The fold a user edit would cut into, or null. Edits that replace a whole
   * folded block are allowed (delete/cut/move a folded function); programmatic
   * edits are allowed and open the fold.
   * Runs on every keystroke: the folds are tested on their offsets first, and only one an edit
   * reaches into gets its header line looked up (thousands of folds after "fold all").
   */
  foldBlocking(changes: Change[], kind: string) {
    const list = this.folds.list;
    if (!list.length || FOLD_FREE_KINDS.has(kind)) return null;
    for (let i = 0; i < list.length; i++) {
      const f = list[i];
      for (const c of changes) {
        const cuts = c.from < f.to && c.to > f.from;
        const inside = c.from === c.to && c.from > f.from && c.from < f.to;
        if (!cuts && !inside) continue;
        const s = this.foldSpan(f);
        if (!(c.from <= s.start && c.to >= s.end)) return s;
      }
    }
    return null;
  }
  onFoldBlocked(s: {start: number, end: number}, kind: string) {
    if (kind === 'delete' || kind === 'cut') {
      // Backspace/Delete next to a folded block selects it; pressing again deletes it.
      this.dispatch({ selection: { ranges: [{ anchor: s.start, head: s.end }] }, kind: 'select-fold', scroll: false });
      this.announce(this.phrases.foldedSelected);
    } else this.announce(this.phrases.foldedReadOnly);
    this.flashLine(this.doc.lineAt(s.start));
  }
  /** Carets never stop inside a folded block: they go to its start or end. */
  snapOutOfFolds(prevHead: number) {
    const list = this.folds.list;
    if (!list.length) return;
    let changed = false;
    const ranges = this.sel.ranges.map((r) => {
      let { anchor, head } = r;
      for (let i = 0; i < list.length; i++) {
        const f = list[i];
        // Most folds are nowhere near the caret: tested on offsets, the span made only for a hit.
        if (!(anchor > f.from && anchor < f.to) && !(head > f.from && head < f.to)) continue;
        const s = this.foldSpan(f);
        const inside = (p: number) => p > s.inner && p < s.end;
        if (anchor === head) {
          // Moving left steps over the block to the end of its header text; anything else lands after it.
          if (inside(head)) head = anchor = prevHead >= s.end && prevHead > head ? s.inner : s.end;
          continue;
        }
        const fwd = head > anchor;
        if (inside(anchor)) anchor = fwd ? s.start : s.end;
        if (inside(head)) head = fwd ? s.end : s.start;
      }
      if (anchor !== r.anchor || head !== r.head) changed = true;
      return { ...r, anchor, head };
    });
    if (changed) this.sel = normalizeSelection({ ranges, main: this.sel.main }, this.doc.length);
  }
  /** Search, go to line, definitions: unfold what the selection points into. */
  revealFoldsAtSelection() {
    if (!this.folds.list.length) return;
    let opened = false;
    for (const f of [...this.folds.list]) {
      if (this.sel.ranges.some((r) => (r.head > f.from && r.head < f.to) || (r.anchor > f.from && r.anchor < f.to))) { this.folds.remove(f); opened = true; }
    }
    if (opened) this.applyFolds();
  }

  /** Remembers where the caret was before a far jump (8+ lines). */
  recordJump(from: number, to: number, kind: string) {
    if (!this.options.cursorHistory || kind === 'history-nav' || kind === 'pointer' && this.pointer.drag) return;
    if (Math.abs(this.doc.lineAt(from) - this.doc.lineAt(to)) < 8) return;
    const h = this.cursorHistory;
    if (h.back[h.back.length - 1] !== from) h.back.push(from);
    if (h.back.length > 100) h.back.shift();
    h.forward = [];
  }
  /** Alt+Left / Alt+Right. */
  navigateHistory(dir: number) {
    const h = this.cursorHistory, from = dir < 0 ? h.back : h.forward, to = dir < 0 ? h.forward : h.back;
    const p = from.pop();
    if (p === undefined) return false;
    to.push(this.mainRange.head);
    const pos = Math.min(p, this.doc.length);
    this.dispatch({ selection: { ranges: [cursor(pos)] }, kind: 'history-nav', scroll: 'center' });
    this.flashLine(this.doc.lineAt(pos));
    return true;
  }
  /** Undo (true) or redo (false). */
  historyStep(isUndo: boolean) {
    const from = isUndo ? this.history.done : this.history.undone;
    const to = isUndo ? this.history.undone : this.history.done;
    const e = from.pop();
    if (!e) return false;
    const steps = isUndo ? [...e.steps].reverse() : e.steps;
    let lo = Infinity, hi = -1;
    // the change sets applied, in order (each in the text left by the one before)
    const applied: Change[][] = [];
    for (const s of steps) {
      const cs = isUndo ? s.inverse : s.changes;
      this.applyRaw(cs);
      applied.push(cs);
      for (const c of cs) { lo = Math.min(lo, c.from); hi = Math.max(hi, c.from + c.insert.length); }
    }
    to.push(e);
    this.history.close();
    this.sel = normalizeSelection(isUndo ? e.selBefore : e.selAfter, this.doc.length);
    this.revealHidden();
    this.lastTransaction = { kind: isUndo ? 'undo' : 'redo', changes: [], changeCount: e.steps.length };
    this.afterChange(true);
    if (hi > lo) this.flash(lo, Math.min(hi, this.doc.length));
    this.emit('change', { kind: isUndo ? 'undo' : 'redo', changes: [], steps: applied });
    return true;
  }
  /** Opens folds that hide a caret. */
  revealHidden() {
    if (!this.folds.list.length) return;
    let opened = false;
    for (const r of this.sel.ranges) {
      const line = this.doc.lineAt(r.head);
      if (!this.layout.hidden[line]) continue;
      // The end of a folded block is a valid caret position ("after the block").
      for (const f of [...this.folds.list]) if (f.from < r.head && r.head < f.to) { this.folds.remove(f); opened = true; }
    }
    if (opened) this.layout.setHidden(this.folds.hidden(this.doc));
  }
  afterChange(scroll: boolean | 'center') {
    this.input.sync();
    this.render();
    // Typewriter mode: the caret's line stays in the middle of the view.
    if (scroll && this.options.typewriter) this.centerCaretNow();
    else if (scroll) this.scrollToCaret(scroll === 'center');
  }

  /** A short notice in the corner (also announced to screen readers). */
  toast(text: string, kind: 'info' | 'warn' = 'info') {
    this.announce(text);
    let el = this.host.querySelector('.ce-toast') as HTMLElement | null;
    if (!el) { el = document.createElement('div'); el.className = 'ce-toast'; el.setAttribute('aria-hidden', 'true'); this.host.append(el); }
    el.textContent = text;
    el.dataset.kind = kind;
    el.hidden = false;
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => { if (el) el.hidden = true; }, 4000);
  }
  /** Ctrl+wheel / Ctrl+= / Ctrl+-: font size with a matching line height. @param delta (0 resets) */
  zoom(delta: number) {
    const size = delta === 0 ? DEFAULT_OPTIONS.fontSize : Math.max(8, Math.min(40, this.options.fontSize + delta));
    if (size === this.options.fontSize) return false;
    this.keepAnchor(() => {
      this.options.fontSize = size;
      this.options.lineHeight = Math.round(size * (DEFAULT_OPTIONS.lineHeight / DEFAULT_OPTIONS.fontSize));
      this.applyHostClasses();
      this.measureAll();
    });
    this.render();
    this.toast(Math.round((size / DEFAULT_OPTIONS.fontSize) * 100) + '%');
    this.emit('zoom', size);
    return true;
  }

  /* ------------------------------------------------------------ folding */

  /** Shows (or removes) the drop gap. */
  setDropPreview(p: {pos: number, text: string} | null) {
    const cur = this.dropPreview;
    if (cur === p || (cur && p && cur.pos === p.pos && cur.text === p.text)) return;
    this.dropPreview = p;
    this.render();
  }
  foldLine(line: number) {
    // A long string or comment under the caret (or on a wrapped line without a block) folds inline.
    const caretLine = this.doc.lineAt(this.mainRange.head) === line;
    const col = caretLine ? this.mainRange.head - this.doc.lineStart(line) : -1;
    const inline = inlineFoldCandidate(this, line, col);
    const tokenUnderCaret = inline && caretLine && this.mainRange.head >= inline.from && this.mainRange.head <= inline.to;
    if (inline && (tokenUnderCaret || !this.folds.range(this, line))) {
      if (!this.folds.addInline(inline.from, inline.to, inline.label)) return false;
      this.applyFolds();
      if (this.sel.ranges.some((r) => r.head > inline.from && r.head < inline.to)) this.setSelection([cursor(inline.to)], 0, { scroll: false });
      this.announce(this.phrases.folded);
      return true;
    }
    let r = this.folds.range(this, line);
    // Not a fold start: fold the innermost range that contains the line.
    for (let i = line - 1; !r && i >= 0 && line - i < 2000; i--) {
      const c = this.folds.range(this, i);
      if (c && c.end >= line) r = c;
    }
    if (!r || !this.folds.add(this.doc, r)) return false;
    this.applyFolds();
    // Carets inside the fold move to its start line.
    const end = this.doc.lineEnd(r.start), hidden = this.layout.hidden;
    if (this.sel.ranges.some((x) => hidden[this.doc.lineAt(x.head)])) this.setSelection([cursor(end)], 0, { scroll: false });
    this.announce(this.phrases.folded);
    return true;
  }
  unfoldLine(line: number) {
    const doc = this.doc;
    const f = this.folds.list.find((x) => doc.lineAt(x.from) === line) ??
      this.folds.list.find((x) => doc.lineAt(x.from) <= line && line <= doc.lineAt(x.to));
    if (!f) return false;
    this.folds.remove(f);
    this.applyFolds();
    this.flashLine(doc.lineAt(f.from) + 1, Math.min(doc.lineAt(f.to), doc.lineAt(f.from) + 30));
    this.announce(this.phrases.unfolded);
    return true;
  }
  toggleFold(line: number) { return this.folds.foldAtLine(this.doc, line) ? this.unfoldLine(line) : this.foldLine(line); }
  foldAll(filter?: (r: FoldRange) => boolean) {
    let i = 0;
    while (i < this.doc.lineCount) {
      const r = this.folds.range(this, i);
      if (r && (!filter || filter(r))) { this.folds.add(this.doc, r); i = r.end + 1; } else i++;
    }
    this.applyFolds();
    const hidden = this.layout.hidden;
    if (this.sel.ranges.some((x) => hidden[this.doc.lineAt(x.head)])) this.setSelection([cursor(this.doc.lineEnd(this.layout.visibleLine(this.doc.lineAt(this.mainRange.head))))], 0);
  }
  unfoldAll() { this.folds.clear(); this.applyFolds(); }
  /** Folds the selected lines by hand (any lines, not only a block); the first one stays visible. */
  foldSelection() {
    let any = false;
    for (const r of this.sel.ranges) {
      const a = Math.min(r.anchor, r.head), b = Math.max(r.anchor, r.head);
      const start = this.doc.lineAt(a);
      let end = this.doc.lineAt(b);
      if (end > start && b === this.doc.lineStart(end)) end--; // selection ending at a line start
      if (end > start && this.folds.add(this.doc, { start, end, label: '⋯', kind: 'manual' })) any = true;
    }
    if (!any) return false;
    this.applyFolds();
    this.setSelection([cursor(this.doc.lineEnd(this.layout.visibleLine(this.doc.lineAt(this.mainRange.head))))], 0, { scroll: false });
    this.announce(this.phrases.folded);
    return true;
  }
  /** Folds every block at nesting level n (1 = outermost); others keep their state. */
  foldLevel(n: number) {
    // ends of the enclosing ranges
    const stack: number[] = [];
    for (let i = 0; i < this.doc.lineCount; i++) {
      while (stack.length && stack[stack.length - 1] < i) stack.pop();
      const r = this.folds.range(this, i);
      if (!r) continue;
      if (stack.length + 1 === n) this.folds.add(this.doc, r);
      stack.push(r.end);
    }
    this.applyFolds();
    const hidden = this.layout.hidden;
    if (this.sel.ranges.some((x) => hidden[this.doc.lineAt(x.head)])) this.setSelection([cursor(this.doc.lineEnd(this.layout.visibleLine(this.doc.lineAt(this.mainRange.head))))], 0);
    return true;
  }
  /** The folds as plain data (offsets), to save with the file and restore later. */
  getFoldState() { return this.folds.list.map((f) => ({ from: f.from, to: f.to, label: f.label, kind: f.kind })); }
  /**
   * Restores folds saved with getFoldState (folds that no longer fit the text are skipped).
   */
  setFoldState(state: {from: number, to: number, label: string, kind: string}[]) {
    const n = this.doc.length;
    this.folds.list = (state ?? []).filter((f) => Number.isInteger(f.from) && Number.isInteger(f.to) && f.from >= 0 && f.to <= n && f.from <= f.to)
      .map((f) => ({ from: f.from, to: f.to, label: String(f.label ?? '⋯'), kind: String(f.kind ?? 'manual') })).sort((a, b) => a.from - b.from);
    this.applyFolds();
  }
  applyFolds() {
    // Lines below a fold glide up (or down when it opens); opened lines fade in.
    if (!this.inMotion && this.motionOn) { this.inMotion = true; try { this.withMotion(() => this.applyFolds()); } finally { this.inMotion = false; } return; }
    this.keepAnchor(() => {
      this.layout.lineCache.clear(); // placeholders are widgets: lines re-layout
      this.layout.setHidden(this.folds.hidden(this.doc));
      for (let i = 0; i < this.doc.lineCount; i++) this.layout.exact[i] = 0;
    });
    this.render();
    this.scheduleMeasure();
  }

  /* ------------------------------------------------------------ animations */

  /** Briefly highlights a range (paste, undo, replace…). */
  flash(from: number, to: number, cls: string = 'ce-flash') {
    if (!this.options.flashChanges || this.options.animations === 'none' || to <= from) return;
    this.flashList.push({ id: ++flashId, from, to, cls, until: performance.now() + 900, line: false });
    this.scheduleFlashCleanup();
  }
  /** Highlights whole lines (go to line, unfold…). */
  flashLine(a: number, b: number = a) {
    if (!this.options.flashChanges || this.options.animations === 'none' || b < a) return;
    this.flashList.push({ id: ++flashId, from: this.doc.lineStart(a), to: this.doc.lineEnd(b), cls: 'ce-flash-line', until: performance.now() + 1100, line: true });
    this.scheduleFlashCleanup();
  }
  scheduleFlashCleanup() {
    this.render();
    setTimeout(() => {
      const now = performance.now();
      const before = this.flashList.length;
      this.flashList = this.flashList.filter((f) => f.until > now);
      if (this.flashList.length !== before) this.render();
    }, 1200);
  }

  /* ------------------------------------------------------------ scrolling */

  /**
   * Our own smooth scroll: the browser's (scrollTo smooth) stops as soon as anything sets
   * scrollTop, and keeping the view steady while lines get measured does exactly that. The target
   * is asked again every frame, so lines measured on the way do not throw the scroll off.
   */
  animateScroll(target: () => number) {
    const s = this.els.scroller, from = s.scrollTop, start = performance.now(), id = ++this.scrollAnimId, ms = 260;
    this.scrollAnim = id;
    const step = () => {
      if (this.scrollAnim !== id || this.disposed) return;
      const t = Math.min(1, (performance.now() - start) / ms), e = 1 - Math.pow(1 - t, 3);
      const to = Math.max(0, Math.min(target(), s.scrollHeight - s.clientHeight));
      s.scrollTop = from + (to - from) * e;
      this.render();
      if (t >= 1) { this.scrollAnim = 0; return; }
      // Next frame, or a timer if frames are not coming (hidden or throttled page): whichever is first.
      let fired = false;
      const next = () => { if (!fired) { fired = true; step(); } };
      requestAnimationFrame(next);
      setTimeout(next, 24);
    };
    step();
  }
  /** Puts the caret's line in the middle at once (typewriter mode follows every keystroke). */
  centerCaretNow() {
    const s = this.els.scroller, c = this.layout.coordsAt(this.mainRange.head, this.mainRange.side);
    const target = Math.max(0, c.y + PAD_TOP + this.layout.lineHeight / 2 - s.clientHeight / 2);
    this.els.sizer.style.height = this.contentHeight() + this.els.scroller.clientHeight / 2 + 'px';
    if (Math.abs(s.scrollTop - target) > 0.5) s.scrollTop = target;
  }
  scrollToCaret(center = false) {
    const s = this.els.scroller, m = this.mainRange, c = this.layout.coordsAt(m.head, m.side), lh = this.layout.lineHeight;
    const top = c.y + PAD_TOP;
    let target = s.scrollTop;
    if (center && (top < s.scrollTop || top + lh > s.scrollTop + s.clientHeight)) target = top - s.clientHeight / 2;
    else if (top < s.scrollTop) target = top - 2;
    else if (top + lh > s.scrollTop + s.clientHeight) target = top + lh - s.clientHeight + 2;
    if (target !== s.scrollTop) {
      this.els.sizer.style.height = this.contentHeight() + 'px';
      const smooth = center && this.options.animations === 'full' && !matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (smooth) this.animateScroll(() => { const cc = this.layout.coordsAt(this.mainRange.head, this.mainRange.side); return cc.y + PAD_TOP - s.clientHeight / 2; });
      else { this.scrollAnim = 0; s.scrollTop = target; }
    }
    const left = c.x + PAD_LEFT;
    if (left < s.scrollLeft + 4) s.scrollLeft = Math.max(0, left - 40);
    else if (left > s.scrollLeft + s.clientWidth - 12) s.scrollLeft = left - s.clientWidth + 40;
  }

  /* ------------------------------------------------------------ rendering */

  requestRender() {
    if (this.renderQueued) return;
    this.renderQueued = true;
    requestAnimationFrame(() => { this.renderQueued = false; this.render(); });
  }

  rowRects(v: VisibleRow, from: number, to: number, cls: string, out: Rect[]) {
    const { L, k, y, ls } = v, row = L.rows[k], lh = this.layout.lineHeight * (L.scale ?? 1);
    const rf = ls + row.from, rt = ls + row.to;
    if (to < rf || from > rt) return;
    const a = Math.max(from, rf), z = Math.min(to, rt);
    const pieces: [number, number][] = [];
    // Only the clusters of [a, z) (binary search on the boundaries): a 1 MB line has a million clusters.
    // Bidi rows keep the full walk (visual order differs from logical order).
    const c0 = L.rtl ? row.c0 : Math.max(row.c0, boundaryIndex(L.b, a - ls) - 1);
    const c1 = L.rtl ? row.c1 : Math.min(row.c1, boundaryIndex(L.b, z - ls) + 1);
    for (let c = c0; c < c1; c++) {
      // Width-only widgets are never selected; a widget that stands in for text (inline fold) is.
      if (L.wid && L.wid[c] && L.b[c] === L.b[c + 1]) continue;
      if (ls + L.b[c] >= a && ls + L.b[c + 1] <= z) pieces.push([L.cl[c], L.cr[c]]);
    }
    if (L.rtl) pieces.sort((p, q) => p[0] - q[0]);
    let cur: [number, number] | null = null;
    for (const p of pieces) {
      if (cur && p[0] - cur[1] < 0.5 + (L.wid ? 20 : 0) && p[0] >= cur[0]) cur[1] = Math.max(cur[1], p[1]);
      else { if (cur) out.push({ x: cur[0], y, w: cur[1] - cur[0], h: lh, cls }); cur = [p[0], p[1]]; }
    }
    if (cur) out.push({ x: cur[0], y, w: cur[1] - cur[0], h: lh, cls });
    if (k === L.rows.length - 1 && to > rt && from <= rt && cls === 'ce-sel') {
      out.push({ x: row.width, y, w: Math.round(this.measurer.cell('') * 0.7 * (L.scale ?? 1)), h: lh, cls });
    }
  }

  indentWidth(line: string) {
    let cols = 0;
    for (const ch of line) { if (ch === ' ') cols++; else if (ch === '\t') cols += this.options.tabSize - (cols % this.options.tabSize); else break; }
    return cols;
  }
  /** Indent of a line for guides; blank lines take their neighbours'. */
  guideIndent(i: number) {
    const doc = this.doc, text = doc.line(i);
    if (text.trim()) return this.indentWidth(text);
    let a = 0, b = 0;
    for (let j = i - 1; j >= 0 && i - j < 200; j--) { const t = doc.line(j); if (t.trim()) { a = this.indentWidth(t); break; } }
    for (let j = i + 1; j < doc.lineCount && j - i < 200; j++) { const t = doc.line(j); if (t.trim()) { b = this.indentWidth(t); break; } }
    return Math.min(a, b);
  }

  /**
   * The block around the caret for the active indent guide, found by indentation (as guides are
   * drawn): the nearest less-indented line above is the header, the block ends at the next line
   * indented no deeper than the header. Bounded scans, no tokenizing: it runs on every keystroke.
   */
  activeGuide() {
    const head = this.mainRange.head, key = head + ':' + this.doc.length + ':' + this.history.done.length;
    if (this.guideKey === key) return this.guideVal;
    this.guideKey = key;
    const doc = this.doc, line = doc.lineAt(head), LIMIT = 3000;
    // On a header line ("function f() {") the block below it is the active one.
    let ind = this.guideIndent(line);
    const next = line + 1 < doc.lineCount ? this.guideIndent(line + 1) : 0;
    let from = -1;
    if (doc.line(line).trim() && next > ind) from = line;
    else {
      if (ind === 0) return (this.guideVal = null);
      for (let i = line - 1; i >= 0 && line - i < LIMIT; i--) if (doc.line(i).trim() && this.indentWidth(doc.line(i)) < ind) { from = i; break; }
    }
    if (from < 0) return (this.guideVal = null);
    const hi = this.indentWidth(doc.line(from));
    let to = doc.lineCount;
    for (let i = Math.max(line, from) + 1; i < doc.lineCount && i - line < LIMIT; i++) if (doc.line(i).trim() && this.indentWidth(doc.line(i)) <= hi) { to = i; break; }
    this.guideVal = to > from + 1 ? { from, to, level: Math.floor(hi / this.options.tabSize) } : null;
    return this.guideVal;
  }
  /** The text to highlight elsewhere: the selection, or the word at the caret. */
  occurrenceTarget() {
    const m = this.mainRange;
    if (!isEmpty(m)) {
      const t = this.doc.slice(rFrom(m), rTo(m));
      if (t.length > 100 || t.includes('\n') || !t.trim()) return null;
      return { text: t, word: false };
    }
    const line = this.doc.lineAt(m.head), ls = this.doc.lineStart(line);
    const w = wordAround(this.doc.line(line), m.head - ls);
    if (!w || !WORD_CHAR_RE.test(w.text)) return null;
    return { text: w.text, word: true };
  }

  render() {
    if (this.disposed) return;
    const s = this.els.scroller, lay = this.layout, doc = this.doc, lh = lay.lineHeight, o = this.options;
    let st = s.scrollTop;
    const h = s.clientHeight;
    // The scroller's box, read once before anything is drawn: listeners of "update" (sticky
    // headers, minimap…) use it instead of reading the DOM after the renderer wrote to it, which
    // would make the browser lay the page out again in the middle of the frame.
    this.view = { top: s.offsetTop, width: s.clientWidth, height: h, scrollTop: st, scrollLeft: s.scrollLeft, hostWidth: this.host.clientWidth };
    // Visible lines must be exact; if measuring changes heights, keep the anchor.
    for (let iter = 0; iter < 3; iter++) {
      const r0 = Math.max(0, Math.floor((st - PAD_TOP) / lh) - 4), r1 = Math.ceil((st - PAD_TOP + h) / lh) + 4;
      let changed = false;
      this.keepAnchor(() => {
        for (let line = lay.lineAtRow(r0); line < doc.lineCount; line++) {
          if (lay.hidden[line]) continue;
          if (lay.rowStart(line) > r1) break;
          if (lay.ensureExact(line)) changed = true;
        }
      });
      st = s.scrollTop;
      if (!changed) break;
    }
    const total = lay.totalRows();
    const r0 = Math.max(0, Math.floor((st - PAD_TOP) / lh) - 4);
    const r1 = Math.min(total - 1, Math.ceil((st - PAD_TOP + h) / lh) + 4);
    const m = this.mainRange;
    const mainLine = doc.lineAt(m.head);
    // Focus mode: the block around the caret (by indentation), or its paragraph, stays bright.
    const focus = this.tour?.range() ?? (o.focusMode ? this.focusRange(mainLine) : null);
    const rows: RowItem[] = [];
    const gutter: GutterItem[] = [];
    const visible: VisibleRow[] = [];
    const blocks: BlockItem[] = [];
    // worst diagnostic severity per line (gutter marks)
    const diagByLine = new Map<number, number>();
    if (o.gutterDiagnostics && o.diagnostics) for (const d of this.allDiagnostics()) { const l = doc.lineAt(d.from); if (d.severity <= 2 && (!diagByLine.get(l) || d.severity < (diagByLine.get(l) as number))) diagByLine.set(l, d.severity); }
    for (let line = lay.lineAtRow(r0); line < doc.lineCount; line++) {
      if (lay.hidden[line]) continue;
      const base = lay.rowStart(line);
      if (base > r1) break;
      const L = lay.line(line), ls = doc.lineStart(line), above = L.above ?? 0;
      // Whole-row blocks above and below the text (code lens, error message, image).
      if (L.blocks) {
        let at = base, after = base + above + L.rows.length * (L.scale ?? 1);
        for (const b of L.blocks) {
          const start = b.side === 'above' ? at : after, size = b.height ? b.height / lh : b.rows;
          if (b.side === 'above') at += size; else after += size;
          if (start + size <= r0 || start > r1) continue;
          blocks.push({ key: line + ':' + b.side + ':' + b.key, y: start * lh, h: size * lh, render: b.render });
        }
      }
      const sc = L.scale ?? 1;
      for (let k = 0; k < L.rows.length; k++) {
        const vr = base + above + k * sc;
        if (vr + sc <= r0 || vr > r1) continue;
        const y = vr * lh;
        const hv = this.horizontalWindow(L, k);
        rows.push({ key: line + ':' + k, sig: lay.generation + '|' + k + '|' + L.key + (hv ? '|' + hv.k0 : ''), y, runs: hv ? hv.runs : lay.rowRuns(L, k), x0: hv?.x0 ?? L.rows[k].shift, meta: { line, k, ls }, dim: !!focus && (line < focus[0] || line > focus[1]), ...(sc !== 1 ? { scale: sc } : {}) });
        visible.push({ line, L, k, y, ls });
        if (k === 0) {
          const num = o.lineNumbers === 'relative' && line !== mainLine ? String(Math.abs(line - mainLine)) : String(line + 1);
          let fold: '' | 'open' | 'closed' = '';
          if (o.folding) fold = this.folds.foldAtLine(doc, line) ? 'closed' : this.folds.range(this, line) || inlineFoldCandidate(this, line) ? 'open' : '';
          gutter.push({ y, text: o.lineNumbers === 'off' ? '' : num, active: line === mainLine, fold, line, diag: diagByLine.get(line) ?? 0, chg: this.changes?.byLine.get(line) ?? '', mark: this.markers?.classes(line), cols: this.plugins?.gutterCells(line, (o.breakpoints || o.bookmarks ? 16 : 0) + 2) });
        }
      }
    }
    const layerWidth = lay.wrapWidth === Infinity ? lay.maxWidth : lay.wrapWidth;
    const fullWidth = Math.max(s.clientWidth, layerWidth + PAD_LEFT + PAD_RIGHT);
    const rects: Rect[] = [];
    const tabW = lay.tabWidth;

    if (o.highlightActiveLine && isEmpty(m) && this.sel.ranges.length === 1) {
      const c = lay.coordsAt(m.head, m.side);
      rects.push({ x: -PAD_LEFT, y: c.y, w: fullWidth, h: c.h, cls: 'ce-curline' });
    }
    if (o.indentGuides) {
      const cache = new Map<number, number>();
      // The guide of the block around the caret is drawn stronger.
      const act = o.activeIndentGuide ? this.activeGuide() : null;
      for (const v of visible) {
        let ind = cache.get(v.line);
        if (ind === undefined) { ind = this.guideIndent(v.line); cache.set(v.line, ind); }
        const levels = Math.floor(ind / o.tabSize);
        for (let j = 0; j < levels; j++) {
          const on = act && j === act.level && v.line > act.from && v.line < act.to;
          rects.push({ x: j * tabW * (v.L.scale ?? 1), y: v.y, w: 0, h: lh * (v.L.scale ?? 1), cls: on ? 'ce-guide ce-active' : 'ce-guide' });
        }
      }
    }
    // The line a debugger stopped on.
    const exec = this.markers?.execLine ?? -1;
    if (exec >= 0) for (const v of visible) if (v.line === exec) rects.push({ x: -PAD_LEFT, y: v.y, w: fullWidth, h: lh, cls: 'ce-execline' });
    if (o.rulers?.length && visible.length) {
      const top = visible[0].y, bottom = visible[visible.length - 1].y + lh, cellW = this.measurer.cell('');
      for (const col of o.rulers) rects.push({ x: col * cellW, y: top, w: 0, h: bottom - top, cls: 'ce-ruler' });
    }
    if (o.renderWhitespace === 'all') {
      for (const v of visible) {
        const row = v.L.rows[v.k];
        for (let c = row.c0; c < row.c1; c++) {
          if (v.L.text.charCodeAt(v.L.b[c]) !== 32 || (v.L.wid && v.L.wid[c])) continue;
          rects.push({ x: (v.L.cl[c] + v.L.cr[c]) / 2 - 1, y: v.y + lh / 2 - 1, w: 2, h: 2, cls: 'ce-ws-dot' });
        }
      }
    }
    const lspHl = this.lsp?.features && this.lsp.capabilities.documentHighlightProvider ? this.lsp.features.highlights : null;
    if (o.highlightOccurrences && lspHl) {
      for (const h of lspHl) for (const v of visible) this.rowRects(v, h.from, h.to, h.write ? 'ce-dochl-w' : 'ce-dochl', rects);
    } else if (o.highlightOccurrences && this.focused) {
      const t = this.occurrenceTarget();
      if (t) {
        const seen = new Set();
        for (const v of visible) {
          if (seen.has(v.line)) continue;
          seen.add(v.line);
          const text = doc.line(v.line);
          for (let i = text.indexOf(t.text); i >= 0; i = text.indexOf(t.text, i + 1)) {
            if (t.word && ((i > 0 && WORD_CHAR_RE.test(text[i - 1])) || WORD_CHAR_RE.test(text[i + t.text.length] ?? ''))) continue;
            for (const v2 of visible) if (v2.line === v.line) this.rowRects(v2, v.ls + i, v.ls + i + t.text.length, 'ce-occurrence', rects);
          }
        }
      }
    }
    this.search.decorate(visible, rects);
    for (const src of this.decorationSources) src(this, visible, rects);
    for (const r of this.sel.ranges) {
      if (!isEmpty(r)) for (const v of visible) this.rowRects(v, rFrom(r), rTo(r), 'ce-sel', rects);
    }
    const comp = this.input.composition;
    if (comp) for (const cr of comp.ranges) if (cr.to > cr.from) for (const v of visible) this.rowRects(v, cr.from, cr.to, 'ce-comp', rects);
    if (this.dropPos !== null) {
      const c = lay.coordsAt(this.dropPos, 1);
      rects.push({ x: c.x - 1, y: c.y, w: 2, h: lh, cls: 'ce-drop' });
    }
    const brackets: Rect[] = [];
    if (o.bracketMatching && this.focused && isEmpty(m) && !comp) {
      const pair = bracketPair(this, m.head);
      if (pair) for (const off of pair) { const b = lay.clusterRect(off); if (b) brackets.push({ ...b, cls: 'ce-bracket' }); }
    }
    const flashes: FlashItem[] = [];
    const now = performance.now();
    for (const f of this.flashList) {
      if (f.until < now) continue;
      const fr: Rect[] = [];
      for (const v of visible) {
        if (f.line) { const rf = v.ls, rt = doc.lineEnd(v.line); if (rf >= f.from && rt <= f.to) fr.push({ x: -PAD_LEFT, y: v.y, w: fullWidth, h: lh, cls: f.cls }); }
        else this.rowRects(v, f.from, f.to, f.cls, fr);
      }
      flashes.push({ id: f.id, rects: fr });
    }
    const carets: CaretItem[] = [];
    const r0y = r0 * lh, r1y = (r1 + 1) * lh;
    const many = this.sel.ranges.length > this.prevHeads.size;
    const heads = new Set<number>();
    for (const r of this.sel.ranges) {
      heads.add(r.head);
      const c = lay.coordsAt(r.head, r.side);
      if (c.y >= r0y - lh && c.y <= r1y) carets.push({ x: c.x, y: c.y, h: c.h, primary: r === m, born: many && this.prevHeads.size > 0 && !this.prevHeads.has(r.head) });
    }
    this.prevHeads = heads;
    // comments shown at full strength
    const reveal: [number, number][] = [];
    if (o.dimComments) {
      if (this.focused) for (const r of this.sel.ranges) { const c = commentRangeAt(this, r.head); if (c) reveal.push(c); }
      if (this.hoverPos !== null) { const c = commentRangeAt(this, this.hoverPos); if (c) reveal.push(c); }
    }
    const mc = lay.coordsAt(m.head, m.side);
    this.els.gutter.style.width = this.gutterWidth() + 'px';
    this.renderer.draw({
      height: this.contentHeight(),
      width: lay.wrapWidth === Infinity ? lay.maxWidth + PAD_LEFT + PAD_RIGHT : 0,
      layerWidth, layerLeft: PAD_LEFT, layerTop: PAD_TOP,
      scrollTop: st, viewHeight: h,
      gutterOffset: PAD_TOP - st, gutterWidth: this.gutterWidth(), lineHeight: lh,
      blocks, rows, gutter, rects, brackets, flashes, carets, reveal,
      input: { x: mc.x, y: mc.y },
    });
    this.view.scrollTop = st;
    this.emit('update');
  }

  /* ------------------------------------------------------------ debug */

  debugInfo() {
    const m = this.mainRange, doc = this.doc;
    const line = doc.lineAt(m.head), col = m.head - doc.lineStart(line);
    const b = clusterBounds(doc.line(line));
    let exact = 0;
    for (const e of this.layout.exact) exact += e;
    return {
      offset: m.head, line: line + 1, col: col + 1, clusterCol: boundaryIndex(b, col) + 1,
      ranges: this.sel.ranges.map((r, i) => ({ anchor: r.anchor, head: r.head, main: i === this.sel.main })),
      lastTransaction: this.lastTransaction,
      lines: doc.lineCount, measuredLines: exact, visualRows: this.layout.totalRows(),
      domRows: this.renderer.rows.size, folds: this.folds.list.length,
      cache: { lines: this.layout.lineCache.size, clusters: this.measurer.widths.size, tokens: this.hl.cache.size, rtlMeasures: this.measurer.rowMeasures },
      cell: +this.measurer.cell('').toFixed(4),
      wrapWidth: this.layout.wrapWidth === Infinity ? 'off' : Math.round(this.layout.wrapWidth),
      history: { undo: this.history.done.length, redo: this.history.undone.length },
      composing: !!this.input.composition, renderer: this.renderer.kind,
    };
  }

  /**
   * Compares every drawn glyph (Range on the rendered span) with the model:
   * the cluster's [left, right] and coordsAt(offset). Expected: 0 mismatches.
   * The canvas renderer draws glyphs at model x by construction (not checkable this way).
   */
  checkAlignment(tolerance = 0.5) {
    if (this.renderer.kind !== 'dom') return { checked: 0, rowsChecked: 0, mismatches: 0, maxDx: 0, samples: [], note: 'canvas' };
    const origin = this.els.layer.getBoundingClientRect();
    const range = document.createRange();
    const samples = [];
    let checked = 0, maxDx = 0, rowsChecked = 0, mismatches = 0;
    for (const e of this.renderer.rows.values()) {
      const { line, k } = e.meta;
      const L = this.layout.line(line), row = L.rows[k], ls = this.doc.lineStart(line);
      rowsChecked++;
      for (let c = row.c0; c < row.c1; c++) {
        if (L.wid && L.wid[c]) continue;
        const a = L.b[c], z = L.b[c + 1];
        const rect = clusterClientRect(e.el, a, z, range);
        if (!rect) continue;
        const gotL = rect.left - origin.left, gotR = rect.right - origin.left;
        const caret = this.layout.coordsAt(ls + a, 1);
        let dCaret;
        if (!L.rtl) dCaret = Math.abs(caret.x - gotL);
        else {
          const edges = [gotL, gotR];
          if (c > row.c0 && !(L.wid && L.wid[c - 1])) {
            const p = clusterClientRect(e.el, L.b[c - 1], a, range);
            if (p) edges.push(p.left - origin.left, p.right - origin.left);
          }
          dCaret = Math.min(...edges.map((x) => Math.abs(caret.x - x)));
        }
        const dx = Math.max(Math.abs(L.cl[c] - gotL), Math.abs(L.cr[c] - gotR), dCaret);
        const cy = (rect.top + rect.bottom) / 2 - origin.top;
        const yOk = cy >= caret.y && cy <= caret.y + caret.h;
        checked++;
        if (dx > maxDx) maxDx = dx;
        if (dx > tolerance || !yOk) {
          mismatches++;
          if (samples.length < 12) samples.push({ line: line + 1, col: a + 1, text: L.text.slice(a, z), model: +caret.x.toFixed(2), drawn: +gotL.toFixed(2), dx: +dx.toFixed(2), yOk });
        }
      }
    }
    return { checked, rowsChecked, mismatches, maxDx: +maxDx.toFixed(3), samples };
  }

  dispose() {
    this.disposed = true;
    this.resizeObserver.disconnect();
    this.bottom.ro?.disconnect();
    this.input.dispose();
    this.pointer.dispose();
    this.sticky.dispose();
    this.minimap.dispose();
    this.ghost.dispose();
    this.changes.dispose();
    this.peek.dispose();
    this.markers.dispose();
    this.menu.dispose();
    this.conflicts.dispose();
    this.keyMode?.dispose();
    this.touch.dispose();
    this.status.dispose();
    this.motion.dispose();
    this.workspace.dispose();
    this.guards.dispose();
    this.disposeKeyboardHelp();
    this.csv.dispose();
    this.remote.dispose();
    this.notes2.dispose();
    this.timeMachine.dispose();
    this.tour.dispose();
    this.a11y.dispose();
    this.live.dispose();
    this.props.dispose();
    this.pen.dispose();
    this.dictation.stop();
    this.large.dispose();
    this.ai.dispose();
    this.syntax.dispose();
    this.workerHl.dispose();
    this.search.worker?.terminate();
    this.lint.dispose();
    this.mdPreview?.dispose();
    this.values.dispose();
    this.completion.dispose();
    this.lsp?.dispose();
    this.renderer.dispose();
    this.host.textContent = '';
    this.host.className = this.host.className.replace(/\bce\S*/g, '').trim();
    this.listeners.clear();
  }
}
