// march/capture/core: the camera, the screen and the device's tilt as reactive sources, one way to ask for each, and a frame
// grab. Every live/capture component (Camera, StoryCamera, PhotoBooth, ScreenRecorder, BroadcastStudio, Video360…)
// starts its inputs here, so permission, Permissions-Policy and "not supported" read the same everywhere.
//   const cam = cameraStream({ facing: "user" })     // nothing is asked until start() (call it from a click)
//   await cam.start(); cam.attach(videoEl)          // live; cam.status() "live" | "blocked" | "denied" | …
//   cam.flip() · cam.zoom(2) · cam.torch(true) · cam.focusAt(0.4, 0.6) · cam.caps().zoom · cam.stop()
//   const scr = screenStream({ audio: true }); await scr.start()
//   const blob = await grabFrame(videoEl, { mirror: true, type: "image/jpeg" })
//   const tilt = deviceTilt(); await tilt.start(); tilt.roll()   // degrees, 0 = level
// A feature the page's Permissions-Policy does not allow ends as status "blocked" with a clear message instead of a
// browser error; policyAllows("camera") answers it up front so a component can show its "off" state at once.
import { signal, onCleanup, getOwner, type Accessor } from "../core/reactive.ts";
import { on } from "../core/util.ts";
import { t, messages } from "../core/i18n.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** A browser feature that a Permissions-Policy can switch off. @tr Bir Permissions-Policy'nin kapatabildiği tarayıcı özelliği. */
export type CaptureFeature = "camera" | "microphone" | "display-capture" | "xr-spatial-tracking" | "accelerometer" | "gyroscope";

/** Where a capture source stands. @tr Bir yakalama kaynağının durumu. */
export type CaptureStatus = "idle" | "starting" | "live" | "blocked" | "denied" | "unsupported" | "error";

type PolicyDoc = Document & {
  permissionsPolicy?: { allowsFeature(f: string): boolean };
  featurePolicy?: { allowsFeature(f: string): boolean };
};

/**
 * True when the page's Permissions-Policy lets this document use the feature (true where the browser cannot tell).
 * @tr Sayfanın Permissions-Policy'si bu belgenin özelliği kullanmasına izin veriyorsa true (tarayıcı söyleyemiyorsa true).
 */
export function policyAllows(feature: CaptureFeature): boolean {
  const d = globalThis.document as PolicyDoc | undefined;
  const p = d?.permissionsPolicy ?? d?.featurePolicy;
  try { return p ? p.allowsFeature(feature) : true; } catch { return true; }
}

/** The message a component shows for a status other than live (translated). @tr Canlı dışındaki bir durum için bileşenin gösterdiği ileti (çevrilmiş). */
export function statusMessage(status: CaptureStatus, what: "camera" | "screen" | "microphone" | "motion" | "xr" = "camera"): string {
  const name = what === "camera" ? t`camera` : what === "screen" ? t`screen sharing` : what === "microphone" ? t`microphone` : what === "motion" ? t`motion sensors` : t`VR viewing`;
  switch (status) {
    case "blocked": return t`This page does not allow the ${name} (Permissions-Policy).`;
    case "denied": return t`Access to the ${name} was refused. Allow it in the browser's site settings.`;
    case "unsupported": return t`This browser has no ${name} support.`;
    case "error": return t`The ${name} could not start.`;
    case "starting": return t`Starting the ${name}…`;
    default: return "";
  }
}

/** Which capture features this browser has. @tr Bu tarayıcıda hangi yakalama özelliklerinin olduğu. */
export function mediaSupport(): { camera: boolean; screen: boolean; recorder: boolean; webrtc: boolean; xr: boolean; barcode: boolean; faces: boolean; orientation: boolean } {
  const g = globalThis as Record<string, unknown>;
  const md = (globalThis.navigator as Navigator | undefined)?.mediaDevices as (MediaDevices & Record<string, unknown>) | undefined;
  return {
    camera: typeof md?.getUserMedia === "function",
    screen: typeof md?.getDisplayMedia === "function",
    recorder: typeof g["MediaRecorder"] === "function",
    webrtc: typeof g["RTCPeerConnection"] === "function",
    xr: !!(globalThis.navigator as unknown as Record<string, unknown> | undefined)?.["xr"],
    barcode: typeof g["BarcodeDetector"] === "function",
    faces: typeof g["FaceDetector"] === "function",
    orientation: typeof g["DeviceOrientationEvent"] === "function",
  };
}

