// Other people's carets and selections (collaborative editing): each user in their own colour,
// a name label above the caret that glides to the new place when the caret moves (and fades
// after a while, back on hover). Positions given by setRemoteCursors move with local edits until
// the next update. The transport (WebSocket, CRDT…) is the app's: this only shows them.
import { mapPos } from '../state/changes.ts';
import type { Change } from '../state/changes.ts';
import type { Editor, VisibleRow } from '../editor.ts';
import type { Rect } from '../view/dom-renderer.ts';
import { liveSheet, type LiveSheet, setHtml } from '../march-csp.ts';

export type RemoteUser = { id: string, name: string, color?: string, ranges: { anchor: number, head: number }[] };

const COLORS = ['#e5484d', '#2f9e44', '#7048e8', '#e8590c', '#0c8599', '#d6336c', '#1971c2', '#a68b00'];

export class RemoteCursors {
  ed: Editor;
  users: Map<string, RemoteUser & { color: string, cls: string, moved: number }> = new Map();
  box: HTMLDivElement;
  style: LiveSheet;
  els: Map<string, HTMLElement> = new Map();
  seq = 0;
  timer = 0;
  off: () => void;
  constructor(ed: Editor) {
    this.ed = ed;
    this.box = document.createElement('div');
    this.box.className = 'ce-remote';
    this.box.setAttribute('aria-hidden', 'true');
    ed.els.layer.append(this.box);
    this.style = liveSheet();
    const offs = [
      ed.on('beforeChange', (ch: Change[]) => {
        for (const u of this.users.values()) u.ranges = u.ranges.map((r) => ({ anchor: mapPos(r.anchor, ch, -1), head: mapPos(r.head, ch, -1) }));
      }),
      ed.on('change', (c: { kind?: string }) => { if (c.kind === 'setValue') this.set([]); }),
      ed.on('update', () => this.draw()),
    ];
    this.off = () => offs.forEach((f) => f());
    ed.decorationSources.push((e, visible, rects) => this.decorate(visible, rects));
  }
  dispose() { this.off(); clearTimeout(this.timer); this.box.remove(); this.style.remove(); }

  /** Replaces the remote users (an empty list clears them). */
  set(list: RemoteUser[]) {
    const ed = this.ed, now = performance.now(), seen = new Set<string>();
    for (const u of list) {
      seen.add(u.id);
      const old = this.users.get(u.id);
      const ranges = u.ranges.map((r) => ({ anchor: Math.max(0, Math.min(r.anchor, ed.doc.length)), head: Math.max(0, Math.min(r.head, ed.doc.length)) }));
      const moved = !old || old.ranges[0]?.head !== ranges[0]?.head ? now : old.moved;
      const color = u.color ?? old?.color ?? COLORS[[...u.id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % COLORS.length];
      this.users.set(u.id, { ...u, ranges, color, cls: old?.cls ?? 'ce-ru' + ++this.seq, moved });
    }
    for (const id of [...this.users.keys()]) if (!seen.has(id)) { this.users.delete(id); this.els.get(id)?.remove(); this.els.delete(id); }
    this.style.textContent = [...this.users.values()].map((u) => `.ce-rsel.${u.cls}{background:color-mix(in srgb,${u.color} 22%,transparent)}`).join('\n');
    ed.render();
    // Labels fade 2.5 s after the last move.
    clearTimeout(this.timer);
    this.timer = window.setTimeout(() => this.draw(), 2600);
  }
  decorate(visible: VisibleRow[], rects: Rect[]) {
    if (!this.users.size || !this.ed.options.remoteCursors) return;
    for (const u of this.users.values()) {
      for (const r of u.ranges) {
        if (r.anchor === r.head) continue;
        const a = Math.min(r.anchor, r.head), b = Math.max(r.anchor, r.head);
        for (const v of visible) this.ed.rowRects(v, a, b, 'ce-rsel ' + u.cls, rects);
      }
    }
  }
  draw() {
    const ed = this.ed, on = ed.options.remoteCursors, now = performance.now();
    this.box.hidden = !on || !this.users.size;
    if (this.box.hidden) return;
    for (const u of this.users.values()) {
      let el = this.els.get(u.id);
      if (!el) {
        el = document.createElement('div');
        el.className = 'ce-rcaret';
        setHtml(el, '<span class="ce-rlabel"></span>');
        this.box.append(el);
        this.els.set(u.id, el);
      }
      const head = u.ranges[0]?.head ?? 0;
      const c = ed.layout.coordsAt(Math.min(head, ed.doc.length));
      el.style.setProperty('--ce-rc', u.color);
      el.style.transform = `translate(${c.x}px, ${c.y}px)`;
      el.style.height = c.h + 'px';
      const label = el.firstElementChild as HTMLElement;
      if (label.textContent !== u.name) label.textContent = u.name;
      el.classList.toggle('ce-rquiet', now - u.moved > 2500);
      el.classList.toggle('ce-rtop', c.y < c.h); // first line: the label goes below
      // Further carets of the same user: plain bars.
      el.querySelectorAll('.ce-rextra').forEach((x) => x.remove());
      for (const r of u.ranges.slice(1)) {
        const p = ed.layout.coordsAt(Math.min(r.head, ed.doc.length)), bar = document.createElement('i');
        bar.className = 'ce-rextra';
        bar.style.transform = `translate(${p.x - c.x}px, ${p.y - c.y}px)`;
        el.append(bar);
      }
    }
  }
}

export const REMOTE_CSS = `
.ce-remote{position:absolute;left:0;top:0;width:0;height:0;z-index:4;pointer-events:none}
.ce-rcaret{position:absolute;left:0;top:0;width:2px;margin-left:-1px;background:var(--ce-rc);border-radius:1px;transition:transform .18s var(--ce-ease,ease)}
.ce-anim-none .ce-rcaret{transition:none}
.ce-rlabel{position:absolute;left:-1px;bottom:100%;padding:1px 6px;border-radius:5px 5px 5px 0;background:var(--ce-rc);color:#fff;font:600 10.5px/15px system-ui,sans-serif;
 white-space:nowrap;transition:opacity .3s;pointer-events:auto}
.ce-rtop .ce-rlabel{bottom:auto;top:100%;border-radius:0 5px 5px 5px}
.ce-rquiet .ce-rlabel{opacity:0}
.ce-rquiet:hover .ce-rlabel,.ce-rquiet .ce-rlabel:hover{opacity:1}
.ce-rextra{position:absolute;left:0;top:0;width:2px;height:100%;background:var(--ce-rc);opacity:.7}
`;
