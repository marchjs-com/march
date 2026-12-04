// VideoViewer (march/media): the program monitor of an editor. Folder: src/components/media/video-viewer/.
//   <VideoViewer studio={s} transport={tp} effects={vfxEffects()} />
// A cinematic stage that shows a march/studio project at the playhead through march/studio/render: letterboxed to the
// project's aspect (or `aspect`), safe-area and thirds guides, a timecode overlay, glass transport controls (play /
// pause, frame step, J/K/L shuttle, loop, start / end), proxy / full quality, zoom fit / 100 %, fullscreen. An
// `overlay` slot sits on the picture (tracking boxes, hotspots) in frame coordinates; `controls` swaps the bar.
//
// Semantic pseudocode (vocabulary of docs/internal/semantic-map.md):
//   READ prop studio, transport, effects, aspect, proxy, guideMode, scale, idle, background, pool
//   READ prop controls, timecode, guides, quality, fullscreen, zoom, overlay, labels, motion, class
//   STATE proxy on, guide mode, scale, stage size, idle, fullscreen on, spoken time
//   DERIVE fps, aspect, frame box = letterbox(stage, aspect) or 100 %, canvas pixel size
//   REACT canvas size → redraw; own transport ↔ studio playhead; reverse shuttle stops at 0
//   COMPOSE IconButton (play / pause, step, start / end, loop, guides, quality, zoom, fullscreen)
//   RENDER canvas (renderer.play(transport): engine render phase while playing, drawAt on seek / edit)
//   ROLE region (root), img (canvas)
//   ARIA label, pressed (toggles), keyshortcuts, live (spoken timecode)
//   ON key Space|K (play / pause), J|L (shuttle), ArrowLeft|ArrowRight (frame; Shift: 1 s), Home|End, F (fullscreen)
//   ON pointer move / press → wake controls
//   LISTEN global fullscreenchange
//   MIRROR rtl (frame-step arrows)
//   ANIMATE play / pause icon morph, frame-step nudge (play)
//   RESPECT reduced-motion / motion off: still(props.motion)
//   TIMER delay: controls idle, spoken timecode throttle (later)
//   OBSERVE size (stage)
//   TRANSLATE text (labels), FORMAT time (timecode)
//   EMIT ready, proxyChange, guideModeChange, scaleChange
//   CLEANUP renderer, timers
import { merr } from "../../../core/err.ts";
import "./video-viewer.css";
import { signal, computed, effect, untrack, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, isRtl, glyph, type MaybeFn, type ClassProp } from "../../../ui/util.ts";
import { on, later, clamp } from "../../../core/util.ts";
import { observeSize } from "../../../ui/observe.ts";
import { still } from "../../../motion/engine/parts.ts";
import { play as playFx } from "../../../motion/play.ts";
import { transport as makeTransport, type Studio, type Transport } from "../../../studio/core.ts";
import { timecode } from "../../../studio/model.ts";
import { renderer as makeRenderer, letterbox, parseAspect, type Renderer, type EffectsFn } from "../../../studio/render.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { play as playIcon } from "../../../icons/glyphs/play.ts";
import { pause as pauseIcon } from "../../../icons/glyphs/pause.ts";
import { skipBack } from "../../../icons/glyphs/skipBack.ts";
import { stepForward } from "../../../icons/glyphs/stepForward.ts";
import * as I from "./icons.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** Which guides show: none, the safe areas, the rule of thirds, or both. @tr Hangi kılavuzlar görünür. */
export type GuideMode = "none" | "safe" | "thirds" | "both";

/** What the viewer hands to `onReady` and to its slots. @tr Görüntüleyicinin `onReady`'ye ve yuvalara verdiği. */
export interface ViewerApi {
  renderer: Renderer;
  transport: Transport;
  canvas: HTMLCanvasElement;
  /** Draw the frame at t (seeks every element and waits for its frame). */
  drawAt(t: number): Promise<void>;
  /** Seek (also moves the studio's playhead). */
  seek(t: number): void;
  /** Step frames (negative: back); pauses. */
  step(frames: number): void;
  toggle(): void;
  fps(): number;
  readonly root: HTMLElement | null;
}
/** A part you give: a node (text, element, list) or a function of the api that returns one. */
type Slot = Node | string | number | boolean | null | undefined | readonly unknown[] | ((api: ViewerApi) => unknown);

