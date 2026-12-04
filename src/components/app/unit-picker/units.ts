// Units of UnitPicker: seven dimensions, metric and imperial (US customary) units, exact factors to one base unit
// per dimension (temperature by functions). English names go through t`` (tr.ts has Turkish); numbers are formatted
// with Intl in the active locale.
import { t } from "../../../core/i18n.ts";

export type UnitDimension = "length" | "mass" | "temperature" | "volume" | "speed" | "area" | "data";
export type UnitSystem = "metric" | "imperial";

/** One unit. */
export interface Unit {
  /** Its id, also the value of the picker ("km", "lb", "degF"). */
  id: string;
  dimension: UnitDimension;
  /** Metric or imperial; none: belongs to both (bytes). */
  system?: UnitSystem | undefined;
  /** The short sign ("km", "°F", "MiB"). */
  symbol: string;
  /** Its English name (shown through t``). */
  name: string;
  /** Size in the base unit of the dimension (m, kg, L, m/s, m², B); temperature uses `to` / `from`. */
  factor?: number | undefined;
  /** To the base unit (°C) and back, for units that are not a plain factor. */
  to?: ((v: number) => number) | undefined;
  from?: ((v: number) => number) | undefined;
}

const u = (id: string, dimension: UnitDimension, system: UnitSystem | undefined, symbol: string, name: string, factor: number): Unit => ({ id, dimension, system, symbol, name, factor });
/** Every built-in unit, smallest first in each dimension and system. */
export const UNITS: readonly Unit[] = [
  u("mm", "length", "metric", "mm", "Millimetre", 0.001), u("cm", "length", "metric", "cm", "Centimetre", 0.01), u("m", "length", "metric", "m", "Metre", 1), u("km", "length", "metric", "km", "Kilometre", 1000),
  u("in", "length", "imperial", "in", "Inch", 0.0254), u("ft", "length", "imperial", "ft", "Foot", 0.3048), u("yd", "length", "imperial", "yd", "Yard", 0.9144), u("mi", "length", "imperial", "mi", "Mile", 1609.344),
  u("mg", "mass", "metric", "mg", "Milligram", 1e-6), u("g", "mass", "metric", "g", "Gram", 0.001), u("kg", "mass", "metric", "kg", "Kilogram", 1), u("t", "mass", "metric", "t", "Tonne", 1000),
  u("oz", "mass", "imperial", "oz", "Ounce", 0.028349523125), u("lb", "mass", "imperial", "lb", "Pound", 0.45359237), u("st", "mass", "imperial", "st", "Stone", 6.35029318),
  { id: "degC", dimension: "temperature", system: "metric", symbol: "°C", name: "Celsius", factor: 1 },
  { id: "K", dimension: "temperature", system: "metric", symbol: "K", name: "Kelvin", to: (v) => v - 273.15, from: (v) => v + 273.15 },
  { id: "degF", dimension: "temperature", system: "imperial", symbol: "°F", name: "Fahrenheit", to: (v) => ((v - 32) * 5) / 9, from: (v) => (v * 9) / 5 + 32 },
  u("ml", "volume", "metric", "ml", "Millilitre", 0.001), u("l", "volume", "metric", "L", "Litre", 1), u("m3", "volume", "metric", "m³", "Cubic metre", 1000),
  u("tsp", "volume", "imperial", "tsp", "Teaspoon", 0.00492892159375), u("tbsp", "volume", "imperial", "tbsp", "Tablespoon", 0.01478676478125), u("floz", "volume", "imperial", "fl oz", "Fluid ounce", 0.0295735295625),
  u("cup", "volume", "imperial", "cup", "Cup", 0.2365882365), u("pt", "volume", "imperial", "pt", "Pint", 0.473176473), u("gal", "volume", "imperial", "gal", "Gallon", 3.785411784),
  u("mps", "speed", "metric", "m/s", "Metres per second", 1), u("kmh", "speed", "metric", "km/h", "Kilometres per hour", 1 / 3.6),
  u("fps", "speed", "imperial", "ft/s", "Feet per second", 0.3048), u("mph", "speed", "imperial", "mph", "Miles per hour", 0.44704), u("kn", "speed", undefined, "kn", "Knot", 1852 / 3600),
  u("cm2", "area", "metric", "cm²", "Square centimetre", 1e-4), u("m2", "area", "metric", "m²", "Square metre", 1), u("ha", "area", "metric", "ha", "Hectare", 1e4), u("km2", "area", "metric", "km²", "Square kilometre", 1e6),
  u("ft2", "area", "imperial", "ft²", "Square foot", 0.09290304), u("yd2", "area", "imperial", "yd²", "Square yard", 0.83612736), u("ac", "area", "imperial", "ac", "Acre", 4046.8564224), u("mi2", "area", "imperial", "mi²", "Square mile", 2589988.110336),
  u("B", "data", undefined, "B", "Byte", 1), u("kB", "data", "metric", "kB", "Kilobyte", 1e3), u("MB", "data", "metric", "MB", "Megabyte", 1e6), u("GB", "data", "metric", "GB", "Gigabyte", 1e9), u("TB", "data", "metric", "TB", "Terabyte", 1e12),
  u("KiB", "data", undefined, "KiB", "Kibibyte", 1024), u("MiB", "data", undefined, "MiB", "Mebibyte", 1048576), u("GiB", "data", undefined, "GiB", "Gibibyte", 1073741824), u("TiB", "data", undefined, "TiB", "Tebibyte", 1099511627776),
];

