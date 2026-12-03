// JogWheel (march/media): a DJ-style scrub wheel. Drag around it to scrub (angle → seconds, `secondsPerTurn`), let
// go with a flick and it coasts on (a fling played on the motion engine, slowing to rest); detent ticks; with `spin`
// it turns with playback like a record (its angle follows the time, on the motion clock; still under reduced
// motion). role="slider" over the time; arrows move a detent, Page keys a turn. With a `player` it seeks it (and
// pauses it while held); without one `bind:value` in seconds.
import "./jog-wheel.css";
import { signal, untrack, computed } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { model, ctl, uid, labelledBy, cx, type ControlProps } from "../../../forms/util.ts";
import { clamp, isRtl, val, type Handler, type MaybeFn } from "../../../core/util.ts";
import { colorAttr, type ColorToken } from "../../../theme/colors.ts";
import { locked } from "../../../ui/behave.ts";
import { formatDuration } from "../../../ui/format.ts";
import { track as trackPointer, arrowStep } from "../../../behaviors/drag/index.ts";
import { fling } from "../../../behaviors/swipe/index.ts";
import { animateValue } from "../../../motion/engine/value.ts";
import { still } from "../../../motion/engine/parts.ts";
import { t } from "../../../core/i18n.ts";
import type { Playback } from "../../../motion/engine/playback.ts";
import type { MediaPlayer } from "../../../av/types.ts";

export type JogWheelSize = "sm" | "md" | "lg";

export interface JogWheelProps extends ControlProps<number> {
  /** The player it seeks and reads (time, duration, playing). @tr Sardığı ve okuduğu oynatıcı (zaman, süre, çalıyor). */
  player?: MediaPlayer | null | undefined;
  /** Length in seconds (default the player's; without either there is no end). @tr Saniye cinsinden uzunluk (varsayılan oynatıcınınki; ikisi de yoksa sonu yok). */
  duration?: number | undefined;
  /** Seconds one full turn scrubs (default 8). @tr Tam bir turun sardığı saniye (varsayılan 8). */
  secondsPerTurn?: number | undefined;
  /** Detent ticks per turn; an arrow key moves one (default 24, 0 hides the ticks). @tr Tur başına çentik; ok tuşu bir çentik oynatır (varsayılan 24, 0 çentikleri gizler). */
  detents?: number | undefined;
  /** Turn with playback like a record (default true; still under reduced motion). @tr Kayıt gibi çalarken dön (varsayılan true; azaltılmış harekette durur). */
  spin?: boolean | undefined;
  /** Coast on after a flick (default true). @tr Fırlatınca dönmeye devam et (varsayılan true). */
  momentum?: boolean | undefined;
  /** How long a fling coasts at most, in ms (default 900). @tr Bir fırlatmanın en çok kaç ms süreceği (varsayılan 900). */
  coast?: number | undefined;
  /** Pause the player while the wheel is held, play again after (default true). @tr Teker tutulurken oynatıcıyı duraklat, sonra yeniden çal (varsayılan true). */
  pauseWhileScrub?: boolean | undefined;
  /** "sm" (120 px), "md" (160 px, default), "lg" (220 px) or px. @tr "sm" (120 px), "md" (160 px, varsayılan), "lg" (220 px) ya da px. */
  size?: JogWheelSize | number | undefined;
  /** Theme colour of the marker and the ring. @tr İşaretin ve halkanın tema rengi. */
  color?: ColorToken | undefined;
  /** Visible name under the wheel (also its accessible name). @tr Tekerin altındaki görünür ad (erişilebilir adı da). */
  label?: unknown;
  /** The middle: `(seconds) => node`, a node, or `false`; default the time. @tr Orta: `(saniye) => düğüm`, bir düğüm ya da `false`; varsayılan zaman. */
  center?: unknown;
  /** Text of a time (default "1:23"). @tr Bir zamanın metni (varsayılan "1:23"). */
  format?: ((seconds: number) => string) | undefined;
  /** Spoken value (default "1:23 of 4:05"). @tr Seslendirilen değer (varsayılan "1:23 of 4:05"). */
  valueText?: ((seconds: number, duration: number) => string) | undefined;
  /** The grooves of the platter (default true). @tr Tablanın olukları (varsayılan true). */
  grooves?: boolean | undefined;
  /** Motion: spin and coasting on, or `false` / "none". @tr Hareket: dönme ve süzülme açık ya da `false` / "none". */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Spoken role name (default "jog wheel"). @tr Seslendirilen rol adı (varsayılan "jog wheel"). */
  roleDescription?: string | undefined;
  /** Called when a scrub starts (press). @tr Bir sarma başlayınca (basış) çağrılır. */
  onScrubStart?: Handler<[seconds: number]> | undefined;
  /** Called when a scrub has ended (after coasting). @tr Bir sarma bitince (süzülmeden sonra) çağrılır. */
  onScrubEnd?: Handler<[seconds: number]> | undefined;
}

