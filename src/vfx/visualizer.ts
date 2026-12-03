// Music visualizer: named presets built from the generative filters, the waveform ring, the spectrum bars and the
// warp feedback, and `visualize()`, which turns the sound of this frame (bands from march/audio, a beat flag) into the
// filter list to render: each preset says which params each band drives (`react`), bands are smoothed (fast attack,
// slow release), a beat kicks an envelope and may rotate the palette or flip the spin. `crossfade()` blends two
// presets' lists while switching.
//   const list = visualize(VISUALIZER_PRESETS[0], audio.bands(), audio.beat(), t, { wave, spectrum });
import { hexRgb, videoFilterDef, type NumberParam, type VideoFilter } from "./filter.ts";
import { flowField } from "./filters/flow-field.ts";
import { reactionDiffusion } from "./filters/reaction-diffusion.ts";
import { fractal } from "./filters/fractal.ts";
import { voronoi } from "./filters/voronoi.ts";
import { noiseTexture } from "./filters/noise-texture.ts";
import { warp } from "./filters/warp.ts";
import { waveformRing, WAVE_SAMPLES } from "./filters/waveform-ring.ts";
import { spectrumBars, SPECTRUM_BANDS } from "./filters/spectrum-bars.ts";
import { clamp } from "../core/util.ts";

/** The sound of one frame, each 0–1. @tr Bir karenin sesi, her biri 0–1. */
export interface Bands { bass: number; mid: number; treble: number; level: number }
type BandKey = keyof Bands;
/**
 * Param paths a band drives: "<filter id>.<param>" adds the band (0–1) to the param's base value, "<id>.<param>*k"
 * adds band × k (k may be negative); the result is kept inside the param's range.
 */
export interface VisualizerReact { bass?: string[]; mid?: string[]; treble?: string[]; level?: string[]; beat?: string[] }
/** A visualizer preset. @tr Bir görselleştirici hazır ayarı. */
export interface VisualizerPreset {
  id: string;
  /** English name. */
  label: string;
  /** The filter list at rest (every filter has an id: "<preset>:<name>"). The first one covers the frame (blend replace). */
  filters: VideoFilter[];
  react: VisualizerReact;
  /** What a beat changes besides the `react.beat` params: rotate the palette colours, flip the warp's spin, nothing. */
  onBeat?: "palette" | "spin" | "none" | undefined;
}

// the makers are typed per filter; here any params object will do
type Maker = (p?: Record<string, unknown>, o?: { id?: string }) => VideoFilter;
const F = (make: Maker, id: string, p: Record<string, unknown> = {}): VideoFilter => make(p, { id });
const m = {
  flow: flowField as unknown as Maker, rd: reactionDiffusion as unknown as Maker, fractal: fractal as unknown as Maker,
  voronoi: voronoi as unknown as Maker, noise: noiseTexture as unknown as Maker, warp: warp as unknown as Maker,
  ring: waveformRing as unknown as Maker, bars: spectrumBars as unknown as Maker,
};
const bands4 = (id: string, f: string): VisualizerReact => ({ bass: [`${id}:${f}.bass`], mid: [`${id}:${f}.mid`], treble: [`${id}:${f}.treble`], level: [`${id}:${f}.level`] });
const join = (...r: VisualizerReact[]): VisualizerReact => {
  const out: VisualizerReact = {};
  for (const x of r) for (const k of ["bass", "mid", "treble", "level", "beat"] as const) if (x[k]) out[k] = [...(out[k] ?? []), ...x[k]!];
  return out;
};

