// FollowButton (march/ui): Follow → Following (or Requested for a private account) with a morph: the pill's
// width springs from one label to the other, the filled Aktivite background turns into an outline, the + turns into a
// tick, and a small burst of the four HADİ colors marks a new follow (motion engine; reduced motion keeps only the
// state change). Hovering "Following" warns in red before you unfollow.
import { live } from "../../../forms/util.ts";
import { h } from "../../../dom/h.ts";
import { t } from "../../../core/i18n.ts";
import { val, cx, glyph, type MaybeFn, type ClassProp } from "../../../ui/util.ts";
import { plus } from "../../../icons/glyphs/plus.ts";
import { check } from "../../../icons/glyphs/check.ts";
import { clock } from "../../../icons/glyphs/clock.ts";
import { play } from "../../../motion/play.ts";
import type { ColorToken } from "../../../theme/colors.ts";
import { Button } from "../../actions/button/index.ts";
import { heartBurst } from "../../../motion/burst.ts";
import "./follow-button.css";

export type FollowState = "follow" | "following" | "requested";

export interface FollowButtonProps {
  /** Current state: follow (default), following or requested. @tr Şu anki durum: follow (varsayılan), following ya da requested. */
  state: MaybeFn<FollowState | undefined>;
  /** Called with the next state (follow → following, or requested when `private`; back to follow). @tr Sonraki durumla çağrılır (follow → following, `private` ise requested; sonra yine follow). */
  onChange: (next: FollowState) => void;
  /** A private account: following asks first. @tr Gizli hesap: takip önce istek olarak gider. */
  private?: MaybeFn<boolean | undefined>;
  /** Whom (accessible name: "Follow HADİ"). @tr Kimin takip edildiği (erişilebilir ad: "HADİ'yi takip et"). */
  name?: MaybeFn<string | undefined>;
  /** Size: sm or md (default). @tr Boyut: sm ya da md (varsayılan). */
  size?: MaybeFn<"sm" | "md" | undefined>;
  /** Stretch to the container. @tr Kapsayıcının genişliğine yayılır. */
  block?: MaybeFn<boolean | undefined>;
  /** Your own button texts: `{ follow: "Join", following: "Member", requested: "Waiting" }` (any subset). @tr Kendi düğme metinleriniz: `{ follow: "Katıl", following: "Üye", requested: "Bekliyor" }` (istediğiniz kadarı). */
  labels?: MaybeFn<Partial<Record<FollowState, string>> | undefined>;
  /** Your own accessible name: `(state, name) => "…"`. Default: "Follow HADİ", "Following HADİ, press to unfollow"… @tr Kendi erişilebilir adınız: `(state, name) => "…"`. Varsayılan: "HADİ'yi takip et", "HADİ takip ediliyor, bırakmak için basın"… */
  ariaLabel?: ((state: FollowState, name: string | undefined) => string) | undefined;
  /** The + / tick / clock icon: true (default), false, or `(state) => node`. @tr + / tik / saat ikonu: true (varsayılan), false ya da `(state) => node`. */
  icon?: boolean | ((state: FollowState) => unknown) | undefined;
  /** The burst of dots on a new follow. Default true. @tr Yeni takipte saçılan noktalar. Varsayılan true. */
  burst?: MaybeFn<boolean | undefined>;
  /** The width spring and the icon turn between states. Default true. @tr Durumlar arasında genişlik yayı ve ikon dönüşü. Varsayılan true. */
  morph?: MaybeFn<boolean | undefined>;
  /** Extra class on the button. @tr Düğmeye eklenen sınıf. */
  class?: ClassProp;
}

/** The Follow button of a profile or channel: follow, following, or requested for a private account. It is controlled: a press calls `onChange` with the next state, and the button morphs between the looks: `<FollowButton state={$state} name={user.name} onChange={(s) => $state = s} />`. */
export function FollowButton(props: FollowButtonProps): Element {
  let btn!: HTMLElement, ico: HTMLElement | null = null;
  const state = (): FollowState => val(props.state) ?? "follow";
  const label = (s: FollowState): string => val(props.labels)?.[s] ?? (s === "follow" ? t`Follow` : s === "following" ? t`Following` : t`Requested`);
  const icon = props.icon;
  const click = (): void => {
    const from = state(), next: FollowState = from === "follow" ? (val(props.private) ? "requested" : "following") : "follow";
    const w0 = btn.offsetWidth;
    props.onChange(next);
    // after the label changed: spring the width from the old one, turn the icon in
    queueMicrotask(() => {
      const w1 = btn.offsetWidth;
      if (val(props.morph) !== false) {
        if (w0 && w1 && w0 !== w1 && !val(props.block)) play(btn, [{ width: `${w0}px` }, { width: `${w1}px` }], { duration: 380, easing: "easeOutBack" });
        if (ico) play(ico, [{ transform: "rotate(-90deg) scale(.4)", opacity: 0 }, { transform: "rotate(0deg) scale(1)", opacity: 1 }], { duration: 320, easing: "easeOutBack" });
      }
      if (next === "following" && val(props.burst) !== false) heartBurst(btn, { count: 8, radius: Math.max(28, w1 * 0.55), ring: false });
    });
  };
  // a Button with a pressed state: filled while "follow", outlined once following / requested
  return h(Button, {
    class: () => cx("m-follow", `m-follow-${val(props.size) ?? "md"}`, `is-${state()}`, val(props.class)),
    variant: () => (state() === "follow" ? "primary" : "secondary"), shape: "pill", size: () => val(props.size) ?? "md",
    block: live(() => !!val(props.block)), pressed: () => state() !== "follow",
    "aria-label": () => { const n = val(props.name); const s = state(); return props.ariaLabel ? props.ariaLabel(s, n) : n ? (s === "follow" ? t`Follow ${n}` : s === "following" ? t`Following ${n}, press to unfollow` : t`Follow request sent to ${n}, press to cancel`) : label(s); },
    ref: (x: HTMLElement) => { btn = x; },
    onClick: click,
    icon: icon === false ? null : h("span", { class: "m-follow-ico", "aria-hidden": "true", ref: (x: HTMLElement) => { ico = x; } },
      () => (typeof icon === "function" ? icon(state()) : glyph(state() === "follow" ? plus : state() === "following" ? check : clock))),
    children: h("span", { class: "m-follow-text" }, () => label(state())),
  }) as Element;
}
