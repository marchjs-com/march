// StoryCamera (march/capture): a full-screen vertical 9:16 story camera. Tap the shutter for a photo, hold it for a
// video (release and hold again to add clips; the ring shows their ticks; undo drops the last one), slide the finger
// up while holding to zoom (pinch works too), swipe the picture sideways for the next look (the new filter wipes in
// under the finger: two stacked layers moved with transforms), add a song from a sheet, flip (double tap), flash or a
// front "screen flash", a hands-free timer. After a take, a review screen hands the file on: Retake, Save, Edit.
// Nothing asks for the camera until a click; a page or browser that does not allow it gets the message and "Use demo".
import "./story-camera.css";
import { signal, computed, effect, untrack, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, clamp, later, icon, type MaybeFn, type ClassProp, type Handler } from "../../../ui/util.ts";
import { isRtl, setStyle } from "../../../core/util.ts";
import { formatDuration, hashString } from "../../../ui/format.ts";
import { play, type Played } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { pop } from "../../../motion/text/index.ts";
import { swipeable } from "../../../behaviors/swipe/index.ts";
import { cameraStream, policyAllows, statusMessage, mediaSupport, grabFrame, type CameraStream, type CaptureStatus, type Facing } from "../../../capture/core.ts";
import { recorder, type Recorder } from "../../../capture/record.ts";
import { cameraFilters, type CameraFilter } from "../../../capture/filters.ts";
import type { DemoSource } from "../../../capture/demo.ts";
import { OverlayScope } from "../../layout/overlay-scope/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { Button } from "../../actions/button/index.ts";
import { Chip } from "../../actions/chip/index.ts";
import { Drawer } from "../../overlays/drawer/index.ts";
import { ListRow } from "../../data/list-row/index.ts";
import { Picture } from "../../media/picture/index.ts";
import { CaptureButton } from "../capture-button/index.ts";
import { CountdownOverlay, countdown } from "../countdown-overlay/index.ts";
import { ZoomControl, pinchZoom } from "../zoom-control/index.ts";
import { ModeDial } from "../mode-dial/index.ts";
import { FocusReticle, tapPoint, type FramePoint } from "../focus-reticle/index.ts";
import { x as xIcon } from "../../../icons/glyphs/x.ts";
import { rotateCcw } from "../../../icons/glyphs/rotateCcw.ts";
import { zap } from "../../../icons/glyphs/zap.ts";
import { clock } from "../../../icons/glyphs/clock.ts";
import { music } from "../../../icons/glyphs/music.ts";
import { undo as undoIcon } from "../../../icons/glyphs/undo.ts";
import { check } from "../../../icons/glyphs/check.ts";
import { arrowLeft } from "../../../icons/glyphs/arrowLeft.ts";
import { download } from "../../../icons/glyphs/download.ts";
import { sparkles } from "../../../icons/glyphs/sparkles.ts";
import { video as videoIcon } from "../../../icons/glyphs/video.ts";
import { ban } from "../../../icons/glyphs/ban.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** A song people can put on their story. @tr İnsanların hikâyelerine koyabileceği bir şarkı. */
export interface StoryTrack {
  id: string;
  title: string;
  artist?: string | undefined;
  /** Audio file (preview and playback while recording); without it the song is only a sticker. @tr Ses dosyası (önizleme ve kayıt sırasında çalma); yoksa şarkı yalnız bir çıkartmadır. */
  src?: string | undefined;
  /** Cover picture. @tr Kapak görseli. */
  cover?: string | undefined;
  /** Where the song starts (s). @tr Şarkının başladığı yer (sn). */
  start?: number | undefined;
}

/** What comes with a take (to onSave / onEdit). @tr Bir çekimle gelenler (onSave / onEdit'e). */
export interface StoryCaptureMeta {
  kind: "photo" | "video";
  /** Seconds of the kept clips (0 for a photo). @tr Tutulan kliplerin saniyesi (fotoğrafta 0). */
  duration: number;
  /** Id of the filter (a photo has it drawn in; a video carries it for the editor). @tr Filtrenin kimliği (fotoğrafa işlenmiştir; video düzenleyici için taşır). */
  filter: string;
  track: StoryTrack | null;
  /** Where the song starts (s). @tr Şarkının başladığı yer (sn). */
  start: number;
  /** The kept clips inside the file, in seconds (undone clips are left out: the editor cuts them). @tr Dosyadaki tutulan klipler, saniye (geri alınan klipler dışarıda: düzenleyici onları keser). */
  segments: { from: number; to: number }[];
  facing: Facing;
  /** Zoom of the take (a photo has it drawn in). @tr Çekimin yakınlaştırması (fotoğrafa işlenmiştir). */
  zoom: number;
}

/** "camera" (asks on a click), "demo" (a drawn scene), a MediaStream or a <video> / <canvas>. @tr "camera" (bir tıklamada sorar), "demo" (çizilmiş bir sahne), bir MediaStream ya da bir <video> / <canvas>. */
export type StoryCameraSource = "camera" | "demo" | MediaStream | HTMLVideoElement | HTMLCanvasElement;
/** hold: tap = photo, hold = video · photo · video: a tap starts / stops. @tr hold: dokunuş = fotoğraf, basılı tutma = video · photo · video: dokunuş başlatır / durdurur. */
export type StoryCameraMode = "hold" | "photo" | "video";

export interface StoryCameraLabels {
  region?: string; title?: string; intro?: string; open?: string; useDemo?: string; retry?: string; close?: string;
  flip?: string; flash?: string; timer?: string; music?: string; musicTitle?: string; noMusic?: string; preview?: string;
  removeSong?: string; undo?: string; done?: string; retake?: string; save?: string; edit?: string; shutter?: string;
  hint?: string; handsFree?: string; modes?: string; story?: string; photo?: string; video?: string; zoom?: string;
  recording?: string; photoTaken?: string; noRecorder?: string; failed?: string; front?: string; back?: string;
  clipSaved?: (n: number) => string; clipDeleted?: string; filter?: (name: string) => string; ready?: string; review?: string;
}

