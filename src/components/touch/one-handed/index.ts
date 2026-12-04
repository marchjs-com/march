// OneHanded (march/touch): one-handed mode for phone layouts. The wrapped app slides down so its top half comes into
// the thumb's reach (reachability). It turns on by a swipe down on the bottom edge zone, a double tap on the handle, the
// optional floating button or `bind:active`; a tap on the empty top area, a swipe up on the edge zone or Escape brings
// it back. `side` also narrows the app toward the thumb (left / right hand, start / end mirrored in RTL). `guide`
// draws the thumb-zone heat (easy / ok / hard reach) over the screen for designers. Movement on the motion engine
// (transform only), the gesture on the swipe behavior; reduced motion snaps; the state is announced.
import { signal, effect, untrack, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, on, setStyle, clamp, type MaybeFn, type ClassProp, type Handler } from "../../../ui/util.ts";
import { ownIcon } from "../../../ui/parts.ts";
import { isActivateKey } from "../../../ui/behave.ts";
import { observeSize } from "../../../ui/observe.ts";
import { play, type Played } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { swipeable, rubberBand } from "../../../behaviors/swipe/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { chevronDown } from "../../../icons/glyphs/chevronDown.ts";
import { chevronUp } from "../../../icons/glyphs/chevronUp.ts";
import type { IconProp } from "../../../icons/types.ts";
import tr from "./tr.ts";
import "./one-handed.css";

messages("tr", tr);

/** The thumb side the app narrows toward: none (only slides down), start / end (mirrored in RTL), left / right. */
export type OneHandedSide = "none" | "start" | "end" | "left" | "right";

/** Texts of OneHanded; every one has a translated default. */
export interface OneHandedLabels {
  on?: string | undefined;
  off?: string | undefined;
  toggle?: string | undefined;
  handle?: string | undefined;
  back?: string | undefined;
  hint?: string | undefined;
  easy?: string | undefined;
  ok?: string | undefined;
  hard?: string | undefined;
}

export interface OneHandedProps {
  /** On or off. With `setActive` (`bind:active`) it is controlled. @tr Açık ya da kapalı. `setActive` ile (`bind:active`) denetimli olur. */
  active?: MaybeFn<boolean | undefined>;
  /** Writes the state back (`bind:active`). @tr Durumu geri yazar (`bind:active`). */
  setActive?: ((on: boolean) => void) | undefined;
  /** Called when it turns on or off (by any trigger). @tr Açılınca ya da kapanınca çağrılır (her tetikleyiciyle). */
  onActiveChange?: Handler<[active: boolean]> | undefined;
  /** How far the app slides down: a fraction of the height (≤ 1) or px. Default 0.42. @tr Uygulamanın ne kadar aşağı kaydığı: yüksekliğin kesri (≤ 1) ya da px. Varsayılan 0.42. */
  offset?: number | undefined;
  /** Narrow the app toward the thumb: none (default), start, end (mirrored in RTL), left, right. @tr Uygulamayı başparmağa doğru daralt: none (varsayılan), start, end (RTL'de aynalanır), left, right. */
  side?: MaybeFn<OneHandedSide | undefined>;
  /** Scale of the narrowed app when `side` is set (0.6–1). Default 0.86. @tr `side` verildiğinde daralan uygulamanın ölçeği (0.6–1). Varsayılan 0.86. */
  narrow?: number | undefined;
  /** Swipe down on the bottom edge zone turns it on, swipe up turns it off. Default true. @tr Alt kenar şeridinde aşağı kaydırma açar, yukarı kaydırma kapatır. Varsayılan true. */
  swipe?: boolean | undefined;
  /** The handle at the bottom edge: a double tap (Enter / Space from the keyboard) toggles. Default true. @tr Alt kenardaki tutamak: iki kez dokunma (klavyeden Enter / Space) açar / kapatır. Varsayılan true. */
  handle?: boolean | undefined;
  /** A floating toggle button at the bottom end corner. Default false. @tr Alt uç köşede yüzen bir aç / kapa düğmesi. Varsayılan false. */
  button?: boolean | undefined;
  /** The button's icon (default: a chevron that points where the app goes). @tr Düğmenin ikonu (varsayılan: uygulamanın gideceği yönü gösteren ok). */
  icon?: IconProp;
  /** Draw the thumb-zone guide (easy / ok / hard reach) over the screen. @tr Başparmak bölgesi kılavuzunu (kolay / orta / zor erişim) ekranın üstüne çizer. */
  guide?: MaybeFn<boolean | undefined>;
  /** Height of the bottom edge zone in px. Default 28. @tr Alt kenar şeridinin yüksekliği, px. Varsayılan 28. */
  zone?: number | undefined;
  /** Swipe distance (px) that toggles. Default 24. @tr Aç / kapa için gereken kaydırma mesafesi (px). Varsayılan 24. */
  threshold?: number | undefined;
  /** Triggers do nothing (an active mode can still be turned off). @tr Tetikleyiciler bir şey yapmaz (açık mod yine kapatılabilir). */
  disabled?: MaybeFn<boolean | undefined>;
  /** Own texts: on / off announcements, the button, the handle, the back area, its hint and the guide's zones. @tr Kendi metinlerin: açık / kapalı duyuruları, düğme, tutamak, dönüş alanı, ipucu ve kılavuz bölgeleri. */
  labels?: OneHandedLabels | undefined;
  /** Movement: true (default), false (snaps) or `{ duration, easing }` (ms; a motion engine easing). @tr Hareket: true (varsayılan), false (anında) ya da `{ duration, easing }` (ms; bir hareket motoru eğrisi). */
  motion?: boolean | { duration?: number | undefined; easing?: string | undefined } | undefined;
  /** Extra classes on the root. @tr Köke eklenen sınıflar. */
  class?: ClassProp;
  /** The app. @tr Uygulama. */
  children?: unknown;
}

