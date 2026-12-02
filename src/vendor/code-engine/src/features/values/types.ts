// Built-in value types. Each one: find → value, format ← value, an optional
// inline preview, an editor and a drag ("scrub") rule.
import { registerValueType, matchAll, tokenClassAt } from './registry.ts';
import type { EditorContext } from './registry.ts';
import { DIMENSIONS, convert, formatNumber, decimalsOf, stepFor } from './units.ts';
import type { Dimension } from './units.ts';
import { findColors } from '../colors.ts';
import { builtInPickers } from './pickers.ts';
import type { PickerKind } from './pickers.ts';
import { colorPicker } from './colorpicker.ts';

/** Number + unit (angles, lengths, temperatures…). */
export type UnitValue = { n: number, text: string, unit: string, decimals: number };
/** A unit value with the separator written between number and unit. */
export type SpacedUnitValue = UnitValue & { sep: string };
export type ColorValue = { css: string };
export type EasingValue = { p: number[], keyword: string };
export type MoneyValue = { amount: number, currency: string, style: 'symbol' | 'code', locale: string, codeText?: string };
export type DateValue = { date: Date, time: boolean, seconds: boolean, sep: string };
export type TimeValue = { date: Date, seconds: boolean, padHour: boolean };
export type NumberValue = { n: number, base: number, decimals: number, upper: boolean };
export type BooleanValue = { b: boolean };

const svgUrl = (svg: string) => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
const NUM = '-?(?:\\d+\\.?\\d*|\\.\\d+)(?:e[+-]?\\d+)?';

/** Shared editor for "number + unit in a dimension": big value, slider, number input, unit switch, equivalents.
 */
function unitEditor<V extends UnitValue>(ctx: EditorContext<V>, dim: Dimension, range: { min: number, max: number }, units?: string[]) {
  const { ui, phrases } = ctx;
  let v = ctx.value;
  const unitList = units ?? Object.keys(dim.units);
  const big = ui.el('div', 'ce-vbig', [ctx.text]);
  const span = Math.max(Math.abs(v.n) * 2, range.max - range.min);
  const lo = Math.min(range.min, v.n - span / 2), hi = Math.max(range.max, v.n + span / 2);
  const step = 10 ** -Math.max(0, v.decimals);
  const slider = ui.slider({ min: lo, max: hi, step, value: v.n, label: phrases.value, onInput: (n) => update({ ...v, n }, 'slider') });
  const num = ui.number({ value: v.text, step, label: phrases.value, onInput: (s) => { const n = Number(s.replace(',', '.')); if (isFinite(n)) update({ ...v, n, decimals: decimalsOf(s) }, 'num'); } });
  const seg = ui.segmented({
    options: unitList.map((u) => ({ value: u, label: dim.units[u]?.label ?? u })), value: v.unit, label: phrases.unit,
    onChange: (u) => { const n = convert(dim, v.n, v.unit, u); update({ ...v, n, unit: u, decimals: Math.max(v.decimals, u === v.unit ? 0 : 3) }, 'unit'); },
  });
  const eq = ui.el('div');
  ctx.onPreview((val) => { if (val !== v) update(val, 'ext'); }); // changed by another control (e.g. the dial)
  function update(nv: V, from: string) {
    v = nv;
    ctx.set(v);
    big.textContent = ctx.text;
    if (from !== 'num') num.value = formatNumber(v.n, v.decimals);
    if (from !== 'slider') slider.value = String(v.n);
    seg.set(v.unit);
    eq.replaceChildren(ui.chips(unitList.filter((u) => u !== v.unit).map((u) => {
      const n = convert(dim, v.n, v.unit, u);
      return { text: formatNumber(n, 4) + (dim.units[u]?.label ?? u), title: phrases.convertTo, onPick: () => update({ ...v, n, unit: u, decimals: 4 }, 'unit') };
    })));
  }
  update(v, 'init');
  return ui.el('div', '', [big, ui.row(phrases.value, num), slider, seg, eq]);
}

