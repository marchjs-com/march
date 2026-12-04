// march/studio/vfx: the video effects of a studio project, run by march/vfx. A clip's, track's or adjustment layer's
// `effects` are EffectRefs ({ id, params, bypass }) whose `id` is a march/vfx filter type (registered by importing its
// module, e.g. march/vfx/filters/vhs); vfxEffects() turns them into one filter chain and draws it on the GPU, frame by
// frame, for the frame compositor (march/studio/render) and the components that use it (VideoViewer, VideoEditor).
//
//   import { vfxEffects } from "march/studio/vfx";
//   import "march/vfx/filters/vhs";
//   <VideoViewer studio={s} transport={tp} effects={vfxEffects()} />
//   <VideoEditor effects={{ list: vfxEffectList, render: vfxEffects() }} />     // the Effects panel lists the imported filters
//
// One videoFx() on a canvas of its own (never on screen: it draws only when asked), reused for every layer of a frame.
// Without WebGL2 the frame is drawn as it is.
//
// Semantic pseudocode (docs/internal/semantic-map.md › 1):
//   DERIVE filter chain FROM effect refs (bypass → off)
//   DRAW frame THROUGH chain AT time → target (replacing it); plain frame without WebGL2 or with nothing on
//   CLEANUP renderer
import { videoFx, type VideoFx, type VideoSource } from "../vfx/renderer.ts";
import { videoFilterTypes, videoFilterDef, type VideoFilter } from "../vfx/filter.ts";
import type { EffectRef } from "./model.ts";
import type { EffectsFn, EffectTarget } from "./render.ts";

/** EffectRefs → a march/vfx filter chain (a bypassed ref is kept, switched off). @tr EffectRef'ler → march/vfx süzgeç zinciri (atlanan kapalı kalır). */
export const toVideoFilters = (chain: readonly EffectRef[]): VideoFilter[] =>
  chain.map((r) => ({ type: r.id, params: { ...r.params }, on: !r.bypass }));

/**
 * The video filters registered so far (imported filter modules), for VideoEditor's Effects panel: id, English label,
 * group.
 * @tr Şimdiye dek kaydedilen video süzgeçleri (VideoEditor'ün Efektler paneli için): kimlik, etiket, grup.
 */
export const vfxEffectList = (): { id: string; label: string; kind: string }[] =>
  videoFilterTypes().map((id) => { const d = videoFilterDef(id)!; return { id, label: d.label, kind: d.group }; });

/** Options of vfxEffects(). @tr vfxEffects() seçenekleri. */
export interface VfxEffectsOptions {
  /** Render scale 0.25–1 (default 1: exports want every pixel). @tr Çizim ölçeği 0,25–1 (varsayılan 1). */
  quality?: number | undefined;
  /** Longest side of the effect canvas in px (default 1920). @tr Efekt tuvalinin en uzun kenarı, px (varsayılan 1920). */
  maxSize?: number | undefined;
}

/** The effect runner and a way to free its GPU resources. @tr Efekt çalıştırıcı ve GPU kaynaklarını bırakma yolu. */
export type VfxEffects = EffectsFn & { dispose(): void };

const plain = (frame: CanvasImageSource, target: EffectTarget): void => {
  target.ctx.clearRect(0, 0, target.width, target.height);
  target.ctx.drawImage(frame, 0, 0, target.width, target.height);
};

/**
 * The effect runner for march/vfx filters: `effects` of the renderer, VideoViewer and VideoEditor. Draws a frame
 * through its chain into the target (replacing it); the plain frame without WebGL2 or when every effect is off.
 * @tr march/vfx süzgeçleri için efekt çalıştırıcı: kareyi zinciriyle hedefe çizer; WebGL2 yoksa ya da hepsi kapalıysa düz kare.
 */
export function vfxEffects(o: VfxEffectsOptions = {}): VfxEffects {
  let fx: VideoFx | null = null, failed = false, frame: CanvasImageSource | null = null, list: VideoFilter[] = [], time = 0;
  const make = (): VideoFx | null => {
    const d = globalThis.document;
    const canvas = d?.createElement ? d.createElement("canvas") : typeof OffscreenCanvas === "function" ? new OffscreenCanvas(2, 2) : null;
    if (!canvas) return null;
    const made = videoFx(canvas, { source: () => frame as VideoSource, filters: () => list, time: () => time, quality: o.quality ?? 1, maxSize: o.maxSize });
    if (made.ok) return made;
    made.dispose();
    return null;
  };
  const run: EffectsFn = (src, chain, target, t) => {
    const on = toVideoFilters(chain).filter((f) => f.on);
    if (!on.length || failed) { plain(src, target); return; }
    fx ??= make();
    if (!fx) { failed = true; plain(src, target); return; }
    frame = src; list = on; time = t;
    fx.draw();
    plain(fx.canvas, target);
    frame = null;
  };
  return Object.assign(run, { dispose: () => { fx?.dispose(); fx = null; } });
}
