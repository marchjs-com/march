// The motion source of SpiritLevel and DeviceCompass: the device's own sensors (deviceTilt from march/capture), a
// drawn stand-in you move with the pointer or the keys ("demo"), or your own values. A page whose Permissions-Policy
// does not allow motion sensors, a browser without them or a refused permission shows the reason in words and offers
// the stand-in; nothing throws.
//   const s = motionSource(() => props.source); s.kind() · s.tilt.roll() · s.panel((p, ...c) => h(Button, p, ...c), labels)
import "./sensor.css";
import { signal, effect, untrack, onCleanup, type Accessor, type Signal } from "../../core/reactive.ts";
import { h } from "../../dom/h.ts";
import { t, messages } from "../../core/i18n.ts";
import { deviceTilt, policyAllows, statusMessage, type DeviceTilt } from "../../capture/core.ts";

messages("tr", {
  "Motion sensors are off until you turn them on.": "Hareket algılayıcıları siz açana dek kapalı.",
  "Use motion sensors": "Hareket algılayıcılarını kullan",
  "Use the demo": "Deneme modunu kullan",
});

/** Where the angles come from. @tr Açıların kaynağı. */
export type MotionSourceKind = "device" | "demo" | "values";

/** The status texts and buttons of the sensor panel. @tr Algılayıcı panelinin durum metinleri ve düğmeleri. */
export interface SensorLabels { start?: string | undefined; demo?: string | undefined; demoNote?: string | undefined }

export interface MotionSource {
  /** What is in use now ("device" falls back to "demo" when the person picks the stand-in). */
  kind: () => MotionSourceKind;
  /** The device's tilt (only with source "device"). */
  tilt: DeviceTilt | null;
  /** The stand-in's angles (source "demo"): roll, pitch, heading. */
  demo: { roll: Signal<number>; pitch: Signal<number>; heading: Signal<number> };
  /** The status line with Start / Use the demo, drawn with the component's Button (null while live or when not needed). */
  panel: (button: (props: Record<string, unknown>, ...children: unknown[]) => unknown, labels?: SensorLabels) => unknown;
}

/** One motion source for a component: device sensors with a readable fallback, a stand-in, or none (your values). @tr Bir bileşen için tek hareket kaynağı: okunabilir yedekli aygıt algılayıcıları, bir temsilci ya da hiçbiri (kendi değerlerin). */
export function motionSource(source: () => "device" | "demo" | undefined): MotionSource {
  const wanted = untrack(source);
  const tilt = wanted === "device" ? deviceTilt() : null;
  const fallback = signal(false);
  const kind = (): MotionSourceKind => { const s = source(); return s === "device" ? (fallback() ? "demo" : "device") : s === "demo" ? "demo" : "values"; };
  const demo = { roll: signal(0), pitch: signal(0), heading: signal(0) };
  // a page that does not allow the sensors says so at once (no button that cannot work)
  if (tilt && (!policyAllows("accelerometer") || !policyAllows("gyroscope"))) void tilt.start();
  const panel = (button: (props: Record<string, unknown>, ...children: unknown[]) => unknown, L: SensorLabels = {}): unknown => (tilt ? h("div", { class: "m-sensor", hidden: () => kind() !== "device" || tilt.status() === "live" },
    h("p", { class: "m-sensor-msg" }, () => tilt.message() || (L.start ? "" : t`Motion sensors are off until you turn them on.`)),
    h("div", { class: "m-sensor-actions" },
      () => (["idle", "denied", "error"].includes(tilt.status()) ? button({ size: "sm", variant: "primary", onClick: () => void tilt.start() }, L.start ?? t`Use motion sensors`) : null),
      button({ size: "sm", variant: "secondary", onClick: () => fallback.set(true) }, L.demo ?? t`Use the demo`))) : null);
  if (tilt) onCleanup(() => tilt.stop());
  effect(() => { if (kind() === "demo" && untrack(source) === "device") tilt?.stop(); });
  return { kind, tilt, demo, panel };
}

export { statusMessage };
