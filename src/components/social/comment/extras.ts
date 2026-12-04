// The popups of Comment, loaded on the first press (import()): the reaction picker in a Popover and the "⋯" menu
// panel. Most comments are only read, so a page of comments does not download Popover, ReactionPicker and Menu until
// someone reacts or opens a menu.
import { h } from "../../../dom/h.ts";
import { Popover } from "../../overlays/popover/index.ts";
import { ReactionPicker } from "../reaction-picker/index.ts";
import { menuPanel, menuItems, type MenuItem } from "../../actions/menu/index.ts";

export interface PanelOptions { anchor: () => Element | undefined; open: () => boolean; close: (refocus?: boolean) => void; label: () => string }

/** The reaction picker hanging from the "+" button. */
export function reactionPanel(o: PanelOptions & { emojis: readonly string[] | undefined; selected: () => string | null; onPick: (emoji: string) => void }): unknown {
  return h(Popover, {
    anchor: o.anchor, open: o.open, onOpenChange: (on: boolean, why: string) => { if (!on) o.close(why === "escape"); },
    placement: "top-start", flush: true, width: "auto", label: o.label,
    children: () => h(ReactionPicker, { emojis: o.emojis, selected: o.selected, onPick: (e: string) => { o.close(true); o.onPick(e); } }),
  });
}

/** The "⋯" menu panel (arrow keys, Home / End, Tab closes: Menu's own panel). */
export function morePanel(o: PanelOptions & { items: () => readonly MenuItem[]; ref: (panel: HTMLElement) => void }): unknown {
  return menuPanel({ anchor: o.anchor, open: o.open, close: o.close, items: o.items, label: o.label, ref: o.ref });
}
/** Focus the first entry of an open menu panel. */
export const focusFirst = (panel: HTMLElement | undefined): void => { menuItems(panel)[0]?.focus(); };
