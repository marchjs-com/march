// More value types: percentages, aspect ratios, CSS gradients, shadows, radii,
// font weights and families, grid tracks, SVG paths, regex literals, cron
// expressions, time zones and locales, musical frequencies and tempo, unicode
// escapes, e-mail / phone / IP / CIDR, colour contrast, transforms, data sizes
// and bandwidth, coordinates. Pure helpers are exported for tests; editors
// and hover cards need a DOM and stay defensive.
import { registerValueType, matchAll, tokenClassAt } from './registry.ts';
import type { Found } from './registry.ts';
import { formatNumber, decimalsOf } from './units.ts';
import { parseColor, formatColor } from './types.ts';
import { findColors } from '../colors.ts';
import type { Token } from '../../lang/registry.ts';
import type { UiKit } from './popup.ts';

/** What the small helpers below need from an editor / hover context. */
type Loc = { editor?: { options?: { locale?: string } } };

export type PercentValue = { n: number, decimals: number, sep: string };
export type RatioValue = { w: number, h: number, sep: string };
export type GradientStop = { color: string, pos: number | null, unit: string, pos2: string };
export type GradientHead = { head: string, stops: GradientStop[] };
export type GradientValue = GradientHead & { repeating: boolean, kind: string };
/** A CSS length: number, unit, decimals. */
export type Len = { n: number, u: string, d?: number };
export type Shadow = { inset: boolean, x: Len, y: Len, blur: Len | null, spread: Len | null, color: string, colorFirst: boolean };
export type ShadowValue = { shadows: Shadow[], text: boolean };
export type RadiusValue = { corners: Len[] };
export type WeightValue = { w: number, keyword: string | null };
export type FamilyValue = { families: string[] };
export type GridValue = { tracks: string[], axis: string };
export type PathValue = { d: string };
export type RegexValue = { source: string, flags: string };
export type CronValue = { fields: string[], macro: string | null };
export type ZoneValue = { zone: string };
export type LocaleValue = { tag: string, region: string };
/** A number with a unit (Hz, bpm). */
export type FreqValue = { n: number, sep: string, unit: string, decimals: number };
export type CodePointValue = { cp: number };
export type EmailValue = { address: string };
export type PhoneValue = { raw: string };
export type IpValue = { v: 4, n: number } | { v: 6 };
export type CidrValue = { cidr: string };
export type ContrastValue = { fg: string, bg: string };
export type TransformValue = { css: string, fn: string };
export type CoordValue = { lat: number, lng: number, sep: string, dLat: number, dLng: number };
type CronField = { key: string, min: number, max: number, names?: string[], base?: number };

/* ---------------------------------------------------------------- phrases */

export const EXTRA_PHRASES = {
  tr: {
    type_percent: 'Yüzde', type_aspectRatio: 'En-boy oranı', type_gradient: 'Renk geçişi', type_shadow: 'Gölge',
    type_borderRadius: 'Köşe yuvarlaklığı', type_fontWeight: 'Yazı kalınlığı', type_fontFamily: 'Yazı tipi',
    type_gridTemplate: 'Izgara izleri', type_svgPath: 'SVG yolu', type_regex: 'Düzenli ifade', type_cron: 'Zamanlama (cron)',
    type_timezone: 'Saat dilimi', type_locale: 'Yerel ayar', type_note: 'Müzik notası', type_bpm: 'Tempo',
    type_unicode: 'Unicode karakter', type_email: 'E-posta', type_phone: 'Telefon', type_ip: 'IP adresi', type_cidr: 'Ağ (CIDR)',
    type_contrast: 'Kontrast', type_transform: 'Dönüşüm', type_fileSize: 'Dosya boyutu', type_bandwidth: 'Bant genişliği',
    type_coordinates: 'Koordinat',
    vx_width: 'Genişlik', vx_height: 'Yükseklik', vx_swap: 'Yönü çevir', vx_presets: 'Hazır', vx_angle: 'Açı', vx_direction: 'Yön',
    vx_addStop: 'Durak ekle', vx_removeStop: 'Durağı sil', vx_stopColor: 'Durak rengi', vx_x: 'X', vx_y: 'Y', vx_blur: 'Bulanıklık',
    vx_spread: 'Yayılma', vx_inset: 'İçeride', vx_outset: 'Dışarıda', vx_shadowN: 'Gölge', vx_linked: 'Bağlı', vx_separate: 'Ayrı',
    vx_tl: 'Sol üst', vx_tr: 'Sağ üst', vx_br: 'Sağ alt', vx_bl: 'Sol alt', vx_all: 'Tümü', vx_weight: 'Kalınlık',
    vx_sample: 'Hızlı kahverengi tilki tembel köpeğin üstünden atlar', vx_tracks: 'İzler', vx_addTrack: 'İz ekle', vx_remove: 'Sil',
    vx_pattern: 'Desen', vx_flags: 'Bayraklar', vx_testText: 'Deneme metni', vx_matches: 'eşleşme', vx_noMatch: 'Eşleşme yok',
    vx_invalid: 'Geçersiz', vx_group: 'Grup', vx_second: 'Saniye', vx_minute: 'Dakika', vx_hour: 'Saat', vx_dom: 'Ayın günü',
    vx_month: 'Ay', vx_dow: 'Haftanın günü', vx_nextRuns: 'Sonraki çalışmalar', vx_localTime: 'Oradaki saat', vx_offset: 'Fark',
    vx_play: 'Çal', vx_stop: 'Durdur', vx_tap: 'Tıkla (tempo)', vx_cents: 'sent', vx_snap: 'Notaya yuvarla', vx_octaveUp: 'Oktav yukarı',
    vx_octaveDown: 'Oktav aşağı', vx_copy: 'Kopyala', vx_copied: 'Kopyalandı', vx_valid: 'Geçerli', vx_network: 'Ağ',
    vx_broadcast: 'Yayın', vx_netmask: 'Maske', vx_firstHost: 'İlk konak', vx_lastHost: 'Son konak', vx_hosts: 'Konak sayısı',
    vx_ratio: 'Kontrast oranı', vx_large: 'büyük metin', vx_normal: 'normal metin', vx_downloadAt: 'İndirme süresi',
    vx_oneGB: '1 GB indirme', vx_lat: 'Enlem', vx_lng: 'Boylam', vx_decimal: 'Ondalık', vx_dms: 'DMS', vx_openMap: 'Haritada aç',
    vx_private: 'özel ağ', vx_loopback: 'yerel (loopback)', vx_public: 'genel', vx_linkLocal: 'bağlantı-yerel', vx_multicast: 'çoklu yayın',
    vx_e164Guess: 'E.164 (tahmin)', vx_digits: 'hane',
    vx_fontLocal: 'Sistemde yüklü', vx_fontGoogle: 'Google Fonts', vx_fontMissing: 'Bulunamadı', vx_fontGeneric: 'Genel aile', vx_fontFallback: 'Yedek', vx_language: 'Dil', vx_region: 'Bölge', vx_commands: 'komut', vx_dragPoints: 'Noktaları sürükle: daireler uç noktası, kareler kontrol noktası', vx_length: 'uzunluk',
  },
  en: {
    type_percent: 'Percentage', type_aspectRatio: 'Aspect ratio', type_gradient: 'Gradient', type_shadow: 'Shadow',
    type_borderRadius: 'Border radius', type_fontWeight: 'Font weight', type_fontFamily: 'Font family',
    type_gridTemplate: 'Grid tracks', type_svgPath: 'SVG path', type_regex: 'Regular expression', type_cron: 'Schedule (cron)',
    type_timezone: 'Time zone', type_locale: 'Locale', type_note: 'Musical note', type_bpm: 'Tempo',
    type_unicode: 'Unicode character', type_email: 'E-mail', type_phone: 'Phone', type_ip: 'IP address', type_cidr: 'Network (CIDR)',
    type_contrast: 'Contrast', type_transform: 'Transform', type_fileSize: 'File size', type_bandwidth: 'Bandwidth',
    type_coordinates: 'Coordinates',
    vx_width: 'Width', vx_height: 'Height', vx_swap: 'Swap orientation', vx_presets: 'Presets', vx_angle: 'Angle', vx_direction: 'Direction',
    vx_addStop: 'Add stop', vx_removeStop: 'Remove stop', vx_stopColor: 'Stop colour', vx_x: 'X', vx_y: 'Y', vx_blur: 'Blur',
    vx_spread: 'Spread', vx_inset: 'Inset', vx_outset: 'Outset', vx_shadowN: 'Shadow', vx_linked: 'Linked', vx_separate: 'Separate',
    vx_tl: 'Top left', vx_tr: 'Top right', vx_br: 'Bottom right', vx_bl: 'Bottom left', vx_all: 'All', vx_weight: 'Weight',
    vx_sample: 'The quick brown fox jumps over the lazy dog', vx_tracks: 'Tracks', vx_addTrack: 'Add track', vx_remove: 'Remove',
    vx_pattern: 'Pattern', vx_flags: 'Flags', vx_testText: 'Test text', vx_matches: 'matches', vx_noMatch: 'No match',
    vx_invalid: 'Invalid', vx_group: 'Group', vx_second: 'Second', vx_minute: 'Minute', vx_hour: 'Hour', vx_dom: 'Day of month',
    vx_month: 'Month', vx_dow: 'Day of week', vx_nextRuns: 'Next runs', vx_localTime: 'Local time there', vx_offset: 'Offset',
    vx_play: 'Play', vx_stop: 'Stop', vx_tap: 'Tap tempo', vx_cents: 'cents', vx_snap: 'Snap to note', vx_octaveUp: 'Octave up',
    vx_octaveDown: 'Octave down', vx_copy: 'Copy', vx_copied: 'Copied', vx_valid: 'Valid', vx_network: 'Network',
    vx_broadcast: 'Broadcast', vx_netmask: 'Netmask', vx_firstHost: 'First host', vx_lastHost: 'Last host', vx_hosts: 'Hosts',
    vx_ratio: 'Contrast ratio', vx_large: 'large text', vx_normal: 'normal text', vx_downloadAt: 'Download time',
    vx_oneGB: '1 GB download', vx_lat: 'Latitude', vx_lng: 'Longitude', vx_decimal: 'Decimal', vx_dms: 'DMS', vx_openMap: 'Open map',
    vx_private: 'private', vx_loopback: 'loopback', vx_public: 'public', vx_linkLocal: 'link-local', vx_multicast: 'multicast',
    vx_e164Guess: 'E.164 (guess)', vx_digits: 'digits',
    vx_fontLocal: 'Installed', vx_fontGoogle: 'Google Fonts', vx_fontMissing: 'Not found', vx_fontGeneric: 'Generic family', vx_fontFallback: 'Fallback', vx_language: 'Language', vx_region: 'Region', vx_commands: 'commands', vx_dragPoints: 'Drag the points: circles are end points, squares control points', vx_length: 'length',
  },
};

const isTr = (ctx: Loc) => ctx.editor?.options?.locale === 'tr';
/** UI word: the editor's phrases first, then ours. */
function T(ctx: Loc & { phrases?: Record<string, string> }, key: string) {
  const own: Record<string, string> = isTr(ctx) ? EXTRA_PHRASES.tr : EXTRA_PHRASES.en;
  return ctx.phrases?.[key] ?? own[key] ?? (EXTRA_PHRASES.en as Record<string, string>)[key] ?? key;
}
const intlLocale = (ctx: Loc) => (isTr(ctx) ? 'tr-TR' : 'en-US');

/* ---------------------------------------------------------------- helpers */

/** Splits at a separator outside (), [] and quotes. sep ' ' splits on whitespace runs. */
export function splitTop(s: string, sep: string) {
  const out: string[] = [];
  let depth = 0, cur = '', q = '';
  for (const ch of s) {
    if (q) { cur += ch; if (ch === q) q = ''; continue; }
    if (ch === '"' || ch === "'") { q = ch; cur += ch; continue; }
    if (ch === '(' || ch === '[') depth++;
    else if (ch === ')' || ch === ']') depth--;
    const hit = depth === 0 && (sep === ' ' ? /\s/.test(ch) : ch === sep);
    if (hit) { if (sep !== ' ' || cur) out.push(cur); cur = ''; continue; }
    cur += ch;
  }
  if (sep !== ' ' || cur) out.push(cur);
  return out.map((x) => (sep === ' ' ? x : x.trim()));
}

/**
 * Values of a property on a line: CSS `prop: value;` (outside comments) or a JS
 * key with a string value (`key: "value"`, `style.key = "value"`).
 * cssProps is a regex alternation.
 */
function propValues(text: string, tokens: Token[], lang: string, cssProps: string, jsKeys: string): { from: number, to: number, text: string, prop: string }[] {
  const out: { from: number, to: number, text: string, prop: string }[] = [];
  if (lang === 'css') {
    const re = new RegExp(`(?<![\\w-])(${cssProps})\\s*:\\s*`, 'g');
    for (let m; (m = re.exec(text)); ) {
      if (tokenClassAt(tokens, m.index) !== 'p') continue;
      const start = m.index + m[0].length;
      let i = start, depth = 0;
      for (; i < text.length; i++) {
        const ch = text[i];
        if (ch === '(') depth++;
        else if (ch === ')') depth--;
        else if (depth <= 0 && (ch === ';' || ch === '}')) break;
      }
      let v = text.slice(start, i).replace(/\s*!important\s*$/i, '').replace(/\s+$/, '');
      if (v) out.push({ from: start, to: start + v.length, text: v, prop: m[1] });
    }
  } else {
    const re = new RegExp(`(?<![\\w$-])["']?(${jsKeys})["']?\\s*[:=]\\s*(["'\`])([^"'\`\\n]+)\\2`, 'g');
    for (let m; (m = re.exec(text)); ) {
      const from = m.index + m[0].length - 1 - m[3].length;
      out.push({ from, to: from + m[3].length, text: m[3], prop: m[1] });
    }
  }
  return out;
}

/** A CSS length "12px" / "0" / "1.5rem". */
function parseLen(s: string): { n: number, u: string, d: number } | null {
  const m = /^(-?(?:\d+\.?\d*|\.\d+))(px|%|r?em|em|pt|vw|vh|vmin|vmax|ch|ex)?$/.exec(s);
  return m ? { n: Number(m[1]), u: m[2] ?? '', d: decimalsOf(m[1]) } : null;
}
const fmtLen = (l: Len) => (l.n === 0 && !l.u ? '0' : formatNumber(l.n, Math.max(l.d ?? 0, 2)) + (l.u || (l.n === 0 ? '' : 'px')));

/** A small text button. */
function button(ui: UiKit, text: string, onClick: () => void, title?: string) {
  const b = ui.el('button', 'ce-vchip', [text]) as HTMLButtonElement;
  b.type = 'button';
  if (title) { b.title = title; b.setAttribute('aria-label', title); }
  b.addEventListener('click', onClick);
  return b;
}
/** A plain text input. */
function textInput(ui: UiKit, value: string, label: string, onInput: (v: string) => void) {
  const i = ui.el('input', 'ce-vnum') as HTMLInputElement;
  i.type = 'text'; i.value = value; i.spellcheck = false; i.setAttribute('aria-label', label);
  i.addEventListener('input', () => onInput(i.value));
  return i;
}
/** Copies text; shows feedback on the button. */
function copy(b: HTMLButtonElement, text: string, done: string) {
  try {
    navigator.clipboard?.writeText(text).then(() => { const t = b.textContent; b.textContent = done; setTimeout(() => { b.textContent = t; }, 900); }, () => {});
  } catch { /* clipboard unavailable */ }
}
/** Rows of "label: value". */
function table(ui: UiKit, rows: [string, string][]) {
  const g = ui.el('div', '');
  g.style.cssText = 'display:grid;grid-template-columns:auto 1fr;gap:2px 10px;font-size:12px';
  for (const [k, v] of rows) {
    const a = ui.el('span', 'ce-vlabel', [k]), b = ui.el('span', '', [v]);
    b.style.fontFamily = 'Consolas,monospace';
    g.append(a, b);
  }
  return g;
}
/** Whole-string content of each string token. */
function stringContents(text: string, tokens: Token[]) {
  const out: { from: number, to: number, text: string }[] = [];
  for (const t of tokens) {
    if (t.c !== 's') continue;
    const q = text[t.from];
    if (!(q === '"' || q === "'" || q === '`') || text[t.to - 1] !== q || t.to - t.from < 3) continue;
    out.push({ from: t.from + 1, to: t.to - 1, text: text.slice(t.from + 1, t.to - 1) });
  }
  return out;
}