export interface VideoViewerLabels {
  region?: string | undefined; picture?: string | undefined; controls?: string | undefined;
  play?: string | undefined; pause?: string | undefined; start?: string | undefined; end?: string | undefined;
  stepBack?: string | undefined; stepForward?: string | undefined; loop?: string | undefined; guides?: string | undefined;
  proxy?: string | undefined; fit?: string | undefined; actual?: string | undefined; fullscreen?: string | undefined; exitFullscreen?: string | undefined;
  /** Shuttle rate badge (default "2×", "−4×"). */
  rate?: ((rate: number) => string) | undefined;
  /** Frame-step badge (default "+1", "−1", "+1 s"). */
  nudge?: ((frames: number, fps: number) => string) | undefined;
  /** Spoken time (default the timecode). */
  spoken?: ((time: number, fps: number) => string) | undefined;
}

export interface VideoViewerProps {
  /** The editing session whose project is shown. @tr Projesi gösterilen düzenleme oturumu. */
  studio: Studio;
  /** The play clock (shared with MediaTimeline); default its own. @tr Oynatma saati (MediaTimeline ile ortak); varsayılan kendi saati. */
  transport?: Transport | undefined;
  /** The effect runner handed to the renderer (`vfxEffects()` of march/studio/vfx); absent: effects are skipped. @tr Çizene verilen efekt çalıştırıcı; yoksa efektler atlanır. */
  effects?: EffectsFn | undefined;
  /** Stage aspect: a number or "16:9", "9:16", "1:1"… (default the project's). @tr Sahne en-boy oranı (varsayılan projeninki). */
  aspect?: MaybeFn<number | string | undefined>;
  /** Proxy playback (true, default) or full quality. @tr Vekil oynatma (true, varsayılan) ya da tam kalite. */
  proxy?: MaybeFn<boolean | undefined>;
  /** Called when the quality toggle changes. @tr Kalite düğmesi değişince çağrılır. */
  onProxyChange?: ((proxy: boolean) => void) | undefined;
  /** Guides shown at start: none (default), safe, thirds or both. @tr Başta görünen kılavuzlar. */
  guideMode?: MaybeFn<GuideMode | undefined>;
  /** Called when the guides change. @tr Kılavuzlar değişince çağrılır. */
  onGuideModeChange?: ((mode: GuideMode) => void) | undefined;
  /** "fit" (default) or 1 (100 %: one project pixel per CSS pixel, the stage scrolls). @tr "fit" (varsayılan) ya da 1 (%100). */
  scale?: MaybeFn<"fit" | 1 | undefined>;
  /** Called when the zoom changes. @tr Yakınlaştırma değişince çağrılır. */
  onScaleChange?: ((scale: "fit" | 1) => void) | undefined;
  /** The control bar: true (default), false, or your own (a node or `(api) => node`). @tr Denetim çubuğu: true, false ya da kendi çubuğunuz. */
  controls?: boolean | Slot;
  /** The timecode overlay on the picture (default true). @tr Resim üzerindeki zaman kodu (varsayılan true). */
  timecode?: boolean | undefined;
  /** The guides button (default true). @tr Kılavuz düğmesi (varsayılan true). */
  guides?: boolean | undefined;
  /** The quality (proxy / full) button (default true). @tr Kalite düğmesi (varsayılan true). */
  quality?: boolean | undefined;
  /** The fullscreen button (default true, where the browser has fullscreen). @tr Tam ekran düğmesi (varsayılan true). */
  fullscreen?: boolean | undefined;
  /** The zoom (fit / 100 %) button (default true). @tr Yakınlaştırma düğmesi (varsayılan true). */
  zoom?: boolean | undefined;
  /** The loop button (default true). @tr Döngü düğmesi (varsayılan true). */
  loop?: boolean | undefined;
  /** Drawn above the picture, in the frame's box (tracking boxes, hotspots): a node or `(api) => node`. @tr Resmin üstünde, karenin kutusunda çizilir. */
  overlay?: Slot;
  /** Hide the controls after this many ms without a pointer move while playing (default 2600; 0: never). @tr Oynarken bu kadar ms sonra denetimleri gizler. */
  idle?: number | undefined;
  /** Colour behind the picture (default black). @tr Resmin arkasındaki renk. */
  background?: string | undefined;
  /** Most video elements the renderer keeps (default 8). @tr Çizenin tuttuğu en çok video ögesi. */
  pool?: number | undefined;
  /** Gets the renderer, the transport, the canvas and drawAt. @tr Çizeni, saati, tuvali ve drawAt'i alır. */
  onReady?: ((api: ViewerApi) => void) | undefined;
  /** Own texts. @tr Kendi metinleriniz. */
  labels?: VideoViewerLabels | undefined;
  /** false / "none": no icon morph, nudge or control fades (reduced motion too). @tr false / "none": hareket yok. */
  motion?: MaybeFn<unknown>;
  /** Extra CSS classes. @tr Ek CSS sınıfları. */
  class?: ClassProp;
}

