// CompareVideo (march/video): two videos played in step, to compare a before and an after (a grade, a denoise, an
// edit). Three looks: "split" (a BeforeAfter divider over the two videos stacked), "side" (side by side) and "toggle"
// (one at a time, an A/B button swaps them). With `sync` the second video follows the first: play, pause, rate and
// seeks, and any drift over 0.15 s is put right. A small bar plays / pauses both and scrubs them (Slider).
//   READ prop before, after, mode, position, sync, controls, orientation, ratio, modeSwitch, labels, motion, class
//   WRITE position, mode
//   COMPOSE BeforeAfter (split), Slider (scrub), IconButton (play / pause), Button (A/B), Segmented (mode), Badge (labels)
//   REACT sync: the second follows the first (play, pause, rate, seek; drift > 0.15 s corrected)
//   ON key Space|k → play / pause; t → A/B (toggle)   ARIA pressed, label
//   FORMAT duration   TRANSLATE text   RESPECT reduced-motion [still(props.motion)]
import "./compare-video.css";
import { h } from "../../../dom/h.ts";
import { signal, effect, untrack } from "../../../core/reactive.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, type MaybeFn, type ClassProp } from "../../../ui/util.ts";
import { on, type Handler } from "../../../core/util.ts";
import { model } from "../../../forms/util.ts";
import { formatDuration } from "../../../ui/format.ts";
import { still } from "../../../motion/engine/parts.ts";
import { play as playGlyph } from "../../../icons/glyphs/play.ts";
import { pause as pauseGlyph } from "../../../icons/glyphs/pause.ts";
import { BeforeAfter } from "../../landing/before-after/index.ts";
import { Slider } from "../../forms/slider/index.ts";
import { Segmented } from "../../forms/segmented/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { Button } from "../../actions/button/index.ts";
import { Badge } from "../../data/badge/index.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** One side of the comparison. @tr Karşılaştırmanın bir tarafı. */
export interface CompareSource {
  /** Video URL. @tr Video adresi. */
  src: string;
  poster?: string | undefined;
  /** Corner label ("Before", "Graded"…). @tr Köşe etiketi ("Önce", "Renklendirilmiş"…). */
  label?: string | undefined;
}
export type CompareMode = "split" | "side" | "toggle";

/** Own texts. @tr Kendi metinlerin. */
export interface CompareVideoLabels {
  group?: string; before?: string; after?: string; play?: string; pause?: string; seek?: string; mode?: string;
  split?: string; side?: string; toggle?: string;
  /** The A/B button's name (which one is shown). @tr A/B düğmesinin adı (hangisi görünüyor). */
  swap?: (showing: "before" | "after") => string;
}

export interface CompareVideoProps {
  /** The first video (start / top side); it leads when synced. @tr İlk video (başlangıç / üst taraf); eşlemede o yönetir. */
  before: MaybeFn<CompareSource>;
  /** The second video. @tr İkinci video. */
  after: MaybeFn<CompareSource>;
  /** "split" (divider, default), "side" (side by side) or "toggle" (A/B button). @tr "split" (ayırıcı, varsayılan), "side" (yan yana) ya da "toggle" (A/B düğmesi). */
  mode?: MaybeFn<CompareMode | undefined>;
  /** Writes the mode back (bind:mode, the mode switch). @tr Kipi geri yazar (bind:mode, kip seçici). */
  setMode?: ((m: CompareMode) => void) | undefined;
  /** Divider position 0–100 in split mode (bind:position). Default 50. @tr Bölme kipinde ayırıcı konumu 0–100 (bind:position). Varsayılan 50. */
  position?: MaybeFn<number | undefined>;
  /** Writes the position back (bind:position). @tr Konumu geri yazar (bind:position). */
  setPosition?: ((v: number) => void) | undefined;
  /** The second video follows the first (play, pause, rate, seek; drift over 0.15 s corrected). Default true. @tr İkinci video birinciyi izler (oynat, duraklat, hız, atlama; 0,15 sn üstü kayma düzeltilir). Varsayılan true. */
  sync?: MaybeFn<boolean | undefined>;
  /** The bar with play / pause, the scrubber and the time. Default true. @tr Oynat / duraklat, sürükleme çubuğu ve süreli çubuk. Varsayılan true. */
  controls?: boolean | undefined;
  /** The mode switch (Segmented) in the bar. Default false. @tr Çubuktaki kip seçici (Segmented). Varsayılan false. */
  modeSwitch?: boolean | undefined;
  /** The corner labels. Default true. @tr Köşe etiketleri. Varsayılan true. */
  badges?: boolean | undefined;
  /** Split mode: "horizontal" (the divider moves across, default) or "vertical" (it moves down). @tr Bölme kipi: "horizontal" (ayırıcı yatayda kayar, varsayılan) ya da "vertical" (aşağı kayar). */
  orientation?: "horizontal" | "vertical" | undefined;
  /** CSS aspect ratio of each video (default "16 / 9"). @tr Her videonun CSS en-boy oranı (varsayılan "16 / 9"). */
  ratio?: string | undefined;
  /** Loop both (default true). @tr İkisini döngüde oynat (varsayılan true). */
  loop?: boolean | undefined;
  /** Start playing (muted) when shown. Default false. @tr Görününce (sessiz) oynamaya başla. Varsayılan false. */
  autoplay?: boolean | undefined;
  /** Called on play / pause. @tr Oynatınca / duraklatınca çağrılır. */
  onPlayingChange?: Handler<[playing: boolean]> | undefined;
  /** "fade" (default: the divider's first sway, the A/B cross-fade) or false (no movement). @tr "fade" (varsayılan: ayırıcının ilk salınımı, A/B geçişi) ya da false (hareketsiz). */
  motion?: MaybeFn<"fade" | false | undefined>;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: CompareVideoLabels | undefined;
  /** Extra class on the root. @tr Köke eklenen sınıf. */
  class?: ClassProp;
}

