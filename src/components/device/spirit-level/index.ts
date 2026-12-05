// SpiritLevel (march/device): a bubble level. "bubble": a round bullseye for a phone lying flat (the bubble runs to
// the high side on both axes); "bar": a tube for a phone held on its edge (the bubble moves along it). Within the
// tolerance it snaps to the centre, takes the accent colour, glows once and gives a short buzz. The angles come from
// the device's motion sensors (source="device", with a readable fallback where the page or the browser does not allow
// them), from a stand-in you tilt with the pointer or the arrow keys (source="demo"), or from your own values.
//
// READ prop variant, source, roll, pitch, tolerance, range, readout, haptic, labels, color, motion, onLevel
// STATE dragging (demo), the stand-in's angles (sensor.ts › motionSource)
// DERIVE angles (from the source), level, bubble offset (clamped to the vial)
// ON press + DRAG (demo: tilt with the pointer), key Arrows|Home (demo: tilt by 0.5°, Home levels)
// TIMER frame (demo: a slow idle sway on the motion clock, still under reduced motion)
// ANIMATE glow when it becomes level (play); the bubble glides with a token transition (none under reduced motion)
// ROLE img with a spoken reading (throttled)
// EMIT onLevel
// TRANSLATE every text
import "./spirit-level.css";
import { signal, computed, effect, untrack, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, clamp, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { colorAttr, type ColorToken } from "../../../theme/colors.ts";
import { pointerDrag } from "../../../behaviors/drag/index.ts";
import { haptic as buzz } from "../../../behaviors/haptic/index.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { onFrame } from "../../../motion/engine/clock.ts";
import { throttled } from "../../../ui/spoken.ts";
import { Button } from "../../actions/button/index.ts";
import { motionSource, type SensorLabels } from "../sensor.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** Own texts. @tr Kendi metinler. */
export interface SpiritLevelLabels extends SensorLabels {
  /** The accessible reading: (roll, pitch, level) → text. */
  reading?: ((roll: number, pitch: number, level: boolean) => string) | undefined;
  level?: string | undefined;
  /** The stand-in's hint under the level. */
  hint?: string | undefined;
}

export interface SpiritLevelProps {
  /** "bubble" (default: round, for a phone lying flat) or "bar" (a tube, for a phone on its edge). @tr "bubble" (varsayılan: yuvarlak, düz yatan telefon için) ya da "bar" (bir tüp, kenarı üstünde duran telefon için). */
  variant?: MaybeFn<"bubble" | "bar" | undefined>;
  /** "device": the motion sensors (with a fallback); "demo": a stand-in tilted with the pointer or the arrow keys; none: `roll` / `pitch`. @tr "device": hareket algılayıcıları (yedekli); "demo": işaretçi ya da ok tuşlarıyla eğilen bir temsilci; hiçbiri: `roll` / `pitch`. */
  source?: "device" | "demo" | undefined;
  /** Side-to-side tilt in degrees (+: the right side is lower). @tr Yana eğim, derece (+: sağ taraf aşağıda). */
  roll?: MaybeFn<number | undefined>;
  /** Front-to-back tilt in degrees, bubble only (+: the top edge is lower). @tr Önden arkaya eğim, derece, yalnız bubble (+: üst kenar aşağıda). */
  pitch?: MaybeFn<number | undefined>;
  /** Degrees within which it counts as level (default 1). @tr Düz sayıldığı derece (varsayılan 1). */
  tolerance?: MaybeFn<number | undefined>;
  /** Degrees at the edge of the vial (default 15). @tr Kabın kenarındaki derece (varsayılan 15). */
  range?: MaybeFn<number | undefined>;
  /** The degrees under the level (default true). @tr Terazinin altında dereceler (varsayılan true). */
  readout?: MaybeFn<boolean | undefined>;
  /** A short buzz when it becomes level (default true; silent where there is no vibration). @tr Düz olunca kısa bir titreşim (varsayılan true; titreşim olmayan yerde sessiz). */
  haptic?: boolean | undefined;
  /** Colour token when level (default the accent). @tr Düzken renk belirteci (varsayılan vurgu rengi). */
  color?: ColorToken | undefined;
  /** Called when it becomes level (true) or leaves it (false). @tr Düz olunca (true) ya da düzlükten çıkınca (false) çağrılır. */
  onLevel?: Handler<[level: boolean]> | undefined;
  /** Own texts. @tr Kendi metinler. */
  labels?: SpiritLevelLabels | undefined;
  /** false / "none": no glide, glow or idle sway (reduced motion does the same). @tr false / "none": kayma, parlama ya da boşta salınım yok (azaltılmış hareket de aynısını yapar). */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Extra classes. @tr Ek sınıflar. */
  class?: ClassProp;
}

const fmt = (d: number): string => `${Math.abs(d) < 0.05 ? "0.0" : d.toFixed(1)}°`;

/** `<SpiritLevel source="device" />`, `<SpiritLevel variant="bar" roll={$roll} />` */
export function SpiritLevel(props: SpiritLevelProps): Element {
  const L = (): SpiritLevelLabels => props.labels ?? {};
  const src = motionSource(() => props.source);
  const bar = (): boolean => val(props.variant) === "bar";
  const range = (): number => Math.max(1, val(props.range) ?? 15);
  const dragging = signal(false);
  const roll = computed(() => { const k = src.kind(); return k === "device" ? src.tilt!.roll() : k === "demo" ? src.demo.roll() : val(props.roll) ?? 0; });
  // the device's pitch is 0 upright and −90 lying flat: the bubble wants 0 lying flat
  const pitch = computed(() => { const k = src.kind(); return bar() ? 0 : k === "device" ? src.tilt!.pitch() + 90 : k === "demo" ? src.demo.pitch() : val(props.pitch) ?? 0; });
  const tol = (): number => val(props.tolerance) ?? 1;
  const level = computed(() => Math.abs(roll()) <= tol() && Math.abs(pitch()) <= tol());
  // where the bubble sits, as a share of the vial's radius (−1 … 1): it runs to the high side
  const at = computed(() => {
    if (level()) return { x: 0, y: 0 };
    let x = -roll() / range(), y = -pitch() / range();
    const d = Math.hypot(x, y);
    if (d > 1) { x /= d; y /= d; }
    return { x: clamp(x, -1, 1), y: bar() ? 0 : clamp(y, -1, 1) };
  });
  const spoken = throttled(() => (L().reading ?? ((r, p, lv) => (lv ? (L().level ?? t`Level`) : bar() ? t`Tilted ${fmt(r)}` : t`Tilted ${fmt(r)} side to side, ${fmt(p)} front to back`)))(roll(), pitch(), level()));

  const glow = h("span", { class: "m-spirit-glow", "aria-hidden": "true" }) as HTMLElement;
  const bubble = h("span", { class: "m-spirit-bubble", style: () => ({ "--m-spirit-x": String(at().x), "--m-spirit-y": String(at().y) }) }) as HTMLElement;
  const vial = h("div", { class: "m-spirit-vial", "aria-hidden": "true" },
    h("span", { class: "m-spirit-ring is-outer" }), h("span", { class: "m-spirit-ring is-inner" }),
    h("span", { class: "m-spirit-cross is-h" }), h("span", { class: "m-spirit-cross is-v" }), glow, bubble) as HTMLElement;

  let was: boolean | null = null;
  effect(() => {
    const on = level();
    if (was !== null && on !== was) {
      untrack(() => props.onLevel?.(on));
      if (on) {
        if (props.haptic !== false) buzz("success");
        if (!still(props.motion)) play(glow, { opacity: [0, 0.85, 0], transform: ["scale(.5)", "scale(1.4)", "scale(1.7)"] }, { duration: 560, easing: "out" });
      }
    }
    was = on;
  });

  // the stand-in: the pointer tilts it (the bubble follows the pointer's opposite), the keys nudge it, and when nobody
  // touches it a slow sway on the motion clock (an endless loop: still under reduced motion and "Stop all")
  const demo = (): boolean => src.kind() === "demo";
  const setFrom = (clientX: number, clientY: number): void => {
    const r = vial.getBoundingClientRect(), R = Math.max(1, Math.min(r.width, r.height) / 2);
    const dx = (clientX - (r.left + r.width / 2)) / R, dy = (clientY - (r.top + r.height / 2)) / R;
    src.demo.roll.set(clamp(-dx, -1, 1) * range()); if (!bar()) src.demo.pitch.set(clamp(-dy, -1, 1) * range());
  };
  effect(() => {
    if (!demo() || dragging() || still(props.motion)) return;
    let phase = 0;
    const r0 = untrack(src.demo.roll), p0 = untrack(src.demo.pitch);
    onCleanup(onFrame((_t, dt) => {
      phase += dt / 1000;
      const ease = Math.min(1, phase / 2.5);
      src.demo.roll.set(r0 * (1 - ease) + Math.sin(phase * 0.9) * 2.2 * ease);
      if (!bar()) src.demo.pitch.set(p0 * (1 - ease) + Math.cos(phase * 0.7) * 1.6 * ease);
    }));
  });
  const onKeyDown = (e: KeyboardEvent): void => {
    if (!demo()) return;
    const step = e.shiftKey ? 2 : 0.5, r = src.demo.roll, p = src.demo.pitch;
    const k = e.key;
    if (k === "ArrowLeft") r.set(clamp(r.peek() + step, -range(), range()));
    else if (k === "ArrowRight") r.set(clamp(r.peek() - step, -range(), range()));
    else if (k === "ArrowUp" && !bar()) p.set(clamp(p.peek() + step, -range(), range()));
    else if (k === "ArrowDown" && !bar()) p.set(clamp(p.peek() - step, -range(), range()));
    else if (k === "Home") { r.set(0); p.set(0); }
    else return;
    e.preventDefault();
    dragging.set(true);
  };

  return h("div", {
    class: () => cx("m-spirit", bar() ? "is-bar" : "is-bubble", level() && "is-level", demo() && "is-demo", still(props.motion) && "is-still", val(props.class)),
    "data-m-color": colorAttr(props.color),
  },
    h("div", {
      class: "m-spirit-face", role: "img", "aria-label": spoken, tabindex: () => (demo() ? "0" : null),
      "aria-description": () => (demo() ? L().hint ?? t`Demo: drag or use the arrow keys to tilt it; Home levels it.` : null),
      onPointerDown: (e: PointerEvent) => {
        if (!demo()) return;
        dragging.set(true);
        setFrom(e.clientX, e.clientY);
        pointerDrag(e, { threshold: 0, onMove: (p) => setFrom(p.clientX, p.clientY) });
      },
      onKeyDown,
    }, vial),
    () => (val(props.readout) === false ? null : h("p", { class: "m-spirit-read", "aria-hidden": "true" },
      () => (level() ? L().level ?? t`Level` : bar() ? fmt(roll()) : `${fmt(roll())} · ${fmt(pitch())}`))),
    () => (demo() ? h("p", { class: "m-spirit-hint" }, L().hint ?? t`Demo: drag or use the arrow keys to tilt it; Home levels it.`) : null),
    src.panel((p, ...c) => h(Button, p, ...c), L())) as Element;
}
