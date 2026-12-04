// Camera (march/capture): a phone-style camera app over a full-bleed viewfinder. Modes on a ModeDial (photo, video,
// portrait, burst, timer, qr, document); dark glass controls on top (flash, timer, grid, level, mirror) and below
// (looks, zoom, gallery · CaptureButton · flip); tap to focus / expose (FocusReticle), pinch to zoom (ZoomControl),
// a countdown (CountdownOverlay), the rule-of-thirds grid (ViewfinderGrid) and a level (LevelIndicator).
// The camera starts only from the user's press ("Open camera"); a page that blocks it, a refusal or a missing camera
// shows statusMessage() and a "Use demo" button (the animated demoSource()). Source can also be a MediaStream, a
// <video> or a <canvas>. AI work is the page's: `segment` (portrait blur mask), `detectCode` (QR where the browser
// has no BarcodeDetector) and `scanner` (document edges) are hooks. Every part can be turned off, every text replaced,
// every animation chosen or switched off (`animations`, `motion`).
import "./camera.css";
import "../../../props/index.ts";
import { signal, effect, untrack, onCleanup, getOwner, runWithOwner } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, setStyle, clamp, later, icon, type MaybeFn, type ClassProp } from "../../../ui/util.ts";
import { on as listen } from "../../../core/util.ts";
import { observeSize, owned } from "../../../ui/observe.ts";
import { labelWithKey } from "../../../ui/key-label.ts";
import { formatDuration, formatCount } from "../../../ui/format.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { onFrame } from "../../../motion/engine/clock.ts";
import { defineIcon } from "../../../icons/svg.ts";
import { zap } from "../../../icons/glyphs/zap.ts";
import { grid as gridIcon } from "../../../icons/glyphs/grid.ts";
import { flipHorizontal } from "../../../icons/glyphs/flipHorizontal.ts";
import { clock } from "../../../icons/glyphs/clock.ts";
import { edit as editIcon } from "../../../icons/glyphs/edit.ts";
import { image as imageIcon } from "../../../icons/glyphs/image.ts";
import { video as videoIcon } from "../../../icons/glyphs/video.ts";
import { sparkles } from "../../../icons/glyphs/sparkles.ts";
import { fileText } from "../../../icons/glyphs/fileText.ts";
import { user as userIcon } from "../../../icons/glyphs/user.ts";
import { hash } from "../../../icons/glyphs/hash.ts";
import { layers } from "../../../icons/glyphs/layers.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { Button } from "../../actions/button/index.ts";
import { Chip } from "../../actions/chip/index.ts";
import { CaptureButton, type CaptureMode } from "../capture-button/index.ts";
import { CountdownOverlay, countdown } from "../countdown-overlay/index.ts";
import { ViewfinderGrid } from "../viewfinder-grid/index.ts";
import { LevelIndicator } from "../level-indicator/index.ts";
import { FocusReticle, tapPoint } from "../focus-reticle/index.ts";
import { ZoomControl, pinchZoom } from "../zoom-control/index.ts";
import { ModeDial } from "../mode-dial/index.ts";
import { cameraStream, deviceTilt, drawFrame, policyAllows, statusMessage, type CaptureStatus, type Facing } from "../../../capture/core.ts";
import { recorder, type Recorder } from "../../../capture/record.ts";
import { cameraFilters, type CameraFilter } from "../../../capture/filters.ts";
import type { DemoSource } from "../../../capture/demo.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** A camera mode. @tr Bir kamera kipi. */
export type CameraMode = "photo" | "video" | "portrait" | "burst" | "timer" | "qr" | "document";
/** Viewfinder and photo shape (width:height); "full" fills the component. @tr Vizör ve fotoğraf biçimi (genişlik:yükseklik); "full" bileşeni doldurur. */
export type CameraAspect = "3:4" | "9:16" | "1:1" | "16:9" | "full";
/** A grid over the viewfinder. @tr Vizörün üstündeki ızgara. */
export type CameraGrid = "thirds" | "golden" | "square" | "crosshair" | "diagonal";
/** Where the picture comes from. @tr Görüntünün geldiği yer. */
export type CameraSource = "camera" | "demo" | MediaStream | HTMLVideoElement | HTMLCanvasElement;
/** A found code: its text and (optionally) its corners in source pixels. @tr Bulunan kod: metni ve (isteğe bağlı) kaynak pikselinde köşeleri. */
export interface CameraCode { text: string; points?: readonly { x: number; y: number }[] | undefined }
/** What the document scanner hook may give back: the page's corners in source pixels. @tr Belge tarayıcı kancasının döndürebileceği: sayfanın kaynak pikselindeki köşeleri. */
export interface CameraScan { corners?: readonly { x: number; y: number }[] | undefined }

/** About a shot or a clip. @tr Bir çekim ya da klip hakkında. */
export interface CameraShotMeta {
  mode: CameraMode;
  /** Pixels of the photo (0 for a video). @tr Fotoğrafın pikselleri (video için 0). */
  width: number;
  height: number;
  facing: Facing;
  filter: string;
  zoom: number;
  mirror: boolean;
  /** ms of a video. @tr Bir videonun ms süresi. */
  duration?: number | undefined;
  /** n-th shot of a burst (1-based). @tr Seri çekimin kaçıncı karesi (1'den). */
  burst?: number | undefined;
  /** Date.now() of the shot. @tr Çekimin Date.now() anı. */
  time: number;
}

/** An animation of the camera: false = off, or your own `(el) => void | Promise` instead. @tr Kameranın bir animasyonu: false = kapalı ya da yerine kendi `(el) => void | Promise`'in. */
export type CameraAnimation = boolean | ((el: HTMLElement) => unknown);

/** All texts (defaults translated). @tr Tüm metinler (varsayılanlar çevrilir). */
export interface CameraLabels {
  camera?: string; start?: string; startTitle?: string; startHint?: string; useDemo?: string; retry?: string;
  shutter?: string; record?: string; flip?: string; flash?: string; grid?: string; level?: string; mirror?: string; timer?: string;
  gallery?: string; edit?: string; filters?: string; zoom?: string; modes?: string;
  photo?: string; video?: string; portrait?: string; burst?: string; timerMode?: string; qr?: string; document?: string;
  photoTaken?: string; recordingStarted?: string; recordingStopped?: (time: string) => string; burstDone?: (n: number) => string;
  codeFound?: (text: string) => string; portraitHint?: string; qrHint?: string; documentHint?: string; noRecording?: string;
}

