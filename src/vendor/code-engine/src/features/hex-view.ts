import { setHtml } from '../march-csp.ts';
// Hex view for binary files: offset, 16 bytes in hex, the same bytes as text. Only the visible rows
// are drawn (a file of hundreds of megabytes scrolls like a small one). Hovering a byte lights it
// on both sides; a click (Shift+click for a range) selects; the inspector shows the selected
// bytes as numbers (8 / 16 / 32 bit, little and big endian, float), Ctrl+C copies them as hex,
// the "Konum" box jumps to an offset (hex with 0x, else decimal).

const ROW = 16;
const hex2 = (b: number) => (b < 16 ? '0' : '') + b.toString(16).toUpperCase();
const printable = (b: number) => (b >= 32 && b < 127 ? String.fromCharCode(b) : b >= 160 && b <= 255 ? String.fromCharCode(b) : '·');

const PHRASES: Record<string, Record<string, string>> = {
  tr: { size: '{n} bayt', offset: 'Konum', goto: 'Konuma git (0x1A2B ya da 6699)', none: 'Bir bayt seç', copied: 'Kopyalandı', label: 'Onaltılık görünüm' },
  en: { size: '{n} bytes', offset: 'Offset', goto: 'Go to offset (0x1A2B or 6699)', none: 'Select a byte', copied: 'Copied', label: 'Hex view' },
};

