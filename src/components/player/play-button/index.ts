// PlayButton (march/player): the play / pause button of a player. The icon morphs between the triangle and the two bars
// on the motion engine (one path, point by point), a ring turns while the player waits for data, and the press gives a
// small spring. Reads and drives a MediaPlayer (march/av), or works alone with `playing` / `onToggle` (bind:playing).
// Every part is yours: own icons (they cross-fade), own labels, own ring, motion off.
import "./play-button.css";
import { computed, effect, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, rest, type MaybeFn, type ClassProp, type Handler } from "../../../ui/util.ts";
import { model } from "../../../forms/util.ts";
import { locked } from "../../../ui/behave.ts";
import { colorAttr, type ColorToken } from "../../../theme/colors.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { morphIcon, MORPH_ICONS } from "../../../motion/morph.ts";
import type { MediaPlayer } from "../../../av/types.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { Spinner } from "../../feedback/spinner/index.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** solid (default: filled with the accent), soft (a tint), ghost (no fill) or glass (frosted, for video). @tr solid (varsayılan: vurgu rengiyle dolu), soft (açık ton), ghost (dolgusuz) ya da glass (buzlu cam, video üstü için). */
export type PlayButtonVariant = "solid" | "soft" | "ghost" | "glass";
/** sm, md (default), lg or xl (a hero button on a cover). @tr sm, md (varsayılan), lg ya da xl (kapak üstündeki büyük düğme). */
export type PlayButtonSize = "sm" | "md" | "lg" | "xl";

export interface PlayButtonProps {
  /** The player to read and drive (march/av). Without it, `playing` / `onToggle` are used. @tr Okunacak ve sürülecek oynatıcı (march/av). Yoksa `playing` / `onToggle` kullanılır. */
  player?: MediaPlayer | undefined;
  /** Playing now (without a player); `bind:playing` writes it back. @tr Şu an çalıyor (oynatıcı yokken); `bind:playing` geri yazar. */
  playing?: MaybeFn<boolean | undefined>;
  /** Waiting for data (without a player): shows the ring. @tr Veri bekleniyor (oynatıcı yokken): halkayı gösterir. */
  waiting?: MaybeFn<boolean | undefined>;
  /** Called with the new state after a press (with or without a player). @tr Basıştan sonra yeni durumla çağrılır (oynatıcılı ya da oynatıcısız). */
  onToggle?: Handler<[playing: boolean]> | undefined;
  /** solid (default), soft, ghost or glass. @tr solid (varsayılan), soft, ghost ya da glass. */
  variant?: MaybeFn<PlayButtonVariant | undefined>;
  /** sm, md (default), lg or xl. @tr sm, md (varsayılan), lg ya da xl. */
  size?: MaybeFn<PlayButtonSize | undefined>;
  /** round (default) or square (rounded corners). @tr round (varsayılan) ya da square (yuvarlatılmış köşe). */
  shape?: MaybeFn<"round" | "square" | undefined>;
  /** A theme color token for the fill (default: the accent). @tr Dolgu için tema renk belirteci (varsayılan: vurgu rengi). */
  color?: MaybeFn<ColorToken | undefined>;
  /** Your own play icon (a node); with `pauseIcon` the two cross-fade instead of morphing. @tr Kendi oynat ikonunuz (bir düğüm); `pauseIcon` ile ikisi biçim değiştirmek yerine yer değiştirir. */
  playIcon?: unknown;
  /** Your own pause icon (a node). @tr Kendi duraklat ikonunuz (bir düğüm). */
  pauseIcon?: unknown;
  /** The waiting ring: true (default), false, or your own node. @tr Bekleme halkası: true (varsayılan), false ya da kendi düğümünüz. */
  ring?: unknown;
  /** The icon change: "morph" (default), "fade", false (instant), or `(svg, playing) => void` (your own). Reduced motion swaps at once. @tr İkon değişimi: "morph" (varsayılan), "fade", false (anında) ya da `(svg, playing) => void` (kendi animasyonunuz). Azaltılmış harekette anında. */
  motion?: MaybeFn<"morph" | "fade" | boolean | ((el: Element, playing: boolean) => unknown) | undefined>;
  /** Own texts: `play` ("Play"), `pause` ("Pause"), `buffering` ("Loading"). @tr Kendi metinleriniz: `play` ("Oynat"), `pause` ("Duraklat"), `buffering` ("Yükleniyor"). */
  labels?: { play?: string | undefined; pause?: string | undefined; buffering?: string | undefined } | undefined;
  /** Cannot be pressed. @tr Basılamaz. */
  disabled?: MaybeFn<boolean | undefined>;
  /** Extra classes on the button. @tr Düğmeye eklenen sınıflar. */
  class?: ClassProp;
  [attr: string]: unknown;
}

const OWN = ["player", "playing", "setPlaying", "waiting", "onToggle", "onChange", "variant", "size", "shape", "color", "playIcon", "pauseIcon", "ring", "motion", "labels", "disabled"];

/**
 * `<PlayButton player={player} />`, `<PlayButton bind:playing={$on} variant="glass" size="xl" />`,
 * `<PlayButton player={player} playIcon={<MyPlay />} pauseIcon={<MyPause />} motion="fade" />`.
 */
