// LevelIndicator (march/capture): a horizon line over a viewfinder that turns with the camera's roll. Within `tolerance`
// it snaps straight, takes the accent colour and glows once; an optional dot shows the pitch. `source="device"` reads
// the device's own motion sensors (deviceTilt from march/capture): a button starts them (iOS asks from a tap) and a
// blocked or refused sensor shows the readable message instead of a browser error.
import "./level-indicator.css";
import { effect } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, clamp, type MaybeFn, type ClassProp } from "../../../ui/util.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { deviceTilt, type DeviceTilt } from "../../../capture/core.ts";
import { Button } from "../../actions/button/index.ts";
import type { ColorToken } from "../../../theme/colors.ts";
import tr from "./tr.ts";

messages("tr", tr);

export interface LevelIndicatorProps {
  /** Side-to-side tilt in degrees (+ = clockwise, the right side lower); ignored with source="device". @tr Yana eğim, derece (+ = saat yönü, sağ taraf aşağıda); source="device" ile yok sayılır. */
  roll?: MaybeFn<number | null | undefined>;
  /** Forward / back tilt in degrees for the dot (0 = upright); true = the device's own pitch; null = no dot. @tr Nokta için ileri / geri eğim, derece (0 = dik); true = aygıtın kendi eğimi; null = nokta yok. */
  pitch?: MaybeFn<number | true | null | undefined>;
  /** Degrees within which it counts as level (it snaps). Default 1.5. @tr Düz sayıldığı derece aralığı (yapışır). Varsayılan 1,5. */
  tolerance?: MaybeFn<number | undefined>;
  /** "device": read the device's motion sensors itself. @tr "device": aygıtın hareket algılayıcılarını kendisi okur. */
  source?: "device" | undefined;
  /** Text of the button that starts the sensors (source="device"). Default "Use motion sensors". @tr Algılayıcıları başlatan düğmenin metni (source="device"). Varsayılan "Use motion sensors". */
  startLabel?: MaybeFn<string | undefined>;
  /** The accessible name for a roll: (degrees, level) → text. Default "Level" / "Tilted 4° to the right". @tr Bir eğim için erişilebilir ad: (derece, düz) → metin. Varsayılan "Level" / "Tilted 4° to the right". */
  label?: ((roll: number, level: boolean) => string) | undefined;
  /** Colour token when level. Default the accent. @tr Düzken renk belirteci. Varsayılan vurgu rengi. */
  color?: MaybeFn<ColorToken | undefined>;
  /** false / "none": no smoothing and no glow (reduced motion does the same). @tr false / "none": yumuşatma ve parlama yok (azaltılmış hareket de aynısını yapar). */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Extra class. @tr Ek sınıf. */
  class?: ClassProp;
}

const defaultLabel = (r: number, level: boolean): string => {
  if (level) return t`Level`;
  const d = Math.round(Math.abs(r));
  return r > 0 ? t`Tilted ${d}° to the right` : t`Tilted ${d}° to the left`;
};

/** `<LevelIndicator roll={$roll} />`, `<LevelIndicator source="device" pitch />` */
export function LevelIndicator(props: LevelIndicatorProps): Element {
  const tilt: DeviceTilt | null = props.source === "device" ? deviceTilt() : null;
  const roll = (): number => (tilt ? tilt.roll() : val(props.roll) ?? 0);
  const tol = (): number => val(props.tolerance) ?? 1.5;
  const level = (): boolean => Math.abs(roll()) <= tol();
  const pitch = (): number | null => { const p = val(props.pitch); return p === true ? (tilt ? tilt.pitch() : null) : p ?? null; };

  const glow = h("span", { class: "m-level-glow", "aria-hidden": "true" }) as HTMLElement;
  const dial = h("div", { class: "m-level-dial", "aria-hidden": "true" },
    h("span", { class: "m-level-stub is-start" }),
    h("span", { class: "m-level-line", style: () => ({ transform: `rotate(${level() ? 0 : -clamp(roll(), -90, 90)}deg)` }) }),
    h("span", { class: "m-level-stub is-end" }),
    glow,
    h("span", { class: "m-level-dot", hidden: () => pitch() == null, style: () => ({ transform: `translateY(${clamp((pitch() ?? 0) * 1.2, -36, 36)}px)` }) }));

  let was: boolean | null = null;
  effect(() => {
    const on = level();
    if (was === false && on && !still(props.motion)) play(glow, { opacity: [0, 0.9, 0], transform: ["scale(.6)", "scale(1.6)", "scale(1.9)"] }, { duration: 520, easing: "out" });
    was = on;
  });

  const status = tilt ? h("div", { class: "m-level-status", hidden: () => tilt.status() === "live" },
    () => (tilt.message() ? h("p", { class: "m-level-msg" }, tilt.message) : null),
    () => (["idle", "denied", "error"].includes(tilt.status()) ? h(Button, { size: "sm", variant: "secondary", onClick: () => void tilt.start() }, () => val(props.startLabel) ?? t`Use motion sensors`) : null)) : null;

  return h("div", {
    class: () => cx("m-level", level() && "is-level", still(props.motion) && "is-still", val(props.class)),
    "data-m-color": () => val(props.color) ?? null,
    role: "img",
    "aria-label": () => (props.label ?? defaultLabel)(roll(), level()),
  }, dial, status);
}
