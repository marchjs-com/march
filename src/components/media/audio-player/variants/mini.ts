// "mini": the slim bar of a music app — a progress line on top, cover, title, play, next, and (docked with `sticky`)
// close. A tap on the cover or the title opens the now-playing screen in a bottom sheet (Drawer) over the same player.
import { signal } from "../../../../core/reactive.ts";
import { h } from "../../../../dom/h.ts";
import { PlayButton } from "../../play-button/index.ts";
import { Seekbar } from "../../seekbar/index.ts";
import { IconButton } from "../../../actions/icon-button/index.ts";
import { Drawer } from "../../../overlays/drawer/index.ts";
import { ListRow } from "../../../data/list-row/index.ts";
import { Cover, nextIcon, closeIcon, type Ctx } from "../shared.ts";
import { nowPlaying } from "./now-playing.ts";

export function mini(ctx: Ctx): unknown {
  const open = signal(false);
  const still = ctx.still() ? false : undefined;
  const set = (v: boolean): void => { open.set(v); ctx.props.onExpand?.(v); };
  return [
    h("div", { class: "m-ap-body m-ap-mini-body" },
      ctx.has("seek") ? h(Seekbar, { player: ctx.player, size: "sm", motion: still, color: ctx.props.color, bubble: false, thumb: false, class: "m-ap-mini-line" }) : null,
      h("div", { class: "m-ap-row" },
        // the expand button holds cover and title: one big target, named "Open the player"
        h(ListRow, { class: "m-ap-expand", lead: Cover(ctx, "m-ap-cover-sm"), title: () => ctx.part(ctx.props.meta, () => ctx.title()), sub: () => (ctx.props.meta === undefined ? ctx.artist() : null),
          size: "sm", tooltip: undefined, "aria-label": () => `${ctx.text("expand")}: ${ctx.title()}`, "aria-haspopup": "dialog", "aria-expanded": () => String(open()), onClick: () => set(true) }),
        ctx.part(ctx.props.controlsStart, () => null),
        h(PlayButton, { player: ctx.player, size: "md", variant: "ghost", class: "m-ap-play", motion: still }),
        ctx.has("next") && ctx.queue ? h(IconButton, { class: "m-ap-next m-ap-flip", icon: nextIcon, label: () => ctx.text("next"), disabled: () => !ctx.hasNext(), onClick: () => ctx.next() }) : null,
        ctx.part(ctx.props.controlsEnd, () => null),
        ctx.close ? h(IconButton, { class: "m-ap-close", icon: closeIcon, size: "sm", label: () => ctx.text("close"), onClick: () => { ctx.player.pause(); ctx.close?.(); } }) : null)),
    h(Drawer, {
      open, onClose: () => set(false), side: "bottom", size: "full", label: ctx.text("nowPlaying"), class: "m-ap-sheet",
      motion: ctx.still() ? false : undefined,
      children: () => h("div", { class: () => (ctx.vars() ? "m-ap m-ap-now-playing m-ap-in-sheet m-ap-themed" : "m-ap m-ap-now-playing m-ap-in-sheet"), style: () => ctx.vars() ?? {} }, nowPlaying(ctx)),
    }),
  ];
}
