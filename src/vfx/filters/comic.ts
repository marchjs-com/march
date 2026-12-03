// Comic: a printed comic panel — posterized colour, a halftone dot screen (four rotated CMYK screens or one ink
// screen), ink outlines and solid black shadows, plus speech balloons (`balloons`: text, centre and tail tip in 0–1 of
// the frame, y down) lettered on a detached 2D canvas (never put in the page; null without one, e.g. in node).
import { defineVideoFilter, type FilterContext } from "../filter.ts";
import { fontOf, layerCache, measurer, paint, wrap, type Drawn } from "../overlay-kit.ts";

/** A speech balloon. @tr Bir konuşma balonu. */
export interface Balloon { text: string; at: readonly [number, number]; tail?: readonly [number, number] | undefined }
interface ComicParams {
  style: "cmyk" | "mono"; dots: number; halftone: number; levels: number; ink: number; paper: string; balloons: readonly Balloon[];
}

const cache = layerCache(4);
/** The balloons drawn over a frame-sized transparent canvas (cached per text, place and frame size). */
function balloonLayer(p: ComicParams, ctx: FilterContext): Drawn | null {
  const list = Array.isArray(p.balloons) ? p.balloons.filter((b) => b && typeof b.text === "string" && b.text.trim()) : [];
  if (!list.length) return null;
  // at most 1280 px wide: balloons are smooth shapes and text, upscaling stays sharp enough
  const k = Math.min(1, 1280 / Math.max(1, ctx.width)), W = Math.max(1, Math.round(ctx.width * k)), H = Math.max(1, Math.round(ctx.height * k));
  return cache(JSON.stringify([list, W, H]), () => {
    const m = measurer();
    if (!m) return null;
    const px = H * 0.042, font = fontOf(800, px), lh = px * 1.15, lw = Math.max(1.5, H * 0.0035);
    m.font = font;
    const shapes = list.map((b) => {
      const lines = wrap(m, b.text.toUpperCase(), W * 0.28);
      const tw = Math.max(...lines.map((l) => m.measureText(l).width), px), th = lh * lines.length;
      const cx = (b.at?.[0] ?? 0.5) * W, cy = (b.at?.[1] ?? 0.2) * H;
      // an ellipse that holds the text box: radii √2 × the half sizes, plus padding
      const rx = tw * 0.72 + px * 0.6, ry = th * 0.72 + px * 0.5;
      return { lines, cx, cy, rx, ry, th, tail: b.tail ? [b.tail[0] * W, b.tail[1] * H] as const : null };
    });
    return paint(W, H, (g) => {
      const path = (s: (typeof shapes)[number]): void => {
        g.beginPath();
        g.ellipse(s.cx, s.cy, s.rx, s.ry, 0, 0, Math.PI * 2);
        if (s.tail) {
          // a tapered, slightly curved wedge from the balloon's edge to the tip
          const a = Math.atan2((s.tail[1] - s.cy) / s.ry, (s.tail[0] - s.cx) / s.rx), w = 0.22;
          const x1 = s.cx + Math.cos(a - w) * s.rx * 0.9, y1 = s.cy + Math.sin(a - w) * s.ry * 0.9;
          const x2 = s.cx + Math.cos(a + w) * s.rx * 0.9, y2 = s.cy + Math.sin(a + w) * s.ry * 0.9;
          const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
          g.moveTo(x1, y1);
          g.quadraticCurveTo((mx + s.tail[0]) / 2 + (y2 - y1) * 0.15, (my + s.tail[1]) / 2 - (x2 - x1) * 0.15, s.tail[0], s.tail[1]);
          g.quadraticCurveTo((mx + s.tail[0]) / 2, (my + s.tail[1]) / 2, x2, y2);
          g.closePath();
        }
      };
      // outline every shape thick first, then fill them all white: overlapping wedge and ellipse share one outline
      g.lineJoin = "round";
      g.strokeStyle = "#121212";
      g.lineWidth = lw * 2;
      for (const s of shapes) { path(s); g.stroke(); }
      g.fillStyle = "#fffdf6";
      for (const s of shapes) { path(s); g.fill(); }
      g.fillStyle = "#121212";
      g.font = font;
      g.textAlign = "center";
      g.textBaseline = "middle";
      for (const s of shapes) s.lines.forEach((l, i) => g.fillText(l, s.cx, s.cy - s.th / 2 + lh * (i + 0.5)));
    });
  });
}

