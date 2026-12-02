// Quantities with units: "2 kg * 9.81 m/s²" → 19.62 N. Dimensions are tracked as exponents of
// the SI base units (m, kg, s, A, K, mol, cd); adding different dimensions is an error
// ("birimler uyuşmuyor"). Results are named with a derived unit when one fits (N, J, W, Pa…).
// Constants: g, c, G, h, e, k (Boltzmann), NA (Avogadro), pi.

/** Exponents of m, kg, s, A, K, mol, cd. */
export type Dim = number[];
export type Q = { v: number, d: Dim };

const Z = (): Dim => [0, 0, 0, 0, 0, 0, 0];
const dim = (o: Partial<Record<'m' | 'kg' | 's' | 'A' | 'K' | 'mol' | 'cd', number>>): Dim => [o.m ?? 0, o.kg ?? 0, o.s ?? 0, o.A ?? 0, o.K ?? 0, o.mol ?? 0, o.cd ?? 0];

/** Units by symbol: factor to SI and dimension. */
const UNITS: Record<string, [number, Dim]> = {
  m: [1, dim({ m: 1 })], g: [1e-3, dim({ kg: 1 })], s: [1, dim({ s: 1 })], A: [1, dim({ A: 1 })], K: [1, dim({ K: 1 })], mol: [1, dim({ mol: 1 })], cd: [1, dim({ cd: 1 })],
  N: [1, dim({ kg: 1, m: 1, s: -2 })], J: [1, dim({ kg: 1, m: 2, s: -2 })], W: [1, dim({ kg: 1, m: 2, s: -3 })], Pa: [1, dim({ kg: 1, m: -1, s: -2 })],
  Hz: [1, dim({ s: -1 })], C: [1, dim({ A: 1, s: 1 })], V: [1, dim({ kg: 1, m: 2, s: -3, A: -1 })], Ω: [1, dim({ kg: 1, m: 2, s: -3, A: -2 })],
  L: [1e-3, dim({ m: 3 })], min: [60, dim({ s: 1 })], h: [3600, dim({ s: 1 })], t: [1000, dim({ kg: 1 })], bar: [1e5, dim({ kg: 1, m: -1, s: -2 })],
  eV: [1.602176634e-19, dim({ kg: 1, m: 2, s: -2 })], cal: [4.184, dim({ kg: 1, m: 2, s: -2 })], Wh: [3600, dim({ kg: 1, m: 2, s: -2 })], ha: [1e4, dim({ m: 2 })],
};
const PREFIX: Record<string, number> = { k: 1e3, M: 1e6, G: 1e9, T: 1e12, c: 1e-2, m: 1e-3, µ: 1e-6, u: 1e-6, n: 1e-9, p: 1e-12 };
/** Constants (value in SI). */
const CONST: Record<string, [number, Dim]> = {
  g: [9.80665, dim({ m: 1, s: -2 })], c: [299792458, dim({ m: 1, s: -1 })], G: [6.6743e-11, dim({ m: 3, kg: -1, s: -2 })],
  h: [6.62607015e-34, dim({ kg: 1, m: 2, s: -1 })], e: [1.602176634e-19, dim({ A: 1, s: 1 })], k: [1.380649e-23, dim({ kg: 1, m: 2, s: -2, K: -1 })],
  NA: [6.02214076e23, dim({ mol: -1 })], pi: [Math.PI, Z()], π: [Math.PI, Z()],
};
/** Names for results, most specific first. */
const NAMED: [string, Dim][] = [
  ['N', UNITS.N[1]], ['J', UNITS.J[1]], ['W', UNITS.W[1]], ['Pa', UNITS.Pa[1]], ['Hz', UNITS.Hz[1]], ['C', UNITS.C[1]], ['V', UNITS.V[1]], ['Ω', UNITS['Ω'][1]],
  ['m/s²', dim({ m: 1, s: -2 })], ['m/s', dim({ m: 1, s: -1 })], ['m³', dim({ m: 3 })], ['m²', dim({ m: 2 })], ['kg/m³', dim({ kg: 1, m: -3 })], ['N·s', dim({ kg: 1, m: 1, s: -1 })],
];
const BASE = ['m', 'kg', 's', 'A', 'K', 'mol', 'cd'];
const SUP: Record<string, string> = { '²': '2', '³': '3', '⁻': '-', '¹': '1' };

/** A unit symbol ("km", "m/s²" is parsed by the expression) → [factor, dim], or null. */
function unit(u: string): [number, Dim] | null {
  if (UNITS[u]) return UNITS[u];
  if (u === 'kg') return [1, dim({ kg: 1 })];
  const p = PREFIX[u[0]], rest = u.slice(1);
  if (p && rest && UNITS[rest]) return [p * UNITS[rest][0], UNITS[rest][1]];
  return null;
}
const same = (a: Dim, b: Dim) => a.every((x, i) => Math.abs(x - b[i]) < 1e-9);

/**
 * Evaluates an expression with units. Returns null when there is no unit or constant in it (a plain
 * number calculation is not ours) or it cannot be parsed; {error} when dimensions do not match.
 */
