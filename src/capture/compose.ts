// march/capture/compose: one canvas that mixes live sources into a single picture and stream: the broadcast studio's
// program output, the screen recorder's screen + camera bubble, a guest grid. Scenes are lists of layers (a camera, a
// screen, an image, text, your own drawing); overlays sit above every scene (lower third, logo, alerts). Switching
// scenes cuts, fades, or plays any march/vfx transition (slide, wipe, zoom, page curl…), and a layer may run a march/vfx
// filter chain (a chroma key for a virtual set, a blur, a look): both need `videoFx` from march/vfx, passed in so a page
// without them never loads the GPU renderer.
//   const mix = compositor({ width: 1280, height: 720 })
//   mix.setScenes([{ id: "cam", layers: [{ id: "c", source: camStream }] }, { id: "talk", layers: [{ id: "s", source: screen }, { id: "b", source: camStream, x: .78, y: .7, w: .18, h: .26, shape: "circle" }] }])
//   await mix.go("talk", { transition: slide({ direction: "left" }), duration: 600 })   // compositor({ videoFx })
//   mix.update("talk", "b", { x: .05 }) · mix.setOverlays([{ id: "logo", source: logoImg, x: .9, y: .04, w: .07, h: .07 }])
//   mix.output() → MediaStream (canvas video + mixed audio of `audio(...)`) for recording, a replay buffer or a call
// The drawing runs on the motion engine's clock as essential work (real time, also while animations are paused: the
// output is media, not decoration). Under reduced motion, transitions become a short fade.
import { signal, onCleanup, getOwner, type Accessor } from "../core/reactive.ts";
import { onFrame } from "../motion/engine/clock.ts";
import { reducedNow } from "../motion/engine/prefs.ts";
import type { VideoFilter, FilterList } from "../vfx/filter.ts";
import type { VideoFx, VideoFxOptions, VideoSource } from "../vfx/renderer.ts";

/** march/vfx's videoFx (passed in: the compositor never loads the GPU renderer by itself). @tr march/vfx'in videoFx'i (dışarıdan verilir: karıştırıcı GPU oluşturucusunu kendisi yüklemez). */
export type VideoFxFactory = (canvas: HTMLCanvasElement, o: VideoFxOptions) => VideoFx;

/** Something a layer draws. @tr Bir katmanın çizdiği şey. */
export type LayerSource = MediaStream | HTMLVideoElement | HTMLCanvasElement | HTMLImageElement | ImageBitmap;

/** One drawn thing inside a scene; positions and sizes are 0–1 of the output. @tr Bir sahnede çizilen tek şey; konum ve boyutlar çıktının 0–1'i. */
export interface Layer {
  id: string;
  /** A camera, screen, video, canvas or image. @tr Kamera, ekran, video, tuval ya da görüntü. */
  source?: LayerSource | undefined;
  /** Text (drawn on a pill when `background` is set). @tr Metin (`background` verilirse bir hap üstüne çizilir). */
  text?: string | undefined;
  /** Your own drawing, every frame (t in ms). @tr Kendi çizimin, her karede (t ms). */
  draw?: ((ctx: CanvasRenderingContext2D, width: number, height: number, t: number) => void) | undefined;
  x?: number | undefined; y?: number | undefined; w?: number | undefined; h?: number | undefined;
  /** "cover" (default) or "contain". @tr "cover" (varsayılan) ya da "contain". */
  fit?: "cover" | "contain" | undefined;
  /** "rect" (default), "rounded" or "circle" (a camera bubble). @tr "rect" (varsayılan), "rounded" ya da "circle" (kamera balonu). */
  shape?: "rect" | "rounded" | "circle" | undefined;
  /** Corner radius for "rounded", 0–0.5 of the short side. Default 0.08. @tr "rounded" için köşe yarıçapı, kısa kenarın 0–0,5'i. Varsayılan 0,08. */
  radius?: number | undefined;
  mirror?: boolean | undefined;
  opacity?: number | undefined;
  /** A CSS filter for this layer. @tr Bu katman için CSS filtresi. */
  filter?: string | undefined;
  /** Ring around the layer: [width px, color]. @tr Katmanın çevresinde halka: [genişlik px, renk]. */
  ring?: readonly [number, string] | undefined;
  /** Text look. @tr Metin görünümü. */
  font?: string | undefined; color?: string | undefined; background?: string | undefined;
  align?: "start" | "center" | "end" | undefined;
  /** Software zoom into the source around (zoomX, zoomY) 0–1 (screen recorder auto-zoom). @tr Kaynağa (zoomX, zoomY) 0–1 çevresinde yazılımsal yakınlaştırma (ekran kaydedici otomatik yakınlaştırma). */
  zoom?: number | undefined; zoomX?: number | undefined; zoomY?: number | undefined;
  visible?: boolean | undefined;
  /** A march/vfx filter chain on this layer's picture (chroma key, blur, a look); needs the compositor's `videoFx`. @tr Bu katmanın görüntüsünde bir march/vfx süzgeç zinciri (renk anahtarı, bulanıklık, görünüm); karıştırıcının `videoFx`'ini ister. */
  fx?: FilterList | undefined;
  /** Named inputs of that chain (the chroma key's background, a second camera). @tr O zincirin adlı girdileri (renk anahtarının arka planı, ikinci kamera). */
  fxInputs?: Record<string, LayerSource> | undefined;
}

