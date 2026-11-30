// BottomNav (march/ui): the mobile tab bar. A colored bubble slides to the active tab (motion engine, FLIP), the
// active icon pops, tabs carry count / dot badges, and an optional raised Create button in the middle wears a slowly
// turning ring of the four HADİ colors (decorative: it stays still with reduced motion).
import { effect, untrack, onCleanup, signal } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t } from "../../../core/i18n.ts";
import { val, cx, icon, glyph, type MaybeFn, type ClassProp } from "../../../ui/util.ts";
import { Badge } from "../../../ui/badge.ts";
import { OverflowText } from "../../../ui/marquee.ts";
import { colorAttr, tokenColor, COLOR_TOKENS, BRAND_COLORS, type ColorToken } from "../../../theme/colors.ts";
import { plus } from "../../../icons/glyphs/plus.ts";
import { play } from "../../../motion/play.ts";
import { setStyle } from "../../../motion/env.ts";
import { openCreateMenu, type BottomNavAction, type CreateMenuLook } from "./actions.ts";
import "./bottom-nav.css";
import type { IconProp } from "../../../icons/types.ts";
import type { Handler } from "../../../core/util.ts";

export type { BottomNavAction, CreateMenuLook };

export interface BottomNavItem {
  id: string;
  label: MaybeFn<string>;
  icon?: IconProp;
  /** Icon while active (default: `icon`). */
  activeIcon?: IconProp;
  /** Count badge (hidden at 0; 120 → "99+"). */
  badge?: MaybeFn<number | null | undefined>;
  /** A dot instead of a count. */
  dot?: MaybeFn<boolean | undefined>;
  /** Bubble color while active (tint "brand"). Default: the four HADİ colors in turn. */
  color?: ColorToken | undefined;
  /** Render as a link. */
  href?: string | undefined;
}

