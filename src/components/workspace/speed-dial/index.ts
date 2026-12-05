// SpeedDial (march/workspace): a floating action button that fans out a few related actions — up, down, toward the
// inline start or end, or on an arc around it — each with its label. The actions come out one after another and go
// back in reverse (motion engine; replaceable or off), the + turns into ×, an optional scrim dims the page. It is a
// menu button: aria-expanded, arrow keys among the actions, Escape closes and gives focus back, a press outside closes
// (dismiss behavior). It can sit in the flow or pinned to a corner of the screen; start / end and arcs mirror in RTL.
import "./speed-dial.css";
import { signal, effect, untrack, onCleanup, getOwner } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, uid, isRtl, setStyle, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { play, type Played } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { ownIcon } from "../../../ui/parts.ts";
import { rovingFocus } from "../../../behaviors/roving-focus/index.ts";
import { dismiss } from "../../../behaviors/dismiss/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import type { ButtonHref } from "../../actions/button/index.ts";
import { plus } from "../../../icons/glyphs/plus.ts";
import type { IconProp } from "../../../icons/types.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** One action. */
export interface SpeedDialAction {
  id: string;
  label: string;
  icon: IconProp;
  onSelect?: Handler<[]> | undefined;
  /** Opens a link instead. */
  href?: ButtonHref | undefined;
  disabled?: boolean | undefined;
  /** A destructive action (danger look). */
  danger?: boolean | undefined;
}

/** Where the actions go. */
export type SpeedDialDirection = "up" | "down" | "start" | "end" | "radial";
/** Own motion of one action: called as each appears (`open` true) or goes. */
export type SpeedDialMotion = "pop" | "fade" | "none" | false | ((el: HTMLElement, index: number, open: boolean) => Played | void);

export interface SpeedDialProps {
  /** The actions `{ id, label, icon, onSelect, href, disabled, danger }` (3–6 read best). @tr Eylemler `{ id, label, icon, onSelect, href, disabled, danger }` (3–6 tanesi en iyi okunur). */
  actions: MaybeFn<readonly SpeedDialAction[]>;
  /** Open; with `setOpen` (`bind:open`) controlled. @tr Açık; `setOpen` ile (`bind:open`) denetimli. */
  open?: MaybeFn<boolean | undefined>;
  /** Writes the state back (`bind:open`). @tr Durumu geri yazar (`bind:open`). */
  setOpen?: ((v: boolean) => void) | undefined;
  /** Called when it opens or closes. @tr Açılınca ya da kapanınca çağrılır. */
  onOpenChange?: Handler<[open: boolean]> | undefined;
  /** "up" (default), "down", "start", "end" or "radial" (an arc). @tr "up" (varsayılan), "down", "start", "end" ya da "radial" (yay). */
  direction?: MaybeFn<SpeedDialDirection | undefined>;
  /** Radial: the arc's radius in px (default 84). @tr Yay: yarıçap, px (varsayılan 84). */
  radius?: MaybeFn<number | undefined>;
  /** Radial: the arc's span in degrees (default 90). @tr Yay: açı, derece (varsayılan 90). */
  arc?: MaybeFn<number | undefined>;
  /** "inline" (default) or pinned to a screen corner: "bottom-end", "bottom-start", "top-end", "top-start". @tr "inline" (varsayılan) ya da ekran köşesine iğneli: "bottom-end", "bottom-start", "top-end", "top-start". */
  placement?: MaybeFn<"inline" | "bottom-end" | "bottom-start" | "top-end" | "top-start" | undefined>;
  /** The labels beside the actions: true (default), "hover" (only on hover / focus) or false (names stay for screen readers). @tr Eylemlerin yanındaki etiketler: true (varsayılan), "hover" (yalnız üstüne gelince / odakta) ya da false (adlar ekran okuyucuda kalır). */
  showLabels?: MaybeFn<boolean | "hover" | undefined>;
  /** Dim the page behind while open (default false). @tr Açıkken arkadaki sayfayı karart (varsayılan false). */
  scrim?: MaybeFn<boolean | undefined>;
  /** Open on hover with a mouse (default false). @tr Fareyle üstüne gelince aç (varsayılan false). */
  hover?: MaybeFn<boolean | undefined>;
  /** Close after an action is picked (default true). @tr Bir eylem seçilince kapan (varsayılan true). */
  closeOnSelect?: MaybeFn<boolean | undefined>;
  /** The button's icon (default +, which turns into × while open). @tr Düğmenin ikonu (varsayılan +, açıkken ×'e döner). */
  icon?: IconProp;
  /** Icon while open (default: the same icon turned 45°). @tr Açıkken ikon (varsayılan: aynı ikon 45° dönmüş). */
  openIcon?: IconProp;
  /** The button's name (default "Actions"). @tr Düğmenin adı (varsayılan "Actions"). */
  label?: MaybeFn<string | undefined>;
  /** md or lg (default). @tr md ya da lg (varsayılan). */
  size?: "md" | "lg";
  /** How actions appear: "pop" (default), "fade", "none" / false, or `(el, index, open) => playback`. @tr Eylemlerin gelişi: "pop" (varsayılan), "fade", "none" / false ya da `(el, index, open) => playback`. */
  motion?: MaybeFn<SpeedDialMotion | undefined>;
  /** ms between two actions (default 35). @tr İki eylem arası ms (varsayılan 35). */
  stagger?: number | undefined;
  /** Extra classes on the root. @tr Köke eklenen sınıflar. */
  class?: ClassProp;
}

