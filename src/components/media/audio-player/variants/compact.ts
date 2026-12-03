// "compact": one row for podcast and episode lists — play, cover, title over a thin Seekbar, time left, speed, download.
import { h } from "../../../../dom/h.ts";
import { PlayButton } from "../../play-button/index.ts";
import { Seekbar } from "../../seekbar/index.ts";
import { TimeDisplay } from "../../time-display/index.ts";
import { SpeedControl } from "../../speed-control/index.ts";
import { Cover, Meta, Download, type Ctx } from "../shared.ts";

export function compact(ctx: Ctx): Element {
  const still = ctx.still() ? false : undefined;
  return h("div", { class: "m-ap-body m-ap-row" },
    ctx.part(ctx.props.controlsStart, () => null),
    h(PlayButton, { player: ctx.player, size: "md", variant: "soft", class: "m-ap-play", motion: still }),
    Cover(ctx, "m-ap-cover-sm"),
    h("div", { class: "m-ap-grow" }, Meta(ctx), ctx.has("seek") ? h(Seekbar, { player: ctx.player, size: "sm", motion: still, color: ctx.props.color, bubble: false }) : null),
    ctx.has("time") ? h(TimeDisplay, { player: ctx.player, size: "sm", mode: "remaining", class: "m-ap-remaining" }) : null,
    ctx.has("speed") ? h(SpeedControl, { player: ctx.player, compact: true, size: "sm", motion: still }) : null,
    Download(ctx),
    ctx.part(ctx.props.actions, () => null),
    ctx.part(ctx.props.controlsEnd, () => null));
}
