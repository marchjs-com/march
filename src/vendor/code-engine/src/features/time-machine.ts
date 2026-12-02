// Time machine: every change to the text is kept with its time (undo and redo too, so nothing is
// lost the way a redo branch is). A slider over the editor walks through them: the text of any
// moment is shown read-only over the editor, ▶ replays the typing from there, "Geri yükle" puts
// that text back as one undoable edit. Snapshots: named copies of the text, kept in localStorage
// when autosaveKey is set. Old texts are rebuilt from checkpoints, so the slider stays quick.
import type { Editor } from '../editor.ts';
import type { Change } from '../state/changes.ts';
import { setHtml } from '../march-csp.ts';

export type Moment = { time: number; changes: Change[] };
export type Snapshot = { name: string; time: number; text: string };

const CHECK_EVERY = 100, LIMIT = 20000, SNAP_LIMIT = 30;

/** Applies ascending changes (positions in the text before them) to a string. */
export function applyToString(text: string, changes: Change[]): string {
  let out = '', at = 0;
  for (const c of changes) { out += text.slice(at, c.from) + c.insert; at = c.to; }
  return out + text.slice(at);
}

export class TimeMachine {
  ed: Editor;
  base: string;
  baseTime: number;
  moments: Moment[] = [];
  /** text after moment k-1, for k a multiple of CHECK_EVERY */
  checkpoints: Map<number, string> = new Map();
  bar: HTMLElement | null = null;
  /** the read-only view of the past */
  view: Editor | null = null;
  viewBox: HTMLElement | undefined;
  range: HTMLInputElement | undefined;
  when: HTMLElement | undefined;
  playBtn: HTMLElement | undefined;
  snap: Snapshot | null = null;
  memSnaps: Snapshot[] | undefined;
  at = 0;
  playing = 0;
  off: () => void;
  constructor(ed: Editor) {
    this.ed = ed;
    this.base = ed.doc.text();
    this.baseTime = Date.now();
    const offs = [
      ed.on('beforeChange', (ch: Change[]) => {
        if (!ed.options.timeMachine) return;
        this.moments.push({ time: Date.now(), changes: ch.map((c) => ({ from: c.from, to: c.to, insert: c.insert })) });
        if (this.moments.length > LIMIT) this.trim();
        if (this.bar) this.syncSlider(false);
      }),
      ed.on('change', (c: { kind: string }) => { if (c.kind === 'setValue') this.reset(); }),
    ];
    this.off = () => offs.forEach((f) => f());
  }
  dispose() { this.off(); this.close(); }
  reset() { this.base = this.ed.doc.text(); this.baseTime = Date.now(); this.moments = []; this.checkpoints.clear(); if (this.bar) this.syncSlider(true); }
  /** Drops the oldest half (the base moves forward). */
  trim() {
    const cut = Math.floor(this.moments.length / 2);
    this.base = this.textAt(cut);
    this.baseTime = this.moments[cut - 1].time;
    this.moments = this.moments.slice(cut);
    this.checkpoints.clear();
  }
  /** The text after the first k moments. */
  textAt(k: number): string {
    k = Math.max(0, Math.min(k, this.moments.length));
    let from = 0, text = this.base;
    for (let c = Math.floor(k / CHECK_EVERY) * CHECK_EVERY; c > 0; c -= CHECK_EVERY) {
      const t = this.checkpoints.get(c);
      if (t !== undefined) { from = c; text = t; break; }
    }
    for (let i = from; i < k; i++) {
      text = applyToString(text, this.moments[i].changes);
      if ((i + 1) % CHECK_EVERY === 0) this.checkpoints.set(i + 1, text);
    }
    return text;
  }
  /** Time of the state after k moments. */
  timeAt(k: number): number { return k === 0 ? this.baseTime : this.moments[k - 1].time; }

  /* ---------------------------------------------------------------- snapshots */

  storageKey() { return this.ed.options.autosaveKey ? 'ce-snap:' + this.ed.options.autosaveKey : ''; }
  snapshots(): Snapshot[] {
    const key = this.storageKey();
    if (key) { try { return JSON.parse(localStorage.getItem(key) || '[]'); } catch { /* storage off */ } }
    return (this.memSnaps ??= []);
  }
  saveSnapshots(list: Snapshot[]) {
    const key = this.storageKey();
    this.memSnaps = list;
    if (key) { try { localStorage.setItem(key, JSON.stringify(list)); } catch { /* full or off */ } }
  }
  /** Keeps a named copy of the text. */
  snapshot(name?: string) {
    const ed = this.ed, list = this.snapshots();
    list.unshift({ name: name || new Date().toLocaleString(ed.options.locale), time: Date.now(), text: ed.doc.text() });
    this.saveSnapshots(list.slice(0, SNAP_LIMIT));
    ed.toast(ed.phrases.tmSnapSaved);
    return true;
  }

