// ViewfinderGrid (march/capture): composition guides over a viewfinder: rule of thirds, golden ratio, a centred square
// crop, a crosshair or the diagonals. Thin SVG lines that keep 1 px at any size; switching the kind fades the new
// lines in on the motion engine. Decorative (aria-hidden), never takes pointer events; the parent must be positioned.
import "./viewfinder-grid.css";
import { signal, effect } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { val, cx, type MaybeFn, type ClassProp } from "../../../ui/util.ts";
import { observeSize } from "../../../ui/observe.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import type { ColorToken } from "../../../theme/colors.ts";

/** Which guide. @tr Hangi kılavuz. */
export type GridKind = "thirds" | "golden" | "square" | "crosshair" | "diagonal" | "none";

export interface ViewfinderGridProps {
  /** "thirds" (default), "golden", "square" (a centred square crop), "crosshair", "diagonal" or "none". @tr "thirds" (varsayılan), "golden", "square" (ortada kare kırpım), "crosshair", "diagonal" ya da "none". */
  kind?: MaybeFn<GridKind | undefined>;
  /** 0–1 strength of the lines. Default 0.55. @tr Çizgilerin belirginliği, 0–1. Varsayılan 0,55. */
  opacity?: MaybeFn<number | undefined>;
  /** Colour token of the lines. Default white (on a picture). @tr Çizgilerin renk belirteci. Varsayılan beyaz (görüntü üstünde). */
  color?: MaybeFn<ColorToken | undefined>;
  /** false / "none": switching kinds does not fade. @tr false / "none": tür değişince solma yok. */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Extra class. @tr Ek sınıf. */
  class?: ClassProp;
}

type Seg = [number, number, number, number];
const GOLD = 38.197;

/** The line segments of a kind in a 100 × 100 box stretched over a frame of this aspect (width / height). */
export function gridLines(kind: GridKind, aspect = 16 / 9): Seg[] {
  const v = (x: number): Seg => [x, 0, x, 100], hz = (y: number): Seg => [0, y, 100, y];
  switch (kind) {
    case "thirds": return [v(100 / 3), v(200 / 3), hz(100 / 3), hz(200 / 3)];
    case "golden": return [v(GOLD), v(100 - GOLD), hz(GOLD), hz(100 - GOLD)];
    case "square": {
      // the largest centred square: its sides on the long axis
      if (aspect >= 1) { const half = 50 / aspect; return [v(50 - half), v(50 + half)]; }
      const half = 50 * aspect; return [hz(50 - half), hz(50 + half)];
    }
    case "crosshair": { const sx = 4 / Math.max(aspect, 1e-3), sy = 4; return [[50 - sx, 50, 50 + sx, 50], [50, 50 - sy, 50, 50 + sy]]; }
    case "diagonal": return [[0, 0, 100, 100], [100, 0, 0, 100]];
    default: return [];
  }
}

/** `<ViewfinderGrid kind="thirds" />` inside a positioned viewfinder. */
export function ViewfinderGrid(props: ViewfinderGridProps): Element {
  const aspect = signal(16 / 9);
  const g = h("g", { class: "m-vf-grid-lines" }) as SVGGElement;
  const svg = h("svg", {
    class: () => cx("m-vf-grid", val(props.class)), viewBox: "0 0 100 100", preserveAspectRatio: "none", "aria-hidden": "true", focusable: "false",
    "data-m-color": () => val(props.color) ?? null, "data-kind": () => val(props.kind) ?? "thirds",
    style: () => ({ opacity: String(val(props.opacity) ?? 0.55) }),
  }, g) as SVGSVGElement;
  observeSize(svg, ({ width, height }) => { if (width > 0 && height > 0) aspect.set(width / height); });
  let last: string | null = null;
  effect(() => {
    const kind = val(props.kind) ?? "thirds", segs = gridLines(kind, aspect());
    g.replaceChildren(...segs.map(([x1, y1, x2, y2]) => h("line", { x1, y1, x2, y2, "vector-effect": "non-scaling-stroke" })));
    // a new kind fades in (a resize only redraws)
    if (last !== null && last !== kind && segs.length && !still(props.motion)) play(g, { opacity: [0, 1] }, { duration: 260, easing: "out" });
    last = kind;
  });
  return svg;
}