/** The dimensions, in the order a picker shows them. */
export const UNIT_DIMENSIONS: readonly UnitDimension[] = ["length", "mass", "temperature", "volume", "speed", "area", "data"];
/** The translated name of a dimension. */
export function dimensionName(d: UnitDimension): string {
  switch (d) {
    case "length": return t`Length`;
    case "mass": return t`Mass`;
    case "temperature": return t`Temperature`;
    case "volume": return t`Volume`;
    case "speed": return t`Speed`;
    case "area": return t`Area`;
    default: return t`Data`;
  }
}
/** The translated name of a unit. */
export const unitName = (x: Unit): string => t(x.name);

/** Find a unit by its id in `units` (default the built-in ones). */
export const unitOf = (id: string | null | undefined, units: readonly Unit[] = UNITS): Unit | undefined => (id ? units.find((x) => x.id === id) : undefined);

const toBase = (v: number, x: Unit): number => (x.to ? x.to(v) : v * (x.factor ?? 1));
const fromBase = (v: number, x: Unit): number => (x.from ? x.from(v) : v / (x.factor ?? 1));
/** Convert a value between two units of one dimension: `convert(1, "mi", "km")` → 1.609344. NaN across dimensions. */
export function convert(value: number, from: string | Unit, to: string | Unit, units: readonly Unit[] = UNITS): number {
  const a = typeof from === "string" ? unitOf(from, units) : from, b = typeof to === "string" ? unitOf(to, units) : to;
  if (!a || !b || a.dimension !== b.dimension) return Number.NaN;
  return fromBase(toBase(value, a), b);
}

/** The unit of the other system closest in size (the one a conversion line shows): mi → km, °C → °F, kg → lb. */
export function counterpart(x: Unit, units: readonly Unit[] = UNITS): Unit | undefined {
  const other = units.filter((y) => y.dimension === x.dimension && y.id !== x.id && (x.system ? y.system !== x.system && y.system : y.system === "metric"));
  if (!other.length) return undefined;
  if (x.dimension === "temperature") return other.find((y) => y.id === (x.id === "degF" ? "degC" : "degF")) ?? other[0];
  const size = Math.log(toBase(1, x));
  return other.reduce((best, y) => (Math.abs(Math.log(toBase(1, y)) - size) < Math.abs(Math.log(toBase(1, best)) - size) ? y : best));
}

const IMPERIAL_REGIONS = new Set(["US", "LR", "MM"]);
/** The measuring system of a locale: imperial in the United States, Liberia and Myanmar, metric elsewhere. */
export function localeSystem(loc?: string): UnitSystem {
  try {
    const region = new Intl.Locale(loc ?? globalThis.navigator?.language ?? "en").maximize().region;
    return region && IMPERIAL_REGIONS.has(region) ? "imperial" : "metric";
  } catch { return "metric"; }
}
