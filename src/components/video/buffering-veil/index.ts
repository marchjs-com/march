// BufferingVeil (march/video): the full-cover buffering indicator of a player. It appears only when the player has
// been waiting for data longer than `delay` (a short stall never flashes), dims the picture, and draws a fluid
// indicator: "liquid" (soft blobs in the theme's colours that orbit and merge through an SVG goo filter), "ring" or
// "pulse". Every loop runs on the motion engine; with `motion={false}` or reduced motion it stands still.
//
// READ prop player | active, delay, variant, dim, label, motion
// DERIVE want = player.waiting() | active
// STATE shown (want for longer than delay)            [later()]
// RENDER div, svg (goo filter, blobs; pulse waves)
// COMPOSE Spinner (ring)
// ROLE status ARIA label
// ANIMATE (endless orbit / scale loops)               [play() iterations Infinity]
// RESPECT reduced-motion                              [still(props.motion)]
// TRANSLATE text
import "./buffering-veil.css";
import { h } from "../../../dom/h.ts";
import { signal, effect, untrack, onCleanup } from "../../../core/reactive.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, type MaybeFn, type ClassProp } from "../../../ui/util.ts";
import { uid, later } from "../../../core/util.ts";
import { play, type Played } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { Spinner } from "../../feedback/spinner/index.ts";
import type { MediaPlayer } from "../../../av/types.ts";
import tr from "./tr.ts";

messages("tr", tr);

export interface BufferingVeilProps {
  /** The player (march/av MediaPlayer): shows while it waits for data. @tr Oynatıcı (march/av MediaPlayer): veri beklerken görünür. */
  player?: MediaPlayer | undefined;
  /** Shown without a player (accessor). @tr Oynatıcı yokken gösterilir (erişimci). */
  active?: MaybeFn<boolean | undefined>;
  /** Wait this long (ms) before showing, so short stalls never flash (default 350). @tr Göstermeden önce bu kadar bekle (ms), kısa takılmalar yanıp sönmez (varsayılan 350). */
  delay?: MaybeFn<number | undefined>;
  /** "liquid" (default: merging blobs), "ring" or "pulse". @tr "liquid" (varsayılan: birleşen damlalar), "ring" ya da "pulse". */
  variant?: MaybeFn<"liquid" | "ring" | "pulse" | undefined>;
  /** Darken the picture behind (default true). @tr Arkadaki görüntüyü karart (varsayılan true). */
  dim?: MaybeFn<boolean | undefined>;
  /** Accessible name (default "Loading"). @tr Erişilebilir ad (varsayılan "Loading"). */
  label?: MaybeFn<string | undefined>;
  /** false: no movement (a still indicator). Reduced motion does the same. @tr false: hareket yok (duran gösterge). Azaltılmış hareket de aynısını yapar. */
  motion?: MaybeFn<boolean | undefined>;
  /** Extra class on the root. @tr Köke eklenen sınıf. */
  class?: ClassProp;
}

const C = 60; // the centre of the 120 × 120 view box
// orbit radius, blob radius, turn time (ms), direction, start angle
const BLOBS: readonly [number, number, number, 1 | -1, number][] = [[22, 14, 2600, 1, 0], [26, 11, 3400, -1, 90], [18, 12, 2200, 1, 200], [28, 9, 4100, -1, 300]];
const spin = (dir: 1 | -1, from = 0): Keyframe[] => [{ transform: `rotate(${from}deg)` }, { transform: `rotate(${from + dir * 360}deg)` }];