export interface CameraProps {
  /** "camera" (default: asks on the start press), "demo" (an animated stand-in), a MediaStream, a <video> or a <canvas>. @tr "camera" (varsayılan: başlat basışında sorar), "demo" (hareketli yedek), bir MediaStream, bir <video> ya da bir <canvas>. */
  source?: MaybeFn<CameraSource | undefined>;
  /** Which modes the dial offers, in order. Default all seven. @tr Kadranın sunduğu kipler, sırasıyla. Varsayılan yedisi de. */
  modes?: MaybeFn<readonly CameraMode[] | undefined>;
  /** The mode (controlled with onModeChange; else the camera keeps its own, starting here). @tr Kip (onModeChange ile denetimli; yoksa kamera kendininkini tutar, buradan başlar). */
  mode?: MaybeFn<CameraMode | undefined>;
  /** The mode was changed (dial, keyboard). @tr Kip değişti (kadran, klavye). */
  onModeChange?: ((mode: CameraMode) => void) | undefined;
  /** Viewfinder and photo shape: "3:4", "9:16", "1:1", "16:9" or "full" (default: fills the component). @tr Vizör ve fotoğraf biçimi: "3:4", "9:16", "1:1", "16:9" ya da "full" (varsayılan: bileşeni doldurur). */
  aspect?: MaybeFn<CameraAspect | undefined>;
  /** Front ("user", default) or back camera to start with. @tr Başlangıçta ön ("user", varsayılan) ya da arka kamera. */
  facing?: Facing | undefined;
  /** Record sound with video. Default false. @tr Videoyla ses de kaydet. Varsayılan false. */
  audio?: boolean | undefined;
  /** A photo was taken (each burst shot too). @tr Bir fotoğraf çekildi (seri çekimin her karesi de). */
  onPhoto?: ((blob: Blob, meta: CameraShotMeta) => void) | undefined;
  /** A video was recorded. @tr Bir video kaydedildi. */
  onVideo?: ((blob: Blob, meta: CameraShotMeta) => void) | undefined;
  /** Shows an edit button by the last shot: hands it to an editor. @tr Son çekimin yanında düzenle düğmesi gösterir: onu bir düzenleyiciye verir. */
  onEdit?: ((blob: Blob, meta: CameraShotMeta) => void) | undefined;
  /** The last-shot thumbnail was pressed. @tr Son çekim küçük resmine basıldı. */
  onOpenGallery?: ((blob: Blob | null, meta: CameraShotMeta | null) => void) | undefined;
  /** A QR / bar code was read (never opened by itself). @tr Bir QR / çubuk kod okundu (kendiliğinden açılmaz). */
  onCode?: ((text: string) => void) | undefined;
  /** Portrait hook: a person mask for a frame (white = keep sharp); without it portrait shows a soft depth look. @tr Portre kancası: bir kare için kişi maskesi (beyaz = net kalır); yoksa portre yumuşak bir derinlik görünümü gösterir. */
  segment?: ((frame: CanvasImageSource) => Promise<ImageData | HTMLCanvasElement | null>) | undefined;
  /** Code reader where the browser has no BarcodeDetector. @tr Tarayıcıda BarcodeDetector yoksa kod okuyucu. */
  detectCode?: ((frame: CanvasImageSource) => Promise<CameraCode | null>) | undefined;
  /** Document mode hook: gets frames (a canvas), may give back the page's corners. @tr Belge kipi kancası: kareleri (bir tuval) alır, sayfanın köşelerini döndürebilir. */
  scanner?: ((frame: HTMLCanvasElement) => CameraScan | null | void | Promise<CameraScan | null | void>) | undefined;
  /** Looks (CSS filter presets); default cameraFilters(). @tr Görünümler (CSS filtre hazırları); varsayılan cameraFilters(). */
  filters?: MaybeFn<readonly CameraFilter[] | undefined>;
  /** The look to start with (id). Default "none". @tr Başlangıç görünümü (kimlik). Varsayılan "none". */
  filter?: string | undefined;
  /** A look was picked. @tr Bir görünüm seçildi. */
  onFilterChange?: ((id: string) => void) | undefined;
  /** Timer seconds: 3 (default) or 10. @tr Zamanlayıcı saniyesi: 3 (varsayılan) ya da 10. */
  timer?: 3 | 10 | undefined;
  /** Highest zoom. Default 5 (the camera's own maximum when it zooms in hardware). @tr En yüksek yakınlaştırma. Varsayılan 5 (donanımda yakınlaştırıyorsa kameranın kendi üst sınırı). */
  maxZoom?: number | undefined;
  /** Stop recording by itself after this many ms (the shutter ring fills). @tr Bu kadar ms sonra kaydı kendiliğinden durdur (deklanşör halkası dolar). */
  maxDuration?: number | undefined;
  /** Photo file type. Default "image/jpeg". @tr Fotoğraf dosya türü. Varsayılan "image/jpeg". */
  photoType?: string | undefined;
  /** Mirror the front camera (preview and photo alike). Default true for the front camera. @tr Ön kamerayı aynala (önizleme ve fotoğraf aynı). Ön kamerada varsayılan true. */
  mirror?: boolean | undefined;
  /** All on-screen controls; false leaves the bare viewfinder (keys still work). Default true. @tr Ekrandaki tüm denetimler; false yalın vizörü bırakır (tuşlar yine çalışır). Varsayılan true. */
  controls?: boolean | undefined;
  /** The grid button (true), off (false) or the grid on from the start with that kind. @tr Izgara düğmesi (true), kapalı (false) ya da baştan açık o türde ızgara. */
  grid?: boolean | CameraGrid | undefined;
  /** The level button (motion sensors). Default true. @tr Su terazisi düğmesi (hareket algılayıcıları). Varsayılan true. */
  level?: boolean | undefined;
  /** The flash button (torch on the back camera, a white screen flash on the front). Default true. @tr Flaş düğmesi (arka kamerada fener, önde beyaz ekran flaşı). Varsayılan true. */
  flash?: boolean | undefined;
  /** The mirror button. Default true. @tr Aynalama düğmesi. Varsayılan true. */
  mirrorButton?: boolean | undefined;
  /** The flip-camera button. Default true. @tr Kamera çevirme düğmesi. Varsayılan true. */
  flip?: boolean | undefined;
  /** The zoom levels (pinch works without it). Default true. @tr Yakınlaştırma düzeyleri (sıkıştırma onsuz da çalışır). Varsayılan true. */
  zoom?: boolean | undefined;
  /** The looks bar. Default true. @tr Görünümler çubuğu. Varsayılan true. */
  filtersBar?: boolean | undefined;
  /** The last-shot thumbnail: true (default), false, or your own node. @tr Son çekim küçük resmi: true (varsayılan), false ya da kendi düğümün. */
  gallery?: boolean | Node | undefined;
  /** The mode dial. Default true (hidden with one mode). @tr Kip kadranı. Varsayılan true (tek kipte gizli). */
  modeDial?: boolean | undefined;
  /** "Use demo" next to a camera that cannot start. Default true. @tr Başlayamayan kameranın yanında "Use demo". Varsayılan true. */
  demo?: boolean | undefined;
  /** Your own start screen instead of the built-in one; gets the start function. @tr Yerleşik başlangıç ekranı yerine kendi ekranın; başlatma işlevini alır. */
  startScreen?: ((start: () => void) => unknown) | undefined;
  /** More buttons in the top bar. @tr Üst çubukta ek düğmeler. */
  actions?: unknown;
  /** Vibrate on a shot where the device can. Default true. @tr Aygıt destekliyorsa çekimde titreşim. Varsayılan true. */
  haptics?: boolean | undefined;
  /** Keyboard shortcuts (Space, F, G, T, Escape). Default true. @tr Klavye kısayolları (Boşluk, F, G, T, Escape). Varsayılan true. */
  keys?: boolean | undefined;
  /** Each animation on / off or replaced: shutter (dark blink), fly (thumbnail to the gallery), flip (3D turn), burst (fanned stack), flash (screen flash). @tr Her animasyon açık / kapalı ya da değiştirilmiş: shutter (karartma), fly (küçük resim galeriye), flip (3B dönüş), burst (yelpaze yığın), flash (ekran flaşı). */
  animations?: { shutter?: CameraAnimation; fly?: CameraAnimation; flip?: CameraAnimation; burst?: CameraAnimation; flash?: CameraAnimation } | undefined;
  /** false / "none": no animation at all (reduced motion does the same). @tr false / "none": hiç animasyon yok (azaltılmış hareket de aynısını yapar). */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: CameraLabels | undefined;
  /** Extra class on the root. @tr Köke eklenen sınıf. */
  class?: ClassProp;
}

