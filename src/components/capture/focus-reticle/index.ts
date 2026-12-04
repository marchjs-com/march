// FocusReticle (march/capture): the tap-to-focus square of a camera. It lands where `at` points (0–1 of the frame),
// shrinks in and settles, and fades after `hideAfter` ms unless `locked` (then an "AE/AF LOCK" tag shows). Beside it an
// optional exposure slider with a sun: drag it (the drag behavior's track) or use the arrow keys. tapPoint(e, el)
// turns a tap into the 0–1 point for both this and cameraStream().focusAt(). The parent must be positioned.
import "./focus-reticle.css";
import { signal, effect, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, clamp, later, icon, isRtl, type MaybeFn, type ClassProp, type Handler } from "../../../ui/util.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { track, arrowStep } from "../../../behaviors/drag/index.ts";
import { sun } from "../../../icons/glyphs/sun.ts";
import type { ColorToken } from "../../../theme/colors.ts";
import type { IconProp } from "../../../icons/types.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** A point in the frame, 0–1 from the left / top. @tr Karede bir nokta, soldan / üstten 0–1. */
export interface FramePoint { x: number; y: number }

export interface FocusReticleProps {
  /** Where the square is (0–1 of the frame, from the left / top); null = hidden. A new object replays the landing. @tr Karenin yeri (karenin 0–1'i, soldan / üstten); null = gizli. Yeni bir nesne inişi yeniden oynatır. */
  at: MaybeFn<FramePoint | null | undefined>;
  /** Locked focus and exposure: stays, shows the lock tag. @tr Kilitli odak ve pozlama: kalır, kilit etiketini gösterir. */
  locked?: MaybeFn<boolean | undefined>;
  /** ms until it fades (not while locked). Default 2200; 0 = never. @tr Solana dek geçen ms (kilitliyken değil). Varsayılan 2200; 0 = hiç. */
  hideAfter?: MaybeFn<number | undefined>;
  /** Exposure −2…2 (EV): shows the slider beside the square. @tr Pozlama −2…2 (EV): karenin yanında kaydırıcıyı gösterir. */
  exposure?: MaybeFn<number | null | undefined>;
  /** The exposure was dragged / stepped (shows the slider too). @tr Pozlama sürüklendi / adımlandı (kaydırıcıyı da gösterir). */
  onExposure?: Handler<[value: number]> | undefined;
  /** The lock tag's text. Default "AE/AF LOCK"; false = no tag. @tr Kilit etiketinin metni. Varsayılan "AE/AF LOCK"; false = etiket yok. */
  lockLabel?: MaybeFn<string | false | undefined>;
  /** Accessible name of the exposure slider. Default "Exposure". @tr Pozlama kaydırıcısının erişilebilir adı. Varsayılan "Exposure". */
  exposureLabel?: MaybeFn<string | undefined>;
  /** The slider's thumb icon. Default a sun; false = a plain dot. @tr Kaydırıcı tutamacının ikonu. Varsayılan güneş; false = düz nokta. */
  exposureIcon?: IconProp;
  /** Side of the square in px. Default 76. @tr Karenin kenarı, px. Varsayılan 76. */
  size?: MaybeFn<number | undefined>;
  /** Colour token. Default "warning" (camera yellow). @tr Renk belirteci. Varsayılan "warning" (kamera sarısı). */
  color?: MaybeFn<ColorToken | undefined>;
  /** false / "none": no landing and no fade animation (reduced motion does the same). @tr false / "none": iniş ve solma animasyonu yok (azaltılmış hareket de aynısını yapar). */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Extra class. @tr Ek sınıf. */
  class?: ClassProp;
}

/**
 * The 0–1 point of a tap inside `el` (from the left / top). `mirror`: the picture is shown mirrored (a selfie view),
 * so the point is flipped back into the camera's frame (pass that one to focusAt; show the reticle at the unmirrored one).
 * @tr Bir dokunuşun `el` içindeki 0–1 noktası (soldan / üstten). `mirror`: görüntü aynalı gösteriliyor (özçekim),
 * nokta kameranın karesine geri çevrilir (focusAt'e onu ver; göstergeyi aynalanmamışta göster).
 */
export function tapPoint(e: { clientX: number; clientY: number }, el: Element, mirror = false): FramePoint {
  const r = el.getBoundingClientRect();
  const x = r.width ? clamp((e.clientX - r.left) / r.width, 0, 1) : 0.5, y = r.height ? clamp((e.clientY - r.top) / r.height, 0, 1) : 0.5;
  return { x: mirror ? 1 - x : x, y };
}

