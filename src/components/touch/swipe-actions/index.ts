// SwipeActions (march/touch): a row (a ListRow or any content) that slides aside to show its actions — leading ones from the
// start edge, trailing ones from the end edge (mirrored in RTL). A full swipe runs the outermost action with a stretch
// and a haptic; release snaps open or closed on the motion engine. One row is open at a time per group. The same
// actions are in a "More actions" menu button for keyboard and screen-reader users, and the revealed actions are
// focusable buttons.
import { signal, effect, untrack, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t } from "../../../core/i18n.ts";
import { val, cx, type MaybeFn, type ClassProp } from "../../../ui/util.ts";
import { isRtl, listen, type Handler } from "../../../core/util.ts";
import { locked } from "../../../ui/behave.ts";
import { play } from "../../../motion/play.ts";
import { setStyle } from "../../../motion/env.ts";
import { still } from "../../../motion/engine/parts.ts";
import { swipeable, rubberBand, fling, nearest } from "../../../behaviors/swipe/index.ts";
import { dismiss } from "../../../behaviors/dismiss/index.ts";
import { haptic, hapticOf, type HapticKind } from "../../../behaviors/haptic/index.ts";
import { Button } from "../../actions/button/index.ts";
import { Menu, type MenuItem } from "../../actions/menu/index.ts";
import { more } from "../../../icons/glyphs/more.ts";
import { colorAttr, type ColorToken } from "../../../theme/colors.ts";
import type { IconProp } from "../../../icons/types.ts";
import "./swipe-actions.css";

export type SwipeSide = "leading" | "trailing";

/** One action behind the row. */
export interface SwipeAction {
  /** Text under the icon, and the accessible name. @tr İkonun altındaki metin ve erişilebilir ad. */
  label: MaybeFn<string>;
  /** The glyph above the label. @tr Metnin üstündeki glif. */
  icon?: IconProp;
  /** Fill colour token (default: primary for leading, neutral for trailing; danger for `destructive`). @tr Dolgu renk belirteci (varsayılan: baştakiler primary, sondakiler neutral; `destructive` ise danger). */
  color?: ColorToken | undefined;
  /** A destructive action (delete, remove): the danger colour, marked in the menu. @tr Yıkıcı eylem (sil, kaldır): tehlike rengi, menüde işaretli. */
  destructive?: boolean | undefined;
  /** The action cannot be run. @tr Eylem çalıştırılamaz. */
  disabled?: MaybeFn<boolean | undefined>;
  /** Runs the action; the row closes afterwards (a returned promise is awaited) unless `keepOpen`. @tr Eylemi çalıştırır; ardından satır kapanır (dönen söz beklenir), `keepOpen` yoksa. */
  onSelect?: (() => unknown) | undefined;
  /** The row stays open after the action ran (a toggle such as "Pin"). @tr Eylemden sonra satır açık kalır ("Sabitle" gibi bir aç / kapa). */
  keepOpen?: boolean | undefined;
}

/** Motion of the row: true (default), false (snaps), or your own `{ duration, easing }` (ms, an engine easing). */
export type SwipeMotion = boolean | { duration?: number | undefined; easing?: string | undefined };