/** Number + unit types built from a dimension. */
function unitType(o: {
  name: string, label: string, dim: Dimension,
  unitRe: string, languages?: string[] | null, tokens?: string[], range: { min: number, max: number }, space?: boolean, units?: string[], priority?: number,
}) {
  const re = new RegExp(`(?<![\\w.])(${NUM})(${o.space === false ? '' : '\\s?'})(${o.unitRe})(?![\\p{L}\\p{N}_/²^])`, 'giu');
  registerValueType<SpacedUnitValue>({
    name: o.name, label: o.label, languages: o.languages ?? null, tokens: o.tokens, priority: o.priority ?? 0,
    find: (text) => matchAll<SpacedUnitValue>(re, text, (m) => {
      const unit = Object.keys(o.dim.units).find((u) => u.toLowerCase() === m[3].toLowerCase() && (u === m[3] || !/[A-Z]/.test(u)));
      return unit ? { n: Number(m[1]), text: m[1], unit, sep: m[2], decimals: decimalsOf(m[1]) } : null;
    }),
    format: (v) => formatNumber(v.n, v.decimals) + v.sep + v.unit,
    editor: (ctx) => unitEditor(ctx, o.dim, o.range, o.units),
    scrub: (v, steps) => ({ ...v, n: +(v.n + steps * stepFor(v.text)).toFixed(Math.max(0, v.decimals)) }),
  });
}

/* ----------------------------------------------------------------- colour */

/** Returns rgba 0..255, alpha 0..1. */
export function parseColor(css: string): [number, number, number, number] | null {
  const probe = document.createElement('div');
  probe.style.color = 'rgb(1, 2, 3)';
  probe.style.color = css;
  document.body.append(probe);
  const c = getComputedStyle(probe).color;
  probe.remove();
  const m = c.match(/[\d.]+/g);
  if (!m) return null;
  return [Number(m[0]), Number(m[1]), Number(m[2]), m[3] !== undefined ? Number(m[3]) : 1];
}
function rgbToHsl(r: number, g: number, b: number) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  let h = 0, s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h *= 60;
  }
  return [Math.round(h), Math.round(s * 100), Math.round(l * 100)];
}
export function formatColor(c: [number, number, number, number], fmt: string) {
  const [r, g, b, a] = c;
  const hex = (n: number) => Math.round(n).toString(16).padStart(2, '0');
  const alpha = a < 1 ? +a.toFixed(2) : 1;
  if (fmt === 'rgb') return alpha < 1 ? `rgb(${r} ${g} ${b} / ${Math.round(alpha * 100)}%)` : `rgb(${r} ${g} ${b})`;
  if (fmt === 'hsl') { const [h, s, l] = rgbToHsl(r, g, b); return alpha < 1 ? `hsl(${h} ${s}% ${l}% / ${Math.round(alpha * 100)}%)` : `hsl(${h} ${s}% ${l}%)`; }
  return '#' + hex(r) + hex(g) + hex(b) + (alpha < 1 ? hex(alpha * 255) : '');
}

