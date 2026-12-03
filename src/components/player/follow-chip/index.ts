// FollowChip (march/player): the "back to now" chip of a view that follows a playing time (lyrics, a transcript, a live
// log). It shows while the reader has scrolled away, points to where "now" is (up / down), and brings the view back.
// `scrollFollower(viewport)` is the follow logic that goes with it: the view glides to the active element on the
// motion engine, the reader's own scroll (wheel, touch, keys, a scrollbar drag) pauses it until `back()`.
import "./follow-chip.css";
import { signal, effect, untrack, type Accessor } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, rest, on, later, type MaybeFn, type ClassProp, type Handler } from "../../../ui/util.ts";
import type { IconProp } from "../../../icons/types.ts";
import { play } from "../../../motion/play.ts";
import { still, motionPreset } from "../../../motion/engine/parts.ts";
import { track as glide } from "../../../motion/engine/value.ts";
import { measure } from "../../../motion/engine/clock.ts";
import { Chip } from "../../actions/chip/index.ts";
import { arrowUp } from "../../../icons/glyphs/arrowUp.ts";
import { arrowDown } from "../../../icons/glyphs/arrowDown.ts";
import tr from "./tr.ts";

messages("tr", tr);

export interface FollowChipProps {
  /** Shown while true (the reader scrolled away). @tr true iken görünür (okuyucu uzaklaştı). */
  show?: MaybeFn<boolean | undefined>;
  /** Where "now" is from what the reader sees: "down" (default) or "up"; picks the arrow. @tr "Şimdi"nin yönü: "down" (varsayılan) ya da "up"; oku seçer. */
  direction?: MaybeFn<"up" | "down" | undefined>;
  /** Called on a press: bring the view back. @tr Basınca çağrılır: görünümü geri getir. */
  onClick?: Handler<[]> | undefined;
  /** The text (default "Back to now"). @tr Metin (varsayılan "Şimdiye dön"). */
  label?: MaybeFn<string | undefined>;
  /** Your own icon, or false for none (default an arrow toward now). @tr Kendi ikonunuz ya da false (varsayılan şimdiye doğru ok). */
  icon?: IconProp | false;
  /** Chip tone (default "primary"). @tr Çip tonu (varsayılan "primary"). */
  tone?: "neutral" | "primary" | "success" | "warn" | "danger" | "info" | undefined;
  /** "bottom" (default: floats at the bottom center of its positioned parent), "top", or "inline". @tr "bottom" (varsayılan), "top" ya da "inline". */
  placement?: MaybeFn<"bottom" | "top" | "inline" | undefined>;
  /** false (or reduced motion): appears at once. @tr false (ya da azaltılmış hareket): anında görünür. */
  motion?: MaybeFn<boolean | undefined>;
  /** Extra classes on the root. @tr Köke eklenen sınıflar. */
  class?: ClassProp;
  [attr: string]: unknown;
}

const OWN = ["show", "direction", "onClick", "label", "icon", "tone", "placement", "motion", "class"];

/** `<FollowChip show={() => !f.following()} direction={f.away} onClick={f.back} />` */
export function FollowChip(props: FollowChipProps): Element {
  const root = h("div", {
    ...rest(props, OWN),
    class: () => cx("m-follow-chip", `is-${val(props.placement) ?? "bottom"}`, val(props.class)),
  }, () => {
    if (!val(props.show)) return null;
    const ic = props.icon === false ? undefined : props.icon ?? (val(props.direction) === "up" ? arrowUp : arrowDown);
    return h(Chip, { tone: props.tone ?? "primary", icon: ic, onClick: () => props.onClick?.(), class: "m-follow-chip-btn" }, () => val(props.label) ?? t`Back to now`);
  }) as HTMLElement;
  let was = false;
  effect(() => {
    const now = !!val(props.show);
    if (now && !was && !untrack(() => still(props.motion))) {
      const el = root.firstElementChild;
      if (el) play(el, motionPreset("slide", { y: val(props.placement) === "top" ? -10 : 10 }), { duration: 220, easing: "out" });
    }
    was = now;
  });
  return root;
}