/** Our presets. @tr Hazır ayarlarımız. */
export const VISUALIZER_PRESETS: readonly VisualizerPreset[] = [
  {
    id: "ember-drift", label: "Ember Drift", onBeat: "spin",
    filters: [
      F(m.flow, "ember-drift:flow", { colorA: "#12060a", colorB: "#ff6a2b", colorC: "#ffd27a", decay: 0.97, flow: 0.55, scale: 1.6 }),
      F(m.warp, "ember-drift:warp", { zoom: 1.006, rotation: 0.15, warp: 0.25, decay: 0.55, hue: 0.02 }),
    ],
    react: join(bands4("ember-drift", "flow"), { bass: ["ember-drift:warp.zoom*0.02"], mid: ["ember-drift:warp.rotation*0.6"], beat: ["ember-drift:warp.decay*0.2"] }),
  },
  {
    id: "coral-pulse", label: "Coral Pulse", onBeat: "palette",
    filters: [
      F(m.rd, "coral-pulse:rd", { preset: "coral", colorA: "#04161c", colorB: "#ff7a59", colorC: "#ffe9d6", relief: 0.6 }),
      F(m.ring, "coral-pulse:ring", { radius: 0.3, gain: 0.6, thickness: 0.6, glow: 0.35, opacity: 0.55, colorA: "#ffd1c2", colorB: "#ff7a59", colorC: "#ffffff" }),
    ],
    react: join(bands4("coral-pulse", "rd"), { bass: ["coral-pulse:ring.bass"], level: ["coral-pulse:ring.level", "coral-pulse:ring.opacity*0.4"] }),
  },
  {
    id: "julia-bloom", label: "Julia Bloom", onBeat: "palette",
    filters: [
      F(m.fractal, "julia-bloom:fractal", { kind: "julia", speed: 0.6, spin: 0.25 }),
      F(m.warp, "julia-bloom:warp", { zoom: 0.996, rotation: 0.4, warp: 0.15, decay: 0.45, hue: 0.05 }),
    ],
    react: join(bands4("julia-bloom", "fractal"), { mid: ["julia-bloom:warp.rotation*1.2"], level: ["julia-bloom:warp.decay*0.15"], beat: ["julia-bloom:warp.zoom*0.015"] }),
  },
  {
    id: "prism-cells", label: "Prism Cells", onBeat: "palette",
    filters: [
      F(m.voronoi, "prism-cells:cells", { scale: 6, edge: 0.35, glow: 0.7 }),
      F(m.bars, "prism-cells:bars", { shape: "circular", radius: 0.16, height: 0.7, opacity: 0.9 }),
    ],
    react: join(bands4("prism-cells", "cells"), { bass: ["prism-cells:bars.bass"], mid: ["prism-cells:bars.mid"], treble: ["prism-cells:bars.treble"], level: ["prism-cells:bars.level"] }),
  },
  {
    id: "tidal-ring", label: "Tidal Ring", onBeat: "spin",
    filters: [
      F(m.noise, "tidal-ring:sea", { kind: "domain-warp", colorA: "#020814", colorB: "#0e3d6b", colorC: "#7fd8ff", contrast: 1.1, speed: 0.25 }),
      F(m.ring, "tidal-ring:ring", { radius: 0.2, gain: 1.2, thickness: 1.2, colorA: "#9ff3ff", colorB: "#4f9dff", colorC: "#ffffff" }),
      F(m.warp, "tidal-ring:warp", { zoom: 1.01, rotation: 0.3, warp: 0.35, decay: 0.6, hue: 0.03 }),
    ],
    react: join(bands4("tidal-ring", "sea"), bands4("tidal-ring", "ring"), { bass: ["tidal-ring:warp.zoom*0.03"], mid: ["tidal-ring:warp.mid"], beat: ["tidal-ring:ring.thickness*1.5"] }),
  },
  {
    id: "neon-skyline", label: "Neon Skyline", onBeat: "palette",
    filters: [
      F(m.noise, "neon-skyline:haze", { kind: "fbm", colorA: "#07020f", colorB: "#2a0b45", colorC: "#5a1f73", contrast: 0.9, speed: 0.15, scale: 1.5 }),
      F(m.bars, "neon-skyline:bars", { shape: "mirrored", height: 0.75, gap: 0.35, round: 0.6, colorA: "#00f0ff", colorB: "#ff2bd6", colorC: "#fff3b0" }),
      F(m.warp, "neon-skyline:warp", { zoom: 1.0, rotation: 0, warp: 0.2, decay: 0.6, hue: 0.3, center: [0.5, 0.5] }),
    ],
    react: join(bands4("neon-skyline", "bars"), { level: ["neon-skyline:haze.level"], bass: ["neon-skyline:warp.zoom*0.025"], treble: ["neon-skyline:warp.treble"] }),
  },
  {
    id: "aurora-veil", label: "Aurora Veil", onBeat: "none",
    filters: [
      F(m.noise, "aurora-veil:sky", { kind: "ridged", colorA: "#01060c", colorB: "#0f6b5a", colorC: "#b8ffcf", scale: 1.4, speed: 0.2, contrast: 1.4, warp: 1.3 }),
      F(m.ring, "aurora-veil:wave", { shape: "line", center: [0.5, 0.72], gain: 0.8, thickness: 0.8, glow: 0.7, colorA: "#b8ffcf", colorB: "#7fd8ff", colorC: "#ffffff" }),
    ],
    react: join(bands4("aurora-veil", "sky"), { bass: ["aurora-veil:wave.bass"], treble: ["aurora-veil:wave.treble"], level: ["aurora-veil:wave.level"] }),
  },
  {
    id: "orbit-bloom", label: "Orbit Bloom", onBeat: "spin",
    filters: [
      F(m.noise, "orbit-bloom:void", { kind: "fbm", colorA: "#000000", colorB: "#06040e", colorC: "#140c26", contrast: 0.8, speed: 0.1 }),
      F(m.ring, "orbit-bloom:ring", { radius: 0.16, gain: 1.4, thickness: 1.4, glow: 0.8, spin: 0.3, colorA: "#ffb36b", colorB: "#ff4f9a", colorC: "#ffffff" }),
      F(m.warp, "orbit-bloom:warp", { zoom: 1.02, rotation: 2, warp: 0.3, decay: 0.88, hue: 0.5 }),
    ],
    react: join(bands4("orbit-bloom", "ring"), { bass: ["orbit-bloom:warp.bass"], mid: ["orbit-bloom:warp.mid"], treble: ["orbit-bloom:warp.treble"], beat: ["orbit-bloom:warp.zoom*0.02"] }),
  },
  {
    id: "mitosis-lab", label: "Mitosis Lab", onBeat: "palette",
    filters: [
      F(m.rd, "mitosis-lab:rd", { preset: "mitosis", seed: "input", inject: 0.35, colorA: "#0b0f14", colorB: "#4fd1a5", colorC: "#f4fff9", relief: 0.7 }),
      F(m.bars, "mitosis-lab:bars", { shape: "mirrored", center: [0.5, 0.92], height: 0.25, gap: 0.5, opacity: 0.6, colorA: "#4fd1a5", colorB: "#a8ffdf", colorC: "#ffffff" }),
    ],
    react: join(bands4("mitosis-lab", "rd"), { bass: ["mitosis-lab:bars.bass"], level: ["mitosis-lab:bars.level"] }),
  },
  {
    id: "mandel-dive", label: "Mandel Dive", onBeat: "palette",
    filters: [
      F(m.fractal, "mandel-dive:fractal", { kind: "mandelbrot", speed: 0.7, depth: 0.85, spin: 0.15, bands: 1.4, colorA: "#05040d", colorB: "#1d6fff", colorC: "#ffd66b" }),
      F(m.warp, "mandel-dive:warp", { zoom: 1.004, rotation: -0.2, warp: 0.1, decay: 0.35, hue: 0.02 }),
    ],
    react: join(bands4("mandel-dive", "fractal"), { level: ["mandel-dive:warp.decay*0.3"], beat: ["mandel-dive:fractal.bands*0.3"] }),
  },
  {
    id: "silk-tunnel", label: "Silk Tunnel", onBeat: "spin",
    filters: [
      F(m.flow, "silk-tunnel:flow", { colorA: "#03040a", colorB: "#7a5cff", colorC: "#5ff2ff", decay: 0.95, flow: 0.7, density: 0.7, scale: 3 }),
      F(m.ring, "silk-tunnel:ring", { radius: 0.12, gain: 0.9, thickness: 1, glow: 0.6, colorA: "#c9bcff", colorB: "#5ff2ff", colorC: "#ffffff" }),
      F(m.warp, "silk-tunnel:warp", { zoom: 1.03, rotation: 1, warp: 0.2, decay: 0.8, hue: 0.12 }),
    ],
    react: join(bands4("silk-tunnel", "flow"), { bass: ["silk-tunnel:warp.bass", "silk-tunnel:ring.bass"], mid: ["silk-tunnel:warp.mid"], level: ["silk-tunnel:ring.level"] }),
  },
  {
    id: "glass-garden", label: "Glass Garden", onBeat: "palette",
    filters: [
      F(m.voronoi, "glass-garden:cells", { scale: 11, speed: 0.3, edge: 0.25, glow: 0.4, colorA: "#0d1a12", colorB: "#2f6b45", colorC: "#e9ffd1" }),
      F(m.flow, "glass-garden:flow", { blend: "screen", opacity: 0.8, colorA: "#000000", colorB: "#b6ff7a", colorC: "#ffffff", density: 0.35, decay: 0.95 }),
    ],
    react: join(bands4("glass-garden", "cells"), { bass: ["glass-garden:flow.bass"], treble: ["glass-garden:flow.treble"] }),
  },
];