const DRIFT = 0.15;

/** `<CompareVideo before={{ src: "raw.mp4", label: "Raw" }} after={{ src: "graded.mp4", label: "Graded" }} bind:position={$p} />` */
export function CompareVideo(props: CompareVideoProps): Element {
  const [mode, setMode] = model<CompareMode>(props, "split", "mode");
  const [position, setPosition] = model<number>(props, 50, "position");
  const playing = signal(false), time = signal(0), duration = signal(0), showing = signal<"before" | "after">("before");
  const L = (): CompareVideoLabels => props.labels ?? {};
  const A = (): CompareSource => val(props.before), B = (): CompareSource => val(props.after);
  const nameA = (): string => A().label ?? L().before ?? t`Before`, nameB = (): string => B().label ?? L().after ?? t`After`;
  const synced = (): boolean => val(props.sync) !== false;

  const video = (src: () => CompareSource, cls: string): HTMLVideoElement => h("video", {
    class: cx("m-cv-video", cls), src: () => src().src, poster: () => src().poster ?? null, muted: true, playsinline: true,
    loop: props.loop !== false, preload: "auto", autoplay: !!props.autoplay, "aria-hidden": "true", tabindex: "-1",
  }) as HTMLVideoElement;
  const a = video(A, "m-cv-a"), b = video(B, "m-cv-b");
  const run = (v: HTMLVideoElement): void => { void (typeof v.play === "function" ? v.play() : undefined)?.catch?.(() => {}); };
  const halt = (v: HTMLVideoElement): void => { if (typeof v.pause === "function") v.pause(); };
  const both = (fn: (v: HTMLVideoElement) => void): void => { fn(a); fn(b); };

  // the first leads: its time is the bar's; the second follows it while synced
  const len = (): void => { const d = a.duration; duration.set(Number.isFinite(d) && d > 0 ? d : 0); };
  on(a, "loadedmetadata", len); on(a, "durationchange", len);
  on(a, "timeupdate", () => {
    time.set(a.currentTime || 0);
    if (synced() && Math.abs((b.currentTime || 0) - (a.currentTime || 0)) > DRIFT) b.currentTime = a.currentTime;
  });
  on(a, "play", () => { if (!untrack(playing)) { playing.set(true); props.onPlayingChange?.(true); } if (synced()) run(b); });
  on(a, "pause", () => { if (untrack(playing)) { playing.set(false); props.onPlayingChange?.(false); } if (synced()) halt(b); });
  on(a, "ratechange", () => { if (synced()) b.playbackRate = a.playbackRate; });
  on(a, "seeked", () => { if (synced()) b.currentTime = a.currentTime; });

  const toggle = (): void => { if (untrack(playing)) both(halt); else both(run); };
  const seek = (s: number): void => { time.set(s); a.currentTime = s; b.currentTime = s; };
  const swap = (): void => { showing.set(untrack(showing) === "before" ? "after" : "before"); };

  const badge = (name: () => string, side: string): Element | null => (props.badges === false ? null : h("span", { class: cx("m-cv-badge", `m-cv-badge-${side}`), "aria-hidden": "true" }, h(Badge, {}, name)) as Element);
  const paneA = h("div", { class: "m-cv-pane m-cv-pane-a" }, a, () => (mode() === "split" ? null : badge(nameA, "a"))) as HTMLElement;
  const paneB = h("div", { class: "m-cv-pane m-cv-pane-b" }, b, () => (mode() === "split" ? null : badge(nameB, "b"))) as HTMLElement;

  // the stage: the same two video elements in the chosen layout (a playing pair keeps playing after a switch)
  const stage = (): unknown => {
    const m = mode(), was = untrack(playing);
    if (was) queueMicrotask(() => both(run));
    if (m === "side") return h("div", { class: "m-cv-side" }, paneA, paneB);
    if (m === "toggle") return h("div", { class: () => cx("m-cv-toggle", `is-${showing()}`) }, paneA, paneB);
    return h(BeforeAfter, {
      class: "m-cv-split", before: paneA, after: paneB, value: position, onChange: (v: number) => setPosition(v),
      orientation: props.orientation, hint: !still(props.motion), label: L().group ?? t`Compare videos`,
      beforeLabel: props.badges === false ? undefined : nameA(), afterLabel: props.badges === false ? undefined : nameB(),
    });
  };

  const key = (e: KeyboardEvent): void => {
    const tgt = e.target as Element;
    if (tgt.closest("input, textarea, [role=slider], [role=radiogroup], [role=radio]")) return;
    if ((e.key === " " && !tgt.closest("button")) || e.key === "k") { e.preventDefault(); toggle(); }
    else if ((e.key === "t" || e.key === "T") && untrack(mode) === "toggle") { e.preventDefault(); swap(); }
  };
  const clock = (): string => `${formatDuration(time() * 1000)} / ${formatDuration(duration() * 1000)}`;

  return h("div", {
    class: () => cx("m-cv", `m-cv-as-${mode()}`, still(props.motion) && "m-cv-still", val(props.class)), role: "group",
    "aria-label": () => L().group ?? t`Compare videos`, onKeyDown: key, style: { "--m-cv-ratio": props.ratio ?? "16 / 9" },
  },
    h("div", { class: "m-cv-stage" }, stage),
    props.controls === false && !props.modeSwitch ? null : h("div", { class: "m-cv-bar" },
      props.controls === false ? null : [
        h(IconButton, { class: "m-cv-play", shape: "round", title: false, icon: () => (playing() ? pauseGlyph : playGlyph), pressed: playing,
          label: () => (playing() ? L().pause ?? t`Pause` : L().play ?? t`Play`), onClick: toggle }),
        h(Slider, { class: "m-cv-seek", min: 0, get max() { return duration() || 1; }, step: 0.1, showValue: false, value: time, onChange: seek, ariaLabel: L().seek ?? t`Seek`,
          valueText: (v: number) => formatDuration(v * 1000) }),
        h("span", { class: "m-cv-time", "aria-hidden": "true" }, clock),
      ],
      () => (mode() === "toggle" ? h(Button, { class: "m-cv-swap", size: "sm", shape: "pill", variant: "secondary", pressed: () => showing() === "after",
        "aria-label": () => L().swap?.(showing()) ?? t`Showing ${showing() === "before" ? nameA() : nameB()}, switch`, onClick: swap,
        children: [h("b", { class: () => cx("m-cv-ab", showing() === "before" && "is-on") }, "A"), h("b", { class: () => cx("m-cv-ab", showing() === "after" && "is-on") }, "B")] }) : null),
      props.modeSwitch ? h(Segmented, { class: "m-cv-mode", size: "sm" as const, ariaLabel: L().mode ?? t`Compare mode`, get value() { return mode(); }, setValue: (v: unknown) => setMode(v as CompareMode),
        options: [{ value: "split" as CompareMode, label: L().split ?? t`Split` }, { value: "side" as CompareMode, label: L().side ?? t`Side by side` }, { value: "toggle" as CompareMode, label: L().toggle ?? t`A/B` }] }) : null)) as Element;
}
