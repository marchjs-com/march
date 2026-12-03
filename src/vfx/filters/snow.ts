// Snow: flakes in five layers from far (tiny, slow, crisp) to near (large, faster, out of focus: soft bokeh discs);
// `depth` spreads the layers apart (0: one flat layer), `wind` pushes them sideways while each flake sways on its own.
// A chill grade cools and lifts the picture like falling snow does.
import { defineVideoFilter } from "../filter.ts";

export const snow = defineVideoFilter({
  type: "snow",
  label: "Snow",
  group: "weather",
  desc: "Falling snow in parallax layers, soft bokeh flakes up close, drifting with the wind.",
  animated: true,
  defaults: { amount: 0.55, size: 1, speed: 1, wind: 0.2, depth: 0.7, grade: 0.35 },
  params: {
    amount: { min: 0, max: 1, step: 0.01 },
    size: { min: 0.3, max: 2, step: 0.01, label: "Flake size" },
    speed: { min: 0.1, max: 2, step: 0.01 },
    wind: { min: -1, max: 1, step: 0.01, centered: true },
    depth: { min: 0, max: 1, step: 0.01 },
    grade: { min: 0, max: 1, step: 0.01, label: "Chill grade" },
  },
  identity: (p) => p.amount <= 0 && p.grade <= 0,
  glsl: `
float snowLayer(vec2 uv, float i){
  float near = mix(0.5, i / 4.0, p_depth);
  float scale = mix(26.0, 6.0, near) / p_size;
  float speed = mix(0.05, 0.2, near) * p_speed;
  float t = u_time;
  vec2 p = uv * aspect();
  p.y += t * speed;
  p.x -= t * speed * p_wind * 2.0;
  p.x += sin(t * 0.6 + p.y * 2.5 + i * 1.7) * 0.02 * (0.5 + near);
  vec2 g = p * scale + i * 7.31;
  vec2 id = floor(g), f = fract(g) - 0.5;
  if (hash(id + i * 3.1) > p_amount * mix(0.85, 0.35, near)) return 0.0;
  float h = hash(id + i * 5.7 + 2.2);
  vec2 pos = (vec2(hash(id + i * 9.3), hash(id + i * 1.3 + 7.0)) - 0.5) * 0.4;
  pos += vec2(sin(t * (0.8 + h) + h * 6.0), cos(t * (0.6 + h) + h * 4.0)) * 0.07;
  float r = mix(0.05, 0.15, h * h) * mix(1.0, 1.2, near);
  // out of focus near the lens: wider, softer, fainter (a soft disc with a faint rim); stays inside its cell
  float defocus = p_depth * smoothstep(0.6, 1.0, near);
  r *= 1.0 + defocus * 0.3;
  float px = scale / u_res.y;
  float d = length(f - pos);
  float a = smoothstep(r + px, r * mix(0.25, 0.75, defocus) - px, d);
  a *= mix(1.0, 0.5 + 0.15 * smoothstep(r * 0.6, r, d), defocus);
  return a * mix(0.55, 1.0, near);
}
vec4 fx(vec2 uv){
  vec4 o = src(uv);
  vec3 c = o.rgb;
  float y = luma(c);
  c = mix(c, mix(vec3(y), c, 0.8) * vec3(0.93, 0.98, 1.06) + 0.04, p_grade);
  float s = 0.0;
  for (int i = 0; i < 5; i++) s = max(s, snowLayer(uv, float(i)));
  c = mix(c, vec3(0.96, 0.97, 1.0), clamp(s, 0.0, 1.0) * 0.92);
  return vec4(clamp(c, 0.0, 1.0), o.a);
}`,
});
