// BroadcastStudio (march/capture): a live production desk in the browser. Sources (cameras, a shared screen, guests who
// join over WebRTC, your own media) are arranged by scenes (solo, picture-in-picture, side by side, grid, a virtual set
// on a green screen); a Preview monitor shows the next scene and a Program monitor what goes out, with live scene
// thumbnails, Take with a cut, a fade or any march/vfx transition. Overlays sit above every scene: a lower third that
// slides in, a logo, a ticker. Record the program, keep a replay buffer ("Save replay" keeps the last seconds), and Go
// live hands the program stream to your own streaming hook for each destination you switched on (RTMP or WebRTC is
// your server's job: no server of ours). A teleprompter tab, per-source microphone meters and mutes, guests with kick.
// Nothing asks for a device until Start; "Use demo" draws every source, so the studio always works.
//   STATE program, preview, sources live, muted, overlays, recording, live, replay   DERIVE scenes FROM sources|guests
//   READ prop sources|scenes|transitions|videoFx|keyer|room|script|destinations|overlays|labels|parts|motion
//   REACT compositor scenes / overlays   TIMER frame (preview + thumbnails, while visible)   TIMER second (live time)
//   ON key 1-9 (preview) Shift+1-9 (cut) Enter (take) R (record)   COMPOSE Tabs Button IconButton Segmented Toggle
//   TextInput LevelMeter Badge StatusDot Teleprompter   EMIT record|replay|goLive|stop   ANNOUNCE   CLEANUP everything
import "./broadcast-studio.css";
import { signal, effect, untrack, onCleanup, getOwner, runWithOwner } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, later, icon, type MaybeFn, type ClassProp } from "../../../ui/util.ts";
import { live as liveValue } from "../../../forms/util.ts";
import { formatDuration } from "../../../ui/format.ts";
import { whenVisible } from "../../../ui/observe.ts";
import { secondBeat } from "../../../ui/clock.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { reducedNow } from "../../../motion/engine/prefs.ts";
import { onFrame } from "../../../motion/engine/clock.ts";
import { mic as micIcon } from "../../../icons/glyphs/mic.ts";
import { monitor } from "../../../icons/glyphs/monitor.ts";
import { radio } from "../../../icons/glyphs/radio.ts";
import { save as saveIcon } from "../../../icons/glyphs/save.ts";
import { sparkles } from "../../../icons/glyphs/sparkles.ts";
import { x as xIcon } from "../../../icons/glyphs/x.ts";
import { video as videoIcon } from "../../../icons/glyphs/video.ts";
import { defineIcon } from "../../../icons/svg.ts";
import { Button } from "../../actions/button/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { Segmented } from "../../forms/segmented/index.ts";
import { Toggle } from "../../forms/toggle/index.ts";
import { TextInput } from "../../forms/text-input/index.ts";
import { Tabs } from "../../navigation/tabs/index.ts";
import { LevelMeter } from "../../data/level-meter/index.ts";
import { Badge } from "../../data/badge/index.ts";
import { StatusDot } from "../../feedback/status-dot/index.ts";
import { Teleprompter } from "../teleprompter/index.ts";
import { cameraStream, screenStream, statusMessage, type CaptureStatus, type CameraStream, type ScreenStream } from "../../../capture/core.ts";
import { compositor, type Layer, type Scene, type SceneTransition, type VideoFxFactory } from "../../../capture/compose.ts";
import { recorder, replayBuffer, type Recorder, type ReplayBuffer, type ReplayClip } from "../../../capture/record.ts";
import { hostRoom, type SignalTransport, type HostRoom } from "../../../capture/peer.ts";
import type { VideoFilter } from "../../../vfx/filter.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** A picture source: "camera" / "screen" (the devices, started on demand), "demo" (drawn), a stream or an element. @tr Bir görüntü kaynağı: "camera" / "screen" (aygıtlar, istenince başlar), "demo" (çizilmiş), bir akış ya da bir öğe. */
export type StudioInput = "camera" | "screen" | "demo" | MediaStream | HTMLVideoElement | HTMLCanvasElement | HTMLImageElement;
/** One input of the studio. @tr Stüdyonun bir girdisi. */
export interface StudioSource {
  id: string;
  /** Shown on its tile and name tag. @tr Döşemesinde ve ad etiketinde görünür. */
  name: string;
  /** "camera" (people: grids and name tags), "screen" or "media". Default from the input. @tr "camera" (insanlar: ızgaralar ve ad etiketleri), "screen" ya da "media". Varsayılan girdiden. */
  kind?: "camera" | "screen" | "media" | undefined;
  input: StudioInput;
}
/** How a scene arranges its sources. @tr Bir sahnenin kaynaklarını dizişi. */
export type StudioLayout = "solo" | "pip" | "side" | "grid" | "set";
/** A scene: a layout over sources ("*" = every camera and guest). @tr Bir sahne: kaynaklar üstünde bir düzen ("*" = her kamera ve konuk). */
export interface StudioScene { id: string; name: string; layout: StudioLayout; sources: readonly string[] }
/** A streaming destination your hook sends to. @tr Kancanın yayın gönderdiği bir hedef. */
export interface StudioDestination { id: string; name: string; url?: string | undefined; on?: boolean | undefined }
/** A transition offered by the picker. @tr Seçicinin sunduğu bir geçiş. */
export interface StudioTransition { id: string; label: string; transition: SceneTransition }
/** The lower third. @tr Alt bant. */
export interface LowerThird { name: string; title?: string | undefined }