/* ---------------------------------------------------------------- percent */

const pctRe = /(?<![\w.%-])(-?\d+(?:\.\d+)?)(\s?)%(?![\w%])/g;
registerValueType<PercentValue>({
  name: 'percent', label: 'percent', priority: 2, tokens: ['s', 'c', 'n'],
  find: (text, tokens, lang) => (text.includes('%') ? matchAll<PercentValue>(pctRe, text, (m) => {
    const c = tokenClassAt(tokens, m.index);
    if (lang === 'css' ? (c !== 'n' && c !== 's') || m[2] : c !== 's' && c !== 'c') return null;
    return { n: Number(m[1]), decimals: decimalsOf(m[1]), sep: m[2] };
  }) : []),
  format: (v) => formatNumber(v.n, v.decimals) + v.sep + '%',
  scrub: (v, steps, fine) => ({ ...v, n: +(v.n + steps * (fine || v.decimals ? 10 ** -Math.max(1, v.decimals) : 1)).toFixed(Math.max(v.decimals, fine ? 1 : 0)), decimals: Math.max(v.decimals, fine ? 1 : 0) }),
  editor(ctx) {
    const { ui } = ctx;
    let v = { ...ctx.value };
    const svg = ui.svg('svg', { viewBox: '0 0 120 120', width: '120', height: '120', class: 'ce-vsvg' });
    const ring = ui.svg('circle', { cx: '60', cy: '60', r: '50', fill: 'none', stroke: 'currentColor', 'stroke-opacity': '.15', 'stroke-width': '12' });
    const arc = ui.svg('circle', { cx: '60', cy: '60', r: '50', fill: 'none', stroke: 'var(--ce-accent,#2563eb)', 'stroke-width': '12', 'stroke-linecap': 'round', transform: 'rotate(-90 60 60)', 'stroke-dasharray': '0 1000' });
    const label = ui.svg('text', { x: '60', y: '66', 'text-anchor': 'middle', 'font-size': '20', 'font-weight': '600', fill: 'currentColor' });
    svg.append(ring, arc, label);
    const C = 2 * Math.PI * 50;
    const hi = Math.max(100, Math.ceil(v.n / 100) * 100), lo = Math.min(0, v.n);
    const slider = ui.slider({ min: lo, max: hi, step: v.decimals ? 10 ** -v.decimals : 1, value: v.n, label: ctx.phrases.value ?? 'Value', onInput: (n) => set({ ...v, n }, 'slider') });
    const num = ui.number({ value: formatNumber(v.n, v.decimals), step: 1, label: ctx.phrases.value ?? 'Value', onInput: (s) => { const n = Number(s.replace(',', '.')); if (isFinite(n)) set({ ...v, n, decimals: decimalsOf(s) }, 'num'); } });
    const draw = () => {
      const p = Math.max(0, Math.min(100, v.n));
      arc.setAttribute('stroke-dasharray', `${(C * p) / 100} ${C}`);
      label.textContent = formatNumber(v.n, v.decimals) + '%';
    };
    function set(nv: PercentValue, from: string) {
      v = nv; ctx.set(v); draw();
      if (from !== 'num') num.value = formatNumber(v.n, v.decimals);
      if (from !== 'slider') slider.value = String(v.n);
    }
    ctx.onPreview((val) => { if (val !== v) { v = val; draw(); num.value = formatNumber(v.n, v.decimals); slider.value = String(v.n); } });
    draw();
    const chips = ui.chips([0, 25, 50, 75, 100].map((n) => ({ text: n + '%', onPick: () => set({ ...v, n, decimals: 0 }, 'chip') })));
    return ui.el('div', '', [svg, ui.row(ctx.phrases.value ?? 'Value', num), slider, chips]);
  },
});

/* ------------------------------------------------------------ aspectRatio */

const KNOWN_RATIOS = new Set(['1:1', '4:3', '3:2', '16:9', '16:10', '21:9', '9:16', '3:4', '2:3', '5:4', '4:5', '32:9', '2:1', '1:2', '1.85:1', '2.39:1', '2.35:1', '9:19.5']);
const ratioRe = /(?<![\w.:/])(\d{1,2}(?:\.\d+)?)(\s?[:/]\s?)(\d{1,2}(?:\.\d+)?)(?![\w.:/])/g;
const cssRatioRe = /(\d+(?:\.\d+)?)(\s*\/\s*)(\d+(?:\.\d+)?)/g;
registerValueType<RatioValue>({
  name: 'aspectRatio', label: 'aspectRatio', priority: 4, tokens: ['s', 'n'],
  find(text, tokens, lang) {
    if (lang === 'css') {
      if (!text.includes('aspect-ratio')) return [];
      const out: Found<RatioValue>[] = [];
      for (const pv of propValues(text, tokens, lang, 'aspect-ratio', '')) {
        for (const f of matchAll<RatioValue>(cssRatioRe, pv.text, (m) => ({ w: Number(m[1]), h: Number(m[3]), sep: m[2] }))) out.push({ ...f, from: f.from + pv.from, to: f.to + pv.from });
      }
      return out;
    }
    if (!/\d[:/]|\d\s[:/]/.test(text)) return [];
    const context = /aspect|ratio|oran/i.test(text);
    return matchAll<RatioValue>(ratioRe, text, (m) => {
      if (tokenClassAt(tokens, m.index) !== 's') return null;
      const key = m[1] + ':' + m[3];
      if (!KNOWN_RATIOS.has(key)) return null;
      // "16:10" also reads as a time of day: only with "aspect"/"ratio" nearby.
      if (m[2].trim() === ':' && /^\d{1,2}:\d{2}$/.test(key) && Number(m[3]) < 60 && !context) return null;
      return { w: Number(m[1]), h: Number(m[3]), sep: m[2] };
    });
  },
  format: (v) => formatNumber(v.w, 3) + v.sep + formatNumber(v.h, 3),
  editor(ctx) {
    const { ui } = ctx;
    let v = { ...ctx.value };
    const box = ui.el('div', '');
    box.style.cssText = 'height:110px;display:flex;align-items:center;justify-content:center';
    const rect = ui.el('div', '');
    rect.style.cssText = 'border-radius:6px;background:var(--ce-accent,#2563eb);opacity:.85;color:#fff;display:flex;align-items:center;justify-content:center;font:600 12px Consolas,monospace;transition:width .15s,height .15s';
    box.append(rect);
    const draw = () => {
      const r = v.w / v.h || 1, W = 180, H = 100;
      const w = r > W / H ? W : H * r, h = r > W / H ? W / r : H;
      rect.style.width = w + 'px'; rect.style.height = h + 'px';
      rect.textContent = ctx.text;
    };
    const set = (nv: RatioValue) => { v = nv; ctx.set(v); w.value = formatNumber(v.w, 3); h.value = formatNumber(v.h, 3); draw(); };
    const w = ui.number({ value: formatNumber(v.w, 3), label: T(ctx, 'vx_width'), onInput: (s) => { const n = Number(s.replace(',', '.')); if (n > 0) { v = { ...v, w: n }; ctx.set(v); draw(); } } });
    const h = ui.number({ value: formatNumber(v.h, 3), label: T(ctx, 'vx_height'), onInput: (s) => { const n = Number(s.replace(',', '.')); if (n > 0) { v = { ...v, h: n }; ctx.set(v); draw(); } } });
    const presets = ui.chips(['1:1', '4:3', '3:2', '16:9', '21:9', '9:16', '4:5'].map((k) => {
      const [a, b] = k.split(':').map(Number);
      return { text: k, onPick: () => set({ ...v, w: a, h: b }) };
    }));
    const swap = button(ui, '⇄', () => set({ ...v, w: v.h, h: v.w }), T(ctx, 'vx_swap'));
    draw();
    return ui.el('div', '', [box, ui.row(T(ctx, 'vx_width'), w), ui.row(T(ctx, 'vx_height'), h), ui.el('div', 'ce-vrow', [swap]), presets]);
  },
});

/* --------------------------------------------------------------- gradient */

