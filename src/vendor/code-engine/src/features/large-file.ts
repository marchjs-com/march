// Large file mode: a document over largeFileSize characters (a log, a dump, a minified bundle)
// opens with the costly features off — colouring, wrapping, minimap, sticky headers, lint,
// change markers, value scanning… — so it opens and scrolls at once. The status bar says so;
// a click there (or the command) turns everything back on for this document anyway.
// The user's own settings are kept and come back with the next normal-size document.

import type { Editor, EditorOptions } from '../editor.ts';

/** Features that read the whole text or every visible character, off in large file mode. */
export const HEAVY = [
  'wrap', 'minimap', 'overviewRuler', 'stickyScroll', 'inlineValues', 'lint', 'spellCheck', 'semanticHighlighting', 'changeMarkers',
  'complexityHints', 'bracketColors', 'highlightOccurrences', 'codeLens', 'inlayHints', 'csvAlign', 'dataUriFolding', 'imageThumbnails',
  'todoHighlights', 'valueEditors', 'colorSwatches', 'indentGuides', 'mergeConflicts', 'timeMachine',
] as const satisfies readonly (keyof EditorOptions)[];
/** An option the mode turns off (each is a boolean option of the editor). */
type HeavyOption = (typeof HEAVY)[number];

export class LargeFile {
  ed: Editor;
  on = false;
  /** user settings before the mode */
  saved: Partial<Pick<EditorOptions, HeavyOption>> | null = null;
  /** language the document really has (colouring is off in the mode) */
  language = '';
  forced = false;
  applying = false;
  off: () => void;
  constructor(ed: Editor) {
    this.ed = ed;
    this.off = ed.on('change', (c: { kind?: string, changes?: unknown[] }) => { if (c.kind === 'setValue' || c.changes?.length) this.check(); });
  }
  dispose() { this.off(); }
  /** Enters or leaves the mode for the current size. */
  check() {
    const ed = this.ed, size = ed.options.largeFileSize;
    const big = size > 0 && ed.doc.length > size;
    if (big && !this.on && !this.forced) this.enter();
    else if (!big && this.on) this.leave();
    if (!big) this.forced = false;
  }
  enter() {
    const ed = this.ed;
    this.on = true;
    const saved: Partial<Pick<EditorOptions, HeavyOption>> = {};
    for (const k of HEAVY) if (k in ed.options) saved[k] = ed.options[k];
    this.saved = saved;
    this.language = ed.lang.name;
    this.applying = true;
    for (const k of HEAVY) if (k in saved && ed.options[k]) ed.setOption(k, false);
    if (ed.lang.name !== 'text') ed.setLanguage('text');
    this.applying = false;
    ed.host.classList.add('ce-large');
    ed.status?.redraw();
    ed.toast(ed.phrases.largeOn.replace('{mb}', (ed.doc.length / 1048576).toFixed(1)));
    ed.emit('largeFile', true);
  }
  /** Back to the user's settings (forced: for this document even though it is large). */
  leave(forced = false) {
    const ed = this.ed;
    if (!this.on) return false;
    this.on = false;
    this.forced = forced;
    this.applying = true;
    const back = this.saved ?? {};
    for (const k of HEAVY) { const v = back[k]; if (v) ed.setOption(k, v); }
    if (this.language && ed.lang.name !== this.language) ed.setLanguage(this.language);
    this.applying = false;
    this.saved = null;
    ed.host.classList.remove('ce-large');
    ed.status?.redraw();
    ed.emit('largeFile', false);
    return true;
  }
  toggle() { return this.on ? this.leave(true) : (this.forced = false, this.enter(), true); }
}