const typing = (el: EventTarget | null): boolean => {
  const e = el as HTMLElement | null;
  return !!e && (e.tagName === "INPUT" || e.tagName === "TEXTAREA" || e.tagName === "SELECT" || e.isContentEditable === true);
};

/** `<VideoViewer studio={s} transport={tp} effects={vfxEffects()} aspect="9:16" />` */
export function VideoViewer(props: VideoViewerProps): Element {
  const s = props.studio;
  if (!s) throw merr("M5011", globalThis.__MARCH_DEV__ !== false && "<VideoViewer> has no studio. Fix: pass the studio it shows: <VideoViewer studio={createStudio(project)} />");
  const L = (): VideoViewerLabels => props.labels ?? {};
  const own = !props.transport;
  const tp = props.transport ?? makeTransport({ duration: () => s.duration() });
  const fps = computed(() => s.project().fps || 30);
  const aspect = computed(() => parseAspect(val(props.aspect)) ?? (s.project().width / s.project().height || 16 / 9));
  const proxyOn = signal(val(props.proxy) ?? true);
  const guideMode = signal<GuideMode>(val(props.guideMode) ?? "none");
  const scale = signal<"fit" | 1>(val(props.scale) ?? "fit");
  effect(() => { const v = val(props.proxy); if (v != null) untrack(() => proxyOn.set(v)); });
  effect(() => { const v = val(props.guideMode); if (v) untrack(() => guideMode.set(v)); });
  effect(() => { const v = val(props.scale); if (v) untrack(() => scale.set(v)); });
  const stage = signal({ width: 0, height: 0 });
  const idle = signal(false), fsOn = signal(false), spoken = signal("");
  let root: HTMLElement | null = null;

  // ------------------------------------------------------------------ frame box and canvas
  const box = computed(() => {
    const st = stage(), a = aspect();
    if (scale() === 1) { const p = s.project(), w = p.width, hh = w / a; return { x: Math.max(0, (st.width - w) / 2), y: Math.max(0, (st.height - hh) / 2), width: w, height: hh }; }
    return letterbox(st.width, st.height, a);
  });
  const canvas = h("canvas", { class: "m-vv-canvas", role: "img", "aria-label": () => L().picture ?? s.project().name ?? t`Program picture` }) as HTMLCanvasElement;
  const r = makeRenderer(() => s.project(), { canvas, effects: props.effects, proxy: () => proxyOn(), pool: props.pool, background: props.background });
  onCleanup(() => r.dispose());
  effect(() => {
    const b = box(), dpr = Math.min(2, globalThis.devicePixelRatio || 1), p = s.project();
    const w = Math.max(1, Math.round(Math.min(b.width * dpr, p.width))), hh = Math.max(1, Math.round(w / aspect()));
    untrack(() => {
      if (canvas.width === w && canvas.height === hh) return;
      canvas.width = w; canvas.height = hh;
      if (!tp.playing()) void r.drawAt(tp.time());
    });
  });
  r.play(tp);

  // ------------------------------------------------------------------ transport
  const seek = (x: number): void => { tp.seek(Math.max(0, x)); s.setPlayhead(untrack(tp.time)); };
  const nudgeEl = h("span", { class: "m-vv-nudge", "aria-hidden": "true" }) as HTMLElement;
  const step = (frames: number): void => {
    tp.pause();
    const f = untrack(fps), at = Math.round(untrack(tp.time) * f) / f;
    seek(at + frames / f);
    if (!still(props.motion)) {
      nudgeEl.textContent = L().nudge?.(frames, f) ?? (Math.abs(frames) >= f ? `${frames > 0 ? "+" : "−"}${Math.round(Math.abs(frames) / f)} s` : `${frames > 0 ? "+" : "−"}${Math.abs(frames)}`);
      const d = Math.sign(frames) * 8;
      playFx(nudgeEl, [{ opacity: 0, transform: `translateX(${-d}px)` }, { opacity: 1, transform: "none", offset: 0.3 }, { opacity: 0, transform: `translateX(${d}px)` }], { duration: 560, easing: "out" });
    }
  };
  const toggle = (): void => { if (untrack(tp.playing)) { tp.pause(); s.setPlayhead(untrack(tp.time)); } else { if (untrack(tp.rate) !== 1) tp.setRate(1); tp.play(); } };
  const shuttle = (way: 1 | -1 | 0): void => {
    if (!way) { tp.pause(); tp.setRate(1); s.setPlayhead(untrack(tp.time)); return; }
    const rt = untrack(tp.rate), playing = untrack(tp.playing);
    tp.setRate(playing && Math.sign(rt) === way ? clamp(rt * 2, -8, 8) : way);
    if (!playing) tp.play();
  };
  // reverse shuttle stops at the start
  effect(() => { if (tp.time() < 0) untrack(() => { tp.pause(); tp.setRate(1); tp.seek(0); }); });
  // an own transport follows the studio's playhead (a timeline without a shared transport) and leaves it where it paused
  if (own) {
    effect(() => { const ph = s.playhead(); untrack(() => { if (!tp.playing() && Math.abs(ph - tp.time()) > 1e-6) tp.seek(ph); }); });
    effect(() => { if (!tp.playing()) untrack(() => { if (Math.abs(s.playhead() - tp.time()) > 1e-6) s.setPlayhead(tp.time()); }); });
  }

  // ------------------------------------------------------------------ fullscreen
  const canFs = typeof (globalThis.HTMLElement?.prototype as { requestFullscreen?: unknown } | undefined)?.requestFullscreen === "function";
  const toggleFs = (): void => {
    if (!root || !canFs) return;
    const d = globalThis.document;
    if (d.fullscreenElement === root) void d.exitFullscreen?.().catch(() => {});
    else void root.requestFullscreen?.().catch(() => {});
  };
  on(globalThis.document, "fullscreenchange", () => fsOn.set(globalThis.document.fullscreenElement === root));

  // ------------------------------------------------------------------ idle controls and spoken time
  let idleId: ReturnType<typeof setTimeout> | undefined, sayId: ReturnType<typeof setTimeout> | undefined, saidAt = -Infinity;
  onCleanup(() => { clearTimeout(idleId); clearTimeout(sayId); });
  const wake = (): void => {
    idle.set(false);
    clearTimeout(idleId);
    const ms = props.idle ?? 2600;
    if (ms > 0 && untrack(tp.playing)) idleId = later(() => idle.set(true), ms);
  };
  effect(() => { tp.playing(); untrack(wake); });
  const say = (): void => { saidAt = performance.now(); const x = untrack(tp.time); spoken.set(L().spoken?.(x, untrack(fps)) ?? timecode(x, untrack(fps))); };
  effect(() => {
    tp.time(); const playing = tp.playing();
    untrack(() => {
      // paused: 400 ms after the last change (a scrub says its end); playing: at most every 5 s
      const run = (): void => { sayId = undefined; say(); };
      if (!playing) { clearTimeout(sayId); sayId = later(run, 400); }
      else if (sayId === undefined) sayId = later(run, Math.max(120, 5000 - (performance.now() - saidAt)));
    });
  });

  // ------------------------------------------------------------------ motion: play / pause morph
  const pp = h("span", { class: "m-vv-pp" }, () => glyph(tp.playing() ? pauseIcon : playIcon)) as HTMLElement;
  let first = true;
  effect(() => {
    tp.playing();
    untrack(() => {
      if (first) { first = false; return; }
      if (!still(props.motion)) playFx(pp, [{ opacity: 0.2, transform: "scale(.55) rotate(-60deg)" }, { opacity: 1, transform: "none" }], { duration: 280, easing: "back" });
    });
  });

  // ------------------------------------------------------------------ api and parts
  const api: ViewerApi = {
    renderer: r, transport: tp, canvas, drawAt: (x) => r.drawAt(x), seek, step, toggle, fps: () => untrack(fps),
    get root() { return root; },
  };
  const slot = (x: Slot): unknown => (typeof x === "function" ? (x as (a: ViewerApi) => unknown)(api) : x);
  const setGuides = (m: GuideMode): void => { guideMode.set(m); props.onGuideModeChange?.(m); };
  let lastGuides: GuideMode = untrack(guideMode) === "none" ? "both" : untrack(guideMode);
  const setScale = (v: "fit" | 1): void => { scale.set(v); props.onScaleChange?.(v); };
  const tc = (x: number): string => timecode(x, fps());
  const rateText = (): string | null => {
    const rt = tp.rate();
    if (rt === 1 || !tp.playing()) return null;
    return L().rate?.(rt) ?? `${rt < 0 ? "−" : ""}${Math.abs(rt)}×`;
  };

  const btn = (cls: string, icon: unknown, label: () => string, onClick: () => void, pressed?: () => boolean): unknown =>
    h(IconButton, { class: `m-vv-btn ${cls}`, size: "sm", inverse: true, icon, label, onClick, ...(pressed ? { pressed } : null) });
  const bar = (): unknown => {
    if (props.controls === false) return null;
    if (props.controls !== undefined && props.controls !== true) return h("div", { class: "m-vv-bar is-own" }, slot(props.controls));
    return h("div", { class: "m-vv-bar", role: "toolbar", "aria-label": () => L().controls ?? t`Transport` },
      h("div", { class: "m-vv-bar-start" },
        btn("m-vv-start", glyph(skipBack), () => L().start ?? t`Go to start`, () => { tp.pause(); seek(0); }),
        btn("m-vv-back", glyph(I.stepBack), () => L().stepBack ?? t`Previous frame`, () => step(-1)),
        h(IconButton, { class: "m-vv-btn m-vv-play", size: "md", shape: "round", variant: "solid", icon: pp, label: () => (tp.playing() ? L().pause ?? t`Pause` : L().play ?? t`Play`), onClick: toggle }),
        btn("m-vv-fwd", glyph(stepForward), () => L().stepForward ?? t`Next frame`, () => step(1)),
        btn("m-vv-end", glyph(I.toEnd), () => L().end ?? t`Go to end`, () => { tp.pause(); seek(untrack(s.duration)); }),
        props.loop !== false ? btn("m-vv-loop", glyph(I.loop), () => L().loop ?? t`Loop`, () => tp.setLoop(!untrack(tp.loop)), () => !!tp.loop()) : null,
      ),
      h("span", { class: "m-vv-time", "aria-hidden": "true" }, h("b", null, () => tc(tp.time())), h("span", { class: "m-vv-time-sep" }, " / "), () => tc(s.duration())),
      h("div", { class: "m-vv-bar-end" },
        props.guides !== false ? btn("m-vv-guides-btn", glyph(I.guides), () => L().guides ?? t`Guides`, () => { const m = untrack(guideMode); if (m !== "none") { lastGuides = m; setGuides("none"); } else setGuides(lastGuides); }, () => guideMode() !== "none") : null,
        props.quality !== false ? btn("m-vv-quality", glyph(I.proxy), () => L().proxy ?? t`Proxy playback`, () => { const v = !untrack(proxyOn); proxyOn.set(v); props.onProxyChange?.(v); }, () => proxyOn()) : null,
        props.zoom !== false ? btn("m-vv-zoom", () => glyph(scale() === "fit" ? I.actual : I.fit), () => (scale() === "fit" ? L().actual ?? t`Zoom to 100%` : L().fit ?? t`Zoom to fit`), () => setScale(untrack(scale) === "fit" ? 1 : "fit")) : null,
        props.fullscreen !== false && canFs ? btn("m-vv-fs", () => glyph(fsOn() ? I.exitFullscreen : I.fullscreen), () => (fsOn() ? L().exitFullscreen ?? t`Exit full screen` : L().fullscreen ?? t`Full screen`), toggleFs, () => fsOn()) : null,
      ));
  };

  const frame = h("div", {
    class: "m-vv-frame",
    style: () => { const b = box(); return { "--m-vv-x": `${b.x}px`, "--m-vv-y": `${b.y}px`, "--m-vv-w": `${b.width}px`, "--m-vv-h": `${b.height}px` }; },
  },
  canvas,
  h("div", { class: () => cx("m-vv-guides", `is-${guideMode()}`), "aria-hidden": "true", hidden: () => guideMode() === "none" },
    h("span", { class: "m-vv-safe-action" }), h("span", { class: "m-vv-safe-title" }), h("span", { class: "m-vv-thirds" })),
  props.overlay != null ? h("div", { class: "m-vv-overlay" }, slot(props.overlay)) : null) as HTMLElement;

  const stageEl = h("div", { class: () => cx("m-vv-stage", scale() === 1 && "is-actual") },
    frame,
    props.timecode !== false ? h("div", { class: "m-vv-tc", "aria-hidden": "true" }, h("span", null, () => tc(tp.time())), () => { const rt = rateText(); return rt ? h("span", { class: "m-vv-rate" }, rt) : null; }) : null,
    nudgeEl) as HTMLElement;
  observeSize(stageEl, (sz) => stage.set({ width: sz.width, height: sz.height }));

  const onKeyDown = (e: KeyboardEvent): void => {
    if (e.ctrlKey || e.metaKey || e.altKey || typing(e.target)) return;
    const k = e.key, btnTarget = (e.target as HTMLElement | null)?.closest?.("button");
    let done = true;
    if (k === " " || k === "Spacebar") { if (btnTarget) return; toggle(); }
    else if (k === "k" || k === "K") shuttle(0);
    else if (k === "j" || k === "J") shuttle(-1);
    else if (k === "l" || k === "L") shuttle(1);
    else if (k === "ArrowLeft" || k === "ArrowRight") {
      const dir = (k === "ArrowRight" ? 1 : -1) * (root && isRtl(root) ? -1 : 1);
      step(dir * (e.shiftKey ? untrack(fps) : 1));
    } else if (k === "Home") { tp.pause(); seek(0); }
    else if (k === "End") { tp.pause(); seek(untrack(s.duration)); }
    else if (k === "f" || k === "F") toggleFs();
    else done = false;
    if (done) { e.preventDefault(); wake(); }
  };

  root = h("div", {
    class: () => cx("m-vv", idle() && "is-idle", still(props.motion) && "is-still", fsOn() && "is-fullscreen", val(props.class)),
    style: () => ({ "--m-vv-stage-aspect": String(aspect()) }),
    role: "region", tabindex: "0", "aria-label": () => L().region ?? t`Program monitor`,
    "aria-keyshortcuts": "Space J K L ArrowLeft ArrowRight Shift+ArrowLeft Shift+ArrowRight Home End F",
    onKeyDown, onPointerMove: wake, onPointerDown: wake, onFocusIn: wake,
  }, stageEl, bar, h("div", { class: "m-sr-only", "aria-live": "polite" }, spoken)) as HTMLElement;

  props.onReady?.(api);
  return root;
}
