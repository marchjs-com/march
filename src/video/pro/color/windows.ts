// Power windows (march/video/pro/color/windows): shape masks that limit a corrector node to part of the frame.
// Ellipse (circle), rectangle (linear), polygon and gradient, each with a transform (center, size, rotation), inner
// and outer softness and invert. Window transforms can follow a tracker: a tracker HOOK is sampled once per frame and
// baked into keyframes, which are interpolated at render time. Pure (runs in workers); WINDOW_GLSL is the same math.
//
// Pseudocode:
//   READ prop window (shape, transform, softness, invert, keys)
//   DERIVE transform at frame (keys: linear | smooth between tracked samples, hold outside)
//   DERIVE signed distance of a pixel to the shape edge (pixels, rotated local frame)
//   DERIVE mask 0..1 (1 inside, smooth falloff from -softIn to +softOut, invert)
//   EXTEND tracker hook (frame → x, y, scale, rotation) baked into keys

/** Center and size are fractions of the frame (0..1); rotation in degrees, clockwise on screen. */
export interface WindowTransform {
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
}

/** A tracked offset at a frame: delta position (frame fractions), scale factor, delta rotation (degrees). */
export interface WindowKey {
  frame: number;
  dx: number;
  dy: number;
  scale: number;
  rotation: number;
}

export type WindowShape = "ellipse" | "rect" | "polygon" | "gradient";

export interface PowerWindow {
  shape: WindowShape;
  transform: WindowTransform;
  /** Polygon corners in the window's local box (-0.5..0.5 of width/height). At most MAX_POLY points. */
  points?: { x: number; y: number }[] | undefined;
  /** Softness inside / outside the edge, as a fraction of the shorter frame side. */
  softIn?: number | undefined;
  softOut?: number | undefined;
  invert?: boolean | undefined;
  /** Tracked keyframes (from bakeTrack); empty or absent = static. */
  keys?: WindowKey[] | undefined;
  interpolation?: "linear" | "smooth" | undefined;
}

export const MAX_POLY = 32;

export const powerWindow = (shape: WindowShape, t: Partial<WindowTransform> = {}, extra: Partial<PowerWindow> = {}): PowerWindow => ({
  shape,
  transform: { x: 0.5, y: 0.5, width: 0.5, height: 0.5, rotation: 0, ...t },
  softIn: 0,
  softOut: 0.05,
  ...extra,
});

const smooth = (e0: number, e1: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

/** The window with its tracked transform at `frame` (linear or smoothstep between keys; held outside). */
export function windowAt(win: PowerWindow, frame: number): PowerWindow {
  const k = win.keys;
  if (!k || !k.length) return win;
  let a = k[0]!, b = a, u = 0;
  if (frame >= k[k.length - 1]!.frame) a = b = k[k.length - 1]!;
  else if (frame > a.frame) {
    let i = 0;
    while (i < k.length - 2 && frame >= k[i + 1]!.frame) i++;
    a = k[i]!; b = k[i + 1]!;
    u = (frame - a.frame) / (b.frame - a.frame || 1);
    if (win.interpolation === "smooth") u = u * u * (3 - 2 * u);
  }
  const l = (p: number, q: number) => p + (q - p) * u;
  const t = win.transform, s = l(a.scale, b.scale);
  return {
    ...win,
    keys: undefined,
    transform: { x: t.x + l(a.dx, b.dx), y: t.y + l(a.dy, b.dy), width: t.width * s, height: t.height * s, rotation: t.rotation + l(a.rotation, b.rotation) },
  };
}

/** Tracker hook: where the tracked feature is at a frame (null when lost). Any AI/planar tracker fits. */
export type Tracker = (frameIndex: number) => { x: number; y: number; scale: number; rotation: number } | null | undefined;

/** Samples a tracker from..to (step frames) into keys relative to the first good sample. Lost frames are skipped. */
export function bakeTrack(win: PowerWindow, track: Tracker, from: number, to: number, step = 1): PowerWindow {
  const keys: WindowKey[] = [];
  let first: { x: number; y: number; scale: number; rotation: number } | undefined;
  const st = Math.max(1, Math.abs(step) | 0);
  for (let f = from; f <= to; f += st) {
    const s = track(f);
    if (!s || !Number.isFinite(s.x) || !Number.isFinite(s.y)) continue;
    first ??= s;
    keys.push({ frame: f, dx: s.x - first.x, dy: s.y - first.y, scale: (s.scale || 1) / (first.scale || 1), rotation: (s.rotation || 0) - (first.rotation || 0) });
  }
  return { ...win, keys };
}

/** Signed distance from point (x, y) to a polygon (negative inside). */
function sdPolygon(x: number, y: number, p: Float64Array, n: number): number {
  let d = (x - p[0]!) ** 2 + (y - p[1]!) ** 2, s = 1;
  for (let i = 0, j = n - 1; i < n; j = i, i++) {
    const vx = p[i * 2]!, vy = p[i * 2 + 1]!, ex = p[j * 2]! - vx, ey = p[j * 2 + 1]! - vy, wx = x - vx, wy = y - vy;
    const h = Math.min(1, Math.max(0, (wx * ex + wy * ey) / (ex * ex + ey * ey || 1)));
    const bx = wx - ex * h, by = wy - ey * h;
    d = Math.min(d, bx * bx + by * by);
    const c1 = y >= vy, c2 = y < p[j * 2 + 1]!, c3 = ex * wy > ey * wx;
    if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s;
  }
  return s * Math.sqrt(d);
}

/** A fast mask function for one frame size: (x, y) in pixels → 0..1. Trig and polygon set-up happen once. */
export function prepareMask(win: PowerWindow, w: number, h: number): (x: number, y: number) => number {
  const t = win.transform, S = Math.min(w, h);
  const cx = t.x * w, cy = t.y * h, hw = Math.max(1e-6, (t.width * w) / 2), hh = Math.max(1e-6, (t.height * h) / 2);
  const th = (t.rotation * Math.PI) / 180, c = Math.cos(th), s = Math.sin(th);
  const si = Math.max(0, win.softIn ?? 0) * S, so = Math.max(0, win.softOut ?? 0) * S, inv = !!win.invert;
  const pts = (win.points ?? []).slice(0, MAX_POLY), n = pts.length;
  const poly = new Float64Array(n * 2);
  pts.forEach((p, i) => { poly[i * 2] = p.x * 2 * hw; poly[i * 2 + 1] = p.y * 2 * hh; });
  const shape = win.shape, mr = Math.min(hw, hh);
  return (x, y) => {
    const dx = x - cx, dy = y - cy, lx = dx * c + dy * s, ly = -dx * s + dy * c;
    let d: number;
    if (shape === "ellipse") d = (Math.sqrt((lx / hw) ** 2 + (ly / hh) ** 2) - 1) * mr;
    else if (shape === "rect") {
      const qx = Math.abs(lx) - hw, qy = Math.abs(ly) - hh;
      d = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0);
    } else if (shape === "gradient") d = ly;
    else d = n >= 3 ? sdPolygon(lx, ly, poly, n) : 1e9;
    const m = si + so > 0 ? 1 - smooth(-si, so, d) : d <= 0 ? 1 : 0;
    return inv ? 1 - m : m;
  };
}

