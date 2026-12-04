// QualityCompare (march/library): is the copy as good as the original? Two sources A / B (images, videos or sounds),
// scored with march/media-tools/quality and shown four ways: a split slider (BeforeAfter), side by side, a heat map of
// where they differ (SSIM per window) and a flicker that swaps them in place. Scores: PSNR / SSIM (audio: SNR and
// spectral distance) with a verdict chip and a meter whose needle glides in; videos get an SSIM-per-frame line and a
// jump to the worst frame; a banner says "Same quality, 40% smaller" when B is the smaller file. Sounds get A / B
// buttons that switch at the same moment and play both at the same loudness.
import "./quality-compare.css";
import { signal, effect, untrack, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages, locale } from "../../../core/i18n.ts";
import { cx, val, setStyle, later, on, type ClassProp } from "../../../core/util.ts";
import { live } from "../../../forms/util.ts";
import { isActivateKey } from "../../../ui/behave.ts";
import { formatDuration } from "../../../ui/format.ts";
import { applyPipe } from "../../../core/pipes.ts";
import { still } from "../../../motion/engine/parts.ts";
import { play } from "../../../motion/play.ts";
import { BeforeAfter } from "../../landing/before-after/index.ts";
import { Segmented } from "../../forms/segmented/index.ts";
import { Picture } from "../../media/picture/index.ts";
import { Badge } from "../../data/badge/index.ts";
import { Sparkline } from "../../data/sparkline/index.ts";
import { Button } from "../../actions/button/index.ts";
import { Alert } from "../../feedback/alert/index.ts";
import { Progress } from "../../feedback/progress/index.ts";
import { mediaKind } from "../../media/media/kind.ts";
import { play as playIcon } from "../../../icons/glyphs/play.ts";
import { pause as pauseIcon } from "../../../icons/glyphs/pause.ts";
import {
  psnr, ssim as ssimOf, ssimMap, ssimHeat, verdict as verdictOf, suggestion as suggestionOf, compareVideos, compareAudio,
  VERDICT_THRESHOLDS, type Verdict, type Suggestion, type FrameScore, type SsimMap,
} from "../../../media-tools/quality.ts";
import { readCanvas, grab, fitSize } from "../../../media-tools/frame-grab.ts";
import tr from "./tr.ts";

messages("tr", tr);

export type CompareSource = string | Blob;
export type CompareKind = "image" | "video" | "audio";
export type CompareView = "split" | "side" | "diff" | "flicker";

/** What the comparison found. */
export interface QualityResult {
  kind: CompareKind;
  /** Images and video: PSNR (dB) and SSIM (0–1). */
  psnr?: number | undefined;
  ssim?: number | undefined;
  /** Audio: SNR and spectral distance (dB), the shift of B (ms) and the level-matched volumes. */
  snr?: number | undefined;
  spectral?: number | undefined;
  lagMs?: number | undefined;
  levels?: { a: number; b: number } | undefined;
  /** Video: each sampled frame and the time of the worst one (s). */
  perFrame?: FrameScore[] | undefined;
  worst?: number | undefined;
  verdict: Verdict;
  /** File sizes in bytes (when known) and the advice drawn from them. */
  sizeA?: number | undefined;
  sizeB?: number | undefined;
  suggestion?: Suggestion | null | undefined;
}

/** Plays the meter's needle from one position to another (0–100, along the writing direction). */
export type NeedleMotion = (el: Element, from: number, to: number, rtl: boolean) => unknown;

export interface QualityCompareLabels {
  a?: string; b?: string; views?: string; split?: string; side?: string; diff?: string; flicker?: string;
  swap?: string; scores?: string; meter?: string; analyzing?: string; failed?: string; chart?: string; worst?: string;
  play?: string; pause?: string; listen?: string; diffLegend?: string;
  verdicts?: Partial<Record<Verdict, string>>;
}

