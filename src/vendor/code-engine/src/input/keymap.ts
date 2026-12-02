// Key bindings: "Mod-Shift-k" style names → command names. Mod is Ctrl
// (Cmd on macOS). Chords are written with a space: "Mod-k Mod-0".
// Every binding can be replaced or removed (null) through options.keymap.

const IS_MAC = typeof navigator !== 'undefined' && /Mac|iP(hone|ad|od)/.test(navigator.platform);

export const defaultKeymap: Record<string, string> = {
  ArrowLeft: 'cursorLeft', 'Shift-ArrowLeft': 'selectLeft',
  ArrowRight: 'cursorRight', 'Shift-ArrowRight': 'selectRight',
  'Mod-ArrowLeft': 'cursorWordLeft', 'Mod-Shift-ArrowLeft': 'selectWordLeft',
  'Mod-ArrowRight': 'cursorWordRight', 'Mod-Shift-ArrowRight': 'selectWordRight',
  ArrowUp: 'cursorUp', 'Shift-ArrowUp': 'selectUp',
  ArrowDown: 'cursorDown', 'Shift-ArrowDown': 'selectDown',
  PageUp: 'cursorPageUp', 'Shift-PageUp': 'selectPageUp',
  PageDown: 'cursorPageDown', 'Shift-PageDown': 'selectPageDown',
  Home: 'cursorLineStart', 'Shift-Home': 'selectLineStart',
  End: 'cursorLineEnd', 'Shift-End': 'selectLineEnd',
  'Mod-Home': 'cursorDocStart', 'Mod-Shift-Home': 'selectDocStart',
  'Mod-End': 'cursorDocEnd', 'Mod-Shift-End': 'selectDocEnd',
  Backspace: 'deleteLeft', 'Shift-Backspace': 'deleteLeft', 'Mod-Backspace': 'deleteWordLeft',
  Delete: 'deleteRight', 'Mod-Delete': 'deleteWordRight',
  Enter: 'newline', 'Shift-Enter': 'newline',
  'Mod-Enter': 'insertLineBelow', 'Mod-Shift-Enter': 'insertLineAbove',
  Tab: 'indentOrTab', 'Shift-Tab': 'outdent',
  'Mod-]': 'indentMore', 'Mod-[': 'indentLess',
  Escape: 'escape',
  'Mod-a': 'selectAll', 'Mod-l': 'selectLine',
  'Mod-z': 'undo', 'Mod-Shift-z': 'redo', 'Mod-y': 'redo',
  'Mod-d': 'selectNextOccurrence', 'Mod-k Mod-d': 'skipOccurrence', 'Mod-Shift-l': 'selectAllOccurrences',
  'Mod-Alt-ArrowUp': 'addCursorAbove', 'Mod-Alt-ArrowDown': 'addCursorBelow',
  'Alt-ArrowUp': 'moveLineUp', 'Alt-ArrowDown': 'moveLineDown',
  'Shift-Alt-ArrowUp': 'copyLineUp', 'Shift-Alt-ArrowDown': 'copyLineDown',
  'Mod-Shift-k': 'deleteLine',
  'Mod-/': 'toggleComment', 'Mod-7': 'toggleComment', 'Shift-Alt-a': 'toggleBlockComment',
  'Mod-Shift-\\': 'jumpToBracket',
  'Mod-f': 'find', 'Mod-h': 'replace', F3: 'findNext', 'Shift-F3': 'findPrev', 'Mod-g': 'gotoLine',
  'Mod-Shift-[': 'fold', 'Mod-Shift-]': 'unfold', 'Mod-Alt-[': 'fold', 'Mod-Alt-]': 'unfold',
  'Mod-k Mod-0': 'foldAll', 'Mod-k Mod-j': 'unfoldAll', 'Mod-k Mod-8': 'foldRegions', 'Mod-k Mod-/': 'foldComments', 'Mod-k Mod-,': 'foldSelection',
  'Mod-k Mod-1': 'foldLevel1', 'Mod-k Mod-2': 'foldLevel2', 'Mod-k Mod-3': 'foldLevel3', 'Mod-k Mod-4': 'foldLevel4', 'Mod-k Mod-5': 'foldLevel5', 'Mod-k Mod-6': 'foldLevel6', 'Mod-k Mod-7': 'foldLevel7',
  'Mod-Alt-v': 'editValue',
  'Mod-Space': 'triggerCompletion',
  'Shift-Alt-f': 'formatDocument', 'Mod-k Mod-f': 'formatSelection', F2: 'rename', 'Shift-F12': 'findReferences',
  'Mod-Shift-o': 'goToSymbol', 'Mod-.': 'codeActions', 'Shift-Alt-o': 'organizeImports', 'Mod-Shift-m': 'showProblems',
  'Mod-=': 'zoomIn', 'Mod-+': 'zoomIn', 'Mod--': 'zoomOut', 'Mod-0': 'zoomReset',
  F1: 'commandPalette', 'Mod-Shift-p': 'commandPalette',
  F12: 'goToDefinition', 'Alt-F12': 'peekDefinition', F8: 'nextProblem', 'Shift-F8': 'prevProblem', 'Alt-F5': 'nextChange', F9: 'toggleBreakpoint', 'Mod-s': 'save', 'Mod-k Mod-m': 'addNote', 'Mod-Shift-v': 'pasteFromHistory', F7: 'nextConflict', 'Shift-F7': 'prevConflict', 'Shift-F10': 'contextMenu', ContextMenu: 'contextMenu', 'Mod-Alt-k': 'toggleBookmark', 'Mod-Alt-l': 'nextBookmark', 'Mod-Alt-j': 'prevBookmark', 'Shift-Alt-F5': 'prevChange', 'Mod-Shift-Space': 'signatureHelp',
  'Shift-Alt-ArrowRight': 'expandSelection', 'Shift-Alt-ArrowLeft': 'shrinkSelection', 'Mod-m': 'toggleTabFocus', 'Mod-p': 'print', 'Mod-k v': 'toggleMarkdownPreview', 'Mod-k Mod-c': 'addReviewComment', 'Mod-k Mod-h': 'timeMachine', 'Alt-F2': 'accessibleView', 'Mod-Shift-f': 'searchWorkspace', 'Mod-Alt-Enter': 'runLive', 'Mod-Alt-p': 'togglePropsPanel', 'Mod-Shift-d': 'dictate', 'Mod-i': 'aiEdit', 'Mod-k Mod-i': 'aiExplain', 'Mod-Alt-i': 'aiChat',
  'Mod-Shift-ArrowDown': 'expandBlockSelection', 'Mod-Shift-ArrowUp': 'shrinkBlockSelection',
  'Mod-j': 'joinLines', 'Alt-t': 'transpose', 'Mod-k Mod-u': 'upperCase', 'Mod-k Mod-l': 'lowerCase', 'Mod-k Mod-t': 'titleCase', 'Mod-Shift-=': 'evaluateSelection', 'Mod-Shift-+': 'evaluateSelection', 'Mod-k Mod-a': 'alignCarets', 'Mod-k z': 'toggleZenMode', 'Mod-k Mod-o': 'toggleFocusMode', 'Mod-k Mod-n': 'numberCarets',
  'Mod-k Mod-s': 'sortLinesAsc', 'Mod-k Mod-x': 'trimTrailingWhitespace', 'Mod-Alt-b': 'selectInsideBrackets',
  'Mod-Alt-ArrowLeft': 'cursorSubwordLeft', 'Mod-Alt-ArrowRight': 'cursorSubwordRight',
  'Mod-Alt-Shift-ArrowLeft': 'selectSubwordLeft', 'Mod-Alt-Shift-ArrowRight': 'selectSubwordRight',
  'Alt-ArrowLeft': 'cursorBack', 'Alt-ArrowRight': 'cursorForward',
};

