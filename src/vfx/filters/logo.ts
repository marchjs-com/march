// Logo: an image (a renderer input, or an ImageBitmap / image element given as data: no URL is fetched) placed over
// the picture at a size and position, with an opacity. Its own alpha is kept.
import { defineVideoFilter } from "../filter.ts";
import { imageFrom, LAYER, LAYER_DECL, placeIn, sourceSize } from "../overlay-kit.ts";

export const logo = defineVideoFilter({
  type: "logo",
  label: "Logo",
  group: "composite",
  desc: "An image over the picture: size, position, opacity.",
  defaults: { image: "logo", bitmap: null as ImageBitmap | HTMLImageElement | HTMLCanvasElement | null, size: 12, position: [0.96, 0.06] as [number, number], margin: 0.03, opacity: 0.9 },
  params: {
    image: { kind: "text", label: "Image input" },
    bitmap: { kind: "media", label: "Image" },
    size: { min: 2, max: 50, step: 0.5, unit: "%", label: "Width" },
    position: { kind: "point" },
    margin: { min: 0, max: 0.12, step: 0.005 },
    opacity: { min: 0, max: 1, step: 0.01 },
  },
  identity: (p) => !p.opacity,
  uniforms: {
    decl: LAYER_DECL,
    set: (p, ctx) => {
      const s = imageFrom(p.image, p.bitmap, ctx);
      const [iw, ih] = sourceSize(s);
      if (!s || !iw || !ih) return { x_on: 0, x_rect: [0, 0, 0, 0] };
      const w = (p.size / 100) * ctx.width, h = (w * ih) / iw;
      return { x_on: 1, x_rect: placeIn(ctx.width, ctx.height, w, h, p.position, p.margin) };
    },
  },
  textures: { image: (p, ctx) => imageFrom(p.image, p.bitmap, ctx) },
  glsl: `${LAYER}
vec4 fx(vec2 uv){
  vec4 c = src(uv);
  vec2 q = layerUV(uv);
  if (!inLayer(q)) return c;
  vec4 t = texture(t_image, q);
  return vec4(mix(c.rgb, t.rgb, t.a * p_opacity), c.a);
}`,
});
