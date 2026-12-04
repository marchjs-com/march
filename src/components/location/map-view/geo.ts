// Geo helpers of MapView (march/location): Web Mercator projection, bounds, fitting, distances and tile maths.
// Every map-based component (PlacePicker, EventMap, VenueCard, FloorPlan …) uses these, so a point means the same
// pixel everywhere. Coordinates are [lng, lat] (GeoJSON order) or { lng, lat }.
//   project([27.14, 38.42], 12)          → world pixels at zoom 12 (tile size 256)
//   unproject([x, y], 12)                → [lng, lat]
//   fitBounds(boundsOf(points), { width: 600, height: 400 }, { padding: 32 }) → { center, zoom }
//   distance([27.14, 38.42], [28.97, 41.01]) → metres (great circle)
import { distance as haversine } from "../../../managers/location/index.ts";
import { clamp } from "../../../core/util.ts";

/** A point as [lng, lat] (GeoJSON order). */
export type LngLat = [lng: number, lat: number];
/** A point as [lng, lat] or { lng, lat } (the LocationManager's GeoPoint). */
export type LngLatLike = LngLat | readonly [number, number] | { readonly lng: number; readonly lat: number };
/** A box: [south-west, north-east]. */
export type Bounds = [sw: LngLat, ne: LngLat];

/** Default tile size in px. */
export const TILE_SIZE = 256;
/** The Web Mercator latitude limit (the world is a square). */
export const MAX_LAT = 85.0511287798;

const RAD = Math.PI / 180;


/** Any point as [lng, lat]. */
export function toLngLat(p: LngLatLike): LngLat {
  return Array.isArray(p) ? [Number(p[0]), Number(p[1])] : [(p as { lng: number }).lng, (p as { lat: number }).lat];
}

/** Web Mercator position of a point in the unit square: x 0…1 west → east, y 0…1 north → south. */
export function mercator(p: LngLatLike): [number, number] {
  const [lng, lat] = toLngLat(p);
  const s = Math.sin(clamp(lat, -MAX_LAT, MAX_LAT) * RAD);
  return [lng / 360 + 0.5, 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)];
}

/** The point at a unit-square position (inverse of mercator). */
export function unmercator(x: number, y: number): LngLat {
  return [(x - 0.5) * 360, 90 - (360 / Math.PI) * Math.atan(Math.exp((y - 0.5) * 2 * Math.PI))];
}

/** Width (and height) of the whole world in px at a zoom. */
export const worldSize = (zoom: number, tileSize = TILE_SIZE): number => tileSize * 2 ** zoom;

/** World pixel position of a point at a zoom (0,0 is the north-west corner of the world). */
export function project(p: LngLatLike, zoom: number, tileSize = TILE_SIZE): [number, number] {
  const [x, y] = mercator(p), w = worldSize(zoom, tileSize);
  return [x * w, y * w];
}

/** The point at a world pixel position (inverse of project). */
export function unproject(pt: readonly [number, number], zoom: number, tileSize = TILE_SIZE): LngLat {
  const w = worldSize(zoom, tileSize);
  return unmercator(pt[0] / w, pt[1] / w);
}

/** The box around some points (null for none). */
export function boundsOf(points: readonly LngLatLike[]): Bounds | null {
  if (!points.length) return null;
  let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity;
  for (const p of points) { const [lng, lat] = toLngLat(p); w = Math.min(w, lng); e = Math.max(e, lng); s = Math.min(s, lat); n = Math.max(n, lat); }
  return [[w, s], [e, n]];
}