export interface Scene { id: string; name?: string | undefined; layers: readonly Layer[]; background?: string | undefined }

/**
 * A transition between scenes: "cut", "fade", a march/vfx transition (`slide()`, `wipe()`, `zoom()`… from
 * march/vfx/transitions/*; needs `videoFx`, else it fades), or a function that draws it itself (p 0→1).
 * @tr Sahneler arası geçiş: "cut", "fade", bir march/vfx geçişi (march/vfx/transitions/* içinden `slide()`, `wipe()`, `zoom()`…; `videoFx` ister, yoksa solar) ya da kendisi çizen bir işlev (p 0→1).
 */
export type SceneTransition = "cut" | "fade" | VideoFilter
  | ((ctx: CanvasRenderingContext2D, from: HTMLCanvasElement, to: HTMLCanvasElement, p: number, width: number, height: number) => void);

export interface GoOptions {
  transition?: SceneTransition | undefined;
  /** ms. Default 500. @tr ms. Varsayılan 500. */
  duration?: number | undefined;
}

export interface CompositorOptions {
  width?: number | undefined; height?: number | undefined;
  /** Output frame rate. Default 30. @tr Çıktı kare hızı. Varsayılan 30. */
  fps?: number | undefined;
  /** Background colour. Default "#0b0d12". @tr Arka plan rengi. Varsayılan "#0b0d12". */
  background?: string | undefined;
  /** An existing canvas to draw on (the preview). @tr Üzerine çizilecek var olan tuval (önizleme). */
  canvas?: HTMLCanvasElement | undefined;
  /** march/vfx's videoFx: enables vfx transitions and layer `fx` chains. @tr march/vfx'in videoFx'i: vfx geçişlerini ve katman `fx` zincirlerini açar. */
  videoFx?: VideoFxFactory | undefined;
}

export interface Compositor {
  readonly canvas: HTMLCanvasElement;
  readonly width: number; readonly height: number;
  /** The scene on air. @tr Yayındaki sahne. */
  readonly scene: Accessor<string>;
  readonly scenes: Accessor<readonly Scene[]>;
  /** A transition is running. @tr Bir geçiş sürüyor. */
  readonly switching: Accessor<boolean>;
  setScenes(list: readonly Scene[]): void;
  /** Change one layer of a scene. @tr Bir sahnenin bir katmanını değiştir. */
  update(sceneId: string, layerId: string, patch: Partial<Layer>): void;
  /** Layers above every scene (lower third, logo, alerts, pointer effects). @tr Her sahnenin üstündeki katmanlar (alt bant, logo, uyarılar, imleç efektleri). */
  setOverlays(list: readonly Layer[]): void;
  /** Put a scene on air. @tr Bir sahneyi yayına al. */
  go(id: string, opts?: GoOptions): Promise<void>;
  /** Draw a scene (not on air) into a canvas: the scene list's live thumbnails. @tr Bir sahneyi (yayında olmayan) bir tuvale çiz: sahne listesinin canlı küçük resimleri. */
  preview(id: string, canvas: HTMLCanvasElement): void;
  /** Mix these audio streams into the output (replaces the last list). @tr Bu ses akışlarını çıktıya karıştır (önceki listenin yerine). */
  audio(streams: readonly MediaStream[]): void;
  /** Canvas video + the mixed audio, for recording, a replay buffer or a call. @tr Tuval videosu + karışık ses; kayıt, tekrar tamponu ya da görüşme için. */
  output(): MediaStream | null;
  stop(): void;
}

