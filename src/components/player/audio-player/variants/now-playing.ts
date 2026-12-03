// "now-playing": the full-screen view — the cover blurred over the whole backdrop, the big cover that breathes (with a
// `level` 0–1 when given: the gauge session's AudioReactive plugs in here, else a slow breath while it plays), title,
// the Seekbar, big controls, tools, and the lyrics beside it (a node, or LyricsView for a CueTrack / URL / the item's
// lyrics track).
import "./now-playing.css";
import { effect, untrack } from "../../../../core/reactive.ts";
import { h } from "../../../../dom/h.ts";
import { lazy } from "../../../../dom/lazy.ts";
import type { Played } from "../../../../motion/play.ts";
import type { CueTrack } from "../../../../captions/model.ts";
import { Overlay } from "../../../media/overlay/index.ts";
import { Cover, Meta, SeekRow, Transport, Tools, type Ctx } from "../shared.ts";

// lyrics are loaded with the view that shows them
const LyricsView = lazy(() => import("../../lyrics-view/index.ts"), { pick: "LyricsView", placeholder: "text" });

const isTrack = (x: unknown): x is CueTrack => !!x && typeof x === "object" && Array.isArray((x as CueTrack).cues) && !(x as Node).nodeType;

export function nowPlaying(ctx: Ctx): Element {
  const p = ctx.player, props = ctx.props;
  const art = Cover(ctx, "m-ap-cover-xl") as Element;

  // the breath: a level (accessor or { level() }) moves the cover every frame; otherwise a slow loop while it plays
  const lv = props.level;
  const level = lv == null ? null : typeof lv === "function" ? lv : () => lv.level();
  let loop: Played | null = null;
  effect(() => {
    if (level) { const v = level(); untrack(() => ctx.anim("breathe")?.(art, { level: v })); return; }
    const on = p.playing();
    untrack(() => {
      loop?.cancel(); loop = null;
      const r = ctx.anim("breathe")?.(art, { on });
      if (r && typeof (r as Played).cancel === "function") loop = r as Played;
    });
  });

  const lyrics = (): unknown => {
    const l = props.lyrics;
    const still = ctx.still() ? false : undefined;
    if (l === false || l === null) return null;
    if (typeof l === "string") return h(LyricsView, { src: l, player: p, size: "lg", motion: still, class: "m-ap-lyrics-view" });
    if (isTrack(l)) return h(LyricsView, { track: l, player: p, size: "lg", motion: still, class: "m-ap-lyrics-view" });
    if (l !== undefined) return typeof l === "function" ? (l as (a: unknown) => unknown)(ctx) : l;
    const tr = ctx.item()?.tracks?.find((x) => x.kind === "lyrics");
    if (!tr) return null;
    return tr.track ? h(LyricsView, { track: tr.track, player: p, size: "lg", motion: still, class: "m-ap-lyrics-view" })
      : tr.src ? h(LyricsView, { src: tr.src, player: p, size: "lg", motion: still, class: "m-ap-lyrics-view" }) : null;
  };

  return h("div", { class: "m-ap-body m-ap-np-body" },
    () => { const c = ctx.cover(); return c ? h(Overlay, { src: c, alt: "", class: "m-ap-backdrop" }) : null; },
    h("div", { class: "m-ap-np-main" },
      art,
      Meta(ctx, "m-ap-meta-big"),
      SeekRow(ctx, { size: "lg" }),
      Transport(ctx, { size: "xl", play: "solid" }),
      Tools(ctx)),
    () => { const node = lyrics(); return node ? h("section", { class: "m-ap-lyrics", "aria-label": ctx.text("lyrics") }, node) : null; });
}