registerValueType<ColorValue>({
  name: 'color', label: 'color', priority: 10, tokens: ['s', 'n', '', 'f', 'k', 'p'],
  find: (text, tokens, lang) => findColors(text, tokens, lang).map((c) => ({ from: c.from, to: c.to, text: c.color, value: { css: c.color } })),
  format: (v) => v.css,
  inline: (v) => ({ cls: 'ce-swatch', width: 16, color: v.css }),
  editor(ctx) {
    const { ui, phrases } = ctx;
    const rgba: [number, number, number, number] = parseColor(ctx.value.css) ?? [0, 0, 0, 1];
    let fmt = ctx.value.css.startsWith('#') ? 'hex' : /^rgb/.test(ctx.value.css) ? 'rgb' : /^hsl/.test(ctx.value.css) ? 'hsl' : 'hex';
    const swatch = ui.el('div', 'ce-vswatch');
    const out = ui.el('div', 'ce-vbig', [ctx.text]);
    const seg = ui.segmented({ options: [{ value: 'hex', label: 'HEX' }, { value: 'rgb', label: 'RGB' }, { value: 'hsl', label: 'HSL' }], value: fmt, label: phrases.format, onChange: (f) => { fmt = f; apply(); } });
    // The document's other colours, as quick picks.
    const doc = ctx.editor.doc, seen = new Set<string>();
    for (let i = 0; i < doc.lineCount && seen.size < 16; i++) {
      if (!/#|rgb|hsl/.test(doc.line(i))) continue;
      for (const c of findColors(doc.line(i), ctx.editor.hl.tokens(i).tokens, ctx.editor.lang.name)) if (c.color !== ctx.value.css) seen.add(c.color);
    }
    const picker = colorPicker({
      rgba, swatches: [...seen], parse: parseColor, label: (k) => phrases['cp_' + k] ?? k,
      onChange: (c) => { rgba[0] = c[0]; rgba[1] = c[1]; rgba[2] = c[2]; rgba[3] = c[3]; apply(); },
    });
    function apply() {
      const css = formatColor(rgba, fmt);
      ctx.set({ css });
      swatch.style.setProperty('--c', css);
      out.textContent = css;
    }
    swatch.style.setProperty('--c', ctx.value.css);
    return ui.el('div', '', [swatch, out, picker, seg]);
  },
});

/* ------------------------------------------------------------------ angle */

const dial = (deg: number) => svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="none" stroke="#2563eb" stroke-width="2"/><line x1="12" y1="12" x2="${12 + 9 * Math.sin((deg * Math.PI) / 180)}" y2="${12 - 9 * Math.cos((deg * Math.PI) / 180)}" stroke="#2563eb" stroke-width="2.5" stroke-linecap="round"/></svg>`);
const angleRe = new RegExp(`(?<![\\w.])(${NUM})(deg|rad|grad|turn)\\b`, 'g');
registerValueType<UnitValue>({
  name: 'angle', label: 'angle', priority: 5,
  find: (text) => matchAll<UnitValue>(angleRe, text, (m) => ({ n: Number(m[1]), text: m[1], unit: m[2], decimals: decimalsOf(m[1]) })),
  format: (v) => formatNumber(v.n, v.decimals) + v.unit,
  inline: (v) => ({ cls: 'ce-vicon', width: 16, icon: dial(convert(DIMENSIONS.angle, v.n, v.unit, 'deg')) }),
  scrub: (v, steps) => ({ ...v, n: +(v.n + steps * (v.unit === 'deg' || v.unit === 'grad' ? 1 : v.unit === 'rad' ? 0.01 : 0.01)).toFixed(Math.max(v.decimals, v.unit === 'deg' || v.unit === 'grad' ? 0 : 2)), decimals: Math.max(v.decimals, v.unit === 'deg' || v.unit === 'grad' ? 0 : 2) }),
  editor(ctx) {
    const { ui } = ctx;
    const dim = DIMENSIONS.angle;
    const body = unitEditor(ctx, dim, { min: -360, max: 360 });
    // A draggable dial on top: drag to set the angle (Shift snaps to 15°).
    const svg = ui.svg('svg', { viewBox: '0 0 120 120', width: '120', height: '120', class: 'ce-vsvg', tabindex: '0', role: 'slider', 'aria-label': ctx.phrases.angle }) as SVGSVGElement;
    const ring = ui.svg('circle', { cx: '60', cy: '60', r: '52', fill: 'none', stroke: 'currentColor', 'stroke-opacity': '.2', 'stroke-width': '8' });
    const arc = ui.svg('path', { fill: 'none', stroke: 'var(--ce-accent,#2563eb)', 'stroke-width': '8', 'stroke-linecap': 'round' });
    const needle = ui.svg('line', { x1: '60', y1: '60', stroke: 'var(--ce-accent,#2563eb)', 'stroke-width': '3', 'stroke-linecap': 'round' });
    const knob = ui.svg('circle', { r: '6', fill: 'var(--ce-accent,#2563eb)' });
    svg.append(ring, arc, needle, knob);
    const draw = () => {
      const deg = convert(dim, ctx.value.n, ctx.value.unit, 'deg');
      const a = (deg * Math.PI) / 180, x = 60 + 52 * Math.sin(a), y = 60 - 52 * Math.cos(a);
      needle.setAttribute('x2', String(60 + 40 * Math.sin(a))); needle.setAttribute('y2', String(60 - 40 * Math.cos(a)));
      knob.setAttribute('cx', String(x)); knob.setAttribute('cy', String(y));
      const norm = ((deg % 360) + 360) % 360;
      arc.setAttribute('d', norm < 0.5 ? '' : `M60 8 A52 52 0 ${norm > 180 ? 1 : 0} 1 ${x} ${y}`);
    };
    const setDeg = (deg: number) => {
      const n = convert(dim, deg, 'deg', ctx.value.unit);
      ctx.set({ ...ctx.value, n: +n.toFixed(ctx.value.unit === 'deg' || ctx.value.unit === 'grad' ? 0 : 4), decimals: ctx.value.unit === 'deg' || ctx.value.unit === 'grad' ? 0 : 4 });
    };
    svg.addEventListener('pointerdown', (e) => {
      try { svg.setPointerCapture(e.pointerId); } catch { /* synthetic or lost pointer */ }
      const move = (ev: PointerEvent) => {
        const r = svg.getBoundingClientRect();
        let deg = (Math.atan2(ev.clientX - r.left - r.width / 2, -(ev.clientY - r.top - r.height / 2)) * 180) / Math.PI;
        if (deg < 0) deg += 360;
        if (ev.shiftKey) deg = Math.round(deg / 15) * 15; else deg = Math.round(deg);
        setDeg(deg);
      };
      move(e);
      svg.onpointermove = move;
      svg.onpointerup = () => { svg.onpointermove = null; };
    });
    svg.addEventListener('keydown', (e) => {
      const d = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : 0;
      if (!d) return;
      e.preventDefault();
      setDeg(convert(dim, ctx.value.n, ctx.value.unit, 'deg') + d * (e.shiftKey ? 15 : 1));
    });
    draw();
    ctx.onPreview(draw);
    return ui.el('div', '', [svg, body]);
  },
});

/* ----------------------------------------------------------------- easing */

const PRESETS: Record<string, number[]> = {
  linear: [0, 0, 1, 1], ease: [0.25, 0.1, 0.25, 1], 'ease-in': [0.42, 0, 1, 1], 'ease-out': [0, 0, 0.58, 1], 'ease-in-out': [0.42, 0, 0.58, 1],
  'ease-out-back': [0.34, 1.56, 0.64, 1], 'ease-in-expo': [0.7, 0, 0.84, 0], 'ease-out-expo': [0.16, 1, 0.3, 1],
};
const curveIcon = (p: number[]) => svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-2 -6 28 36"><path d="M0 24 C${p[0] * 24} ${24 - p[1] * 24} ${p[2] * 24} ${24 - p[3] * 24} 24 0" fill="none" stroke="#2563eb" stroke-width="3" stroke-linecap="round"/></svg>`);
const easeRe = /cubic-bezier\(\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*\)|\b(ease-in-out|ease-in|ease-out|ease|linear)\b/g;
registerValueType<EasingValue>({
  name: 'easing', label: 'easing', priority: 6, tokens: ['s', 'n', '', 'f'],
  find: (text, tokens, lang) => matchAll<EasingValue>(easeRe, text, (m) => {
    if (m[5]) {
      if (lang !== 'css' && tokenClassAt(tokens, m.index) !== 's') return null;
      // Keywords only where an easing is expected.
      if (!(lang === 'css' ? /(transition|animation)[\w-]*\s*:/.test(text) : /easing|transition|animation|timing/i.test(text))) return null;
      return { p: PRESETS[m[5]], keyword: m[5] };
    }
    return { p: [Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4])], keyword: '' };
  }),
  format: (v) => {
    const hit = Object.entries(PRESETS).find(([k, p]) => !k.includes('-back') && !k.includes('expo') && p.every((x, i) => Math.abs(x - v.p[i]) < 1e-3));
    if (v.keyword && hit) return hit[0];
    return `cubic-bezier(${v.p.map((x) => formatNumber(x, 2)).join(', ')})`;
  },
  inline: (v) => ({ cls: 'ce-vicon', width: 16, icon: curveIcon(v.p) }),
  editor(ctx) {
    const { ui } = ctx;
    let p = [...ctx.value.p];
    const S = 160, pad = 30, H = S + pad * 2;
    const X = (x: number) => pad + x * S, Y = (y: number) => pad + (1 - y) * S;
    const svg = ui.svg('svg', { viewBox: `0 0 ${H} ${H}`, width: String(H), height: String(H), class: 'ce-vsvg' }) as SVGSVGElement;
    const grid = ui.svg('rect', { x: String(pad), y: String(pad), width: String(S), height: String(S), fill: 'none', stroke: 'currentColor', 'stroke-opacity': '.15' });
    const diag = ui.svg('line', { x1: String(X(0)), y1: String(Y(0)), x2: String(X(1)), y2: String(Y(1)), stroke: 'currentColor', 'stroke-opacity': '.15', 'stroke-dasharray': '4 4' });
    const l1 = ui.svg('line', { stroke: 'currentColor', 'stroke-opacity': '.4' }), l2 = ui.svg('line', { stroke: 'currentColor', 'stroke-opacity': '.4' });
    const curve = ui.svg('path', { fill: 'none', stroke: 'var(--ce-accent,#2563eb)', 'stroke-width': '3', 'stroke-linecap': 'round' });
    const h1 = ui.svg('circle', { r: '7', fill: '#ec4899', tabindex: '0', style: 'cursor:grab' }), h2 = ui.svg('circle', { r: '7', fill: '#14b8a6', tabindex: '0', style: 'cursor:grab' });
    svg.append(grid, diag, l1, l2, curve, h1, h2);
    const ball = ui.el('div', 'ce-vball'), track = ui.el('div', 'ce-vpreview', [ball]);
    const out = ui.el('div', 'ce-vbig', [ctx.text]);
    out.style.fontSize = '13px';
    const draw = () => {
      curve.setAttribute('d', `M${X(0)} ${Y(0)} C${X(p[0])} ${Y(p[1])} ${X(p[2])} ${Y(p[3])} ${X(1)} ${Y(1)}`);
      for (const [h, l, i, ox, oy] of ([[h1, l1, 0, 0, 0], [h2, l2, 2, 1, 1]] as [Element, Element, number, number, number][])) {
        h.setAttribute('cx', String(X(p[i]))); h.setAttribute('cy', String(Y(p[i + 1])));
        l.setAttribute('x1', String(X(ox))); l.setAttribute('y1', String(Y(oy))); l.setAttribute('x2', String(X(p[i]))); l.setAttribute('y2', String(Y(p[i + 1])));
      }
      ball.animate([{ transform: 'translateX(0)' }, { transform: `translateX(${Math.max(0, track.clientWidth - 28)}px)` }],
        { duration: 1200, iterations: Infinity, direction: 'alternate', easing: `cubic-bezier(${p.join(',')})` });
    };
    const apply = (fromPreset: boolean, keyword = '') => {
      ctx.set({ p: [...p], keyword: fromPreset ? keyword : '' });
      out.textContent = ctx.text;
      draw();
    };
    const drag = (h: Element, i: number) => h.addEventListener('pointerdown', (e) => {
      const pe = e as PointerEvent;
      try { svg.setPointerCapture(pe.pointerId); } catch { /* synthetic or lost pointer */ }
      svg.onpointermove = (ev) => {
        const r = svg.getBoundingClientRect(), k = H / r.width;
        p[i] = Math.max(0, Math.min(1, +(((ev.clientX - r.left) * k - pad) / S).toFixed(2)));
        p[i + 1] = Math.max(-0.6, Math.min(1.6, +(1 - ((ev.clientY - r.top) * k - pad) / S).toFixed(2)));
        apply(false);
      };
      svg.onpointerup = () => { svg.onpointermove = null; };
    });
    drag(h1, 0); drag(h2, 2);
    const presets = ui.chips(Object.keys(PRESETS).map((k) => ({ text: k, onPick: () => { p = [...PRESETS[k]]; apply(true, k); } })));
    setTimeout(draw, 0);
    return ui.el('div', '', [svg, track, out, presets]);
  },
});

