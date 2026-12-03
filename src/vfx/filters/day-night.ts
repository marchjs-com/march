// Day → night: one `time` slider grades daylight footage through a warm dusk into a moonlit night (the classic
// day-for-night: under-exposed, desaturated, blue, crushed shadows, a darker sky). Small bright things (windows, lamps,
// headlights: bright against a darker surround) stay lit, turn warm and glow as the light falls.
import { defineVideoFilter } from "../filter.ts";
import { blurPasses } from "../composite-kit.ts";

export const dayNight = defineVideoFilter({
  type: "day-night",
  label: "Day to night",
  group: "cinematic",
  desc: "Grades daylight through dusk into night: blue, darker sky, crushed shadows, glowing windows and lamps.",
  defaults: { time: 0.8, night: "#4f74c8", dusk: "#ff9a5c", lights: 0.6 },
  params: {
    time: { min: 0, max: 1, step: 0.01, label: "Day → night" },
    night: { kind: "color", label: "Night tint" },
    dusk: { kind: "color", label: "Dusk tint" },
    lights: { min: 0, max: 1, step: 0.01, label: "Lights glow" },
  },
  identity: (p) => p.time <= 0,
  passes: [
    // the bright parts, blurred: the local surround of a light and its halo
    ...blurPasses("0.02", { pre: "vec4 pre(vec2 uv){ vec3 c = src(uv).rgb; return vec4(c * smoothstep(0.45, 0.9, luma(c)), 1.0); }" }),
    {
      glsl: `
vec4 fx(vec2 uv){
  vec4 o = orig(uv);
  vec3 c = o.rgb;
  float t = clamp(p_time, 0.0, 1.0);
  float dusk = smoothstep(0.0, 0.5, t) * (1.0 - smoothstep(0.5, 0.95, t));
  float night = smoothstep(0.35, 1.0, t);
  float y = luma(c);
  vec3 dt = p_dusk / max(max(p_dusk.r, max(p_dusk.g, p_dusk.b)), 0.05);
  vec3 nt = p_night / max(max(p_night.r, max(p_night.g, p_night.b)), 0.05);
  // dusk: a stop down, warm light in the highlights, a violet cast in the shadows
  vec3 lin = c * c;
  lin *= mix(1.0, 0.6, dusk);
  lin = mix(lin, lin * mix(vec3(0.75, 0.7, 1.0), dt * 1.15, smoothstep(0.1, 0.7, y)), dusk * 0.8);
  // night: desaturated, under-exposed, blue; shadows crushed; the sky (bright, blue-ish, high) darkened most
  float ly = luma(lin);
  lin = mix(lin, vec3(ly), 0.65 * night);
  float sky = smoothstep(0.55, 0.9, y) * smoothstep(0.35, 0.8, uv.y) * smoothstep(-0.05, 0.1, c.b - c.r);
  lin *= mix(1.0, 0.16 * (1.0 - 0.6 * sky), night);
  lin *= mix(vec3(1.0), nt * 1.1, night);
  lin = max(lin - 0.004 * night, 0.0) * (1.0 + 0.004 * night);
  vec3 g = sqrt(lin);
  g = mix(g, pow(g, vec3(1.25)), night);
  // the lights: bright against their surround (a big bright area, like the sky, is not a light)
  vec3 b = src(uv).rgb;
  float lamp = smoothstep(0.12, 0.4, y - luma(b)) * smoothstep(0.55, 0.85, y);
  float on = p_lights * smoothstep(0.3, 0.8, t);
  vec3 warm = c * vec3(1.08, 0.95, 0.75) + vec3(0.06, 0.03, 0.0);
  g = mix(g, warm, lamp * on);
  float halo = luma(b) * (1.0 - smoothstep(0.35, 0.75, luma(b)));
  g += vec3(1.0, 0.7, 0.4) * halo * (1.0 - sky) * on * 0.6;
  return vec4(clamp(g, 0.0, 1.0), o.a);
}`,
    },
  ],
});