/** The seven camera modes, in dial order. @tr Yedi kamera kipi, kadran sırasıyla. */
export const CAMERA_MODES: readonly CameraMode[] = ["photo", "video", "portrait", "burst", "timer", "qr", "document"];
const RATIO: Record<string, number> = { "3:4": 3 / 4, "9:16": 9 / 16, "1:1": 1, "16:9": 16 / 9 };
const ZOOMS = [1, 2, 3, 5];

const cameraIcon = defineIcon("camera", ["M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z", "o:12,13,3.5"]);
const flipCamIcon = defineIcon("flip-camera", ["M20 7h-3l-2-3h-6L7 7H4a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h4", "M16 19h4a2 2 0 0 0 2-2V9", "m9.5 13 1.5 1.5 1.5-1.5", "M11 14.5V12a2 2 0 0 1 3.5-1.3", "m14.5 13-1.5-1.5-1.5 1.5", "M13 11.5V14a2 2 0 0 1-3.5 1.3"]);
const levelIcon = defineIcon("level", ["M3 12h5", "M16 12h5", "o:12,12,3.5"]);
const qrIcon = defineIcon("qr", ["b:3,3,7,7,1", "b:14,3,7,7,1", "b:3,14,7,7,1", "M14 14h3v3", "M21 14v.01", "M14 21h7v-4"]);
const burstIcon = layers;

type Frame = HTMLVideoElement | HTMLCanvasElement;
// a MediaStream without naming the global (missing in tests and old engines)
const isStream = (x: unknown): x is MediaStream => !!x && typeof (x as MediaStream).getVideoTracks === "function";
type CodeDetector = { detect(src: CanvasImageSource): Promise<{ rawValue: string; cornerPoints?: { x: number; y: number }[] }[]> };

