// Units and conversions for value editors. A dimension maps unit symbols to
// a factor to its base unit (or to/from functions for affine units such as
// temperature). Pure module: tested without a DOM.

export type UnitDef = { factor?: number, to?: (v: number) => number, from?: (v: number) => number, label?: string };
export type Dimension = { name: string, base: string, units: Record<string, UnitDef>, decimals?: number };

export const DIMENSIONS: Record<string, Dimension> = {
  angle: { name: 'angle', base: 'deg', units: { deg: { factor: 1 }, rad: { factor: 180 / Math.PI }, grad: { factor: 0.9 }, turn: { factor: 360 } } },
  temperature: {
    name: 'temperature', base: 'C',
    units: {
      '°C': { to: (v) => v, from: (v) => v },
      '°F': { to: (v) => ((v - 32) * 5) / 9, from: (v) => (v * 9) / 5 + 32 },
      K: { to: (v) => v - 273.15, from: (v) => v + 273.15 },
    },
  },
  cssLength: {
    name: 'cssLength', base: 'px',
    units: { px: { factor: 1 }, rem: { factor: 16 }, pt: { factor: 4 / 3 }, pc: { factor: 16 }, in: { factor: 96 }, cm: { factor: 96 / 2.54 }, mm: { factor: 96 / 25.4 }, Q: { factor: 96 / 101.6 } },
  },
  duration: { name: 'duration', base: 'ms', units: { ms: { factor: 1 }, s: { factor: 1000 }, min: { factor: 60000 }, h: { factor: 3600000 } } },
  length: { name: 'length', base: 'm', units: { mm: { factor: 1e-3 }, cm: { factor: 1e-2 }, m: { factor: 1 }, km: { factor: 1e3 }, in: { factor: 0.0254 }, ft: { factor: 0.3048 }, yd: { factor: 0.9144 }, mi: { factor: 1609.344 }, nmi: { factor: 1852 } } },
  area: { name: 'area', base: 'm²', units: { 'cm²': { factor: 1e-4 }, 'm²': { factor: 1 }, 'm^2': { factor: 1 }, dönüm: { factor: 1000 }, ha: { factor: 1e4 }, 'km²': { factor: 1e6 }, 'km^2': { factor: 1e6 }, 'ft²': { factor: 0.09290304 }, acre: { factor: 4046.8564224 }, 'mi²': { factor: 2589988.110336 } } },
  mass: { name: 'mass', base: 'kg', units: { mg: { factor: 1e-6 }, g: { factor: 1e-3 }, kg: { factor: 1 }, t: { factor: 1e3 }, oz: { factor: 0.028349523125 }, lb: { factor: 0.45359237 } } },
  speed: { name: 'speed', base: 'm/s', units: { 'm/s': { factor: 1 }, 'km/h': { factor: 1 / 3.6 }, mph: { factor: 0.44704 }, kn: { factor: 0.514444 } } },
  acceleration: { name: 'acceleration', base: 'm/s²', units: { 'm/s²': { factor: 1 }, 'm/s^2': { factor: 1 }, 'ft/s²': { factor: 0.3048 }, g: { factor: 9.80665, label: 'g₀' } } },
  force: { name: 'force', base: 'N', units: { N: { factor: 1 }, kN: { factor: 1e3 }, lbf: { factor: 4.4482216152605 }, dyn: { factor: 1e-5 } } },
  pressure: { name: 'pressure', base: 'Pa', units: { Pa: { factor: 1 }, hPa: { factor: 100 }, kPa: { factor: 1e3 }, MPa: { factor: 1e6 }, bar: { factor: 1e5 }, atm: { factor: 101325 }, psi: { factor: 6894.757293168 }, mmHg: { factor: 133.322387415 } } },
  energy: { name: 'energy', base: 'J', units: { J: { factor: 1 }, kJ: { factor: 1e3 }, cal: { factor: 4.184 }, kcal: { factor: 4184 }, Wh: { factor: 3600 }, kWh: { factor: 3.6e6 }, eV: { factor: 1.602176634e-19 } } },
  power: { name: 'power', base: 'W', units: { W: { factor: 1 }, kW: { factor: 1e3 }, MW: { factor: 1e6 }, hp: { factor: 745.699872 } } },
  frequency: { name: 'frequency', base: 'Hz', units: { Hz: { factor: 1 }, kHz: { factor: 1e3 }, MHz: { factor: 1e6 }, GHz: { factor: 1e9 } } },
  data: { name: 'data', base: 'B', units: { B: { factor: 1 }, KB: { factor: 1e3 }, MB: { factor: 1e6 }, GB: { factor: 1e9 }, TB: { factor: 1e12 }, KiB: { factor: 1024 }, MiB: { factor: 1024 ** 2 }, GiB: { factor: 1024 ** 3 } } },
};

export function convert(dim: Dimension, v: number, from: string, to: string) {
  const a = dim.units[from], b = dim.units[to];
  if (!a || !b) return NaN;
  const base = a.to ? a.to(v) : v * (a.factor as number);
  return b.from ? b.from(base) : base / (b.factor as number);
}

/** Dimension that has this unit (the first one; ambiguous symbols prefer `prefer`). */
export function dimensionOf(unit: string, prefer: string[] = []) {
  for (const p of prefer) if (DIMENSIONS[p]?.units[unit]) return DIMENSIONS[p];
  return Object.values(DIMENSIONS).find((d) => d.units[unit]) ?? null;
}

/**
 * Formats a number like the source did: keeps the original decimal count
 * when possible, trims trailing zeros, never uses exponent for normal sizes.
 */
export function formatNumber(v: number, maxDecimals = 4) {
  if (!isFinite(v)) return String(v);
  const abs = Math.abs(v);
  if (abs !== 0 && (abs < 1e-6 || abs >= 1e15)) return v.toExponential(3).replace(/\.?0+e/, 'e');
  let s = v.toFixed(maxDecimals);
  if (s.includes('.')) s = s.replace(/0+$/, '').replace(/\.$/, '');
  return s === '-0' ? '0' : s;
}

/** Number of decimals in a numeric literal. */
export const decimalsOf = (s: string) => (/\.(\d+)/.exec(s)?.[1].length ?? 0);

/** A sensible drag/slider step for a value written with these decimals. */
export function stepFor(literal: string) {
  const d = decimalsOf(literal);
  return d ? 10 ** -d : 1;
}
