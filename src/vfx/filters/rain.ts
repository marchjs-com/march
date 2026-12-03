// Rain: falling streaks in four layers from far (fine, slow, faint) to near (thick, fast, soft); `depth` spreads the
// layers apart (0: one flat sheet), `wind` slants and drifts them. The streaks catch the light of what is behind them;
// the scene turns darker, cooler and a little hazy; optional drops sit and slide on the lens.
import { defineVideoFilter } from "../filter.ts";
import { DROPS } from "../weather-kit.ts";

export const rain = defineVideoFilter({
  type: "rain",
  label: "Rain",
  group: "weather",
  desc: "Falling rain in parallax layers with wind, a wet cool grade and optional drops on the lens.",
  animated: true,
  defaults: { amount: 0.6, speed: 1, wind: 0.15, depth: 0.6, grade: 0.5, drops: false },
  params: {
    amount: { min: 0, max: 1, step: 0.01 },
    speed: { min: 0.2, max: 2, step: 0.01 },
    wind: { min: -1, max: 1, step: 0.01, centered: true },
    depth: { min: 0, max: 1, step: 0.01 },
    grade: { min: 0, max: 1, step: 0.01, label: "Wet grade" },
    drops: { kind: "bool", label: "Drops on the lens" },
  },
  identity: (p) => p.amount <= 0 && p.grade <= 0 && !p.drops,
  glsl: `${DROPS}
float rainLayer(vec2 uv, float i){
  float near = mix(0.5, i / 3.0, p_depth);
  float scale = mix(75.0, 16.0, near);
  float speed = mix(1.1, 2.8, near) * p_speed;
  vec2 p = uv * aspect();
  float k = p_wind * 0.45;
  vec2 q = vec2(p.x + p.y * k, p.y + u_time * speed);
  vec2 g = q * vec2(scale, scale * 0.11);
  vec2 id = floor(g), f = fract(g);
  float h = hash(id + i * 17.3);
  if (h > p_amount * mix(0.9, 0.45, near)) return 0.0;
  float x = 0.2 + 0.6 * hash(id + i * 31.1 + 1.7);
  float y0 = hash(id + i * 13.7 + 4.2) * 0.4;
  float len = mix(0.3, 0.6, hash(id + i * 7.9 + 2.6));
  float w = max(mix(0.035, 0.1, near), 1.2 * scale / u_res.y);
  float line = smoothstep(w, w * 0.15, abs(f.x - x));
  float dy = f.y - y0;
  float along = smoothstep(0.0, 0.06, dy) * smoothstep(len, len * 0.25, dy);
  return line * along * mix(0.3, 0.9, near);
}
vec4 fx(vec2 uv){
  vec4 o = src(uv);
  vec3 c = o.rgb;
  // the wet grade: darker, cooler, a little less saturated, a thin haze
  float gr = p_grade;
  float y = luma(c);
  c = mix(c, mix(vec3(y), c, 0.75) * vec3(0.86, 0.93, 1.04) * 0.82, gr);
  c = mix(c, vec3(0.55, 0.6, 0.66) * (0.4 + 0.6 * y), 0.08 * gr);
  // the streaks: light from behind, refracted
  float s = 0.0;
  for (int i = 0; i < 4; i++) s += rainLayer(uv, float(i));
  s = clamp(s, 0.0, 1.0);
  vec3 lit = src(uv + vec2(0.0, 0.015)).rgb;
  c = screen(c, (vec3(0.62, 0.68, 0.75) * 0.6 + lit * 0.5) * s * 0.55);
  // drops on the lens
  if (p_drops > 0.5){
    vec2 p = uv * aspect();
    p.x += p.y * p_wind * 0.3;
    vec3 d = wxOver(wxStatic(p, 7.0, u_time, p_amount * 0.5 + 0.1, 3.0), wxSlide(p, 4.0, u_time * p_speed, p_amount * 0.4 + 0.1, 11.0));
    float m = d.z;
    vec2 n = d.xy / max(m, 1e-3);
    vec3 dc = src(uv - n * vec2(1.0 / aspect().x, 1.0) * 0.03).rgb * 1.04;
    dc *= 1.0 - 0.35 * smoothstep(0.55, 1.0, length(n));
    dc += smoothstep(0.35, 0.0, length(n - vec2(-0.35, 0.45))) * 0.3;
    c = mix(c, dc, m);
  }
  return vec4(clamp(c, 0.0, 1.0), o.a);
}`,
});
