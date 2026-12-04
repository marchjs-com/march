// LUTs (march/video/pro/color/lut): .cube parse/write (1D and 3D, TITLE, DOMAIN_MIN/MAX, comments), apply with
// trilinear or tetrahedral interpolation, texture data for WebGL2 TEXTURE_3D, and baking any color function into a
// cube (grade.ts bakeGrade uses it for a graph). The parser is defensive: size limits, no throw, { ok:false, error }.
//
// Pseudocode:
//   VALIDATE text (length, keywords, size ≤ 65³ / 65536, numbers finite, count matches)
//   DERIVE lut { kind, size, domain, data Float32Array RGB (red fastest) }
//   DERIVE color through lut (1D per channel | 3D trilinear | tetrahedral)
//   DERIVE texture data (RGB16F, width = height = depth = size)
//   EMIT .cube text
import { clamp } from "../../../core/util.ts";

export interface Lut {
  kind: "1d" | "3d";
  size: number;
  /** RGB triples; 3D index = r + g·size + b·size² (red fastest, as in .cube and GL TEXTURE_3D). */
  data: Float32Array;
  domainMin: [number, number, number];
  domainMax: [number, number, number];
  title?: string | undefined;
}

export type LutInterpolation = "trilinear" | "tetrahedral";
export type ParseResult = { ok: true; lut: Lut } | { ok: false; error: string; line?: number | undefined };

export const MAX_3D = 65;
export const MAX_1D = 65536;
export const MAX_TEXT = 48 * 1024 * 1024;

/** An identity LUT. */
export function identityLut(size = 33, kind: "1d" | "3d" = "3d"): Lut {
  return bakeLut((r, g, b, o) => { o[0] = r; o[1] = g; o[2] = b; }, size, kind);
}

/** Samples `fn` on a size³ grid (or size entries for 1D) over [min, max]. `fn` writes into `out`. */
export function bakeLut(
  fn: (r: number, g: number, b: number, out: Float64Array) => void,
  size = 33,
  kind: "1d" | "3d" = "3d",
  domainMin: [number, number, number] = [0, 0, 0],
  domainMax: [number, number, number] = [1, 1, 1],
): Lut {
  const n = clamp(size | 0, 2, kind === "3d" ? MAX_3D : MAX_1D);
  const data = new Float32Array((kind === "3d" ? n * n * n : n) * 3), o = new Float64Array(3);
  const at = (c: 0 | 1 | 2, i: number) => domainMin[c] + ((domainMax[c] - domainMin[c]) * i) / (n - 1);
  if (kind === "1d")
    for (let i = 0; i < n; i++) {
      fn(at(0, i), at(1, i), at(2, i), o);
      data[i * 3] = o[0]!; data[i * 3 + 1] = o[1]!; data[i * 3 + 2] = o[2]!;
    }
  else
    for (let b = 0, p = 0; b < n; b++)
      for (let g = 0; g < n; g++)
        for (let r = 0; r < n; r++, p += 3) {
          fn(at(0, r), at(1, g), at(2, b), o);
          data[p] = o[0]!; data[p + 1] = o[1]!; data[p + 2] = o[2]!;
        }
  return { kind, size: n, data, domainMin: [...domainMin], domainMax: [...domainMax] };
}

const NUM = /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/;
const triple = (parts: string[]): [number, number, number] | null => {
  if (parts.length !== 3 || !parts.every((p) => NUM.test(p))) return null;
  return [Number(parts[0]), Number(parts[1]), Number(parts[2])];
};

