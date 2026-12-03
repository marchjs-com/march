// Background: blur, replace, colour or desaturate what is behind a person. A hook, not a model: the app runs its own
// segmentation and passes the mask as the renderer input `mask` (white = person, any size). Without a mask the frame is
// unchanged. The blur weights out the person, so no halo bleeds around them.
import { defineVideoFilter } from "../filter.ts";
import { blurPasses, COVER } from "../composite-kit.ts";

const HEAD = `
float person(vec2 uv){ return x_has > 0.5 ? texture(t_mask, uv).r : 1.0; }`;

export const background = defineVideoFilter({
  type: "background",
  label: "Background",
  group: "composite",
  desc: "Blurs, replaces, colours or desaturates the background behind a person, from a segmentation mask input.",
  defaults: { mode: "blur" as "blur" | "replace" | "color" | "desaturate", mask: "mask", image: "image", color: "#1d2530", blur: 0.5, feather: 0.3, amount: 1 },
  params: {
    mode: { kind: "choice", options: ["blur", "replace", "color", "desaturate"], labels: ["Blur", "Replace", "Colour", "Desaturate"] },
    mask: { kind: "text", label: "Mask input" },
    image: { kind: "text", label: "Image input (Replace)" },
    color: { kind: "color", label: "Colour" },
    blur: { min: 0, max: 1, step: 0.01 },
    feather: { min: 0, max: 1, step: 0.01, label: "Edge feather" },
    amount: { min: 0, max: 1, step: 0.01 },
  },
  identity: (p) => !p.amount,
  uniforms: {
    decl: "uniform float x_has; uniform float x_hasimg;",
    set: (p, ctx) => ({ x_has: ctx.input(p.mask || "mask") ? 1 : 0, x_hasimg: p.mode === "replace" && ctx.input(p.image || "image") ? 1 : 0 }),
  },
  textures: {
    mask: (p, ctx) => ctx.input(p.mask || "mask"),
    image: (p, ctx) => (p.mode === "replace" ? ctx.input(p.image || "image") : null),
  },
  passes: [
    // background-only blur: premultiplied by (1 − person)
    ...blurPasses("p_blur * 0.06", { pre: `${HEAD}
vec4 pre(vec2 uv){ float b = 1.0 - person(uv); return vec4(src(uv).rgb * b, b); }` }),
    {
      glsl: `${HEAD}${COVER}
float matte(vec2 uv){
  float f = 0.002 + p_feather * 0.02; vec2 e = vec2(f * u_res.y / u_res.x, f);
  float m = person(uv) * 0.36 + (person(uv + vec2(e.x, 0.0)) + person(uv - vec2(e.x, 0.0)) + person(uv + vec2(0.0, e.y)) + person(uv - vec2(0.0, e.y))) * 0.12
    + (person(uv + e) + person(uv - e) + person(uv + vec2(e.x, -e.y)) + person(uv - vec2(e.x, -e.y))) * 0.04;
  float s = 0.05 + p_feather * 0.4;
  return smoothstep(0.5 - s, 0.5 + s, m);
}
vec4 fx(vec2 uv){
  vec4 c = orig(uv);
  if (x_has < 0.5) return c;
  vec3 bg;
  if (p_mode < 0.5){ vec4 b = src(uv); bg = mix(c.rgb, b.rgb / max(b.a, 1e-3), smoothstep(0.0, 0.06, b.a)); }
  else if (p_mode < 1.5) bg = x_hasimg > 0.5 ? texture(t_image, coverUV(uv, vec2(textureSize(t_image, 0)), u_res.x / u_res.y)).rgb : p_color;
  else if (p_mode < 2.5) bg = p_color;
  else bg = vec3(luma(c.rgb));
  return vec4(mix(c.rgb, mix(bg, c.rgb, matte(uv)), p_amount), c.a);
}`,
    },
  ],
});