  /* ---------------------------------------------------------------- UI */

  /** Opens the slider over the editor. `snap` shows a snapshot instead of a moment. */
  open(snap?: Snapshot) {
    const ed = this.ed, p = ed.phrases;
    if (!this.bar) {
      const bar = document.createElement('div');
      bar.className = 'ce-tm';
      bar.setAttribute('role', 'toolbar');
      bar.setAttribute('aria-label', p.tmTitle);
      setHtml(bar, '<button class="ce-tm-play" type="button"></button><input class="ce-tm-range" type="range" min="0" step="1"><span class="ce-tm-when"></span><button class="ce-tm-restore ce-primary" type="button"></button><button class="ce-tm-snap" type="button"></button><button class="ce-tm-close" type="button">✕</button>');
      const q = (s: string) => bar.querySelector(s) as HTMLElement;
      this.range = q('.ce-tm-range') as HTMLInputElement;
      this.range.setAttribute('aria-label', p.tmTitle);
      this.when = q('.ce-tm-when');
      this.playBtn = q('.ce-tm-play');
      q('.ce-tm-restore').textContent = p.tmRestore;
      q('.ce-tm-snap').textContent = p.tmSnapshots;
      q('.ce-tm-close').setAttribute('aria-label', p.close ?? 'Kapat');
      this.range.addEventListener('input', () => { this.stop(); this.show(Number(this.range?.value ?? 0)); });
      this.playBtn.addEventListener('click', () => (this.playing ? this.stop() : this.play()));
      q('.ce-tm-restore').addEventListener('click', () => this.restore());
      q('.ce-tm-snap').addEventListener('click', () => this.pickSnapshot());
      q('.ce-tm-close').addEventListener('click', () => this.close());
      bar.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); this.close(); } });
      ed.host.append(bar);
      this.bar = bar;
      // The past is shown in a read-only editor over this one.
      const box = document.createElement('div');
      box.className = 'ce-tm-view';
      ed.host.append(box);
      // The same class as the editor it belongs to (a subclass stays a subclass).
      const Ctor = ed.constructor as typeof Editor;
      this.view = new Ctor(box, { value: '', language: ed.lang.name, readOnly: true, minimap: false, stickyScroll: false, statusBar: false, timeMachine: false, codeLens: false, inlayHints: false, complexityHints: false, locale: ed.options.locale, ariaLabel: p.tmTitle });
      this.viewBox = box;
    }
    this.snap = snap ?? null;
    this.syncSlider(true);
    if (snap) this.showText(snap.text, new Date(snap.time).toLocaleString(ed.options.locale) + ' · ' + snap.name);
    this.range?.focus();
    return true;
  }
  syncSlider(toEnd: boolean) {
    if (!this.range) return;
    const n = this.moments.length;
    this.range.max = String(n);
    if (toEnd && !this.snap) { this.range.value = String(Math.max(0, n - 1)); this.show(Math.max(0, n - 1)); }
  }
  show(k: number) {
    this.snap = null;
    this.at = k;
    const n = this.moments.length, ed = this.ed;
    const text = this.textAt(k);
    const when = new Date(this.timeAt(k)).toLocaleTimeString(ed.options.locale);
    this.showText(text, `${when} · ${k} / ${n}`);
    // The place that changed next is brought into view.
    const next = this.moments[k]?.changes[0];
    if (next && this.view) {
      const v = this.view, pos = Math.min(next.from, v.doc.length);
      v.setSelection([{ anchor: pos, head: Math.min(next.to, v.doc.length) }], 0, { scroll: 'center' });
    }
  }
  showText(text: string, label: string) {
    const v = this.view;
    if (!v) return;
    if (v.doc.text() !== text) { const top = v.els.scroller.scrollTop; v.setValue(text); v.els.scroller.scrollTop = top; }
    if (this.when) this.when.textContent = label;
    if (this.playBtn) this.playBtn.textContent = this.playing ? '❚❚' : '▶';
  }
  /** Replays the typing from the slider to now. */
  play() {
    const v = this.view;
    if (!v || !this.range) return;
    let k = this.snap ? 0 : Number(this.range.value);
    if (k >= this.moments.length) k = 0;
    this.show(k);
    const step = () => {
      if (!this.playing || !this.view || !this.range) return;
      if (k >= this.moments.length) { this.stop(); return; }
      const m = this.moments[k++];
      // The caret goes to the end of the last insertion (positions after the whole change set).
      let d = 0;
      for (const c of m.changes.slice(0, -1)) d += c.insert.length - (c.to - c.from);
      const last = m.changes[m.changes.length - 1], end = last.from + d + last.insert.length;
      v.dispatch({ changes: m.changes, kind: 'api', force: true, record: false, selection: { ranges: [{ anchor: end, head: end }] }, scroll: 'center' });
      this.at = k;
      this.range.value = String(k);
      if (this.when) this.when.textContent = `${new Date(this.timeAt(k)).toLocaleTimeString(this.ed.options.locale)} · ${k} / ${this.moments.length}`;
      // Faster through bursts of typing, slower at pauses (capped).
      const gap = k < this.moments.length ? this.moments[k].time - m.time : 0;
      this.playing = window.setTimeout(step, Math.max(25, Math.min(400, gap / 4)));
    };
    this.playing = window.setTimeout(step, 200);
    if (this.playBtn) this.playBtn.textContent = '❚❚';
  }
  stop() { clearTimeout(this.playing); this.playing = 0; if (this.playBtn) this.playBtn.textContent = '▶'; }
  /** Puts the shown text back into the editor (one undo step). */
  restore() {
    const ed = this.ed, text = this.view?.doc.text();
    if (text === undefined) return;
    this.close();
    if (text === ed.doc.text()) return;
    ed.dispatch({ changes: [{ from: 0, to: ed.doc.length, insert: text }], kind: 'api', selection: { ranges: [{ anchor: 0, head: 0 }] } });
    ed.toast(ed.phrases.tmRestored);
  }
  pickSnapshot() {
    const ed = this.ed, p = ed.phrases, list = this.snapshots();
    import('../view/panels.ts').then(({ quickPick }) => quickPick(ed, {
      placeholder: p.tmSnapshots,
      items: [
        { label: '＋ ' + p.tmSnapNew, run: () => { this.close(); this.snapshot(); } },
        ...list.map((s) => ({ label: s.name, hint: relLines(s.text, ed.doc.text()), run: () => this.open(s) })),
      ],
    }));
  }
  close() {
    this.stop();
    this.view?.dispose();
    this.view = null;
    this.viewBox?.remove();
    this.bar?.remove();
    this.bar = null;
    this.range = undefined;
    if (document.activeElement === document.body) this.ed.focus();
  }
}