const SIZES: Record<JogWheelSize, number> = { sm: 120, md: 160, lg: 220 };

/** DJ-style scrub wheel. `<JogWheel player={p} secondsPerTurn={4} />` */
export function JogWheel(props: JogWheelProps): Element {
  const p = (): MediaPlayer | null => props.player ?? null;
  const [getT, setT] = model(props, 0);
  const duration = (): number => { const d = props.duration ?? p()?.duration(); return d != null && Number.isFinite(d) && d > 0 ? d : Infinity; };
  const time = (): number => clamp(Number(p()?.time() ?? getT()) || 0, 0, duration());
  const spt = (): number => (props.secondsPerTurn && props.secondsPerTurn > 0 ? props.secondsPerTurn : 8);
  const detents = (): number => clamp(Math.round(props.detents ?? 24), 0, 120);
  const fmt = (s: number): string => (props.format ? props.format(s) : formatDuration(s * 1000));
  const seek = (s: number): number => {
    const next = clamp(s, 0, duration());
    if (next === untrack(time)) return next;
    p()?.seek(next);
    setT(next);
    return next;
  };
  // the angle: with spin it is the time (a record); otherwise only the scrubs turn it
  const scrubAngle = signal(0);
  const dragging = signal(false);
  const spinning = (): boolean => props.spin !== false && !still(props.motion);
  const angle = computed(() => (spinning() ? (time() / spt()) * 360 : scrubAngle()));
  const turnBy = (deg: number): boolean => {
    const before = untrack(time), after = seek(before + (deg / 360) * spt());
    scrubAngle.set(untrack(scrubAngle) + ((after - before) / spt()) * 360);
    return after !== before || deg === 0;
  };

  // hold: pause while scrubbing, play again when the scrub (and its coast) has ended
  let resume = false, coasting: Playback | null = null;
  const begin = (): void => {
    const was = coasting; coasting = null; was?.cancel();
    if (!dragging.peek()) props.onScrubStart?.(untrack(time));
    const pl = p();
    if (pl && props.pauseWhileScrub !== false && untrack(pl.playing)) { resume = true; pl.pause(); }
  };
  const end = (): void => {
    dragging.set(false);
    props.onScrubEnd?.(untrack(time));
    if (resume) { resume = false; void p()?.play(); }
  };

  const labelId = uid("m-jog-l");
  const c = ctl(props);
  const tickList = (): unknown => {
    const n = detents();
    if (!n) return null;
    return h("svg", { class: "m-jog-ticks", viewBox: "0 0 100 100", "aria-hidden": "true", focusable: "false" },
      Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2, big = i % Math.max(1, Math.round(n / 4)) === 0;
        const r0 = big ? 45.5 : 47, r1 = 49.5;
        return h("line", { class: cx("m-jog-tick", big && "is-major"), x1: (50 + r0 * Math.sin(a)).toFixed(2), y1: (50 - r0 * Math.cos(a)).toFixed(2), x2: (50 + r1 * Math.sin(a)).toFixed(2), y2: (50 - r1 * Math.cos(a)).toFixed(2) });
      }));
  };
  const centre = (): unknown => {
    const ce = props.center;
    if (ce === false) return null;
    if (typeof ce === "function") return (ce as (s: number) => unknown)(time());
    return ce ?? h("span", { class: "m-jog-time" }, fmt(time()));
  };
  const platter = h("div", { class: () => cx("m-jog-platter", props.grooves === false && "no-grooves"), style: () => ({ rotate: `${(angle() % 360).toFixed(2)}deg` }) },
    h("span", { class: "m-jog-marker" })) as HTMLElement;

  const dial = h("div", {
    ...c, disabled: null, name: null, required: null, role: "slider", class: "m-jog-dial",
    tabindex: () => (props.disabled ? "-1" : "0"),
    "aria-roledescription": () => props.roleDescription ?? t`jog wheel`,
    "aria-valuemin": "0", "aria-valuemax": () => (Number.isFinite(duration()) ? String(Math.round(duration() * 100) / 100) : null),
    "aria-valuenow": () => String(Math.round(time() * 100) / 100),
    "aria-valuetext": () => {
      const d = duration();
      if (props.valueText) return props.valueText(time(), d);
      return Number.isFinite(d) ? t`${fmt(time())} of ${fmt(d)}` : fmt(time());
    },
    "aria-disabled": () => (props.disabled ? "true" : null), "aria-readonly": () => (props.readonly ? "true" : null),
    "aria-labelledby": () => labelledBy(props) ?? (props.label != null && props.label !== false && !c["aria-label"]() ? labelId : null),
    onKeyDown: (e: KeyboardEvent) => {
      if (locked(props)) return;
      const k = arrowStep(e, isRtl(dial));
      if (!k) return;
      e.preventDefault();
      if (k.home || k.end) { const before = untrack(time); const after = seek(k.home ? 0 : duration()); scrubAngle.set(untrack(scrubAngle) + ((after - before) / spt()) * 360); return; }
      const page = e.key === "PageUp" || e.key === "PageDown";
      const units = k.dx - k.dy;
      // a detent per arrow (Shift: ten), a whole turn per Page key
      turnBy(page ? Math.sign(units) * 360 : units * (360 / (detents() || 24)));
    },
  }, tickList(), platter, h("span", { class: "m-jog-sheen", "aria-hidden": "true" }), h("div", { class: "m-jog-center" }, centre)) as HTMLElement;

  // drag around the centre: the change of angle scrubs; the last ~80 ms give the release velocity for the coast
  let last = 0, samples: { a: number; t: number }[] = [];
  const pAngle = (q: { px: number; py: number; rect: DOMRect }): number => (Math.atan2(q.px - q.rect.width / 2, -(q.py - q.rect.height / 2)) * 180) / Math.PI;
  let acc = 0;
  trackPointer(dial, {
    clamp: false,
    onStart: (q) => {
      if (locked(props)) return false;
      dial.focus({ preventScroll: true });
      begin();
      dragging.set(true);
      last = pAngle(q); acc = 0; samples = [{ a: 0, t: q.event.timeStamp }];
    },
    onMove: (q) => {
      const a = pAngle(q);
      let d = a - last; if (d > 180) d -= 360; else if (d < -180) d += 360;
      last = a; acc += d;
      samples.push({ a: acc, t: q.event.timeStamp });
      while (samples.length > 2 && q.event.timeStamp - samples[0]!.t > 80) samples.shift();
      if (d) turnBy(d);
    },
    onEnd: (q) => {
      const s0 = samples[0], dt = s0 ? q.event.timeStamp - s0.t : 0;
      const v = s0 && dt > 0 && dt < 200 ? (acc - s0.a) / dt : 0; // degrees per ms
      if (props.momentum === false || still(props.motion) || Math.abs(v) < 0.05) { end(); return; }
      // coast: play the fling's extra angle on the engine, easing out to rest; an edge stops it
      const extra = fling(0, v, 320, 3);
      let prev = 0;
      const me = coasting = animateValue(0, extra, {
        duration: clamp(Math.abs(extra) * 2, 240, props.coast ?? 900), easing: "out",
        onUpdate: (x) => { const d = x - prev; prev = x; if (!turnBy(d) && coasting === me) { coasting = null; me.cancel(); end(); } },
      });
      void me.finished.then(() => { if (coasting === me) { coasting = null; end(); } });
    },
  });

  const px = (): number => { const s = props.size ?? "md"; return typeof s === "number" ? s : SIZES[s] ?? 160; };
  const size = props.size ?? "md";
  return h("div", {
    class: () => cx("m-jog", typeof size === "string" && `m-jog-${size}`, dragging() && "is-dragging", spinning() && p()?.playing() && "is-playing", locked(props) && "is-locked", val(props.class)),
    "data-m-color": () => colorAttr(props.color), style: () => ({ "--m-jog-size": `${px()}px` }),
  }, dial, props.label == null || props.label === false ? null : h("span", { class: "m-jog-label", id: labelId }, props.label)) as Element;
}