const errStatus = (e: unknown): CaptureStatus => {
  const n = (e as Error | null)?.name;
  return n === "NotAllowedError" || n === "SecurityError" ? "denied" : n === "NotFoundError" || n === "OverconstrainedError" || n === "NotSupportedError" ? "unsupported" : "error";
};
const stopTracks = (s: MediaStream | null): void => { if (s) for (const tr of s.getTracks()) tr.stop(); };

/** A live input with a status. @tr Durumu olan canlı bir giriş. */
export interface LiveSource {
  /** The stream while live, else null. @tr Canlıyken akış, değilse null. */
  readonly stream: Accessor<MediaStream | null>;
  /** idle, starting, live, blocked (policy), denied, unsupported or error. @tr idle, starting, live, blocked (politika), denied, unsupported ya da error. */
  readonly status: Accessor<CaptureStatus>;
  /** A readable message for the status ("" while idle / live). @tr Durum için okunur ileti (idle / live iken ""). */
  readonly message: Accessor<string>;
  /** Start (asks for permission the first time: call it from a click). @tr Başlat (ilk seferde izin ister: bir tıklamadan çağır). */
  start(): Promise<CaptureStatus>;
  /** Stop and release the device. @tr Durdur ve aygıtı bırak. */
  stop(): void;
  /** Show the stream in a <video> (muted, inline); returns the detach. @tr Akışı bir <video>'da göster (sessiz, satır içi); ayırmayı döndürür. */
  attach(video: HTMLVideoElement): () => void;
}

function liveSource(kind: "camera" | "screen", open: () => Promise<MediaStream>, feature: CaptureFeature, available: () => boolean): LiveSource & { _set(s: MediaStream | null): void } {
  const stream = signal<MediaStream | null>(null), status = signal<CaptureStatus>("idle"), message = signal("");
  const videos = new Set<HTMLVideoElement>();
  const set = (st: CaptureStatus): CaptureStatus => { status.set(st); message.set(statusMessage(st, kind)); return st; };
  const show = (s: MediaStream | null): void => {
    for (const v of videos) { v.srcObject = s; if (s) void v.play?.()?.catch?.(() => {}); }
  };
  const self = {
    stream, status, message,
    _set(s: MediaStream | null) {
      const old = stream.peek(); if (old && old !== s) stopTracks(old);
      stream.set(s); show(s);
      if (s) {
        set("live");
        // the user ended it from the browser's own bar ("Stop sharing") or unplugged the device
        for (const tr of s.getVideoTracks()) tr.addEventListener?.("ended", () => { if (stream.peek() === s) { stream.set(null); show(null); set("idle"); } });
      }
    },
    async start(): Promise<CaptureStatus> {
      if (!policyAllows(feature)) return set("blocked");
      if (!available()) return set("unsupported");
      set("starting");
      try { self._set(await open()); return "live"; }
      catch (e) { return set(policyAllows(feature) ? errStatus(e) : "blocked"); }
    },
    stop() { stopTracks(stream.peek()); stream.set(null); show(null); set("idle"); },
    attach(video: HTMLVideoElement) {
      video.muted = true; video.playsInline = true; video.setAttribute("playsinline", "");
      videos.add(video); video.srcObject = stream.peek(); if (stream.peek()) void video.play?.()?.catch?.(() => {});
      return () => { videos.delete(video); video.srcObject = null; };
    },
  };
  if (getOwner()) onCleanup(() => self.stop());
  return self;
}

/** Facing: "user" (front, selfie) or "environment" (back). @tr Yön: "user" (ön, özçekim) ya da "environment" (arka). */
export type Facing = "user" | "environment";

