// Simplified ACES pipeline (march/video/pro/color/aces): display encodings (sRGB, Rec.709 / BT.1886, Display P3) ↔
// linear ↔ ACEScg (AP1) ↔ ACEScct, and an SDR output transform approximation. Matrices are derived at load from
// the primaries (RGB→XYZ, Bradford D65→D60), so every pair is an exact inverse.
//
// Output transform: a documented filmic fit of the ACES RRT + SDR ODT (the widely used rational fit by S. Hill):
//   v = RRT_SAT · ap1;  y = (v·(v + 0.0245786) − 0.000090537) / (v·(0.983729·v + 0.4329510) + 0.238081)
//   display = clamp(AP1→display · ODT_SAT · y, 0, 1), then the display transfer function.
// It is monotone, so `inverseOutput` solves the quadratic for v (exact inverse within the 0..1 range).
//
// Pseudocode:
//   DERIVE matrices (primaries → XYZ, Bradford adaptation, inverses)
//   DERIVE linear from display (sRGB piecewise | gamma 2.4 | P3 = sRGB curve)
//   DERIVE ACEScg / ACEScct (log encode with linear toe)
//   DERIVE display from working (RRT+ODT fit, clamp, encode)
//   EMIT to/from functions and GLSL snippets

export type Mat3 = readonly [number, number, number, number, number, number, number, number, number];
export type Vec3 = [number, number, number];

export const mul = (a: Mat3, b: Mat3): Mat3 => {
  const o = new Array<number>(9);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o[i * 3 + j] = a[i * 3]! * b[j]! + a[i * 3 + 1]! * b[3 + j]! + a[i * 3 + 2]! * b[6 + j]!;
  return o as unknown as Mat3;
};
export const inverse = (m: Mat3): Mat3 => {
  const [a, b, c, d, e, f, g, h, i] = m;
  const A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g, det = a * A + b * B + c * C;
  return [A / det, -(b * i - c * h) / det, (b * f - c * e) / det, B / det, (a * i - c * g) / det, -(a * f - c * d) / det, C / det, -(a * h - b * g) / det, (a * e - b * d) / det];
};
/** m · (r, g, b) into out. */
export const apply = <O extends { [i: number]: number }>(m: Mat3, r: number, g: number, b: number, out: O): O => {
  out[0] = m[0] * r + m[1] * g + m[2] * b;
  out[1] = m[3] * r + m[4] * g + m[5] * b;
  out[2] = m[6] * r + m[7] * g + m[8] * b;
  return out;
};

/** RGB → XYZ from xy primaries and white. */
function rgbToXyz(rx: number, ry: number, gx: number, gy: number, bx: number, by: number, wx: number, wy: number): Mat3 {
  const col = (x: number, y: number) => [x / y, 1, (1 - x - y) / y] as const;
  const R = col(rx, ry), G = col(gx, gy), B = col(bx, by), W = col(wx, wy);
  const P: Mat3 = [R[0], G[0], B[0], R[1], G[1], B[1], R[2], G[2], B[2]];
  const s = apply(inverse(P), W[0], W[1], W[2], [0, 0, 0] as Vec3);
  return [P[0] * s[0], P[1] * s[1], P[2] * s[2], P[3] * s[0], P[4] * s[1], P[5] * s[2], P[6] * s[0], P[7] * s[1], P[8] * s[2]];
}
const D65 = [0.3127, 0.329] as const, D60 = [0.32168, 0.33767] as const;
const xyz = (w: readonly [number, number]) => [w[0] / w[1], 1, (1 - w[0] - w[1]) / w[1]] as const;
const BRADFORD: Mat3 = [0.8951, 0.2664, -0.1614, -0.7502, 1.7135, 0.0367, 0.0389, -0.0685, 1.0296];
function adapt(from: readonly [number, number], to: readonly [number, number]): Mat3 {
  const s = apply(BRADFORD, ...xyz(from), [0, 0, 0] as Vec3), d = apply(BRADFORD, ...xyz(to), [0, 0, 0] as Vec3);
  return mul(inverse(BRADFORD), mul([d[0] / s[0], 0, 0, 0, d[1] / s[1], 0, 0, 0, d[2] / s[2]], BRADFORD));
}

export const REC709_TO_XYZ = rgbToXyz(0.64, 0.33, 0.3, 0.6, 0.15, 0.06, ...D65);
export const P3_TO_XYZ = rgbToXyz(0.68, 0.32, 0.265, 0.69, 0.15, 0.06, ...D65);
export const AP1_TO_XYZ = rgbToXyz(0.713, 0.293, 0.165, 0.83, 0.128, 0.044, ...D60);
const D65_TO_D60 = adapt(D65, D60);
export const REC709_TO_AP1 = mul(inverse(AP1_TO_XYZ), mul(D65_TO_D60, REC709_TO_XYZ));
export const AP1_TO_REC709 = inverse(REC709_TO_AP1);
export const P3_TO_AP1 = mul(inverse(AP1_TO_XYZ), mul(D65_TO_D60, P3_TO_XYZ));
export const AP1_TO_P3 = inverse(P3_TO_AP1);

