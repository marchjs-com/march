import { Doc } from './text/doc.ts';
import type { Change } from './state/changes.ts';
import type { Range as SelRange, Selection } from './state/selection.ts';
import { History } from './state/history.ts';
import type { Language, Token } from './lang/registry.ts';
import './lang/all.ts';
import { Highlighter } from './lang/highlighter.ts';
import { Measurer } from './layout/measure.ts';
import { Layout } from './layout/layout.ts';
import type { LineLayout, WidgetProvider, Block } from './layout/layout.ts';
import { DOMRenderer } from './view/dom-renderer.ts';
import type { Rect, ViewElements } from './view/dom-renderer.ts';
import { Keymap } from './input/keymap.ts';
import { InputHandler } from './input/input.ts';
import { PointerHandler } from './input/pointer.ts';
import { FoldState } from './features/folding.ts';
import type { Fold, FoldRange } from './features/folding.ts';
import { LineMarks } from './state/line-marks.ts';
import { ValueController } from './features/values/controller.ts';
import type { PickerFactory } from './features/values/pickers.ts';
import { CompletionController } from './features/complete/controller.ts';
import type { CompletionSource } from './features/complete/sources.ts';
import { LinkedTags } from './features/tags.ts';
import { SearchPanel } from './features/search.ts';
import { BottomPanel } from './view/panels.ts';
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
import { CsvColumns } from './features/csv.ts';
import { MarkdownPreview } from './features/markdown-preview.ts';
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
import './features/component-preview.ts';
import type { EditorSource } from './source/sources.ts';
import type { LspClient } from './lsp/client.ts';
export type VisibleRow = {
    line: number;
    L: LineLayout;
    k: number;
    y: number;
    ls: number;
};
export declare const PAD_TOP = 4;
export declare const PAD_LEFT = 6;
export declare const PAD_RIGHT = 16;
export type EditorOptions = {
    value: string;
    language: string | Language;
    tabSize: number;
    insertSpaces: boolean;
    wrap: boolean;
    lineHeight: number;
    fontSize: number;
    lineNumbers: 'on' | 'relative' | 'off';
    readOnly: boolean;
    renderer: 'dom' | 'canvas' | 'webgl';
    animations: 'full' | 'subtle' | 'none';
    caretBlink: 'blink' | 'smooth' | 'phase' | 'expand' | 'solid';
    caretStyle: 'line' | 'block' | 'underline';
    autoCloseBrackets: boolean;
    highlightOccurrences: boolean;
    bracketMatching: boolean;
    folding: boolean;
    colorSwatches: boolean;
    indentGuides: boolean;
    renderWhitespace: 'none' | 'tabs' | 'all';
    highlightActiveLine: boolean;
    bidiCursor: 'visual' | 'logical';
    dragAndDrop: boolean;
    dimComments: boolean;
    valueEditors: boolean;
    valueTypes: string[] | Record<string, boolean> | null;
    hoverPreviews: boolean;
    valueHandle: boolean;
    ctrlClickLinks: boolean;
    multiCursor: boolean;
    boxSelection: boolean;
    regionFolding: boolean;
    search: boolean;
    flashChanges: boolean;
    completion: boolean;
    completeOnType: boolean;
    quietInStrings: boolean;
    wordCompletion: boolean;
    snippets: boolean;
    completionBuiltIns: boolean;
    completionSources: CompletionSource[];
    diagnostics: boolean;
    hoverInfo: boolean;
    signatureHelp: boolean;
    lineEnding: 'auto' | 'lf' | 'crlf';
    detectIndentation: boolean;
    smartPaste: boolean;
    cursorHistory: boolean;
    trimOnSave: boolean;
    finalNewlineOnSave: boolean;
    autoCloseTags: boolean;
    linkedTagEditing: boolean;
    breadcrumbs: boolean;
    codeActions: boolean;
    inlayHints: boolean;
    codeLens: boolean;
    gutterDiagnostics: boolean;
    inlineValues: boolean;
    showInvisibles: boolean;
    imageThumbnails: boolean;
    dataUriFolding: boolean;
    notes: boolean;
    clipboardHistory: boolean;
    autosave: number;
    autosaveKey: string;
    formatOnSave: boolean;
    funMode: boolean;
    funSound: boolean;
    complexityHints: boolean;
    complexityLimit: number;
    functionLengthLimit: number;
    statusBar: boolean;
    todoHighlights: boolean;
    focusMode: boolean;
    typewriter: boolean;
    zenMode: boolean;
    fileUrl: string;
    touch: boolean;
    keymapMode: 'default' | 'vim' | 'emacs';
    mergeConflicts: boolean;
    contextMenu: boolean;
    contextMenuItems: ((ed: Editor) => MenuItem[]) | null;
    breakpoints: boolean;
    bookmarks: boolean;
    formatOnType: boolean;
    formatOnPaste: boolean;
    changeMarkers: boolean;
    loadUri: ((uri: string) => Promise<string | null> | string | null) | null;
    maxLineLength: number;
    horizontalVirtualization: boolean;
    semanticHighlighting: boolean;
    inlineSuggest: boolean;
    inlineSuggestDelay: number;
    inlineSuggestProviders: GhostProvider[];
    stickyScroll: boolean;
    stickyScrollMaxLines: number;
    minimap: boolean;
    overviewRuler: boolean;
    pasteWarnings: boolean;
    emmet: boolean;
    shortcutHints: boolean;
    panelFocusKeys: boolean;
    largePasteConfirm: number;
    multiCursorPaste: boolean;
    csvAlign: boolean;
    coverage: boolean;
    testResults: boolean;
    markdownPreview: boolean;
    encodingFallback: string;
    remoteCursors: boolean;
    blame: boolean;
    debugValues: boolean;
    reviewComments: boolean;
    timeMachine: boolean;
    userName: string;
    screenReaderMode: boolean;
    audioCues: boolean;
    fontFamily: string;
    fontLigatures: boolean;
    wordLocale: string;
    touchMagnifier: boolean;
    lint: boolean;
    spellCheck: boolean;
    lintSources: LintSource[];
    spellChecker: ((word: string) => string | null | undefined) | null;
    liveValues: boolean;
    liveAuto: boolean;
    liveTimeout: number;
    propsPanel: boolean;
    pen: boolean;
    dictation: boolean;
    largeFileSize: number;
    workerSearchSize: number;
    syntaxTree: boolean;
    syntaxFolding: boolean;
    workerHighlight: boolean;
    codeLensPosition: 'end' | 'above';
    diagnosticLines: boolean;
    imageBlocks: boolean;
    imageBlockHeight: number;
    headingSizes: boolean;
    lineScale: ((line: number, text: string) => number | null | undefined) | null;
    syntaxTreeMaxSize: number;
    direction: 'ltr' | 'rtl';
    aiProvider: AiProvider | null;
    aiLabel: string;
    designTokens: boolean;
    pageTokens: boolean;
    themeTokens: Record<string, string> | null;
    componentPreview: ((tag: string, props: Record<string, unknown>, children: string) => HTMLElement | string | null) | null;
    propsFor: ((tag: string) => PropInfo[]) | null;
    componentDocs: ((tag: string) => string | null) | null;
    linkPreview: ((url: string) => Promise<{
        title?: string;
        description?: string;
        image?: string;
        siteName?: string;
    } | null>) | null;
    openPath: ((path: string, url: string) => void) | null;
    rulers: number[];
    mouseWheelZoom: boolean;
    bracketColors: boolean;
    activeIndentGuide: boolean;
    previewRemote: boolean;
    assetBase: string;
    pickers: Partial<Record<'date' | 'time' | 'datetime', PickerFactory>> | null;
    keymap: Record<string, string | null>;
    locale: string;
    phrases: Record<string, string>;
    ariaLabel: string;
};
export declare const DEFAULT_OPTIONS: EditorOptions;
export declare class Editor {
    options: EditorOptions;
    host: HTMLElement;
    els: ViewElements & {
        measure: HTMLElement;
        live: HTMLElement;
    };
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
    lastTransaction: {
        kind: string;
        changes: Change[];
        changeCount: number;
    } | null;
    focused: boolean;
    disposed: boolean;
    flashList: {
        id: number;
        from: number;
        to: number;
        cls: string;
        until: number;
        line: boolean;
    }[];
    /** drop position while dragging text */
    dropPos: number | null;
    /** running smooth scroll (animateScroll), 0 = none */
    scrollAnim: number;
    scrollAnimId: number;
    zenWired: boolean;
    inMotion: boolean;
    /** the scroller's box at the last render */
    view: {
        top: number;
        width: number;
        height: number;
        scrollTop: number;
        scrollLeft: number;
        hostWidth: number;
    };
    /** text being dragged and where it would land (a gap opens there) */
    dropPreview: {
        pos: number;
        text: string;
    } | null;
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
    blockStack: {
        before: SelRange;
        after: SelRange;
    }[] | undefined;
    /** smart selection steps (Shift+Alt+Right/Left) */
    expandStack: {
        before: SelRange[];
        main: number;
        after: SelRange[];
    }[] | undefined;
    /** connected language server (connectLsp) */
    lsp: LspClient | null;
    /** caret positions for Alt+Left / Alt+Right */
    cursorHistory: {
        back: number[];
        forward: number[];
    };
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
    guideVal: {
        from: number;
        to: number;
        level: number;
    } | null;
    guideKey: string;
    resizeObserver: ResizeObserver;
    /** the source opened with open() */
    source: EditorSource | undefined;
    stopWatch: (() => void) | undefined;
    openToken: number | undefined;
    loading: boolean | undefined;
    savedVersion: number | undefined;
    readOnlyBySource: boolean | undefined;
    constructor(host: HTMLElement, options?: Partial<EditorOptions>);
    createRenderer(): DOMRenderer;
    applyHostClasses(): void;
    setOption<K extends keyof EditorOptions>(name: K, value: EditorOptions[K]): void;
    getOption<K extends keyof EditorOptions>(name: K): EditorOptions[K];
    setLanguage(name: string | Language): void;
    on<P = unknown>(name: string, fn: (payload: P, ed: Editor) => void): () => boolean;
    emit(name: string, payload?: unknown): void;
    /** Where a long line is cut (see maxLineLength), or its length when it is shown whole.
     * Features that scan a line (value types, hints) stop here. */
    visibleLength(line: number): number;
    /** Layout hook: the line's tokens with a language server's semantic tokens laid over.
     */
    decorateTokens(line: number, tokens: Token[]): Token[];
    tokenSig(line: number): string;
    /** Parts of the text typing cannot change (the app's own edits still can). */
    setReadOnlyRanges(ranges: {
        from: number;
        to: number;
    }[]): void;
    /** Sticky notes as [{line, text}]. */
    getNotes(): {
        line: number;
        text: string;
    }[];
    setNotes(notes: {
        line: number;
        text: string;
    }[]): void;
    /** Scroll, selection and folds, to restore later (setViewState). */
    getViewState(): ViewState;
    setViewState(v: ViewState): void;
    /** The undo history as data, for the same text later (setHistory). */
    getHistory(): HistoryData;
    setHistory(h: HistoryData): boolean;
    /** Save transforms (trim, final newline, format), then the "save" event. */
    save(): Promise<string>;
    /** Another document in this editor (see setModel). */
    createModel(o?: {
        value?: string;
        language?: string;
        uri?: string;
        name?: string;
    }): Model;
    setModel(m: Model): void;
    /** Call just before switching theme colours: they cross-fade instead of flipping. */
    themeChange(): void;
    /** Full motion is on: animations "full" and the system does not ask for less motion. */
    get motionOn(): boolean;
    /**
     * Runs a change that moves lines (fold, unfold, move lines) and lets the rows glide from where
     * they were to where they are now; rows that were not on screen fade in. FLIP: positions are
     * read before, the change is drawn, then each row starts at its old place and moves to the new.
     * `oldLineOf` says where a line was before (default: same number).
     */
    withMotion<T>(fn: () => T, oldLineOf?: (line: number) => number): T;
    /** A constant expression's value as text ("12*4" → "48"), or null. Arrow functions are
     * declared so that the command can be passed as text tools need it. */
    evaluateExpression: (src: string) => string | null;
    /** Lines kept bright in focus mode: the caret's block (header to closing line) or paragraph. */
    focusRange(line: number): [number, number];
    /** Zen mode: the editor fills the window, without the page around it (Esc leaves). */
    applyZen(): void;
    /** Turns Vim or Emacs keys on or off (keymapMode). */
    applyKeymapMode(): void;
    /**
     * Horizontal virtualization: a row far wider than the view (an opened minified line, a long data
     * line with wrapping off) is drawn only around the visible columns, in steps of one view width,
     * after a blank of the skipped width. Positions come from the layout, so nothing else changes.
     */
    horizontalWindow(L: LineLayout, k: number): {
        k0: number;
        x0: number;
        runs: import("./view/row.ts").Run[];
    } | null;
    /** Lines with a breakpoint (0-based). */
    getBreakpoints(): number[];
    /** @param lines 0-based */
    setBreakpoints(lines: number[]): void;
    /** Marks the line a debugger stopped on; null clears it. @param line 0-based */
    setExecutionLine(line: number | null): void;
    /** Breakpoints with their conditions and log messages. */
    getBreakpointDetails(): (import("./features/markers.ts").BreakpointInfo & {
        line: number;
    })[];
    /** Test results shown at the end of their lines (null clears). */
    setTestResults(list: TestResult[] | null): void;
    /** Line coverage: a green (run) or red (not run) strip beside the text (null clears). */
    setCoverage(list: {
        line: number;
        hits: number;
    }[] | null): void;
    /** Problems from the language server and the linter together, sorted. */
    allDiagnostics(): import("./lsp/client.ts").Diagnostic[];
    /** Adds a plugin; returns a function that removes it. */
    use(plugin: Plugin): () => void;
    /** Runs the JavaScript in a worker and shows values, console output and errors on their lines. */
    runLive(): Promise<number>;
    /** Theme colours as CSS variables ("--ce-bg": "#1e1e1e"); null goes back to the page's. */
    setTheme(vars: Record<string, string> | null): void;
    /** Other people's carets and selections. */
    setRemoteCursors(users: RemoteUser[]): void;
    /** Who last changed each line (shown for the caret's line). */
    setBlame(list: BlameInfo[] | null): void;
    /** Variable values of a paused program, at the end of their lines. */
    setDebugValues(list: {
        line: number;
        values: Record<string, unknown>;
    }[] | null): void;
    setReviewThreads(list: ReviewThread[] | null): void;
    getReviewThreads(): ReviewThread[];
    /** Starts a code tour (default: the "// tour:" comments). */
    startTour(steps?: TourStep[]): boolean;
    /** Markdown preview beside the text (on: true / false, or toggles). */
    toggleMarkdownPreview(on?: boolean): boolean;
    /**
     * Opens a file's bytes: the encoding is detected (BOM, UTF-8, UTF-16, else encodingFallback) and kept for getBytes.
     */
    openBytes(bytes: Uint8Array | ArrayBuffer): {
        binary: boolean;
        encoding: Encoding;
    };
    /** The text as bytes in its encoding (BOM and line endings kept); lost: characters the encoding cannot hold. */
    getBytes(): {
        bytes: Uint8Array;
        lost: number;
        written: string;
    };
    /** The encoding to save in. */
    setEncoding(name: string, bom?: boolean): void;
    /** Reads the last opened bytes again in another encoding (a file that was guessed wrong). */
    reopenWithEncoding(name: string): boolean;
    /** Change markers compare with this text from now on (e.g. the committed file). */
    setBaseline(text: string): void;
    /** Shows a truncated long line in full. */
    openLongLine(line: number): void;
    /** A caret that lands in the hidden rest of a long line opens it. */
    revealLongLines(): void;
    computeInlineValues(): void;
    /** Screen-reader announcement. */
    announce(text: string): void;
    focus(): void;
    /** The text with the document's line ending. */
    getValue(): string;
    /** The text as it should be saved: trailing spaces trimmed and a final newline, when those options are on. */
    prepareSave(): string;
    /** Runs a command on the whole document without moving the selection. */
    execCommandSilently(name: string): void;
    setValue(text: string): void;
    /**
     * Opens a source (text in memory, a network or local file, a base with translation patches).
     * A large source that can stream shows its first part at once; the rest is added at the end as it
     * arrives (not in the undo history). Resolves when all of it is in.
     * @param o streamAbove: sizes above this stream in (default 2 MB)
     */
    open(source: EditorSource, o?: {
        streamAbove?: number;
    }): Promise<void>;
    /** Edits since the source was opened or saved. */
    isDirty(): boolean;
    /** The source's text again (after a change elsewhere). */
    reload(): Promise<void>;
    getSelection(): Selection;
    /** Selected text of every range, joined by newlines. */
    selectedText(): string;
    get mainRange(): SelRange;
    replaceRange(from: number, to: number, text: string): void;
    /** Used by colour-picker plugins. */
    replaceColor(from: number, to: number, color: string): void;
    execCommand(name: string): boolean;
    get lineHeight(): number;
    gutterWidth(): number;
    /** Width of the text area (where right-to-left rows end when wrapping is off). */
    textWidth(): number;
    computeWrapWidth(): number;
    measureAll(): void;
    posFromClient(cx: number, cy: number): {
        pos: number;
        side: number;
    };
    /** Runs fn and keeps the first visible line where it was on screen. */
    keepAnchor(fn: () => void): void;
    contentHeight(): number;
    /** Measures the rest of the document when the browser is idle. */
    scheduleMeasure(): void;
    /** Applies ascending changes; returns their inverse. */
    applyRaw(changes: Change[]): Change[];
    /**
     * The one way to change the document or the selection.
     */
    dispatch({ changes, selection, kind, record, scroll, force }: {
        changes?: Change[] | null;
        selection?: {
            ranges: SelRange[];
            main?: number;
        } | null;
        kind?: string;
        record?: boolean;
        scroll?: boolean | 'center';
        force?: boolean;
    }): void;
    /**
     * fn(range) returns {changes, range} with range in coordinates after only its own changes.
     */
    changeByRange(fn: (r: SelRange) => {
        changes: Change[];
        range: SelRange;
    }, kind: string): void;
    setSelection(ranges: SelRange[], main: number, opts?: {
        scroll?: boolean | 'center';
        kind?: string;
    }): void;
    /**
     * Each fold as a span from the start of its header line to the end of its last hidden line.
     * `inner` is where the hidden part begins (the end of the header's visible text): the header
     * line before it is ordinary text, typed into and stepped through like any other.
     */
    foldSpans(): {
        start: number;
        inner: number;
        end: number;
        fold: Fold;
    }[];
    foldSpan(f: Fold): {
        start: number;
        inner: number;
        end: number;
        fold: Fold;
    };
    /**
     * The fold a user edit would cut into, or null. Edits that replace a whole
     * folded block are allowed (delete/cut/move a folded function); programmatic
     * edits are allowed and open the fold.
     * Runs on every keystroke: the folds are tested on their offsets first, and only one an edit
     * reaches into gets its header line looked up (thousands of folds after "fold all").
     */
    foldBlocking(changes: Change[], kind: string): {
        start: number;
        inner: number;
        end: number;
        fold: Fold;
    } | null;
    onFoldBlocked(s: {
        start: number;
        end: number;
    }, kind: string): void;
    /** Carets never stop inside a folded block: they go to its start or end. */
    snapOutOfFolds(prevHead: number): void;
    /** Search, go to line, definitions: unfold what the selection points into. */
    revealFoldsAtSelection(): void;
    /** Remembers where the caret was before a far jump (8+ lines). */
    recordJump(from: number, to: number, kind: string): void;
    /** Alt+Left / Alt+Right. */
    navigateHistory(dir: number): boolean;
    /** Undo (true) or redo (false). */
    historyStep(isUndo: boolean): boolean;
    /** Opens folds that hide a caret. */
    revealHidden(): void;
    afterChange(scroll: boolean | 'center'): void;
    /** A short notice in the corner (also announced to screen readers). */
    toast(text: string, kind?: 'info' | 'warn'): void;
    /** Ctrl+wheel / Ctrl+= / Ctrl+-: font size with a matching line height. @param delta (0 resets) */
    zoom(delta: number): boolean;
    /** Shows (or removes) the drop gap. */
    setDropPreview(p: {
        pos: number;
        text: string;
    } | null): void;
    foldLine(line: number): boolean;
    unfoldLine(line: number): boolean;
    toggleFold(line: number): boolean;
    foldAll(filter?: (r: FoldRange) => boolean): void;
    unfoldAll(): void;
    /** Folds the selected lines by hand (any lines, not only a block); the first one stays visible. */
    foldSelection(): boolean;
    /** Folds every block at nesting level n (1 = outermost); others keep their state. */
    foldLevel(n: number): boolean;
    /** The folds as plain data (offsets), to save with the file and restore later. */
    getFoldState(): {
        from: number;
        to: number;
        label: string;
        kind: string;
    }[];
    /**
     * Restores folds saved with getFoldState (folds that no longer fit the text are skipped).
     */
    setFoldState(state: {
        from: number;
        to: number;
        label: string;
        kind: string;
    }[]): void;
    applyFolds(): void;
    /** Briefly highlights a range (paste, undo, replace…). */
    flash(from: number, to: number, cls?: string): void;
    /** Highlights whole lines (go to line, unfold…). */
    flashLine(a: number, b?: number): void;
    scheduleFlashCleanup(): void;
    /**
     * Our own smooth scroll: the browser's (scrollTo smooth) stops as soon as anything sets
     * scrollTop, and keeping the view steady while lines get measured does exactly that. The target
     * is asked again every frame, so lines measured on the way do not throw the scroll off.
     */
    animateScroll(target: () => number): void;
    /** Puts the caret's line in the middle at once (typewriter mode follows every keystroke). */
    centerCaretNow(): void;
    scrollToCaret(center?: boolean): void;
    requestRender(): void;
    rowRects(v: VisibleRow, from: number, to: number, cls: string, out: Rect[]): void;
    indentWidth(line: string): number;
    /** Indent of a line for guides; blank lines take their neighbours'. */
    guideIndent(i: number): number;
    /**
     * The block around the caret for the active indent guide, found by indentation (as guides are
     * drawn): the nearest less-indented line above is the header, the block ends at the next line
     * indented no deeper than the header. Bounded scans, no tokenizing: it runs on every keystroke.
     */
    activeGuide(): {
        from: number;
        to: number;
        level: number;
    } | null;
    /** The text to highlight elsewhere: the selection, or the word at the caret. */
    occurrenceTarget(): {
        text: string;
        word: boolean;
    } | null;
    render(): void;
    debugInfo(): {
        offset: number;
        line: number;
        col: number;
        clusterCol: number;
        ranges: {
            anchor: number;
            head: number;
            main: boolean;
        }[];
        lastTransaction: {
            kind: string;
            changes: Change[];
            changeCount: number;
        } | null;
        lines: number;
        measuredLines: number;
        visualRows: number;
        domRows: number;
        folds: number;
        cache: {
            lines: number;
            clusters: number;
            tokens: number;
            rtlMeasures: number;
        };
        cell: number;
        wrapWidth: string | number;
        history: {
            undo: number;
            redo: number;
        };
        composing: boolean;
        renderer: string;
    };
    /**
     * Compares every drawn glyph (Range on the rendered span) with the model:
     * the cluster's [left, right] and coordsAt(offset). Expected: 0 mismatches.
     * The canvas renderer draws glyphs at model x by construction (not checkable this way).
     */
    checkAlignment(tolerance?: number): {
        checked: number;
        rowsChecked: number;
        mismatches: number;
        maxDx: number;
        samples: never[];
        note: string;
    } | {
        checked: number;
        rowsChecked: number;
        mismatches: number;
        maxDx: number;
        samples: {
            line: number;
            col: number;
            text: string;
            model: number;
            drawn: number;
            dx: number;
            yOk: boolean;
        }[];
        note?: undefined;
    };
    dispose(): void;
}
