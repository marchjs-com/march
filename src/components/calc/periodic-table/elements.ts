// The 118 elements of PeriodicTable: symbol, English name (shown through t``; tr.ts has the Turkish names), standard
// atomic weight (IUPAC, rounded; the mass number of the most stable isotope for elements without a standard weight)
// and category. Group, period and block follow from the atomic number, so they are computed, not stored.
import { t } from "../../../core/i18n.ts";

/** The kind of an element, as the table colours it. @tr Bir elementin türü; tablo bununla renklendirir. */
export type ElementCategory = "alkali" | "alkaline-earth" | "transition" | "post-transition" | "metalloid" | "nonmetal" | "noble-gas" | "lanthanide" | "actinide" | "unknown";
/** s, p, d or f block. @tr s, p, d ya da f bloğu. */
export type ElementBlock = "s" | "p" | "d" | "f";
/** State at room temperature (20 °C, 1 atm). @tr Oda sıcaklığındaki hal (20 °C, 1 atm). */
export type ElementState = "solid" | "liquid" | "gas" | "unknown";

/** One chemical element. @tr Bir kimyasal element. */
export interface ChemicalElement {
  number: number;
  symbol: string;
  /** English name (translated where shown). */
  name: string;
  mass: number;
  category: ElementCategory;
  /** 1–18; null for the f-block rows. */
  group: number | null;
  period: number;
  block: ElementBlock;
  state: ElementState;
  /** Grid place: row 1–7 for the main table, 9 and 10 for the f-block rows; column 1–18 (f rows: 3–17). */
  row: number;
  col: number;
}

const CAT: Record<string, ElementCategory> = { a: "alkali", e: "alkaline-earth", t: "transition", p: "post-transition", m: "metalloid", n: "nonmetal", g: "noble-gas", l: "lanthanide", c: "actinide", u: "unknown" };
// symbol name mass category, one element per entry, in order of atomic number
const RAW = "H Hydrogen 1.008 n|He Helium 4.0026 g|Li Lithium 6.94 a|Be Beryllium 9.0122 e|B Boron 10.81 m|C Carbon 12.011 n|N Nitrogen 14.007 n|O Oxygen 15.999 n|F Fluorine 18.998 n|Ne Neon 20.18 g|"
  + "Na Sodium 22.99 a|Mg Magnesium 24.305 e|Al Aluminium 26.982 p|Si Silicon 28.085 m|P Phosphorus 30.974 n|S Sulfur 32.06 n|Cl Chlorine 35.45 n|Ar Argon 39.95 g|"
  + "K Potassium 39.098 a|Ca Calcium 40.078 e|Sc Scandium 44.956 t|Ti Titanium 47.867 t|V Vanadium 50.942 t|Cr Chromium 51.996 t|Mn Manganese 54.938 t|Fe Iron 55.845 t|Co Cobalt 58.933 t|Ni Nickel 58.693 t|Cu Copper 63.546 t|Zn Zinc 65.38 t|Ga Gallium 69.723 p|Ge Germanium 72.63 m|As Arsenic 74.922 m|Se Selenium 78.971 n|Br Bromine 79.904 n|Kr Krypton 83.798 g|"
  + "Rb Rubidium 85.468 a|Sr Strontium 87.62 e|Y Yttrium 88.906 t|Zr Zirconium 91.224 t|Nb Niobium 92.906 t|Mo Molybdenum 95.95 t|Tc Technetium 98 t|Ru Ruthenium 101.07 t|Rh Rhodium 102.91 t|Pd Palladium 106.42 t|Ag Silver 107.87 t|Cd Cadmium 112.41 t|In Indium 114.82 p|Sn Tin 118.71 p|Sb Antimony 121.76 m|Te Tellurium 127.6 m|I Iodine 126.9 n|Xe Xenon 131.29 g|"
  + "Cs Caesium 132.91 a|Ba Barium 137.33 e|La Lanthanum 138.91 l|Ce Cerium 140.12 l|Pr Praseodymium 140.91 l|Nd Neodymium 144.24 l|Pm Promethium 145 l|Sm Samarium 150.36 l|Eu Europium 151.96 l|Gd Gadolinium 157.25 l|Tb Terbium 158.93 l|Dy Dysprosium 162.5 l|Ho Holmium 164.93 l|Er Erbium 167.26 l|Tm Thulium 168.93 l|Yb Ytterbium 173.05 l|Lu Lutetium 174.97 l|"
  + "Hf Hafnium 178.49 t|Ta Tantalum 180.95 t|W Tungsten 183.84 t|Re Rhenium 186.21 t|Os Osmium 190.23 t|Ir Iridium 192.22 t|Pt Platinum 195.08 t|Au Gold 196.97 t|Hg Mercury 200.59 t|Tl Thallium 204.38 p|Pb Lead 207.2 p|Bi Bismuth 208.98 p|Po Polonium 209 p|At Astatine 210 m|Rn Radon 222 g|"
  + "Fr Francium 223 a|Ra Radium 226 e|Ac Actinium 227 c|Th Thorium 232.04 c|Pa Protactinium 231.04 c|U Uranium 238.03 c|Np Neptunium 237 c|Pu Plutonium 244 c|Am Americium 243 c|Cm Curium 247 c|Bk Berkelium 247 c|Cf Californium 251 c|Es Einsteinium 252 c|Fm Fermium 257 c|Md Mendelevium 258 c|No Nobelium 259 c|Lr Lawrencium 266 c|"
  + "Rf Rutherfordium 267 t|Db Dubnium 268 t|Sg Seaborgium 269 t|Bh Bohrium 270 t|Hs Hassium 277 t|Mt Meitnerium 278 u|Ds Darmstadtium 281 u|Rg Roentgenium 282 u|Cn Copernicium 285 t|Nh Nihonium 286 u|Fl Flerovium 289 u|Mc Moscovium 290 u|Lv Livermorium 293 u|Ts Tennessine 294 u|Og Oganesson 294 u";
