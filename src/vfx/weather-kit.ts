// GLSL shared by the weather filters (rain, lens-drops, condensation): water drops on glass. Each function returns
// vec3(n * m, m) for one layer: n the drop's surface normal (−1…1 across the drop, for refraction and highlights), m its
// coverage. `p` is in frame-height units (uv * aspect()), `sc` drops per frame height, `amt` 0–1 how many cells hold one.

/** Drops that appear, sit and evaporate; and drops sliding down in stick-slip jerks leaving a trail of droplets. */
export const DROPS = `
vec3 wxStatic(vec2 p, float sc, float t, float amt, float seed){
  vec2 g = p * sc, id = floor(g), f = fract(g) - 0.5;
  vec2 o = (vec2(hash(id + seed), hash(id + seed + 3.7)) - 0.5) * 0.45;
  float h = hash(id + seed + 9.1);
  float life = fract(t * (0.025 + 0.05 * h) + h);
  float on = step(1.0 - amt, hash(id + seed + 5.3)) * smoothstep(0.0, 0.06, life) * (1.0 - smoothstep(0.7, 1.0, life));
  float r = mix(0.06, 0.2, hash(id + seed + 1.9) * hash(id + seed + 8.4)) * (0.55 + 0.45 * on);
  vec2 d = (f - o) * vec2(1.0, 1.08);
  float m = smoothstep(r, r * 0.7, length(d)) * on;
  return vec3(d / r * m, m);
}
vec3 wxSlide(vec2 p, float sc, float t, float amt, float seed){
  vec2 g = p * vec2(sc, sc * 0.5);
  g.y += hash(vec2(floor(g.x), seed)) * 7.0;
  vec2 id = floor(g), f = fract(g);
  float h = hash(id + seed + 2.3);
  float on = step(1.0 - amt, hash(id + seed + 6.1));
  // stick-slip: the drop clings, then runs (monotonic: the slope never drops below 0.15)
  float ph = t * (0.1 + 0.18 * hash(id + seed + 4.1)) + h * 5.0;
  float y = 1.0 - fract(ph - sin(TAU * ph) / TAU * 0.85);
  on *= smoothstep(0.0, 0.08, y) * smoothstep(1.0, 0.9, y);
  float wob = 0.5 + (hash(id + seed + 6.6) - 0.5) * 0.35;
  float x = wob + sin(y * 9.0 + h * 20.0) * 0.04;
  vec2 d = (f - vec2(x, y)) * vec2(1.0, 2.0);
  float r = mix(0.13, 0.21, h);
  d.y *= d.y < 0.0 ? 0.85 : 1.15;
  float m = smoothstep(r, r * 0.72, length(d)) * on;
  // the trail: droplets left on the path above the drop, smaller and fewer further up
  float tx = wob + sin(f.y * 9.0 + h * 20.0) * 0.04;
  vec2 td = vec2(f.x - tx, (fract(f.y * 10.0) - 0.5) * 0.2);
  float keep = step(0.4, hash(vec2(floor(f.y * 10.0), id.x + seed)));
  float rt = 0.05 * smoothstep(y + 0.7, y + 0.05, f.y) * step(y + 0.06, f.y) * keep;
  float tm = smoothstep(rt, rt * 0.6, length(td)) * on * step(0.001, rt);
  return vec3(d / r * m + td / max(rt, 1e-3) * tm, max(m, tm));
}
// the deepest coverage of two layers wins (drops do not add up: they sit side by side)
vec3 wxOver(vec3 a, vec3 b){ return b.z > a.z ? b : a; }`;
