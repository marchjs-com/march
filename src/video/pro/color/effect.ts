// The grade as a renderer effect (march/video/pro/color/effect): an `effects` function for march/studio's renderer,
// VideoViewer and VideoEditor that runs the other effects of a clip (march/vfx through `inner`, e.g. vfxEffects())
// and then the clip's "grade" effect (grade.ts's node graph) on the CPU through a baked 33³ LUT (cached per graph),
// or the full per-pixel path when a power window or a blurred key needs it. Browser only (canvas pixels).
//
// Pseudocode:
//   READ prop frame, chain (EffectRefs), target canvas, time
//   DERIVE chain without "grade" → inner effects (or the plain frame)
//   DERIVE grade graph (the chain's "grade" effect, not bypassed)
//   DERIVE graded pixels (LUT preview path, frame = time × fps for tracked windows)
//   EMIT pixels into the target (putImageData)
import type { EffectRef } from "../model.ts";
import type { EffectsFn, EffectTarget } from "../../../studio/render.ts";
import { type GradeGraph, applyToImageData } from "./grade.ts";

/** Options of gradeEffects(). */
export interface GradeEffectsOptions {
  /** Frames per second (tracked power windows key by frame; default 30). */
  fps?: number | undefined;
  /** "preview" (default): a baked LUT when nothing spatial needs pixels; "full": always per pixel (export). */
  quality?: "preview" | "full" | undefined;
}

const plain = (frame: CanvasImageSource, t: EffectTarget): void => {
  t.ctx.clearRect(0, 0, t.width, t.height);
  t.ctx.drawImage(frame, 0, 0, t.width, t.height);
};

/** The "grade" effect of a chain (undefined when absent or bypassed). */
export const gradeIn = (chain: readonly EffectRef[]): GradeGraph | undefined => {
  const g = chain.find((e) => e.id === "grade" && !e.bypass);
  return g?.params as GradeGraph | undefined;
};

/** An effects runner that grades: `renderer(p, { canvas, effects: gradeEffects(vfxEffects()) })`. */
export function gradeEffects(inner?: EffectsFn | undefined, o: GradeEffectsOptions = {}): EffectsFn {
  return (frame, chain, target, time) => {
    const rest = chain.filter((e) => e.id !== "grade");
    if (inner && rest.length) inner(frame, rest, target, time); else plain(frame, target);
    const g = gradeIn(chain);
    if (!g || !target.width || !target.height) return;
    const img = target.ctx.getImageData(0, 0, target.width, target.height);
    applyToImageData(g, img, { preview: o.quality !== "full", frame: Math.round(time * (o.fps ?? 30)) });
    target.ctx.putImageData(img, 0, 0);
  };
}
