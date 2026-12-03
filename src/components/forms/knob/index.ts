// Knob: a rotary control (role="slider"): drag up / right (or around), wheel, keyboard, double click resets. Bipolar
// mode draws the arc from the centre (balance, EQ gain). The arc and ticks are SVG, the cap turns with `rotate` and
// glides on the motion engine (a stiff spring), so a key press or a reset moves it smoothly; reduced motion jumps.
import "./knob.css";
import { untrack, signal } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { model, ctl, cx, uid, labelledBy, type ControlProps } from "../../../forms/util.ts";
import { colorAttr, type ColorToken } from "../../../theme/colors.ts";
import { clamp, isRtl, val, type Handler, type MaybeFn } from "../../../core/util.ts";
import { locked } from "../../../ui/behave.ts";
import { track as trackPointer, arrowStep } from "../../../behaviors/drag/index.ts";
import { track as follow } from "../../../motion/engine/value.ts";
import { still } from "../../../motion/engine/parts.ts";
import { t } from "../../../core/i18n.ts";

export type KnobSize = "sm" | "md" | "lg";

export interface KnobProps extends ControlProps<number> {
  /** Smallest value (default 0). @tr En küçük değer (varsayılan 0). */
  min?: number | undefined;
  /** Largest value (default 100). @tr En büyük değer (varsayılan 100). */
  max?: number | undefined;
  /** Step between values (default 1); keys move one step. @tr Değerler arasındaki adım (varsayılan 1); tuşlar bir adım oynatır. */
  step?: number | undefined;
  /** The value a double click (and Delete) resets to (default: the centre when bipolar, else `min`). @tr Çift tıklamanın (ve Delete'in) döndürdüğü değer (varsayılan: bipolar ise orta, değilse `min`). */
  default?: number | undefined;
  /** The arc grows from the centre (0, or the middle of the range): balance, EQ gain, pan. @tr Yay ortadan büyür (0 ya da aralığın ortası): denge, EQ kazancı, pan. */
  bipolar?: boolean | undefined;
  /** Degrees the knob turns from `min` to `max` (default 270). @tr `min`'den `max`'a dönüş açısı (varsayılan 270). */
  sweep?: number | undefined;
  /** "sm" (40 px), "md" (56 px, default), "lg" (80 px) or a size in px. @tr "sm" (40 px), "md" (56 px, varsayılan), "lg" (80 px) ya da px cinsinden boyut. */
  size?: KnobSize | number | undefined;
  /** Theme colour of the arc and the pointer. @tr Yayın ve göstergenin tema rengi. */
  color?: ColorToken | undefined;
  /** Visible name under the knob (also its accessible name); a node works too. @tr Düğmenin altındaki görünür ad (erişilebilir adı da); düğüm de olabilir. */
  label?: unknown;
  /** Text of the value under the knob (default the number). @tr Düğmenin altındaki değerin metni (varsayılan sayı). */
  format?: ((v: number) => unknown) | undefined;
  /** The value under the knob: `false` removes it. @tr Düğmenin altındaki değer: `false` kaldırır. */
  showValue?: boolean | undefined;
  /** Spoken value (`aria-valuetext`), e.g. `(v) => v + " dB"`; default: `format` when it gives text. @tr Seslendirilen değer (`aria-valuetext`); varsayılan: metin veriyorsa `format`. */
  valueText?: ((v: number) => string) | undefined;
  /** Tick marks around the knob: a count (2+), or 0 / false for none (default 0). @tr Düğmenin çevresindeki çentikler: sayı (2+) ya da hiç yok için 0 / false (varsayılan 0). */
  ticks?: number | boolean | undefined;
  /** The value arc: `false` hides it (the track too). @tr Değer yayı: `false` gizler (izi de). */
  arc?: boolean | undefined;
  /** The mark on the cap: "line" (default), "dot", `false`, or your own node. @tr Kapaktaki işaret: "line" (varsayılan), "dot", `false` ya da kendi düğümün. */
  pointer?: "line" | "dot" | false | (string & {}) | object | undefined;
  /** How a drag turns it: "linear" (default: up or toward the inline end raises) or "circular" (follow the pointer around). @tr Sürükleme nasıl çevirir: "linear" (varsayılan: yukarı ya da satır sonuna doğru artırır) ya da "circular" (işaretçiyi çevresinde izler). */
  drag?: "linear" | "circular" | undefined;
  /** Pixels of linear drag for the whole range (default 200); Shift drags ten times finer. @tr Tüm aralık için doğrusal sürükleme pikseli (varsayılan 200); Shift on kat ince sürükler. */
  sensitivity?: number | undefined;
  /** The mouse wheel turns it while the pointer is over it (default true); Shift is finer. @tr Fare tekerleği üzerindeyken çevirir (varsayılan true); Shift daha ince. */
  wheel?: boolean | undefined;
  /** Motion of the cap and arc: on (default, a spring glide), or `false` / "none" (jump). Reduced motion always jumps. @tr Kapak ve yayın hareketi: açık (varsayılan, yaylı kayma) ya da `false` / "none" (sıçrar). Azaltılmış harekette her zaman sıçrar. */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Spoken role name (default "knob"). @tr Seslendirilen rol adı (varsayılan "knob"). */
  roleDescription?: string | undefined;
  /** Called once when a change is finished (drag released, key, wheel step, reset), after `onChange`. @tr Bir değişiklik bitince (sürükleme bırakılınca, tuş, tekerlek adımı, sıfırlama) `onChange`'den sonra bir kez çağrılır. */
  onCommit?: Handler<[v: number]> | undefined;
}