export class HexView {
  host: HTMLElement;
  bytes: Uint8Array;
  locale: string;
  p: Record<string, string>;
  rh: number;
  sel: { anchor: number, head: number } | null = null;
  hover = -1;
  head: HTMLElement;
  info: HTMLElement;
  go: HTMLInputElement;
  scroller: HTMLElement;
  sizer: HTMLElement;
  rows: HTMLElement;
  inspector: HTMLElement;
  raf = 0;
  ro: ResizeObserver | null;
  constructor(host: HTMLElement, bytes: Uint8Array | ArrayBuffer, opts: { locale?: string, rowHeight?: number } = {}) {
    this.host = host;
    this.bytes = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    this.locale = opts.locale ?? 'tr';
    this.p = PHRASES[this.locale.startsWith('tr') ? 'tr' : 'en'];
    this.rh = opts.rowHeight ?? 20;
    host.classList.add('ce-hex');
    host.setAttribute('role', 'grid');
    host.setAttribute('aria-label', this.p.label);
    host.tabIndex = 0;
    host.replaceChildren();
    this.head = el('div', 'ce-hex-head');
    this.info = el('span', 'ce-hex-info');
    this.go = el('input', 'ce-hex-go') as HTMLInputElement;
    this.go.placeholder = this.p.goto;
    this.go.setAttribute('aria-label', this.p.goto);
    this.head.append(this.info, this.go);
    this.scroller = el('div', 'ce-hex-scroll');
    this.sizer = el('div', 'ce-hex-sizer');
    this.rows = el('div', 'ce-hex-rows');
    this.sizer.append(this.rows);
    this.scroller.append(this.sizer);
    this.inspector = el('div', 'ce-hex-insp');
    host.append(this.head, this.scroller, this.inspector);
    this.sizer.style.height = Math.ceil(this.bytes.length / ROW) * this.rh + 'px';
    this.scroller.addEventListener('scroll', () => this.schedule());
    this.ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => this.schedule()) : null;
    this.ro?.observe(this.scroller);
    this.rows.addEventListener('mousemove', (e) => { const i = this.byteAt(e); if (i !== this.hover) { this.hover = i; this.schedule(); } });
    this.rows.addEventListener('mouseleave', () => { this.hover = -1; this.schedule(); });
    this.rows.addEventListener('mousedown', (e) => {
      const i = this.byteAt(e);
      if (i < 0) return;
      e.preventDefault();
      host.focus({ preventScroll: true });
      this.select(e.shiftKey && this.sel ? this.sel.anchor : i, i);
    });
    host.addEventListener('keydown', (e) => this.onKey(e));
    this.go.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      const v = this.go.value.trim(), n = /^0x/i.test(v) ? parseInt(v, 16) : parseInt(v, 10);
      if (Number.isFinite(n) && n >= 0 && n < this.bytes.length) { this.select(n, n); this.reveal(n); host.focus(); }
    });
    this.info.textContent = this.p.size.replace('{n}', this.bytes.length.toLocaleString(this.locale));
    this.render();
    this.inspect();
  }
  schedule() { if (!this.raf) this.raf = requestAnimationFrame(() => { this.raf = 0; this.render(); }); }
  /** Byte under the mouse, -1 when none. */
  byteAt(e: MouseEvent): number {
    const t = (e.target as HTMLElement).closest('[data-i]');
    return t ? Number((t as HTMLElement).dataset.i) : -1;
  }
  select(a: number, b: number) {
    this.sel = { anchor: a, head: b };
    this.render();
    this.inspect();
  }
  reveal(i: number) {
    const y = Math.floor(i / ROW) * this.rh, s = this.scroller;
    if (y < s.scrollTop || y + this.rh > s.scrollTop + s.clientHeight) s.scrollTop = Math.max(0, y - s.clientHeight / 2);
  }
  onKey(e: KeyboardEvent) {
    if (e.target === this.go) return;
    const n = this.bytes.length;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c' && this.sel) { e.preventDefault(); this.copy(); return; }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'g') { e.preventDefault(); this.go.focus(); this.go.select(); return; }
    const step = ({ ArrowLeft: -1, ArrowRight: 1, ArrowUp: -ROW, ArrowDown: ROW, PageUp: -ROW * 16, PageDown: ROW * 16 } as Record<string, number | undefined>)[e.key];
    if (step === undefined && e.key !== 'Home' && e.key !== 'End') return;
    e.preventDefault();
    const cur = this.sel?.head ?? 0;
    const next = e.key === 'Home' ? (e.ctrlKey ? 0 : cur - (cur % ROW)) : e.key === 'End' ? (e.ctrlKey ? n - 1 : Math.min(n - 1, cur - (cur % ROW) + ROW - 1)) : Math.max(0, Math.min(n - 1, cur + (step as number)));
    this.select(e.shiftKey && this.sel ? this.sel.anchor : next, next);
    this.reveal(next);
  }
  range(): [number, number] | null { if (!this.sel) return null; return [Math.min(this.sel.anchor, this.sel.head), Math.max(this.sel.anchor, this.sel.head)]; }
  copy() {
    const r = this.range();
    if (!r) return;
    const text = [...this.bytes.subarray(r[0], Math.min(r[1] + 1, r[0] + 1048576))].map(hex2).join(' ');
    navigator.clipboard?.writeText(text).catch(() => {});
    this.info.textContent = this.p.copied;
    setTimeout(() => { this.info.textContent = this.p.size.replace('{n}', this.bytes.length.toLocaleString(this.locale)); }, 1200);
  }
  render() {
    const s = this.scroller, first = Math.floor(s.scrollTop / this.rh), count = Math.ceil(s.clientHeight / this.rh) + 2;
    const last = Math.min(Math.ceil(this.bytes.length / ROW), first + count), r = this.range(), b = this.bytes;
    let html = '';
    for (let row = first; row < last; row++) {
      const o = row * ROW;
      let hx = '', tx = '';
      for (let k = 0; k < ROW; k++) {
        const i = o + k;
        if (i >= b.length) { hx += '<span class="ce-hex-b"></span>'; continue; }
        const cls = (r && i >= r[0] && i <= r[1] ? ' ce-hex-sel' : '') + (i === this.hover ? ' ce-hex-hover' : '') + (b[i] === 0 ? ' ce-hex-zero' : '');
        hx += `<span class="ce-hex-b${cls}" data-i="${i}">${hex2(b[i])}</span>`;
        const ch = printable(b[i]);
        tx += `<span class="ce-hex-c${cls}" data-i="${i}">${ch === '<' ? '&lt;' : ch === '&' ? '&amp;' : ch}</span>`;
      }
      html += `<div class="ce-hex-row" role="row" style="top:${row * this.rh}px"><span class="ce-hex-off">${o.toString(16).toUpperCase().padStart(8, '0')}</span><span class="ce-hex-hex">${hx}</span><span class="ce-hex-txt">${tx}</span></div>`;
    }
    setHtml(this.rows, html);
  }
  /** Numbers in the selected bytes, from the first one. */
  inspect() {
    const r = this.range();
    if (!r) { this.inspector.textContent = this.p.none; return; }
    const at = r[0], b = this.bytes, dv = new DataView(b.buffer, b.byteOffset, b.byteLength), left = b.length - at;
    const rows: [string, string][] = [
      [this.p.offset, `0x${at.toString(16).toUpperCase()} (${at.toLocaleString(this.locale)})` + (r[1] > r[0] ? ` · ${r[1] - r[0] + 1} B` : '')],
      ['u8 / i8', `${dv.getUint8(at)} / ${dv.getInt8(at)} · 0b${dv.getUint8(at).toString(2).padStart(8, '0')}`],
    ];
    if (left >= 2) rows.push(['u16 LE / BE', `${dv.getUint16(at, true)} / ${dv.getUint16(at, false)}`]);
    if (left >= 4) rows.push(['u32 LE / BE', `${dv.getUint32(at, true)} / ${dv.getUint32(at, false)}`], ['i32 LE', String(dv.getInt32(at, true))], ['f32 LE', String(+dv.getFloat32(at, true).toPrecision(7))]);
    if (left >= 8) rows.push(['f64 LE', String(dv.getFloat64(at, true))]);
    this.inspector.replaceChildren(...rows.map(([k, v]) => { const d = el('div', ''); d.append(el('b', '', k), el('span', '', v)); return d; }));
  }
  dispose() { cancelAnimationFrame(this.raf); this.ro?.disconnect(); this.host.replaceChildren(); this.host.classList.remove('ce-hex'); }
}

