// More value types and cards:
// - colour hover card: the colour big, in HEX / RGB / HSL, its contrast with white, black and the
//   editor's background, with WCAG AA / AAA marks;
// - CSS variables: var(--x) resolved (in the document, else on the page), a swatch when it is a
//   colour, a card with its value and a button to its definition;
// - chords ("Am F C G", "Cmaj7"): the notes of each, played on click;
// - chemical formulas in strings and comments ("H2O", "C6H12O6", "Ca(OH)2"): elements, molar mass;
// - money: VAT included / excluded and compound interest on hover;
// - the document's colour palette (command): every colour with its count, a click selects them all.
import { registerValueType, getValueType, matchAll } from './registry.ts';
import type { HoverContext, ValueType } from './registry.ts';
import { parseColor, formatColor } from './types.ts';
import type { ColorValue, MoneyValue } from './types.ts';
import { contrastRatio } from './types-extra.ts';
import type { CoordValue } from './types-extra.ts';
import { findColors } from '../colors.ts';
import './media.ts'; // the image type is extended below: it must be registered first
import type { ImageValue } from './media.ts';
import { constantInfo } from './physics.ts';
import type { Editor } from '../../editor.ts';

export type VarValue = { name: string };
export type ChordValue = { names: string[] };
export type FormulaValue = { atoms: Map<string, number> };
export type PathNameValue = { path: string };
export type ConstValue = { sym: string };
/** An image match with its source text (for the inline thumbnail). */
export type ThumbValue = ImageValue & { src: string };
/** A colour of the document: its CSS text and where it stands (columns in the document). */
export type PaletteColor = { css: string, at: { from: number, to: number }[] };

const P = (phrases: Record<string, string>, k: string, fb: string) => phrases[k] ?? fb;

/* ------------------------------------------------------------------ colour card */

function colorCard(ctx: HoverContext, css: string) {
  const { ui, phrases } = ctx, rgba = parseColor(css);
  if (!rgba) return ui.el('div', 'ce-vhint', [css]);
  const big = ui.el('div', 'ce-ccard-swatch');
  big.style.setProperty('--c', css);
  const lines = ui.el('div', 'ce-ccard-formats', ['hex', 'rgb', 'hsl'].map((f) => ui.el('code', '', [formatColor(rgba, f)])));
  const bg = parseColor(getComputedStyle(ctx.editor.host).backgroundColor) ?? [255, 255, 255, 1];
  const rows: [string, number[]][] = [[P(phrases, 'cc_white', 'Beyaz'), [255, 255, 255, 1]], [P(phrases, 'cc_black', 'Siyah'), [0, 0, 0, 1]], [P(phrases, 'cc_editorBg', 'Editör zemini'), bg]];
  const table = ui.el('div', 'ce-ccard-contrast', rows.map(([name, other]) => {
    const r = contrastRatio(rgba.slice(0, 3), other.slice(0, 3));
    const badge = (t: string, ok: boolean) => ui.el('span', 'ce-ccard-badge' + (ok ? ' ce-ok' : ''), [t]);
    const sample = ui.el('span', 'ce-ccard-sample', ['Aa']);
    sample.style.cssText = `color:${css};background:rgb(${other[0]} ${other[1]} ${other[2]})`;
    return ui.el('div', 'ce-ccard-row', [sample, ui.el('span', '', [name]), ui.el('b', '', [r.toFixed(2) + ':1']), badge('AA', r >= 4.5), badge('AAA', r >= 7)]);
  }));
  return ui.el('div', 'ce-ccard', [big, lines, ui.el('div', 'ce-vlabel', [P(phrases, 'cc_contrast', 'Kontrast (WCAG)')]), table]);
}
const colorType = getValueType('color') as ValueType<ColorValue> | null;
if (colorType) colorType.hover = (ctx) => colorCard(ctx, ctx.value.css);

/* ------------------------------------------------------------------ CSS variables */

