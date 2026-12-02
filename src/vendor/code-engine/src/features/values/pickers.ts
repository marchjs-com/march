// Date / time / datetime pickers used by the date and time value editors.
// They are replaceable: options.pickers = { date, time, datetime } — each a
// factory (ctx) => HTMLElement — so an app can plug in its own pickers
// (e.g. March's). The built-in ones below are the default; `nativePickers`
// shows a replacement built on the browser's own inputs.

import type { UiKit } from './popup.ts';

export type PickerKind = 'date' | 'time' | 'datetime';
export interface PickerContext {
  kind: PickerKind,
  value: Date,
  seconds: boolean,
  locale: string,
  phrases: Record<string, string>,
  onChange: (d: Date) => void,
  commit: () => void,
  cancel: () => void,
  ui: UiKit,
}
export type PickerFactory = (ctx: PickerContext) => HTMLElement;

const pad = (n: number) => String(n).padStart(2, '0');
const sameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

/** Month calendar. */
function calendar(ctx: PickerContext, get: () => Date, set: (d: Date) => void) {
  const { ui, locale, phrases } = ctx;
  let view = new Date(get().getFullYear(), get().getMonth(), 1);
  const mondayFirst = !/^en-US|^ja|^he|^ar/.test(locale);
  const title = ui.el('div', 'ce-cal-title');
  const prev = ui.el('button', 'ce-cal-nav', ['‹']) as HTMLButtonElement;
  const next = ui.el('button', 'ce-cal-nav', ['›']) as HTMLButtonElement;
  prev.type = next.type = 'button';
  prev.title = phrases.prevMonth; next.title = phrases.nextMonth;
  prev.setAttribute('aria-label', phrases.prevMonth); next.setAttribute('aria-label', phrases.nextMonth);
  const grid = ui.el('div', 'ce-cal-grid');
  grid.setAttribute('role', 'grid');
  grid.tabIndex = 0;
  const head = ui.el('div', 'ce-cal-head', [prev, title, next]);
  const wk = new Intl.DateTimeFormat(locale, { weekday: 'narrow' });
  const draw = () => {
    title.textContent = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(view);
    grid.replaceChildren();
    for (let i = 0; i < 7; i++) {
      const d = new Date(2024, 0, (mondayFirst ? 1 : 7) + i); // 2024-01-01 is a Monday
      grid.append(ui.el('span', 'ce-cal-wd', [wk.format(d)]));
    }
    const first = new Date(view);
    const offset = (first.getDay() - (mondayFirst ? 1 : 0) + 7) % 7;
    const start = new Date(first.getFullYear(), first.getMonth(), 1 - offset);
    const today = new Date(), cur = get();
    for (let i = 0; i < 42; i++) {
      const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
      const b = ui.el('button', 'ce-cal-day', [String(d.getDate())]) as HTMLButtonElement;
      b.type = 'button';
      b.tabIndex = -1;
      if (d.getMonth() !== view.getMonth()) b.classList.add('ce-out');
      if (sameDay(d, today)) b.classList.add('ce-today');
      if (sameDay(d, cur)) { b.classList.add('ce-sel'); b.setAttribute('aria-selected', 'true'); }
      b.setAttribute('aria-label', new Intl.DateTimeFormat(locale, { dateStyle: 'full' }).format(d));
      b.addEventListener('click', () => pick(d));
      b.addEventListener('dblclick', () => ctx.commit());
      grid.append(b);
    }
  };
  const pick = (d: Date) => {
    const c = get();
    const nd = new Date(d.getFullYear(), d.getMonth(), d.getDate(), c.getHours(), c.getMinutes(), c.getSeconds());
    set(nd);
    view = new Date(nd.getFullYear(), nd.getMonth(), 1);
    draw();
  };
  prev.addEventListener('click', () => { view = new Date(view.getFullYear(), view.getMonth() - 1, 1); draw(); });
  next.addEventListener('click', () => { view = new Date(view.getFullYear(), view.getMonth() + 1, 1); draw(); });
  grid.addEventListener('keydown', (e) => {
    const c = get();
    const step = ({ ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 } as Record<string, number | undefined>)[e.key];
    if (step) { e.preventDefault(); pick(new Date(c.getFullYear(), c.getMonth(), c.getDate() + step)); return; }
    if (e.key === 'PageUp' || e.key === 'PageDown') {
      e.preventDefault();
      const m = e.key === 'PageUp' ? -1 : 1;
      pick(new Date(c.getFullYear() + (e.shiftKey ? m : 0), c.getMonth() + (e.shiftKey ? 0 : m), Math.min(c.getDate(), 28)));
    }
    if (e.key === 'Home') { e.preventDefault(); pick(new Date()); }
  });
  const todayBtn = ui.el('button', 'ce-vchip', [phrases.today]) as HTMLButtonElement;
  todayBtn.type = 'button';
  todayBtn.addEventListener('click', () => pick(new Date()));
  draw();
  return { el: ui.el('div', 'ce-cal', [head, grid, todayBtn]), redraw: () => { view = new Date(get().getFullYear(), get().getMonth(), 1); draw(); } };
}

