// 2D / 2.5D layer transforms (march/video/pro/motion/transform): layer matrices from anchor, position, scale and
// rotation (+ X/Y/orientation for 3D layers), parenting chains with a cycle guard, one- and two-node cameras with zoom
// from FOV, perspective projection of 3D layers to a 2D affine, depth sort, depth of field and Lambert lighting.
//
// Pseudocode (semantic-map vocabulary):
//   READ prop transform|parent|threeD|camera|light
//   DERIVE local matrix (T(position) · R(orientation) · Rx · Ry · Rz · S(scale) · T(−anchor))
//   DERIVE world matrix (parent chain, cycle guard)
//   DERIVE view (camera: one-node or look-at point of interest; default camera keeps z = 0 unscaled)
//   DERIVE projection → 2D affine, depth, blur radius (DOF), light multiplier
//   DERIVE render order (3D runs depth sorted, far first)
import { type Comp, type Layer, isActive, layerById, layerByName, layerTime } from "./comp.ts";
import { valueAt, velocityAt } from "./keys.ts";

export type Mat4 = number[];
/** Canvas order [a, b, c, d, e, f]. */
export type Mat2D = [number, number, number, number, number, number];

// ---- 4x4 column-major -------------------------------------------------------------------------------------------
export const identity = (): Mat4 => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
export const mul = (a: Mat4, b: Mat4): Mat4 => {
  const r = new Array<number>(16);
  for (let c = 0; c < 4; c++)
    for (let i = 0; i < 4; i++)
      r[c * 4 + i] = a[i]! * b[c * 4]! + a[4 + i]! * b[c * 4 + 1]! + a[8 + i]! * b[c * 4 + 2]! + a[12 + i]! * b[c * 4 + 3]!;
  return r;
};
export const translate = (x: number, y: number, z = 0): Mat4 => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
export const scaling = (x: number, y: number, z = 1): Mat4 => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1];
const RAD = Math.PI / 180;
export const rotZ = (deg: number): Mat4 => { const c = Math.cos(deg * RAD), s = Math.sin(deg * RAD); return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; };
export const rotX = (deg: number): Mat4 => { const c = Math.cos(deg * RAD), s = Math.sin(deg * RAD); return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]; };
export const rotY = (deg: number): Mat4 => { const c = Math.cos(deg * RAD), s = Math.sin(deg * RAD); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]; };
export const apply = (m: Mat4, p: readonly number[]): number[] => {
  const x = p[0] ?? 0, y = p[1] ?? 0, z = p[2] ?? 0;
  return [m[0]! * x + m[4]! * y + m[8]! * z + m[12]!, m[1]! * x + m[5]! * y + m[9]! * z + m[13]!, m[2]! * x + m[6]! * y + m[10]! * z + m[14]!];
};
/** General 4x4 inverse (identity when singular). */
export const invert = (m: Mat4): Mat4 => {
  const [a00, a01, a02, a03, a10, a11, a12, a13, a20, a21, a22, a23, a30, a31, a32, a33] = m as [number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number];
  const b00 = a00 * a11 - a01 * a10, b01 = a00 * a12 - a02 * a10, b02 = a00 * a13 - a03 * a10, b03 = a01 * a12 - a02 * a11;
  const b04 = a01 * a13 - a03 * a11, b05 = a02 * a13 - a03 * a12, b06 = a20 * a31 - a21 * a30, b07 = a20 * a32 - a22 * a30;
  const b08 = a20 * a33 - a23 * a30, b09 = a21 * a32 - a22 * a31, b10 = a21 * a33 - a23 * a31, b11 = a22 * a33 - a23 * a32;
  const det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
  if (!det) return identity();
  const d = 1 / det;
  return [
    (a11 * b11 - a12 * b10 + a13 * b09) * d, (a02 * b10 - a01 * b11 - a03 * b09) * d, (a31 * b05 - a32 * b04 + a33 * b03) * d, (a22 * b04 - a21 * b05 - a23 * b03) * d,
    (a12 * b08 - a10 * b11 - a13 * b07) * d, (a00 * b11 - a02 * b08 + a03 * b07) * d, (a32 * b02 - a30 * b05 - a33 * b01) * d, (a20 * b05 - a22 * b02 + a23 * b01) * d,
    (a10 * b10 - a11 * b08 + a13 * b06) * d, (a01 * b08 - a00 * b10 - a03 * b06) * d, (a30 * b04 - a31 * b02 + a33 * b00) * d, (a21 * b02 - a20 * b04 - a23 * b00) * d,
    (a11 * b07 - a10 * b09 - a12 * b06) * d, (a00 * b09 - a01 * b07 + a02 * b06) * d, (a31 * b01 - a30 * b03 - a32 * b00) * d, (a20 * b03 - a21 * b01 + a22 * b00) * d,
  ];
};
/** The 2D part of a 4x4 matrix (drops z). */
export const to2D = (m: Mat4): Mat2D => [m[0]!, m[1]!, m[4]!, m[5]!, m[12]!, m[13]!];
export const mul2D = (a: Mat2D, b: Mat2D): Mat2D => [
  a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3],
  a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5],
];

