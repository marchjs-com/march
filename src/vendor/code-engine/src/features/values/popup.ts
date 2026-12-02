// Popup shell and a small UI kit for value editors. Keyboard: Enter applies,
// Escape cancels, Tab moves between controls. Clicking outside applies.

export type UiKit = ReturnType<typeof makeUi>;

/** Small DOM helpers shared by every value editor. */
export function makeUi() {
  const el = (tag: string, cls = '', children: (Node | string)[] = []): HTMLElement => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    for (const c of children) e.append(c);
    return e;
  };
  return {
    el,
    row: (label: string, control: Node) => el('label', 'ce-vrow', [el('span', 'ce-vlabel', [label]), control]),
    slider(o: { min: number, max: number, step: number, value: number, label?: string, onInput: (v: number) => void }) {
      const s = el('input', 'ce-vslider') as HTMLInputElement;
      s.type = 'range'; s.min = String(o.min); s.max = String(o.max); s.step = String(o.step); s.value = String(o.value);
      if (o.label) s.setAttribute('aria-label', o.label);
      s.addEventListener('input', () => o.onInput(Number(s.value)));
      return s;
    },
    number(o: { value: number | string, step?: number, label?: string, onInput: (v: string) => void }) {
      const n = el('input', 'ce-vnum') as HTMLInputElement;
      n.type = 'text'; n.inputMode = 'decimal'; n.value = String(o.value); n.spellcheck = false;
      if (o.label) n.setAttribute('aria-label', o.label);
      n.addEventListener('input', () => o.onInput(n.value));
      n.addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
        e.preventDefault();
        const step = (o.step ?? 1) * (e.shiftKey ? 10 : e.altKey ? 0.1 : 1) * (e.key === 'ArrowUp' ? 1 : -1);
        const v = Number(n.value.replace(',', '.'));
        if (!isFinite(v)) return;
        n.value = String(+(v + step).toFixed(6));
        o.onInput(n.value);
      });
      return n;
    },
    /** Segmented buttons. */
    segmented(o: { options: { value: string, label: string }[], value: string, label?: string, onChange: (v: string) => void }) {
      const g = el('div', 'ce-vseg');
      g.setAttribute('role', 'radiogroup');
      if (o.label) g.setAttribute('aria-label', o.label);
      const set = (v: string) => { for (const b of g.children) b.setAttribute('aria-checked', String((b as HTMLElement).dataset.v === v)); };
      for (const opt of o.options) {
        const b = el('button', '', [opt.label]) as HTMLButtonElement;
        b.type = 'button'; b.dataset.v = opt.value; b.setAttribute('role', 'radio');
        b.addEventListener('click', () => { set(opt.value); o.onChange(opt.value); });
        g.append(b);
      }
      set(o.value);
      return Object.assign(g, { set });
    },
    select(o: { options: { value: string, label: string }[], value: string, label?: string, onChange: (v: string) => void }) {
      const s = el('select', 'ce-vselect') as HTMLSelectElement;
      for (const opt of o.options) s.add(new Option(opt.label, opt.value));
      s.value = o.value;
      if (o.label) s.setAttribute('aria-label', o.label);
      s.addEventListener('change', () => o.onChange(s.value));
      return s;
    },
    /** Clickable equivalents ("1.5708rad"). */
    chips(items: { text: string, title?: string, onPick: () => void }[]) {
      const g = el('div', 'ce-vchips');
      for (const it of items) {
        const b = el('button', 'ce-vchip', [it.text]) as HTMLButtonElement;
        b.type = 'button';
        if (it.title) b.title = it.title;
        b.addEventListener('click', it.onPick);
        g.append(b);
      }
      return g;
    },
    svg(name: string, attrs: Record<string, string>, children: Node[] = []): SVGElement {
      const e = document.createElementNS('http://www.w3.org/2000/svg', name);
      for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
      for (const c of children) e.append(c);
      return e as SVGElement;
    },
  };
}

/** Opens a popup next to a client rect. Returns a handle to close it. */
export function openPopup(host: HTMLElement, anchor: DOMRect, o: {
  title: string, body: HTMLElement, hint: string, onCommit: () => void, onCancel: () => void,
}) {
  const ui = makeUi();
  const pop = ui.el('div', 'ce-vpop', [
    ui.el('div', 'ce-vhead', [ui.el('span', 'ce-vtitle', [o.title])]),
    o.body,
    ui.el('div', 'ce-vhint', [o.hint]),
  ]);
  pop.setAttribute('role', 'dialog');
  pop.setAttribute('aria-label', o.title);
  pop.tabIndex = -1;
  host.append(pop);
  // Below the value, or above when there is no room; kept inside the host.
  const hr = host.getBoundingClientRect(), pr = pop.getBoundingClientRect();
  let left = anchor.left - hr.left, top = anchor.bottom - hr.top + 6;
  if (top + pr.height > hr.height - 4 && anchor.top - hr.top - pr.height - 6 > 0) top = anchor.top - hr.top - pr.height - 6;
  left = Math.max(4, Math.min(left, hr.width - pr.width - 4));
  pop.style.left = left + 'px';
  pop.style.top = Math.max(4, top) + 'px';
  let done = false;
  const finish = (ok: boolean) => {
    if (done) return;
    done = true;
    document.removeEventListener('mousedown', outside, true);
    pop.remove();
    ok ? o.onCommit() : o.onCancel();
  };
  const outside = (e: MouseEvent) => { if (!pop.contains(e.target as Node)) finish(true); };
  setTimeout(() => document.addEventListener('mousedown', outside, true), 0);
  pop.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(false); }
    else if (e.key === 'Enter' && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); e.stopPropagation(); finish(true); }
  });
  const first = pop.querySelector('input, select, button, [tabindex="0"]') as HTMLElement | null;
  (first ?? pop).focus({ preventScroll: true });
  return { el: pop, close: finish };
}

