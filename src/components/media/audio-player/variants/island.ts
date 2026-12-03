// "island": a floating pill (cover, title, play). Hover or tap and it springs open into a card with the Seekbar and the
// transport; leave, tap again or Escape and it folds back. The size change is a FLIP morph on the engine (transform
// only), replaceable as the "morph" animation.
import "./island.css";
import { signal, untrack } from "../../../../core/reactive.ts";
import { h } from "../../../../dom/h.ts";
import { later } from "../../../../ui/util.ts";
import { chevronDown } from "../../../../icons/glyphs/chevronDown.ts";
import { PlayButton } from "../../play-button/index.ts";
import { IconButton } from "../../../actions/icon-button/index.ts";
import { Cover, Meta, SeekRow, Transport, type Ctx } from "../shared.ts";

export function island(ctx: Ctx): Element {
  const open = signal(false);
  let pill!: HTMLElement;
  let hover: ReturnType<typeof setTimeout> | null = null;
  const set = (v: boolean): void => {
    if (untrack(open) === v) return;
    const from = pill.getBoundingClientRect();
    open.set(v);
    const to = pill.getBoundingClientRect();
    ctx.anim("morph")?.(pill, { on: v, from, to });
    ctx.props.onExpand?.(v);
  };
  const still = ctx.still() ? false : undefined;
  pill = h("div", {
    class: () => (open() ? "m-ap-pill is-open" : "m-ap-pill"),
    onPointerEnter: (e: PointerEvent) => { if (e.pointerType === "mouse") { if (hover) clearTimeout(hover); hover = later(() => set(true), 120); } },
    onPointerLeave: (e: PointerEvent) => { if (e.pointerType === "mouse") { if (hover) clearTimeout(hover); hover = later(() => set(false), 260); } },
    onKeyDown: (e: KeyboardEvent) => { if (e.key === "Escape" && untrack(open)) { e.stopPropagation(); set(false); } },
  },
  () => (open()
    ? h("div", { class: "m-ap-pill-card" },
      h("div", { class: "m-ap-head" }, Cover(ctx, "m-ap-cover-md"), Meta(ctx),
        h(IconButton, { icon: chevronDown, size: "sm", class: "m-ap-pill-toggle", label: () => ctx.text("close"), "aria-expanded": "true", onClick: () => set(false) })),
      SeekRow(ctx, { size: "sm" }),
      Transport(ctx, { size: "md" }))
    : h("div", { class: "m-ap-pill-row" },
      Cover(ctx, "m-ap-cover-xs"),
      h(IconButton, { class: "m-ap-pill-toggle m-ap-pill-title", label: () => `${ctx.text("expand")}: ${ctx.title()}`, title: false, "aria-expanded": "false", onClick: () => set(true) },
        h("span", { class: "m-ap-pill-text" }, ctx.title)),
      h(PlayButton, { player: ctx.player, size: "sm", variant: "ghost", class: "m-ap-play", motion: still })))) as HTMLElement;
  return h("div", { class: "m-ap-body m-ap-island-body" }, pill);
}
