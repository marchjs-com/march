// "vinyl": a record on a turntable. The record is a JogWheel (grooves, the cover as its label, it turns with the time
// at 33⅓ rpm and you scratch it by dragging); the tonearm swings onto the groove when it plays and back when it stops.
import "./vinyl.css";
import { effect, untrack } from "../../../../core/reactive.ts";
import { h } from "../../../../dom/h.ts";
import { setStyle } from "../../../../motion/env.ts";
import { JogWheel } from "../../jog-wheel/index.ts";
import { Picture } from "../../../media/picture/index.ts";
import { Meta, Transport, Tools, type Ctx } from "../shared.ts";
import { ARM_PLAY, ARM_REST } from "../motion.ts";

/** One turn of a 33⅓ rpm record, in seconds. */
const TURN = 1.8;

export function vinyl(ctx: Ctx): Element {
  const p = ctx.player;
  const spin = ctx.anim("spin");
  const own = !!ctx.props.animations?.spin;
  const label = (): unknown => {
    const c = ctx.cover();
    return h("span", { class: "m-ap-label" }, c ? h(Picture, { src: c, alt: "", fit: "cover" }) : h("span", { class: "m-ap-label-text" }, ctx.title));
  };
  const record = h(JogWheel, {
    player: p, size: 232, secondsPerTurn: TURN, detents: 0, grooves: true, spin: !!spin && !own,
    motion: ctx.still() ? false : undefined, color: ctx.props.color, class: "m-ap-record",
    center: h("span", { class: "m-ap-label-wrap" }, () => ctx.part(typeof ctx.props.cover === "string" ? undefined : ctx.props.cover, label)),
    "aria-label": untrack(ctx.title),
  }) as Element;
  // your own spin: called with the angle the time gives
  if (spin && own) effect(() => { const a = (p.time() / TURN) * 360; untrack(() => { const pl = record.querySelector(".m-jog-platter"); if (pl) spin(pl, { angle: a }); }); });

  const arm = h("svg", { class: "m-ap-arm", viewBox: "0 0 60 200", "aria-hidden": "true", focusable: "false" },
    h("circle", { class: "m-ap-arm-base", cx: 30, cy: 24, r: 18 }),
    h("circle", { class: "m-ap-arm-pivot", cx: 30, cy: 24, r: 7 }),
    h("path", { class: "m-ap-arm-rod", d: "M30 24 L30 150 Q30 168 18 176" }),
    h("rect", { class: "m-ap-arm-head", x: 6, y: 170, width: 20, height: 26, rx: 4, transform: "rotate(28 16 183)" })) as Element;
  setStyle(arm, { rotate: `${untrack(p.playing) ? ARM_PLAY : ARM_REST}deg` });
  let first = true;
  effect(() => {
    const on = p.playing();
    untrack(() => {
      if (first) { first = false; return; }
      const a = ctx.anim("tonearm");
      if (a) a(arm, { on }); else setStyle(arm, { rotate: `${on ? ARM_PLAY : ARM_REST}deg` });
    });
  });

  return h("div", { class: "m-ap-body" },
    h("div", { class: "m-ap-deck" }, h("div", { class: "m-ap-plinth" }, record, arm)),
    Meta(ctx, "m-ap-meta-center"),
    Transport(ctx, { size: "lg" }),
    Tools(ctx));
}
