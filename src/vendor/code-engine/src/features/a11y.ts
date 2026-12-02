// Screen reader and sound help:
// - screenReaderMode: moving to another line reads "Satır 12: <text>" with its problems,
//   breakpoint and fold; animations stop. Alt+F2 opens the accessible view: the whole text in a
//   plain read-only text box that a screen reader walks line by line with its own keys; Esc
//   comes back with the caret where the reading stopped.
// - audioCues: short sounds when the caret's line has an error, a warning, a breakpoint or a
//   folded block, and when a save or a test run ends (Web Audio, no sound files).

import type { Editor } from '../editor.ts';

let audio: AudioContext | null = null;
/** A soft tone (or two). `len` is in seconds. */
export function tone(freqs: number[], len = 0.09, type: OscillatorType = 'sine'): void {
  try {
    audio ??= new AudioContext();
    const t0 = audio.currentTime;
    freqs.forEach((f, i) => {
      const a = audio as AudioContext, o = a.createOscillator(), g = a.createGain(), t = t0 + i * len * 0.9;
      o.type = type;
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.12, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o.connect(g).connect(a.destination);
      o.start(t);
      o.stop(t + len + 0.02);
    });
  } catch { /* no audio */ }
}

/** Sounds per event. */
export const CUES: Record<string, () => void> = {
  error: () => tone([330, 247], 0.11, 'triangle'),
  warning: () => tone([440, 392], 0.08, 'triangle'),
  breakpoint: () => tone([880], 0.05, 'square'),
  folded: () => tone([523, 659], 0.06),
  save: () => tone([660, 880], 0.07),
  testPass: () => tone([523, 659, 784], 0.07),
  testFail: () => tone([392, 311], 0.12, 'sawtooth'),
};

export class Accessibility {
  ed: Editor;
  line = -1;
  viewEl: HTMLElement | null = null;
  off: () => void;
  constructor(ed: Editor) {
    this.ed = ed;
    const offs = [
      ed.on('selection', () => this.onCaret()),
      ed.on('save', () => this.cue('save')),
    ];
    this.off = () => offs.forEach((f) => f());
  }
  dispose() { this.off(); this.closeView(); }
  cue(name: string) { if (this.ed.options.audioCues) CUES[name]?.(); }

  /** What is special about a line: problems, breakpoint, fold. */
  lineFacts(line: number) {
    const ed = this.ed, doc = ed.doc, from = doc.lineStart(line), to = doc.lineEnd(line);
    const diags = ed.allDiagnostics().filter((d) => d.from <= to && Math.max(d.to, d.from + 1) >= from);
    const worst = diags.reduce((m, d) => Math.min(m, d.severity), 9);
    return {
      diags, worst,
      breakpoint: ed.options.breakpoints && ed.markers.has(ed.markers.breakpoints, line),
      folded: !!ed.folds.foldAtLine(doc, line),
    };
  }
  onCaret() {
    const ed = this.ed, o = ed.options;
    if (!o.screenReaderMode && !o.audioCues) return;
    const line = ed.doc.lineAt(ed.mainRange.head);
    if (line === this.line) return;
    this.line = line;
    const f = this.lineFacts(line), p = ed.phrases;
    if (o.audioCues) {
      if (f.worst === 1) this.cue('error');
      else if (f.worst === 2) this.cue('warning');
      if (f.breakpoint) setTimeout(() => this.cue('breakpoint'), 130);
      if (f.folded) setTimeout(() => this.cue('folded'), 200);
    }
    if (o.screenReaderMode) {
      const text = ed.doc.line(line);
      const parts = [p.srLine.replace('{n}', String(line + 1)) + ': ' + (text.trim() ? text : p.srEmpty)];
      if (f.breakpoint) parts.push(p.srBreakpoint);
      if (f.folded) parts.push(p.srFolded);
      for (const d of f.diags.slice(0, 3)) parts.push((d.severity === 1 ? p.srError : d.severity === 2 ? p.srWarning : p.srInfo) + ': ' + d.message.split('\n')[0]);
      ed.announce(parts.join('. '));
    }
  }

  /** Alt+F2: the whole text as a plain read-only text box. */
  openView() {
    const ed = this.ed, p = ed.phrases;
    if (this.viewEl) return true;
    const box = document.createElement('div');
    box.className = 'ce-a11yview';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', p.srView);
    const head = document.createElement('div');
    head.className = 'ce-a11yview-head';
    head.textContent = p.srViewHint;
    const ta = document.createElement('textarea');
    ta.readOnly = true;
    ta.value = ed.doc.text();
    ta.setAttribute('aria-label', p.srView);
    ta.spellcheck = false;
    box.append(head, ta);
    ed.host.append(box);
    this.viewEl = box;
    ta.focus();
    const pos = ed.mainRange.head;
    ta.setSelectionRange(pos, pos);
    // The caret's line in the middle of the box.
    const line = ed.doc.lineAt(pos), lh = parseFloat(getComputedStyle(ta).lineHeight) || 20;
    ta.scrollTop = Math.max(0, line * lh - ta.clientHeight / 2);
    ta.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' || (e.key === 'F2' && e.altKey)) { e.preventDefault(); this.closeView(ta.selectionStart); }
    });
    ed.announce(p.srViewHint);
    return true;
  }
  /** `pos`: the caret to take back. */
  closeView(pos?: number) {
    if (!this.viewEl) return;
    this.viewEl.remove();
    this.viewEl = null;
    const ed = this.ed;
    if (pos !== undefined) ed.setSelection([{ anchor: pos, head: pos }], 0, { scroll: 'center' });
    ed.focus();
  }
}

export const A11Y_CSS = `
.ce-a11yview{position:absolute;inset:0;z-index:40;display:flex;flex-direction:column;background:var(--ce-bg,#fff)}
.ce-a11yview-head{padding:6px 10px;font:12px system-ui,sans-serif;color:var(--ce-gutter-fg,#777);border-bottom:1px solid var(--ce-panel-border,rgba(0,0,0,.1))}
.ce-a11yview textarea{flex:1;resize:none;border:0;outline:none;padding:8px 12px;font:inherit;font-size:var(--ce-font-size,14px);line-height:var(--ce-line-height,20px);
 background:transparent;color:inherit;white-space:pre;tab-size:4}
.ce-sr .ce-row,.ce-sr .ce-caret{transition:none!important;animation:none!important}
`;
