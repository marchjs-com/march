// Motion-graphics composition model (march/video/pro/motion/comp): a comp is a stack of layers (index 0 = top), each
// with a transform, opacity, blend mode, optional parent, 3D switch, masks, effects and a track matte. Every
// animatable value is a Prop: a static value or keyframes, optionally driven by an expression.
//
// Pseudocode (semantic-map vocabulary):
//   READ prop comp|layer
//   DERIVE layer time (comp time − startOffset; keys live in layer time)
//   DERIVE active (enabled AND in ≤ t < out)
//   EMIT new comp (pure; plain JSON data)
import type { EffectRef } from "../model.ts";

export type { EffectRef };
/** RGBA, each 0..1. */
export type Color = number[];
export type PropValue = number | number[] | string;

/** Temporal ease of one side of a key: speed in units per second, influence 0..1 of the segment. */
export interface Ease { speed: number; influence: number }
export type Interp = "linear" | "bezier" | "hold";

export interface Key<T> {
  /** Layer time. */
  t: number;
  v: T;
  /** Interpolation on both sides (default linear); `in` / `out` override one side. */
  interp?: Interp | undefined;
  in?: Interp | undefined;
  out?: Interp | undefined;
  easeIn?: Ease | undefined;
  easeOut?: Ease | undefined;
  /** Spatial tangents (position-like props), relative to the key value. */
  inTan?: number[] | undefined;
  outTan?: number[] | undefined;
}

export type LoopType = "cycle" | "pingpong" | "offset" | "continue";
export interface Loop { type: LoopType; /** Keys taken into the loop (0 = all). */ count?: number | undefined }

export type Prop<T> =
  | { value: T; expr?: string | undefined }
  | { keys: Key<T>[]; expr?: string | undefined; loopIn?: Loop | undefined; loopOut?: Loop | undefined };

export type LayerKind = "solid" | "image" | "video" | "text" | "shape" | "null" | "camera" | "light" | "comp" | "adjustment";
export type BlendMode =
  | "normal" | "multiply" | "screen" | "overlay" | "darken" | "lighten" | "color-dodge" | "color-burn" | "hard-light"
  | "soft-light" | "difference" | "exclusion" | "hue" | "saturation" | "color" | "luminosity" | "add";

export interface Transform {
  anchor: Prop<number[]>;
  position: Prop<number[]>;
  /** Percent per axis. */
  scale: Prop<number[]>;
  /** Degrees around z. */
  rotation: Prop<number>;
  rotationX?: Prop<number> | undefined;
  rotationY?: Prop<number> | undefined;
  /** Degrees [x, y, z] (3D layers). */
  orientation?: Prop<number[]> | undefined;
  /** Rotates the layer along its motion path. */
  autoOrient?: boolean | undefined;
}

/** A path made of vertices with relative in/out tangents (closed or open). */
export interface PathData { v: number[][]; i?: number[][] | undefined; o?: number[][] | undefined; closed?: boolean | undefined }

export interface Mask {
  path: PathData;
  mode?: "add" | "subtract" | "intersect" | "none" | undefined;
  inverted?: boolean | undefined;
}

export interface TrackMatte { layer: string; mode: "alpha" | "alpha-inverted" | "luma" | "luma-inverted" }

export interface CameraProps {
  zoom?: Prop<number> | undefined;
  /** Horizontal field of view in degrees (used when zoom is unset; default 39.6). */
  fov?: number | undefined;
  twoNode?: boolean | undefined;
  /** Point of interest (two-node cameras, spot and parallel lights). */
  poi?: Prop<number[]> | undefined;
  dof?: boolean | undefined;
  focusDistance?: Prop<number> | undefined;
  /** Aperture in pixels. */
  aperture?: Prop<number> | undefined;
  /** Percent (default 100). */
  blurLevel?: number | undefined;
}

export interface LightProps {
  type: "point" | "spot" | "ambient" | "parallel";
  /** Percent (default 100). */
  intensity?: Prop<number> | undefined;
  color?: Prop<Color> | undefined;
  poi?: Prop<number[]> | undefined;
  /** Spot cone in degrees (default 90) and feather in percent (default 50). */
  coneAngle?: number | undefined;
  coneFeather?: number | undefined;
  falloff?: "none" | "smooth" | "inverse-square" | undefined;
  radius?: number | undefined;
  falloffDistance?: number | undefined;
}

export interface Layer {
  id: string;
  name: string;
  kind: LayerKind;
  parent?: string | undefined;
  /** Comp time range the layer is visible in: [in, out). */
  in: number;
  out: number;
  /** Comp time where layer time 0 is. */
  startOffset: number;
  enabled: boolean;
  solo?: boolean | undefined;
  locked?: boolean | undefined;
  threeD?: boolean | undefined;
  acceptsLights?: boolean | undefined;
  blend?: BlendMode | undefined;
  /** Percent. */
  opacity: Prop<number>;
  transform: Transform;
  /** Asset id (image, video, precomp) resolved by the renderer's assets hook. */
  source?: string | undefined;
  solid?: { color: Prop<Color>; width?: number | undefined; height?: number | undefined } | undefined;
  text?: import("./text.ts").TextDoc | undefined;
  shapes?: import("./shapes.ts").ShapeItem[] | undefined;
  masks?: Mask[] | undefined;
  effects?: EffectRef[] | undefined;
  trackMatte?: TrackMatte | undefined;
  camera?: CameraProps | undefined;
  light?: LightProps | undefined;
}

export interface CompMarker { t: number; name?: string | undefined; duration?: number | undefined }

export interface Comp {
  id: string;
  name: string;
  width: number;
  height: number;
  fps: number;
  duration: number;
  background?: Color | undefined;
  /** Layers, index 0 on top. */
  layers: Layer[];
  /** Active camera layer id (else the topmost active camera layer). */
  camera?: string | undefined;
  markers?: CompMarker[] | undefined;
}

/** A static prop. */
export const stat = <T>(value: T): Prop<T> => ({ value });

export const isKeyed = <T>(p: Prop<T>): p is Extract<Prop<T>, { keys: Key<T>[] }> => "keys" in p;

/** Layer time of comp time `t`. */
export const layerTime = (l: Layer, t: number): number => t - l.startOffset;

/** Enabled and inside [in, out). */
export const isActive = (l: Layer, t: number): boolean => l.enabled && t >= l.in && t < l.out;

export const layerById = (c: Comp, id: string): Layer | undefined => c.layers.find((l) => l.id === id);
export const layerByName = (c: Comp, name: string): Layer | undefined => c.layers.find((l) => l.name === name);

/** A layer with defaults filled in (full comp duration, identity transform). */
export const newLayer = (id: string, kind: LayerKind, rest: Partial<Layer> = {}, duration = 10): Layer => ({
  id, name: rest.name ?? id, kind, in: 0, out: duration, startOffset: 0, enabled: true, opacity: stat(100),
  ...rest,
  transform: {
    anchor: stat([0, 0, 0]), position: stat([0, 0, 0]), scale: stat([100, 100, 100]), rotation: stat(0),
    ...rest.transform,
  },
});

/** Replaces one layer (immutable). */
export const withLayer = (c: Comp, l: Layer): Comp => ({ ...c, layers: c.layers.map((x) => (x.id === l.id ? l : x)) });
