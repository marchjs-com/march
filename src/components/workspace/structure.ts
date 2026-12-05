// Shared parts of the structure views (OrgChart, MindMap, FamilyTree): a layout that glides. When the layout
// changes (expand, collapse, edit, a new direction), every node moves from where it is now to its new place on the
// motion engine (one 0 → 1 value drives all of them; an interrupted glide starts from the current spot), new nodes
// grow out of their parent and fade in. Reduced motion or `motion={false}`: they jump.
import { signal, effect, untrack, type Accessor } from "../../core/reactive.ts";
import type { MaybeFn } from "../../core/util.ts";
import { animateValue } from "../../motion/engine/value.ts";
import { still } from "../../motion/engine/parts.ts";
import type { Playback } from "../../motion/engine/playback.ts";
import type { TreeLayout } from "./tree-layout.ts";
import type { ZoomPanApi } from "../photo/zoom-pan/index.ts";

/** A node's drawn box at this moment: position, size, and how far it has appeared (0–1, new nodes only). */
export interface GlideBox { x: number; y: number; w: number; h: number; alpha: number }

/** What glideLayout() returns. */
export interface Glide {
  /** The box of a node now (reactive: changes every frame while gliding). */
  box(key: string): GlideBox | undefined;
  /** 0 → 1 while gliding. */
  progress: Accessor<number>;
}

/** Durations of the glide; `motion` false / "none" or reduced motion jumps. */
export function glideLayout<T>(layout: () => TreeLayout<T>, motion?: MaybeFn<unknown>, duration = 420): Glide {
  const t = signal(1), ver = signal(0);
  let from = new Map<string, GlideBox>(), to = new Map<string, GlideBox>();
  let play: Playback | null = null, first = true;
  const at = (key: string, k: number): GlideBox | undefined => {
    const a = from.get(key), b = to.get(key);
    if (!b) return undefined;
    if (!a || k >= 1) return { ...b, alpha: 1 };
    const l = (p: number, q: number): number => p + (q - p) * k;
    return { x: l(a.x, b.x), y: l(a.y, b.y), w: l(a.w, b.w), h: l(a.h, b.h), alpha: l(a.alpha, 1) };
  };
  effect(() => {
    const L = layout();
    untrack(() => {
      const k = t(), now = new Map<string, GlideBox>();
      for (const key of to.keys()) now.set(key, at(key, k) as GlideBox);
      from = new Map();
      for (const n of L.nodes) {
        const cur = now.get(n.key);
        if (cur) { from.set(n.key, cur); continue; }
        // a new node grows out of its parent (where the parent is now)
        const pn = n.parent ? L.byKey.get(n.parent) : undefined;
        const p = n.parent ? now.get(n.parent) ?? (pn ? { x: pn.x, y: pn.y, w: pn.w, h: pn.h, alpha: 1 } : undefined) : undefined;
        from.set(n.key, p ? { x: p.x + (p.w - n.w * 0.6) / 2, y: p.y + (p.h - n.h * 0.6) / 2, w: n.w * 0.6, h: n.h * 0.6, alpha: 0 } : { x: n.x, y: n.y, w: n.w, h: n.h, alpha: 0 });
      }
      to = new Map(L.nodes.map((n) => [n.key, { x: n.x, y: n.y, w: n.w, h: n.h, alpha: 1 }]));
      play?.cancel();
      play = null;
      ver.set(ver.peek() + 1);
      if (first || still(motion)) { first = false; t.set(1); return; }
      t.set(0);
      play = animateValue(0, 1, { duration, easing: "out", onUpdate: (v: number) => t.set(v) });
    });
  });
  return { box: (key) => { ver(); return at(key, t()); }, progress: t };
}

/**
 * Pan a zoomable view so `el` shows: by the least amount (with `margin`), or centred. Nothing moves when it already
 * shows (and `center` is not asked).
 */
export function reveal(view: Element | null | undefined, el: Element | null | undefined, api: ZoomPanApi | null | undefined, center = false, margin = 24): void {
  if (!view || !el || !api) return;
  const v = view.getBoundingClientRect(), r = el.getBoundingClientRect();
  if (!v.width || !v.height) return;
  const fit = (lo: number, hi: number, a: number, b: number): number => (a < lo + margin ? lo + margin - a : b > hi - margin ? hi - margin - b : 0);
  const dx = center ? v.left + v.width / 2 - (r.left + r.width / 2) : fit(v.left, v.right, r.left, r.right);
  const dy = center ? v.top + v.height / 2 - (r.top + r.height / 2) : fit(v.top, v.bottom, r.top, r.bottom);
  if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) api.panBy(dx, dy);
}
