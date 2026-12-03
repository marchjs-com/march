// Auto-pan: a StereoPanner moved by an LFO (rate in Hz or synced to a tempo, depth, shape, around a centre) or along a
// drawn automation line `path: [{ at, pan }]`.
//
// Time base: a chain has no transport, so `at` is seconds after `origin`, a time on the AudioContext clock
// (ctx.currentTime). With origin left at −1 it is the moment the effect was built; in an OfflineAudioContext render
// that is 0, so `at` is simply seconds into the file. A player that knows its position
// passes origin = ctx.currentTime − media.currentTime (and sets the path again after a seek). Points are scheduled as
// linear ramps; points already past are skipped, the line resuming from its value now.
import { defineAudioEffect, glide } from "../effect.ts";
import { lfo, lfoWave, release, noteSeconds, NOTE_VALUES, LFO_SHAPES, type LfoShape, type NoteValue } from "../lfo.ts";
import { clamp } from "../../core/util.ts";

/** One automation point: pan (−1 left … 1 right) at `at` seconds. @tr Bir otomasyon noktası. */
export interface PanPoint { at: number; pan: number }

/** Pan of a path at time t (linear between points, held before the first and after the last). @tr Bir yolun t anındaki pan değeri. */
export function panAt(path: readonly PanPoint[], t: number): number {
  const pts = [...path].sort((a, b) => a.at - b.at);
  if (!pts.length) return 0;
  if (t <= pts[0]!.at) return pts[0]!.pan;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!, b = pts[i]!;
    if (t <= b.at) return b.at === a.at ? b.pan : a.pan + ((b.pan - a.pan) * (t - a.at)) / (b.at - a.at);
  }
  return pts[pts.length - 1]!.pan;
}

type Mode = "lfo" | "path";

export const autoPan = defineAudioEffect({
  type: "auto-pan",
  label: "Auto-pan",
  group: "space",
  desc: "Moves the sound between left and right, in a steady swing or along a drawn line.",
  defaults: { mode: "lfo" as Mode, rate: 0.5, sync: false, bpm: 120, note: "1/2" as NoteValue, depth: 0.8, shape: "sine" as LfoShape, center: 0, path: [] as PanPoint[], origin: -1 },
  params: {
    mode: { kind: "choice", options: ["lfo", "path"], labels: ["Swing", "Automation"] },
    rate: { min: 0.02, max: 10, step: 0.01, unit: "Hz", log: true },
    sync: { kind: "bool", label: "Tempo sync" },
    bpm: { min: 30, max: 300, step: 1, unit: "bpm", label: "Tempo" },
    note: { kind: "choice", options: NOTE_VALUES, label: "Note value (one swing)" },
    depth: { min: 0, max: 1, step: 0.01 },
    shape: { kind: "choice", options: LFO_SHAPES, labels: ["Sine", "Triangle", "Soft square"] },
    center: { min: -1, max: 1, step: 0.01, centered: true },
    path: { kind: "data", label: "Automation" },
    origin: { kind: "data", label: "Time origin (s, context clock)" },
  },
  identity: (p) => p.mode === "lfo" ? p.depth <= 0 && p.center === 0 : !p.path.length,
  create(ctx, p) {
    const pan = ctx.createStereoPanner(), depth = ctx.createGain();
    const osc = lfo(ctx, p.shape, 0, p.rate);
    osc.connect(depth); depth.connect(pan.pan);
    const born = ctx.currentTime;
    let shape = p.shape, path: readonly PanPoint[] | null = null, origin = -1;
    const schedule = (q: typeof p): void => {
      const now = ctx.currentTime, pts = [...q.path].sort((a, b) => a.at - b.at);
      origin = q.origin >= 0 ? q.origin : born;
      pan.pan.cancelScheduledValues(now);
      pan.pan.setValueAtTime(panAt(pts, now - origin), now);
      for (const pt of pts) { const t = origin + pt.at; if (t > now) pan.pan.linearRampToValueAtTime(clamp(pt.pan, -1, 1), t); }
      path = q.path;
    };
    const set = (q: typeof p, r = 0): void => {
      if (q.shape !== shape) { osc.setPeriodicWave(lfoWave(ctx, q.shape, 0)); shape = q.shape; }
      glide(osc.frequency, q.sync ? 1 / noteSeconds(q.bpm, q.note) : q.rate, ctx, r);
      if (q.mode === "path") { glide(depth.gain, 0, ctx, r); if (q.path !== path || (q.origin >= 0 ? q.origin : born) !== origin) schedule(q); return; }
      path = null;
      glide(depth.gain, clamp(q.depth, 0, 1), ctx, r);
      glide(pan.pan, clamp(q.center, -1, 1), ctx, r);
    };
    set(p);
    return { input: pan, output: pan, set, dispose: () => release(osc, depth, pan) };
  },
});