const v3 = (v: number[] | undefined, d = 0): number[] => [v?.[0] ?? d, v?.[1] ?? d, v?.[2] ?? d];
const norm = (v: number[]): number[] => { const l = Math.hypot(v[0]!, v[1]!, v[2]!) || 1; return [v[0]! / l, v[1]! / l, v[2]! / l]; };
const cross = (a: number[], b: number[]): number[] => [a[1]! * b[2]! - a[2]! * b[1]!, a[2]! * b[0]! - a[0]! * b[2]!, a[0]! * b[1]! - a[1]! * b[0]!];
const dot = (a: number[], b: number[]): number => a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!;
const minus = (a: number[], b: number[]): number[] => [a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!];

/** Expression context of a layer (comp, fps, index, thisLayer, layer(name)). */
export const exprContext = (comp: Comp, layer: Layer): Record<string, unknown> => ({
  comp, fps: comp.fps, index: comp.layers.indexOf(layer) + 1, thisLayer: layer,
  layer: (name: string | number) => typeof name === "number" ? comp.layers[name - 1] : layerByName(comp, name),
});

/** Local matrix of a layer at comp time `t` (cameras and lights are always 3D). */
export const localMatrix = (comp: Comp, l: Layer, t: number): Mat4 => {
  const lt = layerTime(l, t), tr = l.transform, x = exprContext(comp, l);
  const d3 = !!l.threeD || l.kind === "camera" || l.kind === "light";
  const a = v3(valueAt(tr.anchor, lt, x)), p = v3(valueAt(tr.position, lt, x)), s = v3(valueAt(tr.scale, lt, x), 100);
  let rz = valueAt(tr.rotation, lt, x);
  if (tr.autoOrient && "keys" in tr.position) {
    const v = velocityAt(tr.position, lt) as number[];
    if (Math.hypot(v[0] ?? 0, v[1] ?? 0) > 1e-9) rz += Math.atan2(v[1] ?? 0, v[0] ?? 0) / RAD;
  }
  let m = translate(p[0]!, p[1]!, d3 ? p[2]! : 0);
  if (d3) {
    const o = v3(tr.orientation ? valueAt(tr.orientation, lt, x) : undefined);
    m = mul(mul(mul(m, rotX(o[0]!)), rotY(o[1]!)), rotZ(o[2]!));
    if (tr.rotationX) m = mul(m, rotX(valueAt(tr.rotationX, lt, x)));
    if (tr.rotationY) m = mul(m, rotY(valueAt(tr.rotationY, lt, x)));
  }
  m = mul(m, rotZ(rz));
  m = mul(m, scaling(s[0]! / 100, s[1]! / 100, d3 ? s[2]! / 100 : 1));
  return mul(m, translate(-a[0]!, -a[1]!, d3 ? -a[2]! : 0));
};

/** Layer space → comp (world) space: parents first; a cycle or unknown parent ends the chain. */
export const worldMatrix = (comp: Comp, layerId: string, t: number): Mat4 => {
  const chain: Layer[] = [], seen = new Set<string>();
  let cur = layerById(comp, layerId);
  while (cur && !seen.has(cur.id) && chain.length < 64) {
    seen.add(cur.id);
    chain.push(cur);
    cur = cur.parent ? layerById(comp, cur.parent) : undefined;
  }
  let m = identity();
  for (let i = chain.length - 1; i >= 0; i--) m = mul(m, localMatrix(comp, chain[i]!, t));
  return m;
};

