// ContextMenu's long press, loaded when a ContextMenu mounts with `longPress` on (march/ui does not carry it): a touch
// or pen hold opens the menu at the finger (the swipe behavior's hold: any movement first leaves the gesture to the
// page, so scrolling stays), with a haptic, while a copy of the held item lifts out of a dimmed, blurred page (its own
// layer, under the menu) on the motion engine. The browser's own long-press menu event that follows is swallowed.
import { effect, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { openLayer } from "../../../dom/portal.ts";
import { on } from "../../../core/util.ts";
import { setStyle } from "../../../ui/util.ts";
import { swipeable } from "../../../behaviors/swipe/index.ts";
import { haptic, hapticOf } from "../../../behaviors/haptic/index.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import type { ContextMenuProps } from "./index.ts";

// what a hold lifts when `preview` is true: the nearest list item, row, option, card or chat bubble
const LIFT = "[data-m-lift], li, [role=row], [role=option], [role=listitem], [role=gridcell], .m-list-row, .m-card, .m-chat-bubble";

/** Wire the hold on the host; `show` opens the menu at a point, `isOpen` tells when it closed (the copy drops). */
export function hold(host: HTMLElement, props: ContextMenuProps, show: (x: number, y: number, target: Element) => void, isOpen: () => unknown): void {
  const ms = typeof props.longPress === "number" ? Math.max(150, props.longPress) : 500;
  let lifted: { close(): void } | null = null, held = false;
  let press: { x: number; y: number; target: Element } | null = null;
  host.setAttribute("data-m-hold", "");

  // the item a hold lifts out of the page
  const liftOf = (target: Element): Element | null => {
    const p = props.preview;
    if (p === false) return null;
    const el = typeof p === "function" ? p(target) : target.closest(typeof p === "string" ? p : LIFT);
    return el && host.contains(el) ? el : null;
  };
  const lift = (el: Element): { close(): void } => {
    const r = el.getBoundingClientRect();
    const copy = el.cloneNode(true) as HTMLElement;
    for (const x of [copy, ...Array.from(copy.querySelectorAll("[id]"))]) x.removeAttribute("id");
    copy.setAttribute("aria-hidden", "true"); copy.setAttribute("inert", "");
    copy.classList.add("m-ctxmenu-lifted");
    setStyle(copy, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
    const scrim = h("div", { class: "m-ctxmenu-scrim", "aria-hidden": "true" }) as HTMLElement;
    const off = openLayer("popover", h("div", { class: "m-ctxmenu-lift" }, scrim, copy) as HTMLElement);
    const moving = !still(props.motion);
    if (moving) {
      play(scrim, [{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: "easeOutCubic" });
      play(copy, [{ transform: "scale(0.97)" }, { transform: "scale(1.04)" }], { duration: 320, easing: "easeOutBack" });
    } else setStyle(copy, { transform: "scale(1.04)" });
    let gone = false;
    return {
      close() {
        if (gone) return;
        gone = true;
        if (!moving) { off(); return; }
        play(scrim, [{ opacity: 1 }, { opacity: 0 }], { duration: 160, easing: "easeInCubic" });
        void play(copy, [{ transform: "scale(1.04)", opacity: 1 }, { transform: "scale(1)", opacity: 0 }], { duration: 160, easing: "easeInCubic" }).finished.then(off);
      },
    };
  };
  const drop = (): void => { lifted?.close(); lifted = null; };

  swipeable(host, {
    holdMs: ms, ignore: "input, textarea, select, [contenteditable]",
    onPress: (e) => { held = false; if (e.pointerType === "mouse" || e.pointerType == null) return false; press = { x: e.clientX, y: e.clientY, target: e.target as Element }; return true; },
    accept: () => false,
    onHold: () => {
      if (!press || (props.when && !props.when(press.target))) return;
      held = true;
      const it = liftOf(press.target);
      const k = hapticOf(props.haptic, "medium");
      if (k) haptic(k);
      drop();
      lifted = it ? lift(it) : null;
      show(press.x, press.y, press.target);
    },
  });
  // the browser's own long-press menu event after the hold already opened it
  on<MouseEvent>(host, "contextmenu", (e) => { if (held) { held = false; e.preventDefault(); e.stopPropagation(); } }, true);
  // the copy goes when the menu closes (and with the component)
  effect(() => { if (!isOpen()) drop(); });
  onCleanup(drop);
}
