// 3×3 projective matrices (row-major, [a b c; d e f; g h i]) for every geometric operation: x' = (a·x + b·y + c) / w,
// y' = (d·x + e·y + f) / w, w = g·x + h·y + i. Affine matrices have g = h = 0, i = 1. The same layout as SmartLayer.matrix.

/** A row-major 3×3 matrix. */
export type Mat3 = number[];
/** A point. */
export type Pt = [number, number];
/** Four corners: top-left, top-right, bottom-right, bottom-left. */
export type Quad = [Pt, Pt, Pt, Pt];

/** The shared 3x3 identity matrix; copy it with identity() before changing it. */
export const IDENTITY: Mat3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
/** Returns a fresh 3x3 identity matrix. */
export const identity = (): Mat3 => IDENTITY.slice();
/** Returns a 3x3 translation matrix moving by (tx, ty). */
export const translate = (tx: number, ty: number): Mat3 => [1, 0, tx, 0, 1, ty, 0, 0, 1];
/** Returns a 3x3 scale matrix (sy defaults to sx). */
export const scale = (sx: number, sy: number = sx): Mat3 => [sx, 0, 0, 0, sy, 0, 0, 0, 1];
/** Rotation by `rad` (clockwise on screen, y down). */
export const rotate = (rad: number): Mat3 => { const c = Math.cos(rad), s = Math.sin(rad); return [c, -s, 0, s, c, 0, 0, 0, 1]; };
/** Skew: x' = x + kx·y, y' = y + ky·x. */
export const skew = (kx: number, ky: number): Mat3 => [1, kx, 0, ky, 1, 0, 0, 0, 1];

/** a · b (b applies first). */
export function mul(a: Mat3, b: Mat3): Mat3 {
  const o = new Array<number>(9);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) o[r * 3 + c] = a[r * 3]! * b[c]! + a[r * 3 + 1]! * b[3 + c]! + a[r * 3 + 2]! * b[6 + c]!;
  return o;
}
/** Product of several matrices, the last applies first. */
export const chain = (...ms: Mat3[]): Mat3 => ms.reduce((acc, m) => mul(acc, m), identity());

/** Returns the inverse of a 3x3 matrix, or null when it is singular. */
export function invert(m: Mat3): Mat3 | null {
  const [a, b, c, d, e, f, g, h, i] = m as [number, number, number, number, number, number, number, number, number];
  const A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g;
  const det = a * A + b * B + c * C;
  if (!det || !Number.isFinite(det)) return null;
  const k = 1 / det;
  return [A * k, -(b * i - c * h) * k, (b * f - c * e) * k, B * k, (a * i - c * g) * k, -(a * f - c * d) * k, C * k, -(a * h - b * g) * k, (a * e - b * d) * k];
}

/** Transforms the point (x, y) by a 3x3 matrix, including the perspective divide. */
export function apply(m: Mat3, x: number, y: number): Pt {
  const w = m[6]! * x + m[7]! * y + m[8]!;
  return [(m[0]! * x + m[1]! * y + m[2]!) / w, (m[3]! * x + m[4]! * y + m[5]!) / w];
}

/** True when the matrix has no perspective part (its last row is 0, 0, 1 within the tolerance). */
export const isAffine = (m: Mat3, eps = 1e-12): boolean => Math.abs(m[6]!) < eps && Math.abs(m[7]!) < eps && Math.abs(m[8]! - 1) < eps;
/** True when the matrix equals the identity within the tolerance. */
export const isIdentity = (m: Mat3, eps = 1e-9): boolean => m.every((v, i) => Math.abs(v - IDENTITY[i]!) < eps);

/** A matrix that only moves pixels to pixels: entries 0 / ±1 and integer offsets (flips, 90° turns, whole-pixel moves). */
export function isPixelExact(m: Mat3, eps = 1e-9): boolean {
  if (!isAffine(m, eps)) return false;
  const lin = [m[0]!, m[1]!, m[3]!, m[4]!];
  if (!lin.every((v) => Math.abs(v) < eps || Math.abs(Math.abs(v) - 1) < eps)) return false;
  return Math.abs(m[2]! - Math.round(m[2]!)) < eps && Math.abs(m[5]! - Math.round(m[5]!)) < eps;
}