const DOUBLE_TAP = 320;

/** `<OneHanded bind:active={$reach} side="end" button guide={$design}><MyApp /></OneHanded>` — give it a height (the screen). */
export function OneHanded(props: OneHandedProps): Element {
  const own = signal(!!untrack(() => val(props.active)));
  const active = (): boolean => (props.setActive ? !!val(props.active) : own());
  const touched = signal(false);
  const L = (k: keyof OneHandedLabels, def: () => string) => (): string => props.labels?.[k] ?? def();
  const set = (on: boolean): void => {
    if (on === untrack(active)) return;
    if (on && val(props.disabled)) return;
    touched.set(true);
    if (props.setActive) props.setActive(on); else own.set(on);
    props.onActiveChange?.(on);
  };
  // uncontrolled with a changing `active` accessor: follow it
  if (!props.setActive && typeof props.active === "function") effect(() => { const v = !!val(props.active); untrack(() => own.set(v)); });

  let root!: HTMLElement, stage!: HTMLElement, back: HTMLElement | null = null, handleEl: HTMLElement | null = null;
  let pos = 0, moving: Played | null = null;
  const mo = props.motion;
  const timing = typeof mo === "object" ? mo : null;
  const height = (): number => root?.clientHeight || root?.getBoundingClientRect?.().height || 0;
  const offsetPx = (): number => { const o = props.offset ?? 0.42; return o <= 1 ? Math.max(0, o) * height() : o; };
  const sided = (): boolean => (val(props.side) ?? "none") !== "none";
  const scaleAt = (d: number): number => {
    const full = offsetPx(), k = clamp(props.narrow ?? 0.86, 0.6, 1);
    return sided() && full ? 1 - (1 - k) * clamp(d / full, 0, 1) : 1;
  };
  const form = (d: number): string => `translate3d(0, ${d}px, 0) scale(${scaleAt(d)})`;
  const paint = (d: number): void => { pos = d; setStyle(stage, { transform: d ? form(d) : null }); };
  const to = (d: number): void => {
    moving?.cancel();
    const from = pos;
    paint(d);
    if (still(mo) || from === d) return;
    moving = play(stage, [{ transform: form(from) }, { transform: form(d) }], { duration: timing?.duration ?? 380, easing: timing?.easing ?? "expo", fill: "none" });
  };
  onCleanup(() => moving?.cancel());

  // follow the state (and the side / offset): the first run places it without movement
  let first = true;
  effect(() => {
    const on = active();
    val(props.side);
    untrack(() => {
      if (!stage) return;
      const d = on ? offsetPx() : 0;
      if (first) { first = false; paint(d); return; }
      to(d);
      if (on && back && !still(mo)) play(back, [{ opacity: 0 }, { opacity: 1 }], { duration: 240, delay: 120, easing: "out", fill: "none" });
      // the back area goes away while focused: keep the focus on the handle
      if (!on && back && globalThis.document?.activeElement === back) handleEl?.focus();
    });
  });
  // Escape returns (only while on)
  effect(() => { if (active()) on(globalThis.document, "keydown", (e: KeyboardEvent) => { if (e.key === "Escape") set(false); }); });

  // the bottom edge zone: swipe down / up follows the finger, a double tap on it (the handle) toggles
  let lastTap = 0;
  const zone = (el: HTMLElement): void => {
    swipeable(el, {
      axis: "y", ignore: "button",
      onPress: () => props.swipe !== false || props.handle !== false,
      accept: (p) => props.swipe !== false && (untrack(active) ? p.dy < 0 : p.dy > 0 && !val(props.disabled)),
      onStart: () => { moving?.cancel(); },
      onMove: (p) => {
        const full = offsetPx(), base = untrack(active) ? full : 0, d = base + p.dy;
        paint(d > full ? full + rubberBand(d - full) : Math.max(0, d));
      },
      onEnd: (p) => {
        const on = untrack(active), th = props.threshold ?? 24;
        const flip = on ? p.dy < -th || p.vy < -0.4 : p.dy > th || p.vy > 0.4;
        if (flip) set(!on);
        if (untrack(active) === on) to(on ? offsetPx() : 0);
      },
      onTap: (e) => {
        if (props.handle === false) return;
        if (lastTap && e.timeStamp - lastTap < DOUBLE_TAP) { lastTap = 0; set(!untrack(active)); } else lastTap = e.timeStamp;
      },
    });
  };

  const status = (): string => (!touched() ? "" : active() ? L("on", () => t`One-handed mode on`)() : L("off", () => t`One-handed mode off`)());
  const sideClass = (): string => `m-oh-side-${val(props.side) ?? "none"}`;
  return h("div", {
    class: () => cx("m-oh", sideClass(), active() && "is-active", val(props.guide) && "has-guide", val(props.class)),
    // the screen turned or resized: a fractional offset follows it
    ref: (x: HTMLElement) => { root = x; observeSize(x, () => { if (stage && untrack(active)) paint(offsetPx()); }); },
  },
  h("div", { class: "m-oh-stage", ref: (x: HTMLElement) => { stage = x; queueMicrotask(() => { if (untrack(active)) paint(offsetPx()); first = false; }); } }, props.children),
  // the empty top area while on: a tap returns
  h("button", {
    type: "button", class: "m-oh-back", "aria-label": L("back", () => t`Back to full screen`), tabindex: () => (active() ? null : -1),
    style: () => ({ "block-size": active() ? `${Math.round(offsetPx())}px` : null }),
    ref: (x: HTMLElement) => { back = x; }, onClick: () => set(false),
  }, h("span", { class: "m-oh-hint", "aria-hidden": "true" }, ownIcon(undefined, chevronUp, "m-oh-hint-icon"), h("span", null, L("hint", () => t`Tap to go back`)))),
  () => (val(props.guide) ? guideView(L) : null),
  (props.swipe !== false || props.handle !== false) && h("div", { class: "m-oh-zone", style: { "block-size": `${props.zone ?? 28}px` }, ref: zone },
    props.handle !== false && h("span", {
      class: "m-oh-handle", role: "button", tabindex: 0, "aria-pressed": () => (active() ? "true" : "false"),
      "aria-label": L("handle", () => t`One-handed mode (double tap)`), ref: (x: HTMLElement) => { handleEl = x; },
      onKeyDown: (e: KeyboardEvent) => { if (isActivateKey(e)) { e.preventDefault(); set(!untrack(active)); } },
    })),
  props.button && h(IconButton, {
    class: "m-oh-toggle", variant: "raised", shape: "round", pressed: active, label: L("toggle", () => t`One-handed mode`),
    icon: () => (props.icon !== undefined ? ownIcon(props.icon, chevronDown) : ownIcon(undefined, active() ? chevronUp : chevronDown)),
    onClick: () => set(!untrack(active)),
  }),
  h("div", { class: "m-sr-only", role: "status", "aria-live": "polite" }, status));
}

// the thumb-zone heat: reach from the bottom corner of the thumb's side (right unless the side says left / start in LTR)
function guideView(L: (k: keyof OneHandedLabels, def: () => string) => () => string): Element {
  const zone = (cls: string, rx: number, ry: number): Element => h("ellipse", { class: cls, cx: 100, cy: 100, rx, ry });
  return h("div", { class: "m-oh-guide", "aria-hidden": "true" },
    h("svg", { class: "m-oh-heat", viewBox: "0 0 100 100", preserveAspectRatio: "none" },
      h("rect", { class: "m-oh-hard", x: 0, y: 0, width: 100, height: 100 }),
      zone("m-oh-ok", 128, 68),
      zone("m-oh-easy", 86, 42)),
    h("span", { class: "m-oh-tag m-oh-tag-hard" }, L("hard", () => t`Hard`)),
    h("span", { class: "m-oh-tag m-oh-tag-ok" }, L("ok", () => t`OK`)),
    h("span", { class: "m-oh-tag m-oh-tag-easy" }, L("easy", () => t`Easy`)));
}