/** All texts (defaults translated). @tr Tüm metinler (varsayılanlar çevrilir). */
export interface BroadcastStudioLabels {
  region?: string; preview?: string; program?: string; take?: string; scenes?: string; transition?: string; cut?: string; fade?: string;
  sources?: string; overlays?: string; guests?: string; prompter?: string; output?: string; start?: string; startTitle?: string; startHint?: string;
  useDemo?: string; record?: string; stopRecord?: string; replay?: string; goLive?: string; endLive?: string; live?: string; rec?: string;
  mute?: string; share?: string; lowerThird?: string; name?: string; title?: string; logo?: string; ticker?: string; tickerText?: string;
  noGuests?: string; kick?: string; destinations?: string; noDestinations?: string; camera?: string; screen?: string;
  solo?: string; pip?: string; side?: string; grid?: string; set?: string; nowLive?: string; liveEnded?: string; recordingSaved?: string; replaySaved?: string;
}

export interface BroadcastStudioProps {
  /** The inputs. Default a camera and a screen. @tr Girdiler. Varsayılan bir kamera ve bir ekran. */
  sources?: MaybeFn<readonly StudioSource[] | undefined>;
  /** The scenes. Default made from the sources (camera, screen + camera, side by side, grid, virtual set). @tr Sahneler. Varsayılan kaynaklardan (kamera, ekran + kamera, yan yana, ızgara, sanal set). */
  scenes?: MaybeFn<readonly StudioScene[] | undefined>;
  /** Start with every input drawn (no device, no permission). Default false. @tr Her girdi çizilmiş başlasın (aygıt yok, izin yok). Varsayılan false. */
  demo?: MaybeFn<boolean | undefined>;
  /** march/vfx's videoFx: vfx transitions and the virtual set's keyer. @tr march/vfx'in videoFx'i: vfx geçişleri ve sanal setin anahtarlayıcısı. */
  videoFx?: VideoFxFactory | undefined;
  /** More transitions for the picker (march/vfx transitions, or your own drawing). @tr Seçici için ek geçişler (march/vfx geçişleri ya da kendi çizimin). */
  transitions?: readonly StudioTransition[] | undefined;
  /** Transition length in ms. Default 600. @tr Geçiş süresi, ms. Varsayılan 600. */
  duration?: number | undefined;
  /** The virtual set's keyer: a march/vfx filter such as chromaKey({ bg: "input", background: "set" }). @tr Sanal setin anahtarlayıcısı: chromaKey({ bg: "input", background: "set" }) gibi bir march/vfx süzgeci. */
  keyer?: VideoFilter | undefined;
  /** The virtual set's background (an image, a canvas or a video). @tr Sanal setin arka planı (görüntü, tuval ya da video). */
  set?: HTMLImageElement | HTMLCanvasElement | HTMLVideoElement | undefined;
  /** A signalling transport: guests join over WebRTC (march/capture/peer). @tr Bir sinyalleşme taşıyıcısı: konuklar WebRTC ile katılır (march/capture/peer). */
  room?: SignalTransport | undefined;
  /** STUN / TURN servers for guests across networks. @tr Ağlar arası konuklar için STUN / TURN sunucuları. */
  iceServers?: RTCIceServer[] | undefined;
  /** The teleprompter's script (a Prompter tab). @tr Okuma ekranının metni (bir Okuma sekmesi). */
  script?: MaybeFn<string | undefined>;
  /** The lower third at first. @tr Başlangıçtaki alt bant. */
  lowerThird?: LowerThird | undefined;
  /** The logo: text or a picture. @tr Logo: metin ya da resim. */
  logo?: string | HTMLImageElement | HTMLCanvasElement | undefined;
  /** The ticker's text at first. @tr Kayan yazının başlangıç metni. */
  ticker?: string | undefined;
  /** Streaming destinations (switch each on or off). @tr Yayın hedefleri (her birini aç ya da kapat). */
  destinations?: readonly StudioDestination[] | undefined;
  /** Go live: send `stream` to the destinations that are on; return the stop (or a promise of it). @tr Yayına geç: `stream`'i açık hedeflere gönder; durdurmayı (ya da sözünü) döndür. */
  onGoLive?: ((stream: MediaStream, destinations: StudioDestination[]) => (() => void) | void | Promise<(() => void) | void>) | undefined;
  /** A recording of the program is ready. @tr Programın bir kaydı hazır. */
  onRecording?: ((file: Blob, meta: { duration: number }) => void) | undefined;
  /** Seconds the replay buffer keeps (0 = none; it runs only with onReplay). Default 30. @tr Tekrar tamponunun tuttuğu saniye (0 = yok; yalnız onReplay ile çalışır). Varsayılan 30. */
  replaySeconds?: number | undefined;
  /** "Save replay" was pressed: the last seconds. @tr "Tekrarı kaydet"e basıldı: son saniyeler. */
  onReplay?: ((clip: ReplayClip) => void) | undefined;
  /** The program scene changed. @tr Program sahnesi değişti. */
  onProgramChange?: ((sceneId: string) => void) | undefined;
  /** Output size. Default 1280 × 720. @tr Çıktı boyutu. Varsayılan 1280 × 720. */
  width?: number | undefined;
  /** Output height. Default 720. @tr Çıktı yüksekliği. Varsayılan 720. */
  height?: number | undefined;
  /** The title in the top bar. @tr Üst çubuktaki başlık. */
  title?: MaybeFn<string | undefined>;
  /** Name tags under people's tiles. Default true. @tr İnsanların döşemeleri altında ad etiketleri. Varsayılan true. */
  nameTags?: boolean | undefined;
  /** The side panel: true (default), false, or which tabs. @tr Yan panel: true (varsayılan), false ya da hangi sekmeler. */
  panel?: boolean | readonly ("sources" | "overlays" | "guests" | "prompter" | "output")[] | undefined;
  /** The Preview monitor (false: a press on a scene takes it at once). Default true. @tr Önizleme monitörü (false: bir sahneye basmak onu hemen alır). Varsayılan true. */
  previewMonitor?: boolean | undefined;
  /** Keys (1–9, Shift+1–9, Enter, R). Default true. @tr Tuşlar (1–9, Shift+1–9, Enter, R). Varsayılan true. */
  keys?: boolean | undefined;
  /** false / "none": no pop-ins and transitions cut (reduced motion fades). @tr false / "none": belirme yok, geçişler keser (azaltılmış hareket solar). */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: BroadcastStudioLabels | undefined;
  /** Extra class on the root. @tr Köke eklenen sınıf. */
  class?: ClassProp;
}