export interface SwipeActionsProps {
  /** Actions revealed at the start edge (swipe toward the end); the first is the outermost. @tr Başlangıç kenarında beliren eylemler (sona doğru kaydırınca); ilki en dıştakidir. */
  leading?: readonly SwipeAction[] | undefined;
  /** Actions revealed at the end edge (swipe toward the start); the first is the outermost. @tr Bitiş kenarında beliren eylemler (başa doğru kaydırınca); ilki en dıştakidir. */
  trailing?: readonly SwipeAction[] | undefined;
  /** Full swipe runs the outermost action: true (both sides, default), false, or one side. @tr Tam kaydırma en dıştaki eylemi çalıştırır: true (iki yan, varsayılan), false ya da tek yan. */
  full?: boolean | SwipeSide | undefined;
  /** Share of the row width past which a swipe is full (0.3–0.95). Default 0.6. @tr Kaydırmanın tam sayıldığı satır genişliği payı (0.3–0.95). Varsayılan 0.6. */
  fullAt?: number | undefined;
  /** Rows with the same group name keep one open at a time; false: independent. Default "default". @tr Aynı grup adlı satırlarda aynı anda bir tanesi açık kalır; false: bağımsız. Varsayılan "default". */
  group?: string | false | undefined;
  /** Open side (controlled): "leading", "trailing" or null. @tr Açık yan (denetimli): "leading", "trailing" ya da null. */
  open?: MaybeFn<SwipeSide | null | undefined>;
  /** Called when the row opens or closes (null). @tr Satır açılınca ya da kapanınca (null) çağrılır. */
  onOpenChange?: Handler<[side: SwipeSide | null]> | undefined;
  /** Called after an action ran, with its side and index. @tr Bir eylem çalıştıktan sonra yanı ve sırasıyla çağrılır. */
  onAction?: Handler<[side: SwipeSide, index: number]> | undefined;
  /** Haptic on a full swipe: true (medium, default), false, or a kind. @tr Tam kaydırmada dokunsal geri bildirim: true (medium, varsayılan), false ya da bir tür. */
  haptic?: boolean | HapticKind | undefined;
  /** Movement: true (default), false (snaps), or `{ duration, easing }`. @tr Hareket: true (varsayılan), false (hemen oturur) ya da `{ duration, easing }`. */
  motion?: SwipeMotion | undefined;
  /** The keyboard / screen-reader "More actions" menu button (shown on focus). Default true. @tr Klavye / ekran okuyucu için "More actions" menü düğmesi (odakta görünür). Varsayılan true. */
  menu?: boolean | undefined;
  /** Texts: the menu button's name. Defaults are translated. @tr Metinler: menü düğmesinin adı. Varsayılanlar çevrilir. */
  labels?: { menu?: string } | undefined;
  /** Swiping and the actions do nothing. @tr Kaydırma ve eylemler hiçbir şey yapmaz. */
  disabled?: MaybeFn<boolean | undefined>;
  /** Extra classes on the row host. @tr Satır kabına eklenen sınıflar. */
  class?: ClassProp;
  /** The row content (a ListRow, a card…). @tr Satırın içeriği (ListRow, kart…). */
  children?: unknown;
}

const ACT_W = 76, SETTLE = 280;
// one open row per group: the group's close function
const openRows = new Map<string, () => void>();