export interface BottomNavProps {
  /** The tabs: each with an id, a label and an icon. @tr Sekmeler: her birinin id'si, etiketi ve ikonu. */
  items: readonly BottomNavItem[];
  /** Active item id. @tr Etkin öğenin id'si. */
  value: MaybeFn<string | null | undefined>;
  /** Called with the id of the tab a person picked. @tr Seçilen sekmenin id'siyle çağrılır. */
  onChange?: Handler<[id: string]> | undefined;
  /** Shows the raised Create button in the middle. With `createActions` it runs on a long press (the default action). @tr Ortada yükseltilmiş Create düğmesini gösterir. `createActions` ile birlikte uzun basışta çalışır (varsayılan eylem). */
  onCreate?: Handler<[]> | undefined;
  /** The Create button opens a menu of these actions (new post, story, live…). Live. @tr Create düğmesi bu eylemlerin menüsünü açar (yeni gönderi, hikâye, canlı yayın…). Canlı. */
  createActions?: MaybeFn<readonly BottomNavAction[] | null | undefined>;
  /** Look of the Create menu: "fan" (round buttons on an arc, default), "stack" (pills above the button) or "sheet" (a list from the bottom). @tr Create menüsünün görünümü: "fan" (yay üzerinde yuvarlak düğmeler, varsayılan), "stack" (düğmenin üstünde hap şeklinde) ya da "sheet" (alttan açılan liste). */
  createMenu?: MaybeFn<CreateMenuLook | undefined>;
  /** Title of the Create menu (the sheet's heading and the menu's name). `false`: no heading (the menu keeps its name). @tr Create menüsünün başlığı (sheet başlığı ve menünün adı). `false`: başlık yok (menü adını korur). */
  createTitle?: MaybeFn<string | false | undefined>;
  /** The grab handle on top of the "sheet" menu. Default true. @tr "sheet" menüsünün üstündeki tutamaç. Varsayılan true. */
  createHandle?: boolean | undefined;
  /** Called with the action a person picked (after its own `run`). @tr Seçilen eylemle (kendi `run`'ından sonra) çağrılır. */
  onAction?: Handler<[id: string]> | undefined;
  /** Accessible name of the Create button (default "Create"). @tr Create düğmesinin erişilebilir adı (varsayılan "Create"). */
  createLabel?: MaybeFn<string | undefined>;
  /** Own icon of the Create button (default: a plus). @tr Create düğmesinin kendi ikonu (varsayılan: artı). */
  createIcon?: IconProp;
  /** Ring colors of the Create button: color tokens ("brand-orange", "primary" …) or CSS colors; `false`: no ring. Default: the four HADİ colors (a theme's brand tokens first). @tr Create düğmesinin halka renkleri: renk token'ları ("brand-orange", "primary" …) ya da CSS renkleri; `false`: halka yok. Varsayılan: dört HADİ rengi (önce temanın marka token'ları). */
  ring?: readonly string[] | false | undefined;
  /** The colored bubble behind the active tab. Default true; `false`: the active tab is marked by its color only. @tr Etkin sekmenin arkasındaki renkli kabarcık. Varsayılan true; `false`: etkin sekme yalnız rengiyle belli olur. */
  bubble?: MaybeFn<boolean | undefined>;
  /** Motion (bubble slide, icon pop, button bounce, ring turn, menu fly-out). Default true; `false`: everything changes at once. @tr Hareket (kabarcık kayması, ikon zıplaması, düğme sekmesi, halka dönüşü, menü açılışı). Varsayılan true; `false`: her şey anında değişir. */
  motion?: MaybeFn<boolean | undefined>;
  /** Show labels under the icons. Default true (the label stays the accessible name either way). @tr İkonların altında etiketleri göster. Varsayılan true (etiket her durumda erişilebilir ad olarak kalır). */
  labels?: MaybeFn<boolean | undefined>;
  /** floating: a rounded bar with room around it · flat: edge to edge. Default floating. @tr floating: çevresinde boşluk olan yuvarlak çubuk · flat: kenardan kenara. Varsayılan floating. */
  variant?: MaybeFn<"floating" | "flat" | undefined>;
  /** brand: each tab's own color · accent: the theme accent for all. Default brand. @tr brand: her sekmenin kendi rengi · accent: hepsine temanın vurgu rengi. Varsayılan brand. */
  tint?: MaybeFn<"brand" | "accent" | undefined>;
  /** Accessible name of the navigation landmark. @tr Gezinme bölgesinin erişilebilir adı. */
  label?: MaybeFn<string | undefined>;
  /** Extra classes on the bar. @tr Çubuğa eklenen sınıflar. */
  class?: ClassProp;
}

/** Default colors of the ring around the Create button: the four HADİ brand colors (Heyecan orange, Aktivite blue, Dostluk green, İletişim purple), each as a CSS variable with a hex fallback, so a theme that defines its brand tokens recolors it. */
export const HADI_RING: readonly string[] = ["var(--m-brand-orange, #F2801F)", "var(--m-brand-blue, #1D9AD6)", "var(--m-brand-green, #78BE3A)", "var(--m-brand-purple, #A3338C)"];

/**
 * The tab bar at the bottom of a mobile app: a coloured bubble slides to the active tab, tabs carry count or dot badges,
 * and an optional raised Create button in the middle can open a menu of actions.
 * `<BottomNav items={tabs} value={$tab} onChange={(id) => $tab = id} onCreate={compose} />`
 */
