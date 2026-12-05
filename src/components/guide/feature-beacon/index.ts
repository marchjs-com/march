// FeatureBeacon (march/guide): a pulsing dot on the corner of something new ("New: shared folders"). It wraps its
// child, or hangs on another element (`target`: a selector or an element). Pressing the dot opens a Popover tip with
// an optional image or video, a "New" badge, the title, a line of text, "Got it" and an optional "Learn more" hook.
// Once the tip has been seen (closed in any way) the dot goes away, and it stays away: remembered per `id` through the
// storage manager, or yours with `seen` / `onSeen`. The pulse is an endless loop on the motion engine, so reduced
// motion (and "Stop all") leave the dot still.
import "./feature-beacon.css";
import { signal, untrack, onCleanup, type Signal } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, later, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { colorAttr, type ColorToken } from "../../../theme/colors.ts";
import { ownPart } from "../../../ui/parts.ts";
import { focusables } from "../../../ui/focus.ts";
import { observeSize } from "../../../ui/observe.ts";
import type { Placement } from "../../../ui/popover.ts";
import { Portal } from "../../../dom/portal.ts";
import { still } from "../../../motion/engine/parts.ts";
import { play, type Played } from "../../../motion/play.ts";
import { storage } from "../../../managers/storage/index.ts";
import { Popover } from "../../overlays/popover/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { Button } from "../../actions/button/index.ts";
import { Badge } from "../../data/badge/index.ts";
import { StatusDot } from "../../feedback/status-dot/index.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** Own texts; each default is the built-in (translated) text. */
export interface FeatureBeaconLabels {
  /** The badge in the tip (default "New"); "" hides it. */
  badge?: string | undefined;
  /** "Got it". */
  gotIt?: string | undefined;
  /** "Learn more". */
  learnMore?: string | undefined;
  /** The dot's accessible name (default "New: <title>" when the title is text, else "New feature"). */
  dot?: string | undefined;
}

/** Where the dot sits on the element. */
export type BeaconCorner = "top-end" | "top-start" | "bottom-end" | "bottom-start" | "center";

/** The pulse: "pulse" (default: a ring that grows and fades), "none" / false, or your own `(dot) => playback` (an endless one). */
export type FeatureBeaconMotion = "pulse" | "none" | false | ((dot: HTMLElement) => Played | void);

export interface FeatureBeaconProps {
  /** Stable id of the feature: the seen state is remembered under it. @tr Özelliğin kalıcı id'si: görüldü durumu bununla hatırlanır. */
  id: string;
  /** The tip's title ("Shared folders"). @tr İpucunun başlığı ("Paylaşılan klasörler"). */
  title?: MaybeFn<unknown>;
  /** A line under the title. @tr Başlığın altında bir satır. */
  text?: MaybeFn<unknown>;
  /** An image, a video or any node above the title (a Picture, a short clip). @tr Başlığın üstünde bir görsel, video ya da herhangi bir düğüm (Picture, kısa bir klip). */
  media?: unknown;
  /** Hang the dot on this element instead of the child: a CSS selector, an element or `() => element`. @tr Noktayı çocuk yerine bu öğeye asar: bir CSS seçici, bir öğe ya da `() => öğe`. */
  target?: string | Element | (() => Element | null | undefined) | undefined;
  /** Where the dot sits: top-end (default), top-start, bottom-end, bottom-start, center (logical: mirrored in RTL). @tr Noktanın yeri: top-end (varsayılan), top-start, bottom-end, bottom-start, center (mantıksal: sağdan sola yazıda aynalanır). */
  corner?: BeaconCorner | undefined;
  /** Side of the tip (default bottom-start); it flips when there is no room. @tr İpucunun yönü (varsayılan bottom-start); yer yoksa ters yöne geçer. */
  placement?: Placement | undefined;
  /** Seen, controlled: while true there is no dot. @tr Görüldü, denetimli: doğruyken nokta yoktur. */
  seen?: MaybeFn<boolean | undefined>;
  /** Called once when the tip has been seen, with the id. @tr İpucu görüldüğünde id ile bir kez çağrılır. */
  onSeen?: Handler<[id: string]> | undefined;
  /** Remember the seen state in localStorage through the storage manager (default true; false with `seen`). @tr Görüldü durumunu depolama yöneticisiyle localStorage'da hatırla (varsayılan true; `seen` ile false). */
  remember?: boolean | undefined;
  /** Shows "Learn more" in the tip and is called by it. @tr İpucunda "Daha fazla bilgi"yi gösterir ve düğme onu çağırır. */
  onLearnMore?: Handler<[]> | undefined;
  /** Theme colour token of the dot (default: the accent). @tr Noktanın tema renk belirteci (varsayılan: vurgu rengi). */
  color?: ColorToken | undefined;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: FeatureBeaconLabels | undefined;
  /** The pulse: "pulse" (default), "none" / false, or `(dot) => playback`. @tr Nabız: "pulse" (varsayılan), "none" / false ya da `(dot) => playback`. */
  motion?: MaybeFn<FeatureBeaconMotion | undefined>;
  /** Extra classes on the dot's wrapper. @tr Noktanın sarmalayıcısına eklenen sınıflar. */
  class?: ClassProp;
  /** What the dot sits on (when there is no `target`). @tr Noktanın üzerinde durduğu şey (`target` yoksa). */
  children?: unknown;
}

const KEY = "beacon.";