// ---- camera -----------------------------------------------------------------------------------------------------
export const DEFAULT_FOV = 39.6;
/** Camera zoom (distance at which 1 unit = 1 pixel) from a horizontal FOV. */
export const zoomFromFov = (fovDeg: number, width: number): number => width / 2 / Math.tan((fovDeg * RAD) / 2);
export const fovFromZoom = (zoom: number, width: number): number => (2 * Math.atan(width / 2 / zoom)) / RAD;

export interface View {
  width: number; height: number; zoom: number;
  /** World → camera space (x right, y down, z forward). */
  view: Mat4;
  position: number[];
  dof: boolean; focus: number; aperture: number; blurLevel: number;
}

const activeCamera = (comp: Comp, t: number): Layer | undefined => {
  const c = comp.camera ? layerById(comp, comp.camera) : undefined;
  return c && isActive(c, t) ? c : comp.layers.find((l) => l.kind === "camera" && isActive(l, t));
};

/** The view at comp time `t` (default: camera at (w/2, h/2, −zoom) looking at the z = 0 plane). */
export const cameraAt = (comp: Comp, t: number): View => {
  const { width, height } = comp;
  const cam = activeCamera(comp, t);
  const props = cam?.camera, lt = cam ? layerTime(cam, t) : t;
  const zoom = props?.zoom ? valueAt(props.zoom, lt) : zoomFromFov(props?.fov ?? DEFAULT_FOV, width);
  let world: Mat4;
  if (!cam) world = translate(width / 2, height / 2, -zoom);
  else {
    world = worldMatrix(comp, cam.id, t);
    if (props?.twoNode) {
      const pos = [world[12]!, world[13]!, world[14]!];
      const poi = v3(props.poi ? valueAt(props.poi, lt) : [width / 2, height / 2, 0]);
      const f = norm(minus(poi, pos));
      let x = cross([0, 1, 0], f);
      if (Math.hypot(x[0]!, x[1]!, x[2]!) < 1e-9) x = [1, 0, 0];
      x = norm(x);
      const y = cross(f, x);
      world = [x[0]!, x[1]!, x[2]!, 0, y[0]!, y[1]!, y[2]!, 0, f[0]!, f[1]!, f[2]!, 0, pos[0]!, pos[1]!, pos[2]!, 1];
    }
  }
  return {
    width, height, zoom, view: invert(world), position: [world[12]!, world[13]!, world[14]!],
    dof: !!props?.dof,
    focus: props?.focusDistance ? valueAt(props.focusDistance, lt) : zoom,
    aperture: props?.aperture ? valueAt(props.aperture, lt) : 25,
    blurLevel: props?.blurLevel ?? 100,
  };
};

/** Perspective projection of a world point: screen x/y, camera depth z, scale (zoom / z); null behind the camera. */
export const project = (v: View, p: readonly number[]): { x: number; y: number; z: number; s: number } | null => {
  const c = apply(v.view, p);
  const z = c[2]!;
  if (z <= 1e-6) return null;
  const s = v.zoom / z;
  return { x: v.width / 2 + c[0]! * s, y: v.height / 2 + c[1]! * s, z, s };
};

/** Depth-of-field blur radius (pixels) at camera depth `z`: grows with the distance from the focus plane. */
export const dofBlur = (v: View, z: number): number =>
  v.dof && z > 0 ? ((v.blurLevel / 100) * v.aperture * Math.abs(z - v.focus)) / z : 0;

export interface Placement {
  /** Layer space → screen, as a 2D affine (3D layers: tangent affine at the anchor). */
  m: Mat2D;
  /** Camera depth of the anchor (0 for 2D layers). */
  z: number;
  visible: boolean;
  blur: number;
}