export const comic = defineVideoFilter({
  type: "comic",
  label: "Comic",
  group: "artistic",
  desc: "Printed comic look: halftone dots (CMYK or one ink), posterized colour, ink outlines and speech balloons.",
  defaults: { style: "cmyk", dots: 6, halftone: 0.7, levels: 5, ink: 0.8, paper: "#fbf6e9", balloons: [] } as ComicParams,
  params: {
    style: { kind: "choice", options: ["cmyk", "mono"], labels: ["Four colour", "One ink"] },
    dots: { min: 3, max: 16, step: 0.5, unit: "px", label: "Dot size" },
    halftone: { min: 0, max: 1, step: 0.01, label: "Halftone" },
    levels: { min: 2, max: 8, step: 1, label: "Tones" },
    ink: { min: 0, max: 1, step: 0.01, label: "Ink lines" },
    paper: { kind: "color", label: "Paper colour" },
    balloons: { kind: "data", label: "Speech balloons" },
  },
  uniforms: { decl: "uniform float x_bal;", set: (p, ctx) => ({ x_bal: balloonLayer(p, ctx) ? 1 : 0 }) },
  textures: { balloons: (p, ctx) => balloonLayer(p, ctx)?.canvas ?? null },
  glsl: `
vec3 poster(vec3 c){ return floor(c * p_levels + 0.5) / p_levels; }
// coverage of one screen: dots on a grid rotated by a, sized by the amount sampled at each dot's centre
float screenAt(vec2 uv, float a, int ch){
  vec2 g = rot(uv * u_res, a) / p_dots, cell = floor(g) + 0.5;
  vec2 cuv = rot(cell * p_dots, -a) / u_res;
  vec3 c = poster(src(cuv).rgb);
  float k = 1.0 - max(c.r, max(c.g, c.b)), v;
  if (ch == 3) v = p_style > 0.5 ? 1.0 - luma(c) : k;
  else v = ((ch == 0 ? 1.0 - c.r : ch == 1 ? 1.0 - c.g : 1.0 - c.b) - k) / max(1.0 - k, 1e-3);
  float r = sqrt(clamp(v, 0.0, 1.0)) * 0.72, d = length(g - cell), aa = 0.7 / p_dots;
  return 1.0 - smoothstep(r - aa, r + aa, d);
}
float lum(vec2 uv){ return luma(src(uv).rgb); }
vec4 fx(vec2 uv){
  vec3 c = src(uv).rgb, flat_ = poster(c), dotted;
  if (p_style < 0.5){
    float C = screenAt(uv, 0.2618, 0), M = screenAt(uv, 1.309, 1), Y = screenAt(uv, 0.0, 2), K = screenAt(uv, 0.7854, 3);
    dotted = p_paper * vec3(1.0 - C * 0.95, 1.0 - M * 0.95, 1.0 - Y * 0.95) * (1.0 - K * 0.92);
  } else dotted = p_paper * (1.0 - screenAt(uv, 0.7854, 3) * 0.92);
  vec3 col = mix(p_style < 0.5 ? flat_ * p_paper : p_paper * mix(0.15, 1.0, luma(flat_)), dotted, p_halftone);
  // ink: outlines from a Sobel of the picture and solid black in the deepest shadows
  vec2 e = 1.25 / u_res;
  float tl = lum(uv + vec2(-e.x, e.y)), t = lum(uv + vec2(0.0, e.y)), tr = lum(uv + e);
  float l = lum(uv - vec2(e.x, 0.0)), r = lum(uv + vec2(e.x, 0.0));
  float bl = lum(uv - e), b = lum(uv - vec2(0.0, e.y)), br = lum(uv + vec2(e.x, -e.y));
  float gx = (tr + 2.0 * r + br) - (tl + 2.0 * l + bl), gy = (tl + 2.0 * t + tr) - (bl + 2.0 * b + br);
  float ink = max(smoothstep(0.18, 0.4, length(vec2(gx, gy))), 1.0 - smoothstep(0.07, 0.13, luma(c))) * p_ink;
  col = mix(col, vec3(0.06), ink);
  if (x_bal > 0.5){ vec4 bal = texture(t_balloons, uv); col = mix(col, bal.rgb, bal.a); }
  return vec4(clamp(col, 0.0, 1.0), 1.0);
}`,
});