/** Mask of a window at pixel (x, y) of a w×h frame: 1 inside, 0 outside, soft in between. */
export const mask = (win: PowerWindow, x: number, y: number, w: number, h: number): number => prepareMask(win, w, h)(x, y);

const SHAPES: Record<WindowShape, number> = { ellipse: 0, rect: 1, gradient: 2, polygon: 3 };

/** Uniform values for pw_mask (resolve keys with windowAt first). Names are `${prefix}_tr` etc. */
export function windowUniforms(win: PowerWindow, prefix: string): Record<string, { type: string; value: number | number[] }> {
  const t = win.transform, th = (t.rotation * Math.PI) / 180, pts = (win.points ?? []).slice(0, MAX_POLY);
  const flat = new Array<number>(MAX_POLY * 2).fill(0);
  pts.forEach((p, i) => { flat[i * 2] = p.x; flat[i * 2 + 1] = p.y; });
  return {
    [`${prefix}_shape`]: { type: "int", value: SHAPES[win.shape] },
    [`${prefix}_tr`]: { type: "vec4", value: [t.x, t.y, t.width, t.height] },
    [`${prefix}_sr`]: { type: "vec4", value: [Math.cos(th), Math.sin(th), win.softIn ?? 0, win.softOut ?? 0] },
    [`${prefix}_inv`]: { type: "float", value: win.invert ? 1 : 0 },
    [`${prefix}_pts`]: { type: "vec2[]", value: flat },
    [`${prefix}_n`]: { type: "int", value: pts.length },
  };
}

/** GLSL ES 3.0 twin of prepareMask: pw_mask(px, resolution, shape, tr, sr, inv, pts, n). */
export const WINDOW_GLSL = `
float pw_poly(vec2 p, vec2 v[${MAX_POLY}], int n) {
  float d = dot(p - v[0], p - v[0]); float s = 1.0;
  for (int i = 0; i < ${MAX_POLY}; i++) {
    if (i >= n) break;
    int j = i == 0 ? n - 1 : i - 1;
    vec2 e = v[j] - v[i]; vec2 w = p - v[i];
    vec2 b = w - e * clamp(dot(w, e) / max(dot(e, e), 1e-12), 0.0, 1.0);
    d = min(d, dot(b, b));
    bvec3 c = bvec3(p.y >= v[i].y, p.y < v[j].y, e.x * w.y > e.y * w.x);
    if (all(c) || all(not(c))) s = -s;
  }
  return s * sqrt(d);
}
float pw_mask(vec2 px, vec2 res, int shape, vec4 tr, vec4 sr, float inv, vec2 pts[${MAX_POLY}], int n) {
  float S = min(res.x, res.y);
  vec2 hs = max(tr.zw * res * 0.5, vec2(1e-6));
  vec2 d0 = px - tr.xy * res;
  vec2 l = vec2(d0.x * sr.x + d0.y * sr.y, -d0.x * sr.y + d0.y * sr.x);
  float d;
  if (shape == 0) d = (length(l / hs) - 1.0) * min(hs.x, hs.y);
  else if (shape == 1) { vec2 q = abs(l) - hs; d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0); }
  else if (shape == 2) d = l.y;
  else if (n >= 3) {
    vec2 v[${MAX_POLY}];
    for (int i = 0; i < ${MAX_POLY}; i++) v[i] = pts[i] * 2.0 * hs;
    d = pw_poly(l, v, n);
  } else d = 1e9;
  float si = max(sr.z, 0.0) * S, so = max(sr.w, 0.0) * S;
  float m = si + so > 0.0 ? 1.0 - smoothstep(-si, so, d) : (d <= 0.0 ? 1.0 : 0.0);
  return inv > 0.5 ? 1.0 - m : m;
}
`;
