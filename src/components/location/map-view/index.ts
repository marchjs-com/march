// MapView (march/location): the base slippy map other location components build on. Folder:
// src/components/location/map-view/ (geo.ts: projection and geo maths, cluster.ts, heat.ts).
//   <MapView bind:center={$c} bind:zoom={$z} tiles="https://tiles.example/{z}/{x}/{y}.png" attribution="© …"
//     markers={places} cluster onMarkerSelect={(m) => open(m)} api={(m) => map = m} />   map.flyTo([27.14, 38.42], 13)
// Web Mercator, [lng, lat] points. Tiles are a hook (a URL template, a function, or renderTile drawing on a canvas);
// without them a neutral grid in theme colours. Layers: markers (buttons, roving focus), clusters, heat, routes, shapes,
// draw tools. Drag with inertia, wheel / pinch / double-click zoom at the pointer, keys, zoom / locate / home buttons.
// Every movement runs on the motion engine and follows the `motion` prop.
import "./map-view.css";
import { signal, computed, effect, untrack, batch, onCleanup, createRoot, getOwner, read, type Signal } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { cx, uid, val, clamp, lerp, setStyle, on, later, type ClassProp } from "../../../core/util.ts";
import { glyph } from "../../../ui/util.ts";
import { hasPart as has } from "../../../ui/parts.ts";
import { isActivateKey } from "../../../ui/behave.ts";
import { observeSize } from "../../../ui/observe.ts";
import { roving } from "../../../ui/focus.ts";
import { formatCount } from "../../../ui/format.ts";
import { IconButton } from "../../../ui/button.ts";
import { pointerDrag } from "../../../behaviors/drag/index.ts";
import { play, type PlayFrames, type Played } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { animateValue, onFrame, nextFrame, type Playback } from "../../../motion/engine/index.ts";
import { announce } from "../../../managers/announcer/index.ts";
import { locator } from "../../../managers/location/index.ts";
import { colorAttr, tokenColor, type ColorToken } from "../../../theme/colors.ts";
import { plus } from "../../../icons/glyphs/plus.ts";
import { minus } from "../../../icons/glyphs/minus.ts";
import { target as locateIcon } from "../../../icons/glyphs/target.ts";
import { home as homeIcon } from "../../../icons/glyphs/home.ts";
import { mercator, unmercator, toLngLat, fitBounds as fit, distance, metersPerPixel, tileUrl, tileBounds, TILE_SIZE, type LngLat, type LngLatLike, type Bounds } from "./geo.ts";
import { clusterPoints, type Cluster } from "./cluster.ts";
import { drawHeat, heatRamp, parseRgb, type Rgb } from "./heat.ts";
import tr from "./tr.ts";

messages("tr", tr);

export * from "./geo.ts";
export { clusterPoints, type Cluster, type ClusterPoint } from "./cluster.ts";
export { drawHeat, heatRamp, parseRgb, type Rgb, type HeatPx } from "./heat.ts";

/** A place on the map: a button with a name. */
export interface MapMarker {
  id: string | number;
  lng: number;
  lat: number;
  /** Accessible name; shown as a tag on hover, focus and selection. */
  label: string;
  /** Theme colour token of the pin. */
  color?: ColorToken | undefined;
  /** Drawn selected (also when the map's `selected` is this id). */
  selected?: boolean | undefined;
  /** Own content instead of the pin. */
  render?: ((m: MapMarker) => unknown) | undefined;
  /** Weight in the heat layer when `heat` uses the markers (default 1). */
  weight?: number | undefined;
  /** Anything of yours (passed back in onMarkerSelect). */
  data?: unknown;
}
/** A group of markers shown as one bubble. */
export interface MapCluster { key: string; center: LngLat; count: number; markers: MapMarker[] }
export interface ClusterOptions {
  /** Screen px within which markers join (default 52). */
  radius?: number | undefined;
  /** Above this zoom nothing is clustered (default 15). */
  maxZoom?: number | undefined;
  /** Own bubble content. */
  render?: ((c: MapCluster) => unknown) | undefined;
  /** Theme colour token of the bubbles. */
  color?: ColorToken | undefined;
}
export interface HeatPoint { lng: number; lat: number; weight?: number | undefined }
export interface HeatLayer {
  /** The points (default: the markers, by their weight). */
  points?: readonly (HeatPoint | LngLat)[] | undefined;
  /** Radius of a point in px (default 28). */
  radius?: number | undefined;
  /** The weight that counts as full heat (default 4). */
  max?: number | undefined;
  /** Colour ramp, cold → hot, theme tokens (default brand blue, green, gold, orange). */
  ramp?: readonly ColorToken[] | undefined;
  /** 0–1 (default 0.85). */
  opacity?: number | undefined;
}
export interface MapRoute {
  id: string | number;
  path: readonly LngLatLike[];
  color?: ColorToken | undefined;
  /** Line width in px (default 4). */
  width?: number | undefined;
  /** Dashes: true (default pattern) or a dash list in px. */
  dash?: boolean | readonly number[] | undefined;
  /** What it is (read with the map's layers). */
  label?: string | undefined;
  /** A dot travelling along the route; `duration` ms per run (default 6000). */
  moving?: boolean | { duration?: number | undefined } | undefined;
}
interface ShapeBase { id?: string | number | undefined; color?: ColorToken | undefined; fill?: boolean | undefined; dash?: boolean | readonly number[] | undefined; width?: number | undefined; label?: string | undefined }
export type MapShape =
  | (ShapeBase & { type: "polygon"; path: readonly LngLatLike[] })
  | (ShapeBase & { type: "line"; path: readonly LngLatLike[] })
  | (ShapeBase & { type: "circle"; center: LngLatLike; /** metres */ radius: number });
export type DrawTool = "marker" | "line" | "polygon" | "circle";
/** What a draw tool makes: a GeoJSON Feature (a circle is a Point with `properties.radius` in metres). */
export interface DrawFeature {
  type: "Feature";
  geometry: { type: "Point"; coordinates: LngLat } | { type: "LineString"; coordinates: LngLat[] } | { type: "Polygon"; coordinates: LngLat[][] };
  properties: { tool: DrawTool; radius?: number };
}
/** What renderTile gets: the tile's address and a projection into its own pixels. */
export interface TileInfo {
  z: number;
  x: number;
  y: number;
  /** Tile size in CSS px (the canvas is already scaled for the screen's pixel density). */
  size: number;
  /** A point → [x, y] px inside this tile. */
  project: (p: LngLatLike) => [number, number];
  bounds: Bounds;
  /** A theme token ("surface-2", "brand-blue", "text") as a colour the canvas understands. */
  color: (token: string) => string;
}
export interface MapViewState { center: LngLat; zoom: number; bounds: Bounds }
export interface MapMotion {
  /** Tiles fade in. */ tiles?: boolean | undefined;
  /** Markers drop in and pop out. */ markers?: boolean | undefined;
  /** Clusters split and merge. */ clusters?: boolean | undefined;
  /** Routes draw themselves; moving dots run. */ routes?: boolean | undefined;
  /** flyTo / fitBounds / zoom buttons glide. */ fly?: boolean | undefined;
  /** A flung drag glides on. */ inertia?: boolean | undefined;
  /** The heat layer fades. */ heat?: boolean | undefined;
  /** A marker's entrance keyframes instead of the drop. */ markerIn?: PlayFrames | undefined;
}
export interface FlyOptions { duration?: number | undefined; padding?: number | undefined; maxZoom?: number | undefined }
/** The map's controller (the `api` prop). */
export interface MapViewApi {
  flyTo(center: LngLatLike, zoom?: number, o?: FlyOptions): Promise<void>;
  /** Show a box or some points (animated). */
  fitBounds(box: Bounds | readonly LngLatLike[], o?: FlyOptions): Promise<void>;
  /** Move at once. */
  jumpTo(center: LngLatLike, zoom?: number): void;
  zoomIn(): Promise<void>;
  zoomOut(): Promise<void>;
  panBy(dx: number, dy: number): void;
  view(): MapViewState;
  /** A point → [x, y] px inside the map element. */
  project(p: LngLatLike): [number, number];
  /** [x, y] px inside the map → [lng, lat]. */
  unproject(px: readonly [number, number]): LngLat;
  locate(): Promise<void>;
  /** Draw the tiles again (after your renderTile's data or colours changed). */
  redraw(): void;
  /** Drop the shape being drawn. */
  cancelDraw(): void;
  element: HTMLElement;
}
export type MapControl = "zoom" | "locate" | "home";
export interface MapViewLabels {
  hint?: string; markers?: string; controls?: string; zoomIn?: string; zoomOut?: string; locate?: string; home?: string; me?: string;
  cluster?: (n: number) => string; zoom?: (z: number) => string; center?: (c: LngLat) => string;
  drawHint?: (tool: DrawTool) => string; drawn?: (tool: DrawTool) => string; located?: string; locateFailed?: string;
}

