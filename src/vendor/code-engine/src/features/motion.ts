// Small motions that make editing feel alive, all only with animations "full" and without the
// system's "reduce motion":
// - typed text glows for a moment where it lands; deleted text (a few characters, one line) fades
//   away where it was;
// - accepted ghost text flows into place;
// - a theme change cross-fades the colours instead of flipping them.
// Fun mode (funMode, off by default) adds particles from the caret, a combo counter with
// milestones, an optional typewriter click (funSound) and small achievement badges.

import type { Editor } from '../editor.ts';
import type { Change } from '../state/changes.ts';

const COMBO_GAP = 1400; // ms between keys that still counts as one streak
const MILESTONES = [10, 25, 50, 100, 200, 500];

export class Motion {
  ed: Editor;
  /** deleted text waiting for the next draw */
  deleted: { text: string, x: number, y: number, h: number } | null = null;
  combo = 0;
  lastKey = 0;
  comboEl: HTMLDivElement;
  audio: AudioContext | null = null;
  off: () => void;
  themeTimer: ReturnType<typeof setTimeout> | undefined;
  comboTimer: ReturnType<typeof setTimeout> | undefined;
  typedChars: number | undefined;
  constructor(ed: Editor) {
    this.ed = ed;
    this.comboEl = document.createElement('div');
    this.comboEl.className = 'ce-combo';
    this.comboEl.hidden = true;
    ed.host.append(this.comboEl);
    const offs = [
      ed.on('beforeChange', (ch: Change[]) => this.beforeChange(ch)),
      ed.on('change', (c: { kind: string, changes: Change[] }) => this.afterChange(c)),
      ed.on('typed', (t: string) => this.onTyped(t)),
    ];
    // A theme switch (system light/dark) cross-fades.
    const mq = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : null;
    const onScheme = () => this.themeChange();
    mq?.addEventListener?.('change', onScheme);
    this.off = () => { offs.forEach((f) => f()); mq?.removeEventListener?.('change', onScheme); };
  }
  dispose() { this.off(); this.comboEl.remove(); this.audio?.close().catch(() => {}); }
  get on() { return this.ed.motionOn; }

  /* ------------------------------------------------------------ typing */

  /** Remembers a small deletion and where it was drawn. */
  beforeChange(ch: Change[]) {
    this.deleted = null;
    if (!this.on || ch.length !== 1) return;
    const c = ch[0], doc = this.ed.doc;
    if (c.to <= c.from || c.to - c.from > 120 || c.insert) return;
    if (doc.lineAt(c.from) !== doc.lineAt(c.to)) return;
    const p = this.ed.layout.coordsAt(c.from, 1);
    this.deleted = { text: doc.slice(c.from, c.to), x: p.x, y: p.y, h: p.h };
  }
  afterChange(c: { kind: string, changes: Change[] }) {
    const ed = this.ed;
    if (!this.on) { this.deleted = null; return; }
    // Deleted text: a copy where it was, fading and drifting up.
    const d = this.deleted;
    this.deleted = null;
    if (d && c.kind !== 'setValue') {
      const g = document.createElement('span');
      g.className = 'ce-deleted';
      g.textContent = d.text;
      g.style.transform = `translate(${d.x}px, ${d.y}px)`;
      g.style.height = d.h + 'px';
      ed.els.front.append(g);
      const a = g.animate([{ opacity: 0.55, transform: `translate(${d.x}px, ${d.y}px)` }, { opacity: 0, transform: `translate(${d.x}px, ${d.y - d.h * 0.6}px)` }], { duration: 320, easing: 'ease-out' });
      const done = () => g.remove();
      a.onfinish = done;
      setTimeout(done, 600);
    }
    // Typed or accepted text: a short glow where it landed.
    if ((c.kind === 'input' || c.kind === 'ghost-accept') && c.changes?.length && c.changes.length <= 8) {
      let d2 = 0;
      for (const ch of c.changes) {
        const from = ch.from + d2, to = from + ch.insert.length;
        d2 += ch.insert.length - (ch.to - ch.from);
        if (to > from && to - from < 400 && !ch.insert.includes('\n')) this.glow(from, to, c.kind === 'ghost-accept' ? 'ce-flash-flow' : 'ce-flash-typed');
      }
    }
  }

  /**
   * A glow over [from, to) on one line, drawn straight into the front layer: no redraw of the
   * editor per keystroke (going through the flash list cost a render each time).
   */
  glow(from: number, to: number, cls: string) {
    const ed = this.ed, lay = ed.layout, a = lay.coordsAt(from, 1), b = lay.coordsAt(to, -1);
    if (Math.abs(a.y - b.y) > 1 || b.x <= a.x) return; // wrapped: skip
    const g = document.createElement('div');
    g.className = cls;
    g.style.cssText = 'left:' + a.x + 'px;top:' + a.y + 'px;width:' + (b.x - a.x) + 'px;height:' + a.h + 'px';
    ed.els.front.append(g);
    const done = () => g.remove();
    g.addEventListener('animationend', done);
    setTimeout(done, 700);
  }

  /* ------------------------------------------------------------ theme */

  /** Call before switching theme variables: colours cross-fade for a moment. */
  themeChange() {
    if (!this.on) return;
    const h = this.ed.host;
    h.classList.add('ce-theme-anim');
    clearTimeout(this.themeTimer);
    this.themeTimer = setTimeout(() => h.classList.remove('ce-theme-anim'), 450);
  }

  /* ------------------------------------------------------------ fun mode */

