// FlashReport (march/library): checks a video or a canvas animation for flashes that can cause seizures (WCAG 2.3.1 /
// 2.3.2, march/media-tools/flash) and stands in front of it until the viewer chooses. A risk strip fills in green /
// amber / red while the analysis sweeps through the clip; the peak flashes per second and where they are; a live
// meter while it plays; a warning card that explains the risk and offers "Play anyway" or "Show safe version" (slower,
// lower contrast). `warnBeforePlay` gates any media element (`media`), also one placed elsewhere on the page.
import "./flash-report.css";
import { signal, effect, untrack, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages, locale } from "../../../core/i18n.ts";
import { cx, val, setStyle, on, type ClassProp } from "../../../core/util.ts";
import { live } from "../../../forms/util.ts";
import { formatDuration } from "../../../ui/format.ts";
import { whenVisible } from "../../../ui/observe.ts";
import { still } from "../../../motion/engine/parts.ts";
import { play, type Played } from "../../../motion/play.ts";
import { onFrame } from "../../../motion/engine/clock.ts";
import { Alert } from "../../feedback/alert/index.ts";
import { Badge } from "../../data/badge/index.ts";
import { Button } from "../../actions/button/index.ts";
import { Progress } from "../../feedback/progress/index.ts";
import {
  analyzeFlashes, flashMeter, safeAlternative, type FlashReport as Report, type FlashState, type FlashLevel, type FlashMeter, type Pixels,
} from "../../../media-tools/flash.ts";
import { readCanvas, grab, fitSize } from "../../../media-tools/frame-grab.ts";
import tr from "./tr.ts";

messages("tr", tr);

export type FlashChoice = "play" | "safe";
/** Moves the analysis sweep from one position to another (0–100 along the strip). */
export type SweepMotion = (el: Element, from: number, to: number, rtl: boolean) => Played | { cancel(): void } | void;

export interface FlashReportLabels {
  title?: string; checking?: string; safe?: string; caution?: string; danger?: string; explain?: string; playAnyway?: string;
  safeVersion?: string; check?: string; strip?: string; live?: string; peak?: string; perSecond?: string; failed?: string;
}

export interface FlashReportProps {
  /** A video to check and play (URL: same origin, data: or blob:; or a Blob). @tr Denetlenip oynatılacak video (URL: aynı köken, data: ya da blob:; ya da Blob). */
  src?: string | Blob | undefined;
  /** A media element to check and gate; one not on the page yet is shown inside, one on the page stays where it is. @tr Denetlenecek ve önüne geçilecek medya öğesi; sayfada olmayan içeride gösterilir, sayfadaki yerinde kalır. */
  media?: HTMLVideoElement | undefined;
  /** Frames of a canvas animation to check (ImageData of one size), `fps` apart. @tr Denetlenecek tuval animasyonu kareleri (tek boyutta ImageData), `fps` aralıklı. */
  frames?: readonly (ImageData | Pixels)[] | undefined;
  /** A canvas animation measured live (the meter reads it every frame while it is visible). @tr Canlı ölçülen tuval animasyonu (görünürken gösterge her karede okur). */
  canvas?: HTMLCanvasElement | undefined;
  /** Frames per second analysed (default 30). @tr Saniyede incelenen kare (varsayılan 30). */
  fps?: number | undefined;
  /** Width frames are analysed at, px (default 160). @tr Karelerin incelendiği genişlik, px (varsayılan 160). */
  size?: number | undefined;
  /** Start the analysis at once (default true); false shows a "Check for flashes" button. @tr İncelemeyi hemen başlat (varsayılan true); false "Yanıp sönmeyi denetle" düğmesini gösterir. */
  auto?: boolean | undefined;
  /** Stop playback and warn first when the clip is risky (default true). @tr Klip riskliyse oynatmayı durdurup önce uyar (varsayılan true). */
  warnBeforePlay?: boolean | undefined;
  /** While it plays, pause and warn when the live meter finds a danger (default false). @tr Oynarken canlı gösterge tehlike bulursa duraklat ve uyar (varsayılan false). */
  pauseOnDanger?: boolean | undefined;
  /** The live meter while playing (default true). @tr Oynarken canlı gösterge (varsayılan true). */
  live?: boolean | undefined;
  /** The risk strip (default true). @tr Risk şeridi (varsayılan true). */
  timeline?: boolean | undefined;
  /** The warning card: true (default), false, or your own `(report, choose) => node`. @tr Uyarı kartı: true (varsayılan), false ya da kendi `(report, choose) => node` çiziminiz. */
  card?: boolean | ((report: Report | null, choose: (c: FlashChoice) => void) => unknown) | undefined;
  /** The improvement hints under the warning (default true). @tr Uyarının altındaki iyileştirme önerileri (varsayılan true). */
  hints?: boolean | undefined;
  /** Motion: `false` stops the sweep's glide (reduced motion does too). @tr Hareket: `false` taramanın kaymasını durdurur (azaltılmış hareket de). */
  motion?: boolean | "none" | undefined;
  /** The sweep's glide: your own `(el, from, to, rtl) => …`, or `false` to jump. @tr Taramanın kayması: kendi `(el, from, to, rtl) => …` fonksiyonunuz ya da atlaması için `false`. */
  sweepMotion?: SweepMotion | false | undefined;
  /** Own texts; each falls back to the built-in one. @tr Kendi metinleriniz; her biri yerleşik olana döner. */
  labels?: FlashReportLabels | undefined;
  /** Called with the report when the analysis ends. @tr İnceleme bitince raporla çağrılır. */
  onReport?: ((report: Report) => void) | undefined;
  /** Called when the viewer chooses on the warning card. @tr İzleyici uyarı kartında seçim yapınca çağrılır. */
  onChoice?: ((choice: FlashChoice) => void) | undefined;
  /** Called with each live meter state while playing. @tr Oynarken her canlı gösterge durumuyla çağrılır. */
  onLive?: ((state: FlashState) => void) | undefined;
  /** Extra classes on the root. @tr Köke eklenen ek sınıflar. */
  class?: ClassProp;
}