export function BottomNav(props: BottomNavProps): Element {
  const items = props.items;
  const create = props.onCreate != null || props.createActions != null;
  const createAt = create ? Math.floor(items.length / 2) : -1;
  const slots = items.length + (create ? 1 : 0);
  const slotOf = (i: number): number => (create && i >= createAt ? i + 1 : i);
  const colorOf = (it: BottomNavItem, i: number): ColorToken => it.color ?? BRAND_COLORS[i % BRAND_COLORS.length]!;
  const activeIndex = (): number => items.findIndex((it) => it.id === val(props.value));
  const brand = (): boolean => (val(props.tint) ?? "brand") === "brand";
  const labels = (): boolean => val(props.labels) ?? true;
  const moves = (): boolean => val(props.motion) !== false;
  const bubbleOn = (): boolean => val(props.bubble) !== false;
  let bubble!: HTMLElement, ring: HTMLElement | undefined, core: HTMLElement | undefined;
  const icons: HTMLElement[] = [];

  const tab = (it: BottomNavItem, i: number): Element => {
    const on = (): boolean => val(props.value) === it.id;
    const attrs = {
      class: () => cx("m-bnav-item", on() && "is-active"),
      "data-m-color": () => (brand() ? colorAttr(colorOf(it, i)) : null),
      "aria-current": () => (on() ? "page" : null),
      "aria-label": () => val(it.label),
      onClick: (e: MouseEvent) => {
        if (it.href && (e.metaKey || e.ctrlKey || e.shiftKey)) return;
        if (it.href && props.onChange) e.preventDefault();
        if (!on()) props.onChange?.(it.id);
      },
    };
    const body = [
      h("span", { class: "m-bnav-icon", ref: (x: HTMLElement) => { icons[i] = x; } },
        () => icon(on() && it.activeIcon != null ? it.activeIcon : it.icon, "m-bnav-glyph"),
        it.badge !== undefined && h(Badge, { count: it.badge, class: "m-bnav-badge" }),
        it.dot !== undefined && (() => val(it.dot) && h(Badge, { dot: true, tone: "danger", class: "m-bnav-dot" }))),
      () => labels() && h(OverflowText, { class: "m-bnav-label", "aria-hidden": "true" }, () => val(it.label)),
    ];
    return it.href ? h("a", { ...attrs, href: it.href }, body) : h("button", { ...attrs, type: "button" }, body);
  };

  const ringOn = props.ring !== false;
  const ringColors = (props.ring && props.ring.length ? props.ring : HADI_RING).map((c) => ((COLOR_TOKENS as readonly string[]).includes(c) ? tokenColor(c) : c));
  const actions = (): readonly BottomNavAction[] => val(props.createActions) ?? [];
  const menuOpen = signal(false);
  let closeMenu: (() => void) | null = null, held = false, timer: ReturnType<typeof setTimeout> | undefined;
  const bounce = (): void => {
    const btn = core?.parentElement;
    if (btn && moves()) play(btn, [{ transform: "scale(1)" }, { transform: "scale(1.12)" }, { transform: "scale(1)" }], { duration: 420, fill: "none" });
  };
  const press = (e: MouseEvent): void => {
    if (held) { held = false; return; } // a long press already ran the default action
    if (actions().length) {
      if (closeMenu) { closeMenu(); return; }
      bounce();
      menuOpen.set(true);
      closeMenu = openCreateMenu(e.currentTarget as HTMLElement, actions(), {
        look: val(props.createMenu) ?? "fan", title: val(props.createTitle), handle: props.createHandle, motion: moves(),
        onPick: (a) => { a.run?.(); props.onAction?.(a.id); },
        onClose: () => { closeMenu = null; menuOpen.set(false); },
      });
      return;
    }
    if (core && moves()) play(core, [{ transform: "rotate(0deg)" }, { transform: "rotate(90deg)" }, { transform: "rotate(0deg)" }], { duration: 420, easing: "easeOutBack", fill: "none" });
    bounce();
    props.onCreate?.();
  };
  // with a menu, a long press runs the default action (onCreate) at once, as on a phone
  const hold = (e: PointerEvent): void => {
    // a long press whose click never came (the pointer left, a touch turned into a context menu) must not eat this one
    held = false;
    if (!actions().length || !props.onCreate || e.button !== 0) return;
    clearTimeout(timer);
    timer = setTimeout(() => { held = true; bounce(); props.onCreate?.(); }, 520);
  };
  const release = (): void => clearTimeout(timer);
  onCleanup(() => { clearTimeout(timer); closeMenu?.(); });
  const createSlot = create && h("div", { class: "m-bnav-create-slot" },
    h("button", {
      type: "button", class: () => cx("m-bnav-create", menuOpen() && "is-open"), "aria-label": () => val(props.createLabel) ?? t`Create`, onClick: press,
      "aria-haspopup": () => (actions().length ? "menu" : null), "aria-expanded": () => (actions().length ? String(menuOpen()) : null),
      onPointerDown: hold, onPointerUp: release, onPointerLeave: release, onPointerCancel: release,
      onContextMenu: (e: Event) => { if (actions().length && props.onCreate) e.preventDefault(); },
    },
      ringOn && h("span", { class: "m-bnav-ring", "aria-hidden": "true", ref: (x: HTMLElement) => { ring = x; setStyle(x, { "--m-bnav-ring": `conic-gradient(${[...ringColors, ringColors[0]].join(", ")})` }); } }),
      h("span", { class: "m-bnav-core", ref: (x: HTMLElement) => { core = x; } }, props.createIcon != null ? icon(props.createIcon, "m-bnav-glyph") : glyph(plus, "m-svg m-bnav-glyph"))));

  const cells: unknown[] = items.map(tab);
  if (createSlot) cells.splice(createAt, 0, createSlot);

  const root = h("nav", {
    class: () => cx("m-bnav", `m-bnav-${val(props.variant) ?? "floating"}`, !labels() && "m-bnav-nolabels", !bubbleOn() && "m-bnav-nobubble", val(props.class)),
    "aria-label": () => val(props.label) ?? t`Main`,
  },
  h("div", { class: "m-bnav-bar", ref: (x: HTMLElement) => { setStyle(x, { "--m-bnav-n": String(slots) }); } },
    h("span", {
      class: () => cx("m-bnav-bubble", (activeIndex() < 0 || !bubbleOn()) && "is-hidden"), "aria-hidden": "true",
      "data-m-color": () => { const i = activeIndex(); return brand() && i >= 0 ? colorAttr(colorOf(items[i]!, i)) : null; },
      ref: (x: HTMLElement) => { bubble = x; },
    }),
    cells)) as HTMLElement;

  // the bubble moves to the active slot: inline position first, then the motion engine plays the difference (FLIP)
  let prev = -1;
  effect(() => {
    const i = activeIndex();
    untrack(() => {
      if (i < 0) { prev = -1; return; }
      const before = prev >= 0 && bubble.isConnected ? bubble.getBoundingClientRect().left : null;
      setStyle(bubble, { "--m-bnav-i": String(slotOf(i)) });
      if (before != null && prev !== i && moves()) {
        const dx = before - bubble.getBoundingClientRect().left;
        if (dx) play(bubble, [{ transform: `translate3d(${dx}px, 0, 0)` }, { transform: "translate3d(0, 0, 0)" }], { duration: 420, easing: "easeOutBack", fill: "none" });
        const ic = icons[i];
        if (ic) play(ic, [{ transform: "scale(0.8)" }, { transform: "scale(1.15)" }, { transform: "scale(1)" }], { duration: 360, easing: "easeOutCubic", fill: "none" });
      }
      prev = i;
    });
  });

  // ring: a slow turn on the motion engine; decorative, so reduced motion keeps it still
  let spin: { cancel(): void } | null = null, alive = true;
  if (create) queueMicrotask(() => { if (ring && alive && moves()) spin = play(ring, [{ transform: "rotate(0deg)" }, { transform: "rotate(360deg)" }], { duration: 12000, iterations: Infinity, easing: "linear" }); });
  onCleanup(() => { alive = false; spin?.cancel(); });
  return root;
}
