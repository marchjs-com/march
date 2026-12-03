// Shape: an iris wipe. A circle, diamond, heart, star or hexagon opens from a point and grows until the incoming clip
// fills the frame (or, reversed, the outgoing clip closes into the shape). Feathered edge, optional border, rotation
// (degrees, clockwise). How far the shape must grow to cover the whole frame from its centre is measured on the CPU
// (u_reach), so every shape ends exactly as it covers the last corner.
import { defineTransition } from "./shared.ts";

const SHAPES = ["circle", "diamond", "heart", "star", "hexagon"] as const;

const heartF = (x: number, y: number): number => { const a = x * x + y * y - 1; return a * a * a - x * x * y * y * y; };
const gmod = (x: number, y: number): number => x - y * Math.floor(x / y);

/** The shape's gauge at p (homogeneous: the shape scaled by r is { p : gauge(p) < r }); mirrors the GLSL. */
export function shapeGauge(shape: number, x: number, y: number): number {
  const rho = Math.hypot(x, y);
  if (rho < 1e-6) return 0;
  const th = Math.atan2(y, x);
  if (shape < 0.5) return rho;
  if (shape < 1.5) return Math.abs(x) + Math.abs(y);
  if (shape < 2.5) {
    let lo = 0.2, hi = 2;
    for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (heartF((x / rho) * m, (y / rho) * m) < 0) lo = m; else hi = m; }
    return rho / ((lo + hi) / 2);
  }
  if (shape < 3.5) {
    const phi = Math.abs(gmod(th - 0.3 * Math.PI, 0.4 * Math.PI) - 0.2 * Math.PI);
    const bx = 0.45 * Math.cos(0.2 * Math.PI) - 1, by = 0.45 * Math.sin(0.2 * Math.PI);
    return rho / (by / (Math.cos(phi) * by - Math.sin(phi) * bx));
  }
  const phi = Math.abs(gmod(th, Math.PI / 3) - Math.PI / 6);
  return (rho * Math.cos(phi)) / Math.cos(Math.PI / 6);
}

/** Largest gauge over the frame (its border) for a shape centred at c (GL uv), rotated, with aspect ar. */
export function shapeReach(shape: number, cx: number, cy: number, rotationDeg: number, ar: number): number {
  const a = (rotationDeg * Math.PI) / 180, co = Math.cos(a), si = Math.sin(a);
  let best = 0;
  const N = 96;
  for (let e = 0; e < 4; e++) for (let i = 0; i <= N; i++) {
    const s = i / N;
    const u = e === 0 ? s : e === 1 ? 1 : e === 2 ? 1 - s : 0;
    const v = e === 0 ? 0 : e === 1 ? s : e === 2 ? 1 : 1 - s;
    const px = (u - cx) * ar, py = v - cy;
    best = Math.max(best, shapeGauge(shape, co * px - si * py, si * px + co * py));
  }
  return best * 1.02;
}

export const shape = defineTransition({
  type: "shape",
  label: "Shape",
  desc: "Iris wipe through a circle, diamond, heart, star or hexagon.",
  defaults: { shape: "circle", center: [0.5, 0.5] as [number, number], feather: 0.02, rotation: 0, reverse: false, border: 0, borderColor: "#ffffff" },
  params: {
    shape: { kind: "choice", options: SHAPES },
    center: { kind: "point" },
    feather: { min: 0, max: 0.3, step: 0.005 },
    rotation: { min: -180, max: 180, step: 1, unit: "°" },
    reverse: { kind: "bool", label: "Close instead of open" },
    border: { min: 0, max: 0.05, step: 0.001 },
    borderColor: { kind: "color", label: "Border colour" },
  },
  uniforms: {
    decl: "uniform float u_reach;\n",
    set: (p, ctx) => {
      const c = Array.isArray(p.center) ? p.center : [0.5, 0.5];
      const idx = Math.max(0, (SHAPES as readonly string[]).indexOf(String(p.shape)));
      return { u_reach: shapeReach(idx, Number(c[0]) || 0, 1 - (Number(c[1]) || 0), Number(p.rotation) || 0, ctx.width / (ctx.height || 1) || 16 / 9) };
    },
  },
  glsl: `
float heartF(vec2 q){ float a = dot(q, q) - 1.0; return a * a * a - q.x * q.x * q.y * q.y * q.y; }
float gauge(vec2 p){
  float rho = length(p);
  if (rho < 1e-6) return 0.0;
  float th = atan(p.y, p.x);
  if (p_shape < 0.5) return rho;
  if (p_shape < 1.5) return abs(p.x) + abs(p.y);
  if (p_shape < 2.5) {
    vec2 d = p / rho; float lo = 0.2, hi = 2.0;
    for (int i = 0; i < 14; i++) { float m = 0.5 * (lo + hi); if (heartF(d * m) < 0.0) lo = m; else hi = m; }
    return rho / (0.5 * (lo + hi));
  }
  if (p_shape < 3.5) {
    float phi = abs(mod(th - 0.3 * PI, 0.4 * PI) - 0.2 * PI);
    float bx = 0.45 * cos(0.2 * PI) - 1.0, by = 0.45 * sin(0.2 * PI);
    return rho / (by / (cos(phi) * by - sin(phi) * bx));
  }
  float phi = abs(mod(th, PI / 3.0) - PI / 6.0);
  return rho * cos(phi) / cos(PI / 6.0);
}
vec4 trans(vec2 uv, float t){
  t = clamp(t, 0.0, 1.0);
  vec2 p = rot((uv - p_center) * aspect(), radians(p_rotation));
  float g = gauge(p);
  float F = max(p_feather, 1.5 / u_res.y);
  float k = p_reverse > 0.5 ? 1.0 - t : t;
  float r = mix(-F, u_reach + F, k);
  float inside = 1.0 - smoothstep(r - F, r + F, g);
  vec3 a = src(uv).rgb, b = to(uv).rgb;
  vec3 c = p_reverse > 0.5 ? mix(b, a, inside) : mix(a, b, inside);
  if (p_border > 0.0) {
    float ring = smoothstep(r - F, r, g) * (1.0 - smoothstep(r + p_border, r + p_border + F, g));
    ring *= smoothstep(0.0, 0.04, t) * smoothstep(1.0, 0.96, t);
    c = mix(c, p_borderColor, ring);
  }
  return vec4(c, 1.0);
}`,
});
