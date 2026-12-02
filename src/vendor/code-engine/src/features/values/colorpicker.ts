// The colour picker of the colour editor: a saturation/brightness field, hue and alpha strips, an
// eyedropper (where the browser has one), a hex box and the document's own colours as quick picks.
// All pointer and keyboard driven; reports every change with onChange([r, g, b, a]).

/** @param h 0..360 @param s 0..1 @param v 0..1 */
export function hsvToRgb(h: number, s: number, v: number): [number, number, number] {
  const f = (n: number) => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); };
  return [Math.round(f(5) * 255), Math.round(f(3) * 255), Math.round(f(1) * 255)];
}
/** Returns h 0..360, s, v 0..1. */
export function rgbToHsv(r: number, g: number, b: number): [number, number, number] {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let h = 0;
  if (d) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(h * 60 + 360) % 360, max ? d / max : 0, max];
}

export function colorPicker(o: {
  rgba: number[], swatches?: string[], parse: (s: string) => number[] | null, label: (k: string) => string,
  onChange: (rgba: number[]) => void,
}): HTMLElement {
  let [h, s, v] = rgbToHsv(o.rgba[0], o.rgba[1], o.rgba[2]);
  let a = o.rgba[3] ?? 1;
  const el = (tag: string, cls: string) => { const e = document.createElement(tag); e.className = cls; return e; };
  const root = el('div', 'ce-cp');
  const field = el('div', 'ce-cp-field'), fieldDot = el('div', 'ce-cp-dot');
  field.append(fieldDot);
  field.tabIndex = 0;
  field.setAttribute('role', 'slider');
  field.setAttribute('aria-label', o.label('saturationBrightness'));
  const hue = el('div', 'ce-cp-strip ce-cp-hue'), hueKnob = el('div', 'ce-cp-knob');
  hue.append(hueKnob);
  const alpha = el('div', 'ce-cp-strip ce-cp-alpha'), alphaFill = el('div', 'ce-cp-alpha-fill'), alphaKnob = el('div', 'ce-cp-knob');
  alpha.append(alphaFill, alphaKnob);
  for (const [s2, k] of ([[hue, 'hue'], [alpha, 'opacity']] as [HTMLElement, string][])) { s2.tabIndex = 0; s2.setAttribute('role', 'slider'); s2.setAttribute('aria-label', o.label(k)); }
  const hex = el('input', 'ce-cp-hex') as HTMLInputElement;
  hex.spellcheck = false;
  hex.setAttribute('aria-label', 'HEX');
  const tools = el('div', 'ce-cp-tools');
  const ED = window.EyeDropper;
  if (ED) {
    const drop = el('button', 'ce-cp-drop');
    drop.textContent = '💧';
    drop.title = o.label('eyedropper');
    drop.addEventListener('click', async () => {
      try { const r = await new ED().open(); const c = o.parse(r.sRGBHex); if (c) { [h, s, v] = rgbToHsv(c[0], c[1], c[2]); emit(); } } catch { /* cancelled */ }
    });
    tools.append(drop);
  }
  tools.append(hex);
  const swatches = el('div', 'ce-cp-swatches');
  for (const css of (o.swatches ?? []).slice(0, 16)) {
    const b = el('button', 'ce-cp-swatch');
    b.style.setProperty('--c', css);
    b.title = css;
    b.addEventListener('click', () => { const c = o.parse(css); if (c) { [h, s, v] = rgbToHsv(c[0], c[1], c[2]); a = c[3] ?? 1; emit(); } });
    swatches.append(b);
  }
  root.append(field, hue, alpha, tools);
  if (swatches.children.length) root.append(swatches);

  const rgb = () => hsvToRgb(h, s, v);
  const hex2 = (n: number) => n.toString(16).padStart(2, '0');
  function draw() {
    const [r, g, b] = rgb();
    field.style.setProperty('--hue', `hsl(${h} 100% 50%)`);
    fieldDot.style.left = s * 100 + '%';
    fieldDot.style.top = (1 - v) * 100 + '%';
    fieldDot.style.background = `rgb(${r} ${g} ${b})`;
    hueKnob.style.left = (h / 360) * 100 + '%';
    alphaFill.style.setProperty('--c', `rgb(${r} ${g} ${b})`);
    alphaKnob.style.left = a * 100 + '%';
    if (document.activeElement !== hex) hex.value = '#' + hex2(r) + hex2(g) + hex2(b) + (a < 1 ? hex2(Math.round(a * 255)) : '');
    field.setAttribute('aria-valuetext', `${Math.round(s * 100)}%, ${Math.round(v * 100)}%`);
    hue.setAttribute('aria-valuenow', String(Math.round(h)));
    alpha.setAttribute('aria-valuenow', String(Math.round(a * 100)));
  }
  function emit() { draw(); o.onChange([...rgb(), +a.toFixed(3)]); }
  /** Drag on an element: fn gets x, y in 0..1. */
  const drag = (target: HTMLElement, fn: (x: number, y: number) => void) => target.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    target.setPointerCapture(e.pointerId);
    const move = (ev: PointerEvent) => {
      const r = target.getBoundingClientRect();
      fn(Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (ev.clientY - r.top) / r.height)));
      emit();
    };
    move(e);
    const up = () => { target.removeEventListener('pointermove', move); target.removeEventListener('pointerup', up); };
    target.addEventListener('pointermove', move);
    target.addEventListener('pointerup', up);
  });
  drag(field, (x, y) => { s = x; v = 1 - y; });
  drag(hue, (x) => { h = x * 360; });
  drag(alpha, (x) => { a = x; });
  // Keyboard: arrows move by 1 (Shift: 10).
  const keys = (t: HTMLElement, fn: (dx: number, dy: number) => void) => t.addEventListener('keydown', (e) => {
    const k = e.shiftKey ? 10 : 1, d = ({ ArrowLeft: [-k, 0], ArrowRight: [k, 0], ArrowUp: [0, -k], ArrowDown: [0, k] } as Record<string, number[] | undefined>)[e.key];
    if (!d) return;
    e.preventDefault();
    fn(d[0], d[1]);
    emit();
  });
  keys(field, (dx, dy) => { s = Math.max(0, Math.min(1, s + dx / 100)); v = Math.max(0, Math.min(1, v - dy / 100)); });
  keys(hue, (dx) => { h = (h + dx + 360) % 360; });
  keys(alpha, (dx) => { a = Math.max(0, Math.min(1, a + dx / 100)); });
  hex.addEventListener('input', () => { const c = o.parse(hex.value.trim()); if (c) { [h, s, v] = rgbToHsv(c[0], c[1], c[2]); a = c[3] ?? 1; emit(); } });
  draw();
  return root;
}

