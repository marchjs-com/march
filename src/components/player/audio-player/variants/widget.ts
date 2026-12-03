// "widget": the home-screen widget look in three sizes. s: a square — the cover fills it, play in the corner. m: a wide
// card — cover, title, a thin progress line, play and next. l: a tall card — big cover, title, Seekbar, transport and
// the queue's next two tracks.
import "./widget.css";
import { h } from "../../../../dom/h.ts";
import { val } from "../../../../ui/util.ts";
import { PlayButton } from "../../play-button/index.ts";
import { Seekbar } from "../../seekbar/index.ts";
import { IconButton } from "../../../actions/icon-button/index.ts";
import { ListRow } from "../../../data/list-row/index.ts";
import { Picture } from "../../../media/picture/index.ts";
import { Cover, Meta, SeekRow, Transport, nextIcon, type Ctx } from "../shared.ts";

export function widget(ctx: Ctx): unknown {
  const still = ctx.still() ? false : undefined;
  return () => {
    const size = val(ctx.props.size) ?? "m";
    if (size === "s") return h("div", { class: "m-ap-body m-ap-w-s" },
      Cover(ctx, "m-ap-cover-fill"),
      h("div", { class: "m-ap-w-s-foot" }, Meta(ctx), h(PlayButton, { player: ctx.player, size: "sm", variant: "glass", class: "m-ap-play", motion: still })));
    if (size === "l") return h("div", { class: "m-ap-body m-ap-w-l" },
      Cover(ctx, "m-ap-cover-lg"),
      Meta(ctx),
      SeekRow(ctx, { size: "sm" }),
      Transport(ctx, { size: "lg", skip: false }),
      ctx.queue ? h("div", { class: "m-ap-w-next" },
        h("span", { class: "m-ap-w-next-title" }, () => ctx.text("upNext")),
        () => ctx.queue!.upNext().slice(0, 2).map((it) => h(ListRow, { size: "sm", lead: it.cover ? h(Picture, { src: it.cover, alt: "", fit: "cover", class: "m-ap-w-thumb" }) : null, title: it.title ?? "", sub: it.artist ?? "" }))) : null);
    return h("div", { class: "m-ap-body m-ap-w-m" },
      Cover(ctx, "m-ap-cover-md"),
      h("div", { class: "m-ap-grow" }, Meta(ctx),
        ctx.has("seek") ? h(Seekbar, { player: ctx.player, size: "sm", motion: still, bubble: false, thumb: false, color: ctx.props.color }) : null),
      h("div", { class: "m-ap-w-buttons" },
        h(PlayButton, { player: ctx.player, size: "md", class: "m-ap-play", motion: still }),
        ctx.queue && ctx.has("next") ? h(IconButton, { icon: nextIcon, class: "m-ap-next m-ap-flip", label: () => ctx.text("next"), disabled: () => !ctx.hasNext(), onClick: () => ctx.next() }) : null));
  };
}