/* ------------------------------------------------------- unit-based types */

unitType({ name: 'temperature', label: 'temperature', dim: DIMENSIONS.temperature, unitRe: '°C|°F|K', range: { min: -40, max: 120 }, tokens: ['s', 'c', 'n', ''], priority: 4 });
unitType({ name: 'cssLength', label: 'length', dim: DIMENSIONS.cssLength, unitRe: 'px|rem|pt|pc|in|cm|mm|Q', range: { min: 0, max: 200 }, languages: ['css'], tokens: ['n'], space: false, priority: 3 });
unitType({ name: 'duration', label: 'duration', dim: DIMENSIONS.duration, unitRe: 'ms|s', range: { min: 0, max: 2000 }, languages: ['css'], tokens: ['n'], space: false, units: ['ms', 's'], priority: 3 });
const PHYS = ['area', 'length', 'mass', 'speed', 'acceleration', 'force', 'pressure', 'energy', 'power', 'frequency', 'data'];
for (const d of PHYS) {
  const units = Object.keys(DIMENSIONS[d].units).filter((u) => !['in', 't', 'g', 'B', 'm'].includes(u) || d === 'length' && u === 'm');
  const re = units.sort((a, b) => b.length - a.length).map((u) => u.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')).join('|');
  unitType({ name: 'unit-' + d, label: d, dim: DIMENSIONS[d], unitRe: re, range: { min: 0, max: 100 }, tokens: ['s', 'c'], priority: 1 });
}
// Durations in strings and comments too ("200ms", "1.5 s").
unitType({ name: 'duration-text', label: 'duration', dim: DIMENSIONS.duration, unitRe: 'ms|min|h|s', range: { min: 0, max: 2000 }, tokens: ['s', 'c'], priority: 1 });

/* ------------------------------------------------------------------ money */

const CURRENCIES: Record<string, string> = { '₺': 'TRY', $: 'USD', '€': 'EUR', '£': 'GBP', '¥': 'JPY', '₹': 'INR', '₽': 'RUB' };
const CODES = ['TRY', 'TL', 'USD', 'EUR', 'GBP', 'JPY', 'CHF', 'INR'];
const moneyRe = /([₺$€£¥₹₽])\s?(\d{1,3}(?:[.,\s]\d{3})*(?:[.,]\d{1,2})?|\d+(?:[.,]\d{1,2})?)|(\d{1,3}(?:[.,]\d{3})*(?:[.,]\d{1,2})?|\d+(?:[.,]\d{1,2})?)\s?(TRY|TL|USD|EUR|GBP|JPY|CHF|INR)\b/g;
/** "1.250,50" or "1,250.50" → 1250.5 */
function parseAmount(s: string) {
  const t = s.replace(/\s/g, '');
  const lastSep = Math.max(t.lastIndexOf(','), t.lastIndexOf('.'));
  if (lastSep >= 0 && t.length - lastSep - 1 <= 2) return Number(t.slice(0, lastSep).replace(/[.,]/g, '') + '.' + t.slice(lastSep + 1));
  return Number(t.replace(/[.,]/g, ''));
}
registerValueType<MoneyValue>({
  name: 'money', label: 'money', tokens: ['s', 'c'], priority: 2,
  find: (text) => matchAll<MoneyValue>(moneyRe, text, (m) => {
    const sym = m[1] ?? '', code = m[4] === 'TL' ? 'TRY' : m[4] ?? CURRENCIES[sym];
    const raw = m[2] ?? m[3];
    return { amount: parseAmount(raw), currency: code, style: sym ? 'symbol' : 'code', locale: /,\d{1,2}$/.test(raw) || /\d\.\d{3}/.test(raw) ? 'tr-TR' : 'en-US', codeText: m[4] };
  }),
  format: (v) => {
    const f = new Intl.NumberFormat(v.locale, { style: 'currency', currency: v.currency, currencyDisplay: v.style === 'symbol' ? 'narrowSymbol' : 'code' });
    let s = f.format(v.amount).replace(/ /g, ' ');
    if (v.style !== 'symbol' && v.codeText === 'TL') s = s.replace('TRY', 'TL');
    return s;
  },
  editor(ctx) {
    const { ui, phrases } = ctx;
    let v = { ...ctx.value };
    const out = ui.el('div', 'ce-vbig', [ctx.text]);
    const apply = () => { ctx.set(v); out.textContent = ctx.text; };
    const amount = ui.number({ value: v.amount, step: 1, label: phrases.amount, onInput: (s) => { const n = Number(s.replace(',', '.')); if (isFinite(n)) { v = { ...v, amount: n }; apply(); } } });
    const cur = ui.select({ options: CODES.filter((c) => c !== 'TL').map((c) => ({ value: c, label: c })), value: v.currency, label: phrases.currency, onChange: (c) => { v = { ...v, currency: c, codeText: undefined }; apply(); } });
    const loc = ui.segmented({ options: [{ value: 'tr-TR', label: '1.234,50' }, { value: 'en-US', label: '1,234.50' }, { value: 'de-CH', label: "1'234.50" }], value: v.locale, label: phrases.format, onChange: (l) => { v = { ...v, locale: l }; apply(); } });
    const style = ui.segmented({ options: [{ value: 'symbol', label: '₺ $ €' }, { value: 'code', label: 'TRY USD' }], value: v.style, label: phrases.format, onChange: (s) => { v = { ...v, style: s as MoneyValue['style'], codeText: undefined }; apply(); } });
    const note = ui.el('div', 'ce-vhint', [phrases.ratesNote]);
    return ui.el('div', '', [out, ui.row(phrases.amount, amount), ui.row(phrases.currency, cur), loc, style, note]);
  },
});

/* ------------------------------------------------------- date, time, datetime */
// No dragging: dates and times are picked, not scrubbed (the handle is an edit button).
// The editor body is a picker from options.pickers (replaceable, e.g. with
// March's own pickers) or the built-in one.

const p2 = (n: number) => String(n).padStart(2, '0');
/** Editor for date / time / datetime values. */
function pickerEditor<V extends { date: Date, seconds: boolean }>(ctx: EditorContext<V>, kind: PickerKind) {
  const ed = ctx.editor, locale = ed.options.locale === 'tr' ? 'tr-TR' : 'en-US';
  const out = ctx.ui.el('div', 'ce-vbig', [ctx.text]);
  const human = ctx.ui.el('div', 'ce-vhint', []);
  const show = (d: Date) => {
    out.textContent = ctx.text;
    const parts: string[] = [];
    if (kind !== 'time') {
      parts.push(new Intl.DateTimeFormat(locale, { dateStyle: 'full', timeStyle: kind === 'datetime' ? 'short' : undefined }).format(d));
      const days = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() - new Date(new Date().toDateString()).getTime()) / 86400000);
      parts.push(new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(days, 'day'));
    } else parts.push(new Intl.DateTimeFormat(locale, { timeStyle: ctx.value.seconds ? 'medium' : 'short' }).format(d));
    human.textContent = parts.join(' · ');
  };
  const factory = ed.options.pickers?.[kind] ?? builtInPickers[kind];
  const picker = factory({
    kind, value: new Date(ctx.value.date), seconds: !!ctx.value.seconds, locale, phrases: ctx.phrases, ui: ctx.ui,
    onChange: (d) => { ctx.set({ ...ctx.value, date: new Date(d) }); show(d); },
    commit: ctx.commit, cancel: ctx.cancel,
  });
  show(ctx.value.date);
  return ctx.ui.el('div', '', [out, picker, human]);
}

