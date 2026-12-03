// Condensation: a fogged-up window. The picture behind is blurred, milky and grainy (micro-droplets bend the light),
// except a clear patch wiped by hand at `position` with a ragged edge; beads of water collect along the wipe and sit on
// the frost, refracting the sharp view, and now and then one runs down. `depth` mixes in larger drops.
import { defineVideoFilter } from "../filter.ts";
import { blurPasses } from "../composite-kit.ts";
import { DROPS } from "../weather-kit.ts";

export const condensation = defineVideoFilter({
  type: "condensation",
  label: "Condensation",
  group: "weather",
  desc: "Fogged-up glass with a wiped clear patch, beads of water and the odd running drop.",
  animated: true,
  defaults: { frost: 0.7, position: [0.5, 0.5] as readonly [number, number], clear: 0.25, softness: 0.4, droplets: 0.5,
    wind: 0, depth: 0.4, tint: "#dfe7ee" },
  params: {
    frost: { min: 0, max: 1, step: 0.01 },
    position: { kind: "point", label: "Wiped area" },
    clear: { min: 0, max: 0.6, step: 0.01, label: "Wiped size" },
    softness: { min: 0, max: 1, step: 0.01, label: "Wipe softness" },
    droplets: { min: 0, max: 1, step: 0.01 },
    wind: { min: -1, max: 1, step: 0.01, centered: true },
    depth: { min: 0, max: 1, step: 0.01 },
    tint: { kind: "color", label: "Frost tint" },
  },
  identity: (p) => p.frost <= 0 && p.droplets <= 0,
  passes: [
    ...blurPasses("(0.004 + p_frost * 0.035)"),
    {
      glsl: `${DROPS}
vec4 fx(vec2 uv){
  vec4 o = orig(uv);
  vec2 a = aspect();
  vec2 p = uv * a;
  // frost: the blurred view, bent by a fine grain, lifted and tinted milky
  vec2 gq = p * 240.0;
  vec2 warp = (vec2(vnoise(gq), vnoise(gq + 7.1)) - 0.5) * 0.01 * p_frost;
  vec3 bl = src(uv + warp).rgb;
  float grain = vnoise(p * 90.0) * 0.6 + vnoise(p * 23.0) * 0.4;
  vec3 frost = mix(bl, p_tint * (0.5 + 0.5 * luma(bl)), 0.3 + 0.2 * p_frost);
  frost = frost * (0.9 + 0.18 * grain) + 0.05 * p_frost;
  // the wipe: a ragged-edged patch around the point
  vec2 cp = (uv - p_position) * a;
  float dist = length(cp * vec2(0.8, 1.0)) + (fbm(p * 7.0) - 0.5) * 0.07;
  float sw = 0.01 + 0.15 * p_softness;
  float wiped = (1.0 - smoothstep(p_clear - sw, p_clear, dist)) * step(0.001, p_clear);
  float fr = clamp(p_frost * (1.0 - wiped), 0.0, 1.0);
  // beads: denser along the wipe's edge, scattered over the frost, a few running down
  float rimBand = smoothstep(p_clear - sw, p_clear + 0.01, dist) * (1.0 - smoothstep(p_clear + 0.02, p_clear + 0.09, dist)) * step(0.001, p_clear);
  vec2 dp = p; dp.x += dp.y * p_wind * 0.3;
  float amt = p_droplets * (0.35 + 0.65 * rimBand) * (1.0 - wiped * 0.9);
  vec3 q = wxStatic(dp, 34.0, u_time * 0.2, amt, 1.0);
  q = wxOver(q, wxStatic(dp + 3.3, mix(34.0, 14.0, p_depth), u_time * 0.15, amt * 0.7, 7.0));
  q = wxOver(q, wxSlide(dp, 9.0, u_time * 0.5, p_droplets * 0.18 * step(0.01, fr), 13.0));
  float m = q.z;
  vec2 n = q.xy / max(m, 1e-3);
  vec3 dc = orig(uv - n / a * 0.012).rgb * 1.04;
  dc *= 1.0 - 0.35 * smoothstep(0.5, 1.0, length(n));
  dc += smoothstep(0.32, 0.0, length(n - vec2(-0.35, 0.45))) * 0.3;
  vec3 c = mix(o.rgb, frost, fr);
  c = mix(c, clamp(dc, 0.0, 1.0), m);
  return vec4(clamp(c, 0.0, 1.0), o.a);
}`,
    },
  ],
});