export const POPUP_CSS = `
.ce-vpop{position:absolute;z-index:30;min-width:240px;max-width:340px;padding:10px 12px 8px;border-radius:12px;
 background:var(--ce-panel-bg,#fff);color:var(--ce-fg,#222);box-shadow:0 12px 36px rgba(0,0,0,.22),0 0 0 1px var(--ce-panel-border,rgba(0,0,0,.08));
 font:13px/1.3 system-ui,-apple-system,"Segoe UI",sans-serif;user-select:none;-webkit-user-select:none;outline:none;display:flex;flex-direction:column;gap:8px}
.ce-anim-full .ce-vpop,.ce-anim-subtle .ce-vpop{animation:ce-vpop .16s var(--ce-ease)}
@keyframes ce-vpop{from{opacity:0;transform:translateY(-6px) scale(.94)}}
.ce-vpop,.ce-complete-list{transform-origin:top left}
.ce-vhead{display:flex;justify-content:space-between;align-items:center}
.ce-vtitle{font-weight:600;font-size:12px;letter-spacing:.02em;color:var(--ce-gutter-fg,#888);text-transform:uppercase}
.ce-vhint{font-size:11px;color:var(--ce-gutter-fg,#999)}
.ce-vrow{display:flex;align-items:center;gap:8px}
.ce-vlabel{min-width:64px;color:var(--ce-gutter-fg,#777);font-size:12px}
.ce-vslider{flex:1;accent-color:var(--ce-accent,#2563eb)}
.ce-vnum,.ce-vselect{font:13px Consolas,monospace;padding:4px 6px;border-radius:6px;border:1px solid var(--ce-panel-border,rgba(0,0,0,.15));background:var(--ce-bg,#fff);color:inherit;min-width:0;width:110px}
.ce-vnum:focus,.ce-vselect:focus{outline:none;border-color:var(--ce-accent,#2563eb)}
.ce-vseg{display:inline-flex;border-radius:8px;background:var(--ce-panel-hover,rgba(0,0,0,.05));padding:2px;gap:2px;flex-wrap:wrap}
.ce-vseg button{font:12px system-ui,sans-serif;border:0;background:transparent;color:inherit;padding:3px 8px;border-radius:6px;cursor:pointer}
.ce-vseg button[aria-checked=true]{background:var(--ce-bg,#fff);box-shadow:0 1px 3px rgba(0,0,0,.15);color:var(--ce-accent,#2563eb)}
.ce-vchips{display:flex;flex-wrap:wrap;gap:4px}
.ce-vchip{font:12px Consolas,monospace;border:1px solid var(--ce-panel-border,rgba(0,0,0,.12));background:transparent;color:inherit;border-radius:999px;padding:2px 8px;cursor:pointer}
.ce-vchip:hover{border-color:var(--ce-accent,#2563eb);color:var(--ce-accent,#2563eb)}
.ce-vbig{font:600 20px Consolas,monospace;text-align:center;padding:2px 0}
.ce-vsvg{display:block;margin:0 auto;touch-action:none;cursor:crosshair}
.ce-vpreview{height:28px;border-radius:8px;position:relative;overflow:hidden;background:var(--ce-panel-hover,rgba(0,0,0,.05))}
.ce-vball{position:absolute;top:6px;left:6px;width:16px;height:16px;border-radius:50%;background:var(--ce-accent,#2563eb)}
.ce-vswatch{height:36px;border-radius:8px;box-shadow:inset 0 0 0 1px rgba(0,0,0,.12);
 background:linear-gradient(var(--c),var(--c)),repeating-conic-gradient(#ccc 0 25%,#fff 0 50%) 0 0/10px 10px}
.ce-vhandle{position:absolute;z-index:6;height:16px;min-width:22px;padding:0 5px;border-radius:999px;display:flex;align-items:center;justify-content:center;gap:3px;
 font:600 10px system-ui,sans-serif;color:#fff;background:var(--ce-accent,#2563eb);box-shadow:0 2px 8px rgba(0,0,0,.25);cursor:ew-resize;
 user-select:none;-webkit-user-select:none;opacity:.92;transform-origin:left bottom}
.ce-vhandle[hidden]{display:none}
.ce-anim-full .ce-vhandle{animation:ce-vpop .14s var(--ce-ease)}
.ce-vhandle:hover{opacity:1}
.ce-vhandle.ce-click{cursor:pointer}
.ce-vtarget{border-bottom:1px dashed var(--ce-accent,#2563eb);opacity:.8}
.ce-hovercard{pointer-events:auto;max-width:320px}
.ce-vimgwrap{display:flex;flex-direction:column;gap:6px}
.ce-vimg{display:block;max-width:296px;max-height:220px;object-fit:contain;border-radius:8px;margin:0 auto;
 background:repeating-conic-gradient(rgba(128,128,128,.18) 0 25%,transparent 0 50%) 0 0/12px 12px}
.ce-vpath{font:12px Consolas,monospace;color:var(--ce-gutter-fg,#777);word-break:break-all}
.ce-vwarn{font-size:12px;color:var(--ce-bad,#dc2626)}
.ce-vfav{width:16px;height:16px;vertical-align:-2px;margin-right:6px}
.ce-vicon{cursor:pointer}
.ce-vicon::after{content:"";position:absolute;left:1px;right:3px;top:50%;height:12px;margin-top:-6px;background:var(--ce-icon) center/contain no-repeat;transition:transform .15s var(--ce-ease)}
.ce-vicon:hover::after{transform:scale(1.3)}
`;