export function evalQuantity(src: string): { value: number, dim: Dim, label: string } | { error: string } | null {
  const s = src.replace(/[²³]/g, (c) => '^' + SUP[c]).replace(/[×·]/g, '*').replace(/,(\d)/g, '.$1');
  let i = 0, sawUnit = false;
  const ws = () => { while (/\s/.test(s[i] ?? '')) i++; };
  const primary = (): Q => {
    ws();
    if (s[i] === '(') { i++; const q = expr(); ws(); if (s[i] !== ')') throw new Error('paren'); i++; return pow(q); }
    const num = /^(\d+(?:\.\d+)?(?:e[-+]?\d+)?)/i.exec(s.slice(i));
    let q: Q = { v: 1, d: Z() };
    if (num) { q = { v: Number(num[1]), d: Z() }; i += num[1].length; ws(); }
    // A unit (or a constant when there was no number) right after.
    const id = /^([A-Za-zµπΩ_]+)/.exec(s.slice(i));
    if (id) {
      const name = id[1];
      const u = (num ? unit(name) : CONST[name] ?? unit(name)) as [number, Dim] | null;
      if (!u) { if (!num) throw new Error('name ' + name); return q; }
      i += name.length;
      sawUnit = true;
      let unitQ: Q = { v: u[0], d: u[1].slice() };
      unitQ = pow(unitQ);
      // "m/s²" right after a number belongs to the unit: 9.81 m/s² is one quantity.
      ws();
      if (num && s[i] === '/' && /^\/\s*[A-Za-zµΩ]/.test(s.slice(i))) {
        const j = i; i++; ws();
        const id2 = /^([A-Za-zµΩ]+)/.exec(s.slice(i));
        const u2 = id2 ? unit(id2[1]) : null;
        if (u2 && id2) { i += id2[1].length; const q2 = pow({ v: u2[0], d: u2[1].slice() }); unitQ = { v: unitQ.v / q2.v, d: unitQ.d.map((x, k) => x - q2.d[k]) }; }
        else i = j;
      }
      return { v: q.v * unitQ.v, d: q.d.map((x, k) => x + unitQ.d[k]) };
    }
    if (!num) throw new Error('number');
    return q;
  };
  const pow = (q: Q): Q => {
    ws();
    if (s[i] === '^') { i++; ws(); const m = /^-?\d+(?:\.\d+)?/.exec(s.slice(i)); if (!m) throw new Error('pow'); i += m[0].length; const n = Number(m[0]); return { v: q.v ** n, d: q.d.map((x) => x * n) }; }
    return q;
  };
  const term = (): Q => {
    let q = primary();
    for (;;) {
      ws();
      const op = s[i];
      if (op !== '*' && op !== '/') return q;
      i++;
      const r = primary();
      q = op === '*' ? { v: q.v * r.v, d: q.d.map((x, k) => x + r.d[k]) } : { v: q.v / r.v, d: q.d.map((x, k) => x - r.d[k]) };
    }
  };
  const expr = (): Q => {
    let q = term();
    for (;;) {
      ws();
      const op = s[i];
      if (op !== '+' && op !== '-') return q;
      i++;
      const r = term();
      if (!same(q.d, r.d)) throw Object.assign(new Error('dims'), { dims: true });
      q = { v: op === '+' ? q.v + r.v : q.v - r.v, d: q.d };
    }
  };
  try {
    const q = expr();
    ws();
    if (i < s.length || !sawUnit) return null;
    return { value: q.v, dim: q.d, label: label(q.d) };
  } catch (e) {
    if ((e as { dims?: boolean }).dims && sawUnit) return { error: 'dims' };
    return null;
  }
}

/** Name of a dimension: a derived unit, or base units with exponents ("kg·m²/s³"). */
export function label(d: Dim) {
  if (d.every((x) => x === 0)) return '';
  for (const [n, nd] of NAMED) if (same(d, nd)) return n;
  const sup = (n: number) => (n === 1 ? '' : String(n).replace(/-/g, '⁻').replace(/2/g, '²').replace(/3/g, '³'));
  const num = d.map((x, k) => (x > 0 ? BASE[k] + sup(x) : '')).filter(Boolean).join('·') || '1';
  const den = d.map((x, k) => (x < 0 ? BASE[k] + sup(-x) : '')).filter(Boolean).join('·');
  return den ? num + '/' + den : num;
}

/** Names of the constants (Turkish, English). */
const CONST_NAMES: Record<string, [string, string]> = {
  g: ['Yerçekimi ivmesi (standart)', 'Standard gravity'], c: ['Işık hızı', 'Speed of light'], G: ['Evrensel çekim sabiti', 'Gravitational constant'],
  h: ['Planck sabiti', 'Planck constant'], e: ['Temel yük', 'Elementary charge'], k: ['Boltzmann sabiti', 'Boltzmann constant'],
  NA: ['Avogadro sayısı', 'Avogadro constant'], pi: ['Pi', 'Pi'], π: ['Pi', 'Pi'],
};
/** A constant by its symbol: name, value and unit. */
export function constantInfo(sym: string, locale = 'tr') {
  const c = CONST[sym];
  if (!c) return null;
  const names = CONST_NAMES[sym] ?? [sym, sym];
  return { symbol: sym, name: locale.startsWith('tr') ? names[0] : names[1], value: c[0], unit: label(c[1]) };
}
