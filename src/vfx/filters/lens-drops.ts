// Lens drops: water on the lens. Drops bead up, sit and evaporate; others slide down in stick-slip runs leaving a trail
// of droplets. Each drop is a tiny lens: it refracts (and flips) the picture behind it, with a dark rim and a highlight.
// Three layers of drop sizes (`depth` spreads them apart); `wind` slants the runs.
import { defineVideoFilter } from "../filter.ts";
import { DROPS } from "../weather-kit.ts";

export const lensDrops = defineVideoFilter({
  type: "lens-drops",
  label: "Lens drops",
  group: "weather",
  desc: "Water drops on the lens that bead, slide down and refract the picture.",
  animated: true,
  defaults: { amount: 0.5, size: 1, speed: 1, wind: 0, depth: 0.5, refraction: 0.6 },
  params: {
    amount: { min: 0, max: 1, step: 0.01 },
    size: { min: 0.4, max: 2, step: 0.01, label: "Drop size" },
    speed: { min: 0, max: 2, step: 0.01, label: "Slide speed" },
    wind: { min: -1, max: 1, step: 0.01, centered: true },
    depth: { min: 0, max: 1, step: 0.01 },
    refraction: { min: 0, max: 1, step: 0.01 },
  },
  identity: (p) => p.amount <= 0,
  glsl: `${DROPS}
vec4 fx(vec2 uv){
  vec4 o = src(uv);
  vec2 a = aspect();
  vec2 p = uv * a;
  p.x += p.y * p_wind * 0.35;
  vec3 q = vec3(0.0);
  float sz = 0.0;
  for (int i = 0; i < 3; i++){
    float fi = float(i);
    float near = mix(0.5, fi / 2.0, p_depth);
    float sc = mix(13.0, 4.0, near) / p_size;
    vec3 l = wxOver(wxStatic(p + fi * 1.73, sc * 1.7, u_time, p_amount * 0.75, fi * 13.0),
                    wxSlide(p + fi * 2.91, sc, u_time * p_speed * mix(0.8, 1.3, near), p_amount * 0.55, fi * 29.0 + 4.0));
    if (l.z > q.z){ q = l; sz = 1.0 / sc; }
  }
  float m = q.z;
  if (m <= 0.0) return o;
  vec2 n = q.xy / max(m, 1e-3);
  // a drop is a small lens: the view through it is pulled from across the drop, flipped
  vec2 off = n / a * sz * (0.2 + 0.9 * p_refraction);
  vec3 dc = src(uv - off).rgb * 1.05;
  dc *= 1.0 - 0.4 * smoothstep(0.5, 1.0, length(n));
  dc += smoothstep(0.32, 0.0, length(n - vec2(-0.35, 0.45))) * 0.35;
  return vec4(mix(o.rgb, clamp(dc, 0.0, 1.0), m), o.a);
}`,
});