export interface QualityCompareProps {
  /** The original: a URL (same origin, data: or blob:) or a Blob / File. @tr Özgün: bir URL (aynı köken, data: ya da blob:) ya da Blob / File. */
  a: CompareSource;
  /** The copy to judge (compressed, converted…), same kinds as `a`. @tr Değerlendirilecek kopya (sıkıştırılmış, dönüştürülmüş…), `a` ile aynı türden. */
  b: CompareSource;
  /** What they are: "auto" (default: from the Blob type or the URL's extension), "image", "video" or "audio". @tr Ne oldukları: "auto" (varsayılan: Blob türünden ya da URL uzantısından), "image", "video" ya da "audio". */
  kind?: "auto" | CompareKind | undefined;
  /** File size of A in bytes (default: the Blob's size, or the downloaded size). @tr A'nın bayt cinsinden dosya boyutu (varsayılan: Blob'un boyutu ya da indirilen boyut). */
  sizeA?: number | undefined;
  /** File size of B in bytes. @tr B'nin bayt cinsinden dosya boyutu. */
  sizeB?: number | undefined;
  /** The view shown (default "split"; with bind:view it follows). @tr Gösterilen görünüm (varsayılan "split"; bind:view ile izler). */
  view?: CompareView | (() => CompareView) | undefined;
  /** Called when the person picks another view. @tr Kişi başka bir görünüm seçince çağrılır. */
  onViewChange?: ((view: CompareView) => void) | undefined;
  /** Written by `bind:view`. @tr `bind:view` tarafından yazılır. */
  setView?: ((view: CompareView) => void) | undefined;
  /** Views offered (default all four: split, side, diff, flicker); `false` hides the switch. @tr Sunulan görünümler (varsayılan dördü: split, side, diff, flicker); `false` seçiciyi gizler. */
  views?: readonly CompareView[] | false | undefined;
  /** The score panel: verdict chip, numbers and meter (default true). @tr Puan paneli: karar etiketi, sayılar ve gösterge (varsayılan true). */
  scores?: boolean | undefined;
  /** The meter under the scores (default true). @tr Puanların altındaki gösterge (varsayılan true). */
  meter?: boolean | undefined;
  /** Video: the SSIM-per-frame line and the jump to the worst frame (default true). @tr Video: kare başına SSIM çizgisi ve en kötü kareye atlama (varsayılan true). */
  chart?: boolean | undefined;
  /** The size advice banner ("Same quality, 40% smaller"): true (default), false, or your own drawing. @tr Boyut önerisi şeridi ("Aynı kalite, %40 daha küçük"): true (varsayılan), false ya da kendi çiziminiz. */
  suggestion?: boolean | ((s: Suggestion, r: QualityResult) => unknown) | undefined;
  /** Video: frames compared (default 12). @tr Video: karşılaştırılan kare sayısı (varsayılan 12). */
  samples?: number | undefined;
  /** Width the pictures are compared at, px (default 480; video 320). @tr Resimlerin karşılaştırıldığı genişlik, px (varsayılan 480; video 320). */
  size?: number | undefined;
  /** Heat map: the SSIM drawn fully red (default 0.6). @tr Isı haritası: tam kırmızı çizilen SSIM (varsayılan 0.6). */
  heatFloor?: number | undefined;
  /** Flicker view: ms each side stays (default 600). @tr Titreşim görünümü: her tarafın kaldığı ms (varsayılan 600). */
  flickerMs?: number | undefined;
  /** Audio: play A and B at the same loudness (default true). @tr Ses: A ile B'yi aynı yükseklikte çal (varsayılan true). */
  levelMatch?: boolean | undefined;
  /** Motion: `false` stops the needle glide and the automatic flicker (reduced motion does too). @tr Hareket: `false` iğne kaymasını ve otomatik titreşimi durdurur (azaltılmış hareket de). */
  motion?: boolean | "none" | undefined;
  /** The needle's glide: your own `(el, from, to, rtl) => …`, or `false` to jump. @tr İğnenin kayması: kendi `(el, from, to, rtl) => …` fonksiyonunuz ya da atlaması için `false`. */
  needleMotion?: NeedleMotion | false | undefined;
  /** Own texts; each falls back to the built-in one. @tr Kendi metinleriniz; her biri yerleşik olana döner. */
  labels?: QualityCompareLabels | undefined;
  /** Called with the scores when the comparison is done. @tr Karşılaştırma bitince puanlarla çağrılır. */
  onResult?: ((r: QualityResult) => void) | undefined;
  /** Extra classes on the root. @tr Köke eklenen ek sınıflar. */
  class?: ClassProp;
}