type Pic = { id: string; name: string; kind: "camera" | "screen" | "media"; src: Layer["source"] };
const kindOf = (s: StudioSource): "camera" | "screen" | "media" => s.kind ?? (s.input === "screen" ? "screen" : s.input === "camera" || s.input === "demo" ? "camera" : "media");

/**
 * The layers of a layout over its pictures (pure; 0–1 boxes). `set` puts the keyed person over the set background.
 * @tr Bir düzenin resimleri üstündeki katmanları (saf; 0–1 kutular). `set` anahtarlanmış kişiyi set arka planının üstüne koyar.
 */
export function studioLayers(layout: StudioLayout, pics: readonly Pic[], o: { aspect: number; names?: boolean; rtl?: boolean; keyer?: VideoFilter | undefined; set?: Layer["source"]; accent?: string }): Layer[] {
  const out: Layer[] = [];
  const tag = (p: Pic, x: number, y: number, w: number, hh: number): void => {
    if (!o.names || p.kind !== "camera" || !p.name) return;
    out.push({ id: `${p.id}:tag`, text: p.name, x: x + 0.012, y: y + hh - 0.075, w: w - 0.024, h: 0.055, background: "rgba(0,0,0,.55)", color: "#fff", font: "600 22px system-ui, sans-serif" });
  };
  const tile = (p: Pic, x: number, y: number, w: number, hh: number, extra: Partial<Layer> = {}): void => {
    out.push({ id: p.id, source: p.src, x, y, w, h: hh, mirror: p.kind === "camera", ...extra }); tag(p, x, y, w, hh);
  };
  const [a, b] = pics;
  if (!a) return out;
  switch (layout) {
    case "solo": tile(a, 0, 0, 1, 1, { fit: a.kind === "camera" ? "cover" : "contain" }); break;
    case "pip": {
      out.push({ id: a.id, source: a.src, fit: "contain" });
      if (b) {
        const w = 0.24, hh = w * o.aspect * 0.75, m = 0.03, x = o.rtl ? m : 1 - w - m, y = 1 - hh - m * o.aspect;
        tile(b, x, y, w, hh, { shape: "rounded", radius: 0.12, ring: [3, o.accent ?? "#ffffff"] });
      }
      break;
    }
    case "side": {
      const g = 0.02, w = (1 - g * 3) / 2, hh = Math.min(0.9, w * o.aspect * 0.75 * 1.25), y = (1 - hh) / 2;
      const [l, r] = o.rtl ? [b, a] : [a, b];
      if (l) tile(l, g, y, w, hh, { shape: "rounded", radius: 0.04 });
      if (r) tile(r, g * 2 + w, y, w, hh, { shape: "rounded", radius: 0.04 });
      break;
    }
    case "grid": {
      const n = pics.length, cols = Math.ceil(Math.sqrt(n)), rows = Math.ceil(n / cols), g = 0.015;
      const w = (1 - g * (cols + 1)) / cols, hh = (1 - g * (rows + 1)) / rows;
      pics.forEach((p, i) => {
        const r = Math.floor(i / cols), inRow = r === rows - 1 ? n - r * cols : cols, c = i % cols;
        const x0 = (1 - (inRow * w + (inRow - 1) * g)) / 2, cc = o.rtl ? inRow - 1 - c : c;
        tile(p, x0 + cc * (w + g), g + r * (hh + g), w, hh, { shape: "rounded", radius: 0.05 });
      });
      break;
    }
    case "set": {
      if (o.set) out.push({ id: "set:bg", source: o.set });
      tile(a, 0, 0, 1, 1, o.keyer ? { fx: [o.keyer], ...(o.set ? { fxInputs: { set: o.set } } : {}) } : {});
      break;
    }
  }
  return out;
}