const gradStartRe = /(?<![\w-])(repeating-)?(linear|radial)-gradient\(/g;
const HEAD_RE = /^(?:to\s|-?[\d.]+(?:deg|turn|rad|grad)$|circle|ellipse|closest-|farthest-|at\s)/;
const POS_RE = /^-?(?:\d+\.?\d*|\.\d+)(%|px|r?em)?$/;
export function parseGradientArgs(inner: string): GradientHead | null {
  const args = splitTop(inner, ',');
  if (args.some((a) => !a)) return null;
  let head = '';
  if (HEAD_RE.test(args[0])) head = args.shift() as string;
  const stops: GradientStop[] = [];
  for (const a of args) {
    const parts = splitTop(a, ' ');
    const pos: string[] = [];
    while (parts.length && POS_RE.test(parts[parts.length - 1]) && pos.length < 2) pos.unshift(parts.pop() as string);
    const color = parts.join(' ');
    const p = pos[0] ? /^(-?[\d.]+)(.*)$/.exec(pos[0]) : null;
    stops.push({ color, pos: p ? Number(p[1]) : null, unit: p ? p[2] || '%' : '%', pos2: pos[1] ?? '' });
  }
  if (stops.filter((s) => s.color).length < 2) return null;
  return { head, stops };
}
function gradientCss(v: GradientValue) {
  const stops = v.stops.map((s) => [s.color, s.pos !== null ? formatNumber(s.pos, 2) + s.unit : '', s.pos2].filter(Boolean).join(' '));
  return `${v.repeating ? 'repeating-' : ''}${v.kind}-gradient(${[v.head, ...stops].filter(Boolean).join(', ')})`;
}
/** Positions in % for drawing (missing ones spread evenly). */
function stopPercents(stops: GradientStop[]) {
  const p: (number | null)[] = stops.map((s) => (s.pos !== null && s.unit === '%' ? s.pos : null));
  if (p[0] === null) p[0] = 0;
  if (p[p.length - 1] === null) p[p.length - 1] = 100;
  for (let i = 1; i < p.length; i++) {
    if (p[i] !== null) continue;
    let j = i; while (p[j] === null) j++;
    const a = p[i - 1] as number, b = p[j] as number;
    for (let k = i; k < j; k++) p[k] = a + ((b - a) * (k - i + 1)) / (j - i + 1);
  }
  return p as number[];
}
const DIRS: Record<string, number> = { 'to top': 0, 'to top right': 45, 'to right': 90, 'to bottom right': 135, 'to bottom': 180, 'to bottom left': 225, 'to left': 270, 'to top left': 315 };

registerValueType<GradientValue>({
  name: 'gradient', label: 'gradient', priority: 12, tokens: ['f', 's'],
  find(text, tokens, lang) {
    if (!text.includes('-gradient(')) return [];
    const out: Found<GradientValue>[] = [];
    gradStartRe.lastIndex = 0;
    for (let m; (m = gradStartRe.exec(text)); ) {
      const c = tokenClassAt(tokens, m.index);
      if (lang === 'css' ? c !== 'f' && c !== '' : c !== 's') continue;
      let i = m.index + m[0].length, depth = 1;
      for (; i < text.length && depth; i++) { if (text[i] === '(') depth++; else if (text[i] === ')') depth--; }
      if (depth) continue;
      const inner = text.slice(m.index + m[0].length, i - 1);
      const parsed = parseGradientArgs(inner);
      if (!parsed) continue;
      out.push({ from: m.index, to: i, text: text.slice(m.index, i), value: { repeating: !!m[1], kind: m[2], ...parsed } });
    }
    return out;
  },
  format: (v) => gradientCss(v),
  inline: (v) => ({ cls: 'ce-vicon', width: 18, icon: gradientCss({ ...v, kind: 'linear', head: 'to right' }) }),
  editor(ctx) {
    const { ui } = ctx;
    let v = structuredClone(ctx.value);
    let sel = 0;
    const preview = ui.el('div', 'ce-vswatch');
    preview.style.height = '56px';
    const bar = ui.el('div', '');
    bar.style.cssText = 'position:relative;height:22px;border-radius:6px;margin:6px 8px 14px;cursor:copy;box-shadow:inset 0 0 0 1px rgba(0,0,0,.12)';
    const out = ui.el('div', 'ce-vpath');
    const picker = ui.el('input', '') as HTMLInputElement;
    picker.type = 'color';
    picker.style.cssText = 'width:44px;height:28px;border:0;padding:0;background:none;cursor:pointer';
    picker.setAttribute('aria-label', T(ctx, 'vx_stopColor'));
    const apply = () => { ctx.set(structuredClone(v)); draw(); };
    const head = ui.el('div', '');
    if (v.kind === 'linear') {
      const deg0 = /^-?[\d.]+deg$/.test(v.head) ? parseFloat(v.head) : v.head in DIRS ? DIRS[v.head] : v.head ? null : 180;
      if (deg0 !== null) {
        const s = ui.slider({ min: 0, max: 360, step: 1, value: deg0, label: T(ctx, 'vx_angle'), onInput: (n) => { v.head = n === 180 && !ctx.value.head ? '' : n + 'deg'; apply(); } });
        head.append(ui.row(T(ctx, 'vx_angle'), s));
      }
    } else {
      head.append(ui.row(T(ctx, 'vx_direction'), textInput(ui, v.head, T(ctx, 'vx_direction'), (s) => { v.head = s.trim(); apply(); })));
    }
    picker.addEventListener('input', () => {
      const st = v.stops[sel];
      if (!st) return;
      const c = parseColor(picker.value), old = parseColor(st.color);
      if (!c) return;
      st.color = formatColor([c[0], c[1], c[2], old ? old[3] : 1], 'hex');
      apply();
    });
    const remove = button(ui, '−', () => { if (v.stops.length > 2) { v.stops.splice(sel, 1); sel = Math.max(0, sel - 1); apply(); } }, T(ctx, 'vx_removeStop'));
    const add = button(ui, '+', () => addAt(50), T(ctx, 'vx_addStop'));
    function addAt(pct: number) {
      const p = stopPercents(v.stops);
      let i = p.findIndex((x) => x > pct);
      if (i < 0) i = v.stops.length;
      v.stops.splice(i, 0, { color: v.stops[Math.max(0, Math.min(sel, v.stops.length - 1))].color, pos: Math.round(pct), unit: '%', pos2: '' });
      sel = i;
      apply();
    }
    bar.addEventListener('pointerdown', (e) => {
      if (e.target !== bar) return;
      const r = bar.getBoundingClientRect();
      addAt(Math.max(0, Math.min(100, ((e.clientX - r.left) / r.width) * 100)));
    });
    function draw() {
      const css = gradientCss(v);
      preview.style.setProperty('--c', 'transparent');
      preview.style.background = css + ',repeating-conic-gradient(#ccc 0 25%,#fff 0 50%) 0 0/10px 10px';
      bar.style.background = gradientCss({ ...v, kind: 'linear', repeating: false, head: 'to right' });
      out.textContent = css;
      const p = stopPercents(v.stops);
      bar.replaceChildren();
      v.stops.forEach((st, i) => {
        if (!st.color) return; // a colour hint, not a stop
        const h = ui.el('div', '');
        h.tabIndex = 0;
        h.setAttribute('role', 'slider');
        h.setAttribute('aria-valuenow', String(Math.round(p[i])));
        h.setAttribute('aria-label', st.color);
        h.style.cssText = `position:absolute;top:-4px;left:calc(${p[i]}% - 7px);width:14px;height:30px;border-radius:5px;cursor:ew-resize;background:${st.color};` +
          `box-shadow:0 0 0 2px ${i === sel ? 'var(--ce-accent,#2563eb)' : '#fff'},0 1px 4px rgba(0,0,0,.4)`;
        h.addEventListener('pointerdown', (e) => {
          e.stopPropagation();
          sel = i;
          const c = parseColor(st.color);
          if (c) picker.value = formatColor([c[0], c[1], c[2], 1], 'hex');
          try { bar.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ }
          bar.onpointermove = (ev) => {
            const r = bar.getBoundingClientRect();
            st.pos = Math.round(Math.max(0, Math.min(100, ((ev.clientX - r.left) / r.width) * 100)));
            st.unit = '%';
            apply();
          };
          bar.onpointerup = () => { bar.onpointermove = null; draw(); };
          draw();
        });
        h.addEventListener('keydown', (e) => {
          const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
          if (e.key === 'Delete' && v.stops.length > 2) { e.preventDefault(); sel = i; remove.click(); return; }
          if (!d) return;
          e.preventDefault();
          st.pos = Math.max(0, Math.min(100, Math.round(p[i]) + d * (e.shiftKey ? 10 : 1))); st.unit = '%'; sel = i;
          apply();
        });
        bar.append(h);
      });
    }
    const c0 = parseColor(v.stops[0]?.color ?? '#000');
    if (c0) picker.value = formatColor([c0[0], c0[1], c0[2], 1], 'hex');
    draw();
    return ui.el('div', '', [preview, bar, head, ui.row(T(ctx, 'vx_stopColor'), ui.el('div', 'ce-vrow', [picker, add, remove])), out]);
  },
});

/* ----------------------------------------------------------------- shadow */

export function parseShadows(s: string, text: boolean): ShadowValue | null {
  if (/^(none|inherit|initial|unset|revert)$/i.test(s.trim()) || /var\(/.test(s)) return null;
  const shadows: Shadow[] = [];
  for (const one of splitTop(s, ',')) {
    const parts = splitTop(one, ' ');
    let inset = false, color = '', colorFirst = false;
    const lens: { n: number, u: string, d: number }[] = [];
    for (const p of parts) {
      if (p === 'inset' && !text) { inset = true; continue; }
      const l = parseLen(p);
      if (l && l.u !== '%') { lens.push(l); continue; }
      if (color) return null;
      color = p; colorFirst = lens.length === 0;
    }
    if (lens.length < 2 || lens.length > (text ? 3 : 4)) return null;
    shadows.push({ inset, x: lens[0], y: lens[1], blur: lens[2] ?? null, spread: lens[3] ?? null, color, colorFirst });
  }
  return shadows.length ? { shadows, text } : null;
}
function shadowCss(v: ShadowValue) {
  return v.shadows.map((s) => {
    const lens: Len[] = [s.x, s.y];
    if (s.blur || s.spread) lens.push(s.blur ?? { n: 0, u: '' });
    if (s.spread) lens.push(s.spread);
    return [s.inset ? 'inset' : '', s.colorFirst ? s.color : '', ...lens.map(fmtLen), s.colorFirst ? '' : s.color].filter(Boolean).join(' ');
  }).join(', ');
}
registerValueType<ShadowValue>({
  name: 'shadow', label: 'shadow', priority: 12, tokens: ['n', '', 'f', 's', 'k'],
  find(text, tokens, lang) {
    if (!/shadow/i.test(text)) return [];
    return propValues(text, tokens, lang, 'box-shadow|text-shadow', 'boxShadow|textShadow|box-shadow|text-shadow').map((pv) => {
      const value = parseShadows(pv.text, /text/i.test(pv.prop));
      return value ? { from: pv.from, to: pv.to, text: pv.text, value } : null;
    }).filter((x) => x !== null);
  },
  format: (v) => shadowCss(v),
  editor(ctx) {
    const { ui } = ctx;
    const v = structuredClone(ctx.value);
    let idx = 0;
    const box = ui.el('div', '');
    box.style.cssText = 'height:96px;display:flex;align-items:center;justify-content:center;border-radius:8px;background:var(--ce-panel-hover,rgba(0,0,0,.04))';
    const sample = ui.el('div', '', [v.text ? 'Aa' : '']);
    sample.style.cssText = v.text ? 'font:700 44px system-ui,sans-serif' : 'width:64px;height:48px;border-radius:8px;background:var(--ce-bg,#fff)';
    box.append(sample);
    const out = ui.el('div', 'ce-vpath');
    const controls = ui.el('div', '');
    const apply = () => {
      ctx.set(structuredClone(v));
      const css = shadowCss(v);
      if (v.text) sample.style.textShadow = css; else sample.style.boxShadow = css;
      out.textContent = css;
    };
    const build = () => {
      const s = v.shadows[idx];
      const len = (key: 'x' | 'y' | 'blur' | 'spread', label: string, min: number, max: number) => {
        const cur = s[key] ?? { n: 0, u: 'px', d: 0 };
        const span = Math.max(max, Math.abs(cur.n) * 2);
        const sl = ui.slider({ min: min < 0 ? -span : 0, max: span, step: cur.u === 'px' || !cur.u ? 1 : 0.05, value: cur.n, label, onInput: (n) => {
          s[key] = { n, u: cur.u || 'px', d: cur.d ?? 0 };
          if (key === 'spread' && s.blur === null) s.blur = { n: 0, u: '' };
          apply();
        } });
        return ui.row(label, sl);
      };
      const rows: HTMLElement[] = [len('x', T(ctx, 'vx_x'), -50, 50), len('y', T(ctx, 'vx_y'), -50, 50), len('blur', T(ctx, 'vx_blur'), 0, 60)];
      if (!v.text) rows.push(len('spread', T(ctx, 'vx_spread'), -30, 30));
      const rgba = parseColor(s.color || 'currentColor') ?? [0, 0, 0, 1];
      const picker = ui.el('input', '') as HTMLInputElement;
      picker.type = 'color';
      picker.value = formatColor([rgba[0], rgba[1], rgba[2], 1], 'hex');
      picker.style.cssText = 'width:44px;height:28px;border:0;padding:0;background:none;cursor:pointer';
      picker.setAttribute('aria-label', ctx.phrases.color ?? 'Colour');
      const fmt = /^rgb/.test(s.color) ? 'rgb' : /^hsl/.test(s.color) ? 'hsl' : 'hex';
      const setColor = () => { s.color = formatColor(rgba, fmt); if (!s.colorFirst && !s.color) s.colorFirst = false; apply(); };
      picker.addEventListener('input', () => { const c = parseColor(picker.value); if (c) { rgba[0] = c[0]; rgba[1] = c[1]; rgba[2] = c[2]; setColor(); } });
      const alpha = ui.slider({ min: 0, max: 1, step: 0.01, value: rgba[3], label: ctx.phrases.opacity ?? 'Opacity', onInput: (a) => { rgba[3] = a; setColor(); } });
      rows.push(ui.row(ctx.phrases.color ?? 'Colour', picker), ui.row(ctx.phrases.opacity ?? 'Opacity', alpha));
      if (!v.text) rows.push(ui.segmented({ options: [{ value: 'out', label: T(ctx, 'vx_outset') }, { value: 'in', label: T(ctx, 'vx_inset') }], value: s.inset ? 'in' : 'out', label: T(ctx, 'vx_inset'), onChange: (x) => { s.inset = x === 'in'; apply(); } }));
      controls.replaceChildren(...rows);
    };
    const parts: HTMLElement[] = [box];
    if (v.shadows.length > 1) {
      parts.push(ui.segmented({ options: v.shadows.map((_, i) => ({ value: String(i), label: `${T(ctx, 'vx_shadowN')} ${i + 1}` })), value: '0', onChange: (x) => { idx = Number(x); build(); } }));
    }
    build();
    apply();
    parts.push(controls, out);
    return ui.el('div', '', parts);
  },
});

/* ----------------------------------------------------------- borderRadius */

export function parseRadius(s: string): RadiusValue | null {
  if (s.includes('/')) return null;
  const parts = splitTop(s.trim(), ' ').map(parseLen);
  if (!parts.length || parts.length > 4 || parts.some((p) => !p || p.n < 0)) return null;
  const p = parts as { n: number, u: string, d: number }[];
  const [a, b = a, c = a, d = b] = p;
  return { corners: [a, b, c, d].map((x) => ({ ...x })) };
}
function radiusCss(v: RadiusValue) {
  const s = v.corners.map(fmtLen);
  if (s.every((x) => x === s[0])) return s[0];
  if (s[0] === s[2] && s[1] === s[3]) return `${s[0]} ${s[1]}`;
  if (s[1] === s[3]) return `${s[0]} ${s[1]} ${s[2]}`;
  return s.join(' ');
}
registerValueType<RadiusValue>({
  name: 'borderRadius', label: 'borderRadius', priority: 12, tokens: ['n', 's'],
  find(text, tokens, lang) {
    if (!/radius/i.test(text)) return [];
    return propValues(text, tokens, lang, 'border-radius', 'borderRadius|border-radius').map((pv) => {
      const value = parseRadius(pv.text);
      return value ? { from: pv.from, to: pv.to, text: pv.text, value } : null;
    }).filter((x) => x !== null);
  },
  format: (v) => radiusCss(v),
  scrub: (v, steps) => ({ corners: v.corners.map((c) => ({ ...c, u: c.u || (c.n + steps ? 'px' : ''), n: Math.max(0, +(c.n + steps * (c.u === 'px' || !c.u || c.u === '%' ? 1 : 0.05)).toFixed(2)) })) }),
  editor(ctx) {
    const { ui } = ctx;
    const v = structuredClone(ctx.value);
    let linked = v.corners.every((c) => fmtLen(c) === fmtLen(v.corners[0]));
    const sq = ui.el('div', '');
    sq.style.cssText = 'width:110px;height:110px;margin:4px auto;background:var(--ce-accent,#2563eb);opacity:.85;transition:border-radius .1s';
    const out = ui.el('div', 'ce-vbig');
    out.style.fontSize = '14px';
    const controls = ui.el('div', '');
    const apply = () => { ctx.set(structuredClone(v)); sq.style.borderRadius = radiusCss(v); out.textContent = radiusCss(v); };
    const max = (c: Len) => (c.u === '%' ? 50 : c.u === 'rem' || c.u === 'em' ? 4 : Math.max(60, c.n * 2));
    const build = () => {
      const names = linked ? [T(ctx, 'vx_all')] : ['vx_tl', 'vx_tr', 'vx_br', 'vx_bl'].map((k) => T(ctx, k));
      controls.replaceChildren(...names.map((name, i) => {
        const c = v.corners[i];
        return ui.row(name, ui.slider({ min: 0, max: max(c), step: c.u === 'rem' || c.u === 'em' ? 0.05 : 1, value: c.n, label: name, onInput: (n) => {
          const u = c.u || 'px';
          if (linked) for (const k of v.corners) { k.n = n; k.u = u; k.d = c.d; } else { c.n = n; c.u = u; }
          apply();
        } }));
      }));
    };
    const link = ui.segmented({ options: [{ value: 'y', label: T(ctx, 'vx_linked') }, { value: 'n', label: T(ctx, 'vx_separate') }], value: linked ? 'y' : 'n', label: T(ctx, 'vx_linked'), onChange: (x) => { linked = x === 'y'; build(); } });
    build();
    apply();
    return ui.el('div', '', [sq, out, link, controls]);
  },
});

/* ------------------------------------------------- fontWeight, fontFamily */

const WEIGHT_WORDS: Record<string, number> = { normal: 400, bold: 700 };
const WEIGHT_NAMES: [number, string][] = [[100, 'Thin'], [200, 'ExtraLight'], [300, 'Light'], [400, 'Regular'], [500, 'Medium'], [600, 'SemiBold'], [700, 'Bold'], [800, 'ExtraBold'], [900, 'Black']];
const jsWeightRe = /(?<![\w$-])["']?(?:fontWeight|font-weight)["']?\s*[:=]\s*(["']?)(\d{3}|bold|normal)\1(?![\w])/g;
registerValueType<WeightValue>({
  name: 'fontWeight', label: 'fontWeight', priority: 4, tokens: ['n', '', 's', 'k'],
  find(text, tokens, lang) {
    if (!/weight/i.test(text)) return [];
    const parse = (s: string): WeightValue | null => {
      const w = WEIGHT_WORDS[s] ?? Number(s);
      return w >= 1 && w <= 1000 ? { w, keyword: s in WEIGHT_WORDS ? s : null } : null;
    };
    if (lang === 'css') {
      return propValues(text, tokens, lang, 'font-weight', '').map((pv) => {
        const value = /^(\d{1,4}|bold|normal)$/.test(pv.text) ? parse(pv.text) : null;
        return value ? { from: pv.from, to: pv.to, text: pv.text, value } : null;
      }).filter((x) => x !== null);
    }
    const out: Found<WeightValue>[] = [];
    jsWeightRe.lastIndex = 0;
    for (let m; (m = jsWeightRe.exec(text)); ) {
      const value = parse(m[2]);
      if (!value) continue;
      const from = m.index + m[0].length - m[1].length - m[2].length;
      out.push({ from, to: from + m[2].length, text: m[2], value });
    }
    return out;
  },
  format: (v) => (v.keyword && WEIGHT_WORDS[v.keyword] === v.w ? v.keyword : String(v.w)),
  scrub: (v, steps) => ({ w: Math.max(100, Math.min(900, Math.round(v.w / 100) * 100 + steps * 100)), keyword: null }),
  editor(ctx) {
    const { ui } = ctx;
    let v = { ...ctx.value };
    const big = ui.el('div', '', ['Aa']);
    big.style.cssText = 'font:48px/1.1 system-ui,-apple-system,"Segoe UI",sans-serif;text-align:center';
    const line = ui.el('div', 'ce-vhint', [T(ctx, 'vx_sample')]);
    line.style.fontSize = '13px';
    const out = ui.el('div', 'ce-vbig');
    const draw = () => { big.style.fontWeight = String(v.w); line.style.fontWeight = String(v.w); out.textContent = ctx.text + ' · ' + (WEIGHT_NAMES.find((x) => x[0] === v.w)?.[1] ?? ''); };
    const set = (nv: WeightValue, from: string) => { v = nv; ctx.set(v); draw(); if (from !== 'slider') slider.value = String(v.w); };
    const slider = ui.slider({ min: 100, max: 900, step: 100, value: v.w, label: T(ctx, 'vx_weight'), onInput: (w) => set({ w, keyword: null }, 'slider') });
    const chips = ui.chips(WEIGHT_NAMES.map(([w, n]) => ({ text: `${w}`, title: String(n), onPick: () => set({ w, keyword: null }, 'chip') })));
    ctx.onPreview((val) => { if (val !== v) { v = val; draw(); slider.value = String(v.w); } });
    draw();
    return ui.el('div', '', [big, line, out, slider, chips]);
  },
});

const GENERIC_FONTS = new Set(['serif', 'sans-serif', 'monospace', 'cursive', 'fantasy', 'system-ui', 'ui-serif', 'ui-sans-serif', 'ui-monospace', 'ui-rounded', 'emoji', 'math', 'fangsong', '-apple-system', 'blinkmacsystemfont', 'inherit', 'initial', 'unset']);
/** Family names of a font-family list (quotes removed). */
export function fontFamilies(s: string) {
  return splitTop(s, ',').map((f) => f.trim().replace(/^["']|["']$/g, '').trim()).filter(Boolean);
}
export const isGenericFont = (name: string) => GENERIC_FONTS.has(name.toLowerCase());
// `font: italic 600 16px/1.4 "Inter", sans-serif` → the family part after the size.
const fontShorthandRe = /(?:^|\s)(?:[\d.]+(?:px|em|rem|pt|%|vw|vh)|small|medium|large|x-large|smaller|larger)(?:\/\S+)?\s+(\S.*)$/;
registerValueType<FamilyValue>({
  name: 'fontFamily', label: 'fontFamily', priority: 4, tokens: ['s', '', 'k'],
  find(text, tokens, lang) {
    if (!/font/i.test(text)) return [];
    const out: Found<FamilyValue>[] = [];
    const keys = lang === 'css' ? 'font-family|font' : 'fontFamily|font-family|font|fontFace|fontName|typeface';
    for (const pv of propValues(text, tokens, lang, keys, keys)) {
      if (/var\(/.test(pv.text)) continue;
      let from = pv.from, value = pv.text;
      if (pv.prop === 'font') {
        const m = fontShorthandRe.exec(pv.text);
        if (!m) continue;
        value = m[1];
        from = pv.from + pv.text.length - m[1].length;
      }
      const families = fontFamilies(value);
      // Plain words only: "Inter", "Fira Code", sans-serif (no code-like text).
      if (!families.length || families.some((f) => !/^[\p{L}\d][\p{L}\d .'_-]{0,60}$/u.test(f))) continue;
      out.push({ from, to: from + value.length, text: value, value: { families } });
    }
    return out;
  },
  format: (v, prev) => prev.text,
  hover(ctx) {
    const { ui } = ctx;
    const sampleText = isTr(ctx) ? 'Hızlı kahverengi tilki tembel köpeğin üstünden atlar · ĞÜŞİÖÇ ğüşıöç · 0123456789'
      : 'The quick brown fox jumps over the lazy dog · ĞÜŞİÖÇ ğüşıöç · 0123456789';
    const fams = ctx.value.families;
    const generic = fams.find(isGenericFont);
    const rows = fams.slice(0, 6).map((name) => {
      const css = isGenericFont(name) ? name : `"${name.replace(/"/g, '')}"${generic ? ', ' + generic : ''}`;
      const status = ui.el('span', 'ce-vhint');
      const head = ui.el('div', 'ce-vrow', [ui.el('b', '', [name]), status]);
      head.style.justifyContent = 'space-between';
      const sample = ui.el('div', '', [sampleText]);
      sample.style.cssText = 'font-size:16px;line-height:1.35;overflow-wrap:anywhere';
      const weights = ui.el('div', '', [300, 400, 600, 700].map((w) => {
        const e = ui.el('span', '', [`${w} Aa`]);
        e.style.fontWeight = String(w);
        return e;
      }));
      weights.style.cssText = 'display:flex;gap:10px;font-size:15px';
      const setFont = () => { try { sample.style.fontFamily = css; weights.style.fontFamily = css; } catch { /* invalid name */ } };
      setFont();
      const box = ui.el('div', '', [head, sample, weights]);
      box.style.cssText = 'display:flex;flex-direction:column;gap:3px;padding:6px 0;border-top:1px solid var(--ce-panel-border,rgba(0,0,0,.08))';
      if (isGenericFont(name)) { status.textContent = T(ctx, 'vx_fontGeneric'); return box; }
      if (fontInstalled(name)) { status.textContent = T(ctx, 'vx_fontLocal'); return box; }
      if (!ctx.editor?.options?.previewRemote) { status.textContent = T(ctx, 'vx_fontMissing'); return box; }
      status.textContent = '…';
      loadGoogleFont(name).then((ok) => {
        status.textContent = T(ctx, ok ? 'vx_fontGoogle' : 'vx_fontMissing');
        setFont();
        ctx.reposition();
      });
      return box;
    });
    const parts = [...rows];
    if (generic) parts.push(ui.el('div', 'ce-vhint', [`${T(ctx, 'vx_fontFallback')}: ${generic}`]));
    if (fams.length > 6) parts.push(ui.el('div', 'ce-vhint', ['+' + (fams.length - 6)]));
    const root = ui.el('div', '', parts);
    root.style.maxWidth = '320px';
    return root;
  },
});

/** Is a font family installed locally? Canvas widths differ from the fallback when it is. */
function fontInstalled(name: string) {
  try {
    const c = document.createElement('canvas').getContext('2d');
    if (!c) return false;
    const probe = 'mmmmmmmmmmlli WwQq@#ĞŞİ 0123456789';
    const q = `"${name.replace(/"/g, '')}"`;
    for (const base of ['monospace', 'serif', 'sans-serif']) {
      c.font = `32px ${base}`;
      const w0 = c.measureText(probe).width;
      c.font = `32px ${q}, ${base}`;
      if (Math.abs(c.measureText(probe).width - w0) > 0.1) return true;
    }
  } catch { /* no canvas */ }
  return false;
}
const googleFonts = new Map<string, Promise<boolean>>();
/** Loads a family from Google Fonts once (only called when previewRemote is on). */
function loadGoogleFont(name: string): Promise<boolean> {
  let p = googleFonts.get(name);
  if (p) return p;
  p = new Promise<boolean>((resolve) => {
    try {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(name).replace(/%20/g, '+')}:wght@300;400;600;700&display=swap`;
      document.head.append(link);
      const timer = setTimeout(() => resolve(false), 3000);
      const done = (ok: boolean) => { clearTimeout(timer); resolve(ok); };
      link.addEventListener('error', () => done(false));
      link.addEventListener('load', () => {
        document.fonts.load(`400 16px "${name.replace(/"/g, '')}"`).then((faces) => done(faces.length > 0), () => done(false));
      });
    } catch { resolve(false); }
  });
  googleFonts.set(name, p);
  return p;
}

/* ----------------------------------------------------------- gridTemplate */

/** Approximate number of tracks (repeat expanded; auto-fill counts as 4). */
export function countTracks(tracks: string[]) {
  let n = 0;
  for (const t of tracks) {
    if (t.startsWith('[')) continue;
    const m = /^repeat\(\s*(\d+|auto-fill|auto-fit)\s*,(.*)\)$/.exec(t);
    if (m) n += (/^\d+$/.test(m[1]) ? Number(m[1]) : 4) * Math.max(1, splitTop(m[2].trim(), ' ').filter((x) => !x.startsWith('[')).length);
    else n++;
  }
  return n;
}
registerValueType<GridValue>({
  name: 'gridTemplate', label: 'gridTemplate', priority: 12, tokens: ['n', '', 'f', 's'],
  find(text, tokens, lang) {
    if (!/grid-?template-?(columns|rows)/i.test(text)) return [];
    return propValues(text, tokens, lang, 'grid-template-columns|grid-template-rows', 'gridTemplateColumns|gridTemplateRows|grid-template-columns|grid-template-rows').map((pv) => {
      if (/^(none|subgrid|masonry|inherit|initial|unset)$/.test(pv.text) || /^var\(/.test(pv.text)) return null;
      const tracks = splitTop(pv.text, ' ');
      return tracks.length ? { from: pv.from, to: pv.to, text: pv.text, value: { tracks, axis: /rows/i.test(pv.prop) ? 'rows' : 'columns' } } : null;
    }).filter((x) => x !== null);
  },
  format: (v) => v.tracks.join(' '),
  editor(ctx) {
    const { ui } = ctx;
    const v = structuredClone(ctx.value);
    const grid = ui.el('div', '');
    const cols = v.axis === 'columns';
    grid.style.cssText = `display:grid;gap:4px;padding:4px;border-radius:8px;background:var(--ce-panel-hover,rgba(0,0,0,.05));${cols ? 'grid-auto-rows:26px' : 'height:120px;grid-auto-flow:column;grid-auto-columns:1fr'}`;
    const list = ui.el('div', '');
    list.style.cssText = 'display:flex;flex-direction:column;gap:4px;max-height:170px;overflow:auto';
    const apply = () => {
      ctx.set(structuredClone(v));
      try { if (cols) grid.style.gridTemplateColumns = v.tracks.join(' '); else grid.style.gridTemplateRows = v.tracks.join(' '); } catch { /* invalid */ }
      const n = Math.min(24, countTracks(v.tracks));
      grid.replaceChildren(...Array.from({ length: n }, (_, i) => {
        const c = ui.el('div', '', [String(i + 1)]);
        c.style.cssText = 'min-width:0;border-radius:4px;background:var(--ce-accent,#2563eb);opacity:.75;color:#fff;font:11px Consolas,monospace;display:flex;align-items:center;justify-content:center;overflow:hidden';
        return c;
      }));
    };
    const build = () => {
      list.replaceChildren(...v.tracks.map((t, i) => {
        const inp = textInput(ui, t, `${T(ctx, 'vx_tracks')} ${i + 1}`, (s) => { if (s.trim()) { v.tracks[i] = s.trim(); apply(); } });
        inp.style.flex = '1';
        const rm = button(ui, '×', () => { if (v.tracks.length > 1) { v.tracks.splice(i, 1); build(); apply(); } }, T(ctx, 'vx_remove'));
        return ui.el('div', 'ce-vrow', [inp, rm]);
      }));
    };
    const add = ui.chips(['1fr', 'auto', '200px', 'minmax(0, 1fr)', 'repeat(3, 1fr)'].map((t) => ({ text: '+ ' + t, title: T(ctx, 'vx_addTrack'), onPick: () => { v.tracks.push(t); build(); apply(); } })));
    build();
    apply();
    return ui.el('div', '', [grid, ui.el('div', 'ce-vlabel', [T(ctx, 'vx_tracks')]), list, add]);
  },
});

/* ---------------------------------------------------------------- svgPath */

const pathAttrRe = /(?<![\w-])(?:d\s*[=:]\s*|path\(\s*)(["'`])([Mm][MmZzLlHhVvCcSsQqTtAa\d\s,.eE+-]*)\1/g;
const PATH_ARGS: Record<string, number> = { m: 2, l: 2, t: 2, h: 1, v: 1, c: 6, s: 4, q: 4, a: 7, z: 0 };
/**
 * A draggable point of a path: absolute position, the indexes of its x and y numbers in the number
 * list (-1 when the command has none, as H and V), whether it is a control point, and the point it
 * pulls from (drawn as a handle line)
 */
export type PathPoint = { x: number, y: number, ix: number, iy: number, ctrl: boolean, from?: { x: number, y: number } };
/**
 * The numbers of a path (with their places in the text) and its points, in absolute coordinates.
 */
export function pathPoints(d: string): { nums: { v: number, from: number, to: number }[], points: PathPoint[] } {
  const nums: { v: number, from: number, to: number }[] = [];
  const points: PathPoint[] = [];
  const re = /[A-Za-z]|[+-]?(?:\d*\.\d+|\d+\.?)(?:[eE][+-]?\d+)?/g;
  const cmds: { cmd: string, args: number[] }[] = [];
  for (let m; (m = re.exec(d)); ) {
    if (/[A-Za-z]/.test(m[0])) { cmds.push({ cmd: m[0], args: [] }); continue; }
    nums.push({ v: Number(m[0]), from: m.index, to: m.index + m[0].length });
    cmds[cmds.length - 1]?.args.push(nums.length - 1);
  }
  let x = 0, y = 0, sx = 0, sy = 0;
  for (const { cmd, args } of cmds) {
    const lower = cmd.toLowerCase(), rel = cmd !== cmd.toUpperCase(), n = PATH_ARGS[lower];
    if (n === undefined) break;
    if (!n) { x = sx; y = sy; continue; }
    for (let k = 0; k + n <= args.length; k += n) {
      const a = args.slice(k, k + n), v = (i: number) => nums[a[i]].v;
      const X = (i: number) => (rel ? x : 0) + v(i), Y = (i: number) => (rel ? y : 0) + v(i);
      const start = { x, y };
      // Implicit repeats of M are lines; the first pair of M opens a subpath.
      if (lower === 'h') { x = X(0); points.push({ x, y, ix: a[0], iy: -1, ctrl: false }); continue; }
      if (lower === 'v') { y = Y(0); points.push({ x, y, ix: -1, iy: a[0], ctrl: false }); continue; }
      const pairs = lower === 'c' ? [0, 2, 4] : lower === 's' || lower === 'q' ? [0, 2] : lower === 'a' ? [5] : [0];
      const end = pairs[pairs.length - 1];
      for (const p of pairs) {
        const ctrl = p !== end;
        // A cubic's first control point pulls from the start, the others from the end.
        const from = ctrl ? (p === 0 && lower === 'c' ? start : { x: X(end), y: Y(end + 1) }) : undefined;
        points.push({ x: X(p), y: Y(p + 1), ix: a[p], iy: a[p + 1], ctrl, from });
      }
      x = X(end); y = Y(end + 1);
      if (lower === 'm' && k === 0) { sx = x; sy = y; }
    }
  }
  return { nums, points };
}
/**
 * The path with one point moved by (dx, dy): its own numbers change (relative or absolute alike,
 * a move is the same difference), written with as many decimals as the path already uses.
 */
export function movePathPoint(d: string, p: PathPoint, dx: number, dy: number) {
  const { nums } = pathPoints(d);
  const dec = Math.min(3, Math.max(0, ...nums.map((n) => decimalsOf(d.slice(n.from, n.to)))));
  const edits: [number, number][] = [];
  if (p.ix >= 0) edits.push([p.ix, nums[p.ix].v + dx]);
  if (p.iy >= 0) edits.push([p.iy, nums[p.iy].v + dy]);
  edits.sort((a, b) => nums[b[0]].from - nums[a[0]].from);
  let out = d;
  for (const [i, val] of edits) {
    let s = String(+val.toFixed(dec));
    // "10-5": the minus kept the numbers apart; a number that turns positive needs a space there.
    if (s[0] !== '-' && /[\d.]/.test(out[nums[i].from - 1] ?? '')) s = ' ' + s;
    out = out.slice(0, nums[i].from) + s + out.slice(nums[i].to);
  }
  return out;
}
registerValueType<PathValue>({
  name: 'svgPath', label: 'svgPath', priority: 8, tokens: ['s'],
  find(text) {
    if (!/[Mm]\s*-?[\d.]/.test(text)) return [];
    const out: Found<PathValue>[] = [];
    pathAttrRe.lastIndex = 0;
    for (let m; (m = pathAttrRe.exec(text)); ) {
      const d = m[2];
      if ((d.match(/-?[\d.]+/g) ?? []).length < 2) continue;
      const from = m.index + m[0].length - 1 - d.length;
      out.push({ from, to: from + d.length, text: d, value: { d } });
    }
    return out;
  },
  format: (v) => v.d,
  hover(ctx) {
    const { ui } = ctx;
    const d = ctx.value.d;
    const svg = ui.svg('svg', { width: '160', height: '160', viewBox: '0 0 100 100' }) as SVGSVGElement;
    svg.style.cssText = 'display:block;margin:0 auto;border-radius:8px;background:repeating-conic-gradient(rgba(128,128,128,.12) 0 25%,transparent 0 50%) 0 0/16px 16px';
    const path = ui.svg('path', { d, fill: 'var(--ce-accent,#2563eb)', 'fill-opacity': '.25', stroke: 'var(--ce-accent,#2563eb)', 'stroke-width': '1', 'vector-effect': 'non-scaling-stroke' }) as SVGPathElement;
    svg.append(path);
    const cmds = (d.match(/[A-Za-z]/g) ?? []).length;
    const meta = ui.el('div', 'ce-vhint', [`${cmds} ${T(ctx, 'vx_commands')}`]);
    // Fit the path once it is in the document (getBBox needs layout).
    requestAnimationFrame(() => {
      try {
        const b = path.getBBox(), pad = Math.max(b.width, b.height) * 0.08 || 1;
        const size = Math.max(b.width, b.height) + pad * 2;
        svg.setAttribute('viewBox', `${b.x - pad - (size - b.width - pad * 2) / 2} ${b.y - pad - (size - b.height - pad * 2) / 2} ${size} ${size}`);
        meta.textContent = `${cmds} ${T(ctx, 'vx_commands')} · ${formatNumber(b.width, 1)}×${formatNumber(b.height, 1)} · ${T(ctx, 'vx_length')} ${formatNumber(path.getTotalLength(), 1)}`;
        ctx.reposition();
      } catch { /* detached or invalid path */ }
    });
    return ui.el('div', '', [svg, meta]);
  },
  editor(ctx) {
    const { ui } = ctx;
    let d = ctx.value.d;
    const S = 220;
    const svg = ui.svg('svg', { width: String(S), height: String(S), class: 'ce-vsvg' }) as SVGSVGElement;
    svg.style.cssText += ';border-radius:8px;background:repeating-conic-gradient(rgba(128,128,128,.12) 0 25%,transparent 0 50%) 0 0/16px 16px';
    const path = ui.svg('path', { fill: 'var(--ce-accent,#2563eb)', 'fill-opacity': '.18', stroke: 'var(--ce-accent,#2563eb)', 'stroke-width': '1.5', 'vector-effect': 'non-scaling-stroke' });
    const layer = ui.svg('g', {});
    svg.append(path, layer);
    // The view is fitted once, to the points as they open: it does not jump while dragging.
    const pts0 = pathPoints(d).points;
    const xs = pts0.map((p) => p.x), ys = pts0.map((p) => p.y);
    const minX = Math.min(...xs), minY = Math.min(...ys), w = Math.max(...xs) - minX || 1, h = Math.max(...ys) - minY || 1;
    const size = Math.max(w, h) * 1.25, vx = minX - (size - w) / 2, vy = minY - (size - h) / 2;
    svg.setAttribute('viewBox', `${vx} ${vy} ${size} ${size}`);
    const unit = size / S; // user units per pixel
    const out = ui.el('div', 'ce-vpath', [d]);
    const draw = () => {
      path.setAttribute('d', d);
      out.textContent = d;
      layer.replaceChildren();
      pathPoints(d).points.forEach((p, i) => {
        if (p.from) layer.append(ui.svg('line', { x1: String(p.from.x), y1: String(p.from.y), x2: String(p.x), y2: String(p.y), stroke: 'currentColor', 'stroke-opacity': '.4', 'vector-effect': 'non-scaling-stroke' }));
        const c = ui.svg(p.ctrl ? 'rect' : 'circle', p.ctrl
          ? { x: String(p.x - 4 * unit), y: String(p.y - 4 * unit), width: String(8 * unit), height: String(8 * unit), fill: '#ec4899' }
          : { cx: String(p.x), cy: String(p.y), r: String(5 * unit), fill: '#fff', stroke: 'var(--ce-accent,#2563eb)', 'stroke-width': '2', 'vector-effect': 'non-scaling-stroke' });
        (c as SVGElement).style.cursor = 'grab';
        c.setAttribute('data-i', String(i));
        layer.append(c);
      });
    };
    svg.addEventListener('pointerdown', (e) => {
      const i = Number((e.target as Element).getAttribute?.('data-i'));
      if (!Number.isInteger(i)) return;
      e.preventDefault();
      try { svg.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ }
      const base = d, p = pathPoints(base).points[i], x0 = e.clientX, y0 = e.clientY;
      const k = size / svg.getBoundingClientRect().width;
      svg.onpointermove = (ev) => { d = movePathPoint(base, p, (ev.clientX - x0) * k, (ev.clientY - y0) * k); ctx.set({ d }); draw(); };
      svg.onpointerup = () => { svg.onpointermove = null; };
    });
    draw();
    return ui.el('div', '', [svg, out, ui.el('div', 'ce-vhint', [T(ctx, 'vx_dragPoints')])]);
  },
});

/* ------------------------------------------------------------------ regex */

let regexSample = '';
registerValueType<RegexValue>({
  name: 'regex', label: 'regex', priority: 5, tokens: ['r'],
  find(text, tokens) {
    const out: Found<RegexValue>[] = [];
    for (const t of tokens) {
      if (t.c !== 'r') continue;
      const s = text.slice(t.from, t.to);
      const m = /^\/((?:\\.|\[(?:\\.|[^\]])*\]|[^/\\])+)\/([a-z]*)$/s.exec(s);
      if (m) out.push({ from: t.from, to: t.to, text: s, value: { source: m[1], flags: m[2] } });
    }
    return out;
  },
  format: (v) => `/${v.source}/${v.flags}`,
  editor(ctx) {
    const { ui } = ctx;
    const v = { ...ctx.value };
    const src = textInput(ui, v.source, T(ctx, 'vx_pattern'), (s) => { if (s) { v.source = s; apply(); } });
    src.style.width = '100%';
    const flagsBox = ui.el('div', 'ce-vseg');
    const sample = ui.el('textarea', 'ce-vnum') as HTMLTextAreaElement;
    sample.value = regexSample;
    sample.rows = 3;
    sample.spellcheck = false;
    sample.placeholder = T(ctx, 'vx_testText');
    sample.setAttribute('aria-label', T(ctx, 'vx_testText'));
    sample.style.cssText = 'width:100%;box-sizing:border-box;resize:vertical;font:12px Consolas,monospace';
    // Enter inside the test area is a newline, not "apply".
    sample.addEventListener('keydown', (e) => { if (e.key === 'Enter') e.stopPropagation(); });
    sample.addEventListener('input', () => { regexSample = sample.value; test(); });
    const view = ui.el('div', 'ce-vpath');
    view.style.cssText = 'white-space:pre-wrap;max-height:110px;overflow:auto;font:12px Consolas,monospace';
    const groups = ui.el('div', 'ce-vhint');
    const status = ui.el('div', 'ce-vhint');
    const drawFlags = () => {
      flagsBox.replaceChildren(...'gimsuyd'.split('').map((f) => {
        const b = ui.el('button', '', [f]) as HTMLButtonElement;
        b.type = 'button';
        b.setAttribute('role', 'switch');
        b.setAttribute('aria-checked', String(v.flags.includes(f)));
        b.addEventListener('click', () => {
          v.flags = v.flags.includes(f) ? v.flags.replace(f, '') : [...v.flags + f].sort((a, c) => 'dgimsuvy'.indexOf(a) - 'dgimsuvy'.indexOf(c)).join('');
          drawFlags(); apply();
        });
        return b;
      }));
    };
    function test() {
      let re: RegExp;
      try { re = new RegExp(v.source, v.flags.includes('g') ? v.flags : v.flags + 'g'); status.textContent = ''; } catch (e) {
        status.textContent = T(ctx, 'vx_invalid') + ': ' + (e as Error).message;
        view.textContent = sample.value; groups.textContent = '';
        return;
      }
      const s = sample.value;
      view.replaceChildren();
      groups.replaceChildren();
      let last = 0, count = 0;
      for (const m of s.matchAll(re)) {
        if (count >= 200) break;
        const i = m.index ?? 0;
        view.append(s.slice(last, i));
        const mark = ui.el('mark', '', [m[0] || '∅']);
        mark.style.cssText = 'background:color-mix(in srgb,var(--ce-accent,#2563eb) 30%,transparent);color:inherit;border-radius:3px';
        view.append(mark);
        last = i + m[0].length;
        if (count < 4 && m.length > 1) {
          const names = m.groups ? Object.keys(m.groups) : [];
          groups.append(ui.el('div', '', [`#${count + 1}: ` + m.slice(1).map((g, k) => `${names[k] ?? T(ctx, 'vx_group') + ' ' + (k + 1)}=${g === undefined ? '—' : JSON.stringify(g)}`).join(', ')]));
        }
        count++;
        if (!m[0] && !v.flags.includes('g')) break;
      }
      view.append(s.slice(last));
      if (s) status.textContent = count ? `${count} ${T(ctx, 'vx_matches')}` : T(ctx, 'vx_noMatch');
    }
    function apply() { ctx.set({ ...v }); test(); }
    drawFlags();
    test();
    return ui.el('div', '', [src, ui.row(T(ctx, 'vx_flags'), flagsBox), sample, view, groups, status]);
  },
});

/* ------------------------------------------------------------------- cron */

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const DAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
const CRON_FIELDS: CronField[] = [
  { key: 'second', min: 0, max: 59 }, { key: 'minute', min: 0, max: 59 }, { key: 'hour', min: 0, max: 23 },
  { key: 'dom', min: 1, max: 31 }, { key: 'month', min: 1, max: 12, names: MONTHS, base: 1 }, { key: 'dow', min: 0, max: 7, names: DAYS, base: 0 },
];
const CRON_MACROS: Record<string, string> = { '@yearly': '0 0 1 1 *', '@annually': '0 0 1 1 *', '@monthly': '0 0 1 * *', '@weekly': '0 0 * * 0', '@daily': '0 0 * * *', '@midnight': '0 0 * * *', '@hourly': '0 * * * *' };

function cronField(s: string, f: CronField): Set<number> | null {
  const set = new Set<number>();
  const num = (x: string) => {
    if (/^\d+$/.test(x)) return Number(x);
    const i = f.names ? f.names.indexOf(x.toUpperCase()) : -1;
    return i >= 0 ? i + (f.base as number) : NaN;
  };
  for (const part of s.split(',')) {
    const m = /^(\*|\?|[0-9A-Za-z]+(?:-[0-9A-Za-z]+)?)(?:\/(\d+))?$/.exec(part);
    if (!m) return null;
    let a = f.min, b = f.max;
    if (m[1] !== '*' && m[1] !== '?') {
      const [x, y] = m[1].split('-');
      a = num(x); b = y !== undefined ? num(y) : m[2] ? f.max : a;
    }
    const step = m[2] ? Number(m[2]) : 1;
    if (!(a >= f.min && b <= f.max && a <= b && step >= 1)) return null;
    for (let i = a; i <= b; i += step) set.add(f.key === 'dow' && i === 7 ? 0 : i);
  }
  return set;
}
/** Parses a 5- or 6-field cron expression (or @daily…). */
export function parseCron(s: string) {
  const text = CRON_MACROS[s] ?? s;
  if (!/^\S+(?: \S+){4,5}$/.test(text)) return null;
  const fields = text.split(' ');
  const specs = fields.length === 6 ? CRON_FIELDS : CRON_FIELDS.slice(1);
  if (!fields.every((x, i) => (specs[i].names ? /^[\d*?,/A-Za-z-]+$/ : /^[\d*?,/-]+$/).test(x))) return null;
  const sets = fields.map((x, i) => cronField(x, specs[i]));
  if (sets.some((x) => !x)) return null;
  return { fields, sets: sets as Set<number>[], seconds: fields.length === 6 };
}
export function nextCronRuns(fields: string[], from: Date, n: number): Date[] {
  const c = parseCron(fields.join(' '));
  if (!c) return [];
  const [sec, min, hour, dom, mon, dow] = c.seconds ? c.sets : [new Set([0]), ...c.sets];
  const f = c.seconds ? fields : ['0', ...fields];
  const anyDom = /^[*?]$/.test(f[3]), anyDow = /^[*?]$/.test(f[5]);
  const dayOk = (d: Date) => {
    const a = dom.has(d.getDate()), b = dow.has(d.getDay());
    return anyDom && anyDow ? true : anyDom ? b : anyDow ? a : a || b;
  };
  const out: Date[] = [];
  let d = new Date(from.getTime());
  d.setMilliseconds(0);
  if (c.seconds) d.setSeconds(d.getSeconds() + 1); else { d.setSeconds(0); d.setMinutes(d.getMinutes() + 1); }
  for (let guard = 0; out.length < n && guard < 200000; guard++) {
    const Y = d.getFullYear(), M = d.getMonth(), D = d.getDate(), h = d.getHours(), m = d.getMinutes();
    if (Y > from.getFullYear() + 8) break;
    if (!mon.has(M + 1)) { d = new Date(Y, M + 1, 1); continue; }
    if (!dayOk(d)) { d = new Date(Y, M, D + 1); continue; }
    if (!hour.has(h)) { d = new Date(Y, M, D, h + 1); continue; }
    if (!min.has(m)) { d = new Date(Y, M, D, h, m + 1); continue; }
    if (!sec.has(d.getSeconds())) { d = new Date(Y, M, D, h, m, d.getSeconds() + 1); continue; }
    out.push(new Date(d.getTime()));
    d = c.seconds ? new Date(Y, M, D, h, m, d.getSeconds() + 1) : new Date(Y, M, D, h, m + 1);
  }
  return out;
}
const CRON_WORDS = {
  en: { months: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], days: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] },
  tr: { months: ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'], days: ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'] },
};
/** Human-readable cron ("Every 5 minutes", "Pazartesi–Cuma günleri, saat 09:30"). locale: 'tr' or other. */
export function explainCron(fields: string[], locale: string) {
  const tr = locale === 'tr' || locale.startsWith('tr-');
  const W = tr ? CRON_WORDS.tr : CRON_WORDS.en;
  const f = fields.length === 6 ? fields : ['0', ...fields];
  const [S, Mi, H, Dm, Mo, Dw] = f;
  const any = (x: string) => x === '*' || x === '?';
  const single = (x: string) => /^\d+$/.test(x);
  const every = (x: string) => /^\*\/(\d+)$/.exec(x)?.[1];
  const list = (x: string, names: string[] | null, base: number) => x.split(',').map((p) => {
    const name = (s: string) => {
      if (!names) return s;
      const n = /^\d+$/.test(s) ? Number(s) : (base ? MONTHS : DAYS).indexOf(s.toUpperCase()) + base;
      return names[n - base] ?? s;
    };
    const m = /^(\*|[^/-]+)(?:-([^/]+))?(?:\/(\d+))?$/.exec(p);
    if (!m) return p;
    const range = m[1] === '*' ? '' : m[2] ? `${name(m[1])}–${name(m[2])}` : name(m[1]);
    if (m[3]) return tr ? `${range ? range + ' arası ' : ''}her ${m[3]}` : `every ${m[3]}${range ? ' from ' + range : ''}`;
    return range;
  }).join(', ');
  const pad = (x: string) => x.padStart(2, '0');
  // Time of day.
  let time: string;
  if (single(Mi) && single(H)) time = (tr ? 'saat ' : 'at ') + `${pad(H)}:${pad(Mi)}` + (single(S) && S !== '0' ? ':' + pad(S) : '');
  else if (any(Mi) && any(H)) time = tr ? 'her dakika' : 'every minute';
  else if (every(Mi) && any(H)) time = tr ? `her ${every(Mi)} dakikada bir` : `every ${every(Mi)} minutes`;
  else if (single(Mi) && any(H)) time = tr ? `her saatin ${Mi}. dakikasında` : `at minute ${Mi} of every hour`;
  else if (single(Mi) && every(H)) time = tr ? `her ${every(H)} saatte bir, ${Mi}. dakikada` : `at minute ${Mi} every ${every(H)} hours`;
  else {
    const hours = any(H) ? (tr ? 'her saat' : 'every hour') : (tr ? 'saat ' : 'hours ') + list(H, null, 0);
    time = tr ? `${hours}, ${any(Mi) ? 'her dakika' : list(Mi, null, 0) + '. dakikada'}` : `at ${any(Mi) ? 'every minute' : 'minute ' + list(Mi, null, 0)} past ${hours}`;
  }
  if (fields.length === 6 && S !== '0') {
    const sec = any(S) ? (tr ? 'her saniye' : 'every second') : every(S) ? (tr ? `her ${every(S)} saniyede bir` : `every ${every(S)} seconds`) : tr ? `${list(S, null, 0)}. saniyede` : `at second ${list(S, null, 0)}`;
    time = any(Mi) && any(H) && any(S) ? sec : `${sec}, ${time}`;
  }
  // Days and months.
  const quals: string[] = [];
  if (!any(Dm)) quals.push(tr ? `ayın ${list(Dm, null, 0)}. günü` : `on day ${list(Dm, null, 0)} of the month`);
  if (!any(Dw)) quals.push(tr ? `${list(Dw, W.days, 0)} günleri` : `on ${list(Dw, W.days, 0)}`);
  const dayText = quals.join(tr ? ' veya ' : ' or ');
  const monthText = any(Mo) ? '' : tr ? `${list(Mo, W.months, 1)} aylarında` : `in ${list(Mo, W.months, 1)}`;
  let s: string;
  if (tr) s = [monthText, dayText, time].filter(Boolean).join(', ');
  else s = [time, dayText, monthText].filter(Boolean).join(', ');
  return s.charAt(0).toLocaleUpperCase(tr ? 'tr' : 'en') + s.slice(1);
}

registerValueType<CronValue>({
  name: 'cron', label: 'cron', priority: 5, tokens: ['s'],
  find(text, tokens) {
    if (!text.includes('*') && !text.includes('@')) return [];
    const out: Found<CronValue>[] = [];
    for (const s of stringContents(text, tokens)) {
      if (!(s.text.includes('*') || s.text.includes('?') || s.text in CRON_MACROS)) continue;
      const c = parseCron(s.text);
      if (c) out.push({ ...s, value: { fields: c.fields, macro: s.text in CRON_MACROS ? s.text : null } });
    }
    return out;
  },
  format: (v) => v.macro ?? v.fields.join(' '),
  editor(ctx) {
    const { ui } = ctx;
    const tr = isTr(ctx);
    const v = { fields: [...ctx.value.fields], macro: ctx.value.macro };
    const keys = v.fields.length === 6 ? ['vx_second', 'vx_minute', 'vx_hour', 'vx_dom', 'vx_month', 'vx_dow'] : ['vx_minute', 'vx_hour', 'vx_dom', 'vx_month', 'vx_dow'];
    const out = ui.el('div', 'ce-vbig', [ctx.text]);
    out.style.fontSize = '16px';
    const human = ui.el('div', '');
    human.style.cssText = 'font-size:13px;font-weight:600';
    const runs = ui.el('div', 'ce-vhint');
    const err = ui.el('div', 'ce-vwarn');
    const inputs = keys.map((k, i) => {
      const inp = textInput(ui, v.fields[i], T(ctx, k), (s) => {
        const next = [...v.fields]; next[i] = s.trim() || '*';
        if (parseCron(next.join(' '))) { v.fields = next; v.macro = null; err.textContent = ''; apply(); } else err.textContent = T(ctx, 'vx_invalid') + ': ' + T(ctx, k);
      });
      inp.style.width = '100%';
      const cell = ui.el('label', '', [ui.el('div', 'ce-vlabel', [T(ctx, k)]), inp]);
      cell.style.cssText = 'display:flex;flex-direction:column;gap:2px;min-width:0';
      return { inp, cell };
    });
    const grid = ui.el('div', '', inputs.map((x) => x.cell));
    grid.style.cssText = `display:grid;grid-template-columns:repeat(${keys.length},1fr);gap:4px`;
    const fmt = new Intl.DateTimeFormat(tr ? 'tr-TR' : 'en-US', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', second: v.fields.length === 6 ? '2-digit' : undefined });
    function draw() {
      out.textContent = ctx.text;
      human.textContent = explainCron(v.fields, tr ? 'tr' : 'en');
      runs.replaceChildren(ui.el('div', 'ce-vlabel', [T(ctx, 'vx_nextRuns')]), ...nextCronRuns(v.fields, new Date(), 5).map((d) => ui.el('div', '', [fmt.format(d)])));
      v.fields.forEach((x, i) => { if (document.activeElement !== inputs[i].inp) inputs[i].inp.value = x; });
    }
    function apply() { ctx.set({ fields: [...v.fields], macro: v.macro }); draw(); }
    const presets = ui.chips(['* * * * *', '*/5 * * * *', '0 * * * *', '0 0 * * *', '0 9 * * 1-5', '0 0 * * 0', '0 0 1 * *'].map((p) => ({
      text: p, title: explainCron(p.split(' '), tr ? 'tr' : 'en'),
      onPick: () => { const f = p.split(' '); v.fields = v.fields.length === 6 ? ['0', ...f] : f; v.macro = null; err.textContent = ''; apply(); },
    })));
    draw();
    return ui.el('div', '', [out, human, grid, err, runs, presets]);
  },
});

/* -------------------------------------------------------- timezone, locale */

export function isTimeZone(z: string) {
  try { new Intl.DateTimeFormat('en-US', { timeZone: z }); return true; } catch { return false; }
}
/** UTC offset in minutes of a zone at a moment. */
export function zoneOffset(zone: string, at: Date) {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }).formatToParts(at);
  const g = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const local = Date.UTC(g('year'), g('month') - 1, g('day'), g('hour') % 24, g('minute'), g('second'));
  return Math.round((local - Math.floor(at.getTime() / 1000) * 1000) / 60000);
}
const tzRe = /(?<![\w/])(?:Africa|America|Antarctica|Arctic|Asia|Atlantic|Australia|Europe|Indian|Pacific|Etc)\/[A-Za-z0-9_+-]+(?:\/[A-Za-z_]+)?(?![\w/])/g;
registerValueType<ZoneValue>({
  name: 'timezone', label: 'timezone', priority: 5, tokens: ['s', 'c'],
  find: (text) => (text.includes('/') ? matchAll<ZoneValue>(tzRe, text, (m) => (isTimeZone(m[0]) ? { zone: m[0] } : null)) : []),
  format: (v, prev) => prev.text,
  hover(ctx) {
    const { ui } = ctx;
    const zone = ctx.value.zone, now = new Date(), loc = intlLocale(ctx);
    const time = ui.el('div', 'ce-vbig', [new Intl.DateTimeFormat(loc, { timeZone: zone, hour: '2-digit', minute: '2-digit' }).format(now)]);
    const date = ui.el('div', 'ce-vhint', [new Intl.DateTimeFormat(loc, { timeZone: zone, dateStyle: 'full' }).format(now)]);
    const off = zoneOffset(zone, now), mine = -now.getTimezoneOffset();
    const fmtOff = (m: number) => `UTC${m < 0 ? '−' : '+'}${Math.floor(Math.abs(m) / 60)}${Math.abs(m) % 60 ? ':' + String(Math.abs(m) % 60).padStart(2, '0') : ''}`;
    const diff = (off - mine) / 60;
    return ui.el('div', '', [ui.el('div', 'ce-vlabel', [zone.replace(/_/g, ' ')]), time, date,
      table(ui, [[T(ctx, 'vx_offset'), `${fmtOff(off)} (${diff >= 0 ? '+' : ''}${formatNumber(diff, 2)} h)`]])]);
  },
});

const REGION_CURRENCY: Record<string, string> = { TR: 'TRY', US: 'USD', GB: 'GBP', JP: 'JPY', IN: 'INR', RU: 'RUB', CN: 'CNY', BR: 'BRL', CA: 'CAD', AU: 'AUD', CH: 'CHF', SE: 'SEK', NO: 'NOK', DK: 'DKK', PL: 'PLN', KR: 'KRW', MX: 'MXN', SA: 'SAR', AE: 'AED', AZ: 'AZN', UA: 'UAH', ZA: 'ZAR' };
export function isLocaleTag(tag: string) {
  try {
    const t = tag.replace(/_/g, '-');
    Intl.getCanonicalLocales(t);
    const lang = t.split('-')[0];
    const name = new Intl.DisplayNames(['en'], { type: 'language' }).of(lang);
    return !!name && name !== lang;
  } catch { return false; }
}
const localeRe = /(?<![\w-])([a-z]{2,3})(?:[-_]([A-Z][a-z]{3}))?[-_]([A-Z]{2})(?![\w-])/g;
registerValueType<LocaleValue>({
  name: 'locale', label: 'locale', priority: 5, tokens: ['s'],
  find: (text) => matchAll<LocaleValue>(localeRe, text, (m) => (isLocaleTag(m[0]) ? { tag: m[0].replace(/_/g, '-'), region: m[3] } : null)),
  format: (v, prev) => prev.text,
  hover(ctx) {
    const { ui } = ctx;
    const tag = ctx.value.tag, ui2 = intlLocale(ctx);
    const rows: [string, string][] = [];
    try {
      const lang = new Intl.DisplayNames([ui2], { type: 'language' }).of(tag.split('-')[0]) ?? '';
      const reg = new Intl.DisplayNames([ui2], { type: 'region' }).of(ctx.value.region) ?? '';
      rows.push([T(ctx, 'vx_language'), lang], [T(ctx, 'vx_region'), reg]);
      const now = new Date();
      rows.push(['📅', new Intl.DateTimeFormat(tag, { dateStyle: 'full', timeStyle: 'short' }).format(now)]);
      rows.push(['#', new Intl.NumberFormat(tag).format(1234567.891)]);
      const cur = REGION_CURRENCY[ctx.value.region] ?? 'EUR';
      rows.push(['¤', new Intl.NumberFormat(tag, { style: 'currency', currency: cur }).format(1234.5)]);
      rows.push(['%', new Intl.NumberFormat(tag, { style: 'percent', maximumFractionDigits: 1 }).format(0.256)]);
      rows.push(['⏱', new Intl.RelativeTimeFormat(tag, { numeric: 'auto' }).format(3, 'day')]);
    } catch { /* unsupported in this browser */ }
    return ui.el('div', '', [ui.el('div', 'ce-vbig', [tag]), table(ui, rows)]);
  },
});

/* -------------------------------------------------------- frequency, tempo */

const NOTE_NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
/** Nearest note to a frequency (A4 = 440 Hz). */
export function freqToNote(hz: number) {
  const exact = 69 + 12 * Math.log2(hz / 440);
  const midi = Math.round(exact);
  return { midi, name: NOTE_NAMES[((midi % 12) + 12) % 12], octave: Math.floor(midi / 12) - 1, cents: Math.round((exact - midi) * 100) };
}
export const noteFreq = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

let audio: AudioContext | null = null;
function audioCtx() {
  try {
    const AC = window.AudioContext ?? window.webkitAudioContext;
    if (!audio && AC) audio = new AC();
    if (audio?.state === 'suspended') audio.resume();
    return audio;
  } catch { return null; }
}
/** A short tone that stops itself. */
function tone(hz: number, seconds: number, volume = 0.2) {
  const a = audioCtx();
  if (!a) return;
  const o = a.createOscillator(), g = a.createGain(), t = a.currentTime;
  o.type = 'sine';
  o.frequency.value = Math.max(20, Math.min(20000, hz));
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(volume, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + seconds + 0.02);
}

const hzRe = /(?<![\w.])(\d+(?:\.\d+)?)(\s?)(Hz|kHz)(?![\p{L}\p{N}_/])/gu;
registerValueType<FreqValue>({
  name: 'note', label: 'note', priority: 2, tokens: ['s', 'c'],
  find: (text) => (/Hz/.test(text) ? matchAll<FreqValue>(hzRe, text, (m) => {
    const n = Number(m[1]), hz = m[3] === 'kHz' ? n * 1000 : n;
    return hz >= 16 && hz <= 20000 ? { n, sep: m[2], unit: m[3], decimals: decimalsOf(m[1]) } : null;
  }) : []),
  format: (v) => formatNumber(v.n, v.decimals) + v.sep + v.unit,
  scrub: (v, steps, fine) => ({ ...v, n: Math.max(0, +(v.n + steps * (fine ? 0.1 : v.decimals ? 10 ** -v.decimals : 1)).toFixed(Math.max(v.decimals, fine ? 1 : 0))), decimals: Math.max(v.decimals, fine ? 1 : 0) }),
  editor(ctx) {
    const { ui } = ctx;
    let v = { ...ctx.value };
    const hz = () => (v.unit === 'kHz' ? v.n * 1000 : v.n);
    const out = ui.el('div', 'ce-vbig');
    const note = ui.el('div', '');
    note.style.cssText = 'text-align:center;font:600 28px system-ui,sans-serif';
    const cents = ui.el('div', 'ce-vhint');
    cents.style.textAlign = 'center';
    const num = ui.number({ value: formatNumber(v.n, v.decimals), step: 1, label: ctx.phrases.value ?? 'Value', onInput: (s) => { const n = Number(s.replace(',', '.')); if (n > 0) set({ ...v, n, decimals: decimalsOf(s) }, 'num'); } });
    const fromHz = (f: number) => {
      const n = v.unit === 'kHz' ? f / 1000 : f, d = Math.max(v.decimals, v.unit === 'kHz' ? 3 : 2);
      return { ...v, n: +n.toFixed(d), decimals: Number.isInteger(+n.toFixed(d)) ? 0 : d };
    };
    const draw = () => {
      out.textContent = ctx.text;
      const k = freqToNote(hz());
      note.textContent = `${k.name}${k.octave}`;
      cents.textContent = `${k.cents > 0 ? '+' : ''}${k.cents} ${T(ctx, 'vx_cents')} · MIDI ${k.midi}`;
    };
    function set(nv: FreqValue, from: string) { v = nv; ctx.set(v); draw(); if (from !== 'num') num.value = formatNumber(v.n, v.decimals); }
    ctx.onPreview((val) => { if (val !== v) { v = val; draw(); num.value = formatNumber(v.n, v.decimals); } });
    const play = button(ui, '▶ ' + T(ctx, 'vx_play'), () => tone(hz(), 0.8), T(ctx, 'vx_play'));
    const chips = ui.chips([
      { text: T(ctx, 'vx_snap'), onPick: () => set(fromHz(noteFreq(freqToNote(hz()).midi)), 'chip') },
      { text: '÷2 ' + T(ctx, 'vx_octaveDown'), onPick: () => set(fromHz(hz() / 2), 'chip') },
      { text: '×2 ' + T(ctx, 'vx_octaveUp'), onPick: () => set(fromHz(hz() * 2), 'chip') },
      { text: 'A4 440', onPick: () => set(fromHz(440), 'chip') },
    ]);
    draw();
    return ui.el('div', '', [note, cents, out, ui.row(ctx.phrases.value ?? 'Value', num), ui.el('div', 'ce-vrow', [play]), chips]);
  },
});

const bpmRe = /(?<![\w.])(\d{2,3}(?:\.\d+)?)(\s?)(bpm|BPM)(?![\w])/g;
registerValueType<FreqValue>({
  name: 'bpm', label: 'bpm', priority: 2, tokens: ['s', 'c'],
  find: (text) => (/bpm/i.test(text) ? matchAll<FreqValue>(bpmRe, text, (m) => {
    const n = Number(m[1]);
    return n >= 20 && n <= 400 ? { n, sep: m[2], unit: m[3], decimals: decimalsOf(m[1]) } : null;
  }) : []),
  format: (v) => formatNumber(v.n, v.decimals) + v.sep + v.unit,
  scrub: (v, steps) => ({ ...v, n: Math.max(20, Math.min(400, +(v.n + steps).toFixed(v.decimals))) }),
  editor(ctx) {
    const { ui } = ctx;
    let v = { ...ctx.value };
    const out = ui.el('div', 'ce-vbig');
    const dot = ui.el('div', '');
    dot.style.cssText = 'width:18px;height:18px;border-radius:50%;margin:0 auto;background:var(--ce-accent,#2563eb);opacity:.2;transition:opacity .08s';
    const slider = ui.slider({ min: 40, max: 240, step: 1, value: v.n, label: ctx.phrases.value ?? 'Value', onInput: (n) => set({ ...v, n, decimals: 0 }, 'slider') });
    function set(nv: FreqValue, from: string) { v = nv; ctx.set(v); out.textContent = ctx.text; if (from !== 'slider') slider.value = String(v.n); if (timer) { stop(); start(); } }
    let timer = 0, beat = 0;
    const tick = () => {
      if (!root.isConnected) { stop(); return; } // the popup closed
      tone(beat % 4 === 0 ? 1500 : 1000, 0.05, 0.25);
      beat++;
      dot.style.opacity = '1';
      setTimeout(() => { dot.style.opacity = '.2'; }, 90);
    };
    const start = () => { beat = 0; tick(); timer = window.setInterval(tick, 60000 / v.n); playBtn.textContent = '■ ' + T(ctx, 'vx_stop'); };
    const stop = () => { clearInterval(timer); timer = 0; playBtn.textContent = '▶ ' + T(ctx, 'vx_play'); };
    const playBtn = button(ui, '▶ ' + T(ctx, 'vx_play'), () => (timer ? stop() : start()), T(ctx, 'vx_play'));
    let taps: number[] = [];
    const tap = button(ui, '👆 ' + T(ctx, 'vx_tap'), () => {
      const now = performance.now();
      if (taps.length && now - taps[taps.length - 1] > 2000) taps = [];
      taps.push(now);
      taps = taps.slice(-5);
      if (taps.length < 2) return;
      const avg = (taps[taps.length - 1] - taps[0]) / (taps.length - 1);
      set({ ...v, n: Math.max(20, Math.min(400, Math.round(60000 / avg))), decimals: 0 }, 'tap');
    }, T(ctx, 'vx_tap'));
    out.textContent = ctx.text;
    const root = ui.el('div', '', [out, dot, slider, ui.el('div', 'ce-vrow', [playBtn, tap])]);
    return root;
  },
});

/* ---------------------------------------------------------------- unicode */

const CHAR_NAMES: Record<number, string> = {
  0x20: 'SPACE', 0xa0: 'NO-BREAK SPACE', 0xa9: 'COPYRIGHT SIGN', 0xae: 'REGISTERED SIGN', 0xb0: 'DEGREE SIGN', 0xb7: 'MIDDLE DOT',
  0x200b: 'ZERO WIDTH SPACE', 0x200c: 'ZERO WIDTH NON-JOINER', 0x200d: 'ZERO WIDTH JOINER', 0x2013: 'EN DASH', 0x2014: 'EM DASH',
  0x2018: 'LEFT SINGLE QUOTATION MARK', 0x2019: 'RIGHT SINGLE QUOTATION MARK', 0x201c: 'LEFT DOUBLE QUOTATION MARK', 0x201d: 'RIGHT DOUBLE QUOTATION MARK',
  0x2022: 'BULLET', 0x2026: 'HORIZONTAL ELLIPSIS', 0x20ac: 'EURO SIGN', 0x20ba: 'TURKISH LIRA SIGN', 0x2122: 'TRADE MARK SIGN',
  0x2190: 'LEFTWARDS ARROW', 0x2191: 'UPWARDS ARROW', 0x2192: 'RIGHTWARDS ARROW', 0x2193: 'DOWNWARDS ARROW', 0x2713: 'CHECK MARK',
  0x2715: 'MULTIPLICATION X', 0xfeff: 'ZERO WIDTH NO-BREAK SPACE (BOM)', 0xfffd: 'REPLACEMENT CHARACTER',
  0x11e: 'LATIN CAPITAL LETTER G WITH BREVE', 0x11f: 'LATIN SMALL LETTER G WITH BREVE', 0x130: 'LATIN CAPITAL LETTER I WITH DOT ABOVE',
  0x131: 'LATIN SMALL LETTER DOTLESS I', 0x15e: 'LATIN CAPITAL LETTER S WITH CEDILLA', 0x15f: 'LATIN SMALL LETTER S WITH CEDILLA',
  0xc7: 'LATIN CAPITAL LETTER C WITH CEDILLA', 0xe7: 'LATIN SMALL LETTER C WITH CEDILLA', 0xd6: 'LATIN CAPITAL LETTER O WITH DIAERESIS',
  0xf6: 'LATIN SMALL LETTER O WITH DIAERESIS', 0xdc: 'LATIN CAPITAL LETTER U WITH DIAERESIS', 0xfc: 'LATIN SMALL LETTER U WITH DIAERESIS',
  0xe9: 'LATIN SMALL LETTER E WITH ACUTE', 0x1f600: 'GRINNING FACE', 0x2764: 'HEAVY BLACK HEART',
};
const DIGIT_NAMES = ['ZERO', 'ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN', 'EIGHT', 'NINE'];
const CATEGORIES: [RegExp, string][] = [
  [/\p{Lu}/u, 'Letter, uppercase'], [/\p{Ll}/u, 'Letter, lowercase'], [/\p{L}/u, 'Letter'], [/\p{Nd}/u, 'Number, decimal digit'],
  [/\p{N}/u, 'Number'], [/\p{Extended_Pictographic}/u, 'Emoji / pictograph'], [/\p{Sc}/u, 'Symbol, currency'], [/\p{Sm}/u, 'Symbol, math'],
  [/\p{S}/u, 'Symbol'], [/\p{P}/u, 'Punctuation'], [/\p{Zs}/u, 'Separator, space'], [/\p{M}/u, 'Mark (combining)'], [/\p{Cf}/u, 'Format (invisible)'],
  [/\p{Cc}/u, 'Control'], [/\p{Co}/u, 'Private use'],
];
export function codePointInfo(cp: number) {
  const char = String.fromCodePoint(cp);
  const hex = 'U+' + cp.toString(16).toUpperCase().padStart(4, '0');
  let name = CHAR_NAMES[cp] || '';
  if (!name && cp >= 0x41 && cp <= 0x5a) name = 'LATIN CAPITAL LETTER ' + char;
  else if (!name && cp >= 0x61 && cp <= 0x7a) name = 'LATIN SMALL LETTER ' + char.toUpperCase();
  else if (!name && cp >= 0x30 && cp <= 0x39) name = 'DIGIT ' + DIGIT_NAMES[cp - 0x30];
  const category = CATEGORIES.find(([re]) => re.test(char))?.[1] ?? 'Other';
  const utf8 = [...new TextEncoder().encode(char)].map((b) => b.toString(16).toUpperCase().padStart(2, '0')).join(' ');
  return { char, hex, name: name || hex, category, utf8 };
}
const uniRe = /\\u([dD][89abAB][0-9a-fA-F]{2})\\u([dD][c-fC-F][0-9a-fA-F]{2})|\\u\{([0-9a-fA-F]{1,6})\}|\\u([0-9a-fA-F]{4})|&#[xX]([0-9a-fA-F]{1,6});|&#(\d{1,7});/g;
function uniCodePoint(m: RegExpExecArray) {
  if (m[1]) return 0x10000 + ((parseInt(m[1], 16) - 0xd800) << 10) + (parseInt(m[2], 16) - 0xdc00);
  return parseInt(m[3] ?? m[4] ?? m[5] ?? m[6], m[6] ? 10 : 16);
}
registerValueType<CodePointValue>({
  name: 'unicode', label: 'unicode', priority: 6, tokens: ['s', 'c', 'r'],
  find: (text) => (/\\u|&#/.test(text) ? matchAll<CodePointValue>(uniRe, text, (m) => {
    const cp = uniCodePoint(m);
    return cp >= 0 && cp <= 0x10ffff && !(cp >= 0xd800 && cp <= 0xdfff && !m[1]) ? { cp } : null;
  }) : []),
  format: (v, prev) => prev.text,
  hover(ctx) {
    const { ui } = ctx;
    const info = codePointInfo(ctx.value.cp);
    const big = ui.el('div', '', [/\p{Cc}|\p{Cf}|\p{Zs}/u.test(info.char) ? '⎵' : info.char]);
    big.style.cssText = 'font-size:52px;line-height:1.1;text-align:center;min-height:58px';
    const cp = info.hex.slice(2);
    const copyBtn: HTMLButtonElement = button(ui, '⧉ ' + T(ctx, 'vx_copy'), () => copy(copyBtn, info.char, T(ctx, 'vx_copied')));
    return ui.el('div', '', [big, ui.el('div', '', [info.name]), table(ui, [
      ['', info.hex], ['', info.category], ['UTF-8', info.utf8], ['JS', ctx.value.cp > 0xffff ? `\\u{${cp}}` : `\\u${cp.padStart(4, '0')}`], ['HTML', `&#x${cp};`],
    ]), ui.el('div', 'ce-vrow', [copyBtn])]);
  },
});