export function PlayButton(props: PlayButtonProps): Element {
  const p = props.player;
  const [own, setOwn] = model<boolean>(props, false, "playing");
  const playing = computed(() => (p ? p.playing() : !!val(own() as MaybeFn<boolean>)));
  const busy = computed(() => !!(p ? p.waiting() && playing() : val(props.waiting)));
  const custom = props.playIcon != null || props.pauseIcon != null;
  const mode = (): unknown => { const m = val(props.motion); return still(m) ? false : m ?? "morph"; };

  // the glyph: one morphing path, or the two own icons stacked (they cross-fade)
  let glyph: Element;
  let path: SVGPathElement | null = null;
  const parts: Element[] = [];
  if (custom) {
    const one = (node: unknown, on: () => boolean, cls: string): Element => {
      const el = h("span", { class: cx("m-play-own", cls), "aria-hidden": "true" }, node) as Element;
      parts.push(el);
      el.classList.toggle("is-off", !untrack(on));
      return el;
    };
    glyph = h("span", { class: "m-play-glyph", "aria-hidden": "true" }, one(props.playIcon ?? MORPHLESS.play(), () => !playing(), "m-play-icon-play"), one(props.pauseIcon ?? MORPHLESS.pause(), playing, "m-play-icon-pause")) as Element;
  } else {
    path = h("path", { d: untrack(playing) ? MORPH_ICONS.pause : MORPH_ICONS.play }) as SVGPathElement;
    glyph = h("svg", { class: "m-svg m-play-glyph", viewBox: "0 0 24 24", fill: "currentColor", "aria-hidden": "true", focusable: "false" }, path) as Element;
  }

  // a new state: morph (or fade, or your own); motion off: swap at once
  let first = true;
  effect(() => {
    const on = playing();
    if (first) { first = false; return; }
    untrack(() => {
      const m = mode();
      if (typeof m === "function") { m(glyph, on); if (path) path.setAttribute("d", on ? MORPH_ICONS.pause : MORPH_ICONS.play); swapOwn(on, false); return; }
      if (path) {
        if (m === "morph") void morphIcon(path, on ? "pause" : "play");
        else { path.setAttribute("d", on ? MORPH_ICONS.pause : MORPH_ICONS.play); if (m === "fade") pop(glyph); }
      } else swapOwn(on, !!m);
    });
  });
  function swapOwn(on: boolean, animated: boolean): void {
    if (!parts.length) return;
    const [show, hide] = on ? [parts[1]!, parts[0]!] : [parts[0]!, parts[1]!];
    show.classList.remove("is-off"); hide.classList.add("is-off");
    if (animated) {
      play(show, [{ opacity: 0, transform: "scale(.5) rotate(-60deg)" }, { opacity: 1, transform: "none" }], { duration: 260, easing: "back" });
      play(hide, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(.5) rotate(60deg)" }], { duration: 200, easing: "out", fill: "none" });
    }
  }
  const pop = (el: Element): void => { play(el, [{ opacity: 0, transform: "scale(.6)" }, { opacity: 1, transform: "none" }], { duration: 220, easing: "back" }); };

  const ring = (): unknown => {
    if (!busy() || props.ring === false) return null;
    return props.ring != null && props.ring !== true ? h("span", { class: "m-play-ring m-play-ring-own", "aria-hidden": "true" }, props.ring) : h(Spinner, { decorative: true, class: "m-play-ring" });
  };
  const label = (): string => (busy() ? props.labels?.buffering ?? t`Loading` : playing() ? props.labels?.pause ?? t`Pause` : props.labels?.play ?? t`Play`);

  const press = (): void => {
    if (locked(props)) return;
    // a short squeeze on the icon (motion off: none)
    if (mode() !== false) play(glyph, [{ transform: "scale(.82)" }, { transform: "none" }], { duration: 320, easing: "back", fill: "none" });
    const next = !untrack(playing);
    if (p) void p.toggle(); else setOwn(next);
    props.onToggle?.(next);
  };

  return h(IconButton, {
    ...rest(props, OWN),
    icon: glyph, label, title: false, "aria-pressed": () => String(playing()), "aria-busy": () => (busy() ? "true" : null),
    disabled: () => !!val(props.disabled), "data-m-color": () => colorAttr(val(props.color)),
    class: () => cx("m-play", `m-play-${val(props.variant) ?? "solid"}`, `m-play-${val(props.size) ?? "md"}`, val(props.shape) === "square" ? "m-play-square" : "m-icon-btn-round", playing() && "is-playing", busy() && "is-waiting", val(props.class)),
    onClick: press,
  }, ring) as Element;
}

// the default shapes drawn as plain icons, for own-icon mode when only one of the two is given
const MORPHLESS = {
  play: (): Element => h("svg", { class: "m-svg", viewBox: "0 0 24 24", fill: "currentColor", focusable: "false" }, h("path", { d: MORPH_ICONS.play })) as Element,
  pause: (): Element => h("svg", { class: "m-svg", viewBox: "0 0 24 24", fill: "currentColor", focusable: "false" }, h("path", { d: MORPH_ICONS.pause })) as Element,
};