/** `<SwipeActions trailing={[{ label: "Delete", icon: trash, destructive: true, onSelect: remove }]}><ListRow title="…" /></SwipeActions>` */
export function SwipeActions(props: SwipeActionsProps): Element {
  // disabled may be an accessor (it follows a toggle): read it each time
  const off = (): boolean => locked({ disabled: val(props.disabled) });
  const lead = props.leading ?? [], trail = props.trailing ?? [];
  const side = signal<SwipeSide | null>(null);
  const full = signal(false);
  const mo = props.motion;
  const ms = (): number => (still(mo !== false) ? 0 : (typeof mo === "object" ? mo.duration : undefined) ?? SETTLE);
  const ease = typeof mo === "object" && mo.easing ? mo.easing : "easeOutCubic";
  const fullOn = (s: SwipeSide): boolean => props.full === undefined || props.full === true || props.full === s;
  const fullAt = Math.min(0.95, Math.max(0.3, props.fullAt ?? 0.6));
  const group = props.group === false ? null : props.group ?? "default";
  let root!: HTMLElement, row!: HTMLElement, leadSet: HTMLElement | null = null, trailSet: HTMLElement | null = null;
  let x = 0, x0 = 0, run: { cancel(): void } | null = null, stopDismiss: (() => void) | null = null, openAtPress = false;

  const rtl = (): boolean => isRtl(root);
  const tr = (v: number): string => (v ? `translate3d(${rtl() ? -v : v}px, 0, 0)` : "translate3d(0, 0, 0)");
  const widthOf = (set: HTMLElement | null, n: number): number => set?.getBoundingClientRect().width || n * ACT_W;
  const leadW = (): number => (lead.length ? widthOf(leadSet, lead.length) : 0);
  const trailW = (): number => (trail.length ? widthOf(trailSet, trail.length) : 0);
  const rowW = (): number => root.getBoundingClientRect().width || 360;
  const sideOf = (v: number): SwipeSide | null => (v > 0 ? "leading" : v < 0 ? "trailing" : null);
  const edgeAct = (s: SwipeSide): HTMLElement | null => (s === "leading" ? leadSet : trailSet)?.querySelector<HTMLElement>(".m-swipe-act") ?? null;

  const paint = (v: number): void => {
    x = v;
    setStyle(row, { transform: tr(v) });
    root.classList.toggle("is-leading", v > 0);
    root.classList.toggle("is-trailing", v < 0);
    // full: the outermost action's face rides along the row edge
    const s = sideOf(v);
    if (full.peek() && s) { const a = edgeAct(s), w = a?.getBoundingClientRect().width || ACT_W; if (a) setStyle(a, { transform: tr(v > 0 ? Math.max(0, v - w) : Math.min(0, v + w)) }); }
  };
  const setFull = (on: boolean, s: SwipeSide | null): void => {
    if (on === full.peek()) return;
    full.set(on);
    const k = hapticOf(props.haptic, "medium");
    if (on && k) haptic(k);
    if (!on) for (const a of [edgeAct("leading"), edgeAct("trailing")]) if (a) setStyle(a, { transform: null });
    const set = s === "leading" ? leadSet : s === "trailing" ? trailSet : null;
    const others = set ? Array.from(set.querySelectorAll<HTMLElement>(".m-swipe-act")).slice(1) : [];
    const d = ms() ? 160 : 0;
    for (const o of others) play(o, on ? [{ opacity: 1, transform: "scale(1)" }, { opacity: 0, transform: "scale(0.6)" }] : [{ opacity: 0, transform: "scale(0.6)" }, { opacity: 1, transform: "scale(1)" }], { duration: d, easing: "easeOutCubic", fill: "both" });
  };

  const settle = (v: number, duration = ms()): Promise<void> => {
    run?.cancel();
    const from = x;
    paint(v);
    if (!duration || from === v) { run = null; return Promise.resolve(); }
    const a = play(row, [{ transform: tr(from) }, { transform: tr(v) }], { duration, easing: ease, fill: "none" });
    run = a;
    return a.finished;
  };
  const report = (s: SwipeSide | null): void => {
    if (s === side.peek()) return;
    side.set(s);
    props.onOpenChange?.(s);
    if (group) { if (s) { const prev = openRows.get(group); if (prev && prev !== closeRow) prev(); openRows.set(group, closeRow); } else if (openRows.get(group) === closeRow) openRows.delete(group); }
    stopDismiss?.(); stopDismiss = null;
    if (s) stopDismiss = dismiss(root, { inside: () => Array.from(globalThis.document?.querySelectorAll?.(".m-menu") ?? []), onDismiss: (why) => { closeRow(); if (why === "escape") root.querySelector<HTMLElement>(".m-swipe-row [tabindex], .m-swipe-row a, .m-swipe-row button")?.focus(); } });
  };
  function closeRow(): void { setFull(false, null); void settle(0); report(null); }
  const openSide = (s: SwipeSide): void => { setFull(false, null); void settle(s === "leading" ? leadW() : -trailW()); report(s); };

  /** Run an action (from a button, the menu or a full swipe). */
  const runAction = async (s: SwipeSide, i: number, swept = false): Promise<void> => {
    const a = (s === "leading" ? lead : trail)[i];
    if (!a || off() || val(a.disabled)) return;
    if (swept) await settle(s === "leading" ? rowW() : -rowW(), ms() ? 200 : 0);
    try { await a.onSelect?.(); } catch { /* the caller reports its own errors; the row still settles */ }
    props.onAction?.(s, i);
    if (!a.keepOpen || swept) closeRow();
  };

  // the gesture: the swipe behavior along x (axis lock, release velocity, click after a swipe swallowed)
  const gesture = (el: HTMLElement): void => {
    swipeable(el, {
      axis: "x", ignore: "input, textarea, select, [contenteditable], [role=slider]",
      onPress: () => { openAtPress = side.peek() != null; return !off() && (lead.length > 0 || trail.length > 0); },
      onStart: () => { run?.cancel(); x0 = x; root.classList.add("is-dragging"); },
      onMove: (p) => {
        const raw = x0 + p.di;
        const lw = leadW(), tw = trailW(), w = rowW();
        let v: number;
        if (raw > 0) v = !lw ? rubberBand(raw, 2) : fullOn("leading") ? Math.min(raw, w) : raw > lw ? lw + rubberBand(raw - lw) : raw;
        else v = !tw ? -rubberBand(-raw, 2) : fullOn("trailing") ? Math.max(raw, -w) : raw < -tw ? -tw - rubberBand(-raw - tw) : raw;
        const s = sideOf(v);
        setFull(!!s && fullOn(s) && Math.abs(v) >= w * fullAt && (s === "leading" ? lw : tw) > 0, s);
        paint(v);
      },
      onEnd: (p, cancelled) => {
        root.classList.remove("is-dragging");
        const s = sideOf(x);
        if (!cancelled && full.peek() && s) { void runAction(s, 0, true); return; }
        setFull(false, null);
        const spots = [0, ...(lead.length ? [leadW()] : []), ...(trail.length ? [-trailW()] : [])];
        const at = nearest(spots, fling(x, rtl() ? -p.vx : p.vx));
        if (at === 0) closeRow(); else openSide(at > 0 ? "leading" : "trailing");
      },
      onTap: () => { if (side.peek()) closeRow(); },
    });
    // a tap on an open row only closes it
    listen(el, { click: (e: Event) => { if (openAtPress) { openAtPress = false; e.preventDefault(); e.stopPropagation(); } } }, true);
  };

  // controlled open side
  effect(() => { const s = val(props.open); untrack(() => { if (s === undefined || s === side.peek()) return; if (s) openSide(s); else closeRow(); }); });
  onCleanup(() => { run?.cancel(); stopDismiss?.(); if (group && openRows.get(group) === closeRow) openRows.delete(group); });

  const toneOf = (a: SwipeAction, s: SwipeSide): string => colorAttr(a.destructive ? "danger" : a.color ?? (s === "leading" ? "primary" : "neutral")) as string;
  const set = (s: SwipeSide, acts: readonly SwipeAction[]): unknown => acts.length > 0 && h("div", {
    class: cx("m-swipe-acts", `m-swipe-${s}`), "data-m-color": toneOf(acts[0]!, s),
    inert: () => (side() === s ? null : ""), "aria-hidden": () => (side() === s ? null : "true"),
  }, h("div", { class: "m-swipe-set", ref: (x: HTMLElement) => { if (s === "leading") leadSet = x; else trailSet = x; } },
    acts.map((a, i) => h(Button, {
      class: cx("m-swipe-act", a.destructive && "is-destructive"), variant: "ghost", icon: a.icon,
      "data-m-color": toneOf(a, s), disabled: () => !!val(a.disabled) || off(), tabindex: () => (side() === s ? null : "-1"),
      onClick: () => { void runAction(s, i); },
    }, () => val(a.label)))));

  const items = (): MenuItem[] => [
    ...lead.map((a, i) => ({ label: () => val(a.label), icon: a.icon, danger: !!a.destructive, disabled: () => !!val(a.disabled) || off(), onSelect: () => { void runAction("leading", i); } })),
    ...(lead.length && trail.length ? ["-" as const] : []),
    ...trail.map((a, i) => ({ label: () => val(a.label), icon: a.icon, danger: !!a.destructive, disabled: () => !!val(a.disabled) || off(), onSelect: () => { void runAction("trailing", i); } })),
  ];

  return h("div", {
    class: () => cx("m-swipe", side() && `is-open-${side()}`, full() && "is-full", off() && "is-disabled", val(props.class)),
    ref: (x: HTMLElement) => { root = x; },
  },
  set("leading", lead), set("trailing", trail),
  h("div", { class: "m-swipe-row", ref: (x: HTMLElement) => { row = x; gesture(x); } }, props.children),
  props.menu !== false && (lead.length > 0 || trail.length > 0) && h(Menu, {
    icon: more, label: () => props.labels?.menu ?? t`More actions`, class: "m-swipe-menu", variant: "ghost", size: "sm", placement: "bottom-end",
    disabled: () => off(), items,
  }));
}
