// Captions: burned-in subtitles from cues { start, end, text } (seconds, the shape of march/captions cues), shown at
// the effect's media time; wrapped lines centred at the bottom or top, with an outline and / or a box behind each line.
import { defineVideoFilter, type FilterContext } from "../filter.ts";
import { fontOf, layerCache, layerUniforms, LAYER, LAYER_DECL, measurer, paint, placeIn, rgba, roundRect, wrap, type Drawn } from "../overlay-kit.ts";

/** One caption: from `start` to `end` seconds. @tr Bir altyazı: `start` ile `end` saniye arası. */
export interface CaptionCue { start: number; end: number; text: string }
interface CaptionParams {
  cues: readonly CaptionCue[]; size: number; weight: string; family: string; color: string; outline: number; outlineColor: string;
  box: boolean; boxColor: string; boxOpacity: number; position: "bottom" | "top"; margin: number; width: number;
}
/** The text showing at a time (overlapping cues stacked; simple markup tags removed). */
export function captionAt(cues: readonly CaptionCue[] | undefined, time: number): string {
  if (!Array.isArray(cues)) return "";
  return cues.filter((c) => c && time >= c.start && time < c.end).map((c) => String(c.text ?? "").replace(/<[^>]*>/g, "").trim()).filter(Boolean).join("\n");
}
const cache = layerCache(8);
function layer(p: CaptionParams, ctx: FilterContext): Drawn | null {
  const text = captionAt(p.cues, ctx.time);
  if (!text) return null;
  const W = ctx.width, H = ctx.height, px = (p.size / 100) * H;
  return cache(JSON.stringify([text, p.size, p.weight, p.family, p.color, p.outline, p.outlineColor, p.box, p.boxColor, p.boxOpacity, p.width, W, H]), () => {
    const m = measurer();
    if (!m) return null;
    const font = fontOf(p.weight, px, p.family);
    m.font = font;
    const lines = wrap(m, text, W * p.width);
    const widths = lines.map((l) => m.measureText(l).width);
    const lh = px * 1.32, padX = px * 0.4, ow = p.outline * px * 0.2;
    const w = Math.max(1, ...widths) + padX * 2 + ow * 2, h = lh * lines.length + ow * 2;
    return paint(w, h, (g) => {
      g.font = font; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
      lines.forEach((l, i) => {
        const y = ow + lh * (i + 0.5), lw = widths[i] ?? 0;
        if (p.box && l) { g.fillStyle = rgba(p.boxColor, p.boxOpacity); roundRect(g, w / 2 - lw / 2 - padX, y - lh / 2, lw + padX * 2, lh, px * 0.18); g.fill(); }
      });
      lines.forEach((l, i) => {
        const y = ow + lh * (i + 0.5);
        if (ow > 0) { g.lineWidth = ow * 2; g.strokeStyle = p.outlineColor; g.strokeText(l, w / 2, y); }
        g.fillStyle = p.color; g.fillText(l, w / 2, y);
      });
    });
  });
}

export const captions = defineVideoFilter({
  type: "captions",
  label: "Captions",
  group: "composite",
  desc: "Burned-in captions from timed cues: wrapped lines with an outline or a box, at the bottom or top.",
  animated: true,
  defaults: {
    cues: [], size: 4.5, weight: "600", family: "", color: "#ffffff", outline: 0, outlineColor: "#000000",
    box: true, boxColor: "#000000", boxOpacity: 0.62, position: "bottom", margin: 0.07, width: 0.8,
  } as CaptionParams,
  params: {
    cues: { kind: "data", label: "Cues" },
    size: { min: 2, max: 10, step: 0.25, unit: "%", label: "Font size" },
    weight: { kind: "choice", options: ["400", "500", "600", "700", "800"], labels: ["Regular", "Medium", "Semibold", "Bold", "Extra bold"] },
    family: { kind: "text", label: "Font family" },
    color: { kind: "color", label: "Text colour" },
    outline: { min: 0, max: 1, step: 0.01 },
    outlineColor: { kind: "color", label: "Outline colour" },
    box: { kind: "bool", label: "Background box" },
    boxColor: { kind: "color", label: "Box colour" },
    boxOpacity: { min: 0, max: 1, step: 0.01, label: "Box opacity" },
    position: { kind: "choice", options: ["bottom", "top"], labels: ["Bottom", "Top"] },
    margin: { min: 0, max: 0.3, step: 0.005 },
    width: { min: 0.3, max: 1, step: 0.01, label: "Line width" },
  },
  identity: (p) => !Array.isArray(p.cues) || !p.cues.length,
  uniforms: {
    decl: LAYER_DECL,
    set: (p, ctx) => {
      const d = layer(p, ctx);
      return layerUniforms(d, d ? placeIn(ctx.width, ctx.height, d.w, d.h, [0.5, p.position === "top" ? 0 : 1], p.margin) : []);
    },
  },
  textures: { captions: (p, ctx) => layer(p, ctx)?.canvas ?? null },
  glsl: `${LAYER}
vec4 fx(vec2 uv){
  vec4 c = src(uv);
  vec2 q = layerUV(uv);
  if (!inLayer(q)) return c;
  vec4 t = texture(t_captions, q);
  return vec4(mix(c.rgb, t.rgb, t.a), c.a);
}`,
});
