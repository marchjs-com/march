// VideoFx (march/studio): a video, a camera or any frame source with a live filter chain on the GPU (march/vfx). A split
// handle compares before and after; the photosensitivity guard watches the output for flashes (WCAG 2.3.1), warns and
// softens flashing filters; quality follows the device; off screen it stops. The video stays a real element, so it
// composes with VideoPlayer (pass its `video` as `source`) or plays on its own with a play button.
//   <VideoFx src="/media/clip.webm" filters={[vhs()]} compare />
//
// Semantic pseudocode (map vocabulary):
//   READ prop source, src, filters, inputs, quality, compare, guard, controls, stats, autoplay, loop, muted, poster, fit, labels, motion, class
//   RENDER video (own source), canvas
//   FILTER video (videoFx on the canvas: engine clock, render phase)
//   OBSERVE visible (videoFx stops off screen)
//   COMPOSE BeforeAfter (compare), Alert (flash warning), IconButton (play / pause)
//   STATE playing, flash risk, stats
//   TIMER frame (guard samples every 3rd drawn frame)
//   ANIMATE warning in (play)
//   RESPECT reduced-motion (flashing filters softened by the engine)
//   EMIT ready, stats, flash, error
//   TRANSLATE text
import "./video-fx.css";
import { signal, untrack, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { cx, val, type ClassProp, type Handler, type MaybeFn } from "../../../core/util.ts";
import { still } from "../../../motion/engine/parts.ts";
import { play } from "../../../motion/play.ts";
import { videoFx, type VideoFx as VideoFxApi, type VideoFxStats, type VideoSource } from "../../../vfx/renderer.ts";
import type { VideoFilter } from "../../../vfx/filter.ts";
import type { ShaderError } from "../../../vfx/glsl.ts";
import { flashGuard, type FlashReport } from "../../../vfx/analysis.ts";
import { BeforeAfter } from "../../landing/before-after/index.ts";
import { Alert } from "../../feedback/alert/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { play as playIcon } from "../../../icons/glyphs/play.ts";
import { pause as pauseIcon } from "../../../icons/glyphs/pause.ts";
import tr from "./tr.ts";

messages("tr", tr);


export interface VideoFxProps {
  /** Frames from: a video element (e.g. VideoPlayer's), a MediaStream, a canvas, an image, or a function returning one. @tr Karelerin kaynağı: bir video öğesi (ör. VideoPlayer'ınki), bir MediaStream, bir tuval, bir görsel ya da bunlardan birini döndüren işlev. */
  source?: VideoSource | undefined;
  /** A video file address (VideoFx makes and plays its own video element). @tr Bir video dosyası adresi (VideoFx kendi video öğesini yapar ve oynatır). */
  src?: MaybeFn<string | undefined>;
  /** The filter chain (plain JSON; a signal updates it live). @tr Süzgeç zinciri (düz JSON; bir sinyal canlı günceller). */
  filters?: MaybeFn<readonly VideoFilter[] | undefined>;
  /** Named extra inputs for filters (a second clip, a logo, a mask). @tr Süzgeçler için adlı ek girdiler (ikinci klip, logo, maske). */
  inputs?: Record<string, VideoSource> | (() => Record<string, VideoSource>) | undefined;
  /** Render scale: "auto" (default, adapts to the device) or 0.25–1. @tr Çizim ölçeği: "auto" (varsayılan, cihaza uyar) ya da 0.25–1. */
  quality?: MaybeFn<"auto" | number | undefined>;
  /** Before / after split with a draggable handle (default false). @tr Sürüklenebilir tutamakla önce / sonra bölmesi (varsayılan false). */
  compare?: MaybeFn<boolean | undefined>;
  /** Where the split starts, 0–100 (default 50). @tr Bölmenin başladığı yer, 0–100 (varsayılan 50). */
  split?: number | undefined;
  /** Photosensitivity guard: watch for flashes, warn and soften (default true). @tr Işığa duyarlılık koruması: yanıp sönmeleri izler, uyarır ve yumuşatır (varsayılan true). */
  guard?: boolean | undefined;
  /** The play / pause button over its own video (default true; only with `src`). @tr Kendi videosunun üstündeki oynat / duraklat düğmesi (varsayılan true; yalnız `src` ile). */
  controls?: boolean | undefined;
  /** A small badge with frame rate and render scale (default false). @tr Kare hızı ve çizim ölçeğiyle küçük bir rozet (varsayılan false). */
  stats?: MaybeFn<boolean | undefined>;
  /** Start playing its own video (default true, muted). @tr Kendi videosunu oynatmaya başlar (varsayılan true, sessiz). */
  autoplay?: boolean | undefined;
  /** Loop its own video (default true). @tr Kendi videosunu döngüde oynatır (varsayılan true). */
  loop?: boolean | undefined;
  /** Mute its own video (default true). @tr Kendi videosunu sessize alır (varsayılan true). */
  muted?: boolean | undefined;
  /** Poster image of its own video. @tr Kendi videosunun kapak görseli. */
  poster?: string | undefined;
  /** How the picture fits its box: "contain" (default) or "cover". @tr Görüntünün kutusuna sığışı: "contain" (varsayılan) ya da "cover". */
  fit?: MaybeFn<"contain" | "cover" | undefined>;
  /** Box shape, e.g. "16 / 9" (default: the source's own). @tr Kutu oranı, ör. "16 / 9" (varsayılan: kaynağın kendi oranı). */
  ratio?: string | undefined;
  /** Effect time in seconds for keyframed filters (default: the video's time, else the motion clock). @tr Anahtar kareli süzgeçler için saniye cinsinden efekt zamanı (varsayılan: videonun zamanı, yoksa hareket saati). */
  time?: (() => number) | undefined;
  /** Keep the canvas drawable into a recording (default false). @tr Tuvali kayda çizilebilir tutar (varsayılan false). */
  capture?: boolean | undefined;
  /** Called once the renderer runs, with its handle (sample, stats, check, draw). @tr Çizici çalışınca tutamağıyla bir kez çağrılır. */
  onReady?: Handler<[fx: VideoFxApi, video: HTMLVideoElement | null]> | undefined;
  /** Called after drawn frames with the renderer's measurements (about twice a second). @tr Çizilen karelerden sonra ölçümlerle çağrılır (saniyede yaklaşık iki kez). */
  onStats?: Handler<[stats: VideoFxStats]> | undefined;
  /** Called when the flash risk changes. @tr Yanıp sönme riski değişince çağrılır. */
  onFlash?: Handler<[report: FlashReport]> | undefined;
  /** A filter failed to compile. @tr Bir süzgeç derlenemedi. */
  onError?: Handler<[type: string, errors: ShaderError[]]> | undefined;
  /** Motion: the warning sliding in; `false` turns it off (reduced motion does too). @tr Hareket: uyarının kayarak gelmesi; `false` kapatır (azaltılmış hareket de). */
  motion?: boolean | undefined;
  /** Own texts: `label`, `before`, `after`, `play`, `pause`, `flash`, `noGl`. @tr Kendi metinleriniz: `label`, `before`, `after`, `play`, `pause`, `flash`, `noGl`. */
  labels?: { label?: string | undefined; before?: string | undefined; after?: string | undefined; play?: string | undefined; pause?: string | undefined; flash?: string | undefined; noGl?: string | undefined } | undefined;
  /** Extra classes on the root element. @tr Kök öğeye eklenen ek sınıflar. */
  class?: ClassProp;
}

/** A video with live GPU filters: `<VideoFx src={url} filters={$chain} compare />`. */
export function VideoFx(props: VideoFxProps): Element {
  const L = (): NonNullable<VideoFxProps["labels"]> => props.labels ?? {};
  const own = props.source == null;
  const video = own ? h("video", {
    class: "m-vfx-video", src: () => val(props.src) ?? null, poster: props.poster ?? null, playsInline: true, crossOrigin: "anonymous",
    muted: props.muted !== false, loop: props.loop !== false, autoplay: props.autoplay !== false, preload: "auto", "aria-hidden": "true",
  }) as HTMLVideoElement : null;
  if (video) { video.muted = props.muted !== false; video.defaultMuted = video.muted; }
  const canvas = h("canvas", { class: "m-vfx-canvas", role: "img", "aria-label": () => L().label ?? t`Video with filters` }) as HTMLCanvasElement;
  const playing = signal(false), risk = signal<FlashReport | null>(null), stats = signal<VideoFxStats | null>(null), ok = signal(true);
  if (video) {
    video.addEventListener("play", () => playing.set(true));
    video.addEventListener("pause", () => playing.set(false));
  }

  // photosensitivity: sample the output small, every third drawn frame; the guard's strength softens flashing filters
  const guard = props.guard !== false ? flashGuard({}) : null;
  let safe = 1, n = 0, lastStats = 0;
  const px = new Uint8Array(32 * 18 * 4);
  const fx = videoFx(canvas, {
    source: props.source ?? video,
    filters: () => val(props.filters as never) ?? [],
    inputs: props.inputs,
    quality: () => val(props.quality) ?? "auto",
    capture: props.capture,
    time: props.time ?? (video ? () => video.currentTime : undefined),
    safe: () => safe,
    onError: (type, e) => props.onError?.(type, e),
    onDraw: (s) => {
      if (guard && ++n % 3 === 0) {
        const buf = fx.sample(32, 18, px);
        if (buf) {
          const r = guard(buf, performance.now() / 1000);
          safe = r.safe;
          const prev = untrack(risk);
          if (!prev || prev.risky !== r.risky || prev.red !== r.red) { risk.set(r); props.onFlash?.(r); }
        }
      }
      const now = performance.now();
      if (now - lastStats > 500) { lastStats = now; stats.set({ ...s }); props.onStats?.(s); }
    },
  });
  ok.set(fx.ok);
  onCleanup(() => fx.dispose());
  queueMicrotask(() => props.onReady?.(fx, video));

  const stage = h("div", { class: "m-vfx-stage" }, canvas);
  const toggle = (): void => { if (!video) return; if (video.paused) void video.play().catch(() => {}); else video.pause(); };
  let warn: HTMLElement | undefined;
  const root = h("figure", {
    class: () => cx("m-video-fx", `m-vfx-${val(props.fit) ?? "contain"}`, !video && "is-external", props.class),
    style: props.ratio ? { "--m-vfx-ratio": props.ratio } : undefined,
  },
  video,
  () => (val(props.compare) && video
    ? h(BeforeAfter, { before: video, after: stage, value: props.split ?? 50, beforeLabel: L().before ?? t`Before`, afterLabel: L().after ?? t`After`, label: t`Compare before and after` })
    : stage),
  () => (!ok() ? h("p", { class: "m-vfx-nogl" }, L().noGl ?? t`This browser cannot draw the filters (no WebGL 2); the plain video plays instead.`) : null),
  () => {
    const r = risk();
    if (!r?.risky) return null;
    warn = h("div", { class: "m-vfx-warn" }, h(Alert, { tone: "warn" }, L().flash ?? (r.red ? t`Strong red flashes: softened for safety.` : t`Rapid flashes: softened for safety.`))) as HTMLElement;
    if (props.motion !== false && !still()) queueMicrotask(() => { if (warn) void play(warn, [{ opacity: 0, transform: "translateY(-8px)" }, { opacity: 1, transform: "none" }], { duration: 220, easing: "out" }); });
    return warn;
  },
  () => (val(props.stats) && stats() ? h("span", { class: "m-vfx-stats", "aria-hidden": "true" }, `${Math.round(stats()!.fps)} fps · ${Math.round(stats()!.scale * 100)}%`) : null),
  () => (video && props.controls !== false ? h(IconButton, {
    class: "m-vfx-play", icon: () => (playing() ? pauseIcon : playIcon), label: () => (playing() ? L().pause ?? t`Pause` : L().play ?? t`Play`), variant: "solid", onClick: toggle,
  }) : null)) as HTMLElement;
  return root;
}

export type { VideoFxStats, VideoSource, FlashReport };
