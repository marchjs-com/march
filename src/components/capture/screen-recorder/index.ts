// ScreenRecorder (march/capture): record the screen, a window or a tab with your camera in a bubble and your voice, the
// way a quick explainer video is made. Pick what to record (screen, screen + camera, camera), the microphone, where the
// bubble sits and its shape; Start asks for the screen (and the camera / microphone) only then, counts down 3-2-1 and
// records the mixed picture (march/capture/compose) with the one recorder (march/capture/record). A floating bar shows
// the time, pause / resume, the microphone and Stop; the bubble can be moved to another corner while recording. After
// Stop the take plays back with Download, Record again, Save (`onSave`) and Edit (`onEdit` hands it to an editor).
// A page that blocks screen sharing, a refusal or a browser without it shows the message and "Use demo" (a drawn app
// window and a drawn presenter), so the component always works.
//   STATE phase (setup|count|rec|review), what, mic, corner, shape, paused, take
//   READ prop screen|camera|what|mic|corner|shape|countdown|maxDuration|labels|parts|motion
//   COMPOSE Segmented Toggle Button IconButton CountdownOverlay Media LevelMeter
//   REACT compositor layers FROM what|corner|shape   ON key Escape (stop) P (pause)   TIMER delay (countdown)
//   EMIT save|edit|start|stop   ANNOUNCE phase changes   TRANSLATE labels   FORMAT duration   CLEANUP sources
import "./screen-recorder.css";
import { signal, effect, untrack, onCleanup, getOwner, runWithOwner } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, later, type MaybeFn, type ClassProp } from "../../../ui/util.ts";
import { live } from "../../../forms/util.ts";
import { formatDuration } from "../../../ui/format.ts";
import { labelWithKey } from "../../../ui/key-label.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { monitor } from "../../../icons/glyphs/monitor.ts";
import { video as videoIcon } from "../../../icons/glyphs/video.ts";
import { mic as micIcon } from "../../../icons/glyphs/mic.ts";
import { pause as pauseIcon } from "../../../icons/glyphs/pause.ts";
import { play as playIcon } from "../../../icons/glyphs/play.ts";
import { download as downloadIcon } from "../../../icons/glyphs/download.ts";
import { refresh } from "../../../icons/glyphs/refresh.ts";
import { edit as editIcon } from "../../../icons/glyphs/edit.ts";
import { save as saveIcon } from "../../../icons/glyphs/save.ts";
import { sparkles } from "../../../icons/glyphs/sparkles.ts";
import { defineIcon } from "../../../icons/svg.ts";
import { Button, type ButtonHref } from "../../actions/button/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { Segmented } from "../../forms/segmented/index.ts";
import { Toggle } from "../../forms/toggle/index.ts";
import { Media } from "../../media/media/index.ts";
import { LevelMeter } from "../../data/level-meter/index.ts";
import { CountdownOverlay, countdown } from "../countdown-overlay/index.ts";
import { cameraStream, screenStream, micStream, statusMessage, type CaptureStatus } from "../../../capture/core.ts";
import { compositor, type Layer } from "../../../capture/compose.ts";
import { recorder, type Recorder } from "../../../capture/record.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** What is recorded. @tr Neyin kaydedildiği. */
export type RecordWhat = "screen" | "screen-camera" | "camera";
/** Where the camera bubble sits (logical: start = left in LTR). @tr Kamera balonunun yeri (mantıksal: start = soldan sağa yazımda sol). */
export type BubbleCorner = "top-start" | "top-end" | "bottom-start" | "bottom-end";
/** A picture source: the device, "demo" (drawn), a MediaStream, a <video> or a <canvas>. @tr Bir görüntü kaynağı: aygıt, "demo" (çizilmiş), bir MediaStream, bir <video> ya da bir <canvas>. */
export type RecorderSource = "device" | "demo" | MediaStream | HTMLVideoElement | HTMLCanvasElement;