export interface StoryCameraProps {
  /** Where the picture comes from: "camera" (default; asks on a click), "demo", a MediaStream, a <video> or a <canvas>. @tr Görüntünün kaynağı: "camera" (varsayılan; bir tıklamada sorar), "demo", bir MediaStream, bir <video> ya da <canvas>. */
  source?: MaybeFn<StoryCameraSource | undefined>;
  /** Camera to start with. Default "user" (front). @tr Başlangıç kamerası. Varsayılan "user" (ön). */
  facing?: Facing | undefined;
  /** Record the microphone with video. Default true. @tr Videoyla mikrofonu da kaydet. Varsayılan true. */
  audio?: boolean | undefined;
  /** Longest video in seconds (all clips together). Default 15. @tr Saniye olarak en uzun video (tüm klipler birlikte). Varsayılan 15. */
  maxDuration?: MaybeFn<number | undefined>;
  /** Releasing the shutter keeps the clip and waits for more (undo, Next). false: release ends the video. Default true. @tr Deklanşörü bırakmak klibi tutar ve devamını bekler (geri al, İleri). false: bırakmak videoyu bitirir. Varsayılan true. */
  segments?: MaybeFn<boolean | undefined>;
  /** The looks to swipe through. Default cameraFilters(). @tr Kaydırarak geçilen görünümler. Varsayılan cameraFilters(). */
  filters?: MaybeFn<readonly CameraFilter[] | undefined>;
  /** Id of the look to start with. @tr Başlangıç görünümünün kimliği. */
  filter?: string | undefined;
  /** Songs for the music sheet (none: no music button). @tr Müzik sayfasındaki şarkılar (yoksa müzik düğmesi yok). */
  tracks?: MaybeFn<readonly StoryTrack[] | undefined>;
  /** Shutter behaviour to start with. Default "hold". @tr Başlangıçtaki deklanşör davranışı. Varsayılan "hold". */
  mode?: StoryCameraMode | undefined;
  /** Modes on the dial (false or one mode: no dial). Default hold, photo, video. @tr Kadrandaki kipler (false ya da tek kip: kadran yok). Varsayılan hold, photo, video. */
  modes?: MaybeFn<readonly StoryCameraMode[] | false | undefined>;
  /** Seconds of the hands-free timer; false: no timer button. Default 3. @tr Eller serbest zamanlayıcının saniyesi; false: zamanlayıcı düğmesi yok. Varsayılan 3. */
  timer?: MaybeFn<number | false | undefined>;
  /** Largest software zoom (a camera with hardware zoom uses its own range). Default 4. @tr En büyük yazılımsal yakınlaştırma (donanım yakınlaştırmalı kamera kendi aralığını kullanır). Varsayılan 4. */
  maxZoom?: MaybeFn<number | undefined>;
  /** The flip button. Default true (double tap and F still flip). @tr Çevirme düğmesi. Varsayılan true (çift dokunuş ve F yine çevirir). */
  flipButton?: MaybeFn<boolean | undefined>;
  /** The flash button (torch on the back camera, a white screen flash on the front). Default true. @tr Flaş düğmesi (arka kamerada fener, önde beyaz ekran flaşı). Varsayılan true. */
  flashButton?: MaybeFn<boolean | undefined>;
  /** The zoom chips above the shutter. Default true (pinch and slide-up still zoom). @tr Deklanşörün üstündeki yakınlaştırma çipleri. Varsayılan true (iki parmak ve yukarı kaydırma yine yakınlaştırır). */
  zoomControl?: MaybeFn<boolean | undefined>;
  /** The filter's name popping in on a change. Default true. @tr Değişimde beliren filtre adı. Varsayılan true. */
  filterName?: MaybeFn<boolean | undefined>;
  /** The dot row of the filters. Default true. @tr Filtrelerin nokta sırası. Varsayılan true. */
  filterDots?: MaybeFn<boolean | undefined>;
  /** The "tap / hold" hint above the shutter (until the first take). Default true. @tr Deklanşörün üstündeki "dokun / basılı tut" ipucu (ilk çekime dek). Varsayılan true. */
  hint?: MaybeFn<boolean | undefined>;
  /** The recorded time pill on top. Default true. @tr Üstteki kayıt süresi hapı. Varsayılan true. */
  timeReadout?: MaybeFn<boolean | undefined>;
  /** Your own start screen content (instead of the title and text), or false for none. @tr Kendi açılış ekranı içeriğin (başlık ve metin yerine) ya da hiç olmaması için false. */
  intro?: unknown;
  /** How the filter name comes in: "pop" (default), "none" or a text animation of march/motion/text (`rise`, `blurIn`…). @tr Filtre adının gelişi: "pop" (varsayılan), "none" ya da march/motion/text'ten bir metin animasyonu (`rise`, `blurIn`…). */
  filterNameAnimation?: "pop" | "none" | ((el: HTMLElement) => unknown) | undefined;
  /** false / "none": no wipes, flips, pops (reduced motion does the same; the gestures still work). @tr false / "none": silme, çevirme, belirme yok (azaltılmış hareket de aynısını yapar; hareketler yine çalışır). */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** "auto" (default): full bleed on a phone, a phone-shaped frame elsewhere; true / false force it. @tr "auto" (varsayılan): telefonda kenardan kenara, başka yerde telefon biçimli çerçeve; true / false zorlar. */
  fullBleed?: boolean | "auto" | undefined;
  /** Save of the review screen (shows the button). @tr İnceleme ekranının Kaydet'i (düğmeyi gösterir). */
  onSave?: Handler<[file: Blob, meta: StoryCaptureMeta]> | undefined;
  /** Edit of the review screen: hand the take to an editor (shows the button). @tr İnceleme ekranının Düzenle'si: çekimi bir düzenleyiciye ver (düğmeyi gösterir). */
  onEdit?: Handler<[file: Blob, meta: StoryCaptureMeta]> | undefined;
  /** Close (shows the × button; Escape too). @tr Kapat (× düğmesini gösterir; Escape de). */
  onClose?: Handler<[]> | undefined;
  /** Own texts (defaults are the translated ones). @tr Kendi metinlerin (varsayılanlar çevrilmiş olanlar). */
  labels?: StoryCameraLabels | undefined;
  /** Extra class on the frame (`m-scam`). @tr Çerçeveye (`m-scam`) eklenen sınıf. */
  class?: ClassProp;
}

type Phase = "idle" | "starting" | "live" | "off" | "review";
interface Take { blob: Blob; url: string; meta: StoryCaptureMeta }
interface Seg { from: number; to: number }
const TAP_GAP = 300, SWIPE_AT = 0.28;
const wait = (ms: number): Promise<void> => new Promise((r) => { setTimeout(r, ms); });
const isStream = (x: unknown): x is MediaStream => !!x && typeof (x as MediaStream).getTracks === "function";