/** Normalize so i = 1 and snap float noise (keeps matrices readable in documents). */
export function tidy(m: Mat3): Mat3 {
  const k = m[8]! || 1;
  return m.map((v) => { const x = v / k; const r = Math.round(x); return Math.abs(x - r) < 1e-10 ? r : x; });
}

/** The affine part as [a, b, c, d, e, f] in paths.ts order (x' = a·x + c·y + e, y' = b·x + d·y + f). */
export const toPathAffine = (m: Mat3): number[] => [m[0]!, m[3]!, m[1]!, m[4]!, m[2]!, m[5]!];
/** Converts a path-order affine array [a, b, c, d, e, f] back to a 3x3 matrix. */
export const fromPathAffine = (a: number[]): Mat3 => [a[0]!, a[2]!, a[4]!, a[1]!, a[3]!, a[5]!, 0, 0, 1];

/** Solve an n×n linear system in place (Gaussian elimination, partial pivoting). */
export function solve(A: number[][], b: number[]): number[] | null {
  const n = b.length;
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(A[r]![c]!) > Math.abs(A[p]![c]!)) p = r;
    if (Math.abs(A[p]![c]!) < 1e-12) return null;
    [A[c], A[p]] = [A[p]!, A[c]!]; [b[c], b[p]] = [b[p]!, b[c]!];
    for (let r = c + 1; r < n; r++) {
      const f = A[r]![c]! / A[c]![c]!;
      if (!f) continue;
      for (let k = c; k < n; k++) A[r]![k]! -= f * A[c]![k]!;
      b[r]! -= f * b[c]!;
    }
  }
  const x = new Array<number>(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let s = b[r]!;
    for (let k = r + 1; k < n; k++) s -= A[r]![k]! * x[k]!;
    x[r] = s / A[r]![r]!;
  }
  return x;
}

/** The homography taking four points `src` to four points `dst` (null when degenerate). */
export function quadToQuad(src: Quad | Pt[], dst: Quad | Pt[]): Mat3 | null {
  const A: number[][] = [], b: number[] = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = src[i]!, [u, v] = dst[i]!;
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v);
  }
  const h = solve(A, b);
  return h ? [...h, 1] : null;
}

/** Least-squares homography from n ≥ 4 correspondences (normalized DLT via normal equations). */
export function fitHomography(src: Pt[], dst: Pt[]): Mat3 | null {
  if (src.length < 4) return null;
  if (src.length === 4) return quadToQuad(src, dst);
  const norm = (pts: Pt[]): Mat3 => {
    let cx = 0, cy = 0;
    for (const [x, y] of pts) { cx += x; cy += y; }
    cx /= pts.length; cy /= pts.length;
    let d = 0;
    for (const [x, y] of pts) d += Math.hypot(x - cx, y - cy);
    const s = d ? (Math.SQRT2 * pts.length) / d : 1;
    return [s, 0, -s * cx, 0, s, -s * cy, 0, 0, 1];
  };
  const Ts = norm(src), Td = norm(dst);
  const AtA: number[][] = Array.from({ length: 8 }, () => new Array<number>(8).fill(0)), Atb = new Array<number>(8).fill(0);
  for (let i = 0; i < src.length; i++) {
    const [x, y] = apply(Ts, src[i]![0], src[i]![1]), [u, v] = apply(Td, dst[i]![0], dst[i]![1]);
    const rows: [number[], number][] = [[[x, y, 1, 0, 0, 0, -u * x, -u * y], u], [[0, 0, 0, x, y, 1, -v * x, -v * y], v]];
    for (const [r, t] of rows) for (let p = 0; p < 8; p++) { Atb[p]! += r[p]! * t; for (let q = 0; q < 8; q++) AtA[p]![q]! += r[p]! * r[q]!; }
  }
  const h = solve(AtA, Atb);
  if (!h) return null;
  const Tdi = invert(Td);
  return Tdi ? tidy(chain(Tdi, [...h, 1], Ts)) : null;
}