/** ACES RRT and ODT saturation matrices (AP1, luminance weights 0.2722287, 0.6740818, 0.0536895). */
const satMat = (s: number): Mat3 => {
  const r = 0.2722287168 * (1 - s), g = 0.6740817658 * (1 - s), b = 0.0536895174 * (1 - s);
  return [r + s, g, b, r, g + s, b, r, g, b + s];
};
export const RRT_SAT = satMat(0.96);
export const ODT_SAT = satMat(0.93);

// Transfer functions (per channel).
export const srgbDecode = (v: number): number => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
export const srgbEncode = (v: number): number => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
/** Rec.709 display (BT.1886, gamma 2.4), as the ACES Rec.709 ODT uses. */
export const bt1886Decode = (v: number): number => Math.max(0, v) ** 2.4;
export const bt1886Encode = (v: number): number => Math.max(0, v) ** (1 / 2.4);

const CCT_A = 10.5402377416545, CCT_B = 0.0729055341958355;
export const acescctEncode = (v: number): number => (v <= 0.0078125 ? CCT_A * v + CCT_B : (Math.log2(v) + 9.72) / 17.52);
export const acescctDecode = (v: number): number =>
  v <= 0.155251141552511 ? (v - CCT_B) / CCT_A : Math.min(65504, 2 ** (v * 17.52 - 9.72));

/** The RRT+ODT rational fit (scalar). */
export const filmic = (v: number): number => (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.432951) + 0.238081);
/** Inverse of `filmic` for y in [0, 1] (the fit tops out at 1/0.983729). */
export const filmicInverse = (y: number): number => {
  const yc = Math.min(1, Math.max(0, y));
  const A = yc * 0.983729 - 1, B = yc * 0.432951 - 0.0245786, C = yc * 0.238081 + 0.000090537;
  return (-B - Math.sqrt(Math.max(0, B * B - 4 * A * C))) / (2 * A);
};

export type Display = "srgb" | "rec709" | "p3";
export type Input = Display | "linear-srgb" | "acescg" | "acescct";
export type Working = "acescct" | "linear";

const DISPLAY: Record<Display, { dec: (v: number) => number; enc: (v: number) => number; toAp1: Mat3; fromAp1: Mat3 }> = {
  srgb: { dec: srgbDecode, enc: srgbEncode, toAp1: REC709_TO_AP1, fromAp1: AP1_TO_REC709 },
  rec709: { dec: bt1886Decode, enc: bt1886Encode, toAp1: REC709_TO_AP1, fromAp1: AP1_TO_REC709 },
  p3: { dec: srgbDecode, enc: srgbEncode, toAp1: P3_TO_AP1, fromAp1: AP1_TO_P3 },
};

/** sRGB-encoded → ACEScg linear. */
export const srgbToAcescg = (r: number, g: number, b: number): Vec3 => apply(REC709_TO_AP1, srgbDecode(r), srgbDecode(g), srgbDecode(b), [0, 0, 0]);
/** ACEScg linear → sRGB-encoded (no tone mapping). */
export const acescgToSrgb = (r: number, g: number, b: number): Vec3 => {
  const o = apply(AP1_TO_REC709, r, g, b, [0, 0, 0] as Vec3);
  return [srgbEncode(o[0]), srgbEncode(o[1]), srgbEncode(o[2])];
};

export interface PipelineOptions {
  input: Input;
  working: Working;
  output: Display;
  /** Apply the RRT+ODT fit on the way out (default true); false = matrices + transfer only. */
  tonemap?: boolean | undefined;
  /** For display inputs: undo the output transform on the way in, so input === output round-trips (default false). */
  invertInput?: boolean | undefined;
}

export interface Pipeline {
  /** Input encoding → working space. Writes `out`. */
  toWorking: (r: number, g: number, b: number, out: Float64Array | number[]) => void;
  /** Working space → display encoding. Writes `out`. */
  fromWorking: (r: number, g: number, b: number, out: Float64Array | number[]) => void;
  /** GLSL ES 3.0 functions `vec3 aces_toWorking(vec3)` and `vec3 aces_fromWorking(vec3)`. */
  glsl: string;
}

const f = (n: number) => (Number.isInteger(n) ? n.toFixed(1) : String(n));
/** GLSL mat3 literal (column-major) for a row-major Mat3. */
export const glslMat3 = (m: Mat3): string => `mat3(${[m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]].map(f).join(", ")})`;