export interface MapViewProps {
  /** The centre, [lng, lat] or { lng, lat }; `bind:center` follows the map. Default [0, 20]. @tr Merkez, [boylam, enlem] ya da { lng, lat }; `bind:center` haritayı izler. Varsayılan [0, 20]. */
  center?: LngLatLike | null | undefined;
  /** Zoom level, fractional; `bind:zoom` follows the map. Default 2. @tr Yakınlaştırma düzeyi, kesirli olabilir; `bind:zoom` haritayı izler. Varsayılan 2. */
  zoom?: number | null | undefined;
  /** Lowest zoom (default 1). @tr En düşük yakınlaştırma (varsayılan 1). */
  minZoom?: number | undefined;
  /** Highest zoom (default 19). @tr En yüksek yakınlaştırma (varsayılan 19). */
  maxZoom?: number | undefined;
  /** The centre stays inside this box [[west, south], [east, north]]. @tr Merkez bu kutunun içinde kalır [[batı, güney], [doğu, kuzey]]. */
  maxBounds?: Bounds | undefined;
  /** Accessible name of the map (default "Map"). @tr Haritanın erişilebilir adı (varsayılan "Harita"). */
  label?: string | undefined;
  /** Height: px or a CSS length (default 24rem). @tr Yükseklik: px ya da bir CSS uzunluğu (varsayılan 24rem). */
  height?: number | string | undefined;
  /** Raster tiles: a URL template ({z} {x} {y}, {s} subdomain, {r} "@2x") or (z, x, y) => URL. @tr Raster karolar: URL şablonu ({z} {x} {y}, {s} alt alan, {r} "@2x") ya da (z, x, y) => URL. */
  tiles?: string | ((z: number, x: number, y: number) => string) | undefined;
  /** Subdomains for {s} (default a, b, c). @tr {s} için alt alanlar (varsayılan a, b, c). */
  subdomains?: readonly string[] | undefined;
  /** Tile size in px (default 256). @tr px cinsinden karo boyutu (varsayılan 256). */
  tileSize?: number | undefined;
  /** Highest zoom the tiles exist for; above it they are scaled (default 19). @tr Karoların var olduğu en yüksek düzey; üstünde büyütülür (varsayılan 19). */
  maxTileZoom?: number | undefined;
  /** Draw each tile yourself on a canvas (vector tiles; you decode them). @tr Her karoyu bir tuvalde kendin çiz (vektör karolar; çözümlemesi sende). */
  renderTile?: ((ctx: CanvasRenderingContext2D, tile: TileInfo) => void) | undefined;
  /** Attribution text in the corner (the tile source's). @tr Köşedeki kaynak yazısı (karo kaynağının). */
  attribution?: string | false | undefined;
  /** The places: buttons with names, roving focus. @tr Yerler: adı olan düğmeler, gezinen odak. */
  markers?: readonly MapMarker[] | undefined;
  /** Own content for every marker (a marker's own `render` wins). @tr Her işaretçi için kendi içeriğin (işaretçinin kendi `render`'ı önce gelir). */
  renderMarker?: ((m: MapMarker, state: { selected: boolean }) => unknown) | undefined;
  /** The selected marker's id; `bind:selected`. @tr Seçili işaretçinin kimliği; `bind:selected`. */
  selected?: string | number | null | undefined;
  /** A marker was chosen (click, Enter, Space). @tr Bir işaretçi seçildi (tık, Enter, Boşluk). */
  onMarkerSelect?: ((m: MapMarker) => void) | undefined;
  /** Group close markers into count bubbles; a press zooms in. @tr Yakın işaretçileri sayı baloncuklarında topla; basınca yakınlaşır. */
  cluster?: boolean | ClusterOptions | undefined;
  /** A heat layer: true uses the markers, or points with weights, radius and a colour ramp. @tr Isı katmanı: true işaretçileri kullanır, ya da ağırlıklı noktalar, yarıçap ve renk rampası. */
  heat?: boolean | HeatLayer | undefined;
  /** Lines along paths: colour, width, dashes, drawing in, a moving dot. @tr Yollar boyunca çizgiler: renk, kalınlık, kesik çizgi, çizilerek gelme, hareket eden nokta. */
  routes?: readonly MapRoute[] | undefined;
  /** Polygons, circles (metres) and lines over the map. @tr Haritanın üstünde çokgenler, daireler (metre) ve çizgiler. */
  shapes?: readonly MapShape[] | undefined;
  /** Drawing tool: marker, line, polygon or circle; false / unset: none. @tr Çizim aracı: marker, line, polygon ya da circle; false / boş: yok. */
  draw?: DrawTool | false | null | undefined;
  /** A drawn shape, as a GeoJSON Feature. @tr Çizilen şekil, GeoJSON Feature olarak. */
  onDraw?: ((f: DrawFeature) => void) | undefined;
  /** The buttons: true (zoom), false, or a list of zoom, locate, home. @tr Düğmeler: true (zoom), false ya da zoom, locate, home listesi. */
  controls?: boolean | readonly MapControl[] | undefined;
  /** "Locate me": returns the position (default: the LocationManager's locate()). @tr "Konumum": konumu döndürür (varsayılan: LocationManager'ın locate()'i). */
  locate?: (() => Promise<LngLatLike>) | undefined;
  /** Drag, wheel, pinch and keys move the map (default true). @tr Sürükleme, tekerlek, iki parmak ve tuşlar haritayı oynatır (varsayılan true). */
  interactive?: boolean | undefined;
  /** The map stopped moving (after a gesture or an animation). @tr Harita durdu (bir hareketten ya da animasyondan sonra). */
  onMove?: ((view: MapViewState) => void) | undefined;
  /** The map's animations: false (none), or each part off: tiles, markers, clusters, routes, fly, inertia, heat; markerIn keyframes. @tr Haritanın animasyonları: false (hiçbiri) ya da her parça ayrı kapatılır: tiles, markers, clusters, routes, fly, inertia, heat; markerIn kare dizisi. */
  motion?: boolean | MapMotion | undefined;
  /** Own texts; each falls back to the built-in one. @tr Kendi metinlerin; her biri yerleşik olana döner. */
  labels?: MapViewLabels | undefined;
  /** Receives the map's controller (flyTo, fitBounds, project …). @tr Haritanın denetleyicisini alır (flyTo, fitBounds, project …). */
  api?: ((api: MapViewApi) => void) | undefined;
  /** Extra classes on the root element. @tr Kök öğeye eklenen ek sınıflar. */
  class?: ClassProp;
}

interface View { x: number; y: number; z: number }
interface Pt { id: string; x: number; y: number; m: MapMarker }
interface ItemEl { key: string; wrap: HTMLElement; btn: HTMLElement; item: Signal<Cluster<Pt>>; dispose: () => void; sx: number; sy: number; leaving: boolean }
interface TileEl { el: HTMLElement; z: number; x: number; y: number; ready: boolean }

const DPR = (): number => Math.min(2, globalThis.devicePixelRatio || 1);
const FALLBACK = { w: 640, h: 384 };
const RAMP: readonly ColorToken[] = ["brand-blue", "brand-green", "brand-gold", "brand-orange"];
const DROP: PlayFrames = [{ opacity: 0, transform: "translateY(-28px) scale(.7)" }, { opacity: 1, transform: "translateY(3px) scale(1.04)", offset: 0.7 }, { opacity: 1, transform: "none" }];