/** About a take. @tr Bir çekim hakkında. */
export interface ScreenTakeMeta { what: RecordWhat; duration: number; width: number; height: number; mimeType: string; mic: boolean }

/** All texts (defaults translated). @tr Tüm metinler (varsayılanlar çevrilir). */
export interface ScreenRecorderLabels {
  region?: string; what?: string; screen?: string; screenCamera?: string; camera?: string; mic?: string; bubble?: string; shape?: string;
  circle?: string; rounded?: string; start?: string; useDemo?: string; pause?: string; resume?: string; stop?: string; mute?: string;
  download?: string; again?: string; save?: string; edit?: string; ready?: string; recording?: string; paused?: string; done?: (time: string) => string;
  hint?: string; noRecorder?: string; corners?: Partial<Record<BubbleCorner, string>>;
}

export interface ScreenRecorderProps {
  /** The screen source: "device" (default: asks on Start), "demo", a MediaStream, a <video> or a <canvas>. @tr Ekran kaynağı: "device" (varsayılan: Başlat'ta sorar), "demo", bir MediaStream, bir <video> ya da bir <canvas>. */
  screen?: MaybeFn<RecorderSource | undefined>;
  /** The camera source, same kinds. Default "device". @tr Kamera kaynağı, aynı türler. Varsayılan "device". */
  camera?: MaybeFn<RecorderSource | undefined>;
  /** What to record at first. Default "screen-camera". @tr Başlangıçta ne kaydedilir. Varsayılan "screen-camera". */
  what?: MaybeFn<RecordWhat | undefined>;
  /** Which choices the picker offers. Default all three. @tr Seçicinin sunduğu seçenekler. Varsayılan üçü de. */
  choices?: MaybeFn<readonly RecordWhat[] | undefined>;
  /** Record the microphone. Default true. @tr Mikrofonu kaydet. Varsayılan true. */
  mic?: MaybeFn<boolean | undefined>;
  /** The tab's / system sound too (where the browser offers it). Default false. @tr Sekmenin / sistemin sesi de (tarayıcı sunuyorsa). Varsayılan false. */
  systemAudio?: boolean | undefined;
  /** The camera bubble's corner. Default "bottom-end". @tr Kamera balonunun köşesi. Varsayılan "bottom-end". */
  corner?: MaybeFn<BubbleCorner | undefined>;
  /** The bubble's shape. Default "circle". @tr Balonun şekli. Varsayılan "circle". */
  shape?: MaybeFn<"circle" | "rounded" | undefined>;
  /** The bubble's size, 0.1–0.4 of the width. Default 0.2. @tr Balonun boyutu, genişliğin 0,1–0,4'ü. Varsayılan 0,2. */
  bubbleSize?: MaybeFn<number | undefined>;
  /** Seconds counted down before recording (0 = none). Default 3. @tr Kayıttan önce geri sayılan saniye (0 = yok). Varsayılan 3. */
  countdown?: MaybeFn<number | undefined>;
  /** Stop by itself after this many seconds. @tr Bu kadar saniye sonra kendiliğinden dur. */
  maxDuration?: number | undefined;
  /** Output size. Default 1280 × 720. @tr Çıktı boyutu. Varsayılan 1280 × 720. */
  width?: number | undefined;
  /** Output height. Default 720. @tr Çıktı yüksekliği. Varsayılan 720. */
  height?: number | undefined;
  /** Recording started. @tr Kayıt başladı. */
  onStart?: (() => void) | undefined;
  /** A take is ready (after Stop). @tr Bir çekim hazır (Durdur'dan sonra). */
  onStop?: ((file: Blob, meta: ScreenTakeMeta) => void) | undefined;
  /** Shows Save: hand the take to your app. @tr Kaydet düğmesini gösterir: çekimi uygulamana ver. */
  onSave?: ((file: Blob, meta: ScreenTakeMeta) => void) | undefined;
  /** Shows Edit: hand the take to an editor. @tr Düzenle düğmesini gösterir: çekimi bir düzenleyiciye ver. */
  onEdit?: ((file: Blob, meta: ScreenTakeMeta) => void) | undefined;
  /** The Download link. Default true. @tr İndirme bağlantısı. Varsayılan true. */
  download?: boolean | undefined;
  /** File name of the download (without the extension). Default "recording". @tr İndirilen dosyanın adı (uzantısız). Varsayılan "recording". */
  fileName?: string | undefined;
  /** The setup options (what, microphone, bubble). Default true. @tr Kurulum seçenekleri (ne, mikrofon, balon). Varsayılan true. */
  options?: boolean | undefined;
  /** The microphone level beside the toggle. Default true. @tr Anahtarın yanındaki mikrofon düzeyi. Varsayılan true. */
  meter?: boolean | undefined;
  /** "Use demo" when a source cannot start. Default true. @tr Bir kaynak başlayamazsa "Use demo". Varsayılan true. */
  demo?: boolean | undefined;
  /** Keyboard keys (P pause, Escape stop). Default true. @tr Klavye tuşları (P duraklat, Escape durdur). Varsayılan true. */
  keys?: boolean | undefined;
  /** false / "none": no pop-ins (reduced motion does the same). @tr false / "none": belirme animasyonu yok (azaltılmış hareket de aynısını yapar). */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: ScreenRecorderLabels | undefined;
  /** Extra class on the root. @tr Köke eklenen sınıf. */
  class?: ClassProp;
}