export interface CameraOptions {
  /** Front or back camera. Default "user". @tr Ön ya da arka kamera. Varsayılan "user". */
  facing?: Facing | undefined;
  /** A camera by id (from devices()); wins over facing. @tr Kimliğiyle bir kamera (devices()'tan); facing'den önce gelir. */
  deviceId?: string | undefined;
  /** Ideal width / height in px. Default 1280 × 720. @tr İdeal genişlik / yükseklik (px). Varsayılan 1280 × 720. */
  width?: number | undefined;
  height?: number | undefined;
  /** Ideal frame rate. Default 30. @tr İdeal kare hızı. Varsayılan 30. */
  fps?: number | undefined;
  /** The microphone too (for video with sound). Default false. @tr Mikrofon da (sesli video için). Varsayılan false. */
  audio?: boolean | undefined;
}

/** What the running camera can do in hardware. @tr Çalışan kameranın donanımda yapabildikleri. */
export interface CameraCaps {
  zoom: { min: number; max: number; step: number } | null;
  torch: boolean;
  /** Tap to focus / expose at a point (pointsOfInterest). @tr Bir noktaya dokunarak odak / pozlama (pointsOfInterest). */
  focus: boolean;
  /** Exposure compensation range. @tr Pozlama telafisi aralığı. */
  exposure: { min: number; max: number; step: number } | null;
}

export interface CameraStream extends LiveSource {
  /** The facing in use. @tr Kullanılan yön. */
  readonly facing: Accessor<Facing>;
  /** The cameras on this device (labels after permission). @tr Bu aygıttaki kameralar (etiketler izinden sonra). */
  readonly devices: Accessor<readonly MediaDeviceInfo[]>;
  /** Hardware abilities of the running camera. @tr Çalışan kameranın donanım yetenekleri. */
  readonly caps: Accessor<CameraCaps>;
  /** Switch front ↔ back (restarts when live). @tr Ön ↔ arka geçişi (canlıysa yeniden başlar). */
  flip(): Promise<CaptureStatus>;
  /** Use a camera by id. @tr Kimliğiyle bir kamera kullan. */
  use(deviceId: string): Promise<CaptureStatus>;
  /** Hardware zoom where supported; false = the component zooms the picture itself. @tr Destekleniyorsa donanım yakınlaştırması; false = bileşen görüntüyü kendisi büyütür. */
  zoom(level: number): Promise<boolean>;
  /** Torch (flash light) on the back camera. @tr Arka kamerada fener (flaş ışığı). */
  torch(on: boolean): Promise<boolean>;
  /** Focus and expose at a point (0–1 of the picture). @tr Bir noktada odakla ve pozla (görüntünün 0–1'i). */
  focusAt(x: number, y: number): Promise<boolean>;
  /** Exposure compensation (in the caps.exposure range). @tr Pozlama telafisi (caps.exposure aralığında). */
  exposure(value: number): Promise<boolean>;
}

const NO_CAPS: CameraCaps = { zoom: null, torch: false, focus: false, exposure: null };
type Caps = Record<string, { min: number; max: number; step: number } | boolean | string[] | undefined>;