// ---- per-frame mapping --------------------------------------------------------------------------------------------

/** What `visualize()` remembers between frames (smoothing, beat envelope, palette and spin). @tr Kareler arası durum. */
export interface VisualizerState {
  t: number | null;
  sm: Bands;
  kick: number;
  beats: number;
  pal: number;
  spin: number;
}
/** A fresh state. @tr Yeni bir durum. */
export const visualizerState = (): VisualizerState => ({ t: null, sm: { bass: 0, mid: 0, treble: 0, level: 0 }, kick: 0, beats: 0, pal: 0, spin: 1 });
const states = new Map<string, VisualizerState>();

const clamp01 = (x: number): number => Math.max(0, Math.min(1, Number(x) || 0));
const PATH = /^([^.*]+)\.(\w+)(?:\*(-?\d*\.?\d+))?$/;
/** Parse a react path. @tr Bir tepki yolunu çöz. */
export function parsePath(path: string): { id: string; param: string; k: number } | null {
  const x = PATH.exec(path);
  return x ? { id: x[1]!, param: x[2]!, k: x[3] !== undefined ? Number(x[3]) : 1 } : null;
}

const toHex = (c: readonly number[]): string => "#" + c.map((v) => Math.round(clamp01(v) * 255).toString(16).padStart(2, "0")).join("");
const lerpHex = (a: unknown, b: unknown, t: number): string => { const x = hexRgb(a), y = hexRgb(b); return toHex(x.map((v, i) => v + (y[i]! - v) * t)); };
/** The palette rotated by `shift` places (fractional: blended). */
function rotatePalette(p: Record<string, unknown>, shift: number): void {
  const cols = [p.colorA, p.colorB, p.colorC];
  if (cols.some((c) => typeof c !== "string")) return;
  const s = ((shift % 3) + 3) % 3, i = Math.floor(s), f = s - i;
  const at = (j: number): unknown => cols[((j % 3) + 3) % 3];
  p.colorA = lerpHex(at(i), at(i + 1), f);
  p.colorB = lerpHex(at(i + 1), at(i + 2), f);
  p.colorC = lerpHex(at(i + 2), at(i + 3), f);
}