const CORNERS: readonly BubbleCorner[] = ["top-start", "top-end", "bottom-start", "bottom-end"];
const cornerIcon = (c: BubbleCorner) => defineIcon(`corner-${c}`, ["b:3,3,18,18,3", `b:${c.endsWith("start") ? 5 : 13},${c.startsWith("top") ? 5 : 13},6,6,3`]);
const isStream = (x: unknown): x is MediaStream => !!x && typeof (x as MediaStream).getTracks === "function";

/** The layers of a take: the screen fitted, the camera full or in a bubble (pure; x, y, w, h are 0–1). @tr Bir çekimin katmanları: sığdırılmış ekran, kamera tam ya da balonda (saf; x, y, w, h 0–1). */
export function recorderLayers(o: { what: RecordWhat; screen: Layer["source"]; camera: Layer["source"]; corner: BubbleCorner; shape: "circle" | "rounded"; size: number; aspect: number; rtl?: boolean; ring?: string }): Layer[] {
  const out: Layer[] = [];
  if (o.what === "camera") { out.push({ id: "camera", source: o.camera, mirror: true }); return out; }
  out.push({ id: "screen", source: o.screen, fit: "contain" });
  if (o.what === "screen-camera" && o.camera) {
    const w = Math.min(0.4, Math.max(0.1, o.size)), hh = o.shape === "circle" ? w * o.aspect : w * o.aspect * 0.75, m = 0.025;
    const startSide = o.corner.endsWith("start") !== !!o.rtl;
    out.push({ id: "bubble", source: o.camera, mirror: true, shape: o.shape, radius: 0.18, w, h: hh,
      x: startSide ? m : 1 - w - m, y: o.corner.startsWith("top") ? m * o.aspect : 1 - hh - m * o.aspect, ring: [4, o.ring ?? "#ffffff"] });
  }
  return out;
}