function el(tag: string, cls: string, text?: string): HTMLElement {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

export const HEX_CSS = `
.ce-hex{display:flex;flex-direction:column;min-height:0;font-family:var(--ce-font,Consolas,"Cascadia Mono",monospace);font-size:13px;background:var(--ce-bg,#fff);color:var(--ce-fg,#1f2328);outline:none}
.ce-hex-head{display:flex;gap:10px;align-items:center;padding:6px 10px;border-bottom:1px solid var(--ce-panel-border,rgba(0,0,0,.1));font:12px system-ui,sans-serif;color:var(--ce-gutter-fg,#777)}
.ce-hex-info{flex:1}
.ce-hex-go{width:220px;font:inherit;padding:3px 6px;border:1px solid var(--ce-panel-border,rgba(0,0,0,.15));border-radius:5px;background:transparent;color:inherit}
.ce-hex-scroll{flex:1;min-height:0;overflow:auto;position:relative}
.ce-hex-sizer{position:relative}
.ce-hex-row{position:absolute;left:0;right:0;height:20px;line-height:20px;display:flex;gap:18px;padding:0 10px;white-space:pre}
.ce-hex-off{color:var(--ce-gutter-fg,#999)}
.ce-hex-hex{display:flex}
.ce-hex-hex .ce-hex-b{width:2.6ch}
.ce-hex-hex .ce-hex-b:nth-child(8){margin-right:1ch}
.ce-hex-b,.ce-hex-c{cursor:pointer;border-radius:3px;text-align:center}
.ce-hex-zero{color:color-mix(in srgb,currentColor 35%,transparent)}
.ce-hex-txt{color:var(--ce-string,#0a7d32)}
.ce-hex-hover{background:rgba(127,127,127,.2)}
.ce-hex-sel{background:var(--ce-selection,rgba(37,99,235,.25));color:inherit}
.ce-hex-insp{display:flex;flex-wrap:wrap;gap:4px 18px;padding:6px 10px;border-top:1px solid var(--ce-panel-border,rgba(0,0,0,.1));font:12px system-ui,sans-serif}
.ce-hex-insp b{font-weight:600;margin-right:6px;color:var(--ce-gutter-fg,#777)}
`;