/** `<Camera onPhoto={(blob) => upload(blob)} />`, `<Camera source="demo" modes={["photo", "qr"]} onCode={show} aspect="1:1" />` */
export function Camera(props: CameraProps): Element {
  const L = (): CameraLabels => props.labels ?? {};
  const modeName = (m: CameraMode): string => {
    const l = L();
    return { photo: l.photo ?? t`Photo`, video: l.video ?? t`Video`, portrait: l.portrait ?? t`Portrait`, burst: l.burst ?? t`Burst`, timer: l.timerMode ?? t`Timer`, qr: l.qr ?? t`QR`, document: l.document ?? t`Document` }[m];
  };
  const owner = getOwner();
  const off = (): boolean => still(props.motion);
  const anim = (name: keyof NonNullable<CameraProps["animations"]>): CameraAnimation => (off() ? false : props.animations?.[name] ?? true);

  // ---- source --------------------------------------------------------------------------------------------------
  const cam = cameraStream({ facing: props.facing ?? "user", audio: props.audio });
  const override = signal<CameraSource | null>(null);
  const source = (): CameraSource => override() ?? val(props.source) ?? "camera";
  const isCamera = (): boolean => source() === "camera";
  const demoFacing = signal<Facing>(props.facing ?? "user");
  const facing = (): Facing => (isCamera() ? cam.facing() : demoFacing());
  const blockedUp = !policyAllows("camera");
  const status = (): CaptureStatus => (isCamera() ? (blockedUp && cam.status() === "idle" ? "blocked" : cam.status()) : "live");
  const live = (): boolean => status() === "live";
  let frame: Frame | null = null, demo: DemoSource | null = null, ownVideo: HTMLVideoElement | null = null;
  // the drawn stand-in loads only when it is used (its scenes are march/vfx/demo)
  const demoLib = signal<typeof import("../../../capture/demo.ts") | null>(null);

  // ---- state ---------------------------------------------------------------------------------------------------
  const ownMode = signal<CameraMode>(untrack(() => val(props.mode)) ?? "photo");
  const modes = (): readonly CameraMode[] => val(props.modes) ?? CAMERA_MODES;
  const mode = (): CameraMode => { const m = props.mode != null ? val(props.mode) ?? ownMode() : ownMode(); return modes().includes(m) ? m : modes()[0] ?? "photo"; };
  const setMode = (m: CameraMode): void => { if (m === mode()) return; if (recording()) void stopRecording(); cancelCount(); ownMode.set(m); props.onModeChange?.(m); announce(modeName(m)); };
  const gridKind = signal<CameraGrid | "none">(typeof props.grid === "string" ? props.grid : "none");
  const lastGrid = typeof props.grid === "string" ? props.grid : "thirds";
  const levelOn = signal(false), flashOn = signal(false), timerSec = signal<3 | 10>(props.timer ?? 3);
  const mirror = signal(props.mirror ?? true);
  const mirrored = (): boolean => facing() === "user" && mirror();
  const zoom = signal(1), exposure = signal(0), softExposure = signal(false);
  const focusAt = signal<{ x: number; y: number } | null>(null);
  const filterId = signal(props.filter ?? "none");
  const filters = (): readonly CameraFilter[] => val(props.filters) ?? cameraFilters();
  const filter = (): CameraFilter | undefined => filters().find((f) => f.id === filterId()) ?? filters()[0];
  const count = signal<number | null>(null), counting = signal(false);
  const recording = signal(false), rec = signal<Recorder | null>(null);
  const elapsed = (): number => rec()?.elapsed() ?? 0;
  const burstN = signal(0);
  const last = signal<{ blob: Blob; meta: CameraShotMeta; thumb: HTMLCanvasElement } | null>(null);
  const code = signal<CameraCode | null>(null), scan = signal<CameraScan | null>(null);
  const said = signal(""), wide = signal(false);
  const tilt = deviceTilt();
  const hwZoom = (): { min: number; max: number } | null => (isCamera() ? cam.caps().zoom : null);
  const maxZoom = (): number => hwZoom()?.max ?? props.maxZoom ?? 5;
  const softZoom = (): number => (hwZoom() ? 1 : zoom());

  let root!: HTMLElement, view!: HTMLElement, turn!: HTMLElement, stage!: HTMLElement, galleryBtn: HTMLElement | null = null;
  let blink!: HTMLElement, flashEl!: HTMLElement, stack: HTMLElement | null = null, portraitCanvas: HTMLCanvasElement | null = null;
  let countAbort: AbortController | null = null;

  const announce = (text: string): void => { said.set(""); later(() => said.set(text), 30); };
  const buzz = (p: number | number[]): void => { if (props.haptics !== false) (globalThis.navigator as Navigator & { vibrate?(p: number | number[]): boolean } | undefined)?.vibrate?.(p); };
  const run = async (name: keyof NonNullable<CameraProps["animations"]>, el: HTMLElement, frames: Keyframe[], o: { duration: number; easing?: string }): Promise<void> => {
    const a = anim(name);
    if (a === false) return;
    if (typeof a === "function") { await a(el); return; }
    await play(el, frames, { duration: o.duration, easing: o.easing ?? "out", fill: "none" }).finished;
  };

  // ---- the picture on the stage ----------------------------------------------------------------------------------
  const mount = (): Node | null => {
    const s = source();
    frame = null;
    if (s === "camera" || isStream(s)) {
      const v = (ownVideo ??= h("video", { class: "m-cam-media", muted: true, playsinline: true, autoplay: true, "aria-hidden": "true" }) as HTMLVideoElement);
      if (s === "camera") { const stop = cam.attach(v); onCleanup(stop); } else { v.muted = true; v.srcObject = s; void v.play?.()?.catch?.(() => {}); onCleanup(() => { v.srcObject = null; }); }
      frame = v; return v;
    }
    if (s === "demo") {
      const lib = demoLib();
      if (!lib) { void import("../../../capture/demo.ts").then((m) => demoLib.set(m)); return null; }
      demo ??= runWithOwner(owner, () => lib.demoSource({ width: 1280, height: 960 }))!;
      frame = demo.canvas; demo.canvas.classList.add("m-cam-media"); return demo.canvas;
    }
    s.classList.add("m-cam-media");
    frame = s; return s;
  };
  const shotSource = (): Frame | null => (mode() === "portrait" && props.segment && portraitCanvas?.width ? portraitCanvas : frame);
  const recordStream = (): MediaStream | null => {
    const s = source();
    if (s === "camera") return cam.stream();
    if (isStream(s)) return s;
    const c = (s === "demo" ? demo?.stream : null) ?? null;
    if (c) return c;
    const el = s === "demo" ? demo?.canvas : s;
    const cap = (el as (HTMLCanvasElement & { captureStream?(fps?: number): MediaStream }) | undefined)?.captureStream;
    return typeof cap === "function" ? cap.call(el, 30) : isStream((el as HTMLVideoElement | undefined)?.srcObject) ? (el as HTMLVideoElement).srcObject as MediaStream : null;
  };
  const viewAspect = (): number => { const a = val(props.aspect) ?? "full"; return RATIO[a] ?? (view?.clientWidth && view.clientHeight ? view.clientWidth / view.clientHeight : 3 / 4); };

  // ---- start / stop --------------------------------------------------------------------------------------------
  const start = (): void => { override.set(null); void cam.start().then((st) => { if (st !== "live") announce(statusMessage(st, "camera")); }); };
  const useDemo = (): void => { cam.stop(); override.set("demo"); };

  // ---- shots ---------------------------------------------------------------------------------------------------
  const meta = (extra: Partial<CameraShotMeta> = {}): CameraShotMeta => ({
    mode: mode(), width: 0, height: 0, facing: facing(), filter: filter()?.id ?? "none", zoom: zoom(), mirror: mirrored(), time: Date.now(), ...extra,
  });
  const grab = (): HTMLCanvasElement | null => {
    const src = shotSource();
    if (!src) return null;
    const f = filter();
    const css = [f?.css, softExposure() && exposure() ? `brightness(${(1 + exposure() * 0.35).toFixed(2)})` : ""].filter(Boolean).join(" ");
    const portraitLook = mode() === "portrait" && !props.segment;
    return drawFrame(src, globalThis.document.createElement("canvas"), {
      mirror: mirrored(), zoom: softZoom(), aspect: viewAspect(), filter: css || undefined,
      draw: (ctx, w, hh) => {
        f?.apply?.(ctx, w, hh);
        if (portraitLook && typeof ctx.createRadialGradient === "function") {
          const g = ctx.createRadialGradient(w / 2, hh * 0.45, Math.min(w, hh) * 0.3, w / 2, hh * 0.45, Math.max(w, hh) * 0.75);
          g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0,0.55)");
          ctx.fillStyle = g; ctx.fillRect(0, 0, w, hh);
        }
      },
    });
  };
  const toBlob = (c: HTMLCanvasElement): Promise<Blob | null> => new Promise((res) => (c.toBlob ? c.toBlob((b) => res(b), props.photoType ?? "image/jpeg", 0.92) : res(null)));
  const thumbOf = (c: HTMLCanvasElement): HTMLCanvasElement => {
    const s = 160 / Math.max(1, c.width, c.height);
    const th = globalThis.document.createElement("canvas");
    th.width = Math.max(1, Math.round(c.width * s)); th.height = Math.max(1, Math.round(c.height * s));
    th.getContext?.("2d")?.drawImage(c, 0, 0, th.width, th.height);
    th.className = "m-cam-thumb-img"; th.setAttribute("aria-hidden", "true");
    return th;
  };
  // the screen flash (front camera) or the torch (back camera) around the grab
  const withFlash = async <T>(fn: () => Promise<T>): Promise<T> => {
    if (!flashOn()) return fn();
    if (isCamera() && facing() === "environment" && cam.caps().torch) {
      await cam.torch(true); await new Promise((r) => setTimeout(r, 220));
      try { return await fn(); } finally { void cam.torch(false); }
    }
    root.classList.add("is-flashing");
    if (anim("flash") !== false) await run("flash", flashEl, [{ opacity: 0 }, { opacity: 1 }], { duration: 90, easing: "out" });
    await new Promise((r) => setTimeout(r, 120));
    try { return await fn(); } finally { root.classList.remove("is-flashing"); void run("flash", flashEl, [{ opacity: 1 }, { opacity: 0 }], { duration: 260, easing: "in-out" }); }
  };
  const fly = (thumb: HTMLCanvasElement): void => {
    if (anim("fly") === false || !galleryBtn) return;
    const a = view.getBoundingClientRect(), b = galleryBtn.getBoundingClientRect(), r = root.getBoundingClientRect();
    if (!a.width || !b.width) return;
    const ghost = h("canvas", { class: "m-cam-fly", width: thumb.width, height: thumb.height, "aria-hidden": "true" }) as HTMLCanvasElement;
    ghost.getContext?.("2d")?.drawImage(thumb, 0, 0);
    setStyle(ghost, { left: `${a.left - r.left}px`, top: `${a.top - r.top}px`, width: `${a.width}px`, height: `${a.height}px` });
    root.append(ghost);
    const s = b.width / a.width, dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
    const fl = anim("fly");
    const done = typeof fl === "function" ? Promise.resolve(fl(ghost)) : play(ghost, [{ transform: "translate(0,0) scale(1)", opacity: 1, borderRadius: "0px" }, { transform: `translate(${dx}px,${dy}px) scale(${s})`, opacity: 0.9 }], { duration: 420, easing: "expo", fill: "none" }).finished;
    void done.then(() => ghost.remove());
  };
  const photo = async (extra: Partial<CameraShotMeta> = {}): Promise<void> => {
    if (!live()) return;
    const c = await withFlash(async () => grab());
    if (!c) return;
    void run("shutter", blink, [{ opacity: 0 }, { opacity: 0.85, offset: 0.35 }, { opacity: 0 }], { duration: 180, easing: "out" });
    buzz(extra.burst ? 8 : 18);
    const thumb = thumbOf(c);
    const m = meta({ width: c.width, height: c.height, ...extra });
    const blob = await toBlob(c);
    if (extra.burst) addToStack(thumb); else fly(thumb);
    if (!blob) { last.set(null); return; }
    last.set({ blob, meta: m, thumb });
    if (!extra.burst) announce(L().photoTaken ?? t`Photo taken`);
    props.onPhoto?.(blob, m);
  };

  // burst: each shot joins a fanned stack by the gallery; the run ends 700 ms after the last shot
  let burstEnd: ReturnType<typeof setTimeout> | null = null;
  const addToStack = (thumb: HTMLCanvasElement): void => {
    const n = burstN();
    const card = h("span", { class: "m-cam-stack-card", "aria-hidden": "true" }, thumb) as HTMLElement;
    const rot = ((n % 5) - 2) * 7;
    setStyle(card, { transform: `rotate(${rot}deg)` });
    if (!stack) return;
    stack.append(card);
    while (stack.children.length > 6) stack.firstElementChild?.remove();
    void run("burst", card, [{ transform: `translateY(-2.5rem) rotate(${rot * 2}deg) scale(.6)`, opacity: 0 }, { transform: `rotate(${rot}deg) scale(1)`, opacity: 1 }], { duration: 260, easing: "back" });
  };
  const burstShot = (): void => {
    burstN.set(burstN() + 1);
    void photo({ burst: burstN() });
    if (burstEnd) clearTimeout(burstEnd);
    burstEnd = later(() => {
      burstEnd = null;
      const n = burstN();
      announce(L().burstDone?.(n) ?? t`${n} photos taken`);
      const cards = [...(stack?.children ?? [])] as HTMLElement[];
      void Promise.all(cards.map((c) => run("burst", c, [{ opacity: 1 }, { transform: "rotate(0deg) scale(.5)", opacity: 0 }], { duration: 300, easing: "in" }))).then(() => { for (const c of cards) c.remove(); burstN.set(0); });
    }, 700);
  };

  // timer: CountdownOverlay counts, the shutter ring fills; a second press (or Escape) cancels
  const cancelCount = (): void => { countAbort?.abort(); countAbort = null; count.set(null); counting.set(false); };
  const timed = async (): Promise<void> => {
    if (counting()) { cancelCount(); return; }
    const sec = timerSec();
    countAbort = new AbortController(); counting.set(true);
    const ok = await countdown(sec, { onTick: (n: number) => { count.set(n); if (n > 0) buzz(6); }, signal: countAbort.signal });
    count.set(null); counting.set(false); countAbort = null;
    if (ok) await photo();
  };

  // video
  const startRecording = (): void => {
    if (recording() || !live()) return;
    const s = recordStream();
    const r = s ? recorder(s) : null;
    if (!r?.supported) { announce(L().noRecording ?? t`Recording is not available here.`); recording.set(false); return; }
    r.start(); rec.set(r); recording.set(true); buzz(20);
    announce(L().recordingStarted ?? t`Recording`);
  };
  const stopRecording = async (): Promise<void> => {
    const r = rec();
    if (!r) { recording.set(false); return; }
    const ms = r.elapsed(), m = meta({ duration: ms });
    recording.set(false);
    const blob = await r.stop();
    rec.set(null); buzz([12, 40, 12]);
    const time = formatDuration(ms);
    announce(L().recordingStopped?.(time) ?? t`Recording stopped, ${time}`);
    if (blob) props.onVideo?.(blob, m);
  };
  const shutter = (): void => {
    const m = mode();
    if (m === "video") { if (recording()) void stopRecording(); else startRecording(); return; }
    if (m === "burst") { burstShot(); return; }
    if (m === "timer") { void timed(); return; }
    void photo();
  };

  // flip: a 3D turn of the preview on the engine around the restart
  const flip = async (): Promise<void> => {
    const turnOut = run("flip", turn, [{ transform: "perspective(1200px) rotateY(0deg)", opacity: 1 }, { transform: "perspective(1200px) rotateY(90deg)", opacity: 0.4 }], { duration: 200, easing: "in" });
    await turnOut;
    if (isCamera()) await cam.flip(); else demoFacing.set(demoFacing() === "user" ? "environment" : "user");
    zoom.set(1); focusAt.set(null);
    announce(facing() === "user" ? t`Front camera` : t`Back camera`);
    void run("flip", turn, [{ transform: "perspective(1200px) rotateY(-90deg)", opacity: 0.4 }, { transform: "perspective(1200px) rotateY(0deg)", opacity: 1 }], { duration: 260, easing: "out" });
  };
  const setZoom = (z: number): void => {
    const v = clamp(z, hwZoom()?.min ?? 1, maxZoom());
    zoom.set(v);
    if (hwZoom()) void cam.zoom(v);
  };
  const toggleGrid = (): void => { gridKind.set(gridKind() === "none" ? lastGrid : "none"); };
  const toggleLevel = async (): Promise<void> => {
    if (levelOn()) { levelOn.set(false); tilt.stop(); return; }
    levelOn.set(true);
    const st = await tilt.start();
    if (st !== "live") announce(statusMessage(st, "motion"));
  };
  const cycleTimer = (): void => { if (mode() !== "timer" && modes().includes("timer")) setMode("timer"); else timerSec.set(timerSec() === 3 ? 10 : 3); };

  // tap to focus and expose (hardware when the camera can, else the picture is brightened in CSS)
  const tapFocus = (e: MouseEvent): void => {
    if (!live() || (e.target as Element).closest("button, input, a, [role=slider], .m-cam-ui")) return;
    const p = tapPoint(e, view, mirrored());
    if (!p) return;
    focusAt.set(p); exposure.set(0);
    if (isCamera()) void cam.focusAt(p.x, p.y);
  };
  const setExposure = (v: number): void => {
    exposure.set(v);
    void (isCamera() ? cam.exposure(v) : Promise.resolve(false)).then((hw) => softExposure.set(!hw));
  };

  // ---- loops: portrait compositing (engine frames), code / document scanning (timers: not animation) ---------------
  let busy = false;
  const maskCanvas = (m: ImageData | HTMLCanvasElement): HTMLCanvasElement => {
    if ("getContext" in m) return m;
    const c = globalThis.document.createElement("canvas"); c.width = m.width; c.height = m.height;
    c.getContext?.("2d")?.putImageData(m, 0, 0);
    return c;
  };
  effect(() => {
    if (mode() !== "portrait" || !props.segment || !live()) return;
    const pc = portraitCanvas!, tmp = globalThis.document.createElement("canvas");
    const stop = onFrame(() => {
      const src = frame;
      if (busy || !src) return;
      const sw = (src as HTMLVideoElement).videoWidth || src.width, sh = (src as HTMLVideoElement).videoHeight || src.height;
      if (!sw || !sh) return;
      busy = true;
      void props.segment!(src).then((mask) => {
        busy = false;
        const ctx = pc.getContext("2d"), tctx = tmp.getContext("2d");
        if (!mask || !ctx || !tctx) return;
        if (pc.width !== sw) { pc.width = sw; pc.height = sh; tmp.width = sw; tmp.height = sh; }
        ctx.save(); ctx.filter = "blur(14px)"; ctx.drawImage(src, -20, -20, sw + 40, sh + 40); ctx.restore();
        tctx.globalCompositeOperation = "source-over"; tctx.clearRect(0, 0, sw, sh); tctx.drawImage(src, 0, 0, sw, sh);
        tctx.globalCompositeOperation = "destination-in"; tctx.drawImage(maskCanvas(mask), 0, 0, sw, sh);
        ctx.drawImage(tmp, 0, 0);
      }, () => { busy = false; });
    }, { phase: "render" });
    onCleanup(() => { stop(); if (portraitCanvas) portraitCanvas.width = 0; });
  });
  const every = (fn: () => void, ms: number): void => { const id = setInterval(fn, ms); onCleanup(() => clearInterval(id)); };
  let detector: CodeDetector | null | undefined;
  const readCode = async (src: Frame): Promise<CameraCode | null> => {
    if (detector === undefined) {
      const BD = (globalThis as unknown as { BarcodeDetector?: new (o: unknown) => CodeDetector }).BarcodeDetector;
      try { detector = BD ? new BD({ formats: ["qr_code"] }) : null; } catch { detector = null; }
    }
    if (detector) { const [c] = await detector.detect(src); return c ? { text: c.rawValue, points: c.cornerPoints } : null; }
    return props.detectCode ? props.detectCode(src) : null;
  };
  effect(() => {
    const m = mode();
    if (!live() || (m !== "qr" && m !== "document")) { code.set(null); scan.set(null); return; }
    let scanning = false;
    const scanCanvas = globalThis.document.createElement("canvas");
    every(() => {
      const src = frame;
      if (scanning || !src) return;
      scanning = true;
      const job = m === "qr" ? readCode(src).then((c) => {
        const before = code.peek();
        code.set(c);
        if (c && c.text !== before?.text) { props.onCode?.(c.text); buzz(15); announce(L().codeFound?.(c.text) ?? t`Code found: ${c.text}`); }
      }) : Promise.resolve(props.scanner?.(drawFrame(src, scanCanvas))).then((s) => scan.set(s ?? null));
      void job.catch(() => {}).finally(() => { scanning = false; });
    }, m === "qr" ? 300 : 500);
  });

  // ---- keyboard ----------------------------------------------------------------------------------------------------
  const key = (e: KeyboardEvent): void => {
    if (props.keys === false || e.ctrlKey || e.metaKey || e.altKey || (e.target as Element).closest("input, textarea, [contenteditable]")) return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (k === "Escape") { if (recording()) { e.preventDefault(); void stopRecording(); } else if (counting()) { e.preventDefault(); cancelCount(); } return; }
    if (!live()) return;
    if (k === " ") { if ((e.target as Element).closest("button, [role=slider], [role=radio], [role=tab]")) return; e.preventDefault(); shutter(); }
    else if (k === "f" && props.flip !== false) { e.preventDefault(); void flip(); }
    else if (k === "g" && props.grid !== false) { e.preventDefault(); toggleGrid(); }
    else if (k === "t" && modes().includes("timer")) { e.preventDefault(); cycleTimer(); }
  };

  // ---- the stage's look: zoom, mirror, filter, exposure (style object, compositor) --------------------------------------
  effect(() => {
    if (!stage) return;
    const z = softZoom(), mx = mirrored() ? -1 : 1;
    const css = [filter()?.css, softExposure() && exposure() ? `brightness(${(1 + exposure() * 0.35).toFixed(2)})` : ""].filter(Boolean).join(" ");
    setStyle(stage, { transform: z === 1 && mx === 1 ? null : `scale(${mx * z}, ${z})`, filter: css || null });
  });
  effect(() => { if (!root) return; const a = val(props.aspect) ?? "full"; setStyle(root, { "--m-cam-ar": RATIO[a] ? String(RATIO[a]) : null }); });
  // stop by itself at maxDuration (the shutter ring fills up to it)
  effect(() => {
    const r = rec(), max = props.maxDuration;
    if (r && max && r.elapsed() >= max && untrack(recording)) untrack(() => { void stopRecording(); });
  });

  onCleanup(() => { const r = rec.peek(); if (r && r.state.peek() !== "inactive") r.cancel(); });
  onCleanup(() => { cancelCount(); if (burstEnd) clearTimeout(burstEnd); cam.stop(); demo?.stop(); });

  // ---- parts -------------------------------------------------------------------------------------------------------
  const tipKey = (label: string, combo?: string): string => labelWithKey(label, props.keys === false ? null : combo);
  const glass = (o: { icon: unknown; label: string; combo?: string; pressed?: () => boolean; onClick: () => void; cls: string }): Element =>
    h(IconButton, { class: cx("m-cam-btn", o.cls), inverse: true, shape: "round", title: false, "m:tip": tipKey(o.label, o.combo), icon: o.icon, label: o.label, onClick: o.onClick, ...(o.pressed ? { pressed: o.pressed } : {}) }) as Element;
  const show = (p: boolean | undefined): boolean => props.controls !== false && p !== false;

  const topBar = (): Element => h("div", { class: "m-cam-top m-cam-ui" },
    show(props.flash) ? glass({ icon: zap, label: L().flash ?? t`Flash`, pressed: flashOn, onClick: () => flashOn.set(!flashOn()), cls: "m-cam-flash-btn" }) : null,
    () => (mode() === "timer" ? h(Chip, { class: "m-cam-chip m-cam-timer-chip", size: "sm", icon: clock, selected: true, selectedIcon: false, "m:tip": tipKey(L().timer ?? t`Timer`, "T"), onClick: () => timerSec.set(timerSec() === 3 ? 10 : 3) } as Parameters<typeof Chip>[0], () => `${timerSec()} s`) : null),
    () => (recording() ? h("span", { class: "m-cam-rec", role: "timer", "aria-label": () => `${L().recordingStarted ?? t`Recording`} ${formatDuration(elapsed())}` },
      h("i", { class: "m-cam-rec-dot", "aria-hidden": "true", ref: (d: HTMLElement) => { if (!off()) play(d, [{ opacity: 1, transform: "scale(1)" }, { opacity: 0.35, transform: "scale(.7)" }], { duration: 700, easing: "in-out", direction: "alternate", iterations: Infinity }); } }),
      h("span", { "aria-hidden": "true" }, () => formatDuration(elapsed()))) : null),
    () => (burstN() ? h("span", { class: "m-cam-pill m-cam-burst-count", "aria-hidden": "true" }, () => formatCount(burstN())) : null),
    h("span", { class: "m-cam-top-gap" }),
    props.actions ?? null,
    props.controls !== false && props.grid !== false ? glass({ icon: gridIcon, label: L().grid ?? t`Grid`, combo: "G", pressed: () => gridKind() !== "none", onClick: toggleGrid, cls: "m-cam-grid-btn" }) : null,
    show(props.level) ? glass({ icon: levelIcon, label: L().level ?? t`Level`, pressed: levelOn, onClick: () => { void toggleLevel(); }, cls: "m-cam-level-btn" }) : null,
    show(props.mirrorButton) ? () => (facing() === "user" ? glass({ icon: flipHorizontal, label: L().mirror ?? t`Mirror`, pressed: mirror, onClick: () => mirror.set(!mirror()), cls: "m-cam-mirror-btn" }) : null) : null);

  const hints = (): unknown => {
    const m = mode();
    if (m === "portrait" && !props.segment) return h("p", { class: "m-cam-hint m-cam-ui" }, L().portraitHint ?? t`Keep your subject in the middle`);
    if (m === "qr" && !code()) return h("p", { class: "m-cam-hint m-cam-ui" }, L().qrHint ?? t`Point at a QR code`);
    if (m === "document" && !scan()?.corners) return h("p", { class: "m-cam-hint m-cam-ui" }, L().documentHint ?? t`Fit the page inside the frame`);
    return null;
  };
  const codeText = (): unknown => (mode() === "qr" && code() ? h("p", { class: "m-cam-code m-cam-ui", title: code()!.text }, h("span", { class: "m-cam-code-text" }, code()!.text)) : null);

  // corner brackets around found points (code, page) in source pixels; the svg covers like the picture (slice)
  const brackets = (pts: readonly { x: number; y: number }[]): string => pts.map((p, i) => {
    const a = pts[(i + pts.length - 1) % pts.length]!, b = pts[(i + 1) % pts.length]!;
    const k = 0.22;
    return `M${p.x + (a.x - p.x) * k} ${p.y + (a.y - p.y) * k}L${p.x} ${p.y}L${p.x + (b.x - p.x) * k} ${p.y + (b.y - p.y) * k}`;
  }).join("");
  const frameSize = (): [number, number] => { const f = frame as HTMLVideoElement | null; return [f?.videoWidth || f?.width || 1280, f?.videoHeight || f?.height || 960]; };
  const marks = (): unknown => {
    const pts = mode() === "qr" ? code()?.points : mode() === "document" ? scan()?.corners : null;
    if (!pts || pts.length < 3) return null;
    const [w, hh] = frameSize();
    return h("svg", { class: cx("m-cam-marks", mode() === "qr" ? "is-code" : "is-page"), viewBox: `0 0 ${w} ${hh}`, preserveAspectRatio: "xMidYMid slice", "aria-hidden": "true",
      ref: (s: SVGElement) => { if (!off()) play(s, [{ opacity: 0, transform: "scale(1.08)" }, { opacity: 1, transform: "scale(1)" }], { duration: 260, easing: "back" }); } },
    h("polygon", { class: "m-cam-marks-fill", points: pts.map((p) => `${p.x},${p.y}`).join(" ") }),
    h("path", { class: "m-cam-marks-line", d: brackets(pts) }));
  };
  // guides while nothing is found: a scan square with a sweeping line (qr), a page outline (document)
  const guide = (): unknown => {
    const m = mode();
    if (m === "qr" && !code()) return h("div", { class: "m-cam-guide is-code", "aria-hidden": "true" }, h("i"), h("i"), h("i"), h("i"),
      h("b", { class: "m-cam-sweep", ref: (b: HTMLElement) => { if (!off()) play(b, [{ transform: "translateY(0)" }, { transform: "translateY(var(--m-cam-sweep, 12rem))" }], { duration: 1600, easing: "in-out", direction: "alternate", iterations: Infinity }); } }));
    if (m === "document" && !scan()?.corners) return h("div", { class: "m-cam-guide is-page", "aria-hidden": "true" }, h("i"), h("i"), h("i"), h("i"));
    return null;
  };

  const galleryPart = (): unknown => {
    if (!show(props.gallery === false ? false : true)) return h("span", { class: "m-cam-slot" });
    if (props.gallery instanceof Node) return props.gallery;
    return h("div", { class: "m-cam-gallery" },
      h("div", { class: "m-cam-stack", ref: (x: HTMLElement) => { stack = x; } }),
      h(IconButton, { class: "m-cam-thumb", inverse: true, title: false, "m:tip": L().gallery ?? t`Gallery`, label: L().gallery ?? t`Gallery`, ref: (x: HTMLElement) => { galleryBtn = x; },
        icon: () => last()?.thumb ?? imageIcon, onClick: () => props.onOpenGallery?.(last()?.blob ?? null, last()?.meta ?? null) }),
      props.onEdit ? () => (last() ? glass({ icon: editIcon, label: L().edit ?? t`Edit`, onClick: () => { const l = last(); if (l) props.onEdit!(l.blob, l.meta); }, cls: "m-cam-edit-btn" }) : null) : null);
  };
  const captureMode = (): CaptureMode => (mode() === "video" ? "video" : mode() === "burst" ? "burst" : "photo");
  const bottom = (): Element => h("div", { class: "m-cam-bottom m-cam-ui" }, h("div", { class: "m-cam-dials" },
    show(props.filtersBar) ? h("div", { class: "m-cam-looks", role: "group", "aria-label": L().filters ?? t`Looks` },
      () => filters().map((f) => h(Chip, { class: "m-cam-look", size: "sm", selected: () => filterId() === f.id, selectedIcon: false,
        icon: h("span", { class: "m-cam-swatch", "aria-hidden": "true", ref: (s: HTMLElement) => setStyle(s, { background: f.swatch ?? "currentColor" }) }),
        onClick: () => { filterId.set(f.id); props.onFilterChange?.(f.id); } }, f.label))) : null,
    show(props.zoom) ? h(ZoomControl, { class: "m-cam-zoom", value: zoom, levels: () => ZOOMS.filter((z) => z <= maxZoom()), min: () => hwZoom()?.min ?? 1, max: maxZoom, onChange: setZoom, label: L().zoom ?? t`Zoom` }) : null,
    show(props.modeDial) && modes().length > 1 ? h(ModeDial, { class: "m-cam-modes", value: mode, label: L().modes ?? t`Camera mode`, motion: props.motion,
      options: () => modes().map((m) => ({ value: m, label: modeName(m), icon: { photo: cameraIcon, video: videoIcon, portrait: userIcon, burst: burstIcon, timer: clock, qr: qrIcon, document: fileText }[m] })),
      onChange: (m: CameraMode) => setMode(m) }) : null),
    h("div", { class: "m-cam-row" },
      galleryPart(),
      h(CaptureButton, { class: "m-cam-shutter", size: "lg", mode: captureMode, recording, motion: props.motion, disabled: () => !live(),
        progress: () => { const c = count(); if (c != null) return 1 - c / timerSec(); return recording() && props.maxDuration ? elapsed() / props.maxDuration : null; },
        label: () => (mode() === "video" ? L().record ?? t`Record` : labelWithKey(L().shutter ?? t`Take photo`, props.keys === false ? null : "Space")),
        onCapture: () => { if (mode() === "burst") burstShot(); else shutter(); }, onRecordStart: startRecording, onRecordEnd: () => { void stopRecording(); } }),
      show(props.flip) ? glass({ icon: flipCamIcon, label: L().flip ?? t`Switch camera`, combo: "F", onClick: () => { void flip(); }, cls: "m-cam-flip-btn" }) : h("span", { class: "m-cam-slot" })));

  const startPart = (): unknown => {
    const st = status();
    if (st === "live") return null;
    if (st === "idle" && props.startScreen) return h("div", { class: "m-cam-empty" }, props.startScreen(start));
    const bad = st === "blocked" || st === "denied" || st === "unsupported" || st === "error";
    return h("div", { class: cx("m-cam-empty", bad && "is-off"), role: bad ? "alert" : null },
      h("span", { class: "m-cam-empty-art", "aria-hidden": "true", ref: (a: HTMLElement) => { if (!off()) play(a, [{ transform: "scale(.85)", opacity: 0 }, { transform: "scale(1)", opacity: 1 }], { duration: 420, easing: "back" }); } },
        h("span", { class: "m-cam-empty-ring" }), icon(cameraIcon, "m-cam-empty-icon")),
      h("p", { class: "m-cam-empty-title" }, bad ? statusMessage(st, "camera") : st === "starting" ? statusMessage("starting", "camera") : L().startTitle ?? t`Ready when you are`),
      st === "idle" ? h("p", { class: "m-cam-empty-hint" }, L().startHint ?? t`Your camera turns on only when you press the button.`) : null,
      h("div", { class: "m-cam-empty-actions" },
        st === "idle" || st === "denied" || st === "error" ? h(Button, { class: "m-cam-start", size: "lg", variant: "primary", icon: cameraIcon, onClick: start }, st === "idle" ? L().start ?? t`Open camera` : L().retry ?? t`Try again`) : null,
        props.demo !== false && st !== "starting" ? h(Button, { class: "m-cam-demo", size: st === "idle" ? "md" : "lg", variant: st === "idle" ? "ghost" : "primary", icon: sparkles, onClick: useDemo }, L().useDemo ?? t`Use demo`) : null));
  };

  return h("section", {
    class: () => cx("m-cam", wide() && "is-wide", (val(props.aspect) ?? "full") !== "full" && "is-aspect", recording() && "is-recording", `is-${mode()}`, !live() && "is-off", props.controls === false && "is-bare", val(props.class)),
    "aria-label": L().camera ?? t`Camera`, tabindex: -1, onKeyDown: key,
    ref: (x: HTMLElement) => { root = x; observeSize(x, (s) => wide.set(s.width > s.height * 1.05 && s.height < 720)); },
  },
  h("div", { class: "m-cam-view", ref: (x: HTMLElement) => { view = x; owned(pinchZoom(x, { get: () => zoom(), set: setZoom, min: () => hwZoom()?.min ?? 1, max: maxZoom })); }, onClick: tapFocus },
    h("div", { class: "m-cam-turn", ref: (x: HTMLElement) => { turn = x; } },
      h("div", { class: "m-cam-stage", ref: (x: HTMLElement) => { stage = x; } },
        h("div", { class: "m-cam-holder" }, mount),
        () => (mode() === "portrait" && props.segment ? (portraitCanvas ??= h("canvas", { class: "m-cam-media m-cam-portrait", "aria-hidden": "true" }) as HTMLCanvasElement) : null),
        marks)),
    () => (mode() === "portrait" && !props.segment ? h("div", { class: "m-cam-depth", "aria-hidden": "true" }) : null),
    () => (gridKind() !== "none" && live() ? h(ViewfinderGrid, { class: "m-cam-grid", kind: gridKind }) : null),
    () => (levelOn() && live() ? h(LevelIndicator, { class: "m-cam-level", roll: tilt.roll, pitch: tilt.pitch, tolerance: 1.5 }) : null),
    () => (live() ? h(FocusReticle, { class: "m-cam-focus", at: focusAt, exposure, onExposure: setExposure, hideAfter: 2600 }) : null),
    guide,
    h(CountdownOverlay, { class: "m-cam-count", count, motion: props.motion }),
    h("div", { class: "m-cam-flash", "aria-hidden": "true", ref: (x: HTMLElement) => { flashEl = x; } }),
    h("div", { class: "m-cam-blink", "aria-hidden": "true", ref: (x: HTMLElement) => { blink = x; } }),
    startPart),
  () => (live() && props.controls !== false ? [topBar(), hints(), codeText(), bottom()] : null),
  h("p", { class: "m-sr-only", "aria-live": "polite" }, said));
}
export type { CameraFilter };
