// "story": full-bleed like reels and stories — the cover fills the frame, StoryProgress segments run over the top (one
// per track, the current one fills with the track), tap the start side for the previous track, the end side for the
// next (mirrored in RTL), the middle to play / pause, and hold anywhere to pause until you let go.
import "./story.css";
import { computed, onCleanup, untrack } from "../../../../core/reactive.ts";
import { h } from "../../../../dom/h.ts";
import { isRtl } from "../../../../core/util.ts";
import { swipeable } from "../../../../behaviors/swipe/index.ts";
import { StoryProgress } from "../../../social/story-progress/index.ts";
import { Cover, Meta, Transport, Tools, type Ctx } from "../shared.ts";

export function story(ctx: Ctx): Element {
  const p = ctx.player, q = ctx.queue;
  const count = computed(() => (q ? q.items().length : 1));
  const index = computed(() => (q ? Math.max(0, q.index()) : 0));
  const ms = computed(() => { const d = p.duration() || ctx.item()?.duration || 30; return (d * 1000) / (p.rate() || 1); });
  const frame = h("div", { class: "m-ap-story-frame" },
    Cover(ctx, "m-ap-cover-fill"),
    h("div", { class: "m-ap-story-shade", "aria-hidden": "true" }),
    h(StoryProgress, { count, index, duration: ms, paused: () => !p.playing(), run: () => ctx.item()?.src, class: "m-ap-story-bar", label: (i: number, n: number) => `${i + 1} / ${n}: ${untrack(ctx.title)}` }),
    h("div", { class: "m-ap-story-meta" }, Meta(ctx)),
    h("p", { class: "m-ap-story-hint m-sr-only" }, () => ctx.text("story"))) as HTMLElement;
  let held = false;
  onCleanup(swipeable(frame, {
    axis: "y",
    holdMs: 280,
    onTap: (e) => {
      const r = frame.getBoundingClientRect();
      let x = r.width ? (e.clientX - r.left) / r.width : 0.5;
      if (isRtl(frame)) x = 1 - x;
      if (x < 0.3) ctx.prev(); else if (x > 0.7) ctx.next(); else void p.toggle();
    },
    onHold: () => { held = untrack(p.playing); if (held) p.pause(); },
    onRelease: () => { if (held) void p.play(); held = false; },
  }));
  return h("div", { class: "m-ap-body" }, frame, Transport(ctx, { size: "md", play: "glass", skip: false, inverse: true }), Tools(ctx, { inverse: true }));
}