const ALL_VIEWS: readonly CompareView[] = ["split", "side", "diff", "flicker"];
const TONE: Record<Verdict, "success" | "info" | "warn" | "danger"> = { identical: "success", excellent: "success", good: "info", visible: "warn", poor: "danger" };

/** Where a score sits on the meter (0–100): five equal zones, poor → identical, split at the verdict thresholds. */
export function meterPosition(v: number, th: readonly number[], top: number): number {
  if (!Number.isFinite(v)) return v > 0 ? 100 : 0;
  // th is high → low: identical, excellent, good, visible; zone 0 (poor) starts at `bottom`
  const edges = [th[3]! - (th[2]! - th[3]!) * 2, th[3]!, th[2]!, th[1]!, th[0]!, top];
  for (let i = 0; i < 5; i++) {
    const lo = edges[i]!, hi = edges[i + 1]!;
    if (v < hi || i === 4) return Math.max(0, Math.min(100, (i + Math.max(0, Math.min(1, (v - lo) / (hi - lo || 1)))) * 20));
  }
  return 100;
}

const kindOf = (src: CompareSource): CompareKind => {
  if (src instanceof Blob) { const ty = src.type; return ty.startsWith("video/") ? "video" : ty.startsWith("audio/") ? "audio" : "image"; }
  return mediaKind(src);
};
const toBlob = async (src: CompareSource, signal: AbortSignal): Promise<Blob> => (src instanceof Blob ? src : (await fetch(src, { signal })).blob());
const loadImage = (url: string): Promise<HTMLImageElement> => new Promise((res, rej) => {
  const img = document.createElement("img");
  img.decoding = "async";
  img.onload = () => res(img);
  img.onerror = () => rej(new Error("image"));
  img.src = url;
});
const num = (v: number, digits: number): string => (Number.isFinite(v) ? new Intl.NumberFormat(locale(), { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(v) : v > 0 ? "∞" : "−∞");

/** `<QualityCompare a={original} b={compressed} />`: scores, views and size advice for an A / B pair. */
export function QualityCompare(props: QualityCompareProps): Element {
  const L = (): QualityCompareLabels => props.labels ?? {};
  const views = (): readonly CompareView[] => (props.views === false ? [] : props.views ?? ALL_VIEWS);
  const own = signal<CompareView>(untrack(() => val(props.view) ?? views()[0]) ?? "split");
  effect(() => { const v = val(props.view); if (v) own.set(v); });
  const view = (): CompareView => { const v = own(), vs = views(); return vs.length && !vs.includes(v) ? vs[0]! : v; };
  const setView = (v: CompareView): void => { own.set(v); props.setView?.(v); props.onViewChange?.(v); };
  const kind = (): CompareKind => (props.kind && props.kind !== "auto" ? props.kind : kindOf(props.a));

  const urls = signal<[string, string] | null>(null);
  const dims = signal<[number, number]>([16, 9]);
  const result = signal<QualityResult | null>(null);
  const busy = signal(false), failed = signal(false), progress = signal(0);
  const heat = signal<SsimMap | null>(null);
  const showB = signal(false), flickering = signal(true), playing = signal(false), side = signal<"a" | "b">("a");
  const vids: { a: HTMLVideoElement | null; b: HTMLVideoElement | null } = { a: null, b: null };
  const auds: { a: HTMLAudioElement | null; b: HTMLAudioElement | null } = { a: null, b: null };
  let ctrl: AbortController | null = null, made: string[] = [];
  const revoke = (): void => { for (const u of made) URL.revokeObjectURL(u); made = []; };

  // ------------------------------------------------------------------ analysis
  const finish = (r: Omit<QualityResult, "suggestion">): void => {
    const s = r.sizeA && r.sizeB ? suggestionOf({ sizeA: r.sizeA, sizeB: r.sizeB, ssim: r.ssim, psnr: r.ssim == null ? r.psnr : undefined, snr: r.snr }) : null;
    const full = { ...r, suggestion: s };
    result.set(full);
    props.onResult?.(full);
  };
  const analyzeImages = async ([ua, ub]: [string, string], signal: AbortSignal): Promise<Omit<QualityResult, "suggestion" | "kind" | "sizeA" | "sizeB">> => {
    const [ia, ib] = await Promise.all([loadImage(ua), loadImage(ub)]);
    if (signal.aborted) throw signal.reason;
    dims.set([ia.naturalWidth || 16, ia.naturalHeight || 9]);
    const [w, h] = fitSize(ia.naturalWidth || 1, ia.naturalHeight || 1, props.size ?? 480);
    const pa = grab(readCanvas(w, h), ia), pb = grab(readCanvas(w, h), ib);
    heat.set(ssimMap(pa, pb));
    const s = ssimOf(pa, pb), p = psnr(pa, pb);
    return { psnr: p, ssim: s, verdict: verdictOf({ ssim: s }) };
  };
  const run = async (signal: AbortSignal): Promise<void> => {
    const k = untrack(kind);
    busy.set(true); failed.set(false); progress.set(0); result.set(null); heat.set(null); playing.set(false);
    try {
      const [A, B] = await Promise.all([toBlob(props.a, signal), toBlob(props.b, signal)]);
      if (signal.aborted) return;
      revoke();
      const pair: [string, string] = [URL.createObjectURL(A), URL.createObjectURL(B)];
      made = [...pair];
      urls.set(pair);
      const sizes = { sizeA: props.sizeA ?? A.size, sizeB: props.sizeB ?? B.size };
      if (k === "image") finish({ kind: k, ...sizes, ...(await analyzeImages(pair, signal)) });
      else if (k === "video") {
        const r = await compareVideos(A, B, { samples: props.samples ?? 12, size: props.size ?? 320, signal, onProgress: (f) => progress.set(f * 100) });
        dims.set([r.width, r.height]);
        finish({ kind: k, ...sizes, psnr: r.psnr, ssim: r.ssim, perFrame: r.perFrame, worst: r.worst, verdict: verdictOf({ ssim: r.ssim }) });
      } else {
        const r = await compareAudio(A, B, { signal });
        finish({ kind: k, ...sizes, snr: r.snr, spectral: r.spectral, lagMs: r.lagMs, levels: r.levels, verdict: verdictOf({ snr: r.snr }) });
        applyLevels();
      }
    } catch (e) {
      if (!signal.aborted) { failed.set(true); globalThis.console?.warn?.(e); }
    } finally {
      if (!signal.aborted) busy.set(false);
    }
  };
  effect(() => {
    void props.a; void props.b; void kind(); void props.samples; void props.size;
    ctrl?.abort();
    const c = (ctrl = new AbortController());
    untrack(() => void run(c.signal));
  });
  const halt = (m: HTMLMediaElement | null): void => { if (typeof m?.pause === "function") m.pause(); };
  onCleanup(() => { ctrl?.abort(); revoke(); halt(auds.a); halt(auds.b); halt(vids.a); halt(vids.b); });

  // ------------------------------------------------------------------ video: B follows A; the heat of the frame shown
  const syncB = (): void => { const a = vids.a, b = vids.b; if (a && b && Math.abs(b.currentTime - a.currentTime) > 0.08) b.currentTime = a.currentTime; };
  const frameHeat = (): void => {
    const a = vids.a, b = vids.b;
    if (!a || !b || a.readyState < 2 || b.readyState < 2 || untrack(view) !== "diff") return;
    const [w, hh] = fitSize(a.videoWidth || 1, a.videoHeight || 1, props.size ?? 320);
    heat.set(ssimMap(grab(readCanvas(w, hh), a), grab(readCanvas(w, hh), b)));
  };
  const video = (side: "a" | "b"): Element => h("video", {
    class: "m-qc-media", muted: true, playsinline: true, preload: "auto", src: () => urls()?.[side === "a" ? 0 : 1] ?? null, "aria-label": () => (side === "a" ? L().a ?? t`Original (A)` : L().b ?? t`Copy (B)`),
    ref: (el: HTMLVideoElement) => {
      vids[side] = el;
      if (side === "b") return;
      on(el, "play", () => { playing.set(true); syncB(); void vids.b?.play().catch(() => {}); });
      on(el, "pause", () => { playing.set(false); vids.b?.pause(); syncB(); frameHeat(); });
      on(el, "seeked", () => { syncB(); later(frameHeat, 120); });
      on(el, "ended", () => playing.set(false));
      on(el, "timeupdate", syncB);
      on(el, "loadeddata", () => { dims.set([el.videoWidth || 16, el.videoHeight || 9]); later(frameHeat, 120); });
    },
  });
  const seekVideo = (time: number): void => { const a = vids.a; if (a) { a.pause(); a.currentTime = time; } };

  // ------------------------------------------------------------------ audio: A / B at the same moment and loudness
  const applyLevels = (): void => {
    const lv = props.levelMatch === false ? { a: 1, b: 1 } : untrack(result)?.levels ?? { a: 1, b: 1 };
    if (auds.a) auds.a.volume = lv.a;
    if (auds.b) auds.b.volume = lv.b;
  };
  effect(() => { void props.levelMatch; void result(); untrack(applyLevels); });
  const audio = (s: "a" | "b"): Element => h("audio", {
    class: "m-qc-audio", preload: "auto", src: () => urls()?.[s === "a" ? 0 : 1] ?? null,
    ref: (el: HTMLAudioElement) => { auds[s] = el; on(el, "ended", () => { if (untrack(side) === s) playing.set(false); }); applyLevels(); },
  });
  const pick = (s: "a" | "b"): void => {
    const from = auds[untrack(side)], to = auds[s];
    side.set(s);
    if (!from || !to || from === to) return;
    to.currentTime = from.currentTime;
    if (untrack(playing)) { from.pause(); void to.play().catch(() => {}); }
  };
  const toggleAudio = (): void => {
    const el = auds[untrack(side)];
    if (!el) return;
    if (untrack(playing)) { el.pause(); playing.set(false); }
    else { void el.play().then(() => playing.set(true), () => playing.set(false)); }
  };
  const toggleVideo = (): void => { const a = vids.a; if (!a) return; if (a.paused) void a.play().catch(() => {}); else a.pause(); };

  // ------------------------------------------------------------------ the stage
  const nameA = (): string => L().a ?? t`Original (A)`, nameB = (): string => L().b ?? t`Copy (B)`;
  const layer = (s: "a" | "b"): unknown => (kind() === "video" ? video(s)
    : h(Picture, { class: "m-qc-media", src: live(() => urls()?.[s === "a" ? 0 : 1] ?? ""), alt: s === "a" ? nameA() : nameB(), loading: "eager", fit: "contain" }));
  const heatLayer = (): Element => h("canvas", {
    class: "m-qc-heat", "aria-hidden": "true",
    ref: (c: HTMLCanvasElement) => {
      effect(() => {
        const m = heat();
        if (!m) { c.width = 1; c.height = 1; return; }
        const img = ssimHeat(m, { floor: props.heatFloor ?? 0.6 });
        c.width = img.width; c.height = img.height;
        c.getContext("2d")?.putImageData(img, 0, 0);
      });
    },
  });
  // flicker: B shows every flickerMs until paused; a press or Enter / Space swaps by hand
  let flick: ReturnType<typeof setTimeout> | null = null;
  const stopFlick = (): void => { if (flick) clearTimeout(flick); flick = null; };
  const tick = (): void => { stopFlick(); if (untrack(view) !== "flicker" || !untrack(flickering) || still(props.motion)) return; flick = later(() => { showB.set(!showB.peek()); tick(); }, Math.max(120, props.flickerMs ?? 600)); };
  effect(() => { if (view() === "flicker" && flickering()) untrack(tick); else stopFlick(); });
  onCleanup(stopFlick);
  const swap = (): void => { flickering.set(false); showB.set(!showB.peek()); };

  const stage = (): unknown => {
    const v = view();
    if (!urls()) return h("div", { class: "m-qc-placeholder" });
    if (v === "side") {
      return h("div", { class: "m-qc-side" },
        h("figure", { class: "m-qc-fig" }, layer("a"), h("figcaption", null, h(Badge, { tone: "neutral" }, nameA))),
        h("figure", { class: "m-qc-fig" }, layer("b"), h("figcaption", null, h(Badge, { tone: "neutral" }, nameB))));
    }
    if (v === "diff") {
      return h("figure", { class: "m-qc-fig m-qc-diff" }, h("div", { class: "m-qc-frame" }, layer("b"), heatLayer()),
        h("figcaption", null, h("span", { class: "m-qc-legend", "aria-hidden": "true" }), () => L().diffLegend ?? t`Red: where B differs from A`));
    }
    if (v === "flicker") {
      return h("div", {
        class: () => cx("m-qc-flicker", showB() && "is-b"), role: "button", tabindex: "0",
        "aria-label": () => L().swap ?? t`Swap A and B`, "aria-pressed": () => String(showB()),
        onClick: swap, onKeyDown: (e: KeyboardEvent) => { if (isActivateKey(e)) { e.preventDefault(); swap(); } },
      }, h("div", { class: "m-qc-layer m-qc-la" }, layer("a")), h("div", { class: "m-qc-layer m-qc-lb" }, layer("b")),
      h("span", { class: "m-qc-which", "aria-live": "polite" }, h(Badge, { tone: () => (showB() ? "info" : "neutral") }, () => (showB() ? nameB() : nameA()))));
    }
    return h(BeforeAfter, { class: "m-qc-split", before: layer("a"), after: layer("b"), beforeLabel: nameA(), afterLabel: nameB(), label: t`Compare A and B`, hint: !still(props.motion) });
  };

  // ------------------------------------------------------------------ scores
  const verdictText = (v: Verdict): string => L().verdicts?.[v] ?? ({ identical: t`Identical`, excellent: t`Excellent`, good: t`Good`, visible: t`Visible difference`, poor: t`Poor` })[v];
  const meterAt = (r: QualityResult): number => (r.ssim != null ? meterPosition(r.ssim, VERDICT_THRESHOLDS.ssim, 1) : meterPosition(r.snr ?? 0, VERDICT_THRESHOLDS.snr, 80));
  let needleFrom = 0;
  const glide: NeedleMotion = (el, from, to, rtl) => play(el, [{ transform: `translateX(${rtl ? -from : from}%)` }, { transform: `translateX(${rtl ? -to : to}%)` }], { duration: 900, easing: "expo" });
  const needle = (r: QualityResult): Element => h("span", {
    class: "m-qc-needle", "aria-hidden": "true",
    ref: (el: HTMLElement) => queueMicrotask(() => {
      const to = meterAt(r), rtl = getComputedStyle(el).direction === "rtl";
      const fn = props.needleMotion === false || still(props.motion) ? null : props.needleMotion ?? glide;
      if (fn) fn(el, needleFrom, to, rtl);
      else setStyle(el, { transform: `translateX(${rtl ? -to : to}%)` });
      needleFrom = to;
    }),
  });
  const stat = (label: string, value: string): Element => h("div", { class: "m-qc-stat" }, h("dt", null, label), h("dd", null, value));
  const scorePanel = (): unknown => {
    if (props.scores === false) return null;
    const r = result();
    return h("section", { class: "m-qc-scores", "aria-label": () => L().scores ?? t`Scores` },
      h("div", { class: "m-qc-status", role: "status" },
        () => (busy() ? h("span", { class: "m-qc-busy" }, () => L().analyzing ?? t`Comparing…`)
          : failed() ? h("span", { class: "m-qc-failed" }, () => L().failed ?? t`These files could not be compared.`)
          : r ? h(Badge, { tone: TONE[r.verdict], size: "md", class: "m-qc-verdict" }, verdictText(r.verdict)) : null)),
      () => (busy() && kind() === "video" ? h(Progress, { value: progress, size: "sm", label: L().analyzing ?? t`Comparing…`, class: "m-qc-progress" }) : null),
      r && h("dl", { class: "m-qc-stats" },
        r.ssim != null && stat("SSIM", num(r.ssim, 4)),
        r.psnr != null && stat("PSNR", `${num(r.psnr, 1)} dB`),
        r.snr != null && stat("SNR", `${num(r.snr, 1)} dB`),
        r.spectral != null && stat(t`Spectral distance`, `${num(r.spectral, 2)} dB`),
        r.sizeA != null && r.sizeB != null && stat(t`Size`, `${applyPipe("bytes", r.sizeA)} → ${applyPipe("bytes", r.sizeB)}`)),
      r && props.meter !== false && h("div", { class: "m-qc-meter", role: "img", "aria-label": () => `${L().meter ?? t`Quality`}: ${verdictText(r.verdict)}` },
        h("div", { class: "m-qc-zones", "aria-hidden": "true" }, ...(["poor", "visible", "good", "excellent", "identical"] as const).map((z) => h("span", { class: `m-qc-zone m-qc-zone-${z}` }, verdictText(z)))),
        needle(r)));
  };
  const chartPart = (): unknown => {
    const r = result();
    if (props.chart === false || !r?.perFrame?.length) return null;
    const worst = r.worst ?? 0;
    return h("div", { class: "m-qc-chart" },
      h(Sparkline, { data: r.perFrame.map((f) => f.ssim), width: 220, height: 40, area: true, title: L().chart ?? t`SSIM per frame` }),
      h(Button, { size: "sm", variant: "ghost", onClick: () => { if (untrack(view) !== "diff" && views().includes("diff")) setView("diff"); seekVideo(worst); } },
        () => `${L().worst ?? t`Worst frame`} · ${formatDuration(worst * 1000, { decimals: 1 })}`));
  };
  const banner = (): unknown => {
    const r = result(), s = r?.suggestion;
    if (!r || !s || props.suggestion === false) return null;
    if (typeof props.suggestion === "function") return props.suggestion(s, r);
    return h(Alert, { class: "m-qc-suggestion", tone: s.keepB ? "success" : s.kind === "larger" ? "warn" : "info", title: s.text },
      r.sizeA != null && r.sizeB != null ? `${applyPipe("bytes", r.sizeA)} → ${applyPipe("bytes", r.sizeB)}` : null);
  };

  // ------------------------------------------------------------------ controls
  const viewNames = (): Record<CompareView, string> => ({ split: L().split ?? t`Split`, side: L().side ?? t`Side by side`, diff: L().diff ?? t`Difference`, flicker: L().flicker ?? t`Flicker` });
  const controls = (): unknown => {
    const k = kind();
    if (k === "audio") {
      return h("div", { class: "m-qc-controls" },
        h(Button, { size: "sm", variant: "primary", icon: live(() => (playing() ? pauseIcon : playIcon)), disabled: live(() => !urls()), onClick: toggleAudio }, () => (playing() ? L().pause ?? t`Pause` : L().play ?? t`Play`)),
        h(Segmented, { "aria-label": L().listen ?? t`Listen to`, options: [{ value: "a", label: nameA() }, { value: "b", label: nameB() }], value: live(side), onChange: (v: unknown) => pick(v === "b" ? "b" : "a") }),
        audio("a"), audio("b"));
    }
    return h("div", { class: "m-qc-controls" },
      views().length > 1 && h(Segmented, { "aria-label": L().views ?? t`View`, size: "sm" as const, options: views().map((v) => ({ value: v, label: viewNames()[v] })), value: live(view), onChange: (v: unknown) => setView(v as CompareView) }),
      k === "video" && h(Button, { size: "sm", variant: "secondary", icon: live(() => (playing() ? pauseIcon : playIcon)), onClick: toggleVideo }, () => (playing() ? L().pause ?? t`Pause` : L().play ?? t`Play`)),
      () => (view() === "flicker" && k !== "video" ? h(Button, { size: "sm", variant: "ghost", pressed: flickering, onClick: () => flickering.set(!flickering.peek()) }, () => (flickering() ? L().pause ?? t`Pause` : L().play ?? t`Play`)) : null));
  };

  const stageEl = h("div", { class: () => cx("m-qc-stage", `m-qc-stage-${view()}`) }, () => (kind() === "audio" ? null : stage())) as HTMLElement;
  effect(() => { const [w, hh] = dims(); setStyle(stageEl, { "--m-qc-ratio": `${w} / ${hh}` }); });
  return h("div", { class: () => cx("m-qc", `m-qc-kind-${kind()}`, val(props.class)), role: "group", "aria-label": () => t`Quality comparison` },
    controls,
    () => (kind() === "audio" ? null : stageEl),
    h("div", { class: "m-qc-side-panel" }, scorePanel, chartPart),
    banner);
}