const GASES = new Set(["H", "He", "N", "O", "F", "Ne", "Cl", "Ar", "Kr", "Xe", "Rn"]);
const LIQUIDS = new Set(["Br", "Hg"]);
const ENDS = [0, 2, 10, 18, 36, 54, 86, 118];

/** Where an atomic number sits: period, group (null in the f-block), block and grid place. @tr Bir atom numarasının yeri: periyot, grup (f bloğunda null), blok ve ızgara yeri. */
export function placeOf(z: number): Pick<ChemicalElement, "group" | "period" | "block" | "row" | "col"> {
  const period = ENDS.findIndex((e) => z <= e);
  const i = z - (ENDS[period - 1] ?? 0) - 1, len = (ENDS[period] ?? 0) - (ENDS[period - 1] ?? 0);
  let group: number | null;
  if (period === 1) group = i === 0 ? 1 : 18;
  else if (len === 8) group = i < 2 ? i + 1 : i + 11;
  else if (len === 18) group = i + 1;
  else group = i < 2 ? i + 1 : i <= 16 ? null : i - 13;
  const block: ElementBlock = group == null ? "f" : group <= 2 || z === 2 ? "s" : group <= 12 ? "d" : "p";
  return group == null ? { group, period, block, row: period + 3, col: i + 1 } : { group, period, block, row: period, col: group };
}

let cache: ChemicalElement[] | null = null;
/** Every element, by atomic number. @tr Atom numarasına göre bütün elementler. */
export function elements(): readonly ChemicalElement[] {
  return (cache ??= RAW.split("|").map((s, k) => {
    const [symbol = "", name = "", mass = "0", c = "u"] = s.split(" ");
    return { number: k + 1, symbol, name, mass: Number(mass), category: CAT[c] ?? "unknown", state: GASES.has(symbol) ? "gas" : LIQUIDS.has(symbol) ? "liquid" : k + 1 > 108 ? "unknown" : "solid", ...placeOf(k + 1) };
  }));
}

/** The categories in the order of the legend. @tr Göstergedeki sırasıyla kategoriler. */
export const ELEMENT_CATEGORIES: readonly ElementCategory[] = ["alkali", "alkaline-earth", "transition", "post-transition", "metalloid", "nonmetal", "noble-gas", "lanthanide", "actinide", "unknown"];

/** The translated name of a category. @tr Bir kategorinin çevrilmiş adı. */
export function categoryName(c: ElementCategory): string {
  switch (c) {
    case "alkali": return t`Alkali metal`;
    case "alkaline-earth": return t`Alkaline earth metal`;
    case "transition": return t`Transition metal`;
    case "post-transition": return t`Post-transition metal`;
    case "metalloid": return t`Metalloid`;
    case "nonmetal": return t`Nonmetal`;
    case "noble-gas": return t`Noble gas`;
    case "lanthanide": return t`Lanthanide`;
    case "actinide": return t`Actinide`;
    default: return t`Unknown properties`;
  }
}
/** The translated name of a state. @tr Bir halin çevrilmiş adı. */
export function stateName(s: ElementState): string {
  return s === "gas" ? t`Gas` : s === "liquid" ? t`Liquid` : s === "solid" ? t`Solid` : t`Unknown`;
}