/** Value of a custom property: its definition in the document (and where), else the page's. */
export function resolveVar(ed: Editor, name: string) {
  const re = new RegExp('(?:^|[\\s{;])' + name.replace(/[-]/g, '\\-') + '\\s*:\\s*([^;}]+)');
  for (let i = 0; i < ed.doc.lineCount; i++) {
    const t = ed.doc.line(i);
    if (!t.includes(name)) continue;
    const m = re.exec(t);
    if (m) return { value: m[1].trim(), line: i };
  }
  const v = typeof document !== 'undefined' ? getComputedStyle(document.documentElement).getPropertyValue(name).trim() : '';
  return v ? { value: v, line: -1 } : null;
}
let currentEditor: Editor | null = null;
registerValueType<VarValue>({
  name: 'cssVar', label: 'cssVar', priority: 9, tokens: ['f', '', 's', 'p', 'n'],
  find: (text) => (text.includes('var(') ? matchAll<VarValue>(/var\(\s*(--[\w-]+)\s*(?:,[^)]*)?\)/g, text, (m) => ({ name: m[1] })) : []),
  format: (v, prev) => prev.text,
  inline: (v) => {
    const r = currentEditor ? resolveVar(currentEditor, v.name) : null;
    return r && parseColor(r.value) ? { cls: 'ce-swatch', width: 16, color: r.value } : null;
  },
  hover(ctx) {
    const { ui, phrases } = ctx, r = resolveVar(ctx.editor, ctx.value.name);
    const head = ui.el('div', 'ce-vbig', [ctx.value.name]);
    if (!r) return ui.el('div', '', [head, ui.el('div', 'ce-vhint', [P(phrases, 'cv_unknown', 'Tanımı bulunamadı')])]);
    const parts: HTMLElement[] = [head, ui.el('div', 'ce-vhint', [(r.line >= 0 ? P(phrases, 'cv_inDoc', 'Bu belgede') + ' · ' : P(phrases, 'cv_onPage', 'Sayfada') + ' · ') + r.value])];
    if (parseColor(r.value)) parts.push(colorCard(ctx, r.value));
    if (r.line >= 0) {
      const go = ui.el('button', 'ce-vbtn', [P(phrases, 'cv_goto', 'Tanıma git')]);
      go.addEventListener('click', () => { const ed = ctx.editor, p = ed.doc.lineStart(r.line); ed.setSelection([{ anchor: p, head: p }], 0, { scroll: 'center' }); ed.flashLine(r.line); ed.focus(); });
      parts.push(go);
    }
    return ui.el('div', '', parts);
  },
});
/** The editor whose document resolves var(): set by the value controller before matching. */
export function setVarEditor(ed: Editor) { currentEditor = ed; }

