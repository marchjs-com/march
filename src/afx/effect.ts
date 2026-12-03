// Audio effects (march/afx): each one a small Web Audio graph — native nodes where the browser has them (biquads,
// convolver, delay, compressor, panner), an AudioWorklet where it does not (pitch, de-esser, noise reduction…). An effect
// value is plain JSON ({ type, params, on?, mix? }) like a video filter, so a chain can be saved, shared and reordered;
// the implementation is found by type (registered when its module is imported: march/afx/effects/<name>).
//   import { compressor } from "march/afx/effects/compressor";   compressor({ threshold: -24 })
import type { MaybeFn } from "../core/util.ts";

/** Numeric knob / slider. @tr Sayısal düğme / kaydırıcı. */
export interface AudioNumberParam { kind?: "number" | undefined; min: number; max: number; step?: number | undefined; unit?: string | undefined; centered?: boolean | undefined; log?: boolean | undefined; label?: string | undefined }
/** One of a few named values. @tr Birkaç adlı değerden biri. */
export interface AudioChoiceParam { kind: "choice"; options: readonly string[]; labels?: readonly string[] | undefined; label?: string | undefined }
/** On / off. @tr Açık / kapalı. */
export interface AudioBoolParam { kind: "bool"; label?: string | undefined }
/** A file (impulse response, sample) or other data, not a knob. @tr Bir dosya ya da veri, düğme değil. */
export interface AudioDataParam { kind: "file" | "data"; accept?: string | undefined; label?: string | undefined }
export type AudioParamSpec = AudioNumberParam | AudioChoiceParam | AudioBoolParam | AudioDataParam;

/** Effect families (the picker groups by them). @tr Efekt aileleri. */
export type AudioGroup = "eq" | "dynamics" | "space" | "modulation" | "pitch" | "character" | "speech" | "repair" | "mastering"
  | "voice" | "music" | "access" | "utility" | (string & {});

/** A running effect: a graph between `input` and `output`. @tr Çalışan bir efekt: `input` ile `output` arasında bir çizge. */
export interface EffectNode<P extends object = Record<string, unknown>> {
  input: AudioNode;
  output: AudioNode;
  /** Apply new params (smoothly, over `ramp` seconds where a param can glide). */
  set(p: P, ramp?: number): void;
  /** Disconnect and free. */
  dispose(): void;
  /** Gain reduction now in dB (dynamics meters), when it has one. */
  reduction?: (() => number) | undefined;
  /** Readings an effect exposes (detected BPM, key, LUFS…). */
  read?: (() => Record<string, unknown>) | undefined;
}

/** An audio effect's implementation. @tr Bir ses efektinin uygulaması. */
export interface AudioEffectDef<P extends object = Record<string, unknown>> {
  type: string;
  /** English name (shown through t``). */
  label: string;
  group: AudioGroup;
  defaults: P;
  params?: { readonly [K in keyof P]?: AudioParamSpec } | undefined;
  /** Does this setting change nothing (bypassed)? */
  identity?: ((p: P) => boolean) | undefined;
  /** Build the graph (async when it loads a worklet). */
  create(ctx: BaseAudioContext, p: P): EffectNode<P> | Promise<EffectNode<P>>;
  /** Dry / wet when a step gives no `mix` (reverb and delay output only the wet sound: 0.3 suits them). Default 1. */
  mix?: number | undefined;
  /** Seconds of sound it keeps after the input stops (reverb, delay): offline renders add it. */
  tail?: ((p: P) => number) | undefined;
  /** Short English description (picker tooltip, docs). */
  desc?: string | undefined;
}

/** One step of an effect chain: plain JSON. @tr Efekt zincirinin bir adımı: düz JSON. */
export interface AudioEffect<P extends object = Record<string, unknown>> {
  type: string;
  params: P;
  id?: string | undefined;
  /** false: bypassed (kept in the chain). */
  on?: boolean | undefined;
  /** Dry / wet 0–1 (default 1). */
  mix?: number | undefined;
}

const registry = new Map<string, AudioEffectDef>();
const loaders = new Map<string, () => Promise<unknown>>();

/** Register an effect (its module does this when imported); returns a maker `name(params?)`. @tr Bir efekt kaydet; değer yapan bir işlev döndürür. */
export function defineAudioEffect<P extends object>(def: AudioEffectDef<P>): ((params?: Partial<P>, o?: Omit<AudioEffect, "type" | "params">) => AudioEffect<P>) & { def: AudioEffectDef<P> } {
  registry.set(def.type, def as unknown as AudioEffectDef);
  const make = (params?: Partial<P>, o?: Omit<AudioEffect, "type" | "params">): AudioEffect<P> => ({ ...o, type: def.type, params: { ...def.defaults, ...params } as P });
  return Object.assign(make, { def });
}
/** The registered implementation of a type. @tr Bir türün kayıtlı uygulaması. */
export const audioEffectDef = (type: string): AudioEffectDef | undefined => registry.get(type);
/** Every registered effect type. @tr Kayıtlı her efekt türü. */
export const audioEffectTypes = (): string[] => [...registry.keys()];
/** How to load a type met in saved JSON. @tr Kayıtlı JSON'daki bir türün nasıl yükleneceği. */
export function audioEffectLoader(type: string, load: () => Promise<unknown>): void { loaders.set(type, load); }
/** Load every implementation a chain needs. @tr Bir zincirin gerektirdiği her uygulamayı yükle. */
export async function ensureAudioEffects(list: readonly AudioEffect[]): Promise<void> {
  await Promise.all(list.filter((f) => !registry.has(f.type) && loaders.has(f.type)).map((f) => loaders.get(f.type)!()));
}

/** Glide an AudioParam to a value (setTargetAtTime; immediate when ramp is 0). @tr Bir AudioParam'ı bir değere kaydır. */
export function glide(param: AudioParam, value: number, ctx: BaseAudioContext, ramp = 0.02): void {
  if (!Number.isFinite(value)) return;
  if (ramp <= 0) { param.cancelScheduledValues(ctx.currentTime); param.value = value; return; }
  param.cancelScheduledValues(ctx.currentTime);
  param.setTargetAtTime(value, ctx.currentTime, ramp / 3);
}
/** dB → linear gain. @tr dB → doğrusal kazanç. */
export const dbToGain = (db: number): number => 10 ** (db / 20);
/** Linear gain → dB (−Infinity for 0). @tr Doğrusal kazanç → dB. */
export const gainToDb = (g: number): number => 20 * Math.log10(Math.max(1e-12, g));

/** A chain as given to effectChain: a list or an accessor of one. @tr effectChain'e verilen zincir. */
export type EffectList = MaybeFn<readonly AudioEffect[]>;