/** A camera, not started (see the top of this file). @tr Başlatılmamış bir kamera (dosyanın başına bak). */
export function cameraStream(opts: CameraOptions = {}): CameraStream {
  const facing = signal<Facing>(opts.facing ?? "user");
  const devices = signal<readonly MediaDeviceInfo[]>([]), caps = signal<CameraCaps>(NO_CAPS);
  let deviceId = opts.deviceId;
  const md = (): MediaDevices | undefined => globalThis.navigator?.mediaDevices;
  const open = async (): Promise<MediaStream> => {
    const video: MediaTrackConstraints = {
      width: { ideal: opts.width ?? 1280 }, height: { ideal: opts.height ?? 720 }, frameRate: { ideal: opts.fps ?? 30 },
      ...(deviceId ? { deviceId: { exact: deviceId } } : { facingMode: facing.peek() }),
    };
    const s = await md()!.getUserMedia({ video, audio: !!opts.audio });
    const tr = s.getVideoTracks()[0];
    const c = (tr?.getCapabilities?.() ?? {}) as unknown as Caps;
    const range = (k: string) => { const r = c[k] as { min: number; max: number; step: number } | undefined; return r && typeof r === "object" && "max" in r && r.max > r.min ? { min: r.min, max: r.max, step: r.step || 0.1 } : null; };
    caps.set({ zoom: range("zoom"), torch: c["torch"] === true, focus: Array.isArray(c["focusMode"]) || "pointsOfInterest" in c, exposure: range("exposureCompensation") });
    const set = tr?.getSettings?.() as { facingMode?: string } | undefined;
    if (set?.facingMode === "user" || set?.facingMode === "environment") facing.set(set.facingMode);
    void md()!.enumerateDevices?.().then((all) => devices.set(all.filter((d) => d.kind === "videoinput"))).catch(() => {});
    return s;
  };
  const base = liveSource("camera", open, "camera", () => typeof md()?.getUserMedia === "function");
  const track = (): MediaStreamTrack | undefined => base.stream.peek()?.getVideoTracks()[0];
  const apply = async (c: Record<string, unknown>): Promise<boolean> => {
    const tr = track(); if (!tr?.applyConstraints) return false;
    try { await tr.applyConstraints({ advanced: [c as MediaTrackConstraintSet] }); return true; } catch { return false; }
  };
  const restart = async (): Promise<CaptureStatus> => (base.stream.peek() ? (stopTracks(base.stream.peek()), base.start()) : base.status.peek());
  const self: CameraStream = {
    ...base, facing, devices, caps,
    flip() { deviceId = undefined; facing.set(facing.peek() === "user" ? "environment" : "user"); caps.set(NO_CAPS); return restart(); },
    use(id) { deviceId = id; return restart(); },
    zoom(level) { return caps.peek().zoom ? apply({ zoom: level }) : Promise.resolve(false); },
    torch(on) { return caps.peek().torch ? apply({ torch: on }) : Promise.resolve(false); },
    focusAt(x, y) { return caps.peek().focus ? apply({ pointsOfInterest: [{ x, y }], focusMode: "single-shot", exposureMode: "single-shot" }) : Promise.resolve(false); },
    exposure(value) { return caps.peek().exposure ? apply({ exposureCompensation: value }) : Promise.resolve(false); },
  };
  return self;
}

export interface ScreenOptions {
  /** The tab's / system sound too. Default false. @tr Sekmenin / sistemin sesi de. Varsayılan false. */
  audio?: boolean | undefined;
  /** The pointer in the picture: "always" (default), "motion" or "never". @tr Görüntüde imleç: "always" (varsayılan), "motion" ya da "never". */
  cursor?: "always" | "motion" | "never" | undefined;
  /** Offer this tab first (in-page click highlights and zoom need it). @tr Önce bu sekmeyi öner (sayfa içi tıklama vurgusu ve yakınlaştırma bunu ister). */
  preferCurrentTab?: boolean | undefined;
  /** Ideal frame rate. Default 30. @tr İdeal kare hızı. Varsayılan 30. */
  fps?: number | undefined;
}

export interface ScreenStream extends LiveSource {
  /** What was shared: "browser" (a tab), "window", "monitor" or "" (unknown). @tr Paylaşılan: "browser" (sekme), "window", "monitor" ya da "" (bilinmiyor). */
  readonly surface: Accessor<string>;
  /** True when the shared tab is this page (pointer effects can be drawn). @tr Paylaşılan sekme bu sayfaysa true (imleç efektleri çizilebilir). */
  readonly ownTab: Accessor<boolean>;
}

/** The screen, a window or a tab, not started. @tr Başlatılmamış ekran, pencere ya da sekme. */
export function screenStream(opts: ScreenOptions = {}): ScreenStream {
  const surface = signal(""), ownTab = signal(false);
  const md = (): (MediaDevices & { getDisplayMedia?(c: unknown): Promise<MediaStream> }) | undefined => globalThis.navigator?.mediaDevices;
  const open = async (): Promise<MediaStream> => {
    const s = await md()!.getDisplayMedia!({
      video: { cursor: opts.cursor ?? "always", frameRate: { ideal: opts.fps ?? 30 } }, audio: !!opts.audio,
      ...(opts.preferCurrentTab ? { preferCurrentTab: true, selfBrowserSurface: "include" } : {}),
    });
    const st = s.getVideoTracks()[0]?.getSettings?.() as { displaySurface?: string } | undefined;
    surface.set(st?.displaySurface ?? "");
    // a tab of this page: the browser offers no direct flag, so a shared "browser" surface with preferCurrentTab counts
    ownTab.set(!!opts.preferCurrentTab && st?.displaySurface === "browser");
    return s;
  };
  const base = liveSource("screen", open, "display-capture", () => typeof md()?.getDisplayMedia === "function");
  return { ...base, surface, ownTab };
}