/** `<BufferingVeil player={player} />`, `<BufferingVeil active={$loading} variant="ring" dim={false} />` */
export function BufferingVeil(props: BufferingVeilProps): Element {
  const shown = signal(false);
  effect(() => {
    const want = props.player ? props.player.waiting() : !!val(props.active);
    if (!want) { shown.set(false); return; }
    const ms = val(props.delay) ?? 350;
    untrack(() => { if (ms <= 0) shown.set(true); else later(() => shown.set(true), ms); });
  });

  const draw = (): Element => {
    const kind = val(props.variant) ?? "liquid", moving = !still(props.motion), runs: Played[] = [];
    const loop = (el: Element, frames: Keyframe[], duration: number, more: { direction?: PlaybackDirection; easing?: string } = {}): void => {
      if (moving) runs.push(play(el, frames, { duration, iterations: Infinity, easing: more.easing ?? "linear", direction: more.direction ?? "normal", fill: "none" }));
    };
    onCleanup(() => { for (const r of runs) r.cancel(); });
    let art: Element;
    if (kind === "ring") {
      // the shared Spinner ring (its turn is the theme's spinner animation); a still veil stops it
      art = h(Spinner, { size: "lg", decorative: true, colors: "single", class: cx("m-buf-art", "m-buf-ring-spin", !moving && "m-buf-still") }) as Element;
    } else if (kind === "pulse") {
      const waves = [0, 1].map(() => h("circle", { class: "m-buf-wave", cx: C, cy: C, r: 30 }) as Element);
      const core = h("circle", { class: "m-buf-core", cx: C, cy: C, r: 14 }) as Element;
      art = h("svg", { class: "m-buf-art", viewBox: "0 0 120 120", "aria-hidden": "true" }, ...waves, core);
      waves.forEach((w, i) => { if (moving) runs.push(play(w, [{ transform: "scale(.4)", opacity: 0.8 }, { transform: "scale(1.5)", opacity: 0 }], { duration: 1800, delay: i * 900, iterations: Infinity, easing: "out", fill: "backwards" })); });
      loop(core, [{ transform: "scale(1)" }, { transform: "scale(.78)" }], 900, { direction: "alternate", easing: "in-out" });
    } else {
      // liquid: blobs orbit the centre at different speeds and directions; the goo filter melts them together
      const id = uid("m-buf-goo");
      const orbits = BLOBS.map(([or, r, , , a], i) => {
        const blob = h("circle", { class: `m-buf-blob m-buf-b${i + 1}`, cx: C + or, cy: C, r }) as Element;
        return { g: h("g", { class: "m-buf-orbit", transform: `rotate(${a} ${C} ${C})` }, h("g", { class: "m-buf-turn" }, blob)) as Element, blob };
      });
      const core = h("circle", { class: "m-buf-blob m-buf-core", cx: C, cy: C, r: 16 }) as Element;
      art = h("svg", { class: "m-buf-art", viewBox: "0 0 120 120", "aria-hidden": "true" },
        h("defs", {}, h("filter", { id, x: "-50%", y: "-50%", width: "200%", height: "200%", "color-interpolation-filters": "sRGB" },
          h("feGaussianBlur", { in: "SourceGraphic", stdDeviation: 6, result: "blur" }),
          h("feColorMatrix", { in: "blur", mode: "matrix", values: "1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9", result: "goo" }),
          h("feBlend", { in: "SourceGraphic", in2: "goo" }))),
        h("g", { filter: `url(#${id})` }, core, ...orbits.map((o) => o.g)));
      orbits.forEach((o, i) => {
        const [, , ms, dir] = BLOBS[i]!;
        loop(o.g.firstElementChild as Element, spin(dir), ms);
        loop(o.blob, [{ transform: "scale(1)" }, { transform: "scale(.55)" }], ms / 2.4, { direction: "alternate", easing: "in-out" });
      });
      loop(core, [{ transform: "scale(1)" }, { transform: "scale(.7)" }], 1300, { direction: "alternate", easing: "in-out" });
    }
    const label = (): string => val(props.label) ?? t`Loading`;
    const el = h("div", { class: () => cx("m-buf-veil", `m-buf-${kind}`, val(props.dim) !== false && "m-buf-dim"), role: "status", "aria-label": label },
      art, h("span", { class: "m-sr-only" }, label)) as Element;
    if (moving) play(el, [{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: "out" });
    return el;
  };
  return h("div", { class: () => cx("m-buf", val(props.class)) }, () => (shown() ? draw() : null)) as Element;
}
