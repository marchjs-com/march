// StillWatching (march/video): the "Are you still watching …?" prompt that covers the player after a long run of
// autoplay. It pauses the player when it shows, moves focus to Continue, and offers Continue / Exit over a blurred
// still of the title. It enters on the motion engine (`motion={false}` or reduced motion: no movement).
//
// READ prop player, open, title, image, labels, motion
// REACT open → player.pause()
// COMPOSE Picture, Button ×2
// ROLE alertdialog ARIA labelledby
// FOCUS move (Continue)
// ON key Escape → EMIT continue
// EMIT continue, exit
// ANIMATE (veil in) RESPECT reduced-motion          [play(), still(props.motion)]
import "./still-watching.css";
import { h } from "../../../dom/h.ts";
import { effect, untrack } from "../../../core/reactive.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, type MaybeFn, type ClassProp } from "../../../ui/util.ts";
import { uid, later, type Handler } from "../../../core/util.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { Picture } from "../../media/picture/index.ts";
import { Button } from "../../actions/button/index.ts";
import type { MediaPlayer } from "../../../av/types.ts";
import tr from "./tr.ts";

messages("tr", tr);

export interface StillWatchingProps {
  /** The player (march/av MediaPlayer): paused when the prompt shows. @tr Oynatıcı (march/av MediaPlayer): istem görününce duraklatılır. */
  player?: MediaPlayer | undefined;
  /** Shown (accessor). @tr Gösteriliyor (erişimci). */
  open: MaybeFn<boolean | undefined>;
  /** The title being watched (in the question). @tr İzlenen başlık (sorunun içinde). */
  title?: MaybeFn<string | undefined>;
  /** A still of the title behind the question (URL). @tr Sorunun arkasında başlığın bir karesi (adres). */
  image?: MaybeFn<string | undefined>;
  /** Continue pressed (or Esc). @tr Devam et basıldı (ya da Esc). */
  onContinue?: Handler<[]> | undefined;
  /** Exit pressed. @tr Çık basıldı. */
  onExit?: Handler<[]> | undefined;
  /** Own texts: question `(title) => …`, continue, exit. @tr Kendi metinlerin: question `(title) => …`, continue, exit. */
  labels?: { question?: (title: string) => string; continue?: string; exit?: string } | undefined;
  /** Entrance: "fade" (default), "zoom" or false (no movement). @tr Giriş: "fade" (varsayılan), "zoom" ya da false (hareketsiz). */
  motion?: MaybeFn<"fade" | "zoom" | false | undefined>;
  /** Extra class on the root. @tr Köke eklenen sınıf. */
  class?: ClassProp;
}

/** `<StillWatching player={player} open={$ask} title="The Lighthouse" onContinue={() => player.play()} onExit={back} />` */
export function StillWatching(props: StillWatchingProps): Element {
  const id = uid("m-still");
  const L = (): NonNullable<StillWatchingProps["labels"]> => props.labels ?? {};
  const go = (): void => { props.onContinue?.(); };
  effect(() => { if (val(props.open)) untrack(() => props.player?.pause()); });

  const veil = (): Element => {
    const title = val(props.title) ?? "", img = val(props.image), m = val(props.motion);
    const cont = h(Button, { class: "m-still-continue", variant: "primary", size: "lg", onClick: go, children: L().continue ?? t`Continue watching` }) as HTMLElement;
    const el = h("div", {
      class: "m-still-veil", role: "alertdialog", "aria-labelledby": `${id}-q`,
      onKeyDown: (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); go(); } },
    },
    img ? h(Picture, { src: img, alt: "", fit: "cover", class: "m-still-img" }) : null,
    h("div", { class: "m-still-panel" },
      h("h2", { class: "m-still-q", id: `${id}-q` }, L().question?.(title) ?? (title ? t`Are you still watching ${title}?` : t`Are you still watching?`)),
      h("div", { class: "m-still-actions" },
        cont,
        h(Button, { class: "m-still-exit", variant: "ghost", size: "lg", onClick: () => props.onExit?.(), children: L().exit ?? t`Exit` })))) as Element;
    if (!still(m)) play(el, m === "zoom" ? [{ opacity: 0, transform: "scale(1.06)" }, { opacity: 1, transform: "none" }] : [{ opacity: 0 }, { opacity: 1 }], { duration: 480, easing: "expo" });
    // focus once it is in the document
    later(() => cont.focus(), 0);
    return el;
  };
  return h("div", { class: () => cx("m-still", val(props.class)) }, () => (val(props.open) ? veil() : null)) as Element;
}