/** `<BroadcastStudio demo onGoLive={(stream, to) => myServer.publish(stream, to)} script={text} />` */
export function BroadcastStudio(props: BroadcastStudioProps): Element {
  const L = (): BroadcastStudioLabels => props.labels ?? {};
  const owner = getOwner();
  const W = props.width ?? 1280, H = props.height ?? 720;
  const off = (): boolean => still(props.motion);
  const started = signal(!!untrack(() => val(props.demo))), demoMode = signal(!!untrack(() => val(props.demo)));
  const problem = signal<{ status: CaptureStatus; what: "camera" | "screen" } | null>(null);
  const said = signal("");
  const announce = (text: string): void => { said.set(""); later(() => said.set(text), 30); };

  // ---- inputs ------------------------------------------------------------------------------------------------------
  const sources = (): readonly StudioSource[] => val(props.sources) ?? [
    { id: "camera", name: L().camera ?? t`Camera`, kind: "camera", input: "camera" },
    { id: "screen", name: L().screen ?? t`Screen`, kind: "screen", input: "screen" },
  ];
  const cams = new Map<string, CameraStream>(), screens = new Map<string, ScreenStream>();
  const demos = new Map<string, { canvas: HTMLCanvasElement; stream: MediaStream | null; stop(): void }>();
  const demoTick = signal(0), muted = signal<ReadonlySet<string>>(new Set());
  let demoMod: typeof import("../../../capture/demo.ts") | null = null;
  const loadDemo = async (): Promise<void> => { demoMod ??= await import("../../../capture/demo.ts"); demoTick.set(demoTick.peek() + 1); };
  const demoFor = (id: string, scene: "studio" | "screen" | "greenscreen", seed = 1): HTMLCanvasElement | undefined => {
    demoTick();
    if (!demoMod) return undefined;
    let d = demos.get(id);
    if (!d) { d = runWithOwner(owner, () => demoMod!.demoSource({ scene, width: scene === "screen" ? W : 960, height: scene === "screen" ? H : 540, seed }))!; demos.set(id, d); }
    return d.canvas;
  };
  const camOf = (id: string): CameraStream => { let c = cams.get(id); if (!c) { c = runWithOwner(owner, () => cameraStream({ facing: "user", audio: true }))!; cams.set(id, c); } return c; };
  const scrOf = (id: string): ScreenStream => { let s = screens.get(id); if (!s) { s = runWithOwner(owner, () => screenStream({ audio: true }))!; screens.set(id, s); } return s; };
  const inputOf = (s: StudioSource): StudioInput => (demoMode() && (s.input === "camera" || s.input === "screen") ? "demo" : s.input);
  const pictureOf = (s: StudioSource, i: number): Layer["source"] => {
    const inp = inputOf(s);
    if (inp === "camera") return camOf(s.id).stream() ?? undefined;
    if (inp === "screen") return scrOf(s.id).stream() ?? undefined;
    if (inp === "demo") return demoFor(s.id, kindOf(s) === "screen" ? "screen" : "studio", i + 1);
    return inp;
  };
  const streamOf = (s: StudioSource): MediaStream | null => {
    const inp = inputOf(s);
    if (inp === "camera") return camOf(s.id).stream();
    if (inp === "screen") return scrOf(s.id).stream();
    return typeof (inp as MediaStream).getAudioTracks === "function" ? inp as MediaStream : null;
  };

  // ---- guests ------------------------------------------------------------------------------------------------------
  const mix = compositor({ width: W, height: H, videoFx: props.videoFx });
  let room: HostRoom | null = null;
  const guests = (): readonly { id: string; name: string; stream: MediaStream | null; state: string }[] => room?.guests() ?? [];
  if (props.room) room = hostRoom(props.room, { iceServers: props.iceServers, stream: undefined });

  const pics = (): Pic[] => [
    ...sources().map((s, i) => ({ id: s.id, name: s.name, kind: kindOf(s), src: pictureOf(s, i) })),
    ...guests().filter((g) => g.stream).map((g) => ({ id: `guest:${g.id}`, name: g.name, kind: "camera" as const, src: g.stream ?? undefined })),
  ];

  // ---- scenes ------------------------------------------------------------------------------------------------------
  const scenes = (): readonly StudioScene[] => {
    const given = val(props.scenes);
    if (given) return given;
    const all = sources(), cam = all.find((s) => kindOf(s) === "camera"), scr = all.find((s) => kindOf(s) === "screen");
    const list: StudioScene[] = [];
    if (cam) list.push({ id: "solo", name: L().solo ?? t`Camera`, layout: "solo", sources: [cam.id] });
    if (scr && cam) list.push({ id: "pip", name: L().pip ?? t`Screen + camera`, layout: "pip", sources: [scr.id, cam.id] });
    if (scr) list.push({ id: "screen", name: L().screen ?? t`Screen`, layout: "solo", sources: [scr.id] });
    list.push({ id: "grid", name: L().grid ?? t`Everyone`, layout: "grid", sources: ["*"] });
    if (props.keyer && props.videoFx && cam) list.push({ id: "set", name: L().set ?? t`Virtual set`, layout: "set", sources: [cam.id] });
    return list;
  };
  const picsFor = (sc: StudioScene, all: Pic[]): Pic[] => (sc.sources.includes("*")
    ? all.filter((p) => p.kind === "camera")
    : sc.sources.map((id) => all.find((p) => p.id === id)).filter((p): p is Pic => !!p));
  let root!: HTMLElement;
  const rtl = signal(false);
  const accent = signal("#ffffff");
  effect(() => {
    const all = pics();
    mix.setScenes(scenes().map((sc): Scene => {
      const ps = picsFor(sc, all);
      // the virtual set's drawn stand-in stands before a green screen
      const set = sc.layout === "set" && ps[0] && inputOf(sources().find((s) => s.id === ps[0]!.id) ?? { id: "", name: "", input: "camera" }) === "demo"
        ? [{ ...ps[0], src: demoFor(`${ps[0].id}:green`, "greenscreen") }] : ps;
      return { id: sc.id, name: sc.name, layers: studioLayers(sc.layout, set, { aspect: W / H, names: props.nameTags !== false, rtl: rtl(), keyer: props.keyer, set: props.set, accent: accent() }) };
    }));
  });
  const program = signal(""), preview = signal("");
  effect(() => { const ids = scenes().map((s) => s.id); untrack(() => {
    if (!ids.includes(program.peek())) { program.set(ids[0] ?? ""); void mix.go(ids[0] ?? "", { transition: "cut" }); }
    if (!ids.includes(preview.peek())) preview.set(ids[1] ?? ids[0] ?? "");
  }); });

  // ---- transitions -------------------------------------------------------------------------------------------------
  const transitions = (): StudioTransition[] => [
    { id: "cut", label: L().cut ?? t`Cut`, transition: "cut" }, { id: "fade", label: L().fade ?? t`Fade`, transition: "fade" }, ...(props.transitions ?? []),
  ];
  const transition = signal("fade");
  const take = (id = preview(), kind?: string): void => {
    if (!id || id === program()) return;
    const tr = off() ? "cut" : (transitions().find((x) => x.id === (kind ?? transition())) ?? transitions()[1]!).transition;
    const from = program();
    program.set(id);
    void mix.go(id, { transition: reducedNow() && tr !== "cut" ? "fade" : tr, duration: props.duration ?? 600 });
    if (props.previewMonitor !== false) preview.set(from);
    props.onProgramChange?.(id);
    announce(`${L().program ?? t`Program`}: ${scenes().find((s) => s.id === id)?.name ?? id}`);
  };

  // ---- overlays ----------------------------------------------------------------------------------------------------
  const lowerOn = signal(!!props.lowerThird), lower = signal<LowerThird>(props.lowerThird ?? { name: "", title: "" });
  const logoOn = signal(!!props.logo), tickerOn = signal(!!props.ticker), tickerText = signal(props.ticker ?? "");
  let lowerAt = 0;
  effect(() => { if (lowerOn()) lowerAt = performance.now(); });
  effect(() => {
    const list: Layer[] = [];
    const lt = lower(), acc = accent();
    if (lowerOn() && (lt.name || lt.title)) list.push({ id: "lower", x: 0.04, y: 0.72, w: 0.56, h: 0.15, draw: (ctx, w, hh, now) => {
      const p = reducedNow() || off() ? 1 : Math.min(1, (now - lowerAt) / 450), e = 1 - Math.pow(1 - p, 3);
      ctx.save(); ctx.globalAlpha = e;
      const dir = rtl() ? -1 : 1; ctx.translate(dir * (1 - e) * -40, 0);
      ctx.fillStyle = "rgba(10,12,18,.82)"; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(0, 0, w * e, hh, 10); else ctx.rect(0, 0, w * e, hh); ctx.fill();
      ctx.fillStyle = acc; ctx.fillRect(rtl() ? w * e - 8 : 0, 0, 8, hh);
      ctx.fillStyle = "#fff"; ctx.textBaseline = "alphabetic"; ctx.textAlign = rtl() ? "right" : "left";
      const x = rtl() ? w * e - 28 : 28;
      ctx.font = `800 ${Math.round(hh * 0.36)}px system-ui, sans-serif`; ctx.fillText(lt.name, x, hh * (lt.title ? 0.48 : 0.62));
      if (lt.title) { ctx.globalAlpha = e * 0.8; ctx.font = `500 ${Math.round(hh * 0.22)}px system-ui, sans-serif`; ctx.fillText(lt.title, x, hh * 0.8); }
      ctx.restore();
    } });
    const logo = props.logo;
    if (logoOn() && logo) list.push(typeof logo === "string"
      ? { id: "logo", text: logo, x: 0.8, y: 0.04, w: 0.17, h: 0.07, align: rtl() ? "start" : "end", background: acc, color: "#fff", font: "800 26px system-ui, sans-serif" }
      : { id: "logo", source: logo, x: rtl() ? 0.03 : 0.87, y: 0.04, w: 0.1, h: 0.1 * (W / H), fit: "contain" });
    const tk = tickerText();
    if (tickerOn() && tk) list.push({ id: "ticker", x: 0, y: 0.93, w: 1, h: 0.07, draw: (ctx, w, hh, now) => {
      ctx.save(); ctx.fillStyle = "rgba(10,12,18,.85)"; ctx.fillRect(0, 0, w, hh); ctx.fillStyle = acc; ctx.fillRect(0, 0, w, 3);
      ctx.font = `600 ${Math.round(hh * 0.5)}px system-ui, sans-serif`; ctx.fillStyle = "#fff"; ctx.textBaseline = "middle";
      const text = `${tk}   •   `, tw = Math.max(1, ctx.measureText(text).width), speed = reducedNow() || off() ? 0 : 0.09;
      const shift = (now * speed) % tw;
      for (let x = -shift; x < w; x += tw) ctx.fillText(text, rtl() ? w - x - tw : x, hh / 2);
      ctx.restore();
    } });
    mix.setOverlays(list);
  });

  // ---- audio, recording, replay, going live ------------------------------------------------------------------------------
  effect(() => {
    const ms = muted();
    const streams = [...sources().map(streamOf), ...guests().map((g) => g.stream)].filter((s): s is MediaStream => !!s && s.getAudioTracks().length > 0);
    for (const s of sources()) for (const tr of streamOf(s)?.getAudioTracks() ?? []) tr.enabled = !ms.has(s.id);
    mix.audio(streams);
  });
  const rec = signal<Recorder | null>(null), replay = signal<ReplayBuffer | null>(null);
  const liveStop = signal<(() => void) | null>(null), going = signal(false), liveSince = signal(0);
  const dests = signal<StudioDestination[]>((props.destinations ?? []).map((d) => ({ ...d, on: d.on !== false })));
  const tick = secondBeat();
  const liveFor = (): string => { tick.beat(); return liveSince() ? formatDuration(Date.now() - liveSince()) : ""; };
  const recFor = (): string => formatDuration(rec()?.elapsed() ?? 0);
  const output = (): MediaStream | null => mix.output();
  const startReplay = (): void => {
    // the buffer keeps recorders running all the time: only when someone takes the clips (onReplay)
    const n = props.replaySeconds ?? 30, out = output();
    if (n <= 0 || !props.onReplay || !out || replay.peek()) return;
    const rb = runWithOwner(owner, () => replayBuffer(out, { seconds: n }))!;
    if (rb.supported) { rb.start(); replay.set(rb); }
  };
  const toggleRecord = async (): Promise<void> => {
    const r = rec();
    if (r) {
      rec.set(null);
      const duration = r.elapsed(), blob = await r.stop();
      announce(L().recordingSaved ?? t`Recording saved`);
      if (blob) props.onRecording?.(blob, { duration });
      return;
    }
    const out = output(); if (!out) return;
    const nr = runWithOwner(owner, () => recorder(out))!;
    if (!nr.supported) { announce(statusMessage("unsupported", "camera")); return; }
    nr.start(); rec.set(nr); announce(L().rec ?? t`Recording`);
  };
  const saveReplay = async (): Promise<void> => {
    const clip = await replay()?.save();
    if (clip) { props.onReplay?.(clip); announce(L().replaySaved ?? t`Replay saved`); }
  };
  const toggleLive = async (): Promise<void> => {
    const stop = liveStop();
    if (stop) { stop(); liveStop.set(null); liveSince.set(0); announce(L().liveEnded ?? t`The broadcast ended`); return; }
    const out = output(); if (!out || !props.onGoLive || going()) return;
    going.set(true);
    try {
      const s = await props.onGoLive(out, dests().filter((d) => d.on));
      liveStop.set(() => (typeof s === "function" ? s() : undefined));
      liveSince.set(Date.now());
      announce(L().nowLive ?? t`You are live`);
    } finally { going.set(false); }
  };

  // ---- start ---------------------------------------------------------------------------------------------------------
  const start = async (): Promise<void> => {
    problem.set(null);
    const first = sources().find((s) => s.input === "camera");
    if (first) { const st = await camOf(first.id).start(); if (st !== "live") { problem.set({ status: st, what: "camera" }); return; } }
    started.set(true); startReplay();
  };
  const useDemo = async (): Promise<void> => { problem.set(null); await loadDemo(); demoMode.set(true); started.set(true); startReplay(); };
  const share = async (s: StudioSource): Promise<void> => {
    const st = await scrOf(s.id).start();
    if (st !== "live") announce(statusMessage(st, "screen"));
  };
  if (untrack(demoMode)) void loadDemo().then(startReplay);
  onCleanup(() => {
    liveStop.peek()?.(); rec.peek()?.cancel(); replay.peek()?.stop(); room?.close(); mix.stop();
    for (const c of cams.values()) c.stop(); for (const s of screens.values()) s.stop(); for (const d of demos.values()) d.stop();
  });

  // ---- monitors: preview and the scene thumbnails, while on screen --------------------------------------------------------------
  let pvw: HTMLCanvasElement | null = null;
  const thumbs = new Map<string, HTMLCanvasElement>();
  const onScreen = signal(true);
  effect(() => {
    if (!onScreen() || !started()) return;
    let n = 0;
    const stop = onFrame(() => {
      if (pvw && props.previewMonitor !== false) mix.preview(preview.peek(), pvw);
      if (n++ % 6 === 0) for (const [id, c] of thumbs) if (c.isConnected) mix.preview(id, c);
    }, { phase: "render", essential: true });
    onCleanup(stop);
  });

  // ---- keys ----------------------------------------------------------------------------------------------------------
  const key = (e: KeyboardEvent): void => {
    if (props.keys === false || e.ctrlKey || e.metaKey || e.altKey || !started() || (e.target as Element).closest("input, textarea, [contenteditable], .m-tp")) return;
    const d = /^Digit([1-9])$/.exec(e.code)?.[1] ?? (/^[1-9]$/.test(e.key) ? e.key : null);
    if (d) {
      const sc = scenes()[Number(d) - 1]; if (!sc) return;
      e.preventDefault();
      if (e.shiftKey || props.previewMonitor === false) take(sc.id, "cut"); else preview.set(sc.id);
    } else if (e.key === "Enter" && !(e.target as Element).closest("button")) { e.preventDefault(); take(); }
    else if (e.key === "r" || e.key === "R") { e.preventDefault(); void toggleRecord(); }
  };

  // ---- parts ---------------------------------------------------------------------------------------------------------
  const pop = (el: HTMLElement): void => { if (!off()) play(el, [{ opacity: 0, transform: "scale(.97)" }, { opacity: 1, transform: "none" }], { duration: 240, easing: "out" }); };
  const sceneName = (id: string): string => scenes().find((s) => s.id === id)?.name ?? "";
  const header = (): Element => h("header", { class: "m-bs-top" },
    h("div", { class: "m-bs-brand" }, h("span", { class: "m-bs-title" }, () => val(props.title) ?? L().region ?? t`Broadcast studio`)),
    () => (liveStop() ? h("span", { class: "m-bs-pill is-live", role: "status" }, h(StatusDot, { tone: "danger", pulse: !off() }), h("b", null, () => L().live ?? t`LIVE`), h("span", { class: "m-bs-clock" }, liveFor)) : null),
    () => (rec() ? h("span", { class: "m-bs-pill is-rec", role: "status" }, h("i", { class: "m-bs-rec-dot", "aria-hidden": "true" }), h("b", null, () => L().rec ?? t`REC`), h("span", { class: "m-bs-clock" }, recFor)) : null),
    h("span", { class: "m-bs-gap" }),
    () => (replay() && props.onReplay ? h(Button, { class: "m-bs-replay", size: "sm", icon: saveIcon, onClick: () => { void saveReplay(); } }, () => L().replay ?? t`Save replay`) : null),
    h(Button, { class: "m-bs-record", size: "sm", variant: () => (rec() ? "danger" : undefined), icon: recordIcon, disabled: () => !started(), onClick: () => { void toggleRecord(); } }, () => (rec() ? L().stopRecord ?? t`Stop recording` : L().record ?? t`Record`)),
    props.onGoLive ? h(Button, { class: "m-bs-golive", size: "sm", variant: () => (liveStop() ? "danger" : "primary"), icon: radio, loading: going, disabled: () => !started(), onClick: () => { void toggleLive(); } }, () => (liveStop() ? L().endLive ?? t`End broadcast` : L().goLive ?? t`Go live`)) : null);

  const monitorPart = (kind: "preview" | "program"): Element => h("figure", { class: cx("m-bs-monitor", `is-${kind}`) },
    h("figcaption", { class: "m-bs-cap" }, h("b", null, () => (kind === "program" ? L().program ?? t`Program` : L().preview ?? t`Preview`)), h("span", null, () => sceneName(kind === "program" ? program() : preview()))),
    h("div", { class: "m-bs-screen" }, kind === "program"
      ? h("div", { class: "m-bs-canvas", ref: (x: HTMLElement) => { mix.canvas.classList.add("m-bs-pgm"); mix.canvas.setAttribute("role", "img"); mix.canvas.setAttribute("aria-label", untrack(() => L().program ?? t`Program`)); x.append(mix.canvas); } })
      : h("canvas", { class: "m-bs-pvw", width: 640, height: 360, "aria-hidden": "true", ref: (c: HTMLCanvasElement) => { pvw = c; } })));

  const scenesPart = (): Element => h("div", { class: "m-bs-scenes-bar" },
    h("div", { class: "m-bs-scenes", role: "listbox", "aria-label": () => L().scenes ?? t`Scenes`, "aria-orientation": "horizontal" },
      () => scenes().map((sc, i) => h("button", {
        type: "button", role: "option", class: () => cx("m-bs-scene", program() === sc.id && "is-program", preview() === sc.id && "is-preview"),
        "aria-selected": () => String(preview() === sc.id), "aria-current": () => (program() === sc.id ? "true" : null),
        onClick: () => { if (props.previewMonitor === false) take(sc.id); else preview.set(sc.id); }, onDblClick: () => take(sc.id),
      },
      h("canvas", { class: "m-bs-thumb", width: 192, height: 108, "aria-hidden": "true", ref: (c: HTMLCanvasElement) => { thumbs.set(sc.id, c); onCleanup(() => thumbs.delete(sc.id)); } }),
      h("span", { class: "m-bs-scene-name" }, h("span", { class: "m-bs-key", "aria-hidden": "true" }, String(i + 1)), sc.name),
      () => (program() === sc.id ? h(Badge, { class: "m-bs-tag", tone: "danger", size: "xs" }, "PGM") : preview() === sc.id && props.previewMonitor !== false ? h(Badge, { class: "m-bs-tag", tone: "success", size: "xs" }, "PVW") : null)))),
    props.previewMonitor === false ? null : h("div", { class: "m-bs-take-box" },
      transitions().length > 1 ? h(Segmented, { class: "m-bs-trans", size: "sm" as const, "aria-label": L().transition ?? t`Transition`, value: liveValue(transition), onChange: (v: string | null) => { if (v) transition.set(v); },
        options: transitions().map((x) => ({ value: x.id, label: x.label })) }) : null,
      h(Button, { class: "m-bs-take", variant: "primary", icon: takeIcon, disabled: () => !started() || preview() === program(), onClick: () => take() }, () => L().take ?? t`Take`)));

  const sourcesTab = (): Element => h("ul", { class: "m-bs-list" }, () => sources().map((s) => {
    const st = (): MediaStream | null => streamOf(s);
    const isMuted = (): boolean => muted().has(s.id);
    return h("li", { class: "m-bs-row" },
      h("span", { class: "m-bs-row-icon", "aria-hidden": "true" }, icon(kindOf(s) === "screen" ? monitor : videoIcon, "m-bs-row-svg")),
      h("span", { class: "m-bs-row-name" }, s.name),
      () => (st()?.getAudioTracks().length ? h(LevelMeter, { class: "m-bs-meter", source: st()!, orientation: "horizontal", segments: 10 }) : null),
      () => (inputOf(s) === "screen" && !scrOf(s.id).stream() ? h(Button, { class: "m-bs-share", size: "sm", icon: monitor, onClick: () => { void share(s); } }, () => L().share ?? t`Share`) : null),
      () => (st()?.getAudioTracks().length ? h(IconButton, { class: "m-bs-mute", size: "sm", icon: micIcon, pressed: isMuted, label: `${L().mute ?? t`Mute`}: ${s.name}`,
        onClick: () => { const n = new Set(muted()); if (n.has(s.id)) n.delete(s.id); else n.add(s.id); muted.set(n); } }) : null));
  }));

  const overlaysTab = (): Element => h("div", { class: "m-bs-form" },
    h(Toggle, { class: "m-bs-lower-on", value: liveValue(lowerOn), onChange: (v: boolean | null) => lowerOn.set(!!v) }, () => L().lowerThird ?? t`Lower third`),
    h(TextInput, { class: "m-bs-lower-name", "aria-label": L().name ?? t`Name`, placeholder: L().name ?? t`Name`, value: liveValue(() => lower().name), onInput: (v: string) => lower.set({ ...lower.peek(), name: v }) }),
    h(TextInput, { class: "m-bs-lower-title", "aria-label": L().title ?? t`Title`, placeholder: L().title ?? t`Title`, value: liveValue(() => lower().title ?? ""), onInput: (v: string) => lower.set({ ...lower.peek(), title: v }) }),
    props.logo ? h(Toggle, { class: "m-bs-logo-on", value: liveValue(logoOn), onChange: (v: boolean | null) => logoOn.set(!!v) }, () => L().logo ?? t`Logo`) : null,
    h(Toggle, { class: "m-bs-ticker-on", value: liveValue(tickerOn), onChange: (v: boolean | null) => tickerOn.set(!!v) }, () => L().ticker ?? t`Ticker`),
    h(TextInput, { class: "m-bs-ticker-text", "aria-label": L().tickerText ?? t`Ticker text`, placeholder: L().tickerText ?? t`Ticker text`, value: liveValue(tickerText), onInput: (v: string) => tickerText.set(v) }));

  const guestsTab = (): Element => h("ul", { class: "m-bs-list" }, () => {
    const gs = guests();
    if (!gs.length) return h("li", { class: "m-bs-empty" }, () => L().noGuests ?? t`No guests yet. Guests join with your room.`);
    return gs.map((g) => h("li", { class: "m-bs-row" }, h(StatusDot, { tone: g.state === "connected" ? "success" : g.state === "lost" ? "danger" : "warn", label: g.state }),
      h("span", { class: "m-bs-row-name" }, g.name || g.id),
      h(IconButton, { class: "m-bs-kick", size: "sm", icon: xIcon, label: `${L().kick ?? t`Remove`}: ${g.name || g.id}`, onClick: () => room?.kick(g.id) })));
  });

  const outputTab = (): Element => h("div", { class: "m-bs-form" },
    h("p", { class: "m-bs-sub" }, () => L().destinations ?? t`Destinations`),
    () => (dests().length ? h("ul", { class: "m-bs-list" }, dests().map((d) => h("li", { class: "m-bs-row" },
      h(Toggle, { class: "m-bs-dest", value: liveValue(() => !!dests().find((x) => x.id === d.id)?.on), disabled: liveValue(() => !!liveStop()),
        onChange: (v: boolean | null) => dests.set(dests.peek().map((x) => (x.id === d.id ? { ...x, on: !!v } : x))) }, d.name),
      d.url ? h("span", { class: "m-bs-url" }, d.url) : null)))
      : h("p", { class: "m-bs-empty" }, () => L().noDestinations ?? t`Add destinations to send the program to several places at once.`)));

  const tabs = (): { id: string; label: string; content: () => unknown }[] => {
    const want = props.panel === false ? [] : Array.isArray(props.panel) ? props.panel : ["sources", "overlays", "guests", "prompter", "output"];
    const all = [
      { id: "sources", label: L().sources ?? t`Sources`, content: sourcesTab },
      { id: "overlays", label: L().overlays ?? t`Overlays`, content: overlaysTab },
      ...(props.room ? [{ id: "guests", label: L().guests ?? t`Guests`, content: guestsTab }] : []),
      ...(val(props.script) ? [{ id: "prompter", label: L().prompter ?? t`Prompter`, content: () => h(Teleprompter, { class: "m-bs-prompter", text: () => val(props.script) ?? "", size: 1.5, motion: props.motion }) }] : []),
      ...(props.onGoLive || props.destinations?.length ? [{ id: "output", label: L().output ?? t`Output`, content: outputTab }] : []),
    ];
    return all.filter((x) => want.includes(x.id as never));
  };
  const tab = signal("sources");

  const startPart = (): unknown => {
    if (started()) return null;
    const p = problem();
    return h("div", { class: cx("m-bs-start", p && "is-off"), role: p ? "alert" : null, ref: pop },
      h("p", { class: "m-bs-start-title" }, p ? statusMessage(p.status, p.what) : L().startTitle ?? t`Your studio is ready`),
      p ? null : h("p", { class: "m-bs-start-hint" }, () => L().startHint ?? t`The camera and microphone turn on only when you press Start.`),
      h("div", { class: "m-bs-start-actions" },
        h(Button, { class: "m-bs-go", variant: "primary", size: "lg", icon: videoIcon, onClick: () => { void start(); } }, () => L().start ?? t`Start studio`),
        h(Button, { class: "m-bs-demo", size: "lg", variant: p ? "primary" : "ghost", icon: sparkles, onClick: () => { void useDemo(); } }, () => L().useDemo ?? t`Use demo`)));
  };

  return h("section", {
    class: () => cx("m-bs", started() && "is-started", !!liveStop() && "is-live", !!rec() && "is-recording", props.previewMonitor === false && "is-single", props.panel === false && "is-bare", val(props.class)),
    "aria-label": () => L().region ?? t`Broadcast studio`, tabindex: -1, onKeyDown: key,
    ref: (x: HTMLElement) => {
      root = x;
      whenVisible(x, (v) => onScreen.set(v));
      tick.watch(x);
      queueMicrotask(() => { rtl.set(getComputedStyle(x).direction === "rtl"); const a = getComputedStyle(x).getPropertyValue("--m-bs-accent-color").trim(); if (a) accent.set(a); });
    },
  },
  header(),
  h("div", { class: "m-bs-body" },
    h("div", { class: "m-bs-main" },
      h("div", { class: "m-bs-monitors" }, props.previewMonitor === false ? null : monitorPart("preview"), monitorPart("program"), startPart),
      scenesPart()),
    props.panel === false ? null : h("aside", { class: "m-bs-panel" }, h(Tabs, { class: "m-bs-tabs", label: L().region ?? t`Broadcast studio`, value: tab, onChange: (id: string) => tab.set(id), tabs }))),
  h("p", { class: "m-sr-only", "aria-live": "polite" }, said));
}

const recordIcon = defineIcon("record", ["o:12,12,7"]);
const takeIcon = defineIcon("take", ["M5 12h12", "m13 6 6 6-6 6"]);
export type { ReplayClip };