export const COLORPICKER_CSS = `
.ce-cp{display:flex;flex-direction:column;gap:8px;width:220px}
.ce-cp-field{position:relative;height:130px;border-radius:8px;cursor:crosshair;outline:none;touch-action:none;
 background:linear-gradient(to top,#000,transparent),linear-gradient(to right,#fff,var(--hue,red))}
.ce-cp-field:focus-visible,.ce-cp-strip:focus-visible{box-shadow:0 0 0 2px var(--ce-accent,#2563eb)}
.ce-cp-dot{position:absolute;width:14px;height:14px;margin:-7px 0 0 -7px;border-radius:50%;border:2px solid #fff;box-shadow:0 0 0 1px rgba(0,0,0,.35),0 1px 4px rgba(0,0,0,.4);pointer-events:none}
.ce-cp-strip{position:relative;height:12px;border-radius:6px;cursor:pointer;outline:none;touch-action:none}
.ce-cp-hue{background:linear-gradient(to right,red,#ff0,lime,cyan,blue,#f0f,red)}
.ce-cp-alpha{background:repeating-conic-gradient(#ccc 0 25%,#fff 0 50%) 0 0/10px 10px}
.ce-cp-alpha-fill{position:absolute;inset:0;border-radius:6px;background:linear-gradient(to right,transparent,var(--c,#000))}
.ce-cp-knob{position:absolute;top:50%;width:14px;height:14px;margin:-7px 0 0 -7px;border-radius:50%;background:#fff;box-shadow:0 0 0 1px rgba(0,0,0,.3),0 1px 3px rgba(0,0,0,.35);pointer-events:none}
.ce-cp-tools{display:flex;gap:6px;align-items:center}
.ce-cp-hex{flex:1;min-width:0;font:12px Consolas,monospace;padding:4px 6px;border-radius:6px;border:1px solid var(--ce-panel-border,rgba(0,0,0,.15));background:var(--ce-bg,#fff);color:inherit}
.ce-cp-drop{border:1px solid var(--ce-panel-border,rgba(0,0,0,.15));background:transparent;border-radius:6px;padding:2px 6px;cursor:pointer}
.ce-cp-swatches{display:flex;flex-wrap:wrap;gap:4px}
.ce-cp-swatch{width:18px;height:18px;padding:0;border-radius:4px;border:1px solid rgba(0,0,0,.15);cursor:pointer;
 background:linear-gradient(var(--c),var(--c)),repeating-conic-gradient(#ccc 0 25%,#fff 0 50%) 0 0/8px 8px}
`;