/** Whether a feature's tip has been seen (the storage manager's local area). */
export const beaconSeen = (id: string): boolean => !!storage().local.getSync<boolean>(KEY + id, false);
/** Forget the seen state of one feature (the dot comes back next time it is drawn). */
export const resetBeacon = (id: string): void => storage().local.removeSync(KEY + id);

/**
 * `<FeatureBeacon id="shared-folders" title="Shared folders" text="Work on one folder together." onLearnMore={…}>
 *   <Button>Folders</Button></FeatureBeacon>`
 */
export function FeatureBeacon(props: FeatureBeaconProps): Element {
  const L = (): FeatureBeaconLabels => props.labels ?? {};
  const remember = props.remember ?? props.seen === undefined;
  const ownSeen = signal(remember ? beaconSeen(props.id) : false);
  const seen = (): boolean => (props.seen !== undefined ? !!val(props.seen) : ownSeen());
  let opened = false, box: Element | null = null;
  const markSeen = (): void => {
    if (untrack(seen)) return;
    ownSeen.set(true);
    if (remember) storage().local.setSync(KEY + props.id, true);
    props.onSeen?.(props.id);
    // the dot (the tip's trigger) is gone: focus goes to what it sat on instead of falling to the page
    queueMicrotask(() => {
      const active = globalThis.document?.activeElement;
      if (active && active !== globalThis.document.body && active.isConnected) return;
      const into = box ?? host?.();
      if (into) (focusables(into)[0] ?? (into as HTMLElement)).focus?.();
    });
  };
  const dotName = (): string => { const own = L().dot; if (own) return own; const x = val(props.title); return typeof x === "string" ? t`New: ${x}` : t`New feature`; };

  const tip = (close: (refocus?: boolean) => void): unknown => {
    const media = ownPart(props.media, () => null), text = val(props.text), badge = L().badge ?? t`New`;
    return h("div", { class: "m-beacon-tip" },
      media != null ? h("div", { class: "m-beacon-media" }, media) : null,
      h("div", { class: "m-beacon-body" },
        h("p", { class: "m-beacon-title" }, badge ? h(Badge, { class: "m-beacon-badge", tone: "info", size: "xs" }, badge) : null, h("span", null, () => val(props.title))),
        text != null ? h("p", { class: "m-beacon-text" }, () => val(props.text)) : null),
      h("div", { class: "m-beacon-actions" },
        props.onLearnMore ? h(Button, { size: "sm", variant: "ghost", onClick: () => { props.onLearnMore?.(); close(true); } }, L().learnMore ?? t`Learn more`) : null,
        h(Button, { class: "m-beacon-ok", size: "sm", variant: "primary", onClick: () => close(true) }, L().gotIt ?? t`Got it`)));
  };

  // one dot with its tip; the ring around it pulses on the engine (an endless loop: still under reduced motion)
  const beacon = (): Element => {
    const ping = h("span", { class: "m-beacon-ping", "aria-hidden": "true" }) as HTMLElement;
    const dot = h(IconButton, { class: "m-beacon-dot", size: "xs", shape: "round", label: dotName, title: false },
      ping, h(StatusDot, { class: "m-beacon-core", tone: "primary", size: "lg" })) as HTMLElement;
    let pulse: Played | void;
    queueMicrotask(() => {
      const m = val(props.motion);
      if (typeof m === "function") { pulse = m(dot); return; }
      if (still(m)) return;
      pulse = play(ping, { transform: ["scale(1)", "scale(2.6)"], opacity: [0.5, 0] }, { duration: 1600, iterations: Infinity, easing: "out" });
    });
    onCleanup(() => pulse?.cancel());
    return h(Popover, {
      class: () => cx("m-beacon", `m-beacon-${props.corner ?? "top-end"}`, val(props.class)),
      trigger: dot, placement: props.placement ?? "bottom-start", width: "sm", label: dotName, panelClass: "m-beacon-panel",
      onOpenChange: (open: boolean) => { if (open) opened = true; else if (opened) markSeen(); },
      children: tip,
    }) as Element;
  };
  let host: Signal<Element | null> | null = null;
  const shown = (): unknown => (seen() ? null : untrack(beacon));

  if (props.target == null) {
    return box = h("span", { class: "m-beacon-wrap", "data-m-color": colorAttr(props.color) }, props.children, shown) as Element;
  }
  // on another element: an overlay the size of the target, placed beside it in its parent (a Portal mounted there) at
  // its offsets, so the dot is never nested inside the target (a button in a button) and scrolls with it
  host = signal<Element | null>(null);
  const find = (): Element | null => {
    const x = props.target;
    return (typeof x === "string" ? globalThis.document?.querySelector(x) : typeof x === "function" ? x() : x) ?? null;
  };
  const target = host;
  // looked up once the page is drawn; a target that is not there yet (drawn by a sibling later) gets one more look
  queueMicrotask(() => { const el = find(); if (el) target.set(el); else later(() => target.set(find()), 120); });
  return h("span", { class: "m-beacon-anchor", hidden: "" }, () => {
    const el = target() as HTMLElement | null, parent = el?.parentElement;
    if (!el || !parent || seen()) return null;
    return untrack(() => {
      const at = signal<Record<string, string>>({});
      const measure = (): void => { at.set({ top: `${el.offsetTop}px`, left: `${el.offsetLeft}px`, width: `${el.offsetWidth}px`, height: `${el.offsetHeight}px` }); };
      measure();
      observeSize(el, measure);
      observeSize(parent, measure);
      return h(Portal, { mount: parent, children: h("span", { class: "m-beacon-on", "data-m-color": colorAttr(props.color), style: () => at() }, beacon()) });
    });
  }) as Element;
}
