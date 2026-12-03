// "full": cover, title and artist, the Seekbar with the times, the transport row, then volume, speed, sleep, queue,
// download and your actions.
import { h } from "../../../../dom/h.ts";
import { Cover, Meta, SeekRow, Transport, Tools, type Ctx } from "../shared.ts";

export function full(ctx: Ctx): Element {
  return h("div", { class: "m-ap-body m-ap-full-body" },
    h("div", { class: "m-ap-head" }, Cover(ctx, "m-ap-cover-lg"), Meta(ctx)),
    SeekRow(ctx),
    Transport(ctx, { size: "lg" }),
    Tools(ctx));
}