/** Hour / minute / second fields. */
function clock(ctx: PickerContext, get: () => Date, set: (d: Date) => void) {
  const { ui, phrases } = ctx;
  const parts: [string, number, (d: Date) => number, (d: Date, v: number) => void][] = [
    [phrases.hour, 24, (d) => d.getHours(), (d, v) => d.setHours(v)],
    [phrases.minute, 60, (d) => d.getMinutes(), (d, v) => d.setMinutes(v)],
  ];
  if (ctx.seconds) parts.push([phrases.second, 60, (d) => d.getSeconds(), (d, v) => d.setSeconds(v)]);
  const wrap = ui.el('div', 'ce-clock');
  const inputs: HTMLInputElement[] = [];
  parts.forEach(([label, mod, read, write], i) => {
    if (i) wrap.append(ui.el('span', 'ce-clock-sep', [':']));
    const box = ui.el('div', 'ce-clock-part');
    const up = ui.el('button', 'ce-clock-btn', ['▲']) as HTMLButtonElement;
    const down = ui.el('button', 'ce-clock-btn', ['▼']) as HTMLButtonElement;
    up.type = down.type = 'button'; up.tabIndex = down.tabIndex = -1;
    const input = ui.el('input', 'ce-clock-in') as HTMLInputElement;
    input.inputMode = 'numeric'; input.maxLength = 2; input.setAttribute('aria-label', label);
    const bump = (delta: number) => { const d = new Date(get()); write(d, (read(d) + delta + mod) % mod); set(d); refresh(); };
    up.addEventListener('click', () => bump(1));
    down.addEventListener('click', () => bump(-1));
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); bump((e.key === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? (i ? 10 : 6) : 1)); }
    });
    input.addEventListener('wheel', (e) => { e.preventDefault(); bump(e.deltaY < 0 ? 1 : -1); }, { passive: false });
    input.addEventListener('input', () => {
      const v = Number(input.value);
      if (!Number.isInteger(v) || v < 0 || v >= mod) return;
      const d = new Date(get()); write(d, v); set(d);
      if (input.value.length === 2) inputs[i + 1]?.focus();
    });
    input.addEventListener('focus', () => input.select());
    box.append(up, input, down);
    wrap.append(box);
    inputs.push(input);
  });
  const refresh = () => { parts.forEach(([, , read], i) => { if (document.activeElement !== inputs[i] || inputs[i].value.length !== 1) inputs[i].value = pad(read(get())); }); };
  const now = ui.el('button', 'ce-vchip', [phrases.now]) as HTMLButtonElement;
  now.type = 'button';
  now.addEventListener('click', () => {
    const n = new Date(), d = new Date(get());
    d.setHours(n.getHours(), n.getMinutes(), ctx.seconds ? n.getSeconds() : 0);
    set(d); refresh();
  });
  refresh();
  return { el: ui.el('div', 'ce-clockwrap', [wrap, now]), refresh };
}

