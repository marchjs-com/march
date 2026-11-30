// OverflowToolbar (march/ui): a toolbar whose items that do not fit go to a "More" menu, lowest priority first.
// Items are plain actions or command ids (the Command manager: label, icon, shortcut, availability and busy state come
// from the command, so the palette, menus and this toolbar show the same thing). Toggle items (aria-pressed),
// separators, roving focus with the arrow keys (mirrored in RTL), tooltips with the shortcut.
import "./overflow-toolbar.css";
import { computed, effect, untrack, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, icon, type MaybeFn, type ClassProp } from "../../../ui/util.ts";
import { ownIcon } from "../../../ui/parts.ts";
import { Menu, Tooltip, type MenuItem } from "../../../ui/menu.ts";
import { Button } from "../button/index.ts";
import { IconButton } from "../icon-button/index.ts";
import { Divider } from "../../layout/stack/index.ts";
import { labelWithKey } from "../../../ui/key-label.ts";
import { rovingFocus } from "../../../behaviors/roving-focus/index.ts";
import { overflowFit } from "../../../ui/fit.ts";
import { commandBinding, type CommandBinding } from "../../../managers/command/ui.ts";
import { play } from "../../../motion/play.ts";
import { still, motionPreset } from "../../../motion/engine/parts.ts";
import { more } from "../../../icons/glyphs/more.ts";
import { type ColorToken } from "../../../theme/colors.ts";
import type { IconProp } from "../../../icons/types.ts";
import type { Handler } from "../../../core/util.ts";

messages("tr", { "More": "Daha fazla", "More actions": "Diğer eylemler" });

export interface ToolbarItem {
  id: string;
  label?: MaybeFn<string>;
  icon?: IconProp;
  onSelect?: Handler<[]> | undefined;
  /** A command id (Command manager): label, icon, shortcut, disabled and run come from it unless given here. */
  command?: string;
  /** A toggle button (aria-pressed). */
  pressed?: MaybeFn<boolean | undefined>;
  disabled?: MaybeFn<boolean | undefined>;
  shortcut?: string;
  /** Higher stays longer when space runs out (default 0). */
  priority?: number;
  /** Show the label next to the icon (icon-only by default when there is an icon). */
  showLabel?: boolean;
  danger?: boolean;
  /** A divider (other fields are ignored). */
  separator?: boolean;
}

export interface OverflowToolbarProps {
  /** The buttons: `{ id, label, icon, onSelect, pressed, disabled, priority, … }`; those that do not fit go to the More menu. @tr Düğmeler: `{ id, label, icon, onSelect, pressed, disabled, priority, … }`; sığmayanlar More menüsüne geçer. */
  items: MaybeFn<readonly ToolbarItem[]>;
  /** Accessible name. @tr Erişilebilir ad. */
  label: MaybeFn<string>;
  /** sm (default) or md. @tr sm (varsayılan) ya da md. */
  size?: "sm" | "md";
  /** Content after the items that never overflows (a search field, a status). @tr Öğelerden sonra gelen, hiç taşmayan içerik (arama alanı, durum). */
  end?: unknown;
  /** Accessible name of the More button and its menu (default: "More actions", translated). @tr More düğmesinin ve menüsünün erişilebilir adı (varsayılan: "More actions", çevrilir). */
  moreLabel?: MaybeFn<string | undefined>;
  /** Icon of the More button (default: three dots): your own node / icon. @tr More düğmesinin ikonu (varsayılan: üç nokta): kendi düğümün / ikonun. */
  moreIcon?: IconProp;
  /** Tooltips of icon-only buttons (default true); false: none (the buttons keep their accessible names). @tr Yalnız ikonlu düğmelerin ipuçları (varsayılan true); false: yok (düğmeler erişilebilir adlarını korur). */
  tooltips?: boolean | undefined;
  /** How an item comes back from the More menu: "pop" (default), "fade", "none" / false, or `(el) => …` (your own animation). @tr Bir öğe More menüsünden nasıl geri gelir: "pop" (varsayılan), "fade", "none" / false ya da `(el) => …` (kendi animasyonun). */
  motion?: "pop" | "fade" | "none" | false | ((el: Element) => unknown) | undefined;
  /** Extra classes on the toolbar. @tr Araç çubuğuna eklenen sınıflar. */
  class?: ClassProp;
}

/**
 * A one-line toolbar that fits its width: items that do not fit move into a "More" menu, lowest `priority` first, and
 * come back when there is room. Items are plain buttons or command ids (label, icon, shortcut and state from the command).
 */