/** Options of fitBounds. */
export interface FitOptions {
  /** Space kept free around the box, px (default 32). */
  padding?: number | undefined;
  minZoom?: number | undefined;
  maxZoom?: number | undefined;
  tileSize?: number | undefined;
}
/** Center and zoom that show a box (or some points) inside a view of this size. */
export function fitBounds(box: Bounds | readonly LngLatLike[], size: { width: number; height: number }, o: FitOptions = {}): { center: LngLat; zoom: number } {
  const b = isBounds(box) ? box : boundsOf(box as readonly LngLatLike[]);
  if (!b) return { center: [0, 0], zoom: o.minZoom ?? 0 };
  const [x0, y1] = mercator(b[0]), [x1, y0] = mercator(b[1]);
  const pad = o.padding ?? 32, ts = o.tileSize ?? TILE_SIZE;
  const w = Math.max(1, size.width - pad * 2), h = Math.max(1, size.height - pad * 2);
  const dx = Math.max(x1 - x0, 1e-9), dy = Math.max(y1 - y0, 1e-9);
  const zoom = clamp(Math.log2(Math.min(w / (dx * ts), h / (dy * ts))), o.minZoom ?? 0, o.maxZoom ?? 22);
  return { center: unmercator((x0 + x1) / 2, (y0 + y1) / 2), zoom };
}
const isBounds = (b: unknown): b is Bounds => Array.isArray(b) && b.length === 2 && Array.isArray(b[0]) && Array.isArray(b[1]) && typeof b[0][0] === "number" && b[0].length === 2 && !Array.isArray(b[0][0]);

/** Great-circle distance in metres (the LocationManager's haversine). */
export function distance(a: LngLatLike, b: LngLatLike): number {
  const [lng1, lat1] = toLngLat(a), [lng2, lat2] = toLngLat(b);
  return haversine({ lng: lng1, lat: lat1 }, { lng: lng2, lat: lat2 });
}

/** Metres one screen pixel covers at a latitude and zoom. */
export const metersPerPixel = (lat: number, zoom: number, tileSize = TILE_SIZE): number => (Math.cos(lat * RAD) * 2 * Math.PI * 6_378_137) / worldSize(zoom, tileSize);

/** The point `meters` away from `from` toward `bearing` (degrees from north). */
export function destination(from: LngLatLike, meters: number, bearing: number): LngLat {
  const [lng, lat] = toLngLat(from), d = meters / 6_371_008.8, br = bearing * RAD, la = lat * RAD;
  const la2 = Math.asin(Math.sin(la) * Math.cos(d) + Math.cos(la) * Math.sin(d) * Math.cos(br));
  const lo2 = lng * RAD + Math.atan2(Math.sin(br) * Math.sin(d) * Math.cos(la), Math.cos(d) - Math.sin(la) * Math.sin(la2));
  return [lo2 / RAD, la2 / RAD];
}

/** A circle on the ground as a ring of points (closed: the last point repeats the first). */
export function circle(center: LngLatLike, meters: number, steps = 64): LngLat[] {
  const out: LngLat[] = [];
  for (let i = 0; i <= steps; i++) out.push(destination(center, meters, (i / steps) * 360));
  return out;
}

/** The box a tile covers. */
export function tileBounds(z: number, x: number, y: number): Bounds {
  const n = 2 ** z, [w, nn] = unmercator(x / n, y / n), [e, s] = unmercator((x + 1) / n, (y + 1) / n);
  return [[w, s], [e, nn]];
}

/** A tile address from a template: {z} {x} {y}, {s} a subdomain, {r} "@2x" on dense screens. */
export function tileUrl(template: string, z: number, x: number, y: number, subdomains: readonly string[] = ["a", "b", "c"]): string {
  const s = subdomains.length ? subdomains[Math.abs(x + y) % subdomains.length]! : "";
  const r = (globalThis.devicePixelRatio ?? 1) > 1 ? "@2x" : "";
  return template.replace(/\{z\}/g, String(z)).replace(/\{x\}/g, String(x)).replace(/\{y\}/g, String(y)).replace(/\{s\}/g, s).replace(/\{r\}/g, r);
}

/** Length of a line on the ground in metres. */
export function lineLength(path: readonly LngLatLike[]): number {
  let m = 0;
  for (let i = 1; i < path.length; i++) m += distance(path[i - 1]!, path[i]!);
  return m;
}