/** Built-in pickers (default). */
export const builtInPickers: Record<PickerKind, PickerFactory> = {
  date(ctx) {
    let d = new Date(ctx.value);
    return calendar(ctx, () => d, (nd) => { d = nd; ctx.onChange(nd); }).el;
  },
  time(ctx) {
    let d = new Date(ctx.value);
    return clock(ctx, () => d, (nd) => { d = nd; ctx.onChange(nd); }).el;
  },
  datetime(ctx) {
    let d = new Date(ctx.value);
    const set = (nd: Date) => { d = nd; ctx.onChange(nd); };
    const cal = calendar(ctx, () => d, set), clk = clock(ctx, () => d, set);
    return ctx.ui.el('div', 'ce-dtpick', [cal.el, clk.el]);
  },
};

/** Replacement example: the browser's own inputs. */
export const nativePickers: Record<PickerKind, PickerFactory> = {
  date: (ctx) => nativeInput(ctx, 'date'),
  time: (ctx) => nativeInput(ctx, 'time'),
  datetime: (ctx) => nativeInput(ctx, 'datetime-local'),
};
function nativeInput(ctx: PickerContext, type: string) {
  const input = ctx.ui.el('input', 'ce-vnum') as HTMLInputElement;
  input.type = type;
  input.style.width = '100%';
  if (ctx.seconds && type !== 'date') input.step = '1';
  const d = ctx.value;
  const date = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const time = `${pad(d.getHours())}:${pad(d.getMinutes())}` + (ctx.seconds ? `:${pad(d.getSeconds())}` : '');
  input.value = type === 'date' ? date : type === 'time' ? time : `${date}T${time}`;
  input.addEventListener('input', () => {
    if (!input.value) return;
    let nd: Date;
    if (type === 'time') { const [h, m, s] = input.value.split(':').map(Number); nd = new Date(d); nd.setHours(h, m, s || 0); }
    else nd = new Date(type === 'date' ? input.value + 'T' + time : input.value);
    if (!isNaN(nd.getTime())) ctx.onChange(nd);
  });
  return input;
}

export const PICKER_CSS = `
.ce-cal{display:flex;flex-direction:column;gap:6px}
.ce-cal-head{display:flex;align-items:center;justify-content:space-between}
.ce-cal-title{font-weight:600;text-transform:capitalize}
.ce-cal-nav{border:0;background:transparent;color:inherit;font-size:18px;width:28px;height:28px;border-radius:8px;cursor:pointer}
.ce-cal-nav:hover{background:var(--ce-panel-hover,rgba(0,0,0,.06))}
.ce-cal-grid{display:grid;grid-template-columns:repeat(7,32px);gap:2px;outline:none}
.ce-cal-grid:focus-visible{box-shadow:0 0 0 2px var(--ce-accent,#2563eb);border-radius:8px}
.ce-cal-wd{font-size:11px;text-align:center;color:var(--ce-gutter-fg,#888);padding:2px 0}
.ce-cal-day{border:0;background:transparent;color:inherit;height:30px;border-radius:8px;cursor:pointer;font:13px system-ui,sans-serif;transition:background .12s}
.ce-cal-day:hover{background:var(--ce-panel-hover,rgba(0,0,0,.06))}
.ce-cal-day.ce-out{opacity:.4}
.ce-cal-day.ce-today{box-shadow:inset 0 0 0 1px var(--ce-accent,#2563eb)}
.ce-cal-day.ce-sel{background:var(--ce-accent,#2563eb);color:#fff;font-weight:600}
.ce-clockwrap{display:flex;align-items:center;justify-content:center;gap:10px}
.ce-clock{display:flex;align-items:center;gap:4px}
.ce-clock-part{display:flex;flex-direction:column;align-items:center}
.ce-clock-in{width:44px;text-align:center;font:600 20px Consolas,monospace;padding:2px 0;border-radius:8px;border:1px solid var(--ce-panel-border,rgba(0,0,0,.15));background:var(--ce-bg,#fff);color:inherit}
.ce-clock-in:focus{outline:none;border-color:var(--ce-accent,#2563eb)}
.ce-clock-btn{border:0;background:transparent;color:var(--ce-gutter-fg,#888);font-size:10px;cursor:pointer;padding:2px 10px;border-radius:6px}
.ce-clock-btn:hover{color:var(--ce-accent,#2563eb);background:var(--ce-panel-hover,rgba(0,0,0,.05))}
.ce-clock-sep{font:600 20px Consolas,monospace;padding-bottom:2px}
.ce-dtpick{display:flex;flex-direction:column;gap:10px}
`;