/** `<StoryCamera source="demo" tracks={songs} onEdit={(file, meta) => openEditor(file, meta)} onClose={close} />` */
export function StoryCamera(props: StoryCameraProps): Element {
  const bleed = props.fullBleed ?? "auto";
  return h(OverlayScope, { class: () => cx("m-scam", bleed === "auto" ? "is-bleed-auto" : bleed && "is-bleed", val(props.class)), children: () => body(props) }) as Element;
}

function body(p: StoryCameraProps): Element {
  const L = (): StoryCameraLabels => p.labels ?? {};
  const quiet = (): boolean => still(p.motion);
  const list = computed((): readonly CameraFilter[] => { const f = val(p.filters); return f && f.length ? f : cameraFilters(); });
  const tracks = (): readonly StoryTrack[] => val(p.tracks) ?? [];
  const maxMs = (): number => Math.max(1, val(p.maxDuration) ?? 15) * 1000;
  const timerSecs = (): number | false => { const v = val(p.timer); return v === false ? false : Math.max(1, v ?? 3); };
  const modeList = (): readonly StoryCameraMode[] => { const m = val(p.modes); return m === false ? [] : m ?? ["hold", "photo", "video"]; };

  const phase = signal<Phase>("idle"), offStatus = signal<CaptureStatus>("idle"), offMsg = signal("");
  const cam = signal<CameraStream | null>(null), given = signal<MediaStream | null>(null), fallback = signal<HTMLVideoElement | HTMLCanvasElement | null>(null);
  const stream = (): MediaStream | null => given() ?? cam()?.stream() ?? null;
  const facing = signal<Facing>(p.facing ?? "user");
  const fi = signal(Math.max(0, untrack(list).findIndex((f) => f.id === p.filter)));
  const zoom = signal(1), mode = signal<StoryCameraMode>(p.mode ?? "hold");
  const flash = signal(false), timerOn = signal(false), count = signal<number | null>(null), ringLight = signal(false);
  const track = signal<StoryTrack | null>(null), sheet = signal(false), previewing = signal<string | null>(null), songOn = signal(false);
  const rec = signal<Recorder | null>(null), recording = signal(false), segs = signal<Seg[]>([]), take = signal<Take | null>(null);
  const said = signal(""), nameOn = signal(false), used = signal(false), pointers = signal(0);
  const say = (s: string): void => { said.set(""); said.set(s); };
  const filter = (): CameraFilter | undefined => list()[fi()];
  const hwZoom = (): { min: number; max: number } | null => cam()?.caps().zoom ?? null;
  const zoomMax = (): number => hwZoom()?.max ?? Math.max(1, val(p.maxZoom) ?? 4);
  const soft = (): number => (hwZoom() ? 1 : zoom());
  const mirror = (): boolean => !!cam() && facing() === "user";

  let root!: HTMLElement, view!: HTMLElement, turn!: HTMLElement, wipe!: HTMLElement, wipeIn!: HTMLElement, flashEl!: HTMLElement, fname!: HTMLElement, shutterBox!: HTMLElement;
  let demo: DemoSource | null = null, disposed = false, url = "", ctl: AbortController | null = null;
  let fileAt = 0, segFrom = 0, segT0 = 0, recBase = 0, handsFree = false, lastTap = 0, nameTimer: ReturnType<typeof setTimeout> | null = null;
  let spaceDown = false, spaceHold: ReturnType<typeof setTimeout> | null = null, finishing = false, flashAnim: Played | null = null;

  // the live picture: a base layer with the current look, and the incoming look in a window that wipes over it
  const feedEl = (): HTMLVideoElement => {
    const v = h("video", { class: () => cx("m-scam-feed", mirror() && "is-mirror"), muted: true, playsinline: "", autoplay: "", "aria-hidden": "true" }) as HTMLVideoElement;
    v.playsInline = true;
    return v;
  };
  const feed = feedEl(), feed2 = feedEl();
  const audio = h("audio", { class: "m-scam-audio", preload: "none", onPlay: () => songOn.set(true), onPause: () => songOn.set(false), onEnded: () => { songOn.set(false); previewing.set(null); } }) as HTMLAudioElement;
  effect(() => {
    const s = stream();
    for (const v of [feed, feed2]) { v.srcObject = s; if (s) void v.play?.()?.catch?.(() => {}); }
  });
  effect(() => { setStyle(feed, { filter: filter()?.css || null }); });

  // ---- sources
  const stopSources = (): void => {
    rec.peek()?.cancel(); rec.set(null); recording.set(false); segs.set([]); fileAt = 0;
    cam.peek()?.stop(); cam.set(null); demo?.stop(); demo = null; given.set(null); fallback.set(null);
    ctl?.abort(); count.set(null);
  };
  const off = (st: CaptureStatus, msg?: string): void => { offStatus.set(st); offMsg.set(msg || statusMessage(st, "camera")); phase.set("off"); say(offMsg.peek()); };
  const ready = (): void => {
    phase.set("live"); say(L().ready ?? t`Camera ready. Tap for a photo, hold for a video.`);
    later(() => { if (root?.contains(globalThis.document?.activeElement ?? null) || globalThis.document?.activeElement === globalThis.document?.body) (shutterBox?.querySelector("button") as HTMLElement | null)?.focus(); }, 0);
  };
  const useElement = (el: HTMLVideoElement | HTMLCanvasElement): void => {
    const cap = (el as HTMLCanvasElement & { captureStream?(fps?: number): MediaStream }).captureStream;
    const s = typeof cap === "function" ? cap.call(el, 30) : null;
    if (s) given.set(s); else fallback.set(el);
  };
  const startDemo = async (): Promise<void> => {
    stopSources();
    // the drawn stand-in loads only when it is used (its scenes are march/vfx/demo)
    const { demoSource } = await import("../../../capture/demo.ts");
    if (disposed) return;
    demo = demoSource({ width: 720, height: 1280 });
    if (demo.stream) given.set(demo.stream); else fallback.set(demo.canvas);
    ready();
  };
  const startCamera = async (): Promise<void> => {
    stopSources();
    if (!policyAllows("camera")) { off("blocked"); return; }
    if (!mediaSupport().camera) { off("unsupported"); return; }
    phase.set("starting"); say(statusMessage("starting", "camera"));
    let c = cameraStream({ facing: facing.peek(), audio: p.audio !== false, width: 1280, height: 720 });
    let st = await c.start();
    // no microphone (or it was refused): the picture alone
    if (st !== "live" && st !== "blocked" && p.audio !== false && !disposed) { c.stop(); c = cameraStream({ facing: facing.peek(), width: 1280, height: 720 }); st = await c.start(); }
    if (disposed) { c.stop(); return; }
    if (st !== "live") { const m = c.message.peek(); c.stop(); off(st, m); return; }
    cam.set(c); facing.set(c.facing.peek()); ready();
  };
  const start = (): void => {
    const s = untrack(() => val(p.source)) ?? "camera";
    if (s === "demo") void startDemo();
    else if (s === "camera") void startCamera();
    else { stopSources(); if (isStream(s)) given.set(s); else useElement(s); ready(); }
  };
  // a source that needs no permission starts at once; a camera waits for a click (and says at once when it is off)
  untrack(() => {
    const s = val(p.source) ?? "camera";
    if (s !== "camera") start();
    else if (!policyAllows("camera")) off("blocked");
  });

  // ---- zoom
  const setZoom = (z: number): void => {
    const v = clamp(Math.round(z * 100) / 100, 1, zoomMax());
    zoom.set(v);
    const c = cam.peek(), r = c?.caps.peek().zoom;
    if (c && r) void c.zoom(clamp(v, r.min, r.max));
  };

  // ---- flip
  const turnAnim = (): void => {
    if (quiet() || !turn) return;
    play(turn, [{ transform: "perspective(1400px) rotateY(0deg) scale(1)", opacity: 1 }, { transform: "perspective(1400px) rotateY(90deg) scale(.92)", opacity: 0.4, offset: 0.5 }, { transform: "perspective(1400px) rotateY(0deg) scale(1)", opacity: 1 }], { duration: 560, easing: "in-out" });
  };
  const flip = async (): Promise<void> => {
    if (phase.peek() !== "live" || recording.peek() || rec.peek()) return;
    turnAnim();
    const c = cam.peek();
    if (c) { await c.flip(); if (!disposed) facing.set(c.facing.peek()); } else facing.set(facing.peek() === "user" ? "environment" : "user");
    zoom.set(1);
    say(facing.peek() === "user" ? L().front ?? t`Front camera` : L().back ?? t`Back camera`);
  };

  // ---- filters: the wipe follows the finger, then settles (commit) or slides back
  const n = (): number => list().length;
  const wrap = (i: number): number => ((i % n()) + n()) % n();
  let target = -1, side: 1 | -1 = 1, width = 1, anims: Played[] = [];
  const place = (off: number): void => {
    setStyle(wipe, { transform: `translate3d(${off}px, 0, 0)` });
    setStyle(wipeIn, { transform: `translate3d(${-off}px, 0, 0)` });
  };
  const aim = (s: 1 | -1): void => {
    // s = 1: the window comes in from the right edge (a swipe to the left)
    side = s;
    const next = (s === 1) !== isRtl(root) ? 1 : -1;
    target = wrap(fi.peek() + next);
    setStyle(feed2, { filter: list()[target]?.css || null });
    wipe.classList.add("is-on");
  };
  const clear = (): void => { for (const a of anims) a.cancel(); anims = []; wipe.classList.remove("is-on"); setStyle(wipe, { transform: null }); setStyle(wipeIn, { transform: null }); target = -1; };
  let nameAnim: { stop(): void } | null = null;
  const showName = (): void => {
    if (val(p.filterName) === false || !fname) return;
    // the running one first: stopping puts its own text back, then the new name goes in
    nameAnim?.stop(); nameAnim = null;
    fname.textContent = filter()?.label ?? "";
    nameOn.set(true);
    const a = p.filterNameAnimation ?? "pop";
    if (!quiet() && a !== "none") {
      const r = typeof a === "function" ? a(fname) : pop(fname, { by: "char", duration: 420, stagger: 18 });
      nameAnim = r && typeof (r as { stop?: unknown }).stop === "function" ? (r as { stop(): void }) : null;
    }
    if (nameTimer) clearTimeout(nameTimer);
    nameTimer = setTimeout(() => { nameTimer = null; nameOn.set(false); }, 1400);
  };
  const commit = (i: number): void => {
    fi.set(i); showName();
    say(L().filter?.(filter()?.label ?? "") ?? t`Filter: ${filter()?.label ?? ""}`);
  };
  const settle = async (from: number, done: boolean): Promise<void> => {
    const to = done ? 0 : side * width, i = target;
    if (!quiet() && Math.abs(to - from) > 1) {
      const ms = clamp(Math.abs(to - from) / width, 0.25, 1) * 340, o = { duration: ms, easing: "out", fill: "forwards" as const };
      anims = [play(wipe, { transform: [`translate3d(${from}px, 0, 0)`, `translate3d(${to}px, 0, 0)`] }, o), play(wipeIn, { transform: [`translate3d(${-from}px, 0, 0)`, `translate3d(${-to}px, 0, 0)`] }, o)];
      await anims[0]!.finished;
    }
    if (done && i >= 0) commit(i);
    clear();
  };
  const step = (dir: 1 | -1): void => {
    if (n() < 2 || target >= 0) return;
    width = view.clientWidth || 1;
    // a forward step comes in from the inline end (the right in LTR)
    aim(((dir === 1) !== isRtl(root) ? 1 : -1));
    place(side * width);
    void settle(side * width, true);
  };

  // ---- photo
  const shoot = async (): Promise<void> => {
    if (phase.peek() !== "live") return;
    const src = fallback.peek() ?? feed, f = filter(), lit = flash.peek(), c = cam.peek();
    const torch = lit && !!c && c.caps.peek().torch && facing.peek() === "environment";
    used.set(true);
    if (torch) await c!.torch(true);
    else if (lit) { flashAnim?.cancel(); flashAnim = play(flashEl, { opacity: [0, 1] }, { duration: 120, easing: "out", fill: "forwards" }); await flashAnim.finished; }
    if (lit) await wait(160);
    const blob = await grabFrame(src, { mirror: mirror(), filter: f?.css || undefined, zoom: soft(), aspect: 9 / 16, draw: f?.apply });
    if (torch) void c!.torch(false);
    else if (lit) { flashAnim?.cancel(); flashAnim = play(flashEl, { opacity: [1, 0] }, { duration: 380, easing: "out", fill: "forwards" }); }
    else if (!quiet()) play(view, { opacity: [1, 0.2, 1] }, { duration: 220, easing: "out" });
    if (disposed) return;
    if (!blob) { say(L().failed ?? t`The photo could not be taken.`); return; }
    say(L().photoTaken ?? t`Photo taken`);
    review(blob, "photo", []);
  };

  // ---- video: one recorder, paused between clips; undo leaves a clip out of the kept list (the file keeps it)
  const keptMs = (): number => segs().reduce((a, s) => a + s.to - s.from, 0) + (recording() ? Math.max(0, (rec()?.elapsed() ?? 0) - recBase) : 0);
  const light = (on: boolean): void => {
    if (!flash.peek()) { ringLight.set(false); return; }
    const c = cam.peek();
    if (c && c.caps.peek().torch && facing.peek() === "environment") void c.torch(on); else ringLight.set(on);
  };
  const song = (at: number): void => {
    const tr = track.peek();
    if (!tr?.src) return;
    previewing.set(null);
    if (audio.getAttribute("src") !== tr.src) audio.src = tr.src;
    try { audio.currentTime = (tr.start ?? 0) + at; } catch { /* not loaded yet */ }
    void audio.play?.()?.catch?.(() => {});
  };
  const begin = (free: boolean): void => {
    if (phase.peek() !== "live" || recording.peek() || finishing) return;
    let r = rec.peek();
    if (!r) {
      const s = stream();
      r = s ? recorder(s, { timeslice: 500 }) : null;
      if (!r?.supported) { say(L().noRecorder ?? t`This browser cannot record video here. Tap for a photo.`); return; }
      r.start(); rec.set(r); fileAt = 0;
    } else r.resume();
    used.set(true);
    segFrom = fileAt; segT0 = performance.now(); recBase = r.elapsed.peek(); handsFree = free;
    recording.set(true);
    song(keptMs() / 1000); light(true);
    say(L().recording ?? t`Recording`);
  };
  const end = (final = false): void => {
    const r = rec.peek();
    if (!recording.peek() || !r) return;
    r.pause();
    const len = Math.max(0, performance.now() - segT0);
    fileAt = segFrom + len;
    recording.set(false); handsFree = false;
    const kept = [...segs.peek(), { from: segFrom, to: fileAt }];
    segs.set(kept);
    audio.pause?.(); light(false);
    if (final) return;
    if (val(p.segments) === false || keptMs() >= maxMs() - 50) { void finish(); return; }
    say(L().clipSaved?.(kept.length) ?? t`Clip ${kept.length} kept. Hold again to add more.`);
  };
  const undo = (): void => {
    if (recording.peek()) return;
    const s = segs.peek();
    if (!s.length) return;
    segs.set(s.slice(0, -1));
    if (s.length === 1) { rec.peek()?.cancel(); rec.set(null); fileAt = 0; }
    say(L().clipDeleted ?? t`Last clip deleted`);
  };
  const finish = async (): Promise<void> => {
    if (finishing) return;
    finishing = true;
    end(true);
    const r = rec.peek(), kept = segs.peek();
    rec.set(null);
    const blob = r ? await r.stop() : null;
    finishing = false; fileAt = 0; segs.set([]);
    if (disposed || !blob || !kept.length) return;
    review(blob, "video", kept);
  };
  // the longest story: stop at maxDuration
  effect(() => { if (recording() && keptMs() >= maxMs()) untrack(() => void finish()); });

  // ---- timer
  const countThen = async (go: () => void): Promise<void> => {
    const secs = timerSecs();
    if (secs === false) { go(); return; }
    ctl = new AbortController();
    const ok = await countdown(secs, { onTick: (v) => count.set(v), signal: ctl.signal });
    ctl = null; count.set(null);
    if (ok && !disposed) go(); else say(t`Timer cancelled`);
  };
  const press = (): void => {
    if (count.peek() != null) { ctl?.abort(); return; }
    if (recording.peek()) { end(); return; }
    if (timerOn.peek() && timerSecs() !== false) { void countThen(() => (mode.peek() === "photo" ? void shoot() : begin(true))); return; }
    void shoot();
  };
  const recordStart = (): void => {
    if (count.peek() != null) { ctl?.abort(); return; }
    if (timerOn.peek() && timerSecs() !== false) { void countThen(() => begin(true)); return; }
    begin(mode.peek() === "video");
  };

  // ---- review
  const metaOf = (kind: "photo" | "video", kept: Seg[]): StoryCaptureMeta => ({
    kind, duration: Math.round(kept.reduce((a, s) => a + s.to - s.from, 0)) / 1000, filter: filter()?.id ?? "none", track: track.peek(),
    start: track.peek()?.start ?? 0, segments: kept.map((s) => ({ from: s.from / 1000, to: s.to / 1000 })), facing: facing.peek(), zoom: zoom.peek(),
  });
  const review = (blob: Blob, kind: "photo" | "video", kept: Seg[]): void => {
    if (url) URL.revokeObjectURL(url);
    url = URL.createObjectURL(blob);
    take.set({ blob, url, meta: metaOf(kind, kept) });
    phase.set("review"); feed.pause?.(); feed2.pause?.();
    say(L().review ?? t`Review your story`);
  };
  const retake = (): void => {
    take.set(null); audio.pause?.();
    if (url) { URL.revokeObjectURL(url); url = ""; }
    phase.set("live");
    for (const v of [feed, feed2]) void v.play?.()?.catch?.(() => {});
    say(L().ready ?? t`Camera ready. Tap for a photo, hold for a video.`);
  };
  // the clip loops through its kept parts only; the song plays along from the same point
  const clipEl = (tk: Take): HTMLVideoElement => {
    const segsS = tk.meta.segments, withSong = !!tk.meta.track?.src;
    const keptBefore = (time: number): number => { let a = 0; for (const s of segsS) { if (time >= s.to) a += s.to - s.from; else if (time > s.from) a += time - s.from; } return a; };
    const v = h("video", {
      class: () => cx("m-scam-clip", tk.meta.facing === "user" && cam() && "is-mirror"), src: tk.url, muted: withSong, autoplay: "", playsinline: "", "aria-label": L().review ?? t`Review your story`,
      onTimeUpdate: () => {
        const time = v.currentTime, inside = segsS.some((s) => time >= s.from && time < s.to);
        if (!inside && segsS.length) { const nx = segsS.find((s) => s.from > time); v.currentTime = nx ? nx.from : segsS[0]!.from; if (!nx) sync(); }
      },
      onEnded: () => { v.currentTime = segsS[0]?.from ?? 0; void v.play?.()?.catch?.(() => {}); sync(); },
      onPlay: () => sync(), onSeeked: () => sync(),
    }) as HTMLVideoElement;
    v.playsInline = true;
    const sync = (): void => { if (withSong && phase.peek() === "review") song(keptBefore(v.currentTime)); };
    setStyle(v, { filter: list().find((f) => f.id === tk.meta.filter)?.css || null, transform: tk.meta.zoom > 1 && !hwZoom() ? `scale(${tk.meta.zoom})` : null });
    return v;
  };

  // ---- music
  const choose = (tr: StoryTrack | null): void => {
    track.set(tr); sheet.set(false); previewing.set(null); audio.pause?.();
    say(tr ? t`Song: ${tr.title}` : t`No music`);
  };
  const preview = (tr: StoryTrack): void => {
    if (previewing.peek() === tr.id) { audio.pause?.(); previewing.set(null); return; }
    if (!tr.src) return;
    audio.src = tr.src;
    try { audio.currentTime = tr.start ?? 0; } catch { /* not loaded yet */ }
    previewing.set(tr.id);
    void audio.play?.()?.catch?.(() => previewing.set(null));
  };
  const cover = (tr: StoryTrack): unknown => tr.cover
    ? h(Picture, { class: "m-scam-cover", src: tr.cover, alt: "", fit: "cover" })
    : h("span", { class: "m-scam-cover is-drawn", style: { "--m-scam-hue": String(hashString(tr.id) % 360) } }, icon(music));
  const eq = h("span", { class: "m-scam-eq", "aria-hidden": "true" }, h("i"), h("i"), h("i")) as HTMLElement;
  let eqAnims: Played[] = [];
  effect(() => {
    const on = songOn() && !quiet();
    untrack(() => {
      for (const a of eqAnims) a.cancel();
      eqAnims = on ? [...eq.children].map((b, i) => play(b, { transform: ["scaleY(.35)", "scaleY(1)"] }, { duration: 340 + i * 110, iterations: Infinity, direction: "alternate", easing: "in-out" })) : [];
    });
  });

  // ---- gestures on the picture: swipe = filter, tap = focus, double tap = flip, pinch = zoom
  // tap to focus: the reticle where the finger was; the camera gets the point in its own (unmirrored) frame
  const focusPt = signal<FramePoint | null>(null), ev = signal(0);
  const tapAt = (e: PointerEvent): void => {
    if (e.timeStamp - lastTap < TAP_GAP) { lastTap = 0; focusPt.set(null); void flip(); return; }
    lastTap = e.timeStamp;
    focusPt.set(tapPoint(e, view));
    const c = cam.peek();
    if (c && c.caps.peek().focus) { const q = tapPoint(e, view, mirror()); void c.focusAt(q.x, q.y); }
  };
  const reticle = (): unknown => {
    const c = cam(), withEv = !!c?.caps().exposure;
    return h(FocusReticle, withEv ? { at: focusPt, motion: p.motion, exposure: ev, onExposure: (v: number) => { ev.set(v); void c!.exposure(v); } } : { at: focusPt, motion: p.motion });
  };
  const gestures = (el: HTMLElement): void => {
    view = el;
    swipeable(el, {
      axis: "x", ignore: "button, a, input, [role=slider]",
      disabled: () => phase.peek() !== "live",
      onPress: () => pointers.peek() <= 1,
      onStart: (pt) => { width = el.clientWidth || 1; for (const a of anims) a.cancel(); anims = []; aim(pt.dx < 0 ? 1 : -1); },
      onMove: (pt) => {
        if (pointers.peek() > 1 || target < 0 || n() < 2) return;
        const s: 1 | -1 = pt.dx < 0 ? 1 : -1;
        if (s !== side) aim(s);
        place(side * width + pt.dx);
      },
      onEnd: (pt, cancelled) => {
        if (target < 0) return;
        const off = side * width + pt.dx, far = Math.abs(pt.dx) > width * SWIPE_AT, flick = side === 1 ? pt.vx < -0.5 : pt.vx > 0.5;
        void settle(off, !cancelled && pointers.peek() <= 1 && n() > 1 && (far || flick));
      },
      onTap: tapAt,
    });
    pinchZoom(el, { get: () => zoom.peek(), set: setZoom, min: 1, max: zoomMax() });
  };
  // holding the shutter and sliding up zooms in (down zooms out); the release then ends the clip
  const shutterGesture = (el: HTMLElement): void => {
    shutterBox = el;
    let z0 = 1;
    swipeable(el, {
      axis: "y", ignore: "input", threshold: 10,
      accept: () => recording.peek() && !handsFree,
      onStart: () => { z0 = zoom.peek(); },
      onMove: (pt) => setZoom(z0 * 2 ** (-pt.dy / 140)),
      onEnd: () => { if (recording.peek() && !handsFree) end(); },
    });
  };

  // ---- keyboard: Space holds the shutter, ← → looks, F flips, Escape closes
  const key = (e: KeyboardEvent): void => {
    const tg = e.target as Element;
    if (e.defaultPrevented || tg.closest?.("input, textarea, [contenteditable], .m-dialog")) return;
    if (e.key === "Escape") { if (p.onClose) { e.preventDefault(); p.onClose(); } return; }
    if (phase.peek() !== "live") return;
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      if (tg.closest?.("[role=slider], [role=radiogroup], [role=tablist], [role=listbox]")) return;
      e.preventDefault();
      const fwd = isRtl(root) ? "ArrowLeft" : "ArrowRight";
      step(e.key === fwd ? 1 : -1);
    } else if ((e.key === "f" || e.key === "F") && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); void flip(); }
    else if (e.key === " " && !tg.closest?.("button, [role=radio], [role=tab]")) {
      e.preventDefault();
      if (e.repeat || spaceDown) return;
      spaceDown = true;
      if (mode.peek() === "hold") spaceHold = setTimeout(() => { spaceHold = null; recordStart(); }, 300);
    }
  };
  const keyUp = (e: KeyboardEvent): void => {
    if (e.key !== " " || !spaceDown) return;
    spaceDown = false; e.preventDefault();
    if (spaceHold) { clearTimeout(spaceHold); spaceHold = null; press(); }
    else if (mode.peek() === "hold") end();
    else if (mode.peek() === "video") { if (recording.peek()) end(); else recordStart(); }
    else press();
  };

  onCleanup(() => {
    disposed = true; stopSources();
    if (nameTimer) clearTimeout(nameTimer);
    if (spaceHold) clearTimeout(spaceHold);
    for (const a of eqAnims) a.cancel();
    audio.pause?.(); audio.removeAttribute("src");
    if (url) URL.revokeObjectURL(url);
  });

  // ---- parts
  const glass = (cls: string, ic: unknown, label: () => string, onClick: () => void, extra: Record<string, unknown> = {}): unknown =>
    h(IconButton, { class: cx("m-scam-tool", cls), inverse: true, shape: "round", title: false, icon: ic, label, onClick, ...extra });
  const live = (): boolean => phase() === "live";
  const progress = (): number | null => (rec() || segs().length ? clamp(keptMs() / maxMs(), 0, 1) : null);
  const ticks = (): unknown => {
    const max = maxMs();
    let a = 0;
    return segs().map((s) => { a += s.to - s.from; const ang = (a / max) * Math.PI * 2; return h("line", { x1: 50 + Math.sin(ang) * 40, y1: 50 - Math.cos(ang) * 40, x2: 50 + Math.sin(ang) * 50, y2: 50 - Math.cos(ang) * 50 }); });
  };
  const modeLabel = (m: StoryCameraMode): string => (m === "hold" ? L().story ?? t`Story` : m === "photo" ? L().photo ?? t`Photo` : L().video ?? t`Video`);
  const shutterLabel = (): string => L().shutter ?? (mode() === "hold" ? t`Shutter: tap for a photo, hold for a video` : mode() === "video" ? t`Record` : t`Take photo`);

  const top = h("div", { class: "m-scam-top" },
    p.onClose ? glass("m-scam-close", xIcon, () => L().close ?? t`Close`, () => p.onClose?.()) : h("span"),
    () => (val(p.timeReadout) !== false && (recording() || segs().length) ? h("span", { class: () => cx("m-scam-time", recording() && "is-rec"), "aria-hidden": "true" }, h("i"), () => formatDuration(keptMs())) : h("span")),
    h("div", { class: "m-scam-rail" },
      () => (val(p.flipButton) === false ? null : glass("m-scam-flip", rotateCcw, () => L().flip ?? t`Flip camera`, () => void flip(), { disabled: () => !!rec() })),
      () => (val(p.flashButton) === false ? null : glass("m-scam-flash-btn", zap, () => L().flash ?? t`Flash`, () => { flash.set(!flash.peek()); say(flash.peek() ? t`Flash on` : t`Flash off`); }, { pressed: flash })),
      () => (timerSecs() === false ? null : glass("m-scam-timer", clock, () => L().timer ?? t`Timer ${timerSecs() || 3} s`, () => { timerOn.set(!timerOn.peek()); say(timerOn.peek() ? t`Timer on` : t`Timer off`); },
        { pressed: timerOn, children: h("span", { class: "m-scam-badge", "aria-hidden": "true" }, () => String(timerSecs() || 3)) })),
      () => (tracks().length ? glass("m-scam-music", music, () => L().music ?? t`Add music`, () => sheet.set(true), { pressed: () => !!track(), "aria-haspopup": "dialog" }) : null)));

  const song$ = (): unknown => {
    const tr = track();
    return tr ? h(Chip, { class: "m-scam-song", size: "sm", icon: eq, onClick: phase() === "review" ? undefined : () => sheet.set(true),
      onRemove: phase() === "review" ? undefined : () => choose(null), removeLabel: L().removeSong ?? t`Remove song` },
      h("b", null, tr.title), tr.artist ? h("span", null, ` · ${tr.artist}`) : null) : null;
  };

  const bottom = h("div", { class: "m-scam-bottom" },
    () => (val(p.hint) !== false && !used() ? h("p", { class: "m-scam-hint", "aria-hidden": "true" }, L().hint ?? (mode() === "hold" ? t`Tap for photo · hold for video` : mode() === "video" ? t`Tap to record` : t`Tap for a photo`)) : null),
    () => (val(p.zoomControl) === false ? null : h(ZoomControl, { class: "m-scam-zoom-ctl", value: zoom, min: 1, max: zoomMax, motion: p.motion, onChange: setZoom, label: () => L().zoom ?? t`Zoom` })),
    h("div", { class: "m-scam-row" },
      h("span", { class: "m-scam-side" }, () => (segs().length && !recording() ? glass("m-scam-undo", undoIcon, () => L().undo ?? t`Delete last clip`, undo) : null)),
      h("div", { class: "m-scam-shutter", ref: shutterGesture },
        h(CaptureButton, { mode, recording, progress, size: "lg", motion: p.motion, disabled: () => !live() || finishing, label: shutterLabel,
          onCapture: press, onRecordStart: recordStart, onRecordEnd: () => end() }),
        h("svg", { class: "m-scam-ticks", viewBox: "0 0 100 100", "aria-hidden": "true", focusable: "false" }, ticks)),
      h("span", { class: "m-scam-side" }, () => (segs().length && !recording() ? glass("m-scam-done", check, () => L().done ?? t`Next`, () => void finish(), { variant: "solid" }) : null))),
    () => (modeList().length > 1 ? h(ModeDial, { class: "m-scam-modes", value: mode, label: L().modes ?? t`Capture mode`, motion: p.motion,
      options: modeList().map((m) => ({ value: m, label: modeLabel(m) })), onChange: (m: string) => { if (!rec.peek()) mode.set(m as StoryCameraMode); } }) : null));

  const intro = (): unknown => {
    const custom = p.intro;
    return h("div", { class: "m-scam-panel" },
      custom === false ? null : custom != null ? custom : [
        h("span", { class: "m-scam-glyph", "aria-hidden": "true" }, icon(videoIcon)),
        h("h2", { class: "m-scam-title" }, L().title ?? t`Story camera`),
        h("p", null, L().intro ?? t`Tap for a photo, hold for a video. Swipe for filters.`)],
      h("div", { class: "m-scam-actions" },
        h(Button, { variant: "primary", shape: "pill", icon: videoIcon, onClick: () => void startCamera() }, L().open ?? t`Open camera`),
        h(Button, { variant: "ghost", shape: "pill", class: "m-scam-quiet", onClick: () => { void startDemo(); } }, L().useDemo ?? t`Use demo`)));
  };
  const offPanel = (): unknown => h("div", { class: "m-scam-panel is-off", role: "alert" },
    h("span", { class: "m-scam-glyph", "aria-hidden": "true" }, icon(ban)),
    h("p", null, offMsg),
    h("div", { class: "m-scam-actions" },
      h(Button, { variant: "primary", shape: "pill", onClick: () => { void startDemo(); } }, L().useDemo ?? t`Use demo`),
      offStatus() === "blocked" ? null : h(Button, { variant: "ghost", shape: "pill", class: "m-scam-quiet", onClick: () => void startCamera() }, L().retry ?? t`Try again`)));
  const reviewPanel = (tk: Take): unknown => h("div", { class: "m-scam-review", ref: (x: HTMLElement) => { if (!quiet()) play(x, { opacity: [0, 1], transform: ["scale(1.04)", "scale(1)"] }, { duration: 320, easing: "out" }); } },
    tk.meta.kind === "photo" ? h(Picture, { class: "m-scam-shot", src: tk.url, alt: L().review ?? t`Review your story`, fit: "cover" }) : clipEl(tk),
    h("div", { class: "m-scam-top" }, glass("m-scam-retake", arrowLeft, () => L().retake ?? t`Retake`, retake), h("span"), h("span")),
    h("div", { class: "m-scam-review-bar" },
      h(Button, { variant: "ghost", shape: "pill", class: "m-scam-quiet", icon: rotateCcw, onClick: retake }, L().retake ?? t`Retake`),
      p.onSave ? h(Button, { variant: "ghost", shape: "pill", class: "m-scam-quiet", icon: download, onClick: () => p.onSave?.(tk.blob, tk.meta) }, L().save ?? t`Save`) : null,
      p.onEdit ? h(Button, { variant: "primary", shape: "pill", icon: sparkles, onClick: () => p.onEdit?.(tk.blob, tk.meta) }, L().edit ?? t`Edit`) : null));

  const sheetList = (): unknown => h("div", { class: "m-scam-tracks" },
    () => (track() ? h(ListRow, { class: "m-scam-track", lead: h("span", { class: "m-scam-cover is-none" }, icon(ban)), title: L().noMusic ?? t`No music`, onClick: () => choose(null) }) : null),
    tracks().map((tr) => h(ListRow, {
      class: "m-scam-track", lead: cover(tr), title: tr.title, sub: tr.artist, selected: () => track()?.id === tr.id, onClick: () => choose(tr),
      actions: tr.src ? h(IconButton, { class: "m-scam-preview", shape: "round", title: false, label: () => `${L().preview ?? t`Preview`}: ${tr.title}`, pressed: () => previewing() === tr.id, onClick: () => preview(tr),
        icon: h("span", { class: () => cx("m-scam-pp", previewing() === tr.id && "is-on"), "aria-hidden": "true" }, h("i"), h("i")) }) : null,
    })));

  return h("div", {
    class: () => cx("m-scam-in", `is-${phase()}`, recording() && "is-rec", ringLight() && "is-lit"), ref: (x: HTMLElement) => { root = x; },
    role: "region", "aria-roledescription": t`camera`, "aria-label": () => L().region ?? t`Story camera`, tabindex: "-1", "aria-keyshortcuts": "Space ArrowLeft ArrowRight F Escape",
    onKeyDown: key, onKeyUp: keyUp, onContextMenu: (e: Event) => e.preventDefault(),
  },
    // fingers on the picture (counted before the swipe sees the press: a second finger is a pinch, not a swipe)
    h("div", { class: "m-scam-view", onPointerDown: (e: PointerEvent) => pointers.set(e.isPrimary === false ? pointers.peek() + 1 : 1),
      onPointerUp: () => pointers.set(Math.max(0, pointers.peek() - 1)), onPointerCancel: () => pointers.set(Math.max(0, pointers.peek() - 1)), ref: gestures },
      h("div", { class: "m-scam-zoom", style: () => ({ transform: soft() === 1 ? "none" : `scale(${soft()})` }) },
        h("div", { class: "m-scam-turn", ref: (x: HTMLElement) => { turn = x; } },
          () => { const f = fallback(); if (!f) return feed; f.classList.add("m-scam-feed"); setStyle(f, { filter: filter()?.css || null }); return f; },
          h("div", { class: "m-scam-wipe", ref: (x: HTMLElement) => { wipe = x; } }, h("div", { class: "m-scam-wipe-in", ref: (x: HTMLElement) => { wipeIn = x; } }, feed2)))),
      reticle),
    h("span", { class: "m-scam-scrim", "aria-hidden": "true" }),
    h("span", { class: "m-scam-flash", "aria-hidden": "true", ref: (x: HTMLElement) => { flashEl = x; } }),
    () => (live() ? top : null),
    h("div", { class: "m-scam-mid" },
      song$,
      h("div", { class: "m-scam-look", hidden: () => !live() },
        val(p.filterName) === false ? null : h("span", { class: () => cx("m-scam-fname", nameOn() && "is-on"), "aria-hidden": "true", ref: (x: HTMLElement) => { fname = x; } }),
        () => (val(p.filterDots) === false || n() < 2 ? null : h("span", { class: "m-scam-dots", "aria-hidden": "true" }, list().map((_, i) => h("i", { class: () => cx(i === fi() && "is-on") })))))),
    h(CountdownOverlay, { class: "m-scam-count", count, label: () => L().handsFree ?? t`Hands-free`, ring: true, flash: true, motion: p.motion }),
    () => (live() ? bottom : null),
    () => (phase() === "idle" ? intro() : phase() === "off" ? offPanel() : phase() === "starting" ? h("div", { class: "m-scam-panel is-starting" }, h("span", { class: "m-scam-spin", "aria-hidden": "true" }), h("p", null, statusMessage("starting", "camera"))) : null),
    () => { const tk = take(); return phase() === "review" && tk ? reviewPanel(tk) : null; },
    audio,
    h(Drawer, { open: sheet, onClose: () => { sheet.set(false); if (previewing.peek()) { audio.pause?.(); previewing.set(null); } }, side: "bottom", size: "md", class: "m-scam-sheet",
      title: () => L().musicTitle ?? t`Add music`, children: sheetList }),
    h("p", { class: "m-sr-only", "aria-live": "polite", "aria-atomic": "true" }, said));
}
