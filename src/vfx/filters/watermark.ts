// Watermark: a text or an image, faint, tiled across the frame at an angle (staggered rows) or once in a corner.
import { defineVideoFilter, type FilterContext } from "../filter.ts";
import { fontOf, imageFrom, layerCache, LAYER, measurer, paint, placeIn, sourceSize, type Drawn } from "../overlay-kit.ts";

interface WatermarkParams {
  mode: "tiled" | "corner"; text: string; image: string; bitmap: ImageBitmap | HTMLImageElement | HTMLCanvasElement | null;
  size: number; color: string; opacity: number; angle: number; spacing: number; corner: "top-left" | "top-right" | "bottom-left" | "bottom-right";
}
const cache = layerCache(4);
function textTile(p: WatermarkParams, ctx: FilterContext): Drawn | null {
  if (!p.text) return null;
  const px = (p.size / 100) * ctx.height;
  return cache(JSON.stringify([p.text, p.size, p.color, ctx.height]), () => {
    const m = measurer();
    if (!m) return null;
    const font = fontOf(600, px);
    m.font = font;
    const w = m.measureText(p.text).width + px * 0.4, h = px * 1.4;
    return paint(w, h, (g) => {
      g.font = font; g.textBaseline = "middle"; g.textAlign = "center"; g.fillStyle = p.color;
      g.fillText(p.text, w / 2, h / 2);
    });
  });
}
/** The tile: the image when there is one, else the text; with its size in frame px. */
function tile(p: WatermarkParams, ctx: FilterContext): { src: TexImageSource; w: number; h: number } | null {
  const img = p.image || p.bitmap ? imageFrom(p.image, p.bitmap, ctx) : null;
  if (img) {
    const [iw, ih] = sourceSize(img);
    if (!iw || !ih) return null;
    const h = (p.size / 100) * ctx.height * 2;
    return { src: img, w: (h * iw) / ih, h };
  }
  const d = textTile(p, ctx);
  return d ? { src: d.canvas, w: d.w, h: d.h } : null;
}
const CORNERS: Record<string, [number, number]> = { "top-left": [0, 0], "top-right": [1, 0], "bottom-left": [0, 1], "bottom-right": [1, 1] };

export const watermark = defineVideoFilter({
  type: "watermark",
  label: "Watermark",
  group: "composite",
  desc: "A faint text or image, tiled at an angle across the frame or once in a corner.",
  defaults: {
    mode: "tiled", text: "PREVIEW", image: "", bitmap: null, size: 4, color: "#ffffff", opacity: 0.16, angle: 30, spacing: 1.2, corner: "bottom-right",
  } as WatermarkParams,
  params: {
    mode: { kind: "choice", options: ["tiled", "corner"], labels: ["Tiled", "Corner"] },
    text: { kind: "text" },
    image: { kind: "text", label: "Image input" },
    bitmap: { kind: "media", label: "Image" },
    size: { min: 1, max: 15, step: 0.5, unit: "%" },
    color: { kind: "color" },
    opacity: { min: 0, max: 1, step: 0.01 },
    angle: { min: -90, max: 90, step: 1, unit: "°", centered: true },
    spacing: { min: 0.2, max: 4, step: 0.05 },
    corner: { kind: "choice", options: ["top-left", "top-right", "bottom-left", "bottom-right"], labels: ["Top left", "Top right", "Bottom left", "Bottom right"] },
  },
  identity: (p) => !p.opacity || (!p.text && !p.image && !p.bitmap),
  uniforms: {
    decl: `uniform vec4 x_rect; uniform float x_on; uniform vec2 x_tile;`,
    set: (p, ctx) => {
      const t = tile(p, ctx);
      if (!t) return { x_on: 0, x_rect: [0, 0, 0, 0], x_tile: [1, 1] };
      return { x_on: 1, x_tile: [t.w, t.h], x_rect: placeIn(ctx.width, ctx.height, t.w, t.h, CORNERS[p.corner] ?? [1, 1], 0.04) };
    },
  },
  textures: { tile: (p, ctx) => tile(p, ctx)?.src ?? null },
  glsl: `${LAYER}
vec4 fx(vec2 uv){
  vec4 c = src(uv);
  if (x_on < 0.5) return c;
  vec2 q;
  if (p_mode < 0.5){
    vec2 P = rot((uv - 0.5) * u_res, -radians(p_angle));
    vec2 cell = x_tile + x_tile.y * p_spacing * vec2(2.0, 1.5);
    float row = floor(P.y / cell.y);
    P.x += mod(row, 2.0) * cell.x * 0.5;
    q = (mod(P, cell) - (cell - x_tile) * 0.5) / x_tile;
  } else q = layerUV(uv);
  if (q.x < 0.0 || q.y < 0.0 || q.x > 1.0 || q.y > 1.0) return c;
  vec4 t = texture(t_tile, q);
  return vec4(mix(c.rgb, t.rgb, t.a * p_opacity), c.a);
}`,
});