const BUCKETS = 120;
const RANK: Record<FlashLevel, number> = { safe: 0, caution: 1, danger: 2 };
const fmt1 = (n: number): string => new Intl.NumberFormat(locale(), { maximumFractionDigits: 1 }).format(n);

/** `<FlashReport src={clip} />`: checks a clip for seizure-risk flashes and asks before playing a risky one. */
export function FlashReport(props: FlashReportProps): Element {
  const L = (): FlashReportLabels => props.labels ?? {};
  const report = signal<Report | null>(null);
  const busy = signal(false), failed = signal(false), progress = signal(0);
  const choice = signal<FlashChoice | null>(null);
  const asked = signal(false); // a play was stopped: the card asks
  const liveState = signal<FlashState | null>(null);
  const playing = signal(false);
  let ctrl: AbortController | null = null, ownUrl: string | null = null;

  // ------------------------------------------------------------------ the media: own video, or the one given
  const ownVideo = (): HTMLVideoElement | null => {
    const s = props.src;
    if (s == null || props.media) return null;
    if (ownUrl) URL.revokeObjectURL(ownUrl);
    ownUrl = s instanceof Blob ? URL.createObjectURL(s) : null;
    return h("video", { class: "m-fr-video", src: ownUrl ?? (s as string), preload: "metadata", playsinline: true, controls: true }) as HTMLVideoElement;
  };
  const target = signal<HTMLVideoElement | null>(null);
  effect(() => { const m = props.media ?? null; void props.src; target.set(m ?? untrack(ownVideo)); });
  onCleanup(() => { if (ownUrl) URL.revokeObjectURL(ownUrl); });

  const risky = (): boolean => { const r = report(); return r ? !r.safe : false; };
  const gated = (): boolean => props.warnBeforePlay !== false && choice() == null && (busy() || risky());
  const alt = (): ReturnType<typeof safeAlternative> | null => { const r = report(); return r ? safeAlternative(r) : null; };

  const choose = (c: FlashChoice): void => {
    choice.set(c);
    asked.set(false);
    const m = untrack(target);
    if (m) {
      const a = untrack(alt);
      if (c === "safe" && a) { m.playbackRate = a.playbackRate; m.defaultPlaybackRate = a.playbackRate; setStyle(m, { filter: a.filter === "none" ? null : a.filter }); }
      else { m.playbackRate = 1; m.defaultPlaybackRate = 1; setStyle(m, { filter: null }); }
      void m.play().catch(() => {});
    }
    props.onChoice?.(c);
  };

  // the gate: a play while gated is stopped and the card asks
  effect(() => {
    const m = target();
    if (!m) return;
    untrack(() => {
      const offs = [
        on(m, "play", () => {
          if (untrack(gated)) { m.pause(); asked.set(true); queueMicrotask(() => (root.querySelector(".m-fr-card button") as HTMLElement | null)?.focus()); return; }
          playing.set(true); startLive();
        }),
        on(m, "pause", () => { playing.set(false); stopLive(); }),
        on(m, "ended", () => { playing.set(false); stopLive(); }),
        on(m, "seeked", () => meter?.reset()),
        on(m, "timeupdate", () => placeHead(m)),
      ];
      onCleanup(() => { for (const off of offs) off(); stopLive(); });
    });
  });

  // ------------------------------------------------------------------ live meter (the engine's clock, essential: a safety monitor)
  let meter: FlashMeter | null = null, ctx: CanvasRenderingContext2D | null = null, stopFrame: (() => void) | null = null, lastT = -1;
  const measure = (src: HTMLVideoElement | HTMLCanvasElement, timeMs: number): void => {
    const w = src instanceof HTMLVideoElement ? src.videoWidth : src.width, hh = src instanceof HTMLVideoElement ? src.videoHeight : src.height;
    if (!w || !hh) return;
    const [fw, fh] = fitSize(w, hh, props.size ?? 160);
    if (!meter || !ctx || ctx.canvas.width !== fw || ctx.canvas.height !== fh) { meter = flashMeter({ width: fw, height: fh }); ctx = readCanvas(fw, fh); }
    const st = meter.push(grab(ctx, src), timeMs);
    liveState.set(st);
    props.onLive?.(st);
    if (st.risky && props.pauseOnDanger && src instanceof HTMLVideoElement && untrack(choice) !== "play") { src.pause(); asked.set(true); }
  };
  const startLive = (): void => {
    if (props.live === false || stopFrame) return;
    stopFrame = onFrame(() => {
      const m = untrack(target);
      if (!m || m.paused || m.readyState < 2) return;
      const ms = m.currentTime * 1000;
      if (ms === lastT) return;
      lastT = ms;
      measure(m, ms);
    }, { essential: true, phase: "read" });
  };
  const stopLive = (): void => { stopFrame?.(); stopFrame = null; };
  onCleanup(stopLive);
  // a canvas animation: measured every frame while it is visible
  effect(() => {
    const c = props.canvas;
    if (!c || props.live === false) return;
    untrack(() => {
      let off: (() => void) | null = null;
      const stopSeen = whenVisible(c, (seen) => {
        if (seen && !off) { meter = null; off = onFrame(() => measure(c, globalThis.performance.now()), { essential: true, phase: "read" }); }
        else if (!seen && off) { off(); off = null; }
      });
      onCleanup(() => { stopSeen(); off?.(); });
    });
  });

  // ------------------------------------------------------------------ analysis and the risk strip
  const cells = new Uint8Array(BUCKETS);
  const rects: SVGRectElement[] = [];
  const paint = (i: number, level: FlashLevel): void => {
    if (i < 0 || i >= BUCKETS || RANK[level] < cells[i]!) return;
    cells[i] = RANK[level];
    rects[i]?.setAttribute("class", `m-fr-cell m-fr-${level}`);
  };
  const clearStrip = (): void => { cells.fill(0); for (const r of rects) r.setAttribute("class", "m-fr-cell m-fr-pending"); };
  let sweepAt = 0, sweepPlay: { cancel(): void } | null = null, sweepEl: HTMLElement | null = null, headEl: HTMLElement | null = null;
  const rtlOf = (el: Element): boolean => globalThis.getComputedStyle?.(el).direction === "rtl";
  const glide: SweepMotion = (el, from, to, rtl) => play(el, [{ transform: `translateX(${rtl ? -from : from}%)` }, { transform: `translateX(${rtl ? -to : to}%)` }], { duration: 260, easing: "out" });
  const moveSweep = (to: number): void => {
    const el = sweepEl;
    if (!el || Math.abs(to - sweepAt) < 1 && to < 100) return;
    sweepPlay?.cancel();
    const rtl = rtlOf(el);
    const fn = props.sweepMotion === false || still(props.motion) ? null : props.sweepMotion ?? glide;
    const p = fn ? fn(el, sweepAt, to, rtl) : null;
    sweepPlay = p && typeof (p as { cancel?: unknown }).cancel === "function" ? (p as { cancel(): void }) : null;
    if (!fn) setStyle(el, { transform: `translateX(${rtl ? -to : to}%)` });
    sweepAt = to;
  };
  const placeHead = (m: HTMLVideoElement): void => {
    if (!headEl || !m.duration || !Number.isFinite(m.duration)) return;
    const p = (m.currentTime / m.duration) * 100;
    setStyle(headEl, { transform: `translateX(${rtlOf(headEl) ? -p : p}%)` });
  };

  const run = async (signal: AbortSignal): Promise<void> => {
    const m = untrack(target), frames = props.frames;
    const source = frames ?? (props.src instanceof Blob ? props.src : m ?? props.src);
    if (!source) return;
    busy.set(true); failed.set(false); progress.set(0); report.set(null); choice.set(null); clearStrip(); sweepAt = 0; moveSweep(0);
    try {
      const r = await analyzeFlashes(source, {
        fps: props.fps ?? 30, size: props.size ?? 160, signal,
        onProgress: (f, st) => { progress.set(f * 100); paint(Math.min(BUCKETS - 1, Math.floor(f * BUCKETS)), st.level); moveSweep(f * 100); },
      });
      if (signal.aborted) return;
      // the exact strip from the samples
      clearStrip();
      for (const s of r.samples) paint(Math.min(BUCKETS - 1, Math.floor((s.time / (r.duration || 1)) * BUCKETS)), s.level);
      for (const seg of r.segments) {
        const a = Math.floor((seg.start / (r.duration || 1)) * BUCKETS), b = Math.ceil((seg.end / (r.duration || 1)) * BUCKETS);
        for (let i = a; i < b; i++) paint(i, seg.level);
      }
      moveSweep(100);
      report.set(r);
      props.onReport?.(r);
    } catch (e) {
      if (!signal.aborted) { failed.set(true); globalThis.console?.warn?.(e); }
    } finally {
      if (!signal.aborted) busy.set(false);
    }
  };
  const start = (): void => { ctrl?.abort(); const c = (ctrl = new AbortController()); void run(c.signal); };
  effect(() => {
    void target(); void props.frames; void props.fps; void props.size;
    if (props.auto === false) return;
    untrack(start);
  });
  onCleanup(() => { ctrl?.abort(); sweepPlay?.cancel(); });

  // ------------------------------------------------------------------ parts
  const peakAt = (r: Report): number => { let best = r.samples[0]; for (const s of r.samples) if (best && Math.max(s.perSecond, s.redPerSecond) > Math.max(best.perSecond, best.redPerSecond)) best = s; return best?.time ?? 0; };
  const level = (): FlashLevel | null => { const r = report(); return r ? (r.safe ? (r.segments.length ? "caution" : "safe") : "danger") : null; };
  const statusText = (): string => {
    if (failed()) return L().failed ?? t`This clip could not be checked.`;
    if (busy()) return L().checking ?? t`Checking for flashes…`;
    const r = report(), lv = level();
    if (!r || !lv) return "";
    const peak = fmt1(Math.max(r.maxPerSecond, r.maxRedPerSecond));
    if (lv === "safe") return L().safe ?? t`No flash risk found`;
    if (lv === "caution") return L().caution ?? t`Caution: up to ${peak} flashes per second`;
    return L().danger ?? t`Flash risk: up to ${peak} flashes per second`;
  };
  const strip = (): unknown => props.timeline === false ? null : h("div", { class: "m-fr-strip" },
    h("svg", { class: "m-fr-cells", viewBox: `0 0 ${BUCKETS} 1`, preserveAspectRatio: "none", role: "img", "aria-label": () => `${L().strip ?? t`Flash risk over time`}: ${statusText()}` },
      ...Array.from({ length: BUCKETS }, (_, i) => h("rect", { x: i, y: 0, width: 1.04, height: 1, class: "m-fr-cell m-fr-pending", ref: (r: SVGRectElement) => (rects[i] = r) }))),
    h("span", { class: () => cx("m-fr-sweep", busy() && "is-on"), "aria-hidden": "true", ref: (el: HTMLElement) => (sweepEl = el) }),
    () => (target() ? h("span", { class: "m-fr-head", "aria-hidden": "true", ref: (el: HTMLElement) => (headEl = el) }) : null));
  const stats = (): Element => h("div", { class: "m-fr-stats" },
    h("span", { class: "m-fr-status", role: "status" },
      () => { const lv = level(); return lv ? h(Badge, { tone: lv === "safe" ? "success" : lv === "caution" ? "warn" : "danger", dot: true, pulse: lv === "danger" ? "ring" : undefined }, statusText) : h("span", { class: "m-fr-note" }, statusText); }),
    () => { const r = report(); if (!r || r.safe && !r.segments.length) return null; return h("span", { class: "m-fr-peak" }, `${L().peak ?? t`Peak`}: ${fmt1(Math.max(r.maxPerSecond, r.maxRedPerSecond))} ${L().perSecond ?? t`per second`} · ${formatDuration(peakAt(r) * 1000, { decimals: 1 })}`); },
    () => (busy() ? h(Progress, { class: "m-fr-progress", value: progress, size: "sm", label: L().checking ?? t`Checking for flashes…` }) : null),
    () => (props.auto === false && !busy() && !report() ? h(Button, { size: "sm", onClick: start }, () => L().check ?? t`Check for flashes`) : null),
    () => (props.live === false || !(playing() || props.canvas) ? null : liveMeter()));
  const liveMeter = (): Element => h("div", { class: "m-fr-live", role: "meter", "aria-label": () => L().live ?? t`Flashes per second now`, "aria-valuemin": "0", "aria-valuemax": "6",
    "aria-valuenow": () => String(liveState()?.perSecond ?? 0), "aria-valuetext": () => `${fmt1(Math.max(liveState()?.perSecond ?? 0, liveState()?.redPerSecond ?? 0))} ${L().perSecond ?? t`per second`}` },
  h("span", { class: "m-fr-live-label" }, () => L().live ?? t`Flashes per second now`),
  h("span", { class: "m-fr-live-track" }, h("span", {
    class: () => cx("m-fr-live-fill", `m-fr-${liveState()?.level ?? "safe"}`),
    ref: (el: HTMLElement) => effect(() => { const s = liveState(); const k = Math.min(1, Math.max(s?.perSecond ?? 0, s?.redPerSecond ?? 0) / 6); setStyle(el, { transform: `scaleX(${k})` }); }),
  })),
  h("b", { class: "m-fr-live-value" }, () => fmt1(Math.max(liveState()?.perSecond ?? 0, liveState()?.redPerSecond ?? 0))));

  const card = (): unknown => {
    if (props.card === false) return null;
    // asked: a play was stopped (gate or pauseOnDanger); otherwise a risky clip shows it at once while gated
    const show = choice() == null && (asked() || (gated() && risky()));
    if (!show) return null;
    if (typeof props.card === "function") return h("div", { class: "m-fr-card m-fr-own" }, props.card(untrack(report), choose));
    const r = report(), a = alt();
    const peak = r ? fmt1(Math.max(r.maxPerSecond, r.maxRedPerSecond)) : "";
    return h("div", { class: "m-fr-card" }, h(Alert, {
      tone: r ? "danger" : "warn", title: r ? L().title ?? t`This video flashes` : L().checking ?? t`Checking for flashes…`, actionPlacement: "below",
      body: [
        r ? h("p", null, L().explain ?? t`It flashes up to ${peak} times a second around ${formatDuration(peakAt(r) * 1000, { decimals: 1 })}. More than three flashes in one second can cause seizures in people with photosensitive epilepsy (WCAG 2.3.1).`)
          : h("p", null, t`It may flash. You can wait for the check or play it now.`),
        r && props.hints !== false && a?.hints.length ? h("ul", { class: "m-fr-hints" }, ...a.hints.map((x) => h("li", null, x.text))) : null,
      ],
      action: [
        r && h(Button, { size: "sm", variant: "primary", onClick: () => choose("safe") }, () => L().safeVersion ?? t`Show safe version`),
        h(Button, { size: "sm", variant: "secondary", onClick: () => choose("play") }, () => L().playAnyway ?? t`Play anyway`),
      ],
    }));
  };

  // the player box: own video, or the given element when it is not on the page yet; the card covers it
  const player = (): unknown => {
    const m = target();
    const placed = m && (!props.media || !untrack(() => m.isConnected) || m.parentElement?.classList.contains("m-fr-frame"));
    if (!placed) return card;
    return h("div", { class: () => cx("m-fr-player", gated() && "is-gated", choice() === "safe" && "is-safe") }, h("div", { class: "m-fr-frame" }, m), card);
  };

  const root = h("div", { class: () => cx("m-fr", level() && `m-fr-is-${level()}`, val(props.class)), role: "group", "aria-label": () => L().strip ?? t`Flash check` },
    player, strip, stats) as HTMLElement;
  return root;
}