export function OverflowToolbar(props: OverflowToolbarProps): Element {
  const list = computed(() => val(props.items) ?? []);
  let row: HTMLElement | undefined, moreEl: HTMLElement | undefined;

  // one binding per item (command or plain); a hidden command (no permission) is left out everywhere
  const bound = computed(() => list().map((it) => ({ it, b: it.separator ? null : commandBinding(it) })));
  const present = computed(() => bound().filter((x) => !x.b?.hidden()));

  const gap = (): number => (row ? parseFloat(globalThis.getComputedStyle?.(row).columnGap ?? "0") || 0 : 0);
  const fit = overflowFit({
    items: present,
    measure: () => (row ? [...row.children].map((c) => ((c as HTMLElement).offsetWidth || 0) + gap()) : null),
    priority: (i) => { const items = untrack(present); return (items[i]!.it.separator ? items[i - 1]?.it.priority : items[i]!.it.priority) ?? 0; },
    reserve: () => (moreEl?.offsetWidth || 32) + gap(),
    room: (w) => w + (moreEl && !moreEl.hidden ? moreEl.offsetWidth + 2 : 0),
    // a separator next to a hidden item (or at an edge) is not useful
    adjust: (next) => { const items = untrack(present); next.forEach((v, i) => { if (v && items[i]!.it.separator && (!next[i - 1] || !next.slice(i + 1).some(Boolean))) next[i] = false; }); },
    // items coming back slide in (motion engine), or the way `motion` says
    onChange: (next, before) => {
      const enter = props.motion ?? "pop";
      if (!still(enter)) queueMicrotask(() => next.forEach((v, i) => {
        const el = v && before[i] === false ? row?.children[i] : null;
        if (!el) return;
        if (typeof enter === "function") enter(el);
        else play(el, motionPreset(enter === "fade" ? "fade" : "pop"), { duration: 180, easing: "easeOutCubic" });
      }));
    },
  });
  const { shown, isShown } = fit;

  const SEL = ".m-otb-btn, .m-otb-more > button";
  const button = (it: ToolbarItem, b: CommandBinding): unknown => {
    const tip = (): string => labelWithKey(b.label(), b.shortcut());
    const iconOnly = !!b.icon() && !it.showLabel;
    const shared = {
      class: () => cx("m-otb-btn", iconOnly && "is-icon", it.danger && "is-danger", b.busy() && "is-busy"),
      tabindex: "-1", ...(it.pressed !== undefined ? { pressed: () => !!val(it.pressed) } : null),
      "aria-keyshortcuts": () => b.shortcut() ?? null, disabled: () => b.disabled(), onClick: () => b.run(),
      icon: () => icon(b.icon(), "m-otb-icon"),
    };
    const btn = iconOnly ? h(IconButton, { ...shared, size: props.size === "md" ? "md" : "sm", label: tip, title: false })
      : h(Button, { ...shared, variant: "ghost", size: props.size === "md" ? "md" : "sm" }, () => b.label());
    return iconOnly && props.tooltips !== false ? h(Tooltip, { text: tip, placement: "bottom", children: btn }) : btn;
  };
  const items = (): unknown => present().map((x, i) => untrack(() => h("div", { class: "m-otb-item", hidden: () => !isShown(i) },
    x.it.separator ? h(Divider, { vertical: true, class: "m-otb-sep" }) : button(x.it, x.b!))));
  const overflow = computed((): MenuItem[] => present().flatMap((x, i): MenuItem[] => {
    if (isShown(i)) return [];
    if (x.it.separator) return ["-"];
    const b = x.b!;
    const sc = b.shortcut();
    return [{ label: () => b.label(), icon: b.icon(), onSelect: () => b.run(), disabled: () => b.disabled(), ...(sc ? { shortcut: sc } : {}), ...(x.it.danger ? { danger: true } : {}),
      // a toggle keeps its state in the menu (menuitemcheckbox)
      ...(x.it.pressed !== undefined ? { checked: () => !!val(x.it.pressed) } : {}) }];
  }).filter((m, i, a) => m !== "-" || (i > 0 && i < a.length - 1 && a[i - 1] !== "-")));

  const buttons = (): HTMLElement[] => {
    const root = row?.parentElement;
    return root ? [...root.querySelectorAll<HTMLElement>(SEL)].filter((b) => !b.closest("[hidden]") && !(b as HTMLButtonElement).disabled) : [];
  };
  // one tab stop: the first enabled button (the roving-focus behavior moves it with the arrow keys and on focus)
  effect(() => { shown(); present(); queueMicrotask(() => { const bs = buttons(); if (bs.length && !bs.some((b) => b.tabIndex === 0)) bs[0]!.tabIndex = 0; }); });

  return h("div", { class: () => cx("m-otb", props.size === "md" ? "m-otb-md" : "m-otb-sm", val(props.class)), role: "toolbar", "aria-label": () => val(props.label), ref: (x: HTMLElement) => { onCleanup(rovingFocus(x, { orientation: "horizontal", selector: SEL })); } },
    h("div", { class: "m-otb-items", ref: (x: HTMLElement) => { row = x; fit.observe(x); } }, items),
    h("div", { class: "m-otb-more", hidden: () => overflow().length === 0, ref: (x: HTMLElement) => { moreEl = x; } },
      h(Menu, { label: () => val(props.moreLabel) ?? t`More actions`, icon: ownIcon(props.moreIcon === false ? undefined : props.moreIcon ?? undefined, more), items: () => overflow(), size: "sm", variant: "ghost", placement: "bottom-end" })),
    props.end != null && h("div", { class: "m-otb-end" }, props.end));
}
