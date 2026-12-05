// Dimmer (march/home): a light's control as a tall pill, the way phones draw it: the fill rises with the brightness,
// a drag up or down (or the arrow keys) sets it, a press turns the light on and off and remembers the last level; the
// pill glows in the light's warmth (a second Slider from warm to cool white) and the room's name and level sit under
// it. Changes glide; onCommit says when a drag is finished (send it to the lamp then, not on every pixel).
//
// READ prop value (bind), on (bind), warmth (bind), label, room, step, min, warmthControl, size, disabled, labels, motion
// STATE value, on, warmth, the last level before off (local when not bound)
// DERIVE the fill, the glow colour (warmth), the spoken value
// ROLE slider; ARIA valuenow / valuetext / label; ON key Arrows|Home|End|PageUp|PageDown, Enter|Space (on / off)
// DRAG (track behavior: up raises, a tap toggles)
// COMPOSE Slider (warmth)
// ANIMATE the fill glides (motion values spring), unless still(motion)
// EMIT onCommit
// TRANSLATE every text
import "./dimmer.css";
import { untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, clamp, uid, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { model, live } from "../../../forms/util.ts";
import { isActivateKey } from "../../../ui/behave.ts";
import { still } from "../../../motion/engine/parts.ts";
import { spring } from "../../../motion/values.ts";
import { track } from "../../../behaviors/drag/track.ts";
import { lightbulb } from "../../../icons/glyphs/lightbulb.ts";
import { svgIcon } from "../../../icons/svg.ts";
import { Slider } from "../../forms/slider/index.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** Own texts. @tr Kendi metinler. */
export interface DimmerLabels {
  label?: string | undefined;
  off?: string | undefined;
  warmth?: string | undefined;
  warm?: string | undefined;
  cool?: string | undefined;
  value?: ((percent: number) => string) | undefined;
}

export interface DimmerProps {
  /** Brightness 0–100; `bind:value` (default 70). @tr Parlaklık 0–100; `bind:value` (varsayılan 70). */
  value?: MaybeFn<number | undefined>;
  /** Writes the brightness back (`bind:value`). @tr Parlaklığı geri yazar (`bind:value`). */
  setValue?: ((v: number) => void) | undefined;
  /** On or off; `bind:on` (default true). @tr Açık ya da kapalı; `bind:on` (varsayılan true). */
  on?: MaybeFn<boolean | undefined>;
  /** Writes on / off back (`bind:on`). @tr Açık / kapalıyı geri yazar (`bind:on`). */
  setOn?: ((v: boolean) => void) | undefined;
  /** Colour temperature 0 (warm) – 100 (cool); `bind:warmth` (default 30). @tr Renk sıcaklığı 0 (sıcak) – 100 (soğuk); `bind:warmth` (varsayılan 30). */
  warmth?: MaybeFn<number | undefined>;
  /** Writes the warmth back (`bind:warmth`). @tr Sıcaklığı geri yazar (`bind:warmth`). */
  setWarmth?: ((v: number) => void) | undefined;
  /** The warmth slider under the pill (default false). @tr Hapın altında sıcaklık kaydırıcısı (varsayılan false). */
  warmthControl?: MaybeFn<boolean | undefined>;
  /** The light's name ("Ceiling"). @tr Lambanın adı ("Tavan"). */
  label?: MaybeFn<string | undefined>;
  /** The room ("Living room"). @tr Oda ("Oturma odası"). */
  room?: MaybeFn<string | undefined>;
  /** Lowest level when on (default 1). @tr Açıkken en düşük düzey (varsayılan 1). */
  min?: number | undefined;
  /** Key step (default 5). @tr Tuş adımı (varsayılan 5). */
  step?: number | undefined;
  /** "md" (default) or "lg". @tr "md" (varsayılan) ya da "lg". */
  size?: MaybeFn<"md" | "lg" | undefined>;
  /** Cannot be changed. @tr Değiştirilemez. */
  disabled?: MaybeFn<boolean | undefined>;
  /** A change is finished (drag released, key, toggle). @tr Bir değişiklik bitti (sürükleme bırakıldı, tuş, aç/kapa). */
  onCommit?: Handler<[state: { on: boolean; value: number; warmth: number }]> | undefined;
  /** Own texts. @tr Kendi metinler. */
  labels?: DimmerLabels | undefined;
  /** false / "none": the fill jumps (reduced motion does the same). @tr false / "none": dolgu atlar (azaltılmış hareket de aynısını yapar). */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Extra classes. @tr Ek sınıflar. */
  class?: ClassProp;
}

/** The glow of a warmth (0 warm – 100 cool) as a colour mix of the theme's gold and blue. @tr Bir sıcaklığın (0 sıcak – 100 soğuk) ışıltısı: temanın altın ve mavisinin karışımı. */
export const warmthColor = (w: number): string => `color-mix(in oklab, var(--m-brand-blue) ${Math.round(clamp(w, 0, 100) * 0.55)}%, var(--m-brand-gold))`;

/** `<Dimmer bind:value={$level} bind:on={$on} label="Ceiling" room="Living room" />` */
export function Dimmer(props: DimmerProps): Element {
  const L = (): DimmerLabels => props.labels ?? {};
  const [value, setValue] = model<number>(props, 70);
  const [on, setOn] = model<boolean>(props, true, "on");
  const [warmth, setWarmth] = model<number>(props, 30, "warmth");
  const min = props.min ?? 1, step = props.step ?? 5;
  let remembered = untrack(value) || 60;
  const shown = (): number => (on() ? clamp(value() ?? 0, 0, 100) : 0);
  const fill = spring(shown, { stiffness: 260, damping: 30 });
  const level = (): number => (still(props.motion) ? shown() : clamp(fill(), 0, 100));
  const commit = (): void => { props.onCommit?.({ on: untrack(on), value: untrack(value), warmth: untrack(warmth) }); };
  const set = (v: number): void => {
    const n = Math.round(clamp(v, 0, 100));
    if (n <= 0) { if (untrack(on)) setOn(false); return; }
    if (!untrack(on)) setOn(true);
    setValue(Math.max(min, n)); remembered = Math.max(min, n);
  };
  const toggle = (): void => { if (untrack(on)) { remembered = untrack(value) || remembered; setOn(false); } else { setOn(true); setValue(remembered); } commit(); };
  const locked = (): boolean => !!val(props.disabled);
  const spoken = (): string => (on() ? L().value?.(value()) ?? t`${value()}% brightness` : L().off ?? t`Off`);
  const nameId = uid("m-dim");

  let moved = false;
  const pill = h("div", {
    class: "m-dim-pill", role: "slider", tabindex: () => (locked() ? -1 : 0), "aria-labelledby": nameId, "aria-orientation": "vertical",
    "aria-valuemin": 0, "aria-valuemax": 100, "aria-valuenow": () => shown(), "aria-valuetext": spoken, "aria-disabled": () => (locked() ? "true" : null),
    onKeyDown: (e: KeyboardEvent) => {
      if (locked()) return;
      if (isActivateKey(e)) { e.preventDefault(); return toggle(); }
      const cur = untrack(shown);
      const next = e.key === "ArrowUp" || e.key === "ArrowRight" ? cur + step : e.key === "ArrowDown" || e.key === "ArrowLeft" ? cur - step
        : e.key === "PageUp" ? cur + 25 : e.key === "PageDown" ? cur - 25 : e.key === "Home" ? 0 : e.key === "End" ? 100 : null;
      if (next == null) return;
      e.preventDefault(); set(next); commit();
    },
  },
    h("span", { class: "m-dim-fill", style: () => ({ transform: `translateY(${100 - level()}%)` }) }),
    h("span", { class: "m-dim-icon", "aria-hidden": "true" }, svgIcon(lightbulb, "m-svg")),
    h("span", { class: "m-dim-pct", "aria-hidden": "true" }, () => (on() ? `${value()}%` : L().off ?? t`Off`))) as HTMLElement;
  track(pill, {
    onStart: () => { if (locked()) return false; moved = false; pill.focus(); },
    onMove: (p) => { if (Math.abs(p.dy) > 3 || moved) { moved = true; set((1 - p.y) * 100); } },
    onEnd: () => { if (!moved) toggle(); else commit(); },
  });

  return h("div", { class: () => cx("m-dim", on() && "is-on", locked() && "is-disabled", `is-${val(props.size) ?? "md"}`, val(props.class)), style: () => ({ "--m-dim-glow": warmthColor(warmth()), "--m-dim-level": String(level() / 100) }) },
    pill,
    h("div", { class: "m-dim-text", id: nameId },
      h("span", { class: "m-dim-name" }, () => val(props.label) ?? L().label ?? t`Light`),
      () => (val(props.room) ? h("span", { class: "m-dim-room" }, () => val(props.room)) : null)),
    () => (val(props.warmthControl) ? h(Slider, { class: "m-dim-warmth", min: 0, max: 100, step: 1, value: live(warmth), disabled: locked(), "aria-label": L().warmth ?? t`Warmth`,
      onChange: (v: number) => setWarmth(v), onCommit: () => commit(), track: "m-dim-warmth-track", format: (v: number) => (v < 34 ? L().warm ?? t`Warm` : v > 66 ? L().cool ?? t`Cool` : t`Neutral`), valueText: (v: number) => (v < 34 ? L().warm ?? t`Warm` : v > 66 ? L().cool ?? t`Cool` : t`Neutral`) }) : null)) as Element;
}