/** A smooth 32-band spectrum from the four bands (when the app gives none). */
function synthSpectrum(b: Bands, time: number): number[] {
  return Array.from({ length: SPECTRUM_BANDS }, (_, i) => {
    const x = i / (SPECTRUM_BANDS - 1);
    const shape = x < 0.5 ? b.bass + (b.mid - b.bass) * (x * 2) : b.mid + (b.treble - b.mid) * (x * 2 - 1);
    const wob = 0.75 + 0.25 * Math.sin(time * (3 + i * 0.37) + i * 1.7);
    return clamp01(shape * wob);
  });
}
/** A waveform from the four bands (when the app gives none): a bass swell, mid and treble ripples. */
function synthWave(b: Bands, time: number): number[] {
  return Array.from({ length: WAVE_SAMPLES }, (_, i) => {
    const x = (i / WAVE_SAMPLES) * Math.PI * 2;
    return Math.max(-1, Math.min(1, b.level * (b.bass * Math.sin(x * 2 + time * 2) * 0.6 + b.mid * Math.sin(x * 7 - time * 5) * 0.3 + b.treble * Math.sin(x * 19 + time * 11) * 0.15)));
  });
}

/** Extra data for this frame. @tr Bu karenin ek verisi. */
export interface VisualizeOptions {
  /** 64 waveform samples −1…1 for the waveform rings (else drawn from the bands). */
  wave?: readonly number[] | undefined;
  /** 32 spectrum bands 0–1 for the bars (else drawn from the bands). */
  spectrum?: readonly number[] | undefined;
  /** Own state (several visualizers at once, tests); default: one per preset id. */
  state?: VisualizerState | undefined;
}