const dateRe = /\b(\d{4})-(\d{2})-(\d{2})(?:([T ])(\d{2}):(\d{2})(?::(\d{2}))?)?\b/g;
registerValueType<DateValue>({
  name: 'date', label: 'date', tokens: ['s', 'c'], priority: 3,
  find: (text) => matchAll<DateValue>(dateRe, text, (m) => {
    const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[5] ?? 0), Number(m[6] ?? 0), Number(m[7] ?? 0));
    if (isNaN(d.getTime()) || d.getMonth() !== Number(m[2]) - 1) return null;
    return { date: d, time: m[5] !== undefined, seconds: m[7] !== undefined, sep: m[4] ?? 'T' };
  }),
  format: (v) => {
    const d = v.date;
    let s = `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
    if (v.time) s += `${v.sep}${p2(d.getHours())}:${p2(d.getMinutes())}` + (v.seconds ? `:${p2(d.getSeconds())}` : '');
    return s;
  },
  editor: (ctx) => pickerEditor(ctx, ctx.value.time ? 'datetime' : 'date'),
});

// Times of day on their own: "18:30", "09:15:00" (not part of a date, a ratio or a port).
const timeRe = /(?<![\d:.-])([01]?\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?(?![\d:])/g;
registerValueType<TimeValue>({
  name: 'time', label: 'time', tokens: ['s', 'c'], priority: 2,
  find: (text) => matchAll<TimeValue>(timeRe, text, (m) => {
    const d = new Date(2000, 0, 1, Number(m[1]), Number(m[2]), Number(m[3] ?? 0));
    return { date: d, seconds: m[3] !== undefined, padHour: m[1].length === 2 };
  }),
  format: (v) => {
    const d = v.date;
    return (v.padHour ? p2(d.getHours()) : String(d.getHours())) + ':' + p2(d.getMinutes()) + (v.seconds ? ':' + p2(d.getSeconds()) : '');
  },
  editor: (ctx) => pickerEditor(ctx, 'time'),
});

/* ------------------------------------------------------- numbers, booleans */

const numRe = /(?<![\w.$])(-?)(0[xX][0-9a-fA-F]+|0[bB][01]+|\d+\.?\d*(?:[eE][+-]?\d+)?|\.\d+)(?![\w.])/g;
registerValueType<NumberValue>({
  name: 'number', label: 'number', tokens: ['n'], priority: -1, languages: ['javascript', 'json', 'text'],
  find: (text) => matchAll<NumberValue>(numRe, text, (m) => {
    const lit = m[2];
    const base = /^0x/i.test(lit) ? 16 : /^0b/i.test(lit) ? 2 : 10;
    const n = (m[1] ? -1 : 1) * (base === 10 ? Number(lit) : parseInt(lit.slice(2), base));
    return isFinite(n) ? { n, base, decimals: base === 10 ? decimalsOf(lit) : 0, upper: /[A-F]/.test(lit) } : null;
  }),
  format: (v) => {
    if (v.base !== 10 && Number.isInteger(v.n) && v.n >= 0) { const s = v.n.toString(v.base); return (v.base === 16 ? '0x' : '0b') + (v.upper ? s.toUpperCase() : s); }
    return formatNumber(v.n, v.decimals);
  },
  scrub: (v, steps) => ({ ...v, n: +(v.n + steps * (v.decimals ? 10 ** -v.decimals : 1)).toFixed(v.decimals) }),
  editor(ctx) {
    const { ui, phrases } = ctx;
    let v = { ...ctx.value };
    const out = ui.el('div', 'ce-vbig', [ctx.text]);
    const step = v.decimals ? 10 ** -v.decimals : 1;
    const span = Math.max(10, Math.abs(v.n) * 2);
    const slider = ui.slider({ min: Math.min(0, v.n - span), max: v.n + span, step, value: v.n, label: phrases.value, onInput: (n) => set({ ...v, n }, 'slider') });
    const num = ui.number({ value: ctx.text, step, label: phrases.value, onInput: (s) => { const n = Number(s); if (isFinite(n)) set({ ...v, n, decimals: v.base === 10 ? decimalsOf(s) : 0 }, 'num'); } });
    const parts: HTMLElement[] = [out, ui.row(phrases.value, num), slider];
    if (Number.isInteger(v.n) && v.n >= 0) {
      parts.push(ui.segmented({ options: [{ value: '10', label: '123' }, { value: '16', label: '0x7B' }, { value: '2', label: '0b1011' }], value: String(v.base), label: phrases.base, onChange: (b) => set({ ...v, base: Number(b), decimals: 0 }, 'base') }));
    }
    function set(nv: NumberValue, from: string) {
      v = nv;
      ctx.set(v);
      out.textContent = ctx.text;
      if (from !== 'num') num.value = ctx.text;
      if (from !== 'slider') slider.value = String(v.n);
    }
    return ui.el('div', '', parts);
  },
});

registerValueType<BooleanValue>({
  name: 'boolean', label: 'boolean', tokens: ['k'], priority: 0, languages: ['javascript', 'json'],
  find: (text) => matchAll<BooleanValue>(/\b(true|false)\b/g, text, (m) => ({ b: m[1] === 'true' })),
  format: (v) => String(v.b),
  click: (v) => ({ b: !v.b }),
});
