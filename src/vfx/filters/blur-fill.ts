// Blur fill: footage of another shape (a vertical phone clip in a wide frame) fitted in the centre, the empty sides
// filled with the same footage zoomed, blurred and darkened. The footage is the filter's input cropped to `aspect`,
// or a named renderer input (`source`) shown at its own shape ("auto").
import { defineVideoFilter } from "../filter.ts";
import { blurPasses, COVER } from "../composite-kit.ts";

const ASPECTS = ["auto", "9:16", "4:5", "1:1", "3:4", "4:3", "16:9"] as const;
const ratio = (a: string): number => { const [w, h] = a.split(":").map(Number); return w && h ? w / h : 9 / 16; };

// the footage: the named input when there is one, else the filter's input center-cropped to the chosen aspect
const HEAD = `${COVER}
vec2 footSize(){ return x_has > 0.5 ? vec2(textureSize(t_source, 0)) : vec2(x_aspect, 1.0); }
vec4 foot(vec2 q){ return x_has > 0.5 ? texture(t_source, q) : orig(coverUV(q, u_res, x_aspect)); }`;

export const blurFill = defineVideoFilter({
  type: "blur-fill",
  label: "Blur fill",
  group: "composite",
  desc: "Fits footage of another shape in the centre and fills the sides with a zoomed, blurred, darker copy.",
  defaults: { aspect: "9:16" as (typeof ASPECTS)[number], source: "", blur: 0.6, dim: 0.35, zoom: 0.15 },
  params: {
    aspect: { kind: "choice", options: ASPECTS, labels: ["Auto (input)", "9:16", "4:5", "1:1", "3:4", "4:3", "16:9"], label: "Footage aspect" },
    source: { kind: "text", label: "Footage input" },
    blur: { min: 0, max: 1, step: 0.01 },
    dim: { min: 0, max: 0.9, step: 0.01, label: "Darken fill" },
    zoom: { min: 0, max: 1, step: 0.01, label: "Fill zoom" },
  },
  uniforms: {
    decl: "uniform float x_has; uniform float x_aspect;",
    set: (p, ctx) => {
      const has = !!(p.source && ctx.input(p.source));
      return { x_has: has ? 1 : 0, x_aspect: p.aspect === "auto" ? 9 / 16 : ratio(p.aspect) };
    },
  },
  textures: { source: (p, ctx) => (p.source ? ctx.input(p.source) : null) },
  passes: [
    // the fill: the footage cover-fitted to the frame and zoomed, blurred at a quarter size
    ...blurPasses("(0.01 + p_blur * 0.09)", { pre: `${HEAD}
vec4 pre(vec2 uv){ vec2 q = coverUV(uv, footSize(), u_res.x / u_res.y); return foot((q - 0.5) / (1.0 + p_zoom) + 0.5); }` }),
    {
      glsl: `${HEAD}
vec4 fx(vec2 uv){
  vec3 fill = src(uv).rgb * (1.0 - p_dim);
  vec2 fs = footSize(); float fa = fs.x / max(fs.y, 1.0), a = u_res.x / u_res.y;
  // fit (contain): the footage box in frame uv
  vec2 box = fa > a ? vec2(1.0, a / fa) : vec2(fa / a, 1.0);
  vec2 q = (uv - 0.5) / box + 0.5;
  vec2 e = 1.0 / (box * u_res);
  vec2 inside = smoothstep(vec2(0.0), e, q) * smoothstep(vec2(0.0), e, 1.0 - q);
  return vec4(mix(fill, foot(clamp(q, 0.0, 1.0)).rgb, inside.x * inside.y), 1.0);
}`,
    },
  ],
});