/** Where a layer lands on screen at comp time `t`. */
export const placeLayer = (comp: Comp, layerId: string, t: number, view?: View): Placement => {
  const l = layerById(comp, layerId);
  const w = worldMatrix(comp, layerId, t);
  if (!l?.threeD) return { m: to2D(w), z: 0, visible: true, blur: 0 };
  const v = view ?? cameraAt(comp, t);
  const a = v3(valueAt(l.transform.anchor, layerTime(l, t)));
  const p0 = project(v, apply(w, a)), px = project(v, apply(w, [a[0]! + 1, a[1]!, a[2]!])), py = project(v, apply(w, [a[0]!, a[1]! + 1, a[2]!]));
  if (!p0 || !px || !py) return { m: [0, 0, 0, 0, 0, 0], z: p0?.z ?? 0, visible: false, blur: 0 };
  const A = px.x - p0.x, B = px.y - p0.y, C = py.x - p0.x, D = py.y - p0.y;
  return {
    m: [A, B, C, D, p0.x - A * a[0]! - C * a[1]!, p0.y - B * a[0]! - D * a[1]!],
    z: p0.z, visible: true, blur: dofBlur(v, p0.z),
  };
};

// ---- lights -----------------------------------------------------------------------------------------------------
/** RGB light multiplier on a 3D layer's plane (Lambert, two-sided); [1,1,1] without lights or for 2D layers. */
export const lightingAt = (comp: Comp, layerId: string, t: number): [number, number, number] => {
  const l = layerById(comp, layerId);
  const lights = comp.layers.filter((x) => x.kind === "light" && x.light && isActive(x, t));
  if (!l?.threeD || l.acceptsLights === false || !lights.length) return [1, 1, 1];
  const w = worldMatrix(comp, layerId, t);
  const P = apply(w, v3(valueAt(l.transform.anchor, layerTime(l, t))));
  const N = norm([w[8]!, w[9]!, w[10]!]);
  const out: [number, number, number] = [0, 0, 0];
  for (const L of lights) {
    const lp = L.light!, lt = layerTime(L, t);
    const I = (lp.intensity ? valueAt(lp.intensity, lt) : 100) / 100;
    const col = lp.color ? valueAt(lp.color, lt) : [1, 1, 1];
    let f = 1;
    if (lp.type !== "ambient") {
      const lw = worldMatrix(comp, L.id, t), pos = [lw[12]!, lw[13]!, lw[14]!];
      const poi = v3(lp.poi ? valueAt(lp.poi, lt) : [comp.width / 2, comp.height / 2, 0]);
      const axis = norm(minus(poi, pos));
      if (lp.type === "parallel") f = Math.abs(dot(N, axis));
      else {
        const toL = minus(pos, P), d = Math.hypot(toL[0]!, toL[1]!, toL[2]!) || 1e-9, Ln = norm(toL);
        f = Math.abs(dot(N, Ln));
        const r = lp.radius ?? 500;
        if (lp.falloff === "smooth") f *= d <= r ? 1 : Math.max(0, 1 - (d - r) / (lp.falloffDistance ?? 500));
        else if (lp.falloff === "inverse-square") f *= Math.min(1, (r / d) ** 2);
        if (lp.type === "spot") {
          const ang = Math.acos(Math.max(-1, Math.min(1, -dot(axis, Ln)))) / RAD;
          const half = (lp.coneAngle ?? 90) / 2, feather = (half * (lp.coneFeather ?? 50)) / 100;
          f *= ang <= half - feather ? 1 : ang >= half ? 0 : (half - ang) / (feather || 1);
        }
      }
    }
    for (let i = 0; i < 3; i++) out[i as 0] += I * f * (col[i] ?? 1);
  }
  return out;
};

/**
 * Layer ids bottom → top for drawing at comp time `t`: active, visual layers (no cameras, lights, nulls);
 * consecutive 3D layers are depth sorted (far first).
 */
export const renderOrder = (comp: Comp, t: number, view?: View): string[] => {
  const v = view ?? cameraAt(comp, t);
  const out: string[] = [];
  let run: { id: string; z: number }[] = [];
  const flush = () => { run.sort((a, b) => b.z - a.z); for (const r of run) out.push(r.id); run = []; };
  for (let i = comp.layers.length - 1; i >= 0; i--) {
    const l = comp.layers[i]!;
    if (!isActive(l, t) || l.kind === "camera" || l.kind === "light" || l.kind === "null") continue;
    if (l.threeD) run.push({ id: l.id, z: placeLayer(comp, l.id, t, v).z });
    else { flush(); out.push(l.id); }
  }
  flush();
  return out;
};