/** A microphone stream (the meters use march/audio; this is for recording and calls). @tr Bir mikrofon akışı (ölçerler march/audio kullanır; bu kayıt ve görüşmeler için). */
export function micStream(opts: { echoCancellation?: boolean; noiseSuppression?: boolean } = {}): LiveSource {
  const md = (): MediaDevices | undefined => globalThis.navigator?.mediaDevices;
  return liveSource("camera", () => md()!.getUserMedia({ audio: { echoCancellation: opts.echoCancellation ?? true, noiseSuppression: opts.noiseSuppression ?? true }, video: false }),
    "microphone", () => typeof md()?.getUserMedia === "function");
}

export interface GrabOptions {
  /** Flip left–right (a selfie as people see themselves). @tr Soldan sağa çevir (özçekim, insanların kendini gördüğü gibi). */
  mirror?: boolean | undefined;
  /** "image/jpeg" (default), "image/png" or "image/webp". @tr "image/jpeg" (varsayılan), "image/png" ya da "image/webp". */
  type?: string | undefined;
  /** 0–1 for jpeg / webp. Default 0.92. @tr jpeg / webp için 0–1. Varsayılan 0,92. */
  quality?: number | undefined;
  /** A CSS filter drawn into the picture ("contrast(1.2) saturate(1.3)"). @tr Görüntüye işlenen CSS filtresi ("contrast(1.2) saturate(1.3)"). */
  filter?: string | undefined;
  /** Software zoom (1 = none): the centre is cropped. @tr Yazılımsal yakınlaştırma (1 = yok): orta kırpılır. */
  zoom?: number | undefined;
  /** Output aspect (width / height), cropped from the centre. @tr Çıktı en-boy oranı (genişlik / yükseklik), ortadan kırpılır. */
  aspect?: number | undefined;
  /** Draw more on top (frames, stickers, watermark) in output pixels. @tr Üste daha fazlasını çiz (çerçeve, çıkartma, filigran), çıktı pikseliyle. */
  draw?: ((ctx: CanvasRenderingContext2D, width: number, height: number) => void) | undefined;
}

/** Draw the current frame of a video / canvas / image into a canvas (crop, zoom, mirror, filter). @tr Bir video / tuval / görüntünün o anki karesini bir tuvale çiz (kırp, yakınlaştır, aynala, filtre). */
export function drawFrame(src: HTMLVideoElement | HTMLCanvasElement | HTMLImageElement | ImageBitmap, canvas: HTMLCanvasElement, opts: GrabOptions = {}): HTMLCanvasElement {
  const sw = (src as HTMLVideoElement).videoWidth || (src as HTMLImageElement).naturalWidth || src.width;
  const sh = (src as HTMLVideoElement).videoHeight || (src as HTMLImageElement).naturalHeight || src.height;
  const z = Math.max(1, opts.zoom ?? 1);
  let cw = sw / z, ch = sh / z;
  if (opts.aspect) { if (cw / ch > opts.aspect) cw = ch * opts.aspect; else ch = cw / opts.aspect; }
  canvas.width = Math.round(cw); canvas.height = Math.round(ch);
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  ctx.save();
  if (opts.filter) ctx.filter = opts.filter;
  if (opts.mirror) { ctx.translate(canvas.width, 0); ctx.scale(-1, 1); }
  ctx.drawImage(src, (sw - cw) / 2, (sh - ch) / 2, cw, ch, 0, 0, canvas.width, canvas.height);
  ctx.restore();
  opts.draw?.(ctx, canvas.width, canvas.height);
  return canvas;
}