/**
 * This frame's filter list for a preset: the bands (smoothed: fast attack, slow release; the first frame snaps) added
 * to the params the preset's `react` names, a beat envelope on `react.beat`, and the beat's palette / spin change.
 * At silence (bands 0, no beat) every param keeps its base value.
 * @tr Bu karenin süzgeç listesi: bantlar yumuşatılıp `react` parametrelerine eklenir; vuruş zarfı ve renk / dönüş değişimi.
 */
export function visualize(preset: VisualizerPreset, bands: Partial<Bands>, beat: boolean, time: number, o: VisualizeOptions = {}): VideoFilter[] {
  let st = o.state ?? states.get(preset.id);
  if (!st) { st = visualizerState(); states.set(preset.id, st); }
  const target: Bands = { bass: clamp01(bands.bass ?? 0), mid: clamp01(bands.mid ?? 0), treble: clamp01(bands.treble ?? 0), level: clamp01(bands.level ?? 0) };
  const dt = st.t === null ? 0 : clamp(time - st.t, 0, 0.25);
  if (st.t === null || time < st.t) st.sm = { ...target };
  else for (const k of Object.keys(target) as BandKey[]) {
    const tau = target[k] > st.sm[k] ? 0.04 : 0.22;
    st.sm[k] += (target[k] - st.sm[k]) * (1 - Math.exp(-dt / tau));
  }
  st.kick = beat ? 1 : st.kick * Math.exp(-dt / 0.18);
  if (beat) st.beats++;
  // palette: one place per beat, gliding; spin: flips every 4th beat, gliding
  const glide = 1 - Math.exp(-dt / 0.35);
  if (preset.onBeat === "palette") st.pal += (st.beats - st.pal) * (st.t === null ? 1 : glide);
  if (preset.onBeat === "spin") { const want = Math.floor(st.beats / 4) % 2 ? -1 : 1; st.spin += (want - st.spin) * (st.t === null ? 1 : glide); }
  st.t = time;

  const list = preset.filters.map((f) => ({ ...f, params: { ...(f.params as Record<string, unknown>) } }));
  const byId = new Map<string | undefined, (typeof list)[number]>(list.map((f) => [f.id, f] as const));
  const drive = (paths: readonly string[] | undefined, v: number): void => {
    for (const path of paths ?? []) {
      const q = parsePath(path), f = q && byId.get(q.id);
      if (!q || !f) continue;
      const p = f.params as Record<string, unknown>;
      const base = Number(p[q.param]);
      if (!Number.isFinite(base)) continue;
      const spec = videoFilterDef(f.type)?.params?.[q.param] as NumberParam | undefined;
      let x = base + v * q.k;
      if (spec && (!spec.kind || spec.kind === "number")) x = clamp(x, spec.min, spec.max);
      p[q.param] = x;
    }
  };
  for (const k of ["bass", "mid", "treble", "level"] as const) drive(preset.react[k], st.sm[k]);
  drive(preset.react.beat, st.kick);
  for (const f of list) {
    const p = f.params as Record<string, unknown>;
    if (preset.onBeat === "palette" && st.pal > 1e-4 && f.type !== "warp") rotatePalette(p, st.pal);
    if (f.type === "warp" && typeof p.rotation === "number") p.rotation = (p.rotation as number) * st.spin;
    if (f.type === "waveform-ring") p.wave = o.wave ? [...o.wave] : synthWave(st.sm, time);
    if (f.type === "spectrum-bars") p.bands = o.spectrum ? [...o.spectrum] : synthSpectrum(st.sm, time);
  }
  return list;
}

/**
 * Two lists blended while switching presets (t 0 → a, 1 → b): b's filters run after a's with their mix scaled by t;
 * since every preset starts with a full-frame layer, the result goes from a to b.
 * @tr Hazır ayar değiştirirken iki listenin karışımı.
 */
export function crossfade(a: readonly VideoFilter[], b: readonly VideoFilter[], t: number): VideoFilter[] {
  const k = clamp01(t);
  if (k <= 0) return [...a];
  if (k >= 1) return [...b];
  return [...a, ...b.map((f) => ({ ...f, mix: (f.mix ?? 1) * k }))];
}