/** "+3 / −1 satır" between a snapshot and now (line count only, quick). */
function relLines(a: string, b: string): string {
  const d = b.split('\n').length - a.split('\n').length;
  return d === 0 ? '±0' : (d > 0 ? '+' : '−') + Math.abs(d);
}

export const TIMEMACHINE_CSS = `
.ce-tm{position:absolute;left:50%;top:8px;transform:translateX(-50%);z-index:32;display:flex;align-items:center;gap:8px;width:min(640px,calc(100% - 24px));box-sizing:border-box;
 padding:6px 8px;border-radius:12px;background:var(--ce-popup-bg,#fff);color:var(--ce-fg,#1f2328);border:1px solid var(--ce-panel-border,rgba(0,0,0,.12));
 box-shadow:0 10px 30px rgba(0,0,0,.2);font:12px system-ui,sans-serif}
.ce-tm button{font:inherit;padding:4px 10px;border-radius:7px;border:1px solid rgba(127,127,127,.35);background:transparent;color:inherit;cursor:pointer;white-space:nowrap}
.ce-tm button.ce-primary{background:#2563eb;border-color:#2563eb;color:#fff}
.ce-tm-play{width:34px}
.ce-tm-range{flex:1;min-width:80px;accent-color:#2563eb}
.ce-tm-when{min-width:110px;font-variant-numeric:tabular-nums;opacity:.75}
.ce-tm-view{position:absolute!important;inset:52px 0 0 0;z-index:31}
.ce-tm-view.ce{box-shadow:inset 0 0 0 2px #2563eb}
`;