/* ------------------------------------------------- email, phone, IP, CIDR */

export function isValidEmail(s: string) {
  if (s.length > 254) return false;
  const at = s.lastIndexOf('@');
  const local = s.slice(0, at), domain = s.slice(at + 1);
  if (!local || local.length > 64 || /^\.|\.$|\.\./.test(local) || !/^[\w.+-]+$/.test(local)) return false;
  const labels = domain.split('.');
  return labels.length >= 2 && labels.every((l) => /^[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?$/i.test(l)) && /^[a-z]{2,}$/i.test(labels[labels.length - 1]);
}
const emailRe = /(?<![\w.+-])[\w.+-]+@[\w-]+(?:\.[\w-]+)+(?![\w@:/-])/g;
registerValueType<EmailValue>({
  name: 'email', label: 'email', priority: 14, tokens: ['s', 'c'],
  find: (text) => (text.includes('@') ? matchAll<EmailValue>(emailRe, text, (m) => ({ address: m[0].replace(/\.$/, '') })) : []),
  format: (v, prev) => prev.text,
  hover(ctx) {
    const { ui } = ctx;
    const a = ctx.value.address, ok = isValidEmail(a);
    const at = a.lastIndexOf('@');
    const parts: HTMLElement[] = [ui.el('div', 'ce-vbig', [a]), table(ui, [['@', a.slice(at + 1)], ['', a.slice(0, at)]])];
    parts[0].style.fontSize = '15px';
    parts.push(ui.el('div', ok ? 'ce-vhint' : 'ce-vwarn', [ok ? '✓ ' + T(ctx, 'vx_valid') : '✗ ' + T(ctx, 'vx_invalid')]));
    return ui.el('div', '', parts);
  },
  link: (v) => 'mailto:' + v.address,
});

/** Normalises a phone number towards E.164. defaultCountry: calling code without + (e.g. '90'). */
export function normalizePhone(s: string, defaultCountry = '90') {
  const digits = s.replace(/\D/g, '');
  if (s.trim().startsWith('+')) return { e164: '+' + digits, guess: false, digits: digits.length };
  if (digits.startsWith('00')) return { e164: '+' + digits.slice(2), guess: false, digits: digits.length - 2 };
  if (digits.startsWith('0')) return { e164: '+' + defaultCountry + digits.slice(1), guess: true, digits: digits.length - 1 };
  return { e164: '+' + defaultCountry + digits, guess: true, digits: digits.length };
}
const phoneRe = /(?<![\w+.\/-])(\+\d{1,3}[\s.-]?\(?\d{1,4}\)?(?:[\s.-]?\d{2,4}){2,4}|0\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{2}[\s.-]?\d{2})(?![\w.\/-]|[\s.-]\d)/g;
registerValueType<PhoneValue>({
  name: 'phone', label: 'phone', priority: 3, tokens: ['s', 'c'],
  find: (text) => (/[+0]\(?\d/.test(text) ? matchAll<PhoneValue>(phoneRe, text, (m) => {
    const n = m[0].replace(/\D/g, '').length;
    return n >= 10 && n <= 15 ? { raw: m[0] } : null;
  }) : []),
  format: (v, prev) => prev.text,
  hover(ctx) {
    const { ui } = ctx;
    const p = normalizePhone(ctx.value.raw, isTr(ctx) ? '90' : '1');
    const big = ui.el('div', 'ce-vbig', [p.e164]);
    return ui.el('div', '', [big, table(ui, [[p.guess ? T(ctx, 'vx_e164Guess') : 'E.164', p.e164], [T(ctx, 'vx_digits'), String(p.digits)]])]);
  },
  link: (v) => 'tel:' + v.raw.replace(/[^\d+]/g, ''),
});

/** Returns a 32-bit unsigned number. */
export function parseIPv4(s: string): number | null {
  const p = s.split('.');
  if (p.length !== 4 || p.some((x) => !/^\d{1,3}$/.test(x) || Number(x) > 255 || (x.length > 1 && x[0] === '0'))) return null;
  return p.reduce((a, x) => a * 256 + Number(x), 0);
}
export const ipv4ToString = (n: number) => [24, 16, 8, 0].map((s) => Math.floor(n / 2 ** s) % 256).join('.');
export function isIPv6(s: string) {
  if (!/^[0-9a-fA-F:]+$/.test(s) || /:::/.test(s)) return false;
  const halves = s.split('::');
  if (halves.length > 2) return false;
  const groups = halves.flatMap((h) => (h ? h.split(':') : []));
  if (groups.some((g) => !/^[0-9a-fA-F]{1,4}$/.test(g))) return false;
  return halves.length === 2 ? groups.length <= 7 : groups.length === 8;
}
function expandIPv6(s: string) {
  const [a, b] = s.split('::');
  const A = a ? a.split(':') : [], B = b !== undefined && b ? b.split(':') : [];
  const mid = b !== undefined ? Array(8 - A.length - B.length).fill('0') : [];
  return [...A, ...mid, ...B].map((g) => g.padStart(4, '0').toLowerCase()).join(':');
}
function ipv4Kind(n: number) {
  const a = Math.floor(n / 2 ** 24), b = Math.floor(n / 2 ** 16) % 256;
  if (a === 127) return 'vx_loopback';
  if (a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168)) return 'vx_private';
  if (a === 169 && b === 254) return 'vx_linkLocal';
  if (a >= 224 && a <= 239) return 'vx_multicast';
  return 'vx_public';
}
/** CIDR calculator. s is like "192.168.1.10/24". */
export function cidrInfo(s: string) {
  const [ip, bits] = s.split('/');
  const n = parseIPv4(ip), p = Number(bits);
  if (n === null || !/^\d{1,2}$/.test(bits) || p > 32) return null;
  const size = 2 ** (32 - p);
  const network = Math.floor(n / size) * size, broadcast = network + size - 1;
  const mask = 2 ** 32 - size;
  const hosts = p >= 31 ? size : size - 2;
  return {
    network: ipv4ToString(network), broadcast: ipv4ToString(broadcast), netmask: ipv4ToString(mask), prefix: p,
    first: ipv4ToString(p >= 31 ? network : network + 1), last: ipv4ToString(p >= 31 ? broadcast : broadcast - 1), hosts,
  };
}
const ipv4Re = /(?<![\w.:])(?:\d{1,3}\.){3}\d{1,3}(?![\w]|\.\d|\/\d)/g;
const ipv6Re = /(?<![\w:.])(?=[0-9a-fA-F:]*:[0-9a-fA-F:]*:)[0-9a-fA-F:]{3,39}(?![\w:.])/g;
registerValueType<IpValue>({
  name: 'ip', label: 'ip', priority: 4, tokens: ['s', 'c'],
  find(text) {
    const out: Found<IpValue>[] = /\d\.\d/.test(text) ? matchAll<IpValue>(ipv4Re, text, (m) => {
      const n = parseIPv4(m[0]);
      return n === null ? null : { v: 4, n };
    }) : [];
    if (text.includes('::') || /[0-9a-f]:[0-9a-f]+:[0-9a-f]+:[0-9a-f]+:[0-9a-f]+:/i.test(text)) {
      for (const f of matchAll<IpValue>(ipv6Re, text, (m) => (isIPv6(m[0]) && /[0-9a-fA-F]/.test(m[0]) ? { v: 6 } : null))) out.push(f);
    }
    return out;
  },
  format: (v, prev) => prev.text,
  hover(ctx) {
    const { ui } = ctx;
    const v = ctx.value;
    const rows: [string, string][] = v.v === 4 ? [['IPv4', T(ctx, ipv4Kind(v.n))], ['int', String(v.n)], ['hex', '0x' + v.n.toString(16).padStart(8, '0')]] : [['IPv6', expandIPv6(ctx.text)]];
    return ui.el('div', '', [ui.el('div', 'ce-vbig', [ctx.text]), table(ui, rows), ui.el('div', 'ce-vhint', ['✓ ' + T(ctx, 'vx_valid')])]);
  },
});
const cidrRe = /(?<![\w.:])(?:\d{1,3}\.){3}\d{1,3}\/\d{1,2}(?![\w.\/])/g;
registerValueType<CidrValue>({
  name: 'cidr', label: 'cidr', priority: 5, tokens: ['s', 'c'],
  find: (text) => (text.includes('/') ? matchAll<CidrValue>(cidrRe, text, (m) => (cidrInfo(m[0]) ? { cidr: m[0] } : null)) : []),
  format: (v, prev) => prev.text,
  hover(ctx) {
    const { ui } = ctx;
    const c = cidrInfo(ctx.value.cidr);
    if (!c) return ui.el('div', 'ce-vwarn', [T(ctx, 'vx_invalid')]);
    return ui.el('div', '', [ui.el('div', 'ce-vbig', [ctx.text]), table(ui, [
      [T(ctx, 'vx_network'), `${c.network}/${c.prefix}`], [T(ctx, 'vx_netmask'), c.netmask], [T(ctx, 'vx_broadcast'), c.broadcast],
      [T(ctx, 'vx_firstHost'), c.first], [T(ctx, 'vx_lastHost'), c.last], [T(ctx, 'vx_hosts'), c.hosts.toLocaleString(intlLocale(ctx))],
    ])]);
  },
});

/* --------------------------------------------------------------- contrast */

/** WCAG relative luminance of an sRGB colour (0..255). */
export function relativeLuminance(rgb: number[]) {
  const [r, g, b] = rgb.slice(0, 3).map((c) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
/** WCAG contrast ratio, 1..21. */
export function contrastRatio(a: number[], b: number[]) {
  const la = relativeLuminance(a), lb = relativeLuminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}
const FG_KEYS = /^(color|foreground|fg|textColor)$/i;
const contrastKeyRe = /(?<![\w$-])["']?(background-color|backgroundColor|background|bgColor|bg|color|foreground|fg|textColor)["']?\s*[:=]/g;
const gapRe = /^\s*(?:on|over|vs\.?|\/|\|)\s*$/i;
registerValueType<ContrastValue>({
  name: 'contrast', label: 'contrast', priority: 1, tokens: ['p', '', 's'],
  find(text, tokens, lang) {
    if (!/#|rgb|hsl|[a-z]{3}/i.test(text)) return [];
    const colors = findColors(text, tokens, lang);
    if (colors.length < 2) return [];
    const out: Found<ContrastValue>[] = [];
    // Keyed pair: color: X … background: Y on one line.
    const keys: { name: string, from: number, end: number }[] = [];
    contrastKeyRe.lastIndex = 0;
    for (let m; (m = contrastKeyRe.exec(text)); ) {
      const c = tokenClassAt(tokens, m.index);
      if (c === 'c' || (lang === 'css' && c !== 'p')) continue;
      keys.push({ name: m[1], from: m.index + (m[0].startsWith('"') || m[0].startsWith("'") ? 1 : 0), end: m.index + m[0].length });
    }
    let fg: string | null = null, bg: string | null = null, first: { name: string, from: number, end: number } | null = null;
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i], limit = keys[i + 1]?.from ?? text.length;
      const col = colors.find((c) => c.from >= k.end && c.from < limit);
      if (!col) continue;
      if (FG_KEYS.test(k.name)) fg ??= col.color; else bg ??= col.color;
      first ??= k;
    }
    if (fg && bg && first) out.push({ from: first.from, to: first.from + first.name.length, text: first.name, value: { fg, bg } });
    // "#fff on #000" inside one string.
    for (let i = 0; i + 1 < colors.length; i++) {
      const a = colors[i], b = colors[i + 1], gap = text.slice(a.to, b.from);
      if (!gapRe.test(gap) || tokenClassAt(tokens, a.from) !== 's' || tokenClassAt(tokens, b.from) !== 's') continue;
      const lead = gap.length - gap.trimStart().length, core = gap.trim();
      out.push({ from: a.to + lead, to: a.to + lead + core.length, text: core, value: { fg: a.color, bg: b.color } });
    }
    return out;
  },
  format: (v, prev) => prev.text,
  hover(ctx) {
    const { ui } = ctx;
    const fg = parseColor(ctx.value.fg), bg = parseColor(ctx.value.bg);
    if (!fg || !bg) return ui.el('div', 'ce-vwarn', [T(ctx, 'vx_invalid')]);
    // Translucent colours: background over white, text over the background.
    const over = (top: number[], under: number[]) => top.slice(0, 3).map((c, i) => c * top[3] + under[i] * (1 - top[3]));
    const b = over(bg, [255, 255, 255]), f = over(fg, b);
    const ratio = contrastRatio(f, b);
    const sample = ui.el('div', '', ['Aa ', ui.el('span', '', [T(ctx, 'vx_sample').split(' ').slice(0, 3).join(' ')])]);
    sample.style.cssText = `padding:12px;border-radius:8px;font:600 22px system-ui,sans-serif;color:${ctx.value.fg};background:${ctx.value.bg};box-shadow:inset 0 0 0 1px rgba(0,0,0,.1)`;
    const badge = (name: string, need: number, what: string) => {
      const ok = ratio >= need;
      const e = ui.el('span', '', [`${ok ? '✓' : '✗'} ${name} ${what}`]);
      e.style.cssText = `font:600 11px system-ui,sans-serif;padding:2px 7px;border-radius:999px;color:#fff;background:${ok ? '#16a34a' : '#dc2626'}`;
      return e;
    };
    const badges = ui.el('div', '', [badge('AA', 4.5, T(ctx, 'vx_normal')), badge('AA', 3, T(ctx, 'vx_large')), badge('AAA', 7, T(ctx, 'vx_normal')), badge('AAA', 4.5, T(ctx, 'vx_large'))]);
    badges.style.cssText = 'display:flex;flex-wrap:wrap;gap:4px';
    const big = ui.el('div', 'ce-vbig', [formatNumber(ratio, 2) + ':1']);
    return ui.el('div', '', [sample, big, ui.el('div', 'ce-vhint', [`${T(ctx, 'vx_ratio')} · ${ctx.value.fg} / ${ctx.value.bg}`]), badges]);
  },
});

/* -------------------------------------------------------------- transform */

const tfnRe = /(?<![\w-])(translate(?:X|Y|Z|3d)?|rotate(?:X|Y|Z|3d)?|scale(?:X|Y|Z|3d)?|skew(?:X|Y)?|matrix(?:3d)?|perspective)\(/g;
registerValueType<TransformValue>({
  name: 'transform', label: 'transform', priority: 1, tokens: ['f', 's'],
  find(text, tokens, lang) {
    if (!/transform/i.test(text)) return [];
    const out: Found<TransformValue>[] = [];
    for (const pv of propValues(text, tokens, lang, 'transform', 'transform')) {
      for (const f of matchAll<TransformValue>(tfnRe, pv.text, (m) => ({ css: pv.text, fn: m[1] }))) {
        const from = pv.from + f.from;
        out.push({ from, to: from + f.value.fn.length, text: f.value.fn, value: f.value });
      }
    }
    return out;
  },
  format: (v, prev) => prev.text,
  hover(ctx) {
    const { ui } = ctx;
    const stage = ui.el('div', '');
    stage.style.cssText = 'position:relative;width:160px;height:160px;margin:0 auto;perspective:400px;border-radius:8px;background:var(--ce-panel-hover,rgba(0,0,0,.04));overflow:hidden';
    const sq = (css: string) => {
      const e = ui.el('div', '', ['F']);
      e.style.cssText = `position:absolute;left:55px;top:55px;width:50px;height:50px;border-radius:4px;display:flex;align-items:center;justify-content:center;font:700 22px system-ui,sans-serif;${css}`;
      return e;
    };
    const ghost = sq('border:1px dashed currentColor;opacity:.35');
    const moved = sq('background:var(--ce-accent,#2563eb);color:#fff;opacity:.85');
    try { moved.style.transform = ctx.value.css; } catch { /* invalid */ }
    stage.append(ghost, moved);
    const parts: HTMLElement[] = [stage, ui.el('div', 'ce-vpath', [ctx.value.css])];
    try {
      const m = new DOMMatrix(ctx.value.css);
      if (m.is2D) parts.push(ui.el('div', 'ce-vhint', [`matrix(${[m.a, m.b, m.c, m.d, m.e, m.f].map((x) => formatNumber(x, 3)).join(', ')})`]));
      else {
        // 3D: the 4×4 matrix, row by row (CSS keeps it column-major: m11 m12 … are columns).
        const cells = [[m.m11, m.m21, m.m31, m.m41], [m.m12, m.m22, m.m32, m.m42], [m.m13, m.m23, m.m33, m.m43], [m.m14, m.m24, m.m34, m.m44]];
        const grid = ui.el('div', 'ce-vhint', cells.flat().map((x) => ui.el('span', '', [formatNumber(x, 3)])));
        grid.style.cssText = 'display:grid;grid-template-columns:repeat(4,auto);gap:2px 10px;font:12px ui-monospace,monospace;justify-content:center';
        parts.push(ui.el('div', 'ce-vhint', ['matrix3d']), grid);
      }
    } catch { /* relative units: no matrix without layout */ }
    return ui.el('div', '', parts);
  },
});

/* ---------------------------------------------------- fileSize, bandwidth */

const BYTE_UNITS: Record<string, number> = { B: 1, bytes: 1, KB: 1e3, kB: 1e3, MB: 1e6, GB: 1e9, TB: 1e12, PB: 1e15, KiB: 1024, MiB: 1024 ** 2, GiB: 1024 ** 3, TiB: 1024 ** 4 };
const BIT_UNITS: Record<string, number> = { bps: 1, kbps: 1e3, Kbps: 1e3, Mbps: 1e6, Gbps: 1e9, Tbps: 1e12, 'kbit/s': 1e3, 'Mbit/s': 1e6, 'Gbit/s': 1e9, 'KB/s': 8e3, 'kB/s': 8e3, 'MB/s': 8e6, 'GB/s': 8e9, 'MiB/s': 8 * 1024 ** 2 };
/** Byte size in both decimal and binary units. */
export function dataInfo(n: number, unit: string) {
  const bytes = n * (BYTE_UNITS[unit] ?? NaN);
  const pick = (units: string[], base: number) => {
    let i = 0, v = bytes;
    while (v >= base && i < units.length - 1) { v /= base; i++; }
    return formatNumber(v, 2) + ' ' + units[i];
  };
  return { bytes, decimal: pick(['B', 'KB', 'MB', 'GB', 'TB', 'PB'], 1000), binary: pick(['B', 'KiB', 'MiB', 'GiB', 'TiB'], 1024) };
}
/** Bandwidth in bits/s, Mbps, MB/s and seconds for 1 GB. */
export function bandwidthInfo(n: number, unit: string) {
  const bps = n * (BIT_UNITS[unit] ?? NaN);
  return { bps, mbps: bps / 1e6, mBps: bps / 8e6, oneGB: 8e9 / bps };
}
/** "1 h 2 min", "12.5 s". */
export function humanDuration(s: number, tr: boolean) {
  if (!isFinite(s)) return '∞';
  if (s < 60) return formatNumber(s, s < 10 ? 2 : 1) + (tr ? ' sn' : ' s');
  const parts: string[] = [];
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), sec = Math.round(s % 60);
  if (d) parts.push(d + (tr ? ' gün' : ' d'));
  if (h) parts.push(h + (tr ? ' sa' : ' h'));
  if (m && !d) parts.push(m + (tr ? ' dk' : ' min'));
  if (sec && !d && !h) parts.push(sec + (tr ? ' sn' : ' s'));
  return parts.join(' ');
}
const sizeRe = /(?<![\w.])(\d+(?:\.\d+)?)(\s?)(bytes|KiB|MiB|GiB|TiB|KB|kB|MB|GB|TB|PB|B)(?![\p{L}\p{N}_/])/gu;
const rateRe = /(?<![\w.])(\d+(?:\.\d+)?)(\s?)(kbit\/s|Mbit\/s|Gbit\/s|MiB\/s|KB\/s|kB\/s|MB\/s|GB\/s|bps|kbps|Kbps|Mbps|Gbps|Tbps)(?![\p{L}\p{N}_/])/gu;
const scrubNum = <V extends { n: number, decimals: number }>(v: V, steps: number): V => ({ ...v, n: Math.max(0, +(v.n + steps * (v.decimals ? 10 ** -v.decimals : 1)).toFixed(v.decimals)) });
registerValueType<FreqValue>({
  name: 'fileSize', label: 'fileSize', priority: 2, tokens: ['s', 'c'],
  find: (text) => (/\d\s?(?:[KMGTP]i?B|kB|B\b|bytes)/.test(text) ? matchAll<FreqValue>(sizeRe, text, (m) => ({ n: Number(m[1]), sep: m[2], unit: m[3], decimals: decimalsOf(m[1]) })) : []),
  format: (v) => formatNumber(v.n, v.decimals) + v.sep + v.unit,
  scrub: (v, steps) => scrubNum(v, steps),
  hover(ctx) {
    const { ui } = ctx;
    const tr = isTr(ctx);
    const d = dataInfo(ctx.value.n, ctx.value.unit);
    const rows: [string, string][] = [['=', d.decimal], ['=', d.binary], ['B', Math.round(d.bytes).toLocaleString(intlLocale(ctx))]];
    for (const mbps of [10, 100, 1000]) rows.push([`${T(ctx, 'vx_downloadAt')} @ ${mbps} Mbps`, humanDuration((d.bytes * 8) / (mbps * 1e6), tr)]);
    return ui.el('div', '', [ui.el('div', 'ce-vbig', [ctx.text]), table(ui, rows)]);
  },
});
registerValueType<FreqValue>({
  name: 'bandwidth', label: 'bandwidth', priority: 3, tokens: ['s', 'c'],
  find: (text) => (/bps|bit\/s|B\/s/.test(text) ? matchAll<FreqValue>(rateRe, text, (m) => ({ n: Number(m[1]), sep: m[2], unit: m[3], decimals: decimalsOf(m[1]) })) : []),
  format: (v) => formatNumber(v.n, v.decimals) + v.sep + v.unit,
  scrub: (v, steps) => scrubNum(v, steps),
  hover(ctx) {
    const { ui } = ctx;
    const b = bandwidthInfo(ctx.value.n, ctx.value.unit);
    return ui.el('div', '', [ui.el('div', 'ce-vbig', [ctx.text]), table(ui, [
      ['=', formatNumber(b.mbps, 3) + ' Mbps'], ['=', formatNumber(b.mBps, 3) + ' MB/s'], ['=', formatNumber((b.bps / 8) / 1024 ** 2, 3) + ' MiB/s'],
      [T(ctx, 'vx_oneGB'), humanDuration(b.oneGB, isTr(ctx))],
    ])]);
  },
});

/* ------------------------------------------------------------ coordinates */

/** "41°0′29.5″N 28°58′42.2″E" */
export function toDMS(lat: number, lng: number) {
  const one = (x: number, pos: string, neg: string) => {
    const a = Math.abs(x), d = Math.floor(a), mf = (a - d) * 60, m = Math.floor(mf), s = (mf - m) * 60;
    return `${d}°${m}′${s.toFixed(1)}″${x < 0 ? neg : pos}`;
  };
  return `${one(lat, 'N', 'S')} ${one(lng, 'E', 'W')}`;
}
const coordRe = /(?<![\w.\d-])(-?\d{1,2}\.\d{3,})(\s*,\s*)(-?\d{1,3}\.\d{3,})(?![\w.\d])/g;
registerValueType<CoordValue>({
  name: 'coordinates', label: 'coordinates', priority: 3, tokens: ['s', 'c', 'n'],
  find: (text) => (text.includes(',') ? matchAll<CoordValue>(coordRe, text, (m) => {
    const lat = Number(m[1]), lng = Number(m[3]);
    return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng, sep: m[2], dLat: decimalsOf(m[1]), dLng: decimalsOf(m[3]) } : null;
  }) : []),
  format: (v) => v.lat.toFixed(v.dLat) + v.sep + v.lng.toFixed(v.dLng),
  editor(ctx) {
    const { ui } = ctx;
    let v = { ...ctx.value };
    let dms = false;
    const out = ui.el('div', 'ce-vbig');
    out.style.fontSize = '15px';
    const svg = ui.svg('svg', { viewBox: '0 0 360 180', width: '240', height: '120', class: 'ce-vsvg' });
    const grid: SVGElement[] = [ui.svg('rect', { x: '0', y: '0', width: '360', height: '180', rx: '8', fill: 'currentColor', 'fill-opacity': '.05', stroke: 'currentColor', 'stroke-opacity': '.2' })];
    for (let x = 30; x < 360; x += 30) grid.push(ui.svg('line', { x1: String(x), y1: '0', x2: String(x), y2: '180', stroke: 'currentColor', 'stroke-opacity': x === 180 ? '.3' : '.08' }));
    for (let y = 30; y < 180; y += 30) grid.push(ui.svg('line', { x1: '0', y1: String(y), x2: '360', y2: String(y), stroke: 'currentColor', 'stroke-opacity': y === 90 ? '.3' : '.08' }));
    const dot = ui.svg('circle', { r: '6', fill: 'var(--ce-accent,#2563eb)', stroke: '#fff', 'stroke-width': '2' });
    svg.append(...grid, dot);
    const link = ui.el('a', '', [T(ctx, 'vx_openMap') + ' ↗']) as HTMLAnchorElement;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.style.cssText = 'font-size:12px;color:var(--ce-accent,#2563eb)';
    const draw = () => {
      out.textContent = dms ? toDMS(v.lat, v.lng) : ctx.text;
      dot.setAttribute('cx', String(v.lng + 180)); dot.setAttribute('cy', String(90 - v.lat));
      link.href = `https://www.openstreetmap.org/?mlat=${v.lat}&mlon=${v.lng}#map=15/${v.lat}/${v.lng}`;
    };
    const input = (key: 'lat' | 'lng', lim: number) => ui.number({ value: v[key].toFixed(key === 'lat' ? v.dLat : v.dLng), step: 0.001, label: T(ctx, 'vx_' + key), onInput: (s) => {
      const n = Number(s.replace(',', '.'));
      if (!isFinite(n) || Math.abs(n) > lim) return;
      const d = Math.max(decimalsOf(s), 1);
      v = key === 'lat' ? { ...v, lat: n, dLat: d } : { ...v, lng: n, dLng: d };
      ctx.set(v); draw();
    } });
    const fmt = ui.segmented({ options: [{ value: 'dec', label: T(ctx, 'vx_decimal') }, { value: 'dms', label: T(ctx, 'vx_dms') }], value: 'dec', label: T(ctx, 'vx_dms'), onChange: (x) => { dms = x === 'dms'; draw(); } });
    draw();
    const parts: Element[] = [svg, out, ui.row(T(ctx, 'vx_lat'), input('lat', 90)), ui.row(T(ctx, 'vx_lng'), input('lng', 180)), fmt];
    if (ctx.editor?.options?.previewRemote) parts.push(link);
    return ui.el('div', '', parts);
  },
});

// Skipped: KDV/VAT rates next to money values (ambiguous with plain percentages; the percent type covers "%20"-free forms).