/** Canonical names for a key event (several candidates for layout-dependent symbols). */
export function keyNames(e: KeyboardEvent): string[] {
  let key = e.key;
  if (key === ' ') key = 'Space';
  if (key.length === 1) key = key.toLowerCase();
  const mod = IS_MAC ? e.metaKey : e.ctrlKey;
  const ctrl = IS_MAC && e.ctrlKey;
  const prefix = (shift: boolean) =>
    (mod ? 'Mod-' : '') + (ctrl ? 'Ctrl-' : '') + (shift ? 'Shift-' : '') + (e.altKey ? 'Alt-' : '');
  const names = [prefix(e.shiftKey) + key];
  // Symbols that need Shift on some layouts (Turkish "/" is Shift+7): also try without Shift.
  if (e.shiftKey && key.length === 1 && !/[a-z0-9]/.test(key)) names.push(prefix(false) + key);
  // Physical key as a fallback ("Mod-Shift-[" on layouts where [ needs AltGr).
  const code = e.code;
  const byCode = /^Key([A-Z])$/.exec(code)?.[1].toLowerCase() ?? /^Digit(\d)$/.exec(code)?.[1] ??
    ({ BracketLeft: '[', BracketRight: ']', Slash: '/', Backslash: '\\', Minus: '-', Equal: '=' } as Record<string, string>)[code];
  if (byCode && byCode !== key) names.push(prefix(e.shiftKey) + byCode);
  return names;
}

export class Keymap {
  map: Map<string, string>;
  /** first halves of chords */
  prefixes: Set<string>;
  pending: string;
  pendingTime: number;
  constructor(overrides: Record<string, string | null> = {}) {
    this.map = new Map();
    for (const [k, v] of Object.entries({ ...defaultKeymap, ...overrides })) if (v) this.map.set(k, v);
    this.prefixes = new Set([...this.map.keys()].filter((k) => k.includes(' ')).map((k) => k.split(' ')[0]));
    this.pending = '';
    this.pendingTime = 0;
  }
  /** Binds a key (or a chord "Mod-k Mod-x") to a command; null removes it. */
  bind(key: string, command: string | null) {
    if (command) this.map.set(key, command); else this.map.delete(key);
    this.prefixes = new Set([...this.map.keys()].filter((k) => k.includes(' ')).map((k) => k.split(' ')[0]));
  }
  /**
   * Command for a key event; "" when the event starts a chord; null when unbound.
   */
  resolve(e: KeyboardEvent): string | null {
    if (['Control', 'Shift', 'Alt', 'Meta', 'AltGraph'].includes(e.key)) return null;
    // AltGr (Ctrl+Alt on Windows) typing a character is text, not a shortcut.
    if (!IS_MAC && e.ctrlKey && e.altKey && e.key.length === 1 && !/[a-z0-9[\]]/i.test(e.key)) return null;
    const names = keyNames(e);
    if (this.pending && performance.now() - this.pendingTime < 3000) {
      const first = this.pending;
      this.pending = '';
      for (const n of names) { const c = this.map.get(first + ' ' + n); if (c) return c; }
      return null;
    }
    this.pending = '';
    for (const n of names) {
      if (this.prefixes.has(n)) { this.pending = n; this.pendingTime = performance.now(); return ''; }
      const c = this.map.get(n);
      if (c) return c;
    }
    return null;
  }
}