/* ------------------------------------------------------------------ chords */

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const QUALITY: Record<string, number[]> = {
  '': [0, 4, 7], m: [0, 3, 7], dim: [0, 3, 6], aug: [0, 4, 8], sus2: [0, 2, 7], sus4: [0, 5, 7], '6': [0, 4, 7, 9], m6: [0, 3, 7, 9],
  '7': [0, 4, 7, 10], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], m7b5: [0, 3, 6, 10], dim7: [0, 3, 6, 9], '9': [0, 4, 7, 10, 14], maj9: [0, 4, 7, 11, 14], m9: [0, 3, 7, 10, 14], add9: [0, 4, 7, 14],
};
const CHORD = '[A-G](?:#|b)?(?:maj9|maj7|m7b5|dim7|add9|sus2|sus4|maj|m9|m7|m6|dim|aug|m|9|7|6)?(?:/[A-G](?:#|b)?)?';
const chordRe = new RegExp(`(?<![\\w#])${CHORD}(?:[ \\t\\-|,]+${CHORD})*(?![\\w#])`, 'g');
/** Notes of a chord name ("Am7" → A C E G), or null. */
export function chordNotes(name: string) {
  const m = /^([A-G])(#|b)?(maj9|maj7|m7b5|dim7|add9|sus2|sus4|maj|m9|m7|m6|dim|aug|m|9|7|6)?(?:\/([A-G])(#|b)?)?$/.exec(name);
  if (!m) return null;
  const root = (NOTE_NAMES.indexOf(m[1]) + (m[2] === '#' ? 1 : m[2] === 'b' ? 11 : 0)) % 12;
  const q = QUALITY[m[3] === 'maj' ? '' : m[3] ?? ''];
  const notes = q.map((i) => (root + i) % 12);
  if (m[4]) notes.unshift((NOTE_NAMES.indexOf(m[4]) + (m[5] === '#' ? 1 : m[5] === 'b' ? 11 : 0)) % 12);
  return { root, notes: notes.map((n) => NOTE_NAMES[n]), semis: (m[4] ? [(NOTE_NAMES.indexOf(m[4]) + 12 - root) % 12 - 12] : []).concat(q) };
}
/** Plays a chord: its notes from the root at octave 4, slightly strummed. */
function playChord(name: string) {
  const c = chordNotes(name);
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!c || !Ctx) return;
  const ac = new Ctx(), base = 261.6256 * 2 ** (c.root / 12);
  c.semis.forEach((s, i) => {
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * 0.03;
    o.type = 'triangle'; o.frequency.value = base * 2 ** (s / 12);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.18, t + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t + 1.4);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + 1.5);
  });
  setTimeout(() => ac.close().catch(() => {}), 1800);
}
registerValueType<ChordValue>({
  name: 'chord', label: 'chord', priority: 3, tokens: ['s', 'c'],
  find: (text) => matchAll<ChordValue>(chordRe, text, (m) => {
    const names = m[0].split(/[ \t\-|,]+/).filter(Boolean);
    // One name alone must look like a chord ("Cmaj7", "F#m", "G7"), not a word ("Am", "Be") or a letter.
    if (names.length === 1 && !/\d|maj|dim|sus|aug|add|#|\//.test(names[0])) return null;
    return names.every((n) => chordNotes(n)) ? { names } : null;
  }),
  format: (v, prev) => prev.text,
  hover(ctx) {
    const { ui, phrases } = ctx;
    return ui.el('div', 'ce-chords', ctx.value.names.map((n) => {
      const c = chordNotes(n) as NonNullable<ReturnType<typeof chordNotes>>;
      const b = ui.el('button', 'ce-chord', [ui.el('b', '', [n]), ui.el('span', '', [c.notes.join(' ')])]);
      b.title = P(phrases, 'vx_play', 'Çal');
      b.addEventListener('click', () => playChord(n));
      return b;
    }));
  },
});

/* ------------------------------------------------------------------ chemistry */

// Symbol, Turkish name, standard atomic weight (1…118).
const ELEMENTS_RAW = 'H,Hidrojen,1.008 He,Helyum,4.0026 Li,Lityum,6.94 Be,Berilyum,9.0122 B,Bor,10.81 C,Karbon,12.011 N,Azot,14.007 O,Oksijen,15.999 F,Flor,18.998 Ne,Neon,20.180 Na,Sodyum,22.990 Mg,Magnezyum,24.305 Al,Alüminyum,26.982 Si,Silisyum,28.085 P,Fosfor,30.974 S,Kükürt,32.06 Cl,Klor,35.45 Ar,Argon,39.948 K,Potasyum,39.098 Ca,Kalsiyum,40.078 Sc,Skandiyum,44.956 Ti,Titanyum,47.867 V,Vanadyum,50.942 Cr,Krom,51.996 Mn,Mangan,54.938 Fe,Demir,55.845 Co,Kobalt,58.933 Ni,Nikel,58.693 Cu,Bakır,63.546 Zn,Çinko,65.38 Ga,Galyum,69.723 Ge,Germanyum,72.630 As,Arsenik,74.922 Se,Selenyum,78.971 Br,Brom,79.904 Kr,Kripton,83.798 Rb,Rubidyum,85.468 Sr,Stronsiyum,87.62 Y,İtriyum,88.906 Zr,Zirkonyum,91.224 Nb,Niyobyum,92.906 Mo,Molibden,95.95 Tc,Teknesyum,98 Ru,Rutenyum,101.07 Rh,Rodyum,102.91 Pd,Paladyum,106.42 Ag,Gümüş,107.87 Cd,Kadmiyum,112.41 In,İndiyum,114.82 Sn,Kalay,118.71 Sb,Antimon,121.76 Te,Tellür,127.60 I,İyot,126.90 Xe,Ksenon,131.29 Cs,Sezyum,132.91 Ba,Baryum,137.33 La,Lantan,138.91 Ce,Seryum,140.12 Pr,Praseodim,140.91 Nd,Neodim,144.24 Pm,Prometyum,145 Sm,Samaryum,150.36 Eu,Evropiyum,151.96 Gd,Gadolinyum,157.25 Tb,Terbiyum,158.93 Dy,Disprosyum,162.50 Ho,Holmiyum,164.93 Er,Erbiyum,167.26 Tm,Tulyum,168.93 Yb,İterbiyum,173.05 Lu,Lutesyum,174.97 Hf,Hafniyum,178.49 Ta,Tantal,180.95 W,Tungsten,183.84 Re,Renyum,186.21 Os,Osmiyum,190.23 Ir,İridyum,192.22 Pt,Platin,195.08 Au,Altın,196.97 Hg,Cıva,200.59 Tl,Talyum,204.38 Pb,Kurşun,207.2 Bi,Bizmut,208.98 Po,Polonyum,209 At,Astatin,210 Rn,Radon,222 Fr,Fransiyum,223 Ra,Radyum,226 Ac,Aktinyum,227 Th,Toryum,232.04 Pa,Protaktinyum,231.04 U,Uranyum,238.03 Np,Neptünyum,237 Pu,Plütonyum,244 Am,Amerikyum,243 Cm,Küriyum,247 Bk,Berkelyum,247 Cf,Kaliforniyum,251 Es,Aynştaynyum,252 Fm,Fermiyum,257 Md,Mendelevyum,258 No,Nobelyum,259 Lr,Lavrensiyum,266 Rf,Rutherfordiyum,267 Db,Dubniyum,268 Sg,Seaborgiyum,269 Bh,Bohriyum,270 Hs,Hassiyum,277 Mt,Meitneriyum,278 Ds,Darmstadtiyum,281 Rg,Röntgenyum,282 Cn,Kopernikyum,285 Nh,Nihonyum,286 Fl,Flerovyum,289 Mc,Moskovyum,290 Lv,Livermoryum,293 Ts,Tennesin,294 Og,Oganesson,294';
export const ELEMENTS = new Map<string, { z: number, name: string, mass: number }>(ELEMENTS_RAW.split(' ').map((e, i) => { const [s, n, m] = e.split(','); return [s, { z: i + 1, name: n, mass: Number(m) }] as const; }));

/** Atoms of a formula ("Ca(OH)2" → Ca 1, O 2, H 2), or null when it is not one. */
export function parseFormula(f: string) {
  let i = 0;
  const group = (): Map<string, number> | null => {
    const out = new Map<string, number>();
    while (i < f.length && f[i] !== ')') {
      let part: Map<string, number> | null;
      if (f[i] === '(') { i++; part = group(); if (f[i] !== ')' || !part) return null; i++; }
      else {
        const m = /^[A-Z][a-z]?/.exec(f.slice(i));
        if (!m || !ELEMENTS.has(m[0])) return null;
        i += m[0].length;
        part = new Map([[m[0], 1]]);
      }
      const n = /^\d+/.exec(f.slice(i));
      const k = n ? Number(n[0]) : 1;
      if (n) i += n[0].length;
      for (const [e, c] of part) out.set(e, (out.get(e) ?? 0) + c * k);
    }
    return out;
  };
  const atoms = group();
  return atoms && i === f.length && atoms.size ? atoms : null;
}
export const molarMass = (atoms: Map<string, number>) => [...atoms].reduce((s, [e, c]) => s + (ELEMENTS.get(e) as { mass: number }).mass * c, 0);

registerValueType<FormulaValue>({
  name: 'formula', label: 'formula', priority: 2, tokens: ['s', 'c'],
  find: (text) => matchAll<FormulaValue>(/(?<![\w(])(?:\(?[A-Z][a-z]?\d*\)?\d*){1,}(?![\w)])/g, text, (m) => {
    const f = m[0];
    // A formula has a count (H2O) or a two-letter element (NaCl): "CSS" or "OK" are not formulas.
    if (!/\d/.test(f) && !/[a-z]/.test(f)) return null;
    if (/^[A-Z][a-z]?$/.test(f)) return null;
    const atoms = parseFormula(f);
    return atoms && (atoms.size > 1 || /\d/.test(f)) ? { atoms } : null;
  }),
  format: (v, prev) => prev.text,
  hover(ctx) {
    const { ui, phrases } = ctx, atoms = ctx.value.atoms, total = molarMass(atoms);
    const rows = [...atoms].map(([e, c]) => {
      const el = ELEMENTS.get(e) as { z: number, name: string, mass: number };
      const share = ((el.mass * c) / total) * 100;
      return ui.el('div', 'ce-chem-row', [ui.el('b', 'ce-chem-sym', [e]), ui.el('span', '', [`${el.name} · Z=${el.z} · ${el.mass} g/mol`]), ui.el('span', 'ce-chem-n', ['×' + c + ' · %' + share.toFixed(1)])]);
    });
    return ui.el('div', 'ce-chem', [ui.el('div', 'ce-vbig', [ctx.text]), ui.el('div', 'ce-vhint', [P(phrases, 'chem_molar', 'Molar kütle') + ': ' + total.toFixed(3) + ' g/mol']), ...rows]);
  },
});

/* ------------------------------------------------------------------ money: VAT and interest */

const moneyType = getValueType('money') as ValueType<MoneyValue> | null;
if (moneyType) {
  moneyType.hover = (ctx) => {
    const { ui, phrases } = ctx, v = ctx.value as MoneyValue & { n?: number };
    const amount = Number(v.amount ?? v.n ?? 0);
    const cur = v.currency ?? 'TRY', locale = v.locale ?? ctx.editor.options.locale ?? 'tr';
    const fmt = (n: number) => { try { return new Intl.NumberFormat(locale, { style: 'currency', currency: cur }).format(n); } catch { return n.toFixed(2); } };
    let rate = 20;
    const vat = ui.el('div', 'ce-fin-rows');
    const drawVat = () => vat.replaceChildren(
      ui.el('div', '', [P(phrases, 'fin_inclVat', 'KDV dahil') + ` (%${rate}): `, ui.el('b', '', [fmt(amount * (1 + rate / 100))])]),
      ui.el('div', '', [P(phrases, 'fin_exclVat', 'KDV hariç') + ` (%${rate}): `, ui.el('b', '', [fmt(amount / (1 + rate / 100))])]),
      ui.el('div', 'ce-vhint', [P(phrases, 'fin_vatPart', 'İçindeki KDV') + ': ' + fmt(amount - amount / (1 + rate / 100))]),
    );
    const rates = ui.segmented({ options: [1, 10, 20].map((r) => ({ value: String(r), label: '%' + r })), value: '20', label: 'KDV', onChange: (r) => { rate = Number(r); drawVat(); } });
    let yearly = 40, months = 12;
    const fv = ui.el('div', 'ce-fin-rows');
    const drawFv = () => {
      const total = amount * (1 + yearly / 100 / 12) ** months;
      fv.replaceChildren(ui.el('div', '', [P(phrases, 'fin_total', 'Vade sonu') + ': ', ui.el('b', '', [fmt(total)])]), ui.el('div', 'ce-vhint', [P(phrases, 'fin_interest', 'Faiz') + ': ' + fmt(total - amount) + ` · %${yearly}/${P(phrases, 'fin_year', 'yıl')}, ${months} ${P(phrases, 'fin_months', 'ay')}`]));
    };
    const rateIn = ui.number({ value: String(yearly), label: P(phrases, 'fin_rate', 'Yıllık faiz %'), onInput: (s) => { const n = Number(s.replace(',', '.')); if (n >= 0) { yearly = n; drawFv(); } } });
    const monthsIn = ui.number({ value: String(months), label: P(phrases, 'fin_months', 'ay'), onInput: (s) => { const n = Math.round(Number(s)); if (n > 0) { months = n; drawFv(); } } });
    drawVat(); drawFv();
    return ui.el('div', 'ce-fin', [ui.el('div', 'ce-vbig', [fmt(amount)]), rates, vat, ui.el('div', 'ce-vlabel', [P(phrases, 'fin_compound', 'Bileşik faiz')]),
      ui.row(P(phrases, 'fin_rate', 'Yıllık faiz %'), rateIn), ui.row(P(phrases, 'fin_months', 'Ay'), monthsIn), fv]);
  };
}

/* ------------------------------------------------------------------ image thumbnails */

const imageType = getValueType('image') as ValueType<ThumbValue> | null;
if (imageType) {
  const find = imageType.find;
  // The text itself is needed to draw the thumbnail.
  imageType.find = (text, tokens, lang) => find(text, tokens, lang).map((f) => ({ ...f, value: { ...f.value, src: f.text } }));
  imageType.inline = (v) => {
    const ed = currentEditor;
    if (!ed || !ed.options.imageThumbnails) return null;
    let url = null;
    if (v.src.startsWith('data:')) url = v.src;
    else if (/^https?:/i.test(v.src)) url = ed.options.previewRemote ? v.src : null;
    else { try { url = new URL(v.src, ed.options.assetBase || location.href).href; } catch { url = null; } }
    return url ? { cls: 'ce-thumb', width: 18, icon: 'url("' + url.replace(/"/g, '%22') + '")' } : null;
  };
}

/* ------------------------------------------------------------------ palette */

/** Every colour in the document with its places. */
export function documentColors(ed: Editor) {
  const out = new Map<string, PaletteColor>();
  for (let i = 0; i < ed.doc.lineCount; i++) {
    const t = ed.doc.line(i);
    if (!/#|rgb|hsl|[a-z]/i.test(t)) continue;
    const ls = ed.doc.lineStart(i);
    for (const c of findColors(t, ed.hl.tokens(i).tokens, ed.lang.name)) {
      const key = c.color.toLowerCase();
      let e = out.get(key);
      if (!e) out.set(key, (e = { css: c.color, at: [] }));
      e.at.push({ from: ls + c.from, to: ls + c.to });
    }
  }
  return [...out.values()].sort((a, b) => b.at.length - a.at.length);
}
/** A palette of the document's colours; clicking one selects all its places (to change them at once). */
export function showPalette(ed: Editor) {
  const colors = documentColors(ed);
  ed.host.querySelector('.ce-palette')?.remove();
  if (!colors.length) { ed.toast(P(ed.phrases, 'palette_none', 'Bu belgede renk yok')); return false; }
  const box = document.createElement('div');
  box.className = 'ce-palette ce-vpop';
  const title = document.createElement('div');
  title.className = 'ce-vlabel';
  title.textContent = P(ed.phrases, 'palette_title', 'Belgedeki renkler') + ` (${colors.length})`;
  const grid = document.createElement('div');
  grid.className = 'ce-palette-grid';
  for (const c of colors) {
    const b = document.createElement('button');
    b.className = 'ce-palette-item';
    b.style.setProperty('--c', c.css);
    b.title = `${c.css} ×${c.at.length}`;
    const n = document.createElement('span');
    n.textContent = String(c.at.length);
    b.append(n);
    b.addEventListener('click', () => {
      box.remove();
      ed.setSelection(c.at.map((r) => ({ anchor: r.from, head: r.to })), 0, { scroll: 'center' });
      ed.focus();
      ed.announce(P(ed.phrases, 'palette_selected', '{n} yer seçildi').replace('{n}', String(c.at.length)));
    });
    grid.append(b);
  }
  box.append(title, grid);
  box.style.cssText = 'top:12px;right:24px;left:auto';
  ed.host.append(box);
  const close = (e: Event) => { if (!box.contains(e.target as Node)) { box.remove(); document.removeEventListener('mousedown', close, true); } };
  setTimeout(() => document.addEventListener('mousedown', close, true), 0);
  return true;
}

/* ------------------------------------------------------------------ map with a scale */

// Coordinates: with remote previews allowed, the place on an OpenStreetMap tile with a marker,
// zoom buttons and a scale bar (a round distance and its length at that latitude and zoom).

/** Metres per pixel at a latitude and zoom (Web Mercator, 256-pixel tiles). */
export function metresPerPixel(lat: number, z: number) { return (156543.03392 * Math.cos((lat * Math.PI) / 180)) / 2 ** z; }
/** The round distance (1, 2, 5 × 10ⁿ m) that fits a width, and its pixels. */
export function scaleBar(mpp: number, maxPx: number) {
  const maxM = mpp * maxPx, pow = 10 ** Math.floor(Math.log10(maxM));
  const m = [5, 2, 1].map((f) => f * pow).find((x) => x <= maxM) ?? pow;
  return { metres: m, px: m / mpp, label: m >= 1000 ? m / 1000 + ' km' : m + ' m' };
}
/** Tile and the point's pixel inside it. */
export function tileOf(lat: number, lng: number, z: number) {
  const n = 2 ** z, x = ((lng + 180) / 360) * n, r = (lat * Math.PI) / 180, y = ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n;
  return { x: Math.floor(x), y: Math.floor(y), px: (x % 1) * 256, py: (y % 1) * 256 };
}

const coordType = getValueType('coordinates') as ValueType<CoordValue> | null;
if (coordType?.editor) {
  const base = coordType.editor;
  coordType.editor = (ctx) => {
    const el = base(ctx);
    if (!ctx.editor?.options?.previewRemote) return el;
    const { ui } = ctx;
    let v = { ...ctx.value }, z = 13;
    const box = ui.el('div', 'ce-map', []);
    const tiles = ui.el('div', 'ce-map-tiles', []);
    const pin = ui.el('div', 'ce-map-pin', []);
    const bar = ui.el('div', 'ce-map-scale', []);
    const zoom = (d: number) => { z = Math.max(2, Math.min(18, z + d)); draw(); };
    const plus = ui.el('button', 'ce-map-z', ['+']), minus = ui.el('button', 'ce-map-z', ['−']);
    plus.addEventListener('click', (e) => { e.preventDefault(); zoom(1); });
    minus.addEventListener('click', (e) => { e.preventDefault(); zoom(-1); });
    const credit = ui.el('div', 'ce-map-credit', ['© OpenStreetMap']);
    box.append(tiles, pin, bar, ui.el('div', 'ce-map-zbox', [plus, minus]), credit);
    const W = 240, H = 150;
    const draw = () => {
      // A 2×2 block of tiles around the point, placed so the point is in the middle of the box.
      const t = tileOf(v.lat, v.lng, z), n = 2 ** z;
      const x0 = t.px < 128 ? t.x - 1 : t.x, y0 = t.py < 128 ? t.y - 1 : t.y;
      const ox = W / 2 - ((t.x - x0) * 256 + t.px), oy = H / 2 - ((t.y - y0) * 256 + t.py);
      tiles.replaceChildren();
      for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) {
        const tx = (((x0 + dx) % n) + n) % n, ty = y0 + dy;
        if (ty < 0 || ty >= n) continue;
        const img = ui.el('img', 'ce-map-tile') as HTMLImageElement;
        img.alt = ''; img.referrerPolicy = 'no-referrer'; img.draggable = false;
        img.src = `https://tile.openstreetmap.org/${z}/${tx}/${ty}.png`;
        img.style.left = ox + dx * 256 + 'px'; img.style.top = oy + dy * 256 + 'px';
        tiles.append(img);
      }
      const sb = scaleBar(metresPerPixel(v.lat, z), 90);
      bar.textContent = sb.label;
      bar.style.width = Math.round(sb.px) + 'px';
      bar.title = (ctx.phrases.mapScale ?? 'Ölçek') + ' · zoom ' + z;
    };
    ctx.onPreview((nv) => { v = { ...v, ...nv }; draw(); });
    draw();
    el.prepend(box);
    // The flat world grid stays for when the tiles cannot load.
    return el;
  };
}

/* ------------------------------------------------------------------ file paths and constants */

// Relative or absolute file paths in strings ("./util.js", "../a/b.css", "/src/x.ts"):
// Ctrl+click opens them (openPath), the card shows where they lead.
registerValueType<PathNameValue>({
  name: 'filePath', label: 'filePath', priority: 1, tokens: ['s'],
  find: (text) => matchAll<PathNameValue>(/(?<=["'`])(?:\.{1,2}\/[^"'`\s]+|\/[\w@.-]+(?:\/[\w@.-]+)+)(?=["'`])/g, text, (m) => (/\.\w+$|\/$/.test(m[0]) || m[0].startsWith('.') ? { path: m[0] } : null)),
  format: (v, prev) => prev.text,
  hover(ctx) {
    const { ui, phrases } = ctx;
    let url = ctx.text;
    try { url = new URL(ctx.text, ctx.editor.options.fileUrl || location.href).href; } catch { /* keep it */ }
    const rows: HTMLElement[] = [ui.el('div', 'ce-vbig', [ctx.text.split('/').pop() || ctx.text]), ui.el('div', 'ce-vpath', [url])];
    if (ctx.editor.options.ctrlClickLinks) rows.push(ui.el('div', 'ce-vhint', [P(phrases, 'openPath', 'Ctrl+tık: dosyayı aç')]));
    return ui.el('div', '', rows);
  },
  link: (v, text) => 'path:' + text,
});

// Constants in a "// = …" calculation (g, c, G, h, e, k, NA, π): what they are, on hover.
registerValueType<ConstValue>({
  name: 'physConst', label: 'physConst', priority: 1, tokens: ['c'],
  find: (text) => {
    const calc = /(?:\/\/|#)\s*=/.exec(text);
    if (!calc) return [];
    return matchAll<ConstValue>(/(?<![\w.])(?<!\d\s*)(NA|pi|π|[gcGhek])(?![\w.])/g, text, (m) => (m.index > calc.index ? { sym: m[1] } : null));
  },
  format: (v, prev) => prev.text,
  hover(ctx) {
    const { ui } = ctx, info = constantInfo(ctx.value.sym, ctx.editor.options.locale);
    if (!info) return ui.el('div', '', [ctx.text]);
    const value = info.value.toPrecision(10).replace(/\.?0+(?=e|$)/, '').replace(/e\+?(-?\d+)/, ' × 10^$1');
    return ui.el('div', '', [ui.el('div', 'ce-vbig', [info.symbol + ' = ' + value + (info.unit ? ' ' + info.unit : '')]), ui.el('div', 'ce-vhint', [info.name])]);
  },
});

export const MORE_CSS = `
.ce-map{position:relative;width:240px;height:150px;overflow:hidden;border-radius:8px;margin-bottom:6px;background:#e5e7eb}
.ce-map-tiles{position:absolute;inset:0}
.ce-map-tile{position:absolute;width:256px;height:256px;max-width:none;user-select:none}
.ce-map-pin{position:absolute;left:50%;top:50%;width:14px;height:14px;margin:-14px 0 0 -7px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:#e5484d;box-shadow:0 0 0 2px #fff,0 2px 6px rgba(0,0,0,.35)}
.ce-map-scale{position:absolute;left:8px;bottom:8px;height:14px;border:2px solid #222;border-top:0;background:rgba(255,255,255,.75);font:10px/12px system-ui,sans-serif;color:#222;text-align:center;box-sizing:border-box}
.ce-map-zbox{position:absolute;right:6px;top:6px;display:flex;flex-direction:column;gap:2px}
.ce-map-z{width:22px;height:22px;padding:0;border:0;border-radius:5px;background:rgba(255,255,255,.9);color:#222;font:600 14px system-ui;cursor:pointer;box-shadow:0 1px 3px rgba(0,0,0,.3)}
.ce-map-credit{position:absolute;right:4px;bottom:2px;font:9px system-ui,sans-serif;color:#333;background:rgba(255,255,255,.7);padding:0 3px;border-radius:3px}
.ce-lprev{max-width:320px;margin-top:6px}
.ce-lprev-img{display:block;width:100%;max-height:150px;object-fit:cover;border-radius:6px;margin-bottom:6px}
.ce-lprev-title{font-weight:600;font-size:13px;line-height:1.3}
.ce-lprev-desc{font-size:12px;opacity:.75;margin-top:2px;line-height:1.35}
.ce-thumb::after{content:"";position:absolute;left:1px;right:3px;top:2px;bottom:2px;border-radius:3px;background:var(--ce-icon) center/cover no-repeat,repeating-conic-gradient(#ddd 0 25%,#fff 0 50%) 0 0/6px 6px;box-shadow:0 0 0 1px rgba(0,0,0,.15)}
.ce-ccard{display:flex;flex-direction:column;gap:6px;min-width:230px}
.ce-ccard-swatch{height:46px;border-radius:8px;background:linear-gradient(var(--c),var(--c)),repeating-conic-gradient(#ccc 0 25%,#fff 0 50%) 0 0/12px 12px;box-shadow:inset 0 0 0 1px rgba(0,0,0,.1)}
.ce-ccard-formats{display:flex;flex-direction:column;gap:1px;font-size:12px}
.ce-ccard-contrast{display:flex;flex-direction:column;gap:3px;font-size:12px}
.ce-ccard-row{display:grid;grid-template-columns:28px 1fr auto auto auto;align-items:center;gap:6px}
.ce-ccard-sample{display:inline-flex;align-items:center;justify-content:center;height:20px;border-radius:4px;font-weight:700;box-shadow:inset 0 0 0 1px rgba(0,0,0,.1)}
.ce-ccard-badge{font-size:10px;padding:0 5px;border-radius:999px;background:rgba(229,72,77,.15);color:#b91c1c}
.ce-ccard-badge.ce-ok{background:rgba(46,160,67,.15);color:#15803d}
.ce-chords{display:flex;flex-wrap:wrap;gap:6px;max-width:320px}
.ce-chord{display:flex;flex-direction:column;align-items:flex-start;gap:1px;padding:5px 9px;border-radius:8px;border:1px solid var(--ce-panel-border,rgba(0,0,0,.15));background:transparent;color:inherit;cursor:pointer;font:inherit}
.ce-chord:hover{border-color:var(--ce-accent,#2563eb)}
.ce-chord span{font-size:11px;opacity:.7}
.ce-chem{display:flex;flex-direction:column;gap:4px;min-width:250px}
.ce-chem-row{display:grid;grid-template-columns:30px 1fr auto;gap:6px;align-items:center;font-size:12px}
.ce-chem-sym{display:inline-flex;justify-content:center;border-radius:4px;background:var(--ce-panel-hover,rgba(0,0,0,.06))}
.ce-chem-n{opacity:.7}
.ce-fin{display:flex;flex-direction:column;gap:6px;min-width:240px}
.ce-fin-rows{display:flex;flex-direction:column;gap:2px;font-size:12.5px}
.ce-palette{position:absolute;z-index:35;max-width:320px}
.ce-palette-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(34px,1fr));gap:6px;margin-top:6px}
.ce-palette-item{position:relative;height:34px;border-radius:7px;border:0;cursor:pointer;box-shadow:inset 0 0 0 1px rgba(0,0,0,.12);
 background:linear-gradient(var(--c),var(--c)),repeating-conic-gradient(#ccc 0 25%,#fff 0 50%) 0 0/10px 10px}
.ce-palette-item span{position:absolute;right:3px;bottom:1px;font:600 10px system-ui,sans-serif;color:#fff;text-shadow:0 0 2px #000}
.ce-palette-item:hover{transform:scale(1.08)}
`;