/** `<ScreenRecorder onSave={(file) => upload(file)} />`, `<ScreenRecorder screen="demo" camera="demo" what="screen-camera" />` */
export function ScreenRecorder(props: ScreenRecorderProps): Element {
  const L = (): ScreenRecorderLabels => props.labels ?? {};
  const owner = getOwner();
  const W = props.width ?? 1280, H = props.height ?? 720;
  const off = (): boolean => still(props.motion);
  const choices = (): readonly RecordWhat[] => val(props.choices) ?? ["screen", "screen-camera", "camera"];
  const what = signal<RecordWhat>(untrack(() => val(props.what)) ?? "screen-camera");
  effect(() => { const w = val(props.what); if (w) what.set(w); });
  const micOn = signal(untrack(() => val(props.mic)) ?? true);
  effect(() => { const m = val(props.mic); if (m != null) micOn.set(m); });
  const corner = signal<BubbleCorner>(untrack(() => val(props.corner)) ?? "bottom-end");
  effect(() => { const c = val(props.corner); if (c) corner.set(c); });
  const shape = signal<"circle" | "rounded">(untrack(() => val(props.shape)) ?? "circle");
  effect(() => { const s = val(props.shape); if (s) shape.set(s); });
  const phase = signal<"setup" | "starting" | "count" | "rec" | "review">("setup");
  const problem = signal<{ status: CaptureStatus; what: "screen" | "camera" | "microphone" } | null>(null);
  const demoMode = signal(false);
  const count = signal<number | null>(null), paused = signal(false), muted = signal(false), said = signal("");
  const take = signal<{ blob: Blob; url: string; meta: ScreenTakeMeta } | null>(null);
  const rec = signal<Recorder | null>(null);
  const micLive = signal<MediaStream | null>(null);
  let root!: HTMLElement, abort: AbortController | null = null;

  const scr = screenStream({ audio: !!props.systemAudio, preferCurrentTab: false });
  const cam = cameraStream({ facing: "user", width: 640, height: 480 });
  const mic = micStream();
  type Demo = { stream: MediaStream | null; canvas: HTMLCanvasElement; stop(): void };
  let demoScr = null as Demo | null, demoCam = null as Demo | null;
  const mix = compositor({ width: W, height: H, background: "#0b0d12" });
  onCleanup(() => { mix.stop(); scr.stop(); cam.stop(); mic.stop(); demoScr?.stop(); demoCam?.stop(); const tk = take.peek(); if (tk) URL.revokeObjectURL(tk.url); });

  const announce = (text: string): void => { said.set(""); later(() => said.set(text), 30); };
  const needScreen = (): boolean => what() !== "camera", needCam = (): boolean => what() !== "screen";
  const sourceOf = (kind: "screen" | "camera"): RecorderSource => (demoMode() ? "demo" : val(kind === "screen" ? props.screen : props.camera) ?? "device");
  const pictureOf = (kind: "screen" | "camera"): Layer["source"] => {
    const s = sourceOf(kind);
    if (s === "device") return (kind === "screen" ? scr.stream() : cam.stream()) ?? undefined;
    if (s === "demo") return (kind === "screen" ? demoScr?.canvas : demoCam?.canvas) ?? undefined;
    return s;
  };
  const ring = (): string => { const c = root ? getComputedStyle(root).getPropertyValue("--m-sr-ring").trim() : ""; return c || "#ffffff"; };
  // the mixed picture follows the choices (also while recording: the bubble can move)
  effect(() => {
    phase(); pictureOf("screen"); pictureOf("camera");
    mix.setScenes([{ id: "take", layers: recorderLayers({ what: what(), screen: pictureOf("screen"), camera: needCam() ? pictureOf("camera") : undefined,
      corner: corner(), shape: shape(), size: val(props.bubbleSize) ?? 0.2, aspect: W / H, rtl: !!root && getComputedStyle(root).direction === "rtl", ring: untrack(ring) }) }]);
  });

  const loadDemo = async (): Promise<void> => {
    const { demoSource } = await import("../../../capture/demo.ts");
    runWithOwner(owner, () => {
      demoScr ??= demoSource({ scene: "screen", width: W, height: H });
      demoCam ??= demoSource({ scene: "studio", width: 640, height: 480 });
    });
  };
  const useDemo = async (): Promise<void> => { problem.set(null); await loadDemo(); demoMode.set(true); phase.set("setup"); };

  // start the inputs this take needs (from the Start press), then 3-2-1, then record
  const start = async (): Promise<void> => {
    if (phase() !== "setup") return;
    problem.set(null); phase.set("starting");
    const fail = (status: CaptureStatus, w: "screen" | "camera" | "microphone"): void => { problem.set({ status, what: w }); phase.set("setup"); announce(statusMessage(status, w)); };
    if (needScreen()) {
      const s = sourceOf("screen");
      if (s === "demo") await loadDemo(); else if (s === "device" && scr.status.peek() !== "live") { const st = await scr.start(); if (st !== "live") return fail(st, "screen"); }
    }
    if (needCam()) {
      const s = sourceOf("camera");
      if (s === "demo") await loadDemo(); else if (s === "device" && cam.status.peek() !== "live") { const st = await cam.start(); if (st !== "live" && what() === "camera") return fail(st, "camera"); }
    }
    if (micOn() && !demoMode() && mic.status.peek() !== "live") { const st = await mic.start(); if (st !== "live") announce(statusMessage(st, "microphone")); }
    micLive.set(mic.stream.peek());
    mix.audio([mic.stream.peek(), scr.stream.peek()].filter((x): x is MediaStream => !!x && x.getAudioTracks().length > 0));
    const n = val(props.countdown) ?? 3;
    if (n > 0) {
      phase.set("count"); abort = new AbortController();
      const ok = await countdown(n, { onTick: (v) => count.set(v), signal: abort.signal });
      count.set(null); abort = null;
      if (!ok) { phase.set("setup"); return; }
    }
    const out = mix.output();
    const r = out ? recorder(out) : null;
    if (!r?.supported) { phase.set("setup"); announce(L().noRecorder ?? t`Recording is not available in this browser.`); return; }
    r.start(); rec.set(r); paused.set(false); phase.set("rec");
    announce(L().recording ?? t`Recording`);
    props.onStart?.();
  };
  const stop = async (): Promise<void> => {
    if (phase() === "count") { abort?.abort(); return; }
    const r = rec(); if (!r) return;
    rec.set(null);
    const duration = r.elapsed();
    const blob = await r.stop();
    if (!blob) { phase.set("setup"); return; }
    const old = take.peek(); if (old) URL.revokeObjectURL(old.url);
    const meta: ScreenTakeMeta = { what: what(), duration, width: W, height: H, mimeType: blob.type, mic: micOn() && !!micLive.peek() };
    take.set({ blob, url: URL.createObjectURL(blob), meta });
    phase.set("review");
    announce(L().done?.(formatDuration(duration)) ?? t`Recording ready, ${formatDuration(duration)}`);
    props.onStop?.(blob, meta);
  };
  // stop by itself at maxDuration
  effect(() => { const r = rec(), max = props.maxDuration; if (r && max && r.elapsed() >= max * 1000) untrack(() => { void stop(); }); });
  const togglePause = (): void => {
    const r = rec(); if (!r) return;
    if (paused()) { r.resume(); paused.set(false); announce(L().recording ?? t`Recording`); } else { r.pause(); paused.set(true); announce(L().paused ?? t`Paused`); }
  };
  const toggleMute = (): void => { muted.set(!muted()); for (const tr of micLive.peek()?.getAudioTracks() ?? []) tr.enabled = !muted.peek(); };
  const again = (): void => { phase.set("setup"); };

  const key = (e: KeyboardEvent): void => {
    if (props.keys === false || e.ctrlKey || e.metaKey || e.altKey || (e.target as Element).closest("input, textarea")) return;
    if (e.key === "Escape" && (phase() === "rec" || phase() === "count")) { e.preventDefault(); void stop(); }
    else if ((e.key === "p" || e.key === "P") && phase() === "rec") { e.preventDefault(); togglePause(); }
  };

  // ---- parts ---------------------------------------------------------------------------------------------------------
  const whatName = (w: RecordWhat): string => (w === "screen" ? L().screen ?? t`Screen` : w === "camera" ? L().camera ?? t`Camera` : L().screenCamera ?? t`Screen + camera`);
  const cornerName = (c: BubbleCorner): string => L().corners?.[c] ?? { "top-start": t`Top start`, "top-end": t`Top end`, "bottom-start": t`Bottom start`, "bottom-end": t`Bottom end` }[c];
  const pop = (el: HTMLElement): void => { if (!off()) play(el, [{ opacity: 0, transform: "translateY(.5rem) scale(.96)" }, { opacity: 1, transform: "none" }], { duration: 260, easing: "out" }); };
  const options = (): unknown => (props.options === false ? null : h("div", { class: "m-sr-options" },
    choices().length > 1 ? h("div", { class: "m-sr-opt" }, h("span", { class: "m-sr-opt-label" }, () => L().what ?? t`Record`),
      h(Segmented, { class: "m-sr-what", "aria-label": L().what ?? t`Record`, value: live(what), onChange: (v: RecordWhat | null) => { if (v) what.set(v); },
        options: () => choices().map((c) => ({ value: c, label: whatName(c), icon: c === "screen" ? monitor : c === "camera" ? videoIcon : layersIcon })) })) : null,
    h("div", { class: "m-sr-opt m-sr-mic" },
      h(Toggle, { class: "m-sr-mic-toggle", value: live(micOn), onChange: (v: boolean | null) => micOn.set(!!v) }, () => L().mic ?? t`Microphone`),
      props.meter === false ? null : () => (micLive() ? h(LevelMeter, { class: "m-sr-meter", source: micLive()!, orientation: "horizontal", segments: 12 }) : null)),
    () => (what() === "screen-camera" ? h("div", { class: "m-sr-opt" }, h("span", { class: "m-sr-opt-label" }, () => L().bubble ?? t`Camera bubble`),
      h(Segmented, { class: "m-sr-corner", size: "sm" as const, "aria-label": L().bubble ?? t`Camera bubble`, value: live(corner), onChange: (v: BubbleCorner | null) => { if (v) corner.set(v); },
        options: CORNERS.map((c) => ({ value: c, icon: cornerIcon(c), title: cornerName(c), "aria-label": cornerName(c) })) }),
      h(Segmented, { class: "m-sr-shape", size: "sm" as const, "aria-label": L().shape ?? t`Bubble shape`, value: live(shape), onChange: (v: "circle" | "rounded" | null) => { if (v) shape.set(v); },
        options: [{ value: "circle", label: L().circle ?? t`Circle` }, { value: "rounded", label: L().rounded ?? t`Rounded` }] })) : null)));

  const problemPart = (): unknown => {
    const p = problem();
    if (!p) return null;
    return h("div", { class: "m-sr-problem", role: "alert", ref: pop }, h("p", { class: "m-sr-problem-msg" }, statusMessage(p.status, p.what)),
      props.demo === false ? null : h(Button, { class: "m-sr-demo", variant: "primary", icon: sparkles, onClick: () => { void useDemo(); } }, () => L().useDemo ?? t`Use demo`));
  };

  const bar = (): unknown => (phase() !== "rec" ? null : h("div", { class: cx("m-sr-bar", paused() && "is-paused"), role: "toolbar", "aria-label": () => L().recording ?? t`Recording`, ref: pop },
    h("span", { class: "m-sr-time", role: "timer", "aria-label": () => `${paused() ? L().paused ?? t`Paused` : L().recording ?? t`Recording`} ${formatDuration(rec()?.elapsed() ?? 0)}` },
      h("i", { class: "m-sr-dot", "aria-hidden": "true", ref: (d: HTMLElement) => { if (!off()) play(d, [{ opacity: 1 }, { opacity: 0.3 }], { duration: 800, easing: "in-out", direction: "alternate", iterations: Infinity }); } }),
      h("span", { "aria-hidden": "true" }, () => formatDuration(rec()?.elapsed() ?? 0))),
    h(IconButton, { class: "m-sr-pause", icon: () => (paused() ? playIcon : pauseIcon), pressed: paused, label: () => labelWithKey(paused() ? L().resume ?? t`Resume` : L().pause ?? t`Pause`, props.keys === false ? null : "P"), onClick: togglePause }),
    micLive() ? h(IconButton, { class: "m-sr-mute", icon: micIcon, pressed: muted, label: L().mute ?? t`Mute the microphone`, onClick: toggleMute }) : null,
    what() === "screen-camera" ? h(IconButton, { class: "m-sr-move", icon: () => cornerIcon(corner()), label: L().bubble ?? t`Camera bubble`, onClick: () => corner.set(CORNERS[(CORNERS.indexOf(corner()) + 1) % 4]!) }) : null,
    h(Button, { class: "m-sr-stop", variant: "danger", icon: stopIcon, onClick: () => { void stop(); } }, () => labelWithKey(L().stop ?? t`Stop`, props.keys === false ? null : "Escape"))));

  const review = (): unknown => {
    const tk = take();
    if (phase() !== "review" || !tk) return null;
    const ext = tk.blob.type.includes("mp4") ? "mp4" : "webm";
    return h("div", { class: "m-sr-review", ref: pop },
      h(Media, { class: "m-sr-player", src: tk.url, kind: "video", controls: true }),
      h("div", { class: "m-sr-actions" },
        props.download === false ? null : h(Button, { class: "m-sr-download", variant: "primary", icon: downloadIcon, href: tk.url as ButtonHref, download: `${props.fileName ?? "recording"}.${ext}` }, () => L().download ?? t`Download`),
        props.onSave ? h(Button, { class: "m-sr-save", icon: saveIcon, onClick: () => props.onSave!(tk.blob, tk.meta) }, () => L().save ?? t`Save`) : null,
        props.onEdit ? h(Button, { class: "m-sr-edit", icon: editIcon, onClick: () => props.onEdit!(tk.blob, tk.meta) }, () => L().edit ?? t`Edit`) : null,
        h(Button, { class: "m-sr-again", variant: "ghost", icon: refresh, onClick: again }, () => L().again ?? t`Record again`)));
  };

  return h("section", {
    class: () => cx("m-sr", `is-${phase()}`, paused() && "is-paused", val(props.class)), "aria-label": () => L().region ?? t`Screen recorder`, tabindex: -1, onKeyDown: key,
    ref: (x: HTMLElement) => { root = x; },
  },
  h("div", { class: "m-sr-stage", hidden: () => phase() === "review" },
    h("div", { class: "m-sr-canvas", ref: (x: HTMLElement) => { mix.canvas.classList.add("m-sr-mix"); mix.canvas.setAttribute("aria-hidden", "true"); x.append(mix.canvas); } }),
    () => (phase() === "setup" && !problem() && !pictureOf("screen") && !pictureOf("camera") ? h("p", { class: "m-sr-hint" }, () => L().hint ?? t`Nothing is shared until you press Start.`) : null),
    h(CountdownOverlay, { class: "m-sr-count", count, ring: true, motion: props.motion }),
    bar, problemPart),
  review,
  () => (phase() === "setup" || phase() === "starting" ? h("div", { class: "m-sr-setup" }, options(),
    h(Button, { class: "m-sr-start", variant: "danger", size: "lg", icon: recordIcon, loading: () => phase() === "starting", onClick: () => { void start(); } }, () => L().start ?? t`Start recording`)) : null),
  h("p", { class: "m-sr-only", "aria-live": "polite" }, said));
}

const layersIcon = defineIcon("screen-camera", ["b:2,4,16,12,2", "o:18,16,4", "M6 20h6"]);
const recordIcon = defineIcon("record", ["o:12,12,8"]);
const stopIcon = defineIcon("stop", ["b:6,6,12,12,2"]);