/** Builds the input → working → output functions and their GLSL twin. */
export function pipeline(o: PipelineOptions): Pipeline {
  const tonemap = o.tonemap !== false, out = DISPLAY[o.output], cct = o.working === "acescct";
  const outM = tonemap ? mul(out.fromAp1, ODT_SAT) : out.fromAp1, rrtInv = inverse(RRT_SAT);
  const t = [0, 0, 0];
  const toAp1 = (r: number, g: number, b: number, w: Float64Array | number[]) => {
    const i = o.input;
    if (i === "acescg") { w[0] = r; w[1] = g; w[2] = b; return; }
    if (i === "acescct") { w[0] = acescctDecode(r); w[1] = acescctDecode(g); w[2] = acescctDecode(b); return; }
    if (i === "linear-srgb") { apply(REC709_TO_AP1, r, g, b, w); return; }
    const d = DISPLAY[i];
    if (o.invertInput && tonemap) {
      apply(inverse(mul(d.fromAp1, ODT_SAT)), d.dec(r), d.dec(g), d.dec(b), t);
      apply(rrtInv, filmicInverse(t[0]!), filmicInverse(t[1]!), filmicInverse(t[2]!), w);
    } else apply(d.toAp1, d.dec(r), d.dec(g), d.dec(b), w);
  };
  const toWorking: Pipeline["toWorking"] = (r, g, b, w) => {
    toAp1(r, g, b, w);
    if (cct) { w[0] = acescctEncode(w[0]!); w[1] = acescctEncode(w[1]!); w[2] = acescctEncode(w[2]!); }
  };
  const fromWorking: Pipeline["fromWorking"] = (r, g, b, w) => {
    if (cct) { r = acescctDecode(r); g = acescctDecode(g); b = acescctDecode(b); }
    if (tonemap) { apply(RRT_SAT, r, g, b, t); r = filmic(t[0]!); g = filmic(t[1]!); b = filmic(t[2]!); }
    apply(outM, r, g, b, w);
    for (let c = 0; c < 3; c++) w[c] = out.enc(Math.min(1, Math.max(0, w[c]!)));
  };
  const glslDec = (d: Display) => (d === "rec709" ? "pow(max(c, 0.0), vec3(2.4))" : "mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c))");
  const glslEnc = (d: Display) => (d === "rec709" ? "pow(c, vec3(1.0 / 2.4))" : "mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c))");
  const i = o.input;
  let inBody: string;
  if (i === "acescg") inBody = "";
  else if (i === "acescct") inBody = "c = aces_cctDecode(c);";
  else if (i === "linear-srgb") inBody = `c = ${glslMat3(REC709_TO_AP1)} * c;`;
  else if (o.invertInput && tonemap)
    inBody = `c = ${glslDec(i)}; c = ${glslMat3(inverse(mul(DISPLAY[i].fromAp1, ODT_SAT)))} * c; c = ${glslMat3(rrtInv)} * vec3(aces_filmicInv(c.r), aces_filmicInv(c.g), aces_filmicInv(c.b));`;
  else inBody = `c = ${glslDec(i)}; c = ${glslMat3(DISPLAY[i].toAp1)} * c;`;
  const glsl = `
vec3 aces_cctEncode(vec3 v) { return mix(${CCT_A} * v + ${CCT_B}, (log2(max(v, 1e-10)) + 9.72) / 17.52, step(0.0078125 + 1e-9, v)); }
vec3 aces_cctDecode(vec3 v) { return mix((v - ${CCT_B}) / ${CCT_A}, min(exp2(v * 17.52 - 9.72), 65504.0), step(0.155251141552511 + 1e-9, v)); }
vec3 aces_filmic(vec3 v) { return (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.432951) + 0.238081); }
float aces_filmicInv(float y) {
  y = clamp(y, 0.0, 1.0);
  float A = y * 0.983729 - 1.0, B = y * 0.432951 - 0.0245786, C = y * 0.238081 + 0.000090537;
  return (-B - sqrt(max(0.0, B * B - 4.0 * A * C))) / (2.0 * A);
}
vec3 aces_toWorking(vec3 c) { ${inBody}${cct ? " c = aces_cctEncode(c);" : ""} return c; }
vec3 aces_fromWorking(vec3 c) {${cct ? " c = aces_cctDecode(c);" : ""}${tonemap ? ` c = aces_filmic(${glslMat3(RRT_SAT)} * c);` : ""}
  c = clamp(${glslMat3(outM)} * c, 0.0, 1.0);
  return ${glslEnc(o.output)};
}
`;
  return { toWorking, fromWorking, glsl };
}
