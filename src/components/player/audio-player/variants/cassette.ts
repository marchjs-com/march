// "cassette": a tape. Two reels turn as the tape moves from the left pack to the right one: the full pack turns slowly,
// the thin one fast (the tape runs at one speed, so a reel's speed is 1 / its radius), the packs grow and shrink with
// the time, and the label carries the title in a hand-written look.
import "./cassette.css";
import { computed, effect, untrack } from "../../../../core/reactive.ts";
import { h } from "../../../../dom/h.ts";
import { Meta, Transport, Tools, type Ctx } from "../shared.ts";
import { clamp } from "../../../../core/util.ts";

const HUB = 15, FULL = 46, TAPE = 34; // px in the 320 × 200 drawing; TAPE: px of tape per second of audio (look only)

/** Radius of a tape pack holding `share` (0–1) of the tape: the area grows linearly with the tape on it. */
const radius = (share: number): number => Math.sqrt(HUB * HUB + (FULL * FULL - HUB * HUB) * clamp(share, 0, 1));

export function cassette(ctx: Ctx): Element {
  const p = ctx.player;
  const progress = computed(() => { const d = p.duration(); return d > 0 ? p.time() / d : 0; });
  const left = computed(() => radius(1 - progress())), right = computed(() => radius(progress()));
  const reel = (cx: number, pack: () => number, cls: string): [Element, Element] => {
    const spokes = h("g", { class: "m-ap-reel-spokes" },
      h("circle", { class: "m-ap-reel-hub", cx, cy: 92, r: HUB - 2 }),
      ...[0, 60, 120, 180, 240, 300].map((a) => h("rect", { class: "m-ap-reel-tooth", x: cx - 1.6, y: 92 - HUB + 2, width: 3.2, height: 6, rx: 1, transform: `rotate(${a} ${cx} 92)` })),
      h("circle", { class: "m-ap-reel-core", cx, cy: 92, r: 4 })) as Element;
    const g = h("g", { class: cx < 160 ? "m-ap-reel m-ap-reel-l" : "m-ap-reel m-ap-reel-r" },
      h("circle", { class: `m-ap-pack ${cls}`, cx, cy: 92, r: pack }), spokes) as Element;
    return [g, spokes];
  };
  const [lg, ls] = reel(104, left, "m-ap-pack-l"), [rg, rs] = reel(216, right, "m-ap-pack-r");

  // the reels: the angle follows the tape that went by (seeks jump, they do not spin wildly)
  let a = 0, b = 0, last = untrack(p.time);
  effect(() => {
    const now = p.time();
    untrack(() => {
      const anim = ctx.anim("reels");
      const dt = now - last;
      last = now;
      if (!anim || Math.abs(dt) > 2) return;
      const travel = dt * TAPE;
      a += (travel / left()) * (180 / Math.PI);
      b += (travel / right()) * (180 / Math.PI);
      anim(ls, { angle: a });
      anim(rs, { angle: b });
    });
  });

  const shell = h("svg", { class: "m-ap-shell", viewBox: "0 0 320 200", "aria-hidden": "true", focusable: "false" },
    h("rect", { class: "m-ap-shell-body", x: 4, y: 4, width: 312, height: 192, rx: 14 }),
    lg, rg,
    // the tape between the packs, along the bottom guides
    h("path", { class: "m-ap-tape", d: () => `M${104 - left()} 92 L 92 170 L 228 170 L ${216 + right()} 92` }),
    // the face plate with its window: the reels show through the hole
    h("path", { class: "m-ap-shell-face", "fill-rule": "evenodd", d: "M18 4 H302 A14 14 0 0 1 316 18 V182 A14 14 0 0 1 302 196 H18 A14 14 0 0 1 4 182 V18 A14 14 0 0 1 18 4 Z M86 54 H234 A38 38 0 0 1 234 130 H86 A38 38 0 0 1 86 54 Z" }),
    h("path", { class: "m-ap-shell-window", d: "M86 54 H234 A38 38 0 0 1 234 130 H86 A38 38 0 0 1 86 54 Z" }),
    h("path", { class: "m-ap-shell-bottom", d: "M60 196 L76 160 L244 160 L260 196 Z" }),
    ...[30, 290].map((x) => h("circle", { class: "m-ap-screw", cx: x, cy: 28, r: 4 })),
    ...[30, 290].map((x) => h("circle", { class: "m-ap-screw", cx: x, cy: 176, r: 4 })));
  return h("div", { class: "m-ap-body" },
    h("div", { class: "m-ap-tape-deck" },
      shell,
      h("div", { class: "m-ap-tape-label" },
        h("span", { class: "m-ap-tape-side", "aria-hidden": "true" }, "A"),
        h("span", { class: "m-ap-tape-title" }, ctx.title),
        h("span", { class: "m-ap-tape-artist" }, ctx.artist))),
    Meta(ctx, "m-ap-meta-center"),
    Transport(ctx, { size: "lg" }),
    Tools(ctx));
}
