// UpNext (march/video): the next-episode card shown during the credits. A glass card with the next item's thumbnail
// (a play glyph over it), title, subtitle and description, "Play now" / "Cancel", and a countdown that fills a thin
// bar on the motion engine; at 0 it plays the next item (`autoplay`). Hover or focus inside holds the countdown, Esc
// cancels, screen readers hear "Next episode in 10 seconds" at the start and at 5 seconds only.
//
// READ prop item, open, seconds, paused, autoplay, parts, labels, motion
// STATE elapsed (motion clock while open and not held)        [onFrame]
// COMPOSE Card, Picture, Progress (duration / run / paused), Button
// ON hover-in / hover-out, focus-in / focus-out → hold
// ON click Play now → EMIT play ; Cancel → EMIT cancel ; ON key Escape → EMIT cancel
// EMIT play AT 0 IF autoplay
// ARIA live (polite: at the start and at 5 s)                 [LiveStatus]
// FORMAT duration                                             [formatDuration]
// ANIMATE (card in) RESPECT reduced-motion                    [play(), still(props.motion)]
import "./up-next.css";
import { h } from "../../../dom/h.ts";
import { signal, effect, untrack, onCleanup } from "../../../core/reactive.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, icon, type MaybeFn, type ClassProp } from "../../../ui/util.ts";
import { isRtl, type Handler } from "../../../core/util.ts";
import { formatDuration } from "../../../ui/format.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { onFrame } from "../../../motion/engine/clock.ts";
import { Card } from "../../data/card/index.ts";
import { Picture } from "../../media/picture/index.ts";
import { Progress } from "../../feedback/progress/index.ts";
import { Button } from "../../actions/button/index.ts";
import { LiveStatus } from "../../feedback/live-status/index.ts";
import { play as playGlyph } from "../../../icons/glyphs/play.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** What plays next. @tr Sıradaki öğe. */
export interface UpNextItem {
  /** Title. @tr Başlık. */
  title: string;
  /** Second line (e.g. "S2 · E5"). @tr İkinci satır (ör. "S2 · B5"). */
  subtitle?: string | undefined;
  /** Thumbnail URL. @tr Küçük resim adresi. */
  image?: string | undefined;
  /** Short synopsis. @tr Kısa özet. */
  description?: string | undefined;
  /** Length in seconds. @tr Süre (saniye). */
  duration?: number | undefined;
}

export interface UpNextProps {
  /** The next item: title, subtitle, image, description, duration. @tr Sıradaki öğe: başlık, alt başlık, resim, açıklama, süre. */
  item: MaybeFn<UpNextItem>;
  /** Shown (accessor); each opening starts the countdown again. @tr Gösteriliyor (erişimci); her açılış geri sayımı yeniden başlatır. */
  open: MaybeFn<boolean | undefined>;
  /** Countdown length in seconds (default 10). @tr Geri sayım süresi, saniye (varsayılan 10). */
  seconds?: MaybeFn<number | undefined>;
  /** Holds the countdown (hover and focus inside hold it too). @tr Geri sayımı durdurur (üzerine gelmek ve içeride odak da durdurur). */
  paused?: MaybeFn<boolean | undefined>;
  /** true (default): `onPlay` fires when the countdown reaches 0; false: it only stops there. @tr true (varsayılan): geri sayım 0'a gelince `onPlay` çağrılır; false: yalnız orada durur. */
  autoplay?: MaybeFn<boolean | undefined>;
  /** Play now pressed, or the countdown ended with autoplay. @tr Şimdi oynat basıldı ya da otomatik oynatmayla geri sayım bitti. */
  onPlay?: Handler<[item: UpNextItem]> | undefined;
  /** Cancel pressed or Esc. @tr İptal basıldı ya da Esc. */
  onCancel?: Handler<[]> | undefined;
  /** The thumbnail (default true). @tr Küçük resim (varsayılan true). */
  image?: MaybeFn<boolean | undefined>;
  /** The description line (default true). @tr Açıklama satırı (varsayılan true). */
  description?: MaybeFn<boolean | undefined>;
  /** The countdown bar (default true). @tr Geri sayım çubuğu (varsayılan true). */
  ring?: MaybeFn<boolean | undefined>;
  /** The Cancel button (default true). @tr İptal düğmesi (varsayılan true). */
  cancelButton?: MaybeFn<boolean | undefined>;
  /** Own texts: playNow, cancel, upNext (heading), countdown `(s) => …`, announce `(s) => …`. @tr Kendi metinlerin: playNow, cancel, upNext (başlık), countdown `(s) => …`, announce `(s) => …`. */
  labels?: { playNow?: string; cancel?: string; upNext?: string; countdown?: (s: number) => string; announce?: (s: number) => string } | undefined;
  /** Entrance: "rise" (default), "slide", "fade" or false (no movement). @tr Giriş: "rise" (varsayılan), "slide", "fade" ya da false (hareketsiz). */
  motion?: MaybeFn<"rise" | "slide" | "fade" | false | undefined>;
  /** Extra class on the root. @tr Köke eklenen sınıf. */
  class?: ClassProp;
}

