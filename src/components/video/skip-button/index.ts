// SkipButton (march/video): the "Skip intro" / "Skip recap" / "Skip credits" pill of a streaming player. It shows
// while the player's time is inside one of the ranges (from the data: `{ start, end, kind }`), a thin fill shows how
// much of the range is left, and pressing it seeks to the range's end. It enters and leaves on the motion engine
// (`motion={false}` or reduced motion: no movement). Works with any `player` (march/av MediaPlayer) or alone with `time`.
import "./skip-button.css";
import { h } from "../../../dom/h.ts";
import { computed } from "../../../core/reactive.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, type MaybeFn, type ClassProp } from "../../../ui/util.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { Button } from "../../actions/button/index.ts";
import type { Handler } from "../../../core/util.ts";
import type { MediaPlayer } from "../../../av/types.ts";
import type { IconProp } from "../../../icons/types.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** A part of the video that can be skipped. @tr Atlanabilecek bir video bölümü. */
export interface SkipRange {
  /** Start (seconds). @tr Başlangıç (saniye). */
  start: number;
  /** End (seconds): the button seeks here. @tr Bitiş (saniye): düğme buraya atlar. */
  end: number;
  /** What it is: the default text follows it. @tr Ne olduğu: varsayılan metin buna göre seçilir. */
  kind?: "intro" | "recap" | "credits" | "ad" | "custom" | undefined;
  /** Own text for this range. @tr Bu aralık için kendi metnin. */
  label?: string | undefined;
}

export interface SkipButtonProps {
  /** The player (march/av MediaPlayer): its time shows the button, pressing it seeks. @tr Oynatıcı (march/av MediaPlayer): zamanı düğmeyi gösterir, basınca atlar. */
  player?: MediaPlayer | undefined;
  /** Current time in seconds without a player (accessor). @tr Oynatıcı yokken güncel zaman (saniye, erişimci). */
  time?: MaybeFn<number | undefined>;
  /** Called with the target time when there is no player (or in addition to seeking). @tr Oynatıcı yokken (ya da atlamaya ek olarak) hedef zamanla çağrılır. */
  onSkip?: Handler<[range: SkipRange]> | undefined;
  /** The ranges (intro, recap, credits…). @tr Aralıklar (giriş, özet, jenerik…). */
  ranges: MaybeFn<readonly SkipRange[]>;
  /** Kinds that never show a button (e.g. ["credits"] when an UpNext card takes over). @tr Hiç düğme göstermeyen türler (ör. UpNext kartı devralınca ["credits"]). */
  hide?: MaybeFn<readonly NonNullable<SkipRange["kind"]>[] | undefined>;
  /** The thin fill that shows how much of the range is left. Default true. @tr Aralığın ne kadarının kaldığını gösteren ince dolgu. Varsayılan true. */
  fill?: MaybeFn<boolean | undefined>;
  /** Icon after the text (default a skip arrow; false: none). @tr Metnin ardındaki ikon (varsayılan atlama oku; false: yok). */
  icon?: IconProp | false;
  /** Where it sits in a positioned parent: bottom-end (default), bottom-start, top-end, top-start or inline (no positioning). @tr Konumlu bir üst öğede nerede durduğu: bottom-end (varsayılan), bottom-start, top-end, top-start ya da inline (konumsuz). */
  placement?: MaybeFn<"bottom-end" | "bottom-start" | "top-end" | "top-start" | "inline" | undefined>;
  /** Entrance: "slide" (default), "fade", "pop" or false (no movement). @tr Giriş: "slide" (varsayılan), "fade", "pop" ya da false (hareketsiz). */
  motion?: MaybeFn<"slide" | "fade" | "pop" | false | undefined>;
  /** Button look: "glass" (default, over video) or "solid". @tr Düğme görünümü: "glass" (varsayılan, video üstünde) ya da "solid". */
  look?: MaybeFn<"glass" | "solid" | undefined>;
  /** Own texts per kind. @tr Türlere göre kendi metinlerin. */
  labels?: { intro?: string; recap?: string; credits?: string; ad?: string; custom?: string } | undefined;
  /** Extra class on the root. @tr Köke eklenen sınıf. */
  class?: ClassProp;
}

const FRAMES = {
  slide: [{ opacity: 0, transform: "translateY(14px) scale(.96)" }, { opacity: 1, transform: "none" }],
  fade: [{ opacity: 0 }, { opacity: 1 }],
  pop: [{ opacity: 0, transform: "scale(.7)" }, { opacity: 1, transform: "none" }],
} as const;

const skipIcon = (): Element => h("svg", { viewBox: "0 0 24 24", class: "m-svg m-skip-icon", "aria-hidden": "true" },
  h("path", { d: "M5 5l8 7-8 7z", fill: "currentColor" }), h("path", { d: "M13 5l8 7-8 7z", fill: "currentColor", opacity: ".55" }));

/** `<SkipButton player={player} ranges={[{ start: 5, end: 62, kind: "intro" }]} />` */
export function SkipButton(props: SkipButtonProps): Element {
  const now = (): number => (props.player ? props.player.time() : val(props.time) ?? 0);
  const active = computed<SkipRange | null>(() => {
    const t0 = now(), off = val(props.hide) ?? [];
    return (val(props.ranges) ?? []).find((r) => t0 >= r.start && t0 < r.end - 0.25 && !off.includes(r.kind ?? "custom")) ?? null;
  });
  // one stable key per range, so the button enters once per range (not on every time tick)
  const key = computed(() => { const r = active(); return r ? `${r.start}:${r.end}` : ""; });
  const text = (r: SkipRange): string => {
    if (r.label) return r.label;
    const L = props.labels ?? {}, k = r.kind ?? "custom";
    if (k === "intro") return L.intro ?? t`Skip intro`;
    if (k === "recap") return L.recap ?? t`Skip recap`;
    if (k === "credits") return L.credits ?? t`Skip credits`;
    if (k === "ad") return L.ad ?? t`Skip ad`;
    return L.custom ?? t`Skip`;
  };
  const skip = (): void => {
    const r = active();
    if (!r) return;
    props.player?.seek(r.end);
    props.onSkip?.(r);
  };
  const enter = (el: Element): void => {
    const m = val(props.motion);
    if (still(m) || m === false) return;
    play(el, FRAMES[(m ?? "slide") as keyof typeof FRAMES] as unknown as Keyframe[], { duration: 320, easing: "expo" });
  };
  return h("div", { class: () => cx("m-skip", `m-skip-${val(props.placement) ?? "bottom-end"}`, val(props.class)) },
    () => {
      if (!key()) return null;
      const r = active() as SkipRange;
      const showFill = val(props.fill) !== false;
      const btn = h(Button, {
        class: cx("m-skip-btn", `m-skip-${val(props.look) ?? "glass"}`), variant: val(props.look) === "solid" ? "primary" : "secondary",
        onClick: skip, iconEnd: props.icon === false ? undefined : props.icon ?? skipIcon(),
        children: [
          showFill ? h("span", { class: "m-skip-fill", "aria-hidden": "true",
            style: () => { const a = active(); const left = a ? Math.max(0, Math.min(1, (a.end - now()) / Math.max(0.001, a.end - a.start))) : 0; return { transform: `scaleX(${left})` }; } }) : null,
          h("span", { class: "m-skip-text" }, text(r)),
        ],
      }) as Element;
      enter(btn);
      return btn;
    });
}