/** What scrollFollower() returns. @tr scrollFollower()'ın döndürdüğü. */
export interface ScrollFollower {
  /** True while the view follows. @tr Görünüm izlerken true. */
  following: Accessor<boolean>;
  /** Where the active element is from the reader's view after a pause. @tr Duraklayınca etkin öğenin yönü. */
  away: Accessor<"up" | "down">;
  /** Glide (or jump) so `el` sits at the align line; nothing while paused. @tr `el` hizalama çizgisine kaysın (duraklatılmışken bir şey yapmaz). */
  follow(el: HTMLElement | null | undefined, jump?: boolean): void;
  /** Follow again and glide to `current()`. @tr Yeniden izle ve `current()`'a kay. */
  back(): void;
  /** Stop following (as the reader's scroll does). @tr İzlemeyi durdur. */
  pause(): void;
  /** Tell it the scroll position you just set yourself is not the reader's. @tr Kendi verdiğiniz kaydırma konumunu bildirir. */
  mark(): void;
}

/** Options of scrollFollower(). @tr scrollFollower() seçenekleri. */
export interface ScrollFollowerOptions {
  /** Where the active element's center goes, a fraction of the view height (default 0.4). @tr Etkin öğenin ortasının yeri (görünüm yüksekliğinin kesri, varsayılan 0.4). */
  align?: number | undefined;
  /** The element that is "now" (for `back()` and the direction). @tr "Şimdi" olan öğe. */
  current?: (() => HTMLElement | null | undefined) | undefined;
  /** No glide (motion off): jump. @tr Kayma yok (hareket kapalı): atla. */
  quiet?: (() => boolean) | undefined;
  /** Follow again by itself this many ms after the reader stops (default: never; the chip brings it back). @tr Okuyucu durunca bu kadar ms sonra kendiliğinden izle (varsayılan hiç). */
  resume?: number | undefined;
  /** Spring of the glide (default stiffness 80, damping 18). @tr Kaymanın yayı. */
  spring?: { stiffness?: number; damping?: number } | undefined;
}

/**
 * A scroll area that follows the active element of a playing time: `follow(el)` glides it there on the motion engine;
 * the reader's own scroll pauses it (`following()` false, `away()` says where now is) until `back()`.
 * @tr Oynayan bir zamanın etkin öğesini izleyen kaydırma alanı; okuyucunun kaydırması `back()`'e dek durdurur.
 */
export function scrollFollower(viewport: HTMLElement, o: ScrollFollowerOptions = {}): ScrollFollower {
  const following = signal(true);
  const away = signal<"up" | "down">("down");
  const target = signal(0);
  const pos = glide(() => target(), { spring: { stiffness: o.spring?.stiffness ?? 80, damping: o.spring?.damping ?? 18 } });
  let lastY = 0, resumeTimer: ReturnType<typeof setTimeout> | undefined;
  const write = (y: number): void => { if (!untrack(following)) return; viewport.scrollTop = y; lastY = viewport.scrollTop; };
  effect(() => { const y = pos(); untrack(() => write(y)); });
  const goal = (el: HTMLElement): number => Math.max(0, Math.min(viewport.scrollHeight - viewport.clientHeight, el.offsetTop + el.offsetHeight / 2 - viewport.clientHeight * (o.align ?? 0.4)));
  const follow = (el: HTMLElement | null | undefined, jump = false): void => {
    if (!el || !untrack(following)) return;
    measure(() => {
      const y = goal(el);
      if (jump || o.quiet?.()) { pos.snap(y); target.set(y); write(y); } else target.set(y);
    });
  };
  const pause = (): void => {
    if (!untrack(following)) return;
    following.set(false);
    const el = o.current?.();
    if (el) away.set(el.offsetTop + el.offsetHeight < viewport.scrollTop ? "up" : "down");
    if (o.resume) { clearTimeout(resumeTimer); resumeTimer = later(back, o.resume); }
  };
  const back = (): void => { pos.snap(viewport.scrollTop); following.set(true); follow(o.current?.()); };
  const user = (): void => { if (untrack(following)) pause(); else if (o.resume) { clearTimeout(resumeTimer); resumeTimer = later(back, o.resume); } };
  on(viewport, "wheel", user, { passive: true });
  on(viewport, "touchmove", user, { passive: true });
  on(viewport, "keydown", (e: KeyboardEvent) => { if (["PageUp", "PageDown", "Home", "End", "ArrowUp", "ArrowDown", " "].includes(e.key) && e.target === viewport) user(); });
  on(viewport, "scroll", () => { if (untrack(following) && Math.abs(viewport.scrollTop - lastY) > 4 && !pos.moving()) user(); }, { passive: true });
  return { following, away, follow, back, pause, mark: () => { lastY = viewport.scrollTop; } };
}