const MIN = -2, MAX = 2;

/** `<FocusReticle at={$focus} exposure={$ev} onExposure={(v) => cam.exposure(v)} />` */
export function FocusReticle(props: FocusReticleProps): Element {
  const own = signal(0), faded = signal(false);
  const ev = (): number => clamp(props.exposure != null ? val(props.exposure) ?? 0 : own(), MIN, MAX);
  const hasSlider = (): boolean => props.exposure !== undefined || !!props.onExposure;
  const at = (): FramePoint | null => val(props.at) ?? null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const arm = (): void => {
    if (timer) clearTimeout(timer);
    timer = null; faded.set(false);
    const ms = untrack(() => val(props.hideAfter) ?? 2200);
    if (ms > 0 && !untrack(() => val(props.locked))) timer = later(() => faded.set(true), ms);
  };
  const setEv = (v: number): void => {
    const n = Math.round(clamp(v, MIN, MAX) * 10) / 10;
    if (n === untrack(ev)) return;
    own.set(n); props.onExposure?.(n); arm();
  };

  const box = h("span", { class: "m-focus-box" }) as HTMLElement;
  const thumb = h("span", { class: "m-focus-sun" }, () => (props.exposureIcon === false ? null : icon(props.exposureIcon ?? sun, "m-focus-sun-icon")));
  const rail = h("span", { class: "m-focus-rail" }, h("span", { class: "m-focus-rail-line" }), thumb) as HTMLElement;
  const slider = h("span", {
    class: "m-focus-slider", role: "slider", tabindex: 0, "aria-orientation": "vertical",
    "aria-label": () => val(props.exposureLabel) ?? t`Exposure`,
    "aria-valuemin": MIN, "aria-valuemax": MAX, "aria-valuenow": () => ev(), "aria-valuetext": () => `${ev() > 0 ? "+" : ""}${ev().toFixed(1)} EV`,
    hidden: () => !hasSlider(),
    style: () => ({ "--m-focus-p": String((MAX - ev()) / (MAX - MIN)) }),
    onKeyDown: (e: KeyboardEvent) => {
      const s = arrowStep(e);
      if (!s) return;
      e.preventDefault();
      if (s.home) setEv(MIN); else if (s.end) setEv(MAX); else setEv(ev() + (s.dx - s.dy) * 0.1);
    },
  }, rail) as HTMLElement;
  // drag along the rail: top = +2, bottom = −2
  track(slider, { area: () => rail, onMove: (p) => setEv(MAX - p.y * (MAX - MIN)) });

  const tag = h("span", { class: "m-focus-lock", hidden: () => !val(props.locked) || val(props.lockLabel) === false }, () => {
    const l = val(props.lockLabel); return typeof l === "string" ? l : t`AE/AF LOCK`;
  });

  let spotEl: HTMLElement | null = null;
  const rtl = (): boolean => !!spotEl && isRtl(spotEl);
  const spot = h("div", {
    class: () => cx("m-focus-spot", (rtl() ? (at()?.x ?? 1) < 0.22 : (at()?.x ?? 0) > 0.78) && "is-flip"),
    style: () => { const p = at(); return { left: `${(p?.x ?? 0.5) * 100}%`, top: `${(p?.y ?? 0.5) * 100}%`, "--m-focus-size": `${val(props.size) ?? 76}px` }; },
  }, tag, box, slider) as HTMLElement;
  spotEl = spot;

  // a new point lands: shrink in and settle; the fade timer starts again
  effect(() => {
    const p = at();
    if (!p) return;
    arm();
    if (!untrack(() => still(props.motion))) play(box, { opacity: [0, 1, 1], transform: ["scale(1.6)", "scale(.9)", "scale(1)"] }, { duration: 460, easing: "expo" });
  });
  // locking keeps it; unlocking starts the fade timer again
  effect(() => { const l = val(props.locked); untrack(() => { if (l) { if (timer) clearTimeout(timer); timer = null; faded.set(false); } else if (at()) arm(); }); });

  return h("div", {
    class: () => cx("m-focus", !at() && "is-off", faded() && "is-faded", !!val(props.locked) && "is-locked", still(props.motion) && "is-still", val(props.class)),
    "data-m-color": () => val(props.color) ?? null,
  }, spot);
}
