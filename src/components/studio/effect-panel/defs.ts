// One view over audio effects (march/afx) and video filters (march/vfx) for the effect UIs: a definition by kind and
// type, param specs in one shape, value text with units. Pure (no DOM).
import { audioEffectDef, audioEffectTypes } from "../../../afx/effect.ts";
import { videoFilterDef, videoFilterTypes } from "../../../vfx/filter.ts";

/** Which engine an effect UI edits. @tr Bir efekt arayüzünün düzenlediği motor. */
export type FxKind = "audio" | "video";
/** A step of either chain. @tr İki zincirden birinin adımı. */
export interface FxStep { type: string; params: Record<string, unknown>; id?: string | undefined; on?: boolean | undefined; mix?: number | undefined; [k: string]: unknown }
/** A param spec in the shape both engines share. @tr İki motorun paylaştığı biçimde bir parametre tanımı. */
export interface FxParam {
  kind?: string | undefined; min?: number; max?: number; step?: number | undefined; unit?: string | undefined; centered?: boolean | undefined;
  log?: boolean | undefined; options?: readonly string[]; labels?: readonly string[] | undefined; label?: string | undefined; accept?: string | undefined;
}
/** A definition as the UIs see it. @tr Arayüzlerin gördüğü tanım. */
export interface FxDef { type: string; label: string; group: string; desc?: string | undefined; defaults: Record<string, unknown>; params: Record<string, FxParam>; flashes?: boolean | undefined }

/** The definition of a type (undefined until its module is loaded). @tr Bir türün tanımı. */
export function fxDef(kind: FxKind, type: string): FxDef | undefined {
  const d = kind === "audio" ? audioEffectDef(type) : videoFilterDef(type);
  if (!d) return undefined;
  return { type: d.type, label: d.label, group: d.group, desc: d.desc, defaults: d.defaults as Record<string, unknown>, params: (d.params ?? {}) as Record<string, FxParam>, flashes: (d as { flashes?: boolean }).flashes };
}
/** Every registered type of a kind. @tr Bir türdeki kayıtlı her tip. */
export const fxTypes = (kind: FxKind): string[] => (kind === "audio" ? audioEffectTypes() : videoFilterTypes().filter((t) => !t.startsWith("__")));

/** What control a param gets. @tr Bir parametrenin aldığı denetim. */
export function controlOf(spec: FxParam | undefined, value: unknown): "number" | "choice" | "bool" | "color" | "point" | "text" | "file" | "none" {
  const k = spec?.kind;
  if (k === "choice") return "choice";
  if (k === "bool" || typeof value === "boolean") return "bool";
  if (k === "color") return "color";
  if (k === "point") return "point";
  if (k === "text") return "text";
  if (k === "file") return "file";
  if (k === "data" || k === "media") return "none";
  if (typeof value === "number" && spec?.min != null && spec.max != null) return "number";
  return "none";
}

/** Decimals that show a step (0.01 → 2). @tr Bir adımı gösteren ondalık sayısı. */
export const decimalsOf = (step: number | undefined): number => {
  if (!step || step >= 1) return 0;
  return Math.min(4, Math.max(0, Math.ceil(-Math.log10(step) - 1e-9)));
};
/** A value with its unit ("-12.5 dB", "40 %", "1/4"). @tr Birimiyle bir değer. */
export function formatParam(v: number, spec: FxParam | undefined, locale?: string): string {
  const d = decimalsOf(spec?.step);
  const n = new Intl.NumberFormat(locale, { minimumFractionDigits: d, maximumFractionDigits: d }).format(v);
  const u = spec?.unit;
  return u ? (u === ":1" || u === "×" || u === "%" ? `${n}${u === ":1" ? ":1" : u}` : `${n} ${u}`) : n;
}
/** A camelCase / kebab key as words ("preDelay" → "Pre delay"). @tr Bir anahtar sözcükler olarak. */
export const humanize = (key: string): string => {
  const s = key.replace(/[-_]/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase();
  return s.charAt(0).toUpperCase() + s.slice(1);
};
/** A step with one param changed (a new object: chains compare by identity). @tr Bir parametresi değişmiş adım. */
export const withParam = <S extends FxStep>(step: S, key: string, v: unknown): S => ({ ...step, params: { ...step.params, [key]: v } });
/** Is a param at its default? @tr Bir parametre varsayılanında mı? */
export const isDefault = (def: FxDef, key: string, v: unknown): boolean => JSON.stringify(def.defaults[key]) === JSON.stringify(v);