/** `<UpNext open={$credits} item={{ title: "The Lighthouse", subtitle: "S1 · E4", image }} onPlay={next} onCancel={hide} />` */
export function UpNext(props: UpNextProps): Element {
  const L = (): NonNullable<UpNextProps["labels"]> => props.labels ?? {};
  const total = (): number => Math.max(1, val(props.seconds) ?? 10);
  const left = signal(0), say = signal(""), hover = signal(false), focus = signal(false), turn = signal(0);
  const held = (): boolean => !!val(props.paused) || hover() || focus();
  const announce = (s: number): void => { say.set(L().announce?.(s) ?? t`Next episode in ${s} seconds`); };
  const playNow = (): void => { props.onPlay?.(val(props.item)); };
  const cancel = (): void => { props.onCancel?.(); };

  // the countdown: elapsed time on the motion clock (global speed and "pause all" act on it), held while hovered
  effect(() => {
    if (!val(props.open)) { say.set(""); return; }
    untrack(() => {
      const end = total() * 1000;
      let ms = 0, fired = false;
      turn.set(turn.peek() + 1);
      hover.set(false); focus.set(false);
      left.set(Math.ceil(end / 1000));
      announce(left.peek());
      const stop = onFrame((_t, dt) => {
        if (fired || held()) return;
        ms += dt;
        const s = Math.max(0, Math.ceil((end - ms) / 1000));
        if (s !== left.peek()) { left.set(s); if (s === 5 && end > 5000) announce(5); }
        if (ms >= end) { fired = true; stop(); if (val(props.autoplay) !== false) playNow(); }
      });
      onCleanup(stop);
    });
  });

  const enter = (el: Element): void => {
    const m = val(props.motion);
    if (still(m)) return;
    const dx = isRtl(el) ? -32 : 32;
    const from = m === "slide" ? { opacity: 0, transform: `translateX(${dx}px)` } : m === "fade" ? { opacity: 0 } : { opacity: 0, transform: "translateY(24px) scale(.96)" };
    play(el, [from, { opacity: 1, transform: "none" }], { duration: 420, easing: "expo" });
  };

  const card = (): Element => {
    const it = val(props.item);
    const showImage = val(props.image) !== false && !!it.image;
    const showDesc = val(props.description) !== false && !!it.description;
    const el = h(Card, { class: "m-upnext-card", children: [
      showImage ? h("div", { class: "m-upnext-media", "aria-hidden": "true", onClick: playNow },
        h(Picture, { src: it.image, alt: "", fit: "cover", class: "m-upnext-img" }),
        h("span", { class: "m-upnext-glyph" }, icon(playGlyph))) : null,
      h("div", { class: "m-upnext-body" },
        h("p", { class: "m-upnext-eyebrow" },
          h("span", { class: "m-upnext-heading" }, L().upNext ?? t`Up next`),
          h("span", { class: "m-upnext-count", "aria-hidden": "true" }, () => L().countdown?.(left()) ?? t`in ${left()}`)),
        h("h3", { class: "m-upnext-title" }, it.title),
        it.subtitle || it.duration ? h("p", { class: "m-upnext-sub" },
          it.subtitle ?? "", it.subtitle && it.duration ? " · " : "", it.duration ? formatDuration(it.duration * 1000) : "") : null,
        showDesc ? h("p", { class: "m-upnext-desc" }, it.description) : null,
        h("div", { class: "m-upnext-actions" },
          h(Button, { class: "m-upnext-play", variant: "primary", icon: playGlyph, onClick: playNow, children: L().playNow ?? t`Play now` }),
          val(props.cancelButton) !== false ? h(Button, { class: "m-upnext-cancel", variant: "ghost", onClick: cancel, children: L().cancel ?? t`Cancel` }) : null)),
      val(props.ring) !== false ? h(Progress, { class: "m-upnext-bar", variant: "line", inverse: true, decorative: true, segments: 1, value: 0,
        duration: () => total() * 1000, run: turn, paused: held }) : null,
    ] }) as Element;
    enter(el);
    return el;
  };

  return h("div", {
    class: () => cx("m-upnext", val(props.class)), role: "region", "aria-label": () => L().upNext ?? t`Up next`,
    onKeyDown: (e: KeyboardEvent) => { if (e.key === "Escape" && val(props.open)) { e.preventDefault(); cancel(); } },
    onPointerEnter: () => hover.set(true), onPointerLeave: () => hover.set(false),
    onFocusIn: () => focus.set(true), onFocusOut: (e: FocusEvent) => { const to = e.relatedTarget as Node | null; if (!to || !(e.currentTarget as Element).contains(to)) focus.set(false); },
  },
  () => (val(props.open) ? card() : null),
  h(LiveStatus, { visible: false, text: say })) as Element;
}