const videos = new WeakMap<MediaStream, HTMLVideoElement>();
/** A muted playing <video> for a stream (shared per stream). */
function videoFor(s: MediaStream): HTMLVideoElement {
  let v = videos.get(s);
  if (!v) {
    v = globalThis.document.createElement("video");
    v.muted = true; v.playsInline = true; v.srcObject = s; void v.play?.()?.catch?.(() => {});
    videos.set(s, v);
  }
  return v;
}
const isStream = (x: unknown): x is MediaStream => !!x && typeof (x as MediaStream).getTracks === "function";
function sizeOf(src: CanvasImageSource): [number, number] {
  const v = src as HTMLVideoElement & HTMLImageElement;
  return [v.videoWidth || v.naturalWidth || (src as HTMLCanvasElement).width || 0, v.videoHeight || v.naturalHeight || (src as HTMLCanvasElement).height || 0];
}
const ease = (p: number): number => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);

function shapePath(ctx: CanvasRenderingContext2D, L: Layer, x: number, y: number, w: number, h: number): void {
  ctx.beginPath();
  if (L.shape === "circle") { ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2); return; }
  const r = L.shape === "rounded" ? Math.min(w, h) * (L.radius ?? 0.08) : 0;
  if (r > 0 && typeof ctx.roundRect === "function") ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h);
}

/** Draw one layer; `picture` may replace its source picture (the compositor passes the layer's fx output). @tr Tek bir katmanı çiz; `picture` kaynak görüntüsünün yerine geçebilir (karıştırıcı katmanın fx çıktısını verir). */
export function drawLayer(ctx: CanvasRenderingContext2D, L: Layer, W: number, H: number, t: number, picture?: (L: Layer, src: CanvasImageSource) => CanvasImageSource): void {
  if (L.visible === false) return;
  const x = (L.x ?? 0) * W, y = (L.y ?? 0) * H, w = (L.w ?? 1) * W, h = (L.h ?? 1) * H;
  ctx.save();
  ctx.globalAlpha = L.opacity ?? 1;
  if (L.filter) ctx.filter = L.filter;
  const clip = L.shape && L.shape !== "rect";
  if (clip) { shapePath(ctx, L, x, y, w, h); ctx.save(); ctx.clip(); }
  const raw = L.source ? (isStream(L.source) ? videoFor(L.source) : L.source) : null;
  const src = raw && picture ? picture(L, raw as CanvasImageSource) : raw;
  if (src) {
    const [sw, sh] = sizeOf(src as CanvasImageSource);
    if (sw && sh) {
      const z = Math.max(1, L.zoom ?? 1);
      let cw = sw / z, ch = sh / z;
      const fitCover = (L.fit ?? "cover") === "cover";
      let dx = x, dy = y, dw = w, dh = h;
      if (fitCover) { if (cw / ch > w / h) cw = ch * (w / h); else ch = cw / (w / h); }
      else { const s = Math.min(w / cw, h / ch); dw = cw * s; dh = ch * s; dx = x + (w - dw) / 2; dy = y + (h - dh) / 2; }
      const cx = Math.min(sw - cw, Math.max(0, (L.zoomX ?? 0.5) * sw - cw / 2)), cy = Math.min(sh - ch, Math.max(0, (L.zoomY ?? 0.5) * sh - ch / 2));
      ctx.save();
      if (L.mirror) { ctx.translate(dx * 2 + dw, 0); ctx.scale(-1, 1); }
      ctx.drawImage(src as CanvasImageSource, cx, cy, cw, ch, dx, dy, dw, dh);
      ctx.restore();
    }
  }
  if (L.draw) { ctx.save(); ctx.translate(x, y); L.draw(ctx, w, h, t); ctx.restore(); }
  if (L.text) {
    ctx.filter = "none";
    ctx.font = L.font ?? `600 ${Math.round(H * 0.045)}px system-ui, sans-serif`;
    ctx.textBaseline = "middle";
    const m = ctx.measureText(L.text), pad = H * 0.02, tw = m.width + pad * 2;
    const tx = L.align === "center" ? x + (w - tw) / 2 : L.align === "end" ? x + w - tw : x;
    if (L.background) { ctx.fillStyle = L.background; ctx.beginPath(); if (typeof ctx.roundRect === "function") ctx.roundRect(tx, y, tw, h, h / 2); else ctx.rect(tx, y, tw, h); ctx.fill(); }
    ctx.fillStyle = L.color ?? "#fff"; ctx.fillText(L.text, tx + pad, y + h / 2);
  }
  if (clip) ctx.restore();
  if (L.ring) { shapePath(ctx, L, x, y, w, h); ctx.lineWidth = L.ring[0]; ctx.strokeStyle = L.ring[1]; ctx.stroke(); }
  ctx.restore();
}

