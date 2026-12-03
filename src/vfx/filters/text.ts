// Text: a title over the picture — size, weight, colour, an optional rounded pill behind it, alignment, a soft shadow —
// placed anywhere in the frame. Drawn once per value on a small 2D canvas (system fonts), composited by the shader.
import { defineVideoFilter, type FilterContext } from "../filter.ts";
import { fontOf, layerCache, layerUniforms, LAYER, LAYER_DECL, measurer, paint, placeIn, rgba, roundRect, wrap, type Drawn } from "../overlay-kit.ts";

interface TextParams {
  text: string; size: number; weight: string; family: string; color: string; pill: boolean; pillColor: string; pillOpacity: number;
  position: [number, number]; align: "left" | "center" | "right"; shadow: number; opacity: number;
}
const cache = layerCache();
function layer(p: TextParams, ctx: FilterContext): Drawn | null {
  if (!p.text) return null;
  const H = ctx.height, px = (p.size / 100) * H;
  return cache(JSON.stringify([p.text, p.size, p.weight, p.family, p.color, p.pill, p.pillColor, p.pillOpacity, p.align, p.shadow, ctx.width, H]), () => {
    const m = measurer();
    if (!m) return null;
    const font = fontOf(p.weight, px, p.family);
    m.font = font;
    const lines = wrap(m, p.text, ctx.width * 0.9);
    const widths = lines.map((l) => m.measureText(l).width);
    const tw = Math.max(1, ...widths), lh = px * 1.2;
    const padX = p.pill ? px * 0.55 : 0, padY = p.pill ? px * 0.28 : 0, sm = Math.ceil(px * 0.3 * p.shadow) + 2;
    const bw = tw + padX * 2, bh = lh * lines.length + padY * 2;
    return paint(bw + sm * 2, bh + sm * 2, (g) => {
      if (p.pill) {
        g.fillStyle = rgba(p.pillColor, p.pillOpacity);
        roundRect(g, sm, sm, bw, bh, Math.min(bh / 2, px * 0.7));
        g.fill();
      }
      g.font = font;
      g.textBaseline = "middle";
      g.fillStyle = p.color;
      if (p.shadow > 0) {
        g.shadowColor = `rgba(0,0,0,${0.55 * p.shadow})`;
        g.shadowBlur = px * 0.25 * p.shadow;
        g.shadowOffsetY = px * 0.05 * p.shadow;
      }
      lines.forEach((l, i) => {
        const w = widths[i] ?? 0;
        const x = sm + padX + (p.align === "left" ? 0 : p.align === "right" ? tw - w : (tw - w) / 2);
        g.fillText(l, x, sm + padY + lh * (i + 0.5));
      });
    });
  });
}

export const text = defineVideoFilter({
  type: "text",
  label: "Text",
  group: "composite",
  desc: "A title over the picture: font size, weight, colour, a pill behind it, position and shadow.",
  defaults: {
    text: "Title", size: 7, weight: "700", family: "", color: "#ffffff", pill: false, pillColor: "#000000", pillOpacity: 0.55,
    position: [0.5, 0.5], align: "center", shadow: 0.5, opacity: 1,
  } as TextParams,
  params: {
    text: { kind: "text" },
    size: { min: 2, max: 25, step: 0.5, unit: "%", label: "Font size" },
    weight: { kind: "choice", options: ["300", "400", "600", "700", "900"], labels: ["Light", "Regular", "Semibold", "Bold", "Black"] },
    family: { kind: "text", label: "Font family" },
    color: { kind: "color", label: "Text colour" },
    pill: { kind: "bool", label: "Background pill" },
    pillColor: { kind: "color", label: "Pill colour" },
    pillOpacity: { min: 0, max: 1, step: 0.01, label: "Pill opacity" },
    position: { kind: "point" },
    align: { kind: "choice", options: ["left", "center", "right"], labels: ["Left", "Centre", "Right"] },
    shadow: { min: 0, max: 1, step: 0.01 },
    opacity: { min: 0, max: 1, step: 0.01 },
  },
  identity: (p) => !p.text || !p.opacity,
  uniforms: {
    decl: LAYER_DECL,
    set: (p, ctx) => { const d = layer(p, ctx); return layerUniforms(d, d ? placeIn(ctx.width, ctx.height, d.w, d.h, p.position, 0.04) : []); },
  },
  textures: { text: (p, ctx) => layer(p, ctx)?.canvas ?? null },
  glsl: `${LAYER}
vec4 fx(vec2 uv){
  vec4 c = src(uv);
  vec2 q = layerUV(uv);
  if (!inLayer(q)) return c;
  vec4 t = texture(t_text, q);
  return vec4(mix(c.rgb, t.rgb, t.a * p_opacity), c.a);
}`,
});