/** Parses a .cube file (Adobe/IRIDAS format; also LUT_*_INPUT_RANGE). Never throws. */
export function parseCube(text: string): ParseResult {
  if (typeof text !== "string") return { ok: false, error: "not text" };
  if (text.length > MAX_TEXT) return { ok: false, error: "file too large" };
  let kind: "1d" | "3d" | undefined, size = 0, count = 0, title: string | undefined;
  let dmin: [number, number, number] = [0, 0, 0], dmax: [number, number, number] = [1, 1, 1];
  let data: Float32Array | undefined;
  let lineNo = 0, pos = 0;
  while (pos <= text.length) {
    let end = text.indexOf("\n", pos);
    if (end < 0) end = text.length;
    const raw = text.slice(pos, end);
    pos = end + 1;
    lineNo++;
    const hash = raw.indexOf("#");
    const line = (hash >= 0 ? raw.slice(0, hash) : raw).trim();
    if (!line) { if (end === text.length) break; continue; }
    const c0 = line.charCodeAt(0);
    const isData = (c0 >= 48 && c0 <= 57) || c0 === 45 || c0 === 43 || c0 === 46;
    if (!isData) {
      const sp = line.search(/\s/), key = (sp < 0 ? line : line.slice(0, sp)).toUpperCase(), rest = sp < 0 ? "" : line.slice(sp).trim();
      if (data) return { ok: false, error: `keyword ${key} after data`, line: lineNo };
      if (key === "TITLE") title = rest.replace(/^"|"$/g, "").slice(0, 256);
      else if (key === "LUT_1D_SIZE" || key === "LUT_3D_SIZE") {
        const k = key === "LUT_1D_SIZE" ? "1d" : "3d";
        if (kind && kind !== k) return { ok: false, error: "both 1D and 3D sizes", line: lineNo };
        if (!/^\d+$/.test(rest)) return { ok: false, error: "bad size", line: lineNo };
        size = Number(rest);
        if (size < 2 || size > (k === "3d" ? MAX_3D : MAX_1D)) return { ok: false, error: `size out of range: ${size}`, line: lineNo };
        kind = k;
      } else if (key === "DOMAIN_MIN" || key === "DOMAIN_MAX") {
        const t = triple(rest.split(/\s+/));
        if (!t) return { ok: false, error: `bad ${key}`, line: lineNo };
        if (key === "DOMAIN_MIN") dmin = t; else dmax = t;
      } else if (key === "LUT_1D_INPUT_RANGE" || key === "LUT_3D_INPUT_RANGE") {
        const p = rest.split(/\s+/);
        if (p.length !== 2 || !p.every((x) => NUM.test(x))) return { ok: false, error: `bad ${key}`, line: lineNo };
        dmin = [Number(p[0]), Number(p[0]), Number(p[0])];
        dmax = [Number(p[1]), Number(p[1]), Number(p[1])];
      }
      // Unknown keywords (LUT_IN_VIDEO_RANGE…) are ignored.
      continue;
    }
    if (!kind) return { ok: false, error: "data before LUT size", line: lineNo };
    if (!data) {
      for (let c = 0; c < 3; c++) if (!(dmin[c]! < dmax[c]!)) return { ok: false, error: "DOMAIN_MIN must be below DOMAIN_MAX" };
      data = new Float32Array((kind === "3d" ? size ** 3 : size) * 3);
    }
    const t = triple(line.split(/\s+/));
    if (!t) return { ok: false, error: "bad data line", line: lineNo };
    if (count * 3 >= data.length) return { ok: false, error: "too many data lines", line: lineNo };
    data[count * 3] = t[0]; data[count * 3 + 1] = t[1]; data[count * 3 + 2] = t[2];
    count++;
  }
  if (!kind || !data) return { ok: false, error: "no LUT size or data" };
  if (count * 3 !== data.length) return { ok: false, error: `expected ${data.length / 3} entries, got ${count}` };
  return { ok: true, lut: { kind, size, data, domainMin: dmin, domainMax: dmax, title } };
}

/** Writes a .cube file. */
export function writeCube(lut: Lut, opts: { decimals?: number | undefined; comments?: string[] | undefined } = {}): string {
  const d = clamp(opts.decimals ?? 6, 1, 10), out: string[] = [];
  for (const c of opts.comments ?? []) out.push(`# ${c.replace(/[\r\n]+/g, " ")}`);
  if (lut.title) out.push(`TITLE "${lut.title.replace(/["\r\n]/g, "")}"`);
  out.push(`${lut.kind === "3d" ? "LUT_3D_SIZE" : "LUT_1D_SIZE"} ${lut.size}`);
  out.push(`DOMAIN_MIN ${lut.domainMin.join(" ")}`, `DOMAIN_MAX ${lut.domainMax.join(" ")}`);
  const a = lut.data;
  for (let i = 0; i < a.length; i += 3) out.push(`${a[i]!.toFixed(d)} ${a[i + 1]!.toFixed(d)} ${a[i + 2]!.toFixed(d)}`);
  return out.join("\n") + "\n";
}

