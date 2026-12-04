// ModeDial (march/capture): the camera's mode picker: a row of uppercase labels (PHOTO · VIDEO · PORTRAIT …) that slides
// so the active one sits in the middle, accent coloured with a dot gliding under it. Tap a label, swipe the row (it
// follows the finger, the swipe behavior) or use the arrow keys (a radio group with one Tab stop; mirrored in RTL).
import "./mode-dial.css";
import { effect, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, clamp, setStyle, icon, type MaybeFn, type ClassProp, type Handler } from "../../../ui/util.ts";
import { roving } from "../../../ui/focus.ts";
import { observeSize } from "../../../ui/observe.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { slidingIndicator } from "../../../motion/engine/indicator.ts";
import { swipeable } from "../../../behaviors/swipe/index.ts";
import type { IconProp } from "../../../icons/types.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** One mode. @tr Bir kip. */
export interface ModeOption {
  /** Stable value. @tr Kalıcı değer. */
  value: string;
  /** The label shown (uppercased by the style). @tr Gösterilen etiket (stil büyük harfe çevirir). */
  label: string;
  /** A small icon before the label. @tr Etiketten önce küçük bir ikon. */
  icon?: IconProp;
}

export interface ModeDialProps {
  /** The active mode's value. @tr Etkin kipin değeri. */
  value: MaybeFn<string | undefined>;
  /** The modes, in order. @tr Kipler, sırayla. */
  options: MaybeFn<readonly ModeOption[]>;
  /** Called with the picked mode's value (tap, swipe, keys). @tr Seçilen kipin değeriyle çağrılır (dokunuş, kaydırma, tuşlar). */
  onChange?: Handler<[value: string]> | undefined;
  /** Accessible name of the group. Default "Camera mode". @tr Grubun erişilebilir adı. Varsayılan "Camera mode". */
  label?: MaybeFn<string | undefined>;
  /** The dot under the active label. Default true. @tr Etkin etiketin altındaki nokta. Varsayılan true. */
  dot?: MaybeFn<boolean | undefined>;
  /** false / "none": the row jumps instead of sliding (reduced motion does the same). @tr false / "none": satır kaymak yerine atlar (azaltılmış hareket de aynısını yapar). */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Extra class. @tr Ek sınıf. */
  class?: ClassProp;
}

/** `<ModeDial value={$mode} options={[{ value: "photo", label: "Photo" }, { value: "video", label: "Video" }]} onChange={(v) => $mode = v} />` */
export function ModeDial(props: ModeDialProps): Element {
  const opts = (): readonly ModeOption[] => val(props.options) ?? [];
  const cur = (): string | undefined => val(props.value) ?? opts()[0]?.value;
  const items: HTMLElement[] = [];
  let base = 0, ready = false;

  const pick = (v: string | undefined): void => { if (v != null && v !== untrack(cur)) props.onChange?.(v); };
  const indexOf = (v: string | undefined): number => opts().findIndex((o) => o.value === v);

  const dot = h("span", { class: "m-mode-dot", "aria-hidden": "true", hidden: () => val(props.dot) === false }, h("span")) as HTMLElement;
  const track = h("div", { class: "m-mode-track" }, () => {
    items.length = 0;
    return opts().map((o) => {
      const b = h("button", {
        type: "button", role: "radio", class: () => cx("m-mode-item", cur() === o.value && "is-on"),
        "aria-checked": () => String(cur() === o.value), tabindex: () => (cur() === o.value ? 0 : -1), "data-value": o.value,
        onClick: () => pick(o.value),
      }, o.icon != null && o.icon !== false ? icon(o.icon, "m-mode-icon") : null, h("span", { class: "m-mode-label" }, o.label)) as HTMLElement;
      items.push(b);
      return b;
    });
  }, dot) as HTMLElement;
  const ind = slidingIndicator(dot, track, { sizeVar: "--m-mode-w", motion: () => (still(props.motion) ? false : true) });

  const view = h("div", {
    class: () => cx("m-mode", still(props.motion) && "is-still", val(props.class)),
    role: "radiogroup", "aria-label": () => val(props.label) ?? t`Camera mode`,
    onKeyDown: (e: KeyboardEvent) => { const el = roving(e, items, { horizontal: true, wrap: false }); if (el) pick(el.dataset["value"]); },
  }, track) as HTMLElement;

  // centre the active label: the row's offset so the item's middle meets the view's middle
  const centre = (instant: boolean): void => {
    const el = items[indexOf(untrack(cur))];
    if (!el) return;
    const v = view.getBoundingClientRect(), tr = track.getBoundingClientRect(), r = el.getBoundingClientRect();
    if (!v.width) return;
    const to = v.width / 2 - (r.left - tr.left + r.width / 2);
    const from = base;
    base = to;
    setStyle(track, { transform: `translateX(${to}px)` });
    ind.moveTo(el, instant);
    if (!instant && ready && from !== to && !untrack(() => still(props.motion))) play(track, { transform: [`translateX(${from}px)`, `translateX(${to}px)`] }, { duration: 380, easing: "expo" });
  };
  effect(() => { cur(); opts(); untrack(() => centre(!ready)); ready = true; });
  observeSize(view, () => { ind.reset(); centre(true); });

  // swipe: the row follows the finger, then settles on the nearest label (a fling goes one further)
  swipeable(view, {
    axis: "x", ignore: "input",
    onMove: (p) => setStyle(track, { transform: `translateX(${base + p.dx}px)` }),
    onEnd: (p, cancelled) => {
      const i = indexOf(untrack(cur));
      const w = (items[i]?.getBoundingClientRect().width || 80) + 8;
      let step = cancelled ? 0 : -Math.round(p.dx / w);
      if (!step && Math.abs(p.vx) > 0.4) step = p.vx < 0 ? 1 : -1;
      const next = clamp(i + step, 0, items.length - 1);
      const from = base + p.dx;
      if (next !== i) { base = from; pick(opts()[next]?.value); }
      else { setStyle(track, { transform: `translateX(${base}px)` }); if (!still(props.motion)) play(track, { transform: [`translateX(${from}px)`, `translateX(${base}px)`] }, { duration: 300, easing: "expo" }); }
    },
  });
  return view;
}