const SIZES: Record<KnobSize, number> = { sm: 40, md: 56, lg: 80 };
const decimals = (n: number): number => { const s = String(n); const i = s.indexOf("."); return i < 0 ? 0 : s.length - i - 1; };
// a point on the dial circle at `deg` from twelve o'clock, clockwise (SVG box 0–100)
const at = (deg: number, r: number): string => { const a = (deg * Math.PI) / 180; return `${(50 + r * Math.sin(a)).toFixed(2)} ${(50 - r * Math.cos(a)).toFixed(2)}`; };

/** Rotary control: drag, wheel, keys, double click resets. `<Knob bind:value={$gain} min={-12} max={12} bipolar label="Gain" />` */
export function Knob(props: KnobProps): Element {
  const min = (): number => props.min ?? 0, max = (): number => Math.max(props.max ?? 100, min());
  const step = (): number => (props.step && props.step > 0 ? props.step : 1);
  const origin = (): number => { const lo = min(), hi = max(); return lo < 0 && hi > 0 ? 0 : (lo + hi) / 2; };
  const reset = (): number => props.default ?? (props.bipolar ? origin() : min());
  const [get, setRaw] = model(props, untrack(reset));
  const snap = (v: number): number => {
    const lo = min(), s = step();
    return clamp(Number((Math.round((v - lo) / s) * s + lo).toFixed(decimals(s) + 2)), lo, max());
  };
  const value = (): number => clamp(Number(get()) || 0, min(), max());
  const set = (v: number, commit = false): void => {
    if (locked(props)) return;
    const next = snap(v);
    if (next !== untrack(value)) setRaw(next);
    if (commit) props.onCommit?.(next);
  };
  const sweep = (): number => clamp(props.sweep ?? 270, 30, 360);
  const frac = (v: number): number => { const span = max() - min(); return span ? (v - min()) / span : 0; };
  // the cap and the arc follow the value on the engine (velocity carries across quick key presses)
  const shown: () => number = still(props.motion) ? value : follow(value, { spring: { stiffness: 380, damping: 34, precision: 0.001 } });
  const angle = (): number => -sweep() / 2 + frac(shown()) * sweep();

  const px = (): number => { const s = props.size ?? "md"; return typeof s === "number" ? s : SIZES[s] ?? 56; };
  const text = (): string => { const f = props.format?.(value()); return typeof f === "string" || typeof f === "number" ? String(f) : String(Number(value().toFixed(decimals(step())))); };
  const labelId = uid("m-knob-l");
  const c = ctl(props);
  const dragging = signal(false);

  // the arc: one path over the whole sweep (pathLength 100); the value part is a dash from the start (or the centre)
  const R = 42;
  const sweepPath = (): string => { const s = sweep(), a0 = -s / 2, a1 = s / 2 - (s >= 360 ? 0.01 : 0); return `M ${at(a0, R)} A ${R} ${R} 0 ${s > 180 ? 1 : 0} 1 ${at(a1, R)}`; };
  const span = (): [number, number] => { const f = frac(shown()); if (!props.bipolar) return [0, f]; const o = frac(origin()); return [Math.min(o, f), Math.max(o, f)]; };
  const tickCount = (): number => { const n = props.ticks; return n === true ? 11 : typeof n === "number" && n >= 2 ? Math.min(Math.round(n), 64) : 0; };

  const svg = h("svg", { class: "m-knob-svg", viewBox: "0 0 100 100", "aria-hidden": "true", focusable: "false" },
    props.arc === false ? null : [
      h("path", { class: "m-knob-track", d: sweepPath, pathLength: "100" }),
      h("path", { class: "m-knob-arc", d: sweepPath, pathLength: "100",
        "stroke-dasharray": () => { const [a, b] = span(); return `${((b - a) * 100).toFixed(2)} 200`; },
        "stroke-dashoffset": () => (-span()[0] * 100).toFixed(2) }),
    ],
    () => {
      const n = tickCount();
      if (!n) return null;
      return h("g", { class: "m-knob-ticks" }, Array.from({ length: n }, (_, i) => {
        const f = i / (n - 1), deg = -sweep() / 2 + f * sweep();
        const on = (): boolean => { const [a, b] = span(); return f >= a - 1e-6 && f <= b + 1e-6; };
        return h("path", { class: () => cx("m-knob-tick", on() && "is-on"), d: `M ${at(deg, 47)} L ${at(deg, 50)}` });
      }));
    });

  const pointer = props.pointer === undefined ? "line" : props.pointer;
  const cap = h("span", { class: "m-knob-cap", style: () => ({ rotate: `${angle().toFixed(2)}deg` }) },
    pointer === false ? null : pointer === "line" || pointer === "dot" ? h("span", { class: `m-knob-pointer m-knob-pointer-${pointer}` }) : pointer);

  const dial = h("div", {
    ...c, disabled: null, name: null, required: null, role: "slider", class: "m-knob-dial",
    tabindex: () => (props.disabled ? "-1" : "0"),
    "aria-roledescription": () => props.roleDescription ?? t`knob`,
    "aria-valuemin": min, "aria-valuemax": max, "aria-valuenow": value,
    "aria-valuetext": () => (props.valueText ? props.valueText(value()) : props.format && typeof props.format(value()) === "string" ? text() : null),
    "aria-disabled": () => (props.disabled ? "true" : null), "aria-readonly": () => (props.readonly ? "true" : null),
    "aria-labelledby": () => labelledBy(props) ?? (props.label != null && props.label !== false && !c["aria-label"]() ? labelId : null),
    onKeyDown: (e: KeyboardEvent) => {
      if (locked(props)) return;
      if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); set(reset(), true); return; }
      const k = arrowStep(e, isRtl(dial));
      if (!k) return;
      e.preventDefault();
      const s = step(), span = max() - min();
      // arrows: one step (Shift ten); Page keys: a tenth of the range
      const page = e.key === "PageUp" || e.key === "PageDown";
      const units = k.dx - k.dy;
      set(k.home ? min() : k.end ? max() : untrack(value) + (page ? Math.sign(units) * Math.max(s, span / 10) : units * s), true);
    },
    onDblClick: () => set(reset(), true),
    onWheel: (e: WheelEvent) => {
      if (props.wheel === false || locked(props)) return;
      const d = e.deltaY || e.deltaX;
      if (!d) return;
      e.preventDefault();
      // a notch moves a fiftieth of the range (Shift: one step)
      set(untrack(value) + (d < 0 ? 1 : -1) * step() * (e.shiftKey ? 1 : Math.max(1, Math.round((max() - min()) / step() / 50))), true);
    },
  }, svg, cap) as HTMLElement;

  // drag: incremental (a press never jumps); Shift is ten times finer
  let acc = 0, lastX = 0, lastY = 0, lastA = 0;
  const pAngle = (p: { px: number; py: number; rect: DOMRect }): number => (Math.atan2(p.px - p.rect.width / 2, -(p.py - p.rect.height / 2)) * 180) / Math.PI;
  trackPointer(dial, {
    clamp: false,
    onStart: (p) => {
      if (locked(props)) return false;
      dial.focus({ preventScroll: true });
      acc = untrack(value); lastX = p.px; lastY = p.py; lastA = pAngle(p);
      dragging.set(true);
    },
    onMove: (p) => {
      const fine = p.event.shiftKey ? 0.1 : 1, range = max() - min();
      if (props.drag === "circular") {
        const a = pAngle(p);
        let d = a - lastA; if (d > 180) d -= 360; else if (d < -180) d += 360;
        lastA = a;
        acc += (d / sweep()) * range * fine;
      } else {
        const dx = (p.px - lastX) * (isRtl(dial) ? -1 : 1), dy = p.py - lastY;
        lastX = p.px; lastY = p.py;
        acc += ((dx - dy) / (props.sensitivity ?? 200)) * range * fine;
      }
      acc = clamp(acc, min(), max());
      set(acc);
    },
    onEnd: () => { dragging.set(false); props.onCommit?.(untrack(value)); },
  });

  const size = props.size ?? "md";
  return h("div", {
    class: () => cx("m-knob", typeof size === "string" && `m-knob-${size}`, props.bipolar && "is-bipolar", props.drag === "circular" && "is-circular", dragging() && "is-dragging", locked(props) && "is-locked", val(props.class)),
    "data-m-color": () => colorAttr(props.color), style: () => ({ "--m-knob-size": `${px()}px` }),
  },
  dial,
  props.showValue === false ? null : h("output", { class: "m-knob-value", for: () => dial.id || null, "aria-hidden": "true" }, () => (props.format ? props.format(value()) : text())),
  props.label == null || props.label === false ? null : h("span", { class: "m-knob-label", id: labelId }, props.label),
  props.name ? h("input", { type: "hidden", name: props.name, value: () => String(value()) }) : null) as Element;
}