/** Color through a LUT. Writes to `out` (index 0..2) and returns it. */
export function applyLut<O extends { [i: number]: number }>(lut: Lut, r: number, g: number, b: number, out: O, interp: LutInterpolation = "tetrahedral"): O {
  const n = lut.size, a = lut.data, mn = lut.domainMin, mx = lut.domainMax, m = n - 1;
  const fr = Math.min(m, Math.max(0, ((r - mn[0]) / (mx[0] - mn[0])) * m));
  const fg = Math.min(m, Math.max(0, ((g - mn[1]) / (mx[1] - mn[1])) * m));
  const fb = Math.min(m, Math.max(0, ((b - mn[2]) / (mx[2] - mn[2])) * m));
  if (lut.kind === "1d") {
    const f = [fr, fg, fb];
    for (let c = 0; c < 3; c++) {
      const x = f[c]!, i = Math.min(m - 1, Math.floor(x)), t = x - i;
      out[c] = a[i * 3 + c]! * (1 - t) + a[(i + 1) * 3 + c]! * t;
    }
    return out;
  }
  const r0 = Math.min(m - 1, Math.floor(fr)), g0 = Math.min(m - 1, Math.floor(fg)), b0 = Math.min(m - 1, Math.floor(fb));
  const x = fr - r0, y = fg - g0, z = fb - b0;
  const s1 = 3, s2 = n * 3, s3 = n * n * 3, p = r0 * s1 + g0 * s2 + b0 * s3;
  if (interp === "trilinear") {
    for (let c = 0; c < 3; c++) {
      const q = p + c;
      const c00 = a[q]! + (a[q + s1]! - a[q]!) * x, c10 = a[q + s2]! + (a[q + s2 + s1]! - a[q + s2]!) * x;
      const c01 = a[q + s3]! + (a[q + s3 + s1]! - a[q + s3]!) * x, c11 = a[q + s3 + s2]! + (a[q + s3 + s2 + s1]! - a[q + s3 + s2]!) * x;
      const c0 = c00 + (c10 - c00) * y, c1 = c01 + (c11 - c01) * y;
      out[c] = c0 + (c1 - c0) * z;
    }
    return out;
  }
  // Tetrahedral: pick one of six tetrahedra by the order of the fractions; walk 000 → … → 111.
  let o1: number, o2: number, w0: number, w1: number, w2: number, w3: number;
  if (x >= y) {
    if (y >= z) { o1 = s1; o2 = s1 + s2; w0 = 1 - x; w1 = x - y; w2 = y - z; w3 = z; }
    else if (x >= z) { o1 = s1; o2 = s1 + s3; w0 = 1 - x; w1 = x - z; w2 = z - y; w3 = y; }
    else { o1 = s3; o2 = s1 + s3; w0 = 1 - z; w1 = z - x; w2 = x - y; w3 = y; }
  } else {
    if (z >= y) { o1 = s3; o2 = s2 + s3; w0 = 1 - z; w1 = z - y; w2 = y - x; w3 = x; }
    else if (z >= x) { o1 = s2; o2 = s2 + s3; w0 = 1 - y; w1 = y - z; w2 = z - x; w3 = x; }
    else { o1 = s2; o2 = s1 + s2; w0 = 1 - y; w1 = y - x; w2 = x - z; w3 = z; }
  }
  const o3 = s1 + s2 + s3;
  for (let c = 0; c < 3; c++) {
    const q = p + c;
    out[c] = w0 * a[q]! + w1 * a[q + o1]! + w2 * a[q + o2]! + w3 * a[q + o3]!;
  }
  return out;
}

/** A 1D LUT resampled as a 3D cube (for the GPU path, which samples 3D textures only). */
export function to3D(lut: Lut, size = 33): Lut {
  if (lut.kind === "3d") return lut;
  return { ...bakeLut((r, g, b, o) => applyLut(lut, r, g, b, o), size, "3d", lut.domainMin, lut.domainMax), title: lut.title };
}

/** Texture data for gl.texImage3D(TEXTURE_3D, 0, RGB16F, size, size, size, 0, RGB, FLOAT, data). RGB16F is filterable. */
export function lutTexture(lut: Lut): { target: "TEXTURE_3D"; internalFormat: "RGB16F"; format: "RGB"; type: "FLOAT"; width: number; height: number; depth: number; data: Float32Array } {
  const l = to3D(lut);
  return { target: "TEXTURE_3D", internalFormat: "RGB16F", format: "RGB", type: "FLOAT", width: l.size, height: l.size, depth: l.size, data: l.data };
}