/** Least-squares similarity (rotation, uniform scale, translation) from n ≥ 2 correspondences. */
export function fitSimilarity(src: Pt[], dst: Pt[]): Mat3 | null {
  const n = src.length;
  if (n < 2) return null;
  let sx = 0, sy = 0, dx = 0, dy = 0;
  for (let i = 0; i < n; i++) { sx += src[i]![0]; sy += src[i]![1]; dx += dst[i]![0]; dy += dst[i]![1]; }
  sx /= n; sy /= n; dx /= n; dy /= n;
  let a = 0, b = 0, d = 0;
  for (let i = 0; i < n; i++) {
    const px = src[i]![0] - sx, py = src[i]![1] - sy, qx = dst[i]![0] - dx, qy = dst[i]![1] - dy;
    a += px * qx + py * qy; b += px * qy - py * qx; d += px * px + py * py;
  }
  if (!d) return null;
  a /= d; b /= d;
  return [a, -b, dx - a * sx + b * sy, b, a, dy - b * sx - a * sy, 0, 0, 1];
}

/** Least-squares affine from n ≥ 3 correspondences. */
export function fitAffine(src: Pt[], dst: Pt[]): Mat3 | null {
  if (src.length < 3) return null;
  const M: number[][] = Array.from({ length: 3 }, () => [0, 0, 0]), bx = [0, 0, 0], by = [0, 0, 0];
  for (let i = 0; i < src.length; i++) {
    const r = [src[i]![0], src[i]![1], 1];
    for (let p = 0; p < 3; p++) { bx[p]! += r[p]! * dst[i]![0]; by[p]! += r[p]! * dst[i]![1]; for (let q = 0; q < 3; q++) M[p]![q]! += r[p]! * r[q]!; }
  }
  const X = solve(M.map((r) => r.slice()), bx), Y = solve(M.map((r) => r.slice()), by);
  return X && Y ? [X[0]!, X[1]!, X[2]!, Y[0]!, Y[1]!, Y[2]!, 0, 0, 1] : null;
}

/** Map a rectangle's four corners. */
export function mapRect(m: Mat3, r: { x: number; y: number; w: number; h: number }): Quad {
  return [apply(m, r.x, r.y), apply(m, r.x + r.w, r.y), apply(m, r.x + r.w, r.y + r.h), apply(m, r.x, r.y + r.h)];
}

/** Integer bounds of points (outward). */
export function boundsOf(pts: Pt[]): { x: number; y: number; w: number; h: number } {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of pts) { if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y; }
  const fx = Math.floor(x0 + 1e-6), fy = Math.floor(y0 + 1e-6);
  return { x: fx, y: fy, w: Math.max(0, Math.ceil(x1 - 1e-6) - fx), h: Math.max(0, Math.ceil(y1 - 1e-6) - fy) };
}

/**
 * Decompose an affine matrix about a reference point into the numeric fields of the options bar: position of the
 * reference point, width / height in percent, angle (degrees) and horizontal skew (degrees). Inverse of `compose`.
 */
export interface Numeric { x: number; y: number; w: number; h: number; angle: number; skew: number }
/** Splits a matrix into position, size, rotation and skew (relative to a reference point) for numeric entry in the options bar. */
export function decompose(m: Mat3, refX: number, refY: number): Numeric {
  const a = m[0]!, b = m[1]!, d = m[3]!, e = m[4]!;
  // M = R · K · S with K = [1 tan(skew); 0 1]
  const sx = Math.hypot(a, d);
  const angle = Math.atan2(d, a);
  const c = Math.cos(angle), s = Math.sin(angle);
  // R^-1 · [b; e] = [k·sy; sy]
  const kb = c * b + s * e, sy = -s * b + c * e;
  const [x, y] = apply(m, refX, refY);
  return { x, y, w: sx * 100, h: sy * 100, angle: (angle * 180) / Math.PI, skew: sy ? (Math.atan(kb / sy) * 180) / Math.PI : 0 };
}
/** Build the affine matrix whose decomposition about the source reference point (refX, refY) is `n`. */
export function compose(n: Numeric, refX: number, refY: number): Mat3 {
  const t = (n.angle * Math.PI) / 180, k = Math.tan((n.skew * Math.PI) / 180);
  const lin = chain(rotate(t), [1, k, 0, 0, 1, 0, 0, 0, 1], scale(n.w / 100, n.h / 100));
  const m = chain(lin, translate(-refX, -refY));
  m[2]! += n.x; m[5]! += n.y;
  return m;
}
