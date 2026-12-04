// VideoMonitor (march/video): the source / program monitor of a professional editor. Folder: src/components/video/video-monitor/.
//   <VideoMonitor src="/clip.mp4" bind:time={$t} bind:markIn={$in} bind:markOut={$out} onInsert={edit} />
//   <VideoMonitor mode="program" render={(t, canvas) => renderer.draw(t, canvas)} duration={60} fps={29.97} />
// A letterboxed picture (a <video> in source mode, your renderer drawing into a canvas in program mode), SMPTE timecode
// with a go-to field, a mark bar (in / out range, markers, the playhead), a glass transport with J-K-L, a shuttle and
// safe-area guides. Playback runs on the motion clock wherever a <video> cannot play by itself (program, reverse, fast).
//
// Pseudocode:
//   READ prop src|render, mode, fps, duration, markers, guides
//   STATE time, rate, marks
//   WRITE time, playing, markIn, markOut
//   TIMER frame (onFrame: program playback; reverse and fast source rates step the video)
//   ON key J|K|L, Arrows, Home|End, Space, I|O, , . ' ; =
//   LOCK IF readonly|disabled
//   OBSERVE size
//   COMPOSE TimeRuler, Toolbar, IconButton, Slider, TextInput, Chip, Badge
//   FORMAT time (SMPTE timecode, drop frame)
//   EMIT TimeChange, PlayChange, MarksChange, RateChange, Frame, Ready, Insert, Overwrite, Lift, Extract
//   ANIMATE (play: mark pulse, edit flash, rate badge, guides fade, playhead glide)
//   RESPECT reduced-motion / motion off
import "./video-monitor.css";
import { signal, computed, effect, untrack, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { cx, uid, val, clamp, setStyle, type ClassProp, type Handler } from "../../../core/util.ts";
import { locked, keepFocus } from "../../../ui/behave.ts";
import { glyph } from "../../../ui/util.ts";
import { hasPart } from "../../../ui/parts.ts";
import { observeSize } from "../../../ui/observe.ts";
import { labelWithKey } from "../../../ui/key-label.ts";
import { onFrame } from "../../../motion/engine/clock.ts";
import { still, motionPreset } from "../../../motion/engine/parts.ts";
import { play } from "../../../motion/play.ts";
import { defineIcon } from "../../../icons/svg.ts";
import { play as playIcon } from "../../../icons/glyphs/play.ts";
import { pause as pauseIcon } from "../../../icons/glyphs/pause.ts";
import { stepForward } from "../../../icons/glyphs/stepForward.ts";
import { repeat } from "../../../icons/glyphs/repeat.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { Chip } from "../../actions/chip/index.ts";
import { Badge } from "../../data/badge/index.ts";
import { TimeRuler } from "../../data/time-ruler/index.ts";
import { Toolbar } from "../../layout/stack/index.ts";
import { Slider } from "../../forms/slider/index.ts";
import { TextInput } from "../../forms/text-input/index.ts";
import { timecode, parseGoTo, jkl, shuttleRate, JKL_RATES, type ShuttleState } from "../../../video/pro/timecode.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** A marker on the mark bar: where (seconds), its colour (a CSS colour or token) and its name. */
export interface MonitorMarker { at: number; color?: string | undefined; label?: string | undefined }
export type MonitorGuide = "safe" | "thirds" | "center";
/** What an edit button or key sends: the marks (seconds, or null when not set) and the playhead. */
export interface MonitorEdit { in: number | null; out: number | null; time: number }
/** The marks (seconds, or null). */
export interface MonitorMarks { in: number | null; out: number | null }
/** A replaced animation: gets the element and what happened; returns anything (a Played to be awaited, or nothing). */
export type MonitorMotionFn = (el: HTMLElement, opts: { kind: string; show?: boolean | undefined; from?: number | undefined; to?: number | undefined }) => unknown;
/** The named animations: `false` turns one off, a function replaces it. */
export interface VideoMonitorMotion {
  mark?: false | MonitorMotionFn | undefined;
  flash?: false | MonitorMotionFn | undefined;
  badge?: false | MonitorMotionFn | undefined;
  guides?: false | MonitorMotionFn | undefined;
  head?: false | MonitorMotionFn | undefined;
}
/** What `onReady` hands over. */
export interface VideoMonitorApi {
  play(): void; pause(): void; toggle(): void;
  seek(t: number): void; step(n: number): void; setRate(r: number): void;
  markIn(t?: number): void; markOut(t?: number): void; clearMarks(): void;
  canvas(): HTMLCanvasElement | null; video(): HTMLVideoElement | null;
}
type TransportPart = "marks" | "goto" | "step" | "play" | "loop" | "edit";

export interface VideoMonitorProps {
  /** "source" (a clip, edits go in with insert / overwrite) or "program" (the sequence: lift / extract). Default "source", or "program" when only `render` is given. @tr "source" (bir klip; ekle / üzerine yaz) ya da "program" (sekans: kaldır / çıkar). Varsayılan "source"; yalnız `render` verilince "program". */
  mode?: "source" | "program" | undefined;
  /** Media URL shown with a <video> (source mode). @tr <video> ile gösterilen medya adresi (kaynak kipi). */
  src?: string | undefined;
  /** The <video> is muted (default true). @tr <video> sessizdir (varsayılan true). */
  muted?: boolean | undefined;
  /** Draws the frame of a time (seconds) into the canvas the monitor owns (program mode). @tr Bir zamanın (saniye) karesini monitörün tuvaline çizer (program kipi). */
  render?: ((time: number, canvas: HTMLCanvasElement) => void | Promise<void>) | undefined;
  /** Picture size: its aspect letterboxes the picture (default 1920 × 1080). @tr Resim boyutu: oranı resmi kutular (varsayılan 1920 × 1080). */
  width?: number | undefined;
  /** Picture height (default 1080). @tr Resim yüksekliği (varsayılan 1080). */
  height?: number | undefined;
  /** Frames per second (default 25; 29.97 and 59.94 use drop-frame timecode). @tr Saniyedeki kare (varsayılan 25; 29.97 ve 59.94 düşen kare zaman kodu kullanır). */
  fps?: number | undefined;
  /** Length in seconds (source mode: the media's own when not given). @tr Saniye cinsinden uzunluk (kaynak kipinde verilmezse medyanınki). */
  duration?: number | undefined;
  /** Playhead, seconds (frame-snapped); `bind:time`. @tr Oynatma kafası, saniye (kareye oturur); `bind:time`. */
  time?: number | undefined;
  /** Playing; `bind:playing`. @tr Oynuyor; `bind:playing`. */
  playing?: boolean | undefined;
  /** In mark, seconds or null; `bind:markIn`. @tr Giriş işareti, saniye ya da null; `bind:markIn`. */
  markIn?: number | null | undefined;
  /** Out mark, seconds or null; `bind:markOut`. @tr Çıkış işareti, saniye ya da null; `bind:markOut`. */
  markOut?: number | null | undefined;
  /** Loop between the marks (or the whole length) at start (default false). @tr Başlangıçta işaretler (ya da tüm uzunluk) arasında döngü (varsayılan false). */
  loop?: boolean | undefined;
  /** J / L rates (default 1, 2, 4, 8, 16). @tr J / L hızları (varsayılan 1, 2, 4, 8, 16). */
  rates?: readonly number[] | undefined;
  /** Markers drawn as ticks on the mark bar. @tr İşaret çubuğunda çentik olarak çizilen imler. */
  markers?: readonly MonitorMarker[] | undefined;
  /** Overlays: "safe" (action 93% / title 90%), "thirds", "center", several, or false (default). @tr Kaplamalar: "safe" (eylem %93 / başlık %90), "thirds", "center", birkaçı ya da false (varsayılan). */
  guides?: MonitorGuide | readonly MonitorGuide[] | false | undefined;
  /** The timecode display with the go-to field (default true). @tr Git alanıyla zaman kodu göstergesi (varsayılan true). */
  timecode?: boolean | undefined;
  /** The mark bar under the picture (default true). @tr Resmin altındaki işaret çubuğu (varsayılan true). */
  markBar?: boolean | undefined;
  /** The transport toolbar: true (default), false, or the groups to keep. @tr Taşıma araç çubuğu: true (varsayılan), false ya da tutulacak gruplar. */
  transport?: boolean | readonly TransportPart[] | undefined;
  /** The shuttle slider (default true). @tr Mekik kaydırıcısı (varsayılan true). */
  shuttle?: boolean | undefined;
  /** The rate badge shown while shuttling (default true). @tr Mekik sırasında görünen hız rozeti (varsayılan true). */
  rateBadge?: boolean | undefined;
  /** The mode chip: true (default), false, or your own node. @tr Kip çipi: true (varsayılan), false ya da kendi düğümün. */
  modeChip?: boolean | Node | undefined;
  /** Extra buttons at the toolbar's end (or false). @tr Araç çubuğunun sonundaki ek düğmeler (ya da false). */
  toolbarEnd?: unknown;
  /** Animations: `false` turns all off; each named one can be off or replaced. @tr Animasyonlar: `false` hepsini kapatır; her biri kapatılabilir ya da değiştirilebilir. */
  motion?: boolean | VideoMonitorMotion | undefined;
  /** Marks and edits cannot be changed (playback still works). @tr İşaretler ve kurgular değiştirilemez (oynatma çalışır). */
  readonly?: boolean | undefined;
  /** Fully disabled. @tr Tümüyle devre dışı. */
  disabled?: boolean | undefined;
  /**
   * Own texts: `monitor`, `source`, `program`, `timecode`, `goTo`, `goToHint`, `duration`, `markBar`, `playhead`,
   * `transport`, `markIn`, `markOut`, `goIn`, `goOut`, `stepBack`, `stepForward`, `play`, `pause`, `loop`, `insert`,
   * `overwrite`, `lift`, `extract`, `shuttle`, `rate(r)`.
   * @tr Kendi metinlerin: `monitor`, `source`, `program`, `timecode`, `goTo`, `goToHint`, `duration`, `markBar`, `playhead`, `transport`, `markIn`, `markOut`, `goIn`, `goOut`, `stepBack`, `stepForward`, `play`, `pause`, `loop`, `insert`, `overwrite`, `lift`, `extract`, `shuttle`, `rate(r)`.
   */
  labels?: {
    monitor?: string; source?: string; program?: string; timecode?: string; goTo?: string; goToHint?: string; duration?: string;
    markBar?: string; playhead?: string; transport?: string; markIn?: string; markOut?: string; goIn?: string; goOut?: string;
    stepBack?: string; stepForward?: string; play?: string; pause?: string; loop?: string; insert?: string; overwrite?: string;
    lift?: string; extract?: string; shuttle?: string; rate?: ((r: number) => string) | undefined;
  } | undefined;
  /** The time changed (seconds; `bind:time`). @tr Zaman değişti (saniye; `bind:time`). */
  onTimeChange?: Handler<[t: number]> | undefined;
  /** Playback started or stopped (`bind:playing`). @tr Oynatma başladı ya da durdu (`bind:playing`). */
  onPlayChange?: Handler<[playing: boolean]> | undefined;
  /** The in / out marks changed (`bind:markIn`, `bind:markOut`). @tr Giriş / çıkış işaretleri değişti. */
  onMarksChange?: Handler<[marks: MonitorMarks]> | undefined;
  /** The J-K-L or shuttle rate changed. @tr J-K-L ya da shuttle hızı değişti. */
  onRateChange?: Handler<[rate: number]> | undefined;
  /** Each drawn frame (seconds). @tr Çizilen her kare (saniye). */
  onFrame?: Handler<[t: number]> | undefined;
  /** Called once with the monitor's api (play, seek, step, marks, canvas, video). @tr Monitörün api'siyle bir kez çağrılır. */
  onReady?: Handler<[api: VideoMonitorApi]> | undefined;
  /** Insert (source mode): the marks and the time. @tr Ekle (kaynak kipi): işaretler ve zaman. */
  onInsert?: Handler<[edit: MonitorEdit]> | undefined;
  /** Overwrite (source mode): the marks and the time. @tr Üzerine yaz (kaynak kipi): işaretler ve zaman. */
  onOverwrite?: Handler<[edit: MonitorEdit]> | undefined;
  /** Lift (program mode): remove the marked range, leave a gap. @tr Kaldır (program kipi): işaretli aralığı boşluk bırakarak sil. */
  onLift?: Handler<[edit: MonitorEdit]> | undefined;
  /** Extract (program mode): remove the marked range and close the gap. @tr Çıkar (program kipi): işaretli aralığı sil, boşluğu kapat. */
  onExtract?: Handler<[edit: MonitorEdit]> | undefined;
  /** Extra classes on the root element. @tr Kök öğeye eklenen ek sınıflar. */
  class?: ClassProp;
}

// own glyphs of the editing buttons (24×24, stroke)
const I = {
  markIn: defineIcon("mark-in", ["M10 4H6v16h4", "m14 8 4 4-4 4"]),
  markOut: defineIcon("mark-out", ["M14 4h4v16h-4", "m10 8-4 4 4 4"]),
  goIn: defineIcon("go-in", ["M8 4H5v16h3", "M19 6l-8 6 8 6z"]),
  goOut: defineIcon("go-out", ["M16 4h3v16h-3", "M5 6l8 6-8 6z"]),
  stepBack: defineIcon("step-back", ["M19 5v14L9 12z", "M5 5v14"]),
  insert: defineIcon("insert", ["M3 13h5v7H3z", "M16 13h5v7h-5z", "M12 3v12", "m9 12 3 3 3-3"]),
  overwrite: defineIcon("overwrite", ["M3 13h18v7H3z", "M12 3v8", "m9 8 3 3 3-3"]),
  lift: defineIcon("lift", ["M3 14h6v6H3z", "M15 14h6v6h-6z", "M9 3h6v6H9z", "m10 13 2-2 2 2"]),
  extract: defineIcon("extract", ["M3 14h8v6H3z", "M13 14h8v6h-8z", "M9 3h6v6H9z", "m10 13 2-2 2 2"]),
};
const FRACTIONS: Record<string, string> = { "0.25": "¼", "0.5": "½", "0.75": "¾" };
/** A playback rate as a badge text: 2 → "2×", -4 → "−4×", 0.25 → "¼×". */
export const rateText = (r: number): string => {
  const a = Math.abs(r);
  return `${r < 0 ? "−" : ""}${FRACTIONS[String(a)] ?? (Number.isInteger(a) ? String(a) : a.toFixed(a < 10 ? 1 : 0))}×`;
};

/** Source / program monitor: `<VideoMonitor src="/a.mp4" bind:time={$t} />`, `<VideoMonitor mode="program" render={draw} duration={30} />`. */
export function VideoMonitor(props: VideoMonitorProps): Element {
  const id = uid("m-vm");
  const L = (): NonNullable<VideoMonitorProps["labels"]> => props.labels ?? {};
  const mode = (): "source" | "program" => props.mode ?? (props.render && !props.src ? "program" : "source");
  const fps = (): number => (props.fps && props.fps > 0 ? props.fps : 25);
  const ro = (): boolean => locked(props);
  const mediaDur = signal(0);
  const dur = computed(() => Math.max(0, props.duration ?? mediaDur()));
  const snap = (s: number): number => Math.round(s * fps()) / fps();
  const tc = (s: number): string => timecode(s, fps());

  // ------------------------------------------------------------------ state that follows its prop (bind:x writes back)
  const cur = signal(0);
  const inM = signal<number | null>(null);
  const outM = signal<number | null>(null);
  const rate = signal(0);
  const loop = signal(untrack(() => !!props.loop));
  let pos = 0; // unsnapped playhead (seconds) the clock advances

  let vid: HTMLVideoElement | null = null;
  let canvas: HTMLCanvasElement | null = null;
  let native = false;

  const setTime = (s: number, emit = true): void => {
    const v = clamp(snap(s), 0, Math.max(0, untrack(dur)));
    if (Math.abs(v - cur.peek()) < 1e-9) return;
    cur.set(v);
    if (!emit) return;
    (props as { setTime?: (v: number) => void }).setTime?.(v);
    props.onTimeChange?.(v);
  };
  const seek = (s: number): void => {
    pos = clamp(s, 0, untrack(dur));
    setTime(pos);
    if (vid) try { vid.currentTime = cur.peek(); } catch { /* not loaded yet */ }
  };
  const setMarks = (a: number | null, b: number | null): void => {
    if (a === inM.peek() && b === outM.peek()) return;
    inM.set(a); outM.set(b);
    const p = props as { setMarkIn?: (v: number | null) => void; setMarkOut?: (v: number | null) => void };
    p.setMarkIn?.(a); p.setMarkOut?.(b);
    props.onMarksChange?.({ in: a, out: b });
  };
  effect(() => { const v = props.time; if (v != null) untrack(() => { if (Math.abs(snap(v) - cur.peek()) > 1e-9) { pos = v; setTime(v, false); if (vid && !native) try { vid.currentTime = cur.peek(); } catch { /* */ } } }); });
  effect(() => { const a = props.markIn, b = props.markOut; untrack(() => { if (a !== undefined) inM.set(a); if (b !== undefined) outM.set(b); }); });

  // ------------------------------------------------------------------ playback (motion clock)
  let jk: ShuttleState = { rate: 0, k: false };
  let stopLoop: (() => void) | null = null;
  const span = (): [number, number] => {
    const a = inM.peek(), b = outM.peek(), d = untrack(dur);
    return loop.peek() && a != null && b != null && b > a ? [a, b] : [0, d];
  };
  const frameStep = (): void => {
    // a frame of the clock moved the playhead: show it (the video follows when it is not playing by itself)
    const before = cur.peek();
    setTime(pos);
    if (vid && !native && cur.peek() !== before) try { vid.currentTime = cur.peek(); } catch { /* */ }
  };
  const tick = (_now: number, dt: number): void => {
    const r = rate.peek();
    if (!r) return;
    if (native && vid) pos = vid.currentTime;
    else pos += (dt / 1000) * r;
    const [a, b] = span();
    if (r > 0 && pos >= b) {
      if (loop.peek()) { pos = a; if (native && vid) vid.currentTime = a; } else { pos = b; frameStep(); setRate(0); return; }
    } else if (r < 0 && pos <= a) {
      if (loop.peek()) pos = b; else { pos = a; frameStep(); setRate(0); return; }
    }
    frameStep();
  };
  const drive = (): void => {
    const r = rate.peek(), v = vid;
    native = !!v && mode() === "source" && r > 0 && r <= 2 && typeof v.play === "function";
    if (v) {
      if (native) { v.playbackRate = r; if (v.paused !== false) void Promise.resolve(v.play()).catch(() => {}); }
      else if (typeof v.pause === "function" && v.paused === false) v.pause();
    }
    if (r && !stopLoop) stopLoop = onFrame(tick);
    else if (!r && stopLoop) { stopLoop(); stopLoop = null; }
  };
  onCleanup(() => { stopLoop?.(); stopLoop = null; });
  function setRate(r: number, fromKeys = false): void {
    if (!fromKeys) jk = { rate: r, k: false };
    const prev = rate.peek();
    if (r === prev) return;
    if (r) {
      // forward from the end starts again (from the in mark when looping); looping keeps the playhead in the range
      const [a, b] = span(), c = cur.peek(), f = 1 / fps();
      if (r > 0 && (c >= b - f / 2 || (loop.peek() && c < a))) seek(a);
      else if (r < 0 && loop.peek() && (c <= a + f / 2 || c > b)) seek(b);
      else pos = c;
    }
    rate.set(r);
    drive();
    props.onRateChange?.(r);
    if (!prev !== !r) {
      (props as { setPlaying?: (v: boolean) => void }).setPlaying?.(!!r);
      props.onPlayChange?.(!!r);
    }
  }
  effect(() => { const p = props.playing; if (p !== undefined) untrack(() => { if (p && !rate.peek()) setRate(1); else if (!p && rate.peek()) setRate(0); }); });
  const toggle = (): void => setRate(rate.peek() ? 0 : 1);
  const step = (n: number): void => { setRate(0); seek(cur.peek() + n / fps()); };

  // ------------------------------------------------------------------ marks and edits
  const markIn = (s = cur.peek()): void => { if (ro()) return; const o = outM.peek(); setMarks(snap(s), o != null && o <= s ? null : o); pulse("in"); };
  const markOut = (s = cur.peek()): void => { if (ro()) return; const a = inM.peek(); setMarks(a != null && a >= s ? null : a, snap(s)); pulse("out"); };
  const clearMarks = (which: "in" | "out" | "both" = "both"): void => { if (!ro()) setMarks(which === "out" ? inM.peek() : null, which === "in" ? outM.peek() : null); };
  const edit = (kind: "insert" | "overwrite" | "lift" | "extract"): void => {
    if (ro()) return;
    if ((kind === "insert" || kind === "overwrite") !== (mode() === "source")) return;
    const e: MonitorEdit = { in: inM.peek(), out: outM.peek(), time: cur.peek() };
    ({ insert: props.onInsert, overwrite: props.onOverwrite, lift: props.onLift, extract: props.onExtract })[kind]?.(e);
    if (kind === "insert" || kind === "overwrite") fx("flash", flashEl, () => play(flashEl, { opacity: [0, 1, 0] }, { duration: 420, easing: "out" }), {});
  };

  // ------------------------------------------------------------------ motion (each named effect can be off or replaced)
  const fx = (name: keyof VideoMonitorMotion, el: HTMLElement | null | undefined, def: () => unknown, opts: Parameters<MonitorMotionFn>[1] | object): unknown => {
    if (!el || still(props.motion)) return null;
    const m = props.motion, own = m && typeof m === "object" ? m[name] : undefined;
    if (own === false) return null;
    return typeof own === "function" ? own(el, { kind: name, ...opts }) : def();
  };
  let rangeEl: HTMLElement | null = null;
  function pulse(which: "in" | "out"): void {
    fx("mark", rangeEl, () => play(rangeEl!, { transform: ["scaleY(2.4)", "scaleY(1)"], opacity: [0.5, 1] }, { duration: 360, easing: "expo" }), { edge: which });
  }

  // ------------------------------------------------------------------ picture (letterboxed), guides, flash, rate badge
  const W = (): number => props.width ?? 1920, H = (): number => props.height ?? 1080;
  const box = signal({ w: 0, h: 0 });
  const flashEl = h("div", { class: "m-vm-flash", "aria-hidden": "true" }) as HTMLElement;
  const guides = computed<MonitorGuide[]>(() => { const g = props.guides; return !g ? [] : typeof g === "string" ? [g] : [...g]; });
  const guideSvg = (): unknown => {
    const g = guides();
    if (!g.length) return null;
    const ar = W() / H();
    const el = h("svg", { xmlns: "http://www.w3.org/2000/svg", class: "m-vm-guides", viewBox: "0 0 100 100", preserveAspectRatio: "none", "aria-hidden": "true" },
      g.includes("safe") && [h("rect", { class: "m-vm-safe", x: "3.5", y: "3.5", width: "93", height: "93" }), h("rect", { class: "m-vm-safe is-title", x: "5", y: "5", width: "90", height: "90" })],
      g.includes("thirds") && h("path", { class: "m-vm-thirds", d: "M33.333 0V100M66.667 0V100M0 33.333H100M0 66.667H100" }),
      g.includes("center") && h("path", { class: "m-vm-center", d: `M${50 - 4 / ar} 50H${50 + 4 / ar}M50 46V54` })) as HTMLElement;
    queueMicrotask(() => fx("guides", el, () => play(el, { opacity: [0, 1] }, { duration: 240, easing: "out" }), {}));
    return el;
  };
  const picture = untrack(() => (mode() === "program"
    ? (canvas = h("canvas", { class: "m-vm-canvas" }) as HTMLCanvasElement)
    : (vid = h("video", {
      class: "m-vm-video", src: () => props.src ?? null, preload: "auto", playsinline: "", "aria-hidden": "true",
      onLoadedMetadata: () => { if (vid && Number.isFinite(vid.duration)) mediaDur.set(vid.duration); },
    }) as HTMLVideoElement)));
  if (vid) { const v: HTMLVideoElement = vid; effect(() => { v.muted = props.muted !== false; }); }
  const frame = h("div", { class: "m-vm-frame" }, picture, guideSvg, flashEl) as HTMLElement;
  const stage = h("div", { class: "m-vm-stage", style: () => ({ "--m-vm-ar": `${W()} / ${H()}` }) }, frame) as HTMLElement;
  observeSize(stage, ({ width, height }) => {
    const ar = W() / H();
    let w = width, hh = width / ar;
    if (height > 0 && hh > height) { hh = height; w = height * ar; }
    setStyle(frame, { width: `${Math.round(w)}px`, height: `${Math.round(hh)}px` });
    if (canvas) {
      const dpr = Math.min(globalThis.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.min(W(), Math.round(w * dpr)));
      canvas.height = Math.max(1, Math.min(H(), Math.round(hh * dpr)));
    }
    box.set({ w, h: hh });
  });

  // a draw at a time; an async renderer is not called again before it is done (the newest time waits)
  let drawing = false, wanted: number | null = null;
  const draw = (s: number): void => {
    if (!props.render || !canvas) { props.onFrame?.(s); return; }
    if (drawing) { wanted = s; return; }
    drawing = true;
    const done = (): void => {
      drawing = false;
      props.onFrame?.(s);
      if (wanted != null) { const w = wanted; wanted = null; if (w !== s) draw(w); }
    };
    let res: unknown;
    try { res = props.render(s, canvas); } catch (e) { globalThis.console?.error?.(e); }
    if (res && typeof (res as Promise<void>).then === "function") (res as Promise<void>).then(done, done); else done();
  };
  effect(() => { const s = cur(); box(); untrack(() => draw(s)); });

  const rateShown = computed(() => props.rateBadge !== false && rate() !== 0 && rate() !== 1);
  const badgeEl = h("span", { class: "m-vm-rate", "aria-live": "polite", hidden: true },
    h(Badge, { variant: "solid", tone: "info" }, () => (L().rate ?? rateText)(rate()))) as HTMLElement;
  let badgeOn = false;
  effect(() => {
    const on = rateShown();
    untrack(() => {
      if (on === badgeOn) return;
      badgeOn = on;
      const [hidden, shown] = motionPreset("pop", { scale: 0.6 }) as Keyframe[] as [Keyframe, Keyframe];
      if (on) { badgeEl.hidden = false; fx("badge", badgeEl, () => play(badgeEl, [hidden, shown], { duration: 220, easing: "back" }), { show: true }); return; }
      const p = fx("badge", badgeEl, () => play(badgeEl, [shown, hidden], { duration: 160, easing: "in" }), { show: false }) as { finished?: Promise<void> } | null;
      if (p?.finished) void p.finished.then(() => { if (!badgeOn) badgeEl.hidden = true; }); else badgeEl.hidden = true;
    });
  });

  // ------------------------------------------------------------------ timecode and go-to field
  const editing = signal(false);
  const goText = signal("");
  const goTo = (): void => {
    const f = parseGoTo(goText.peek(), fps(), Math.round(cur.peek() * fps()));
    if (f != null) { setRate(0); seek(f / fps()); }
    editing.set(false);
    root.focus({ preventScroll: true });
  };
  const openGoTo = (): void => { if (props.timecode === false) return; goText.set(""); editing.set(true); };
  const markedDur = (): string | null => { const a = inM(), b = outM(); return a != null && b != null && b > a ? tc(b - a) : null; };
  const timecodePart = props.timecode === false ? null : h("div", { class: "m-vm-tc" },
    () => (editing()
      ? h(TextInput, {
        class: "m-vm-goto", value: goText, "aria-label": L().goTo ?? t`Go to timecode`, placeholder: L().goToHint ?? t`+10, -1:00, 1234, 1.5s`, autocomplete: "off", spellcheck: "false",
        onChange: (v: string) => goText.set(v),
        ref: (el: HTMLInputElement) => queueMicrotask(() => el.focus()),
        onKeyDown: (e: KeyboardEvent) => { e.stopPropagation(); if (e.key === "Enter") { e.preventDefault(); goTo(); } else if (e.key === "Escape") { e.preventDefault(); editing.set(false); root.focus({ preventScroll: true }); } },
        onBlur: () => editing.set(false),
      })
      : h("button", { type: "button", class: "m-vm-time", title: labelWithKey(L().timecode ?? t`Go to timecode`, "="), "aria-label": () => `${L().timecode ?? t`Go to timecode`}: ${tc(cur())}`, "aria-keyshortcuts": "=", onClick: openGoTo }, () => tc(cur()))),
    () => { const d = markedDur(); return d ? h("span", { class: "m-vm-dur", title: L().duration ?? t`In to out` }, h("span", { class: "m-vm-dur-k" }, L().duration ?? t`In to out`), d) : null; });

  // ------------------------------------------------------------------ mark bar (TimeRuler gives the playhead slider and the drag)
  let jump = false;
  const headGlide = (from: number, to: number): void => {
    const head = bar?.querySelector<HTMLElement>(".m-vm-head"), w = bar?.getBoundingClientRect().width ?? 0, d = untrack(dur);
    if (!head || !d || Math.abs(from - to) / d < 0.02) return;
    const dx = ((from - to) / d) * w;
    fx("head", head, () => play(head, { transform: [`translateX(${dx}px)`, "translateX(0)"] }, { duration: 260, easing: "expo" }), { from, to });
  };
  const pct = (s: number): string => { const d = dur(); return `${d > 0 ? clamp((s / d) * 100, 0, 100) : 0}%`; };
  const bar = props.markBar === false ? null : h("div", { class: "m-vm-bar", dir: "ltr" },
    h("div", { class: "m-vm-track", "aria-hidden": "true" },
      (rangeEl = h("div", {
        class: () => cx("m-vm-range", inM() == null && "is-open-start", outM() == null && "is-open-end"), hidden: () => inM() == null && outM() == null,
        style: () => ({ "--m-vm-a": pct(inM() ?? 0), "--m-vm-b": pct(outM() ?? dur()) }),
      }) as HTMLElement),
      () => (props.markers ?? []).map((m) => h("span", { class: "m-vm-marker", title: m.label ?? null, style: { "--m-vm-at": pct(m.at), ...(m.color ? { "--m-vm-mc": m.color } : {}) } }))),
    h(TimeRuler, {
      class: "m-vm-ruler", headClass: "m-vm-head", duration: () => dur() * 1000, value: () => cur() * 1000, keyStep: 1000 / fps(), ticks: () => [],
      valueText: (ms: number) => tc(ms / 1000), labels: { ruler: L().markBar ?? t`Marks`, playhead: L().playhead ?? t`Playhead` },
      onSeekStart: () => { setRate(0); jump = true; },
      onSeek: (ms: number) => { const from = cur.peek(); seek(ms / 1000); if (jump) { jump = false; headGlide(from, cur.peek()); } },
    })) as HTMLElement | null;

  // ------------------------------------------------------------------ transport
  const part = (k: TransportPart): boolean => hasPart(props.transport, k);
  const btn = (icon: Parameters<typeof glyph>[0], label: () => string, key: string | null, onClick: () => void, extra: Record<string, unknown> = {}): Element =>
    h(IconButton, { icon: glyph(icon), label, title: () => labelWithKey(label(), key), "aria-keyshortcuts": key, size: "sm", inverse: true, onMouseDown: keepFocus, onClick, ...extra }) as Element;
  const src = mode() === "source";
  const shuttlePos = signal(0);
  const maxRate = (): number => { const r = props.rates ?? JKL_RATES; return r[r.length - 1] ?? 16; };
  const shuttle = props.shuttle === false ? null : h(Slider, {
    class: "m-vm-shuttle", min: -1, max: 1, step: 0.01, value: shuttlePos, showValue: false, "aria-label": L().shuttle ?? t`Shuttle`,
    valueText: () => (L().rate ?? rateText)(rate()),
    onChange: (v: number) => { shuttlePos.set(v); setRate(shuttleRate(v, maxRate())); },
    onCommit: () => { shuttlePos.set(0); setRate(0); },
  });
  const transport = props.transport === false ? null : h(Toolbar, { class: "m-vm-transport", label: () => L().transport ?? t`Transport`, end: props.toolbarEnd === false ? undefined : props.toolbarEnd },
    part("marks") && [
      btn(I.markIn, () => L().markIn ?? t`Mark in`, "I", () => markIn(), { class: "m-vm-mark-in", disabled: ro }),
      btn(I.markOut, () => L().markOut ?? t`Mark out`, "O", () => markOut(), { class: "m-vm-mark-out", disabled: ro })],
    part("goto") && btn(I.goIn, () => L().goIn ?? t`Go to in`, "Shift+I", () => seek(inM.peek() ?? 0), { class: "m-vm-go-in" }),
    part("step") && btn(I.stepBack, () => L().stepBack ?? t`Previous frame`, "ArrowLeft", () => step(-1), { class: "m-vm-back" }),
    part("play") && h(IconButton, {
      class: "m-vm-play", variant: "solid", shape: "round", inverse: true, "aria-keyshortcuts": "Space", onMouseDown: keepFocus, onClick: toggle,
      label: () => (rate() ? L().pause ?? t`Pause` : L().play ?? t`Play`), icon: () => glyph(rate() ? pauseIcon : playIcon),
    }),
    part("step") && btn(stepForward, () => L().stepForward ?? t`Next frame`, "ArrowRight", () => step(1), { class: "m-vm-fwd" }),
    part("goto") && btn(I.goOut, () => L().goOut ?? t`Go to out`, "Shift+O", () => seek(outM.peek() ?? untrack(dur)), { class: "m-vm-go-out" }),
    part("loop") && btn(repeat, () => L().loop ?? t`Loop`, null, () => loop.set(!loop.peek()), { class: "m-vm-loop", pressed: loop }),
    shuttle,
    part("edit") && (src
      ? [btn(I.insert, () => L().insert ?? t`Insert`, ",", () => edit("insert"), { class: "m-vm-insert", disabled: ro }),
        btn(I.overwrite, () => L().overwrite ?? t`Overwrite`, ".", () => edit("overwrite"), { class: "m-vm-overwrite", disabled: ro })]
      : [btn(I.lift, () => L().lift ?? t`Lift`, ";", () => edit("lift"), { class: "m-vm-lift", disabled: ro }),
        btn(I.extract, () => L().extract ?? t`Extract`, "'", () => edit("extract"), { class: "m-vm-extract", disabled: ro })]));

  const chip = props.modeChip === false ? null : props.modeChip && props.modeChip !== true ? props.modeChip
    : h(Chip, { size: "sm", tone: "neutral", class: "m-vm-mode" }, () => (mode() === "program" ? L().program ?? t`Program` : L().source ?? t`Source`));

  // ------------------------------------------------------------------ keyboard
  const typing = (e: KeyboardEvent): boolean => !!(e.target as Element | null)?.closest?.("input, textarea, select, [contenteditable]");
  const onKeyDown = (e: KeyboardEvent): void => {
    if (e.defaultPrevented || typing(e) || e.ctrlKey || e.metaKey || props.disabled) return;
    const k = e.altKey && /^Key[A-Z]$/.test(e.code ?? "") ? e.code.slice(3).toLowerCase() : e.key.length === 1 ? e.key.toLowerCase() : e.key;
    const hit = (fn: () => void): void => { e.preventDefault(); fn(); };
    if (k === "j" || k === "k" || k === "l") { e.preventDefault(); if (!e.repeat) { jk = jkl(jk, k, true, props.rates ?? JKL_RATES); setRate(jk.rate, true); } return; }
    if (e.altKey) {
      if (k === "i") hit(() => clearMarks("in")); else if (k === "o") hit(() => clearMarks("out")); else if (k === "x") hit(() => clearMarks());
      return;
    }
    switch (k) {
      case "ArrowLeft": case "ArrowRight": return hit(() => step((k === "ArrowLeft" ? -1 : 1) * (e.shiftKey ? 10 : 1)));
      case "Home": return hit(() => { setRate(0); seek(0); });
      case "End": return hit(() => { setRate(0); seek(untrack(dur)); });
      case " ": if ((e.target as Element).closest("button, [role=slider]")) return; return hit(toggle);
      case "i": return hit(() => (e.shiftKey ? seek(inM.peek() ?? 0) : markIn()));
      case "o": return hit(() => (e.shiftKey ? seek(outM.peek() ?? untrack(dur)) : markOut()));
      case ",": return hit(() => edit("insert"));
      case ".": return hit(() => edit("overwrite"));
      case "'": return hit(() => edit("extract"));
      case ";": return hit(() => edit("lift"));
      case "=": if (props.timecode === false) return; return hit(openGoTo);
    }
  };
  const onKeyUp = (e: KeyboardEvent): void => {
    if (typing(e)) return;
    const k = e.key.toLowerCase();
    if (k === "j" || k === "k" || k === "l") { jk = jkl(jk, k, false, props.rates ?? JKL_RATES); setRate(jk.rate, true); }
  };

  const root = h("div", {
    class: () => cx("m-vm", `m-vm-${mode()}`, rate() !== 0 && "is-playing", ro() && "is-readonly", props.disabled && "is-disabled", val(props.class)), id,
    role: "group", tabindex: "0", "aria-label": () => L().monitor ?? (mode() === "program" ? L().program ?? t`Program` : L().source ?? t`Source`),
    "aria-keyshortcuts": "J K L Space I O", onKeyDown, onKeyUp,
  },
  (chip || timecodePart) && h("div", { class: "m-vm-head-row" }, chip, timecodePart),
  h("div", { class: "m-vm-screen" }, stage, badgeEl),
  bar,
  transport) as HTMLElement;

  const api: VideoMonitorApi = {
    play: () => setRate(1), pause: () => setRate(0), toggle, seek: (s) => seek(s), step, setRate: (r) => setRate(r),
    markIn: (s) => markIn(s), markOut: (s) => markOut(s), clearMarks: () => clearMarks(), canvas: () => canvas, video: () => vid,
  };
  if (props.onReady) queueMicrotask(() => props.onReady?.(api));
  return root;
}