/** A scene mixer (see the top of this file). @tr Bir sahne karıştırıcı (dosyanın başına bak). */
export function compositor(opts: CompositorOptions = {}): Compositor {
  const W = opts.width ?? 1280, H = opts.height ?? 720, fps = opts.fps ?? 30, bg = opts.background ?? "#0b0d12";
  const doc = globalThis.document;
  const canvas = opts.canvas ?? doc.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext?.("2d") ?? null;
  const mk = (): [HTMLCanvasElement, CanvasRenderingContext2D | null] => { const c = doc.createElement("canvas"); c.width = W; c.height = H; return [c, c.getContext?.("2d") ?? null]; };
  const [aC, aX] = mk(), [bC, bX] = mk();
  const scenes = signal<readonly Scene[]>([]), scene = signal(""), switching = signal(false);
  let overlays: readonly Layer[] = [];
  let tr: { from: string; to: string; kind: SceneTransition; t0: number; dur: number; done: () => void } | null = null;
  // march/vfx parts (only with opts.videoFx): one renderer per layer with fx, one for a vfx transition
  const layerFx = new Map<string, { fx: VideoFx; src: CanvasImageSource }>();
  let trFx: { fx: VideoFx; p: number; filter: VideoFilter } | null = null;
  const toVideo = (x: LayerSource): VideoSource => (isStream(x) ? videoFor(x) : x);
  const fxOf = (id: string): FilterList => scenes.peek().flatMap((s) => s.layers).concat(overlays).find((x) => x.id === id)?.fx ?? [];
  const picture = opts.videoFx ? (L: Layer, src: CanvasImageSource): CanvasImageSource => {
    if (!L.fx) return src;
    let e = layerFx.get(L.id);
    if (!e || e.src !== src) {
      e?.fx.dispose();
      const ins = L.fxInputs;
      const fx = opts.videoFx!(doc.createElement("canvas"), {
        source: src as VideoSource, always: true,
        filters: () => { const f = fxOf(L.id); return typeof f === "function" ? f() : f; },
        inputs: ins ? Object.fromEntries(Object.entries(ins).map(([k, v]) => [k, toVideo(v)])) : {},
      });
      if (!fx.ok) { fx.dispose(); return src; }
      layerFx.set(L.id, (e = { fx, src }));
    }
    e.fx.draw();
    return e.fx.canvas as HTMLCanvasElement;
  } : undefined;
  let out: MediaStream | null = null, mixer: { ctx: AudioContext; dest: MediaStreamAudioDestinationNode; nodes: AudioNode[] } | null = null;

  const find = (id: string): Scene | undefined => scenes.peek().find((s) => s.id === id);
  const paint = (c: CanvasRenderingContext2D, s: Scene | undefined, t: number, w = W, h = H): void => {
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.scale(w / W, h / H);
    c.fillStyle = s?.background ?? bg; c.fillRect(0, 0, W, H);
    if (s) for (const L of s.layers) drawLayer(c, L, W, H, t, picture);
    c.restore();
  };
  const blend = (c: CanvasRenderingContext2D, kind: SceneTransition, p: number): void => {
    const e = ease(p);
    if (typeof kind === "function") { kind(c, aC, bC, e, W, H); return; }
    if (typeof kind === "object" && opts.videoFx) {
      if (!trFx || trFx.filter !== kind) {
        trFx?.fx.dispose(); trFx = null;
        const fx = opts.videoFx(doc.createElement("canvas"), {
          source: aC, inputs: { next: bC }, always: true, maxSize: Math.max(W, H),
          filters: () => (trFx ? [{ ...trFx.filter, params: { ...trFx.filter.params, progress: trFx.p } }] : []),
        });
        if (fx.ok) trFx = { fx, p, filter: kind }; else fx.dispose();
      }
      if (trFx) { trFx.p = p; trFx.fx.draw(); c.drawImage(trFx.fx.canvas as HTMLCanvasElement, 0, 0, W, H); return; }
    }
    // "fade", and a vfx transition without videoFx / WebGL2
    c.drawImage(aC, 0, 0); c.save(); c.globalAlpha = e; c.drawImage(bC, 0, 0); c.restore();
  };
  const frame = (): void => {
    if (!ctx) return;
    const t = performance.now();
    if (tr) {
      const p = Math.min(1, (t - tr.t0) / tr.dur);
      if (aX) paint(aX, find(tr.from), t);
      if (bX) paint(bX, find(tr.to), t);
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      blend(ctx, tr.kind, p);
      if (p >= 1) { const d = tr.done; tr = null; switching.set(false); trFx?.fx.dispose(); trFx = null; d(); }
    } else paint(ctx, find(scene.peek()), t);
    for (const L of overlays) drawLayer(ctx, L, W, H, t, picture);
  };
  const stopFrame = onFrame(frame, { phase: "render", essential: true });

  const self: Compositor = {
    canvas, width: W, height: H, scene, scenes, switching,
    setScenes(list) { scenes.set(list); if (!list.some((s) => s.id === scene.peek())) scene.set(list[0]?.id ?? ""); },
    update(sid, lid, patch) {
      scenes.set(scenes.peek().map((s) => (s.id !== sid ? s : { ...s, layers: s.layers.map((L) => (L.id === lid ? { ...L, ...patch } : L)) })));
    },
    setOverlays(list) { overlays = list; },
    go(id, o = {}) {
      const from = scene.peek();
      if (id === from || !find(id)) return Promise.resolve();
      let kind = o.transition ?? "fade", dur = o.duration ?? 500;
      if (reducedNow() && kind !== "cut") { kind = "fade"; dur = Math.min(dur, 200); }
      scene.set(id);
      if (kind === "cut" || dur <= 0) return Promise.resolve();
      tr?.done();
      switching.set(true);
      return new Promise((done) => { tr = { from, to: id, kind, t0: performance.now(), dur, done }; });
    },
    preview(id, c) {
      const x = c.getContext?.("2d"); if (!x) return;
      paint(x, find(id), performance.now(), c.width, c.height);
    },
    audio(streams) {
      const Ctx = (globalThis as unknown as { AudioContext?: typeof AudioContext }).AudioContext;
      if (!Ctx) return;
      if (!mixer) { const audio = new Ctx(); mixer = { ctx: audio, dest: audio.createMediaStreamDestination(), nodes: [] }; }
      for (const n of mixer.nodes) n.disconnect();
      mixer.nodes = streams.filter((s) => s.getAudioTracks().length).map((s) => { const n = mixer!.ctx.createMediaStreamSource(s); n.connect(mixer!.dest); return n; });
      if (out && !out.getAudioTracks().length) for (const a of mixer.dest.stream.getAudioTracks()) out.addTrack(a);
    },
    output() {
      if (out) return out;
      const cap = (canvas as HTMLCanvasElement & { captureStream?(f?: number): MediaStream }).captureStream;
      if (typeof cap !== "function") return null;
      out = cap.call(canvas, fps);
      if (mixer) for (const a of mixer.dest.stream.getAudioTracks()) out.addTrack(a);
      return out;
    },
    stop() {
      stopFrame(); tr?.done(); tr = null; switching.set(false);
      trFx?.fx.dispose(); trFx = null; for (const e of layerFx.values()) e.fx.dispose(); layerFx.clear();
      if (out) for (const t of out.getVideoTracks()) t.stop();
      for (const n of mixer?.nodes ?? []) n.disconnect();
      void mixer?.ctx.close?.(); mixer = null; out = null;
    },
  };
  if (getOwner()) onCleanup(() => self.stop());
  return self;
}