  onTyped(text: string) {
    const ed = this.ed, o = ed.options;
    if (!o.funMode) return;
    const now = performance.now();
    this.combo = now - this.lastKey < COMBO_GAP ? this.combo + 1 : 1;
    this.lastKey = now;
    if (o.funSound) this.click(text === ' ' || text === '\n');
    if (!this.on) return;
    this.particles();
    this.showCombo();
    if (MILESTONES.includes(this.combo)) this.badge(ed.phrases.funCombo.replace('{n}', String(this.combo)), 'combo-' + this.combo);
    this.typedChars = (this.typedChars ?? 0) + 1;
    if (this.typedChars === 1000) this.badge(ed.phrases.funThousand, 'thousand');
  }
  particles() {
    const ed = this.ed, m = ed.mainRange, c = ed.layout.coordsAt(m.head, m.side);
    const color = getComputedStyle(ed.els.input).caretColor || 'currentColor';
    for (let i = 0; i < 6; i++) {
      const p = document.createElement('i');
      p.className = 'ce-particle';
      p.style.background = i % 2 ? 'var(--ce-caret, #2563eb)' : color;
      ed.els.front.append(p);
      const ang = Math.random() * Math.PI - Math.PI, dist = 12 + Math.random() * 22;
      const dx = Math.cos(ang) * dist, dy = Math.sin(ang) * dist - 6;
      const a = p.animate([
        { transform: `translate(${c.x}px, ${c.y + c.h / 2}px) scale(1)`, opacity: 1 },
        { transform: `translate(${c.x + dx}px, ${c.y + c.h / 2 + dy + 14}px) scale(.3)`, opacity: 0 },
      ], { duration: 420 + Math.random() * 200, easing: 'cubic-bezier(.1,.7,.4,1)' });
      const done = () => p.remove();
      a.onfinish = done;
      setTimeout(done, 900);
    }
  }
  showCombo() {
    const el = this.comboEl;
    if (this.combo < 3) { el.hidden = true; return; }
    el.hidden = false;
    el.textContent = this.ed.phrases.funComboCounter.replace('{n}', String(this.combo));
    el.animate([{ transform: 'scale(1.25)' }, { transform: 'scale(1)' }], { duration: 160, easing: 'ease-out' });
    clearTimeout(this.comboTimer);
    this.comboTimer = setTimeout(() => { el.hidden = true; }, COMBO_GAP + 400);
  }
  /** A short typewriter click, made by the browser (no sound file). */
  click(soft: boolean) {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const ac = (this.audio ??= new Ctx());
      const len = Math.floor(ac.sampleRate * 0.03), buf = ac.createBuffer(1, len, ac.sampleRate), ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 6);
      const src = ac.createBufferSource(), filter = ac.createBiquadFilter(), gain = ac.createGain();
      filter.type = 'bandpass'; filter.frequency.value = soft ? 900 : 2400 + Math.random() * 600;
      gain.gain.value = soft ? 0.18 : 0.12;
      src.buffer = buf;
      src.connect(filter).connect(gain).connect(ac.destination);
      src.start();
    } catch { /* no audio */ }
  }
  /** A badge once per kind (remembered in this browser). */
  badge(text: string, key: string) {
    let seen: string[] = [];
    try { seen = JSON.parse(localStorage.getItem('ce-badges') || '[]'); } catch { /* storage off */ }
    if (seen.includes(key) && !key.startsWith('combo-')) return;
    try { localStorage.setItem('ce-badges', JSON.stringify([...new Set([...seen, key])])); } catch { /* storage off */ }
    this.ed.toast('🏅 ' + text);
  }
}

export const MOTION_CSS = `
.ce-deleted{position:absolute;left:0;top:0;white-space:pre;pointer-events:none;color:var(--ce-deleted,#e5484d);text-decoration:line-through;text-decoration-color:rgba(229,72,77,.6);line-height:var(--ce-line-height,20px)}
.ce-flash-typed{position:absolute;border-radius:3px;background:var(--ce-typed-glow,rgba(37,99,235,.22));animation:ce-typed .38s ease-out forwards}
@keyframes ce-typed{from{opacity:1}to{opacity:0}}
.ce-flash-flow{position:absolute;border-radius:3px;background:linear-gradient(90deg,transparent,var(--ce-typed-glow,rgba(37,99,235,.28)) 40%,transparent 80%);background-size:250% 100%;animation:ce-flow .5s ease-out forwards}
@keyframes ce-flow{from{background-position:100% 0;opacity:1}to{background-position:0 0;opacity:0}}
.ce-anim-full .ce-ghost::after{animation:ce-ghost-in .22s ease-out}
@keyframes ce-ghost-in{from{opacity:0;transform:translateX(-4px)}}
.ce-anim-full .ce-diag{animation:ce-squiggle .35s ease-out}
@keyframes ce-squiggle{from{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0 0 0 0)}}
.ce-theme-anim,.ce-theme-anim *{transition:color .4s ease,background-color .4s ease,border-color .4s ease,fill .4s ease!important}
.ce-particle{position:absolute;left:0;top:0;width:4px;height:4px;margin:-2px 0 0 -2px;border-radius:50%;pointer-events:none}
.ce-combo{position:absolute;right:18px;top:10px;z-index:7;padding:2px 10px;border-radius:999px;font:700 13px system-ui,sans-serif;color:#fff;
 background:linear-gradient(135deg,#f97316,#db2777);box-shadow:0 4px 14px rgba(219,39,119,.35);pointer-events:none}
.ce-combo[hidden]{display:none}
@media (prefers-reduced-motion: reduce){.ce-flash-typed,.ce-flash-flow,.ce-deleted,.ce-particle{display:none}.ce-diag{animation:none!important}}
`;