/** Where action `i` of `n` sits on an arc: px offsets from the button's centre (x toward the inline end in LTR). */
export function arcPoint(i: number, n: number, radius: number, span: number, start: number): { x: number; y: number } {
  const a = ((start + (n <= 1 ? span / 2 : (span * i) / (n - 1))) * Math.PI) / 180;
  return { x: Math.round(Math.cos(a) * radius), y: Math.round(-Math.sin(a) * radius) };
}

/** `<SpeedDial actions={[{ id: "photo", label: "Fotoğraf", icon: image, onSelect: … }]} placement="bottom-end" />` */
export function SpeedDial(props: SpeedDialProps): Element {
  const own = signal(false);
  const open = (): boolean => (props.setOpen ? !!val(props.open) : own());
  if (!props.setOpen && props.open !== undefined) effect(() => { const v = !!val(props.open); untrack(() => own.set(v)); });
  const dir = (): SpeedDialDirection => val(props.direction) ?? "up";
  const listId = uid("m-dial");
  let root!: HTMLElement, trigger!: HTMLElement, list!: HTMLElement;
  const set = (v: boolean, refocus = false): void => {
    if (v === untrack(open)) return;
    if (props.setOpen) props.setOpen(v); else own.set(v);
    props.onOpenChange?.(v);
    if (refocus) trigger.focus();
  };
  const items = (): HTMLElement[] => Array.from(list.querySelectorAll<HTMLElement>(".m-dial-item"));

  // radial: each action's place on the arc (the arc faces away from the corner; mirrored in RTL)
  const placeArc = (): void => {
    const els = items(), n = els.length, rtl = isRtl(root);
    const p = val(props.placement) ?? "inline", span = val(props.arc) ?? 90, r = val(props.radius) ?? 84;
    const top = p.startsWith("top"), start = p.endsWith("start");
    // default arc: from straight up toward the inline start (a button at the bottom-end corner)
    let from = top ? 180 : 90;
    if (start) from = top ? 270 : 0;
    if (p === "inline") from = 90 - span / 2 + 0;
    els.forEach((el, i) => {
      const pt = arcPoint(i, n, r, span, from);
      setStyle(el, { "--m-dial-x": `${rtl ? -pt.x : pt.x}px`, "--m-dial-y": `${pt.y}px` });
    });
  };

  // the actions come out one after another, and go back in reverse
  let first = true;
  effect(() => {
    const on = open();
    untrack(() => {
      if (!list) return;
      if (first) { first = false; list.hidden = !on; return; }
      const m = val(props.motion) ?? "pop", els = items(), gap = props.stagger ?? 35;
      if (on) { list.hidden = false; if (dir() === "radial") placeArc(); queueMicrotask(() => els.find((x) => !x.querySelector("button[disabled]"))?.querySelector<HTMLElement>(".m-dial-btn")?.focus()); }
      if (still(m)) { list.hidden = !on; return; }
      const runs = els.map((el, i) => {
        const k = on ? i : els.length - 1 - i;
        if (typeof m === "function") return m(el, i, on);
        const hidden = m === "fade" ? { opacity: 0 } : { opacity: 0, transform: "translate(calc(var(--m-dial-x, 0px) * -1), calc(var(--m-dial-y, 0px) * -1)) scale(.4)" };
        const shown = m === "fade" ? { opacity: 1 } : { opacity: 1, transform: "none" };
        return play(el, on ? [hidden, shown] : [shown, hidden], { duration: on ? 260 : 160, delay: k * gap, easing: on ? "spring" : "in", fill: on ? "backwards" : "forwards" });
      });
      if (!on) void Promise.all(runs.map((r) => r?.finished)).then(() => { if (!untrack(open)) { list.hidden = true; for (const r of runs) r?.cancel?.(); } }, () => {});
    });
  });

  // while open: a press outside or Escape closes it
  let stopDismiss: (() => void) | null = null;
  effect(() => {
    const on = open();
    untrack(() => { stopDismiss?.(); stopDismiss = on ? dismiss(root, { onDismiss: (why) => set(false, why === "escape") }) : null; });
  });

  const pick = (a: SpeedDialAction): void => {
    if (a.disabled) return;
    a.onSelect?.();
    if (val(props.closeOnSelect) !== false) set(false, !a.href);
  };

  const action = (a: SpeedDialAction): Element => h("li", { class: cx("m-dial-item", a.danger && "is-danger"), role: "none" },
    h("span", { class: "m-dial-label", "aria-hidden": "true" }, a.label),
    h(IconButton, { class: "m-dial-btn", role: "menuitem", size: "md", shape: "round", variant: a.danger ? "danger" : "raised", icon: a.icon, label: a.label, title: false, ...(a.href ? { href: a.href } : {}), disabled: !!a.disabled, onClick: () => pick(a) }));

  root = h("div", {
    class: () => cx("m-dial", `m-dial-${dir()}`, `m-dial-at-${val(props.placement) ?? "inline"}`, open() && "is-open",
      val(props.showLabels) === false ? "is-bare" : val(props.showLabels) === "hover" && "is-hover-labels", val(props.class)),
    onPointerEnter: (e: PointerEvent) => { if (val(props.hover) && e.pointerType === "mouse") set(true); },
    onPointerLeave: (e: PointerEvent) => { if (val(props.hover) && e.pointerType === "mouse") set(false); },
    onKeyDown: (e: KeyboardEvent) => { if (e.key === "Tab" && untrack(open) && list.contains(e.target as Node)) set(false); },
  },
  () => (val(props.scrim) ? h("div", { class: () => cx("m-dial-scrim", open() && "is-shown"), "aria-hidden": "true", onClick: () => set(false) }) : null),
  h("ul", { class: "m-dial-list", id: listId, role: "menu", hidden: !untrack(open), "aria-label": () => val(props.label) ?? t`Actions`, ref: (x: HTMLElement) => { list = x; } },
    () => (val(props.actions) ?? []).map(action)),
  h(IconButton, {
    class: "m-dial-trigger", size: props.size ?? "lg", shape: "round", variant: "solid", title: false,
    label: () => val(props.label) ?? t`Actions`, "aria-haspopup": "menu", "aria-expanded": () => String(open()), "aria-controls": listId,
    icon: () => (open() && props.openIcon !== undefined ? ownIcon(props.openIcon, plus, "m-dial-icon") : ownIcon(props.icon, plus, "m-dial-icon")),
    ref: (x: HTMLElement) => { trigger = x; },
    onClick: () => set(!untrack(open)),
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); set(true); }
    },
  })) as HTMLElement;

  const horizontal = (): boolean => dir() === "start" || dir() === "end";
  let stopRoving = rovingFocus(list, { orientation: untrack(horizontal) ? "horizontal" : "both", selector: ".m-dial-btn" });
  effect(() => { const hz = horizontal(); untrack(() => { stopRoving(); stopRoving = rovingFocus(list, { orientation: hz ? "horizontal" : "both", selector: ".m-dial-btn" }); }); });
  if (getOwner()) onCleanup(() => { stopRoving(); stopDismiss?.(); });
  return root;
}