/** Slippy map: `<MapView bind:center={$c} bind:zoom={$z} markers={places} />`. */
export function MapView(props: MapViewProps): unknown {
  const owner = getOwner();
  const id = uid("m-map");
  const L = (): MapViewLabels => props.labels ?? {};
  const ts = (): number => props.tileSize ?? TILE_SIZE;
  const minZ = (): number => props.minZoom ?? 1, maxZ = (): number => props.maxZoom ?? 19;
  const interactive = (): boolean => props.interactive !== false;
  const moves = (part: keyof MapMotion): boolean => { const m = props.motion; return !still(m) && (typeof m !== "object" || m[part] !== false); };
  const tool = (): DrawTool | null => props.draw || null;

  // ------------------------------------------------------------------ view state
  // center / zoom / selected may come as values, getters (JSX) or signals
  const pCenter = (): LngLatLike | null | undefined => read(props.center), pZoom = (): number | null | undefined => read(props.zoom);
  const startCenter = mercator(untrack(pCenter) ?? [0, 20]);
  const home: View = { x: startCenter[0], y: startCenter[1], z: untrack(pZoom) ?? 2 };
  const size = signal({ ...FALLBACK });
  const view = signal<View>({ ...home });
  const W = (z: number): number => ts() * 2 ** z;
  const sz = (): { w: number; h: number } => size.peek();
  const limit = (v: View): View => {
    const z = clamp(v.z, minZ(), maxZ()), w = W(z), s = sz();
    let x = v.x, y = v.y;
    const b = props.maxBounds;
    if (b) { const [bx0, by1] = mercator(b[0]), [bx1, by0] = mercator(b[1]); x = clamp(x, bx0, bx1); y = clamp(y, by0, by1); }
    x = clamp(x, 0, 1);
    const half = s.h / 2 / w;
    y = half >= 0.5 ? 0.5 : clamp(y, half, 1 - half);
    return { x, y, z };
  };
  view.set(limit(view.peek()));
  const centerOf = (v: View): LngLat => unmercator(v.x, v.y);
  const toScreen = (mx: number, my: number, v = view.peek()): [number, number] => { const w = W(v.z), s = sz(); return [(mx - v.x) * w + s.w / 2, (my - v.y) * w + s.h / 2]; };
  const toWorld = (sx: number, sy: number, v = view.peek()): [number, number] => { const w = W(v.z), s = sz(); return [v.x + (sx - s.w / 2) / w, v.y + (sy - s.h / 2) / w]; };
  const boundsOfView = (v = view.peek()): Bounds => { const s = sz(), a = toWorld(0, s.h, v), b = toWorld(s.w, 0, v); return [unmercator(a[0], a[1]), unmercator(b[0], b[1])]; };
  const state = (v = view.peek()): MapViewState => ({ center: centerOf(v), zoom: v.z, bounds: boundsOfView(v) });

  // one write pass per frame (render, below), whatever asked for it
  let queued = false;
  function invalidate(): void { if (queued) return; queued = true; nextFrame(render, "write"); }
  // settled: onMove + the spoken update, once the map stops
  let flight: Playback | null = null, coast: (() => void) | null = null;
  let settleTimer: ReturnType<typeof setTimeout> | undefined, spoken = { c: centerOf(view.peek()), z: view.peek().z };
  const settle = (): void => {
    clearTimeout(settleTimer);
    settleTimer = later(() => {
      if (flight || coast) return;
      const st = state();
      props.onMove?.(st);
      const zoomed = Math.abs(st.zoom - spoken.z) > 0.05, moved = distance(st.center, spoken.c) > metersPerPixel(st.center[1], st.zoom) * 24;
      if (!zoomed && !moved) return;
      spoken = { c: st.center, z: st.zoom };
      const zr = Math.round(st.zoom * 10) / 10;
      const zText = L().zoom?.(zr) ?? t`Zoom ${zr}`;
      const cText = L().center?.(st.center) ?? t`centre ${st.center[1].toFixed(3)}, ${st.center[0].toFixed(3)}`;
      announce(zoomed && !moved ? zText : `${zText}, ${cText}`);
    }, 450);
  };

  // the layers, bottom to top (the root is made last, around them)
  let root!: HTMLElement;
  const tileLayer = h("div", { class: "m-map-tiles", "aria-hidden": "true" }) as HTMLElement;
  const heatCanvas = h("canvas", { class: "m-map-heat", "aria-hidden": "true" }) as HTMLCanvasElement;
  const itemsLayer = h("div", { class: "m-map-items", role: "group", "aria-label": () => L().markers ?? t`Places` }) as HTMLElement;
  const probe = h("span", { class: "m-map-probe", "aria-hidden": "true" }) as HTMLElement;
  const setView = (v: View): void => { view.set(limit(v)); invalidate(); };
  const panBy = (dx: number, dy: number): void => { const v = view.peek(), w = W(v.z); setView({ x: v.x - dx / w, y: v.y - dy / w, z: v.z }); };
  /** Zoom to `z` keeping the point under screen [ax, ay] still. */
  const zoomAround = (ax: number, ay: number, z: number, from = view.peek()): void => {
    const nz = clamp(z, minZ(), maxZ()), [wx, wy] = toWorld(ax, ay, from), s = sz(), w = W(nz);
    setView({ x: wx - (ax - s.w / 2) / w, y: wy - (ay - s.h / 2) / w, z: nz });
  };

  // ------------------------------------------------------------------ animation (all on the engine)
  const halt =(): void => { flight?.cancel(); flight = null; coast?.(); coast = null; };
  /** Glide to a view; `bump` zooms out mid-way (a flight). Jumps when motion is off. */
  const glide = (to: View, o: { duration?: number | undefined; bump?: boolean } = {}): Promise<void> => {
    halt();
    const from = view.peek(), end = limit(to);
    if (!moves("fly")) { setView(end); settle(); return Promise.resolve(); }
    const d = Math.hypot(end.x - from.x, end.y - from.y) * W(Math.min(from.z, end.z));
    const bump = o.bump ? clamp(Math.log2(Math.max(1, d / Math.max(1, sz().w))) + (d > sz().w ? 0.6 : 0), 0, 5) : 0;
    const duration = o.duration ?? clamp(380 + bump * 320 + Math.abs(end.z - from.z) * 60, 300, 2000);
    const p = animateValue(0, 1, { duration, easing: "in-out", onUpdate: (t: number) => {
      view.set(limit({ x: lerp(from.x, end.x, t), y: lerp(from.y, end.y, t), z: lerp(from.z, end.z, t) - bump * Math.sin(Math.PI * t) }));
      invalidate();
    } });
    flight = p;
    return p.finished.then(() => { if (flight === p) { flight = null; setView(end); settle(); } });
  };
  const zoomBy = (dz: number, at?: [number, number]): Promise<void> => {
    const s = sz(), [ax, ay] = at ?? [s.w / 2, s.h / 2], from = view.peek();
    const z1 = clamp(Math.round((from.z + dz) * 2) / 2, minZ(), maxZ()), [wx, wy] = toWorld(ax, ay, from), w = W(z1);
    return glide({ x: wx - (ax - s.w / 2) / w, y: wy - (ay - s.h / 2) / w, z: z1 }, { duration: 300 });
  };
  const flyTo = (c: LngLatLike, z?: number, o: FlyOptions = {}): Promise<void> => { const [x, y] = mercator(c); return glide({ x, y, z: z ?? view.peek().z }, { duration: o.duration, bump: true }); };
  const fitTo = (box: Bounds | readonly LngLatLike[], o: FlyOptions = {}): Promise<void> => {
    const s = sz(), f = fit(box, { width: s.w, height: s.h }, { padding: o.padding ?? 48, minZoom: minZ(), maxZoom: o.maxZoom ?? maxZ(), tileSize: ts() });
    return flyTo(f.center, f.zoom, o);
  };

  // ------------------------------------------------------------------ bind:center / bind:zoom (outside changes fly)
  const pSel = (): string | null => { const s = read(props.selected); return s == null ? null : String(s); };
  const sel = signal<string | null>(untrack(pSel));
  let sent = { c: centerOf(view.peek()), z: view.peek().z };
  effect(() => {
    const c = pCenter(), z = pZoom();
    untrack(() => {
      const cc = c ? toLngLat(c) : null;
      const moved = cc && (Math.abs(cc[0] - sent.c[0]) > 1e-7 || Math.abs(cc[1] - sent.c[1]) > 1e-7), zoomed = z != null && Math.abs(z - sent.z) > 1e-4;
      if (!moved && !zoomed) return;
      const [x, y] = cc ? mercator(cc) : [view.peek().x, view.peek().y];
      sent = { c: cc ?? sent.c, z: z ?? sent.z };
      void glide({ x, y, z: z ?? view.peek().z }, { bump: true });
    });
  });
  effect(() => { const s = pSel(); untrack(() => sel.set(s)); });
  const emitView = (v: View): void => {
    const c = centerOf(v);
    if (Math.abs(c[0] - sent.c[0]) < 1e-9 && Math.abs(c[1] - sent.c[1]) < 1e-9 && Math.abs(v.z - sent.z) < 1e-6) return;
    const zoomChanged = Math.abs(v.z - sent.z) > 1e-6;
    sent = { c, z: v.z };
    const p = props as unknown as { setCenter?: (c: LngLat) => void; setZoom?: (z: number) => void };
    p.setCenter?.(c);
    if (zoomChanged) p.setZoom?.(v.z);
  };

  // ------------------------------------------------------------------ frame: one write pass per frame
  function render(): void {
    queued = false;
    if (!root) return;
    const v = view.peek(), s = sz();
    // the neutral grid follows the map (CSS draws it from these variables)
    const k = 2 ** (v.z - Math.round(v.z)), cell = ts() * k, w = W(v.z);
    setStyle(root, { "--m-map-cell": `${cell}px`, "--m-map-ox": `${(s.w / 2 - v.x * w) % cell}px`, "--m-map-oy": `${(s.h / 2 - v.y * w) % cell}px` });
    drawTiles(v, s);
    placeItems(v, s);
    drawVectors(v);
    drawHeatLayer(v, s);
    emitView(v);
  }

  // ------------------------------------------------------------------ tiles (images or your canvases)
  const tiles = new Map<string, TileEl>();
  const vcache = new Map<string, HTMLCanvasElement>();
  const colorCache = new Map<string, string>();
  const color = (token: string): string => {
    const hit = colorCache.get(token);
    if (hit) return hit;
    setStyle(probe, { color: tokenColor(token) });
    const c = globalThis.getComputedStyle?.(probe)?.color || "#888";
    colorCache.set(token, c);
    return c;
  };
  const fade = (el: Element): void => { if (moves("tiles")) play(el, [{ opacity: 0 }, { opacity: 1 }], { duration: 320, easing: "out" }); };
  function makeTile(z: number, x: number, y: number, key: string): TileEl | null {
    const n = 2 ** z, xx = ((x % n) + n) % n, size = ts();
    const rt = props.renderTile;
    if (rt) {
      let c = vcache.get(key);
      if (!c) {
        c = h("canvas", { class: "m-map-tile", width: size * DPR(), height: size * DPR() }) as HTMLCanvasElement;
        const ctx = c.getContext?.("2d");
        if (ctx) {
          ctx.scale(DPR(), DPR());
          try {
            rt(ctx, { z, x: xx, y, size, bounds: tileBounds(z, xx, y), color, project: (p) => { const [mx, my] = mercator(p); return [(mx * n - xx) * size, (my * n - y) * size]; } });
          } catch (e) { globalThis.console?.error?.(e); }
        }
        vcache.set(key, c);
        if (vcache.size > 200) vcache.delete(vcache.keys().next().value as string);
        c.dataset["fresh"] = "1";
      }
      setStyle(c, { width: `${size}px`, height: `${size}px` });
      return { el: c, z, x, y, ready: true };
    }
    const src = props.tiles;
    if (!src) return null;
    const url = typeof src === "function" ? src(z, xx, y) : tileUrl(src, z, xx, y, props.subdomains);
    const t0: TileEl = { el: null as unknown as HTMLElement, z, x, y, ready: false };
    const done = (ok: boolean): void => { t0.ready = true; t0.el.classList.remove("is-loading"); if (ok) fade(t0.el); else t0.el.classList.add("is-failed"); invalidate(); };
    // tiles come and go with the view (made in the frame pass, outside the component's owner): plain listeners that
    // end with the tile, not with the map
    t0.el = h("img", { class: "m-map-tile is-loading", alt: "", src: url, draggable: "false", decoding: "async", width: size, height: size }) as HTMLElement;
    on(t0.el, "load", () => done(true), { once: true });
    on(t0.el, "error", () => done(false), { once: true });
    return t0;
  }
  function drawTiles(v: View, s: { w: number; h: number }): void {
    if (!props.tiles && !props.renderTile) { if (tiles.size) { for (const t0 of tiles.values()) t0.el.remove(); tiles.clear(); } return; }
    const size0 = ts(), tz = clamp(Math.round(v.z), 0, props.maxTileZoom ?? 19), n = 2 ** tz, k = 2 ** (v.z - tz), size = size0 * k, w = W(v.z);
    const ox = s.w / 2 - v.x * w, oy = s.h / 2 - v.y * w;
    const x0 = Math.floor(-ox / size), x1 = Math.floor((s.w - ox) / size), y0 = Math.max(0, Math.floor(-oy / size)), y1 = Math.min(n - 1, Math.floor((s.h - oy) / size));
    const want = new Set<string>();
    if ((x1 - x0 + 1) * (y1 - y0 + 1) <= 160) {
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const key = `${tz}/${x}/${y}`;
        let t0 = tiles.get(key);
        if (!t0) {
          const made = makeTile(tz, x, y, key);
          if (!made) continue;
          t0 = made;
          tiles.set(key, t0);
          tileLayer.append(t0.el);
          if (t0.el.dataset["fresh"]) { delete t0.el.dataset["fresh"]; fade(t0.el); }
        }
        if (t0.el.classList.contains("is-stale")) { t0.el.classList.remove("is-stale"); tileLayer.append(t0.el); }
        want.add(key);
        setStyle(t0.el, { transform: `translate(${ox + x * size}px, ${oy + y * size}px) scale(${k})` });
      }
    }
    const ready = [...want].every((key) => tiles.get(key)!.ready);
    for (const [key, t0] of tiles) {
      if (want.has(key)) continue;
      // tiles of the zoom before stay under the new ones until those have loaded (no blank flash while zooming)
      if (!ready && t0.ready && t0.z !== tz && Math.abs(t0.z - tz) <= 2) {
        const kk = 2 ** (v.z - t0.z), sz0 = size0 * kk;
        if (!t0.el.classList.contains("is-stale")) { t0.el.classList.add("is-stale"); tileLayer.prepend(t0.el); }
        setStyle(t0.el, { transform: `translate(${ox + t0.x * sz0}px, ${oy + t0.y * sz0}px) scale(${kk})` });
        continue;
      }
      t0.el.remove();
      tiles.delete(key);
    }
  }
  const redraw = (): void => { vcache.clear(); colorCache.clear(); heatKey = ""; for (const t0 of tiles.values()) t0.el.remove(); tiles.clear(); invalidate(); };
  // a theme change repaints what the canvas drew in theme colours (OBSERVE mutation)
  const MO = globalThis.MutationObserver;
  if (typeof MO === "function" && globalThis.document?.documentElement) {
    const mo = new MO(() => { if (props.renderTile || props.heat) redraw(); else colorCache.clear(); });
    mo.observe(globalThis.document.documentElement, { attributes: true, attributeFilter: ["class", "data-theme", "data-m-theme", "data-m-mode"] });
    onCleanup(() => mo.disconnect());
  }

  // ------------------------------------------------------------------ markers and clusters
  const points = computed<Pt[]>(() => (props.markers ?? []).map((m) => { const [x, y] = mercator([m.lng, m.lat]); return { id: String(m.id), x, y, m }; }));
  const clusterOpt = (): ClusterOptions | null => (props.cluster ? (props.cluster === true ? {} : props.cluster) : null);
  const level = computed(() => Math.floor(view().z));
  const items = computed<Cluster<Pt>[]>(() => {
    const pts = points(), c = clusterOpt(), z = level();
    if (!c || z > (c.maxZoom ?? 15)) return pts.map((p) => ({ key: `m:${p.id}`, x: p.x, y: p.y, members: [p] }));
    return clusterPoints(pts, z, c.radius ?? 52, ts());
  });
  const els = new Map<string, ItemEl>();
  const focusKey = signal<string | null>(null);
  let justDragged = false;
  const isSel = (m: MapMarker): boolean => !!m.selected || sel() === String(m.id);
  const nameOf = (c: Cluster<Pt>): string => (c.members.length === 1 ? c.members[0]!.m.label : L().cluster?.(c.members.length) ?? t`${formatCount(c.members.length)} places, zoom in`);
  const asCluster = (c: Cluster<Pt>): MapCluster => ({ key: c.key, center: unmercator(c.x, c.y), count: c.members.length, markers: c.members.map((p) => p.m) });
  function choose(c: Cluster<Pt>): void {
    if (justDragged) return;
    if (c.members.length === 1) {
      const m = c.members[0]!.m;
      sel.set(String(m.id));
      (props as unknown as { setSelected?: (v: string | number) => void }).setSelected?.(m.id);
      props.onMarkerSelect?.(m);
      return;
    }
    const pts = c.members.map((p) => unmercator(p.x, p.y)), maxCz = (clusterOpt()?.maxZoom ?? 15) + 1;
    const s = sz(), f = fit(pts, { width: s.w, height: s.h }, { padding: 64, maxZoom: maxCz, tileSize: ts() });
    void flyTo(f.center, Math.max(f.zoom, Math.min(maxCz, level() + 1)));
  }
  function markerKey(e: KeyboardEvent): void {
    if (e.key === "Escape") { e.preventDefault(); root.focus(); return; }
    const list = [...els.values()].filter((x) => !x.leaving && !x.wrap.hidden).sort((a, b) => a.sx - b.sx || a.sy - b.sy).map((x) => x.btn);
    const to = roving(e, list, { horizontal: true }) || roving(e, list);
    if (to) { e.stopPropagation(); focusKey.set(to.dataset.key ?? null); }
  }
  function makeItem(c: Cluster<Pt>): ItemEl {
    return createRoot((dispose) => {
      const item = signal(c);
      const single = (): MapMarker | null => (item().members.length === 1 ? item().members[0]!.m : null);
      const content = (): unknown => {
        const m = single(), it = item();
        if (!m) {
          const own = clusterOpt()?.render;
          return own ? own(asCluster(it)) : h("span", { class: "m-map-bubble" }, formatCount(it.members.length));
        }
        if (m.render) return m.render(m);
        if (props.renderMarker) return props.renderMarker(m, { selected: isSel(m) });
        return h("span", { class: "m-map-pin" }, h("span", { class: "m-map-pin-dot" }));
      };
      const btn = h("button", {
        type: "button", "data-key": c.key,
        class: () => cx(single() ? "m-map-marker" : "m-map-cluster", single() && isSel(single()!) && "is-selected"),
        "data-m-color": () => colorAttr(single()?.color ?? (single() ? null : clusterOpt()?.color)),
        "aria-label": () => nameOf(item()), "aria-pressed": () => (single() ? String(isSel(single()!)) : null),
        tabindex: () => (focusKey() === item().key ? "0" : "-1"),
        onClick: () => choose(item()), onKeyDown: markerKey, onFocus: () => focusKey.set(item().key),
      }, content) as HTMLElement;
      const n = c.members.length;
      if (n > 1) setStyle(btn, { "--m-map-size": `${Math.round(30 + Math.min(26, Math.log2(n) * 5))}px` });
      const wrap = h("div", { class: "m-map-item" }, btn, () => (single() ? h("span", { class: "m-map-tag", "aria-hidden": "true" }, single()!.label) : null)) as HTMLElement;
      return { key: c.key, wrap, btn, item, dispose, sx: 0, sy: 0, leaving: false };
    }, owner);
  }
  // reconcile the shown items: new ones drop in (or split out of the cluster they were in), gone ones pop out (or merge)
  effect(() => {
    const list = items();
    untrack(() => {
      const v = view.peek();
      const was = new Map<string, ItemEl>();
      for (const x of els.values()) if (!x.leaving) for (const p of x.item.peek().members) was.set(p.id, x);
      const next = new Set(list.map((c) => c.key));
      let i = 0;
      for (const c of list) {
        const old = els.get(c.key);
        if (old && !old.leaving) { old.item.set(c); continue; }
        const x = makeItem(c);
        els.set(c.key, x);
        itemsLayer.append(x.wrap);
        const [sx, sy] = toScreen(c.x, c.y, v);
        x.sx = sx; x.sy = sy;
        setStyle(x.wrap, { transform: `translate(${sx}px, ${sy}px)` });
        const from = c.members.map((p) => was.get(p.id)).find((o) => o && o.key !== c.key);
        if (from && moves("clusters")) play(x.btn, [{ transform: `translate(${from.sx - sx}px, ${from.sy - sy}px) scale(.6)`, opacity: 0.4 }, { transform: "none", opacity: 1 }], { duration: 420, easing: "expo" });
        else if (!from && moves("markers")) {
          const frames = typeof props.motion === "object" && props.motion.markerIn ? props.motion.markerIn : c.members.length > 1 ? [{ opacity: 0, transform: "scale(.4)" }, { opacity: 1, transform: "none" }] : DROP;
          play(x.btn, frames, { duration: 460, delay: Math.min(i++, 12) * 35, easing: "out" });
        }
      }
      for (const [key, x] of els) {
        if (next.has(key) || x.leaving) continue;
        x.leaving = true;
        x.wrap.setAttribute("aria-hidden", "true");
        x.btn.setAttribute("tabindex", "-1");
        const into = list.find((c) => c.members.some((p) => x.item.peek().members[0]!.id === p.id));
        const gone = (): void => { x.wrap.remove(); x.dispose(); if (els.get(key) === x) els.delete(key); };
        if (into && moves("clusters")) {
          const [tx, ty] = toScreen(into.x, into.y, v);
          void play(x.btn, [{ transform: "none", opacity: 1 }, { transform: `translate(${tx - x.sx}px, ${ty - x.sy}px) scale(.6)`, opacity: 0 }], { duration: 360, easing: "in-out" }).finished.then(gone);
        } else if (!into && moves("markers")) void play(x.btn, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(.5)" }], { duration: 220, easing: "in" }).finished.then(gone);
        else gone();
      }
      if (!focusKey.peek() || !els.has(focusKey.peek()!) || els.get(focusKey.peek()!)!.leaving) focusKey.set(list[0]?.key ?? null);
      invalidate();
    });
  });
  function placeItems(v: View, s: { w: number; h: number }): void {
    for (const x of els.values()) {
      if (x.leaving) continue;
      const c = x.item.peek(), [sx, sy] = toScreen(c.x, c.y, v);
      x.sx = sx; x.sy = sy;
      const off = sx < -80 || sy < -80 || sx > s.w + 80 || sy > s.h + 80;
      if (x.wrap.hidden !== off) x.wrap.hidden = off;
      if (!off) setStyle(x.wrap, { transform: `translate(${sx}px, ${sy}px)` });
    }
  }

  // ------------------------------------------------------------------ routes, shapes, drawing, my position (SVG)
  const routeG = h("g", { class: "m-map-routes" }) as SVGGElement, shapeG = h("g", { class: "m-map-shapes" }) as SVGGElement;
  const drawG = h("g", { class: "m-map-draft" }) as SVGGElement, meG = h("g", { class: "m-map-me" }) as SVGGElement;
  const meAcc = h("circle", { class: "m-map-me-acc" }) as SVGCircleElement, mePulseEl = h("circle", { class: "m-map-me-pulse", r: 9 }) as SVGCircleElement, meDot = h("circle", { class: "m-map-me-dot", r: 7 }) as SVGCircleElement;
  let mePulse: Played | null = null;
  onCleanup(() => mePulse?.cancel());
  interface RouteEl { g: SVGGElement; casing: SVGPathElement; line: SVGPathElement; dot: SVGCircleElement | null; r: MapRoute; pts: [number, number][]; run: Playback | null; t: number }
  const routeEls = new Map<string, RouteEl>();
  const dashOf = (d: MapShape["dash"], w: number): string | null => (d === true ? `${w * 2} ${w * 1.6}` : Array.isArray(d) ? d.join(" ") : null);
  const pathD = (pts: readonly [number, number][], close = false): string => {
    let d = "", lx = NaN, ly = NaN;
    for (const [x, y] of pts) { if (Math.abs(x - lx) < 0.5 && Math.abs(y - ly) < 0.5) continue; d += `${d ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`; lx = x; ly = y; }
    return close && d ? `${d}Z` : d;
  };
  const screenPath = (path: readonly LngLatLike[], v: View): [number, number][] => path.map((p) => { const [x, y] = mercator(p); return toScreen(x, y, v); });
  const placeDot = (r: RouteEl): void => {
    if (!r.dot || r.pts.length < 2) return;
    let total = 0;
    const seg: number[] = [];
    for (let i = 1; i < r.pts.length; i++) { const l = Math.hypot(r.pts[i]![0] - r.pts[i - 1]![0], r.pts[i]![1] - r.pts[i - 1]![1]); seg.push(l); total += l; }
    let goal = r.t * total, i = 0;
    while (i < seg.length - 1 && goal > seg[i]!) { goal -= seg[i]!; i++; }
    const f = seg[i] ? goal / seg[i]! : 0, a = r.pts[i]!, b = r.pts[i + 1]!;
    r.dot.setAttribute("transform", `translate(${lerp(a[0], b[0], f).toFixed(1)} ${lerp(a[1], b[1], f).toFixed(1)})`);
  };
  effect(() => {
    const list = props.routes ?? [];
    untrack(() => {
      const keep = new Set<string>();
      list.forEach((r, i) => {
        const key = String(r.id ?? i);
        keep.add(key);
        let el = routeEls.get(key);
        const w = r.width ?? 4;
        if (!el) {
          const casing = h("path", { class: "m-map-route-casing" }) as SVGPathElement, line = h("path", { class: "m-map-route-line" }) as SVGPathElement;
          const g = h("g", { class: "m-map-route" }, casing, line) as SVGGElement;
          el = { g, casing, line, dot: null, r, pts: [], run: null, t: 0 };
          routeEls.set(key, el);
          routeG.append(g);
          if (moves("routes")) {
            const dashed = !!r.dash, me = el;
            if (dashed) play(g, [{ opacity: 0 }, { opacity: 1 }], { duration: 500, delay: i * 120 });
            else {
              for (const p of [casing, line]) { p.setAttribute("pathLength", "1"); p.setAttribute("stroke-dasharray", "1 1"); p.setAttribute("stroke-dashoffset", "1"); }
              void animateValue(1, 0, { duration: 1100, delay: i * 160, easing: "in-out", onUpdate: (o: number) => { for (const p of [me.casing, me.line]) p.setAttribute("stroke-dashoffset", String(o)); } })
                .finished.then(() => { for (const p of [me.casing, me.line]) { p.removeAttribute("pathLength"); p.removeAttribute("stroke-dasharray"); p.removeAttribute("stroke-dashoffset"); } applyDash(me); });
            }
          }
        }
        el.r = r;
        if (colorAttr(r.color)) el.g.setAttribute("data-m-color", r.color!); else el.g.removeAttribute("data-m-color");
        setStyle(el.g, { "--m-map-w": `${w}px` });
        if (!el.line.hasAttribute("pathLength")) applyDash(el);
        // the moving dot
        const mv = r.moving;
        if (mv && !el.dot) {
          el.dot = h("circle", { class: "m-map-route-dot", r: Math.max(5, w + 2) }) as SVGCircleElement;
          el.g.append(el.dot);
          const me = el;
          if (moves("routes")) me.run = animateValue(0, 1, { duration: typeof mv === "object" && mv.duration ? mv.duration : 6000, iterations: Infinity, easing: "linear", onUpdate: (tt: number) => { me.t = tt; placeDot(me); } });
          else me.t = 1;
        } else if (!mv && el.dot) { el.run?.cancel(); el.run = null; el.dot.remove(); el.dot = null; }
      });
      for (const [key, el] of routeEls) if (!keep.has(key)) { el.run?.cancel(); el.g.remove(); routeEls.delete(key); }
      invalidate();
    });
  });
  function applyDash(el: RouteEl): void { const d = dashOf(el.r.dash, el.r.width ?? 4); if (d) el.line.setAttribute("stroke-dasharray", d); else el.line.removeAttribute("stroke-dasharray"); }
  onCleanup(() => { for (const el of routeEls.values()) el.run?.cancel(); halt(); clearTimeout(settleTimer); });

  // draft of the drawing tool
  const draft = signal<LngLat[]>([]), hover = signal<LngLat | null>(null);
  effect(() => { tool(); untrack(() => { draft.set([]); hover.set(null); invalidate(); }); });
  effect(() => { draft(); hover(); untrack(invalidate); });
  const me = signal<{ p: LngLat; acc: number } | null>(null);

  function drawVectors(v: View): void {
    // routes
    for (const el of routeEls.values()) {
      el.pts = screenPath(el.r.path, v);
      const d = pathD(el.pts);
      el.casing.setAttribute("d", d);
      el.line.setAttribute("d", d);
      placeDot(el);
    }
    // shapes (few: drawn again each frame)
    const shapes = props.shapes ?? [];
    while (shapeG.childNodes.length > shapes.length) shapeG.lastChild!.remove();
    shapes.forEach((sh, i) => {
      let p = shapeG.childNodes[i] as SVGPathElement | undefined;
      if (!p) { p = h("path", { class: "m-map-shape" }) as SVGPathElement; shapeG.append(p); }
      let d: string;
      if (sh.type === "circle") {
        const [mx, my] = mercator(sh.center), [cx0, cy0] = toScreen(mx, my, v), r = sh.radius / metersPerPixel(toLngLat(sh.center)[1], v.z);
        d = `M${(cx0 - r).toFixed(1)} ${cy0.toFixed(1)}a${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(r * 2).toFixed(1)} 0a${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(-r * 2).toFixed(1)} 0`;
      } else d = pathD(screenPath(sh.path, v), sh.type === "polygon");
      p.setAttribute("d", d);
      p.setAttribute("class", cx("m-map-shape", `is-${sh.type}`, sh.fill === false || sh.type === "line" ? "is-hollow" : null));
      if (colorAttr(sh.color)) p.setAttribute("data-m-color", sh.color!); else p.removeAttribute("data-m-color");
      const dash = dashOf(sh.dash, sh.width ?? 2);
      if (dash) p.setAttribute("stroke-dasharray", dash); else p.removeAttribute("stroke-dasharray");
      setStyle(p, { "--m-map-w": `${sh.width ?? 2}px` });
    });
    // draft
    drawG.replaceChildren();
    const tl = tool(), pts = draft.peek(), hv = hover.peek();
    if (tl && pts.length) {
      const sp = screenPath(pts, v), hp = hv ? screenPath([hv], v)[0]! : null;
      if (tl === "circle") {
        const [cx0, cy0] = sp[0]!, r = hp ? Math.hypot(hp[0] - cx0, hp[1] - cy0) : 0;
        drawG.append(h("circle", { class: "m-map-draft-shape", cx: cx0, cy: cy0, r }));
      } else drawG.append(h("path", { class: cx("m-map-draft-shape", tl === "line" && "is-hollow"), d: pathD(hp ? [...sp, hp] : sp, tl === "polygon" && sp.length > 1) }));
      sp.forEach(([x, y], i) => drawG.append(h("circle", { class: cx("m-map-vertex", i === 0 && "is-first"), cx: x, cy: y, r: 5 })));
    }
    // my position
    // my position: three circles kept across redraws, so the pulse (a loop on the motion engine) is not restarted
    const m = me.peek();
    if (!m) { meG.replaceChildren(); mePulse?.cancel(); mePulse = null; return; }
    const [mx, my] = mercator(m.p), [x, y] = toScreen(mx, my, v), r = m.acc / metersPerPixel(m.p[1], v.z);
    if (!meG.firstChild) meG.append(meAcc, mePulseEl, meDot);
    for (const c of [meAcc, mePulseEl, meDot]) { c.setAttribute("cx", String(x)); c.setAttribute("cy", String(y)); }
    meAcc.setAttribute("r", String(Math.max(r, 0)));
    setStyle(meAcc, { display: r > 8 ? "" : "none" });
    if (moves("markers")) mePulse ??= play(mePulseEl, [{ opacity: 0.45, transform: "scale(1)" }, { opacity: 0, transform: "scale(3)" }], { duration: 2000, iterations: Infinity, easing: "out" });
    else { mePulse?.cancel(); mePulse = null; }
  }

  // ------------------------------------------------------------------ heat
  let heatKey = "", ramp: Uint8ClampedArray | null = null, heatShown = false;
  const rgbOf = (css: string): Rgb => {
    const c = h("canvas", { width: 1, height: 1 }) as HTMLCanvasElement, g = c.getContext?.("2d");
    if (g) { g.fillStyle = css; g.fillRect(0, 0, 1, 1); const d = g.getImageData(0, 0, 1, 1).data; return [d[0]!, d[1]!, d[2]!]; }
    return parseRgb(css) ?? [128, 128, 128];
  };
  const heatOpt = (): HeatLayer | null => (props.heat ? (props.heat === true ? {} : props.heat) : null);
  function drawHeatLayer(v: View, s: { w: number; h: number }): void {
    const o = heatOpt();
    if (!!o !== heatShown) {
      heatShown = !!o;
      if (moves("heat")) play(heatCanvas, heatShown ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 1 }, { opacity: 0 }], { duration: 360, easing: "out" });
      else setStyle(heatCanvas, { opacity: heatShown ? "1" : "0" });
    }
    if (!o) return;
    const ctx = heatCanvas.getContext?.("2d");
    if (!ctx) return;
    if (heatCanvas.width !== Math.round(s.w) || heatCanvas.height !== Math.round(s.h)) { heatCanvas.width = Math.round(s.w); heatCanvas.height = Math.round(s.h); }
    const tokens = o.ramp ?? RAMP, key = tokens.join(",");
    if (key !== heatKey || !ramp) { heatKey = key; ramp = heatRamp(tokens.map((tk) => rgbOf(color(tk)))); }
    const src = o.points ?? (props.markers ?? []).map((m) => ({ lng: m.lng, lat: m.lat, weight: m.weight ?? 1 }));
    const pts = src.slice(0, 20000).map((p) => {
      const [lng, lat, wt] = Array.isArray(p) ? [p[0], p[1], 1] : [(p as HeatPoint).lng, (p as HeatPoint).lat, (p as HeatPoint).weight ?? 1];
      const [mx, my] = mercator([lng, lat]), [x, y] = toScreen(mx, my, v);
      return { x, y, w: wt };
    });
    // a point grows with the zoom a little, so a city stays one glow when zoomed in
    const r = (o.radius ?? 28) * clamp(2 ** ((v.z - 10) / 4), 0.6, 2.2);
    drawHeat(ctx, pts, { radius: r, max: o.max ?? 4, ramp, opacity: o.opacity ?? 0.85 });
  }

  // ------------------------------------------------------------------ drawing tools
  const local = (e: { clientX: number; clientY: number }): [number, number] => { const r = root.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const lngLatAt = (sx: number, sy: number): LngLat => { const [x, y] = toWorld(sx, sy); return unmercator(x, y); };
  const finish = (): void => {
    const tl = tool(), pts = draft.peek();
    if (!tl || !pts.length) return;
    let f: DrawFeature | null = null;
    if (tl === "line" && pts.length >= 2) f = { type: "Feature", geometry: { type: "LineString", coordinates: pts }, properties: { tool: tl } };
    if (tl === "polygon" && pts.length >= 3) f = { type: "Feature", geometry: { type: "Polygon", coordinates: [[...pts, pts[0]!]] }, properties: { tool: tl } };
    if (!f) return;
    draft.set([]);
    emitDraw(f);
  };
  const emitDraw = (f: DrawFeature): void => { props.onDraw?.(f); announce(L().drawn?.(f.properties.tool) ?? t`Shape added`); };
  function addPoint(p: LngLat, sx?: number, sy?: number): void {
    const tl = tool();
    if (!tl) return;
    const pts = draft.peek();
    if (tl === "marker") { emitDraw({ type: "Feature", geometry: { type: "Point", coordinates: p }, properties: { tool: tl } }); return; }
    if (tl === "circle") {
      if (!pts.length) { draft.set([p]); return; }
      const radius = Math.round(distance(pts[0]!, p));
      draft.set([]);
      if (radius > 0) emitDraw({ type: "Feature", geometry: { type: "Point", coordinates: pts[0]! }, properties: { tool: tl, radius } });
      return;
    }
    // a press on the first vertex closes a polygon
    if (tl === "polygon" && pts.length >= 3 && sx != null && sy != null) {
      const [fx, fy] = mercator(pts[0]!), [x, y] = toScreen(fx, fy);
      if (Math.hypot(x - sx, y - sy) < 12) { finish(); return; }
    }
    draft.set([...pts, p]);
  }
  const cancelDraw = (): void => { draft.set([]); hover.set(null); };

  // ------------------------------------------------------------------ gestures: drag (inertia), pinch, wheel, double click
  const pointers = new Map<number, [number, number]>();
  let pinch: { d: number; mid: [number, number] } | null = null;
  let samples: { t: number; dx: number; dy: number }[] = [];
  function onPointerDown(e: PointerEvent): void {
    if ((e.pointerType === "mouse" && e.button !== 0) || (e.target as Element).closest?.(".m-map-controls, .m-map-attr")) return;
    if (!interactive() && !tool()) return;
    halt();
    const onMarker = !!(e.target as Element).closest?.(".m-map-item");
    if (!onMarker) {
      // no text selection while dragging the map (the drag behavior prevents the moves; this the press)
      if (e.pointerType === "mouse") e.preventDefault();
      root.focus({ preventScroll: true });
    }
    const rect = root.getBoundingClientRect();
    const at = (x: number, y: number): [number, number] => [x - rect.left, y - rect.top];
    pointers.set(e.pointerId, at(e.clientX, e.clientY));
    pinch = null;
    samples = [];
    const start = view.peek();
    let last = at(e.clientX, e.clientY);
    pointerDrag(e, {
      threshold: 3,
      onStart: () => { root.classList.add("is-dragging"); },
      onMove: (p) => {
        if (!interactive()) return;
        const cur = at(p.clientX, p.clientY);
        pointers.set(e.pointerId, cur);
        if (pointers.size >= 2) {
          const [a, b] = [...pointers.values()] as [[number, number], [number, number]];
          const d = Math.hypot(a[0] - b[0], a[1] - b[1]), mid: [number, number] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
          if (pinch && pinch.d > 0) { const v = view.peek(); panBy(mid[0] - pinch.mid[0], mid[1] - pinch.mid[1]); zoomAround(mid[0], mid[1], v.z + Math.log2(d / pinch.d)); }
          pinch = { d, mid };
          last = cur;
          samples = [];
          return;
        }
        pinch = null;
        const dx = cur[0] - last[0], dy = cur[1] - last[1];
        last = cur;
        panBy(dx, dy);
        const tnow = p.event?.timeStamp ?? Date.now();
        samples.push({ t: tnow, dx, dy });
        while (samples.length && tnow - samples[0]!.t > 120) samples.shift();
      },
      onEnd: (p, cancelled) => {
        pointers.delete(e.pointerId);
        pinch = null;
        if (pointers.size) return;
        root.classList.remove("is-dragging");
        justDragged = true;
        later(() => { justDragged = false; }, 0);
        if (cancelled) { setView(start); settle(); return; }
        fling(p.event?.timeStamp);
      },
      onClick: (ev) => {
        pointers.delete(e.pointerId);
        if (onMarker || !tool()) return;
        const [sx, sy] = local(ev);
        addPoint(lngLatAt(sx, sy), sx, sy);
      },
    });
  }
  /** A flung drag glides on and slows down (engine clock: global speed and pause apply). */
  function fling(upAt?: number): void {
    const s0 = samples, span = s0.length > 1 ? s0[s0.length - 1]!.t - s0[0]!.t : 0;
    samples = [];
    // a pointer that rested before letting go does not throw the map
    const rested = upAt != null && s0.length ? upAt - s0[s0.length - 1]!.t > 80 : false;
    if (!moves("inertia") || span <= 0 || rested) { settle(); return; }
    let vx = s0.slice(1).reduce((a, b) => a + b.dx, 0) / span, vy = s0.slice(1).reduce((a, b) => a + b.dy, 0) / span;
    const speed = Math.hypot(vx, vy);
    if (speed < 0.15) { settle(); return; }
    const cap = 3 / speed;
    if (cap < 1) { vx *= cap; vy *= cap; }
    const stop = onFrame((_t, dt) => {
      panBy(vx * dt, vy * dt);
      const k = Math.exp(-dt / 320);
      vx *= k; vy *= k;
      if (Math.hypot(vx, vy) < 0.02) { stop(); if (coast === stop) coast = null; settle(); }
    });
    coast = stop;
  }
  function onWheel(e: WheelEvent): void {
    if (!interactive()) return;
    e.preventDefault();
    halt();
    const unit = e.deltaMode === 1 ? 0.06 : e.ctrlKey ? 0.012 : 0.0028;
    const [sx, sy] = local(e);
    zoomAround(sx, sy, view.peek().z - clamp(e.deltaY, -240, 240) * unit);
    settle();
  }
  function onDblClick(e: MouseEvent): void {
    const tl = tool();
    if (tl === "line" || tl === "polygon") {
      // the two clicks of a double click added the same vertex twice
      const pts = draft.peek();
      if (pts.length >= 2) { const a = pts[pts.length - 1]!, b = pts[pts.length - 2]!; if (distance(a, b) < metersPerPixel(a[1], view.peek().z) * 6) draft.set(pts.slice(0, -1)); }
      finish();
      return;
    }
    if (tl || !interactive() || (e.target as Element).closest?.(".m-map-item, .m-map-controls")) return;
    e.preventDefault();
    void zoomBy(e.shiftKey ? -1 : 1, local(e));
  }
  function onPointerMove(e: PointerEvent): void {
    if (!tool() || !draft.peek().length || e.pointerType === "touch") return;
    const [sx, sy] = local(e);
    hover.set(lngLatAt(sx, sy));
  }
  function onKeyDown(e: KeyboardEvent): void {
    if (e.target !== root) return;
    const tl = tool(), s = sz();
    if (tl) {
      const pts = draft.peek();
      if (e.key === "Escape" && pts.length) { e.preventDefault(); cancelDraw(); return; }
      if (e.key === "Backspace" && pts.length) { e.preventDefault(); draft.set(pts.slice(0, -1)); return; }
      if (e.key === "Enter" && ((tl === "line" && pts.length >= 2) || (tl === "polygon" && pts.length >= 3))) { e.preventDefault(); finish(); return; }
      if (isActivateKey(e)) { e.preventDefault(); addPoint(lngLatAt(s.w / 2, s.h / 2)); return; }
    }
    if (!interactive()) return;
    const step = e.shiftKey ? s.w / 2 : 96;
    const pan: Record<string, [number, number]> = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
    const d = pan[e.key];
    if (d) {
      e.preventDefault();
      const v = view.peek(), w = W(v.z);
      void glide({ x: v.x - d[0] / w, y: v.y - d[1] / w, z: v.z }, { duration: 220 });
      return;
    }
    if (e.key === "+" || e.key === "=") { e.preventDefault(); void zoomBy(1); }
    else if (e.key === "-" || e.key === "_") { e.preventDefault(); void zoomBy(-1); }
    else if (e.key === "Home") { e.preventDefault(); void glide(home, { bump: true }); }
  }

  // ------------------------------------------------------------------ locate me
  const locating = signal(false);
  async function locate(): Promise<void> {
    if (locating.peek()) return;
    locating.set(true);
    try {
      const pos = props.locate ? await props.locate() : await locator().locate();
      const p = toLngLat(pos), acc = (pos as { accuracy?: number }).accuracy ?? 0;
      me.set({ p, acc });
      announce(L().located ?? t`Showing your position`);
      await flyTo(p, Math.max(view.peek().z, 14));
    } catch {
      announce(L().locateFailed ?? t`Your position could not be found`, { politeness: "assertive" });
    } finally { locating.set(false); }
  }

  // ------------------------------------------------------------------ the element
  const ctrl = (): readonly MapControl[] | boolean => props.controls ?? ["zoom"];
  const hasCtrl = (k: MapControl): boolean => { const c = ctrl(); return c === true ? k === "zoom" : has(c, k); };
  const zNow = computed(() => view().z);
  const controls = (): unknown => {
    if (ctrl() === false) return null;
    return h("div", { class: "m-map-controls", role: "group", "aria-label": () => L().controls ?? t`Map controls` },
      hasCtrl("zoom") && h(IconButton, { icon: glyph(plus), label: () => L().zoomIn ?? t`Zoom in`, size: "sm", variant: "raised", disabled: () => zNow() >= maxZ() - 1e-6, onClick: () => { void zoomBy(1).then(settle); } }),
      hasCtrl("zoom") && h(IconButton, { icon: glyph(minus), label: () => L().zoomOut ?? t`Zoom out`, size: "sm", variant: "raised", disabled: () => zNow() <= minZ() + 1e-6, onClick: () => { void zoomBy(-1).then(settle); } }),
      hasCtrl("home") && h(IconButton, { icon: glyph(homeIcon), label: () => L().home ?? t`Back to the start`, size: "sm", variant: "raised", onClick: () => { void glide(home, { bump: true }); } }),
      hasCtrl("locate") && h(IconButton, { icon: glyph(locateIcon), label: () => L().locate ?? t`Show my location`, size: "sm", variant: "raised", class: () => cx(locating() && "is-busy"), "aria-busy": () => (locating() ? "true" : null), onClick: () => { void locate(); } }));
  };
  const svg = h("svg", { class: "m-map-vec", "aria-hidden": "true" }, shapeG, routeG, meG, drawG);
  root = h("div", {
    class: () => cx("m-map", tool() && "is-drawing", !interactive() && "is-static", (props.tiles || props.renderTile) ? "has-tiles" : "is-plain", val(props.class)),
    role: "application", tabindex: "0", "aria-label": () => props.label ?? t`Map`, "aria-roledescription": () => t`map`, "aria-describedby": `${id}-hint`,
    onPointerDown, onPointerMove, onDblClick, onKeyDown, onWheel,
    onPointerLeave: () => hover.set(null),
  },
  tileLayer, heatCanvas, svg, itemsLayer,
  h("span", { class: "m-map-cross", "aria-hidden": "true" }),
  controls,
  () => (tool() ? h("p", { class: "m-map-drawhint", "aria-hidden": "true" }, () => L().drawHint?.(tool()!) ?? drawHint(tool()!)) : null),
  () => (props.attribution ? h("small", { class: "m-map-attr" }, props.attribution) : null),
  h("p", { id: `${id}-hint`, class: "m-sr-only" }, () => L().hint ?? (tool() ? drawHint(tool()!) : t`Arrow keys move the map, + and − zoom, Home goes back to the start. Tab reaches the places.`)),
  probe) as HTMLElement;
  effect(() => { const hh = props.height; setStyle(root, { "--m-map-h": hh == null ? null : typeof hh === "number" ? `${hh}px` : hh }); });
  observeSize(root, ({ width, height }) => {
    if (!width || !height) return;
    const s = size.peek();
    if (Math.abs(s.w - width) < 0.5 && Math.abs(s.h - height) < 0.5) return;
    batch(() => { size.set({ w: width, h: height }); view.set(limit(view.peek())); });
    invalidate();
  });
  // the layers redraw when their data changes
  effect(() => { props.shapes; props.heat; props.markers; props.tiles; props.renderTile; untrack(invalidate); });
  effect(() => { props.tiles; props.renderTile; untrack(redraw); });
  effect(() => { me(); untrack(invalidate); });

  const api: MapViewApi = {
    flyTo, fitBounds: fitTo,
    jumpTo: (c, z) => { halt(); const [x, y] = mercator(c); setView({ x, y, z: z ?? view.peek().z }); settle(); },
    zoomIn: () => zoomBy(1), zoomOut: () => zoomBy(-1),
    panBy: (dx, dy) => { halt(); panBy(dx, dy); settle(); },
    view: () => state(),
    project: (p) => { const [x, y] = mercator(p); return toScreen(x, y); },
    unproject: (px) => lngLatAt(px[0], px[1]),
    locate, redraw, cancelDraw, element: root,
  };
  queueMicrotask(() => props.api?.(api));
  invalidate();
  return root;
}

function drawHint(tl: DrawTool): string {
  switch (tl) {
    case "marker": return t`Click the map, or press Space to put a marker at the centre.`;
    case "circle": return t`Click the centre, then the edge. Space uses the map centre, Escape cancels.`;
    default: return t`Click to add points (Space: the map centre), Enter or double click finishes, Backspace removes the last point, Escape cancels.`;
  }
}