/** The current frame as an image file (photo, burst shot, thumbnail). Re-encoding drops all metadata. @tr O anki kare bir görüntü dosyası olarak (fotoğraf, seri çekim, küçük resim). Yeniden kodlama tüm üst veriyi atar. */
export function grabFrame(src: HTMLVideoElement | HTMLCanvasElement | HTMLImageElement | ImageBitmap, opts: GrabOptions = {}): Promise<Blob | null> {
  const c = drawFrame(src, globalThis.document.createElement("canvas"), opts);
  return new Promise((res) => (c.toBlob ? c.toBlob((b) => res(b), opts.type ?? "image/jpeg", opts.quality ?? 0.92) : res(null)));
}

export interface DeviceTilt {
  /** Side-to-side tilt in degrees relative to the screen (0 = level, + = clockwise). @tr Ekrana göre yana eğim, derece (0 = düz, + = saat yönü). */
  readonly roll: Accessor<number>;
  /** Forward / back tilt in degrees (0 = upright, phone held like a camera). @tr İleri / geri eğim, derece (0 = dik, telefon kamera gibi tutulmuş). */
  readonly pitch: Accessor<number>;
  /** Compass heading 0–360, clockwise from north (webkitCompassHeading, else 360 − alpha; absolute where the browser gives it). @tr Pusula yönü 0–360, kuzeyden saat yönünde (webkitCompassHeading, yoksa 360 − alpha; tarayıcı veriyorsa mutlak). */
  readonly heading: Accessor<number>;
  /** idle, live, blocked (policy), denied, unsupported. @tr idle, live, blocked (politika), denied, unsupported. */
  readonly status: Accessor<CaptureStatus>;
  readonly message: Accessor<string>;
  /** Start listening (iOS asks for permission: call it from a click). @tr Dinlemeye başla (iOS izin ister: bir tıklamadan çağır). */
  start(): Promise<CaptureStatus>;
  stop(): void;
}

type OrientationCtor = { requestPermission?(): Promise<string> };

/** The device's tilt from its motion sensors (level indicator, 360° look, parallax). @tr Aygıtın hareket algılayıcılarından eğimi (su terazisi, 360° bakış, paralaks). */
export function deviceTilt(): DeviceTilt {
  const roll = signal(0), pitch = signal(0), heading = signal(0), status = signal<CaptureStatus>("idle"), message = signal("");
  let off: (() => void) | null = null;
  const set = (s: CaptureStatus): CaptureStatus => { status.set(s); message.set(statusMessage(s, "motion")); return s; };
  const read = (e: DeviceOrientationEvent): void => {
    if (e.beta == null || e.gamma == null) return;
    const angle = (globalThis.screen?.orientation?.angle ?? 0) as number;
    // screen-relative: in landscape the axes swap
    const b = e.beta, g = e.gamma;
    const [r, p] = angle === 90 ? [-b, g] : angle === 270 || angle === -90 ? [b, -g] : angle === 180 ? [-g, -b] : [g, b];
    roll.set(r); pitch.set(p - 90);
    // a true compass heading where the device gives one (iOS webkitCompassHeading; absolute alpha counts the other way)
    const own = (e as DeviceOrientationEvent & { webkitCompassHeading?: number }).webkitCompassHeading;
    heading.set(own != null ? own : (360 - (e.alpha ?? 0)) % 360);
  };
  const self: DeviceTilt = {
    roll, pitch, heading, status, message,
    async start() {
      if (off) return status.peek();
      if (!policyAllows("accelerometer") || !policyAllows("gyroscope")) return set("blocked");
      const C = (globalThis as Record<string, unknown>)["DeviceOrientationEvent"] as OrientationCtor | undefined;
      if (!C) return set("unsupported");
      if (typeof C.requestPermission === "function") {
        try { if ((await C.requestPermission()) !== "granted") return set("denied"); } catch { return set("denied"); }
      }
      // the absolute event (north-based alpha) where the browser has it, the plain one otherwise
      const kind = "ondeviceorientationabsolute" in globalThis ? "deviceorientationabsolute" : "deviceorientation";
      off = on<DeviceOrientationEvent>(globalThis as unknown as EventTarget, kind, read);
      return set("live");
    },
    stop() { off?.(); off = null; set("idle"); },
  };
  if (getOwner()) onCleanup(() => self.stop());
  return self;
}
