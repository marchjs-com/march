// Demo footage for the video filters, drawn here with Canvas 2D: no borrowed video, no logos, no text.
// Every scene is a pure function of (time, seed, size), so two canvases made with the same seed show the same frame
// at the same time: "greenscreen", "mask" (the person white on black) and "depth" (near = white) line up pixel for
// pixel with "portrait", which is what the segmentation and depth hooks need.
//   const d = demoScene(canvas, { scene: "city" });   // moves on the motion engine clock, like a video
//   d.setScene("nature"); d.stop();
import { onFrame } from "../motion/engine/clock.ts";
import { clamp } from "../core/util.ts";

export type DemoSceneId = "city" | "nature" | "portrait" | "greenscreen" | "mask" | "depth" | "sport" | "bars";
/** The demo scenes, in menu order. @tr Örnek sahneler. */
export const demoScenes: readonly { id: DemoSceneId; label: string }[] = [
  { id: "city", label: "City at dusk" },
  { id: "nature", label: "Sunrise lake" },
  { id: "portrait", label: "Portrait" },
  { id: "greenscreen", label: "Green screen" },
  { id: "mask", label: "Person mask" },
  { id: "depth", label: "Depth map" },
  { id: "sport", label: "Fast motion" },
  { id: "bars", label: "Test card" },
];

type C2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
export interface DemoSceneOptions {
  scene?: DemoSceneId;
  width?: number;
  height?: number;
  seed?: number;
  /** Camera shake, 0–1 (handheld feel; for stabilization demos). */
  shake?: number;
  /** What the "depth" scene is the depth of. */
  depthOf?: "portrait" | "city";
  /** Seconds added to the shared demo clock. */
  time?: number;
  /** false: draw only when `draw()` is called. */
  autoplay?: boolean;
}
export interface DemoScene {
  canvas: HTMLCanvasElement | OffscreenCanvas;
  stop(): void;
  setScene(name: DemoSceneId): void;
  /** Draw the frame at `t` seconds (default: the shared demo clock). */
  draw(t?: number): void;
  readonly scene: DemoSceneId;
}
export interface DrawOptions { width: number; height: number; seed?: number; shake?: number; depthOf?: "portrait" | "city" }

// ---------- one shared clock for every demo canvas (so mask and colour stay in step) ----------
let clockT = 0, unsub: (() => void) | null = null;
const live = new Set<() => void>();
/** Seconds on the shared demo clock (it runs while any demo scene is live, also while motion is paused). */
export const demoTime = (): number => clockT;
function join(fn: () => void): () => void {
  live.add(fn);
  unsub ??= onFrame((_t, dt) => {
    clockT += Math.min(dt, 100) / 1000;
    for (const f of live) f();
  }, { phase: "update", essential: true });
  return () => {
    live.delete(fn);
    if (!live.size && unsub) { unsub(); unsub = null; }
  };
}

// ---------- seeded numbers ----------
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** A stable 0–1 value for integer coordinates. */
function hash(a: number, b: number, c = 0): number {
  let x = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x632be5ab, 0xc2b2ae35) ^ Math.imul(c + 0x1b873593, 0x27d4eb2f);
  x ^= x >>> 15; x = Math.imul(x, 0x2c1b3c6d); x ^= x >>> 12; x = Math.imul(x, 0x297a2d39); x ^= x >>> 15;
  return (x >>> 0) / 4294967296;
}
const TAU = Math.PI * 2;
const mod = (a: number, n: number): number => ((a % n) + n) % n;
const gray = (v: number): string => { const g = Math.round(clamp(v, 0, 1) * 255); return `rgb(${g},${g},${g})`; };

// layouts depend only on (scene, seed, size): made once
const layouts = new Map<string, unknown>();
function layout<T>(key: string, make: () => T): T {
  let v = layouts.get(key) as T | undefined;
  if (v === undefined) { if (layouts.size > 24) layouts.clear(); layouts.set(key, (v = make())); }
  return v;
}

/** A soft light: a radial falloff added on top ("lighter"). `rgb` like "255,200,140". */
function glow(c: C2D, x: number, y: number, r: number, rgb: string, a: number): void {
  if (r <= 0 || a <= 0) return;
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${rgb},${a})`);
  g.addColorStop(0.25, `rgba(${rgb},${a * 0.45})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}
function vgrad(c: C2D, y0: number, y1: number, stops: readonly (readonly [number, string])[]): CanvasGradient {
  const g = c.createLinearGradient(0, y0, 0, y1);
  for (const [o, col] of stops) g.addColorStop(o, col);
  return g;
}

// ====================================================================================================================
// City at dusk: gradient sky, moon, three parallax layers of buildings with lit windows, street lamps, car lights.
interface Bld { x: number; w: number; h: number; id: number; spire: boolean }
interface CityLayer { blds: Bld[]; total: number; speed: number; cell: number; color: string; depth: number; lit: number; a: number }
const CITY_LAYERS = [
  { min: 0.22, max: 0.5, wmin: 30, wmax: 70, speed: 5, cell: 7, color: "#2c3160", depth: 0.3, lit: 0.26, a: 0.5 },
  { min: 0.16, max: 0.42, wmin: 50, wmax: 110, speed: 14, cell: 10, color: "#1a1c3d", depth: 0.55, lit: 0.32, a: 0.78 },
  { min: 0.1, max: 0.3, wmin: 90, wmax: 170, speed: 34, cell: 13, color: "#0c0d21", depth: 0.8, lit: 0.36, a: 1 },
] as const;
const WIN_COLORS = ["#ffd27a", "#ffe9b8", "#ffb35c", "#cfe6ff"] as const;
function cityLayout(seed: number, w: number, h: number) {
  return layout(`city:${seed}:${w}x${h}`, () => {
    const r = mulberry32(seed), s = h / 540;
    const layers: CityLayer[] = CITY_LAYERS.map((d, li) => {
      const blds: Bld[] = [];
      let x = 0;
      while (x < w + d.wmax * s * 2) {
        const bw = (d.wmin + r() * (d.wmax - d.wmin)) * s;
        blds.push({ x, w: bw, h: (d.min + r() * (d.max - d.min)) * h, id: li * 1000 + blds.length, spire: r() < 0.18 });
        x += bw + r() * 5 * s;
      }
      return { blds, total: x, speed: d.speed * s, cell: d.cell * s, color: d.color, depth: d.depth, lit: d.lit, a: d.a };
    });
    const stars = Array.from({ length: 90 }, () => ({ x: r() * w, y: r() * h * 0.42, r: (0.5 + r() * 1.1) * s, ph: r() * TAU }));
    const cars = Array.from({ length: 8 }, (_, i) => ({ lane: i % 2, ph: r(), speed: (70 + r() * 90) * s }));
    return { layers, stars, cars };
  });
}
function drawCity(c: C2D, t: number, w: number, h: number, seed: number, depth: boolean): void {
  const L = cityLayout(seed, w, h), s = h / 540, ground = h * 0.8;
  // sky
  c.fillStyle = depth ? "#000" : vgrad(c, 0, ground, [[0, "#0a0f33"], [0.45, "#33296a"], [0.75, "#b8507a"], [1, "#ffad6b"]]);
  c.fillRect(0, 0, w, ground);
  if (!depth) {
    c.globalCompositeOperation = "lighter";
    for (const st of L.stars) {
      c.globalAlpha = 0.35 + 0.35 * Math.sin(t * 1.7 + st.ph);
      c.fillStyle = "#fff";
      c.fillRect(st.x, st.y, st.r, st.r);
    }
    c.globalAlpha = 1;
    const mx = w * 0.8, my = h * 0.2, mr = h * 0.045;
    glow(c, mx, my, mr * 5, "255,236,205", 0.28);
    c.globalCompositeOperation = "source-over";
    c.fillStyle = "#fff3da";
    c.beginPath(); c.arc(mx, my, mr, 0, TAU); c.fill();
    c.fillStyle = "rgba(170,150,130,0.18)";
    for (const [dx, dy, rr] of [[-0.3, -0.2, 0.22], [0.25, 0.15, 0.3], [-0.1, 0.4, 0.15]] as const) {
      c.beginPath(); c.arc(mx + dx * mr, my + dy * mr, rr * mr, 0, TAU); c.fill();
    }
  }
  // buildings, far to near
  L.layers.forEach((ly, li) => {
    const off = mod(t * ly.speed, ly.total), cell = ly.cell;
    const xs = ly.blds.map((b) => { let x = b.x - off; if (x + b.w < 0) x += ly.total; return x; });
    c.fillStyle = depth ? gray(ly.depth) : ly.color;
    ly.blds.forEach((b, i) => {
      const x = xs[i]!;
      if (x > w) return;
      c.fillRect(x, ground - b.h, b.w, b.h);
      if (b.spire) c.fillRect(x + b.w / 2 - s, ground - b.h - 18 * s, 2 * s, 18 * s);
    });
    if (depth) return;
    // windows, one colour at a time
    const ww = cell * 0.5, wh = cell * 0.6;
    c.globalAlpha = ly.a;
    WIN_COLORS.forEach((col, ci) => {
      c.fillStyle = col;
      ly.blds.forEach((b, i) => {
        const x = xs[i]!;
        if (x > w || x + b.w < 0) return;
        const cols = Math.floor((b.w - cell * 0.4) / cell), rows = Math.floor((b.h - cell) / cell);
        const x0 = x + (b.w - cols * cell) / 2 + (cell - ww) / 2;
        for (let gy = 0; gy < rows; gy++) for (let gx = 0; gx < cols; gx++) {
          if (Math.floor(hash(b.id, gx, gy + seed * 977) * 4) !== ci) continue;
          let on = hash(gx, gy, b.id + seed) < ly.lit;
          const f = hash(b.id + 7, gx * 31 + gy, seed);
          if (f < 0.03 && Math.sin(t * 0.5 + f * 900) > 0.55) on = !on;
          if (on) c.fillRect(x0 + gx * cell, ground - b.h + cell * 0.6 + gy * cell, ww, wh);
        }
      });
    });
    c.globalAlpha = 1;
    // red warning lights on the tallest buildings of the near layers
    if (li > 0) {
      c.globalCompositeOperation = "lighter";
      const blink = Math.sin(t * TAU * 0.8 + li) > 0 ? 1 : 0.25;
      ly.blds.forEach((b, i) => {
        const x = xs[i]!;
        if (!b.spire || x > w || x + b.w < 0) return;
        glow(c, x + b.w / 2, ground - b.h - 18 * s, 9 * s, "255,60,50", 0.9 * blink);
      });
      c.globalCompositeOperation = "source-over";
    }
    if (li === 0) { // haze over the far layer
      c.fillStyle = vgrad(c, ground - h * 0.3, ground, [[0, "rgba(255,150,130,0)"], [1, "rgba(255,150,130,0.22)"]]);
      c.fillRect(0, ground - h * 0.3, w, h * 0.3);
    }
  });
  // street
  c.fillStyle = depth ? vgrad(c, ground, h, [[0, gray(0.85)], [1, gray(1)]]) : "#0a0a16";
  c.fillRect(0, ground, w, h - ground);
  if (depth) return;
  c.fillStyle = "#1b1b2c";
  c.fillRect(0, ground, w, 3 * s);
  c.fillStyle = "rgba(255,220,160,0.35)";
  const dash = 60 * s, dOff = mod(t * 90 * s, dash * 2);
  for (let x = -dOff; x < w; x += dash * 2) c.fillRect(x, h * 0.895, dash, 2 * s);
  // street lamps
  const lampGap = 190 * s, lOff = mod(t * 34 * s, lampGap);
  for (let x = -lOff; x < w + lampGap; x += lampGap) {
    c.fillStyle = "#06060f";
    c.fillRect(x - 1.5 * s, ground - 70 * s, 3 * s, 70 * s);
    c.globalCompositeOperation = "lighter";
    glow(c, x, ground - 72 * s, 34 * s, "255,200,120", 0.55);
    glow(c, x, ground - 72 * s, 6 * s, "255,245,220", 1);
    c.globalCompositeOperation = "source-over";
  }
  // cars: tail lights going left (far lane), headlights going right (near lane)
  c.globalCompositeOperation = "lighter";
  for (const car of L.cars) {
    const span = w + 300 * s, far = car.lane === 0;
    const p = mod(car.ph * span + t * car.speed, span) - 150 * s, x = far ? w - p : p;
    const y = far ? h * 0.86 : h * 0.94, gap = (far ? 26 : 38) * s;
    if (far) {
      glow(c, x, y, 16 * s, "255,40,40", 0.7); glow(c, x + gap, y, 16 * s, "255,40,40", 0.7);
    } else {
      glow(c, x, y, 26 * s, "255,245,215", 0.9); glow(c, x + gap, y, 26 * s, "255,245,215", 0.9);
      const beam = c.createLinearGradient(x, 0, x + 160 * s, 0);
      beam.addColorStop(0, "rgba(255,240,200,0.18)"); beam.addColorStop(1, "rgba(255,240,200,0)");
      c.fillStyle = beam;
      c.beginPath(); c.moveTo(x, y - 4 * s); c.lineTo(x + 160 * s, y - 14 * s); c.lineTo(x + 160 * s, y + 16 * s); c.lineTo(x, y + 4 * s); c.fill();
    }
  }
  c.globalCompositeOperation = "source-over";
}

// ====================================================================================================================
// Sunrise lake: sky, rising sun, drifting clouds, layered hills mirrored in the water, swaying grass, birds.
function natureLayout(seed: number, w: number, h: number) {
  return layout(`nature:${seed}:${w}x${h}`, () => {
    const r = mulberry32(seed + 11), s = h / 540;
    const ridges = [0, 1].map(() => Array.from({ length: 4 }, () => ({ f: (0.002 + r() * 0.006) / s, p: r() * TAU, a: 0.4 + r() * 0.6 })));
    const clouds = Array.from({ length: 7 }, () => ({
      x: r() * w, y: h * (0.08 + r() * 0.3), sc: (0.6 + r() * 0.9) * s, v: (4 + r() * 8) * s,
      puffs: Array.from({ length: 5 }, () => ({ dx: (r() - 0.5) * 140, dy: (r() - 0.5) * 24, rx: 40 + r() * 50, ry: 16 + r() * 14 })),
    }));
    const grass = Array.from({ length: 170 }, () => ({ x: r() * w, hgt: (0.05 + r() * 0.1) * h, ph: r() * TAU, tone: r() }));
    const birds = Array.from({ length: 5 }, () => ({ ph: r(), y: h * (0.18 + r() * 0.2), v: (40 + r() * 30) * s, f: 6 + r() * 3, sz: (6 + r() * 5) * s }));
    return { ridges, clouds, grass, birds };
  });
}
function drawNature(c: C2D, t: number, w: number, h: number, seed: number): void {
  const N = natureLayout(seed, w, h), s = h / 540, H = h * 0.6, bank = h * 0.86;
  const sunX = w * 0.42, sunY = H - h * (0.08 + 0.1 * (0.5 - 0.5 * Math.cos(t * TAU / 60)));
  // sky
  c.fillStyle = vgrad(c, 0, H, [[0, "#26437f"], [0.45, "#8a6c9e"], [0.75, "#f0927a"], [1, "#ffd592"]]);
  c.fillRect(0, 0, w, H);
  c.globalCompositeOperation = "lighter";
  glow(c, sunX, sunY, h * 0.45, "255,200,140", 0.45);
  glow(c, sunX, sunY, h * 0.09, "255,240,210", 0.9);
  c.globalCompositeOperation = "source-over";
  c.fillStyle = "#fff6e0";
  c.beginPath(); c.arc(sunX, sunY, h * 0.045, 0, TAU); c.fill();
  // clouds
  for (const cl of N.clouds) {
    const x = mod(cl.x + t * cl.v, w + 300 * s) - 150 * s;
    for (const p of cl.puffs) {
      const px = x + p.dx * cl.sc, py = cl.y + p.dy * cl.sc, rx = p.rx * cl.sc;
      const g = c.createRadialGradient(px, py, 0, px, py, rx);
      g.addColorStop(0, "rgba(255,226,214,0.5)"); g.addColorStop(1, "rgba(255,226,214,0)");
      c.fillStyle = g;
      c.beginPath(); c.ellipse(px, py, rx, p.ry * cl.sc, 0, 0, TAU); c.fill();
    }
  }
  // hills (far, then nearer), each mirrored in the lake
  const ridgeY = (k: number, x: number): number => {
    const comps = N.ridges[k]!;
    let v = 0;
    for (const q of comps) v += q.a * Math.sin(x * q.f + q.p);
    return H - h * (k ? 0.06 : 0.13) - (v / comps.length) * h * (k ? 0.05 : 0.08);
  };
  const ridge = (k: number, mirror: boolean): void => {
    c.beginPath(); c.moveTo(0, H);
    for (let x = 0; x <= w; x += 8 * s) { const y = ridgeY(k, x); c.lineTo(x, mirror ? 2 * H - y : y); }
    c.lineTo(w, H); c.closePath(); c.fill();
  };
  c.fillStyle = "#7d6fa6"; ridge(0, false);
  c.fillStyle = "#4d5f80"; ridge(1, false);
  // mist on the horizon
  c.fillStyle = vgrad(c, H - h * 0.05, H, [[0, "rgba(255,225,205,0)"], [1, "rgba(255,225,205,0.35)"]]);
  c.fillRect(0, H - h * 0.05, w, h * 0.05);
  // lake
  c.fillStyle = vgrad(c, H, bank, [[0, "#f1b48b"], [0.35, "#9a7a9c"], [1, "#2e3f6a"]]);
  c.fillRect(0, H, w, bank - H);
  c.globalAlpha = 0.55;
  c.fillStyle = "#6a5e8e"; ridge(0, true);
  c.fillStyle = "#3a4a6c"; ridge(1, true);
  c.globalAlpha = 1;
  // sun path on the water and ripples
  c.globalCompositeOperation = "lighter";
  for (let i = 0, y = H + 2 * s; y < bank; i++, y += 5 * s) {
    const k = (y - H) / (bank - H), half = (10 + 70 * k) * s * (0.6 + 0.4 * Math.sin(t * 2.2 + i * 1.7));
    c.fillStyle = `rgba(255,214,150,${0.5 * (1 - k)})`;
    c.fillRect(sunX + Math.sin(t * 1.3 + i) * 6 * s - half, y, half * 2, 2 * s);
  }
  c.fillStyle = "rgba(255,255,255,0.07)";
  for (let i = 0; i < 24; i++) {
    const y = H + ((i * 37 + t * 6 * s) % (bank - H)), x = mod(hash(i, 3, seed) * w + t * 10 * s, w);
    c.fillRect(x - 40 * s, y, 80 * s, 1.5 * s);
  }
  c.globalCompositeOperation = "source-over";
  // birds
  c.strokeStyle = "#2b2140"; c.lineWidth = 1.8 * s; c.lineCap = "round";
  for (const b of N.birds) {
    const x = mod(b.ph * (w + 100 * s) + t * b.v, w + 100 * s) - 50 * s, y = b.y + Math.sin(t * 0.6 + b.ph * 9) * h * 0.02;
    const f = Math.sin(t * b.f + b.ph * 20) * b.sz * 0.6;
    c.beginPath(); c.moveTo(x - b.sz, y - f); c.quadraticCurveTo(x - b.sz * 0.4, y - b.sz * 0.25, x, y);
    c.quadraticCurveTo(x + b.sz * 0.4, y - b.sz * 0.25, x + b.sz, y - f); c.stroke();
  }
  // foreground bank and grass
  const bankY = (x: number): number => bank + h * 0.025 * Math.sin(x * 0.006 / s + 1.3) + h * 0.012 * Math.sin(x * 0.017 / s);
  c.fillStyle = "#1c2a1e";
  c.beginPath(); c.moveTo(0, h);
  for (let x = 0; x <= w; x += 10 * s) c.lineTo(x, bankY(x));
  c.lineTo(w, h); c.closePath(); c.fill();
  c.lineWidth = 2 * s;
  for (const g of N.grass) {
    const by = bankY(g.x), sway = 0.16 * Math.sin(t * 1.5 + g.x * 0.01 / s) + 0.05 * Math.sin(t * 3.3 + g.ph);
    const tx = g.x + Math.sin(sway) * g.hgt, ty = by - Math.cos(sway) * g.hgt;
    c.strokeStyle = g.tone > 0.8 ? "#b0905a" : g.tone > 0.4 ? "#33502e" : "#24391f";
    c.beginPath(); c.moveTo(g.x, by + 4 * s); c.quadraticCurveTo(g.x + sway * g.hgt * 0.3, by - g.hgt * 0.5, tx, ty); c.stroke();
  }
}

// ====================================================================================================================
// The person (portrait, greenscreen, mask, depth share these exact shapes)
interface Pose { cx: number; s: number; hx: number; hy: number; tilt: number; mouth: number; blink: number; h: number }
function pose(t: number, w: number, h: number, seed: number): Pose {
  const s = h / 540, ph = (seed % 97) * 0.37;
  const talking = 0.5 + 0.5 * Math.sin(t * TAU / 7 + ph) > 0.22 ? 1 : 0;
  const syl = Math.max(0, Math.sin(t * TAU * 4.5 + Math.sin(t * 2.1) * 1.5));
  const mouth = talking * Math.pow(syl, 0.8) * (0.55 + 0.45 * Math.sin(t * TAU * 0.7 + ph) ** 2);
  const tilt = 0.045 * Math.sin(t * TAU * 0.23 + ph) + 0.015 * Math.sin(t * TAU * 1.1) * talking;
  const nod = 3 * s * Math.sin(t * TAU * 0.9 + ph) * talking;
  const bt = mod(t + ph, 3.9), blink = bt < 0.14 ? Math.sin((bt / 0.14) * Math.PI) : 0;
  const cx = w * 0.5, pivotY = h - 222 * s;
  // head centre turns around the neck
  const dy = -110 * s;
  return { cx, s, h, tilt, mouth, blink, hx: cx - Math.sin(tilt) * dy, hy: pivotY + Math.cos(tilt) * dy + nod };
}
const HEAD = { rx: 86, ry: 110 }, HAIR = { y: -6, rx: 94, ry: 114 };
function torsoPath(c: C2D, p: Pose): void {
  const { cx, s, h } = p;
  c.moveTo(cx - 290 * s, h + 2);
  c.bezierCurveTo(cx - 280 * s, h - 90 * s, cx - 240 * s, h - 140 * s, cx - 150 * s, h - 160 * s);
  c.bezierCurveTo(cx - 90 * s, h - 172 * s, cx - 60 * s, h - 185 * s, cx - 42 * s, h - 200 * s);
  c.lineTo(cx + 42 * s, h - 200 * s);
  c.bezierCurveTo(cx + 60 * s, h - 185 * s, cx + 90 * s, h - 172 * s, cx + 150 * s, h - 160 * s);
  c.bezierCurveTo(cx + 240 * s, h - 140 * s, cx + 280 * s, h - 90 * s, cx + 290 * s, h + 2);
  c.closePath();
}
function headSpace(c: C2D, p: Pose): void { c.translate(p.hx, p.hy); c.rotate(p.tilt); }
/** The whole outline as one path (all parts clockwise, so they join under nonzero fill). */
function silhouette(c: C2D, p: Pose): void {
  const s = p.s;
  c.beginPath();
  torsoPath(c, p);
  c.rect(p.cx - 38 * s, p.h - 260 * s, 76 * s, 80 * s);
  c.save(); headSpace(c, p);
  c.moveTo(HEAD.rx * s, 0); // each ellipse its own subpath (no joining line)
  c.ellipse(0, 0, HEAD.rx * s, HEAD.ry * s, 0, 0, TAU);
  c.moveTo(HAIR.rx * s, HAIR.y * s);
  c.ellipse(0, HAIR.y * s, HAIR.rx * s, HAIR.ry * s * 0.98, 0, 0, TAU);
  c.restore();
}
function drawPerson(c: C2D, p: Pose): void {
  const s = p.s, { cx, h } = p;
  // back hair (frames the face)
  c.save(); headSpace(c, p);
  c.fillStyle = "#24170f";
  c.beginPath(); c.ellipse(0, HAIR.y * s, HAIR.rx * s, HAIR.ry * s * 0.98, 0, 0, TAU); c.fill();
  c.restore();
  // neck
  c.fillStyle = vgrad(c, h - 260 * s, h - 180 * s, [[0, "#8e5d45"], [1, "#b47e60"]]);
  c.fillRect(cx - 38 * s, h - 260 * s, 76 * s, 80 * s);
  // jacket and shirt
  const jg = c.createLinearGradient(cx - 290 * s, 0, cx + 290 * s, 0);
  jg.addColorStop(0, "#3a4f78"); jg.addColorStop(0.55, "#24324f"); jg.addColorStop(1, "#151d30");
  c.fillStyle = jg;
  c.beginPath(); torsoPath(c, p); c.fill();
  c.fillStyle = "#e9e3d8";
  c.beginPath(); c.moveTo(cx - 42 * s, h - 200 * s); c.lineTo(cx + 42 * s, h - 200 * s); c.lineTo(cx, h - 120 * s); c.closePath(); c.fill();
  c.strokeStyle = "rgba(255,210,170,0.55)"; c.lineWidth = 3 * s; // rim light on the right shoulder
  c.beginPath(); c.moveTo(cx + 60 * s, h - 186 * s); c.bezierCurveTo(cx + 90 * s, h - 172 * s, cx + 160 * s, h - 160 * s, cx + 240 * s, h - 138 * s); c.stroke();
  // head
  c.save(); headSpace(c, p);
  const rx = HEAD.rx * s, ry = HEAD.ry * s;
  c.fillStyle = "#b07a5c";
  for (const side of [-1, 1]) { c.beginPath(); c.ellipse(side * rx * 0.98, 4 * s, 12 * s, 22 * s, 0, 0, TAU); c.fill(); }
  const sk = c.createRadialGradient(-rx * 0.3, -ry * 0.25, rx * 0.1, 0, 0, ry * 1.05);
  sk.addColorStop(0, "#f4cba8"); sk.addColorStop(0.55, "#d29b76"); sk.addColorStop(1, "#8c5a43");
  c.fillStyle = sk;
  c.beginPath(); c.ellipse(0, 0, rx, ry, 0, 0, TAU); c.fill();
  // hair on top
  c.fillStyle = "#2a1b12";
  c.beginPath();
  c.ellipse(0, HAIR.y * s, HAIR.rx * s, HAIR.ry * s * 0.98, 0, Math.PI * 1.03, Math.PI * 1.97);
  c.quadraticCurveTo(rx * 0.55, -ry * 0.72, 0, -ry * 0.6);
  c.quadraticCurveTo(-rx * 0.6, -ry * 0.5, -HAIR.rx * s * 0.999, HAIR.y * s - HAIR.ry * s * 0.1);
  c.fill();
  // eyes, brows, nose, mouth
  for (const side of [-1, 1]) {
    c.fillStyle = "#2a1c17";
    c.beginPath(); c.ellipse(side * 32 * s, -10 * s, 9 * s, Math.max(0.5, 5.5 * s * (1 - p.blink)), 0, 0, TAU); c.fill();
    if (p.blink < 0.5) { c.fillStyle = "rgba(255,255,255,0.8)"; c.fillRect(side * 32 * s - 3 * s, -13 * s, 2.5 * s, 2.5 * s); }
    c.strokeStyle = "#3a2418"; c.lineWidth = 4 * s; c.lineCap = "round";
    c.beginPath(); c.moveTo(side * 20 * s, -30 * s); c.quadraticCurveTo(side * 33 * s, -36 * s - p.mouth * 2 * s, side * 46 * s, -29 * s); c.stroke();
  }
  c.strokeStyle = "rgba(120,70,50,0.5)"; c.lineWidth = 3 * s;
  c.beginPath(); c.moveTo(4 * s, -2 * s); c.quadraticCurveTo(12 * s, 22 * s, 2 * s, 28 * s); c.stroke();
  c.fillStyle = "#5e2424";
  c.beginPath(); c.ellipse(0, 54 * s, 21 * s * (1 - 0.2 * p.mouth), 3 * s + 13 * s * p.mouth, 0, 0, TAU); c.fill();
  c.strokeStyle = "#a0524a"; c.lineWidth = 2.5 * s;
  c.beginPath(); c.ellipse(0, 54 * s, 22 * s * (1 - 0.2 * p.mouth), 4 * s + 13 * s * p.mouth, 0, 0, TAU); c.stroke();
  // shadow side and rim light
  const sh = c.createLinearGradient(-rx, 0, rx, 0);
  sh.addColorStop(0, "rgba(60,30,30,0)"); sh.addColorStop(0.55, "rgba(60,30,30,0)"); sh.addColorStop(1, "rgba(50,22,28,0.4)");
  c.fillStyle = sh;
  c.beginPath(); c.ellipse(0, 0, rx, ry, 0, 0, TAU); c.fill();
  c.globalCompositeOperation = "lighter";
  c.strokeStyle = "rgba(255,200,160,0.55)"; c.lineWidth = 4 * s;
  c.beginPath(); c.ellipse(0, HAIR.y * s, HAIR.rx * s - 2 * s, HAIR.ry * s * 0.98 - 2 * s, 0, -Math.PI * 0.42, Math.PI * 0.3); c.stroke();
  c.globalCompositeOperation = "source-over";
  c.restore();
}
function drawPersonDepth(c: C2D, p: Pose): void {
  const s = p.s, { cx, h } = p;
  c.save(); headSpace(c, p);
  c.fillStyle = gray(0.62);
  c.beginPath(); c.ellipse(0, HAIR.y * s, HAIR.rx * s, HAIR.ry * s * 0.98, 0, 0, TAU); c.fill();
  c.restore();
  c.fillStyle = gray(0.74);
  c.fillRect(cx - 38 * s, h - 260 * s, 76 * s, 80 * s);
  const tg = c.createRadialGradient(cx, h - 60 * s, 20 * s, cx, h - 60 * s, 300 * s);
  tg.addColorStop(0, gray(0.86)); tg.addColorStop(1, gray(0.64));
  c.fillStyle = tg;
  c.beginPath(); torsoPath(c, p); c.fill();
  c.save(); headSpace(c, p);
  const hg = c.createRadialGradient(4 * s, 12 * s, 4 * s, 0, 0, HEAD.ry * s);
  hg.addColorStop(0, gray(1)); hg.addColorStop(0.6, gray(0.9)); hg.addColorStop(1, gray(0.7));
  c.fillStyle = hg;
  c.beginPath(); c.ellipse(0, 0, HEAD.rx * s, HEAD.ry * s, 0, 0, TAU); c.fill();
  c.restore();
}
function portraitLayout(seed: number, w: number, h: number) {
  return layout(`portrait:${seed}:${w}x${h}`, () => {
    const r = mulberry32(seed + 23), s = h / 540, tones = ["255,190,120", "255,150,90", "120,200,255", "255,230,180", "200,140,255"];
    return Array.from({ length: 28 }, () => ({
      x: r() * w, y: r() * h * 0.85, r: (16 + r() * 44) * s, a: 0.14 + r() * 0.26, rgb: tones[Math.floor(r() * tones.length)]!,
      vx: (r() - 0.5) * 8 * s, ph: r() * TAU,
    }));
  });
}
function drawPortraitBack(c: C2D, t: number, w: number, h: number, seed: number): void {
  c.fillStyle = vgrad(c, 0, h, [[0, "#3b2a40"], [0.6, "#25203a"], [1, "#16142a"]]);
  c.fillRect(0, 0, w, h);
  c.globalCompositeOperation = "lighter";
  glow(c, w * 0.15, h * 0.3, h * 0.6, "255,170,110", 0.18);
  for (const b of portraitLayout(seed, w, h)) {
    const x = mod(b.x + t * b.vx, w + b.r * 2) - b.r, y = b.y + Math.sin(t * 0.4 + b.ph) * 4;
    const a = b.a * (0.8 + 0.2 * Math.sin(t * 0.9 + b.ph));
    const g = c.createRadialGradient(x, y, 0, x, y, b.r);
    g.addColorStop(0, `rgba(${b.rgb},${a * 0.8})`); g.addColorStop(0.8, `rgba(${b.rgb},${a})`); g.addColorStop(1, `rgba(${b.rgb},0)`);
    c.fillStyle = g;
    c.beginPath(); c.arc(x, y, b.r, 0, TAU); c.fill();
  }
  c.globalCompositeOperation = "source-over";
}
function drawGreenBack(c: C2D, w: number, h: number): void {
  c.fillStyle = "#14b04a";
  c.fillRect(0, 0, w, h);
  glow(c, w * 0.35, h * 0.35, h * 0.9, "120,255,150", 0.16); // a hot spot from the key light
  const v = c.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, w * 0.7);
  v.addColorStop(0, "rgba(0,40,10,0)"); v.addColorStop(1, "rgba(0,40,10,0.35)");
  c.fillStyle = v;
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 5; i++) { // soft fabric folds
    const x = w * (0.1 + i * 0.2), g = c.createLinearGradient(x - 40, 0, x + 40, 0);
    g.addColorStop(0, "rgba(0,30,0,0)"); g.addColorStop(0.5, "rgba(0,30,0,0.08)"); g.addColorStop(1, "rgba(0,30,0,0)");
    c.fillStyle = g; c.fillRect(x - 40, 0, 80, h);
  }
}

// ====================================================================================================================
// Fast motion: a runner and a bouncing ball across fast-scrolling stadium stripes.
const STRIPES = ["#e94f37", "#f6c85f", "#2e86ab", "#f4f1de", "#3bb273", "#7b2cbf"] as const;
function drawSport(c: C2D, t: number, w: number, h: number, seed: number): void {
  const s = h / 540, track = h * 0.58;
  c.fillStyle = vgrad(c, 0, h * 0.3, [[0, "#5aa9e6"], [1, "#a9d6f5"]]);
  c.fillRect(0, 0, w, h * 0.3);
  // crowd (parallax), boards, track
  const crowdOff = t * 420 * s, dot = 9 * s;
  for (let row = 0; row < 7; row++) for (let i = -1; i < w / dot + 1; i++) {
    const k = Math.floor(crowdOff / dot) + i, x = i * dot - mod(crowdOff, dot);
    c.fillStyle = STRIPES[Math.floor(hash(k, row, seed) * STRIPES.length)]!;
    c.globalAlpha = 0.55;
    c.fillRect(x, h * 0.3 + row * dot, dot - 1.5 * s, dot - 1.5 * s);
  }
  c.globalAlpha = 1;
  const sw = 44 * s, bOff = t * 700 * s;
  for (let i = -1; i < w / sw + 1; i++) {
    const k = Math.floor(bOff / sw) + i;
    c.fillStyle = STRIPES[mod(k, STRIPES.length)]!;
    c.fillRect(i * sw - mod(bOff, sw), h * 0.3 + 7 * dot, sw, track - h * 0.3 - 7 * dot);
  }
  c.fillStyle = "#c5553d";
  c.fillRect(0, track, w, h - track);
  c.fillStyle = "rgba(255,255,255,0.85)";
  for (const y of [0.66, 0.78, 0.92]) c.fillRect(0, h * y, w, 3 * s);
  const mOff = t * 1000 * s, mGap = 240 * s;
  for (let x = -mod(mOff, mGap); x < w; x += mGap) c.fillRect(x, track, 4 * s, h - track);
  // ball: bounces across, right to left
  const span = w + 200 * s, bx = w + 100 * s - mod(t * 1.1 * w, span), bounce = Math.abs(Math.sin(t * Math.PI * 2.2));
  const by = h * 0.9 - bounce * h * 0.28, br = 18 * s;
  c.fillStyle = "rgba(0,0,0,0.25)";
  c.beginPath(); c.ellipse(bx, h * 0.9 + br, br * (1.2 - bounce * 0.5), br * 0.3, 0, 0, TAU); c.fill();
  c.fillStyle = "#fafafa";
  c.beginPath(); c.arc(bx, by, br, 0, TAU); c.fill();
  c.strokeStyle = "#d62828"; c.lineWidth = 3 * s;
  c.beginPath(); c.arc(bx, by, br * 0.7, t * 9, t * 9 + Math.PI); c.stroke();
  // runner (stick figure with volume), running in place while the world scrolls
  const rx = w * 0.42 + Math.sin(t * 0.5) * w * 0.08, hip = h * 0.72, ph = t * TAU * 2.6, L = 52 * s;
  c.fillStyle = "rgba(0,0,0,0.22)";
  c.beginPath(); c.ellipse(rx, h * 0.92, 50 * s, 8 * s, 0, 0, TAU); c.fill();
  c.lineCap = "round"; c.lineJoin = "round";
  const limb = (x: number, y: number, a1: number, a2: number, len: number, col: string, wd: number): void => {
    const kx = x + Math.sin(a1) * len, ky = y + Math.cos(a1) * len;
    c.strokeStyle = col; c.lineWidth = wd;
    c.beginPath(); c.moveTo(x, y); c.lineTo(kx, ky); c.lineTo(kx + Math.sin(a1 + a2) * len, ky + Math.cos(a1 + a2) * len); c.stroke();
  };
  const bobY = hip - Math.abs(Math.sin(ph)) * 6 * s, sh = bobY - 70 * s;
  for (const side of [1, -1]) { // far limbs first, darker
    const leg = Math.sin(ph + (side > 0 ? 0 : Math.PI)), arm = -leg;
    const col = side > 0 ? "#6b4226" : "#8d5a3b";
    limb(rx, bobY, leg * 0.8, -Math.max(0, -leg) * 1.4 - 0.25, L, col, 13 * s);
    limb(rx + 8 * s, sh, arm * 0.9, -1.4, L * 0.62, col, 10 * s);
  }
  c.strokeStyle = "#ffd23f"; c.lineWidth = 26 * s;
  c.beginPath(); c.moveTo(rx, bobY - 6 * s); c.lineTo(rx + 10 * s, sh); c.stroke();
  c.fillStyle = "#1d3557";
  c.beginPath(); c.arc(rx, bobY, 15 * s, 0, TAU); c.fill();
  c.fillStyle = "#8d5a3b";
  c.beginPath(); c.arc(rx + 16 * s, sh - 24 * s, 16 * s, 0, TAU); c.fill();
}

// ====================================================================================================================
// Test card: 75 % colour bars, reverse bars, ramps, a step wedge, a moving sweep and a turning hand.
const BARS = ["#bfbfbf", "#bfbf00", "#00bfbf", "#00bf00", "#bf00bf", "#bf0000", "#0000bf"] as const;
const REV = ["#0000bf", "#131313", "#bf00bf", "#131313", "#00bfbf", "#131313", "#bfbfbf"] as const;
function drawBars(c: C2D, t: number, w: number, h: number): void {
  const bw = w / 7, s = h / 540;
  BARS.forEach((col, i) => { c.fillStyle = col; c.fillRect(Math.floor(i * bw), 0, Math.ceil(bw) + 1, h * 0.58); });
  REV.forEach((col, i) => { c.fillStyle = col; c.fillRect(Math.floor(i * bw), h * 0.58, Math.ceil(bw) + 1, h * 0.08); });
  const ramp = (y: number, hh: number, stops: readonly string[]): void => {
    const g = c.createLinearGradient(0, 0, w, 0);
    stops.forEach((col, i) => g.addColorStop(i / (stops.length - 1), col));
    c.fillStyle = g; c.fillRect(0, y, w, hh);
  };
  ramp(h * 0.66, h * 0.08, ["#000", "#fff"]);
  ramp(h * 0.74, h * 0.05, ["#f00", "#ff0", "#0f0", "#0ff", "#00f", "#f0f", "#f00"]);
  ramp(h * 0.79, h * 0.04, ["#000", "#f00"]);
  ramp(h * 0.83, h * 0.04, ["#000", "#0f0"]);
  ramp(h * 0.87, h * 0.04, ["#000", "#00f"]);
  for (let i = 0; i <= 10; i++) { c.fillStyle = gray(i / 10); c.fillRect(Math.floor(i * w / 11), h * 0.91, Math.ceil(w / 11) + 1, h * 0.09); }
  // a turning hand in a circle (shows motion and dropped frames)
  const cx = w / 2, cy = h * 0.29, r = h * 0.17;
  c.fillStyle = "#101010";
  c.beginPath(); c.arc(cx, cy, r, 0, TAU); c.fill();
  c.strokeStyle = "#e6e6e6"; c.lineWidth = 2 * s;
  c.beginPath(); c.arc(cx, cy, r, 0, TAU); c.stroke();
  for (let i = 0; i < 12; i++) {
    const a = i * TAU / 12;
    c.beginPath(); c.moveTo(cx + Math.cos(a) * r * 0.82, cy + Math.sin(a) * r * 0.82); c.lineTo(cx + Math.cos(a) * r * 0.95, cy + Math.sin(a) * r * 0.95); c.stroke();
  }
  const a = t * TAU / 4 - Math.PI / 2;
  c.lineWidth = 4 * s; c.strokeStyle = "#ffffff";
  c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a) * r * 0.8, cy + Math.sin(a) * r * 0.8); c.stroke();
  // a sweep line across the whole card every 4 s
  const x = mod(t / 4, 1) * w;
  c.globalCompositeOperation = "lighter";
  const g = c.createLinearGradient(x - 30 * s, 0, x + 4 * s, 0);
  g.addColorStop(0, "rgba(255,255,255,0)"); g.addColorStop(0.85, "rgba(255,255,255,0.25)"); g.addColorStop(1, "rgba(255,255,255,0.7)");
  c.fillStyle = g; c.fillRect(x - 30 * s, 0, 34 * s, h);
  c.globalCompositeOperation = "source-over";
}

// ====================================================================================================================
/** Draw one frame of a scene at `t` seconds. Pure: same (scene, t, seed, size) → same picture. @tr Sahnenin bir karesi. */
export function drawDemoScene(c: C2D, scene: DemoSceneId, t: number, o: DrawOptions): void {
  const w = o.width, h = o.height, seed = o.seed ?? 1, shake = o.shake ?? 0;
  c.save();
  c.globalAlpha = 1; c.globalCompositeOperation = "source-over";
  c.fillStyle = "#000"; c.fillRect(0, 0, w, h);
  if (shake > 0) { // handheld: layered slow and quick wobble, a slight roll, scaled up to hide the edges
    const k = shake * h / 540, q = (f: number, p: number): number => Math.sin(t * f + p + seed);
    const dx = k * (9 * q(2.1, 0) + 5 * q(5.3, 1.7) + 3 * q(11.7, 4.1)), dy = k * (7 * q(1.7, 2.2) + 4 * q(6.1, 0.4) + 2 * q(13.3, 3));
    c.translate(w / 2 + dx, h / 2 + dy); c.rotate(shake * 0.006 * q(1.3, 5)); c.scale(1 + shake * 0.05, 1 + shake * 0.05); c.translate(-w / 2, -h / 2);
  }
  const p = (): Pose => pose(t, w, h, seed);
  switch (scene) {
    case "city": drawCity(c, t, w, h, seed, false); break;
    case "nature": drawNature(c, t, w, h, seed); break;
    case "portrait": drawPortraitBack(c, t, w, h, seed); drawPerson(c, p()); break;
    case "greenscreen": {
      const ps = p();
      drawGreenBack(c, w, h);
      c.save(); c.translate(22 * ps.s, 6 * ps.s); c.fillStyle = "rgba(0,30,10,0.18)"; silhouette(c, ps); c.fill(); c.restore();
      drawPerson(c, ps);
      c.save(); silhouette(c, ps); c.clip(); // green spill on the edges
      c.strokeStyle = "rgba(60,210,90,0.32)"; c.lineWidth = 12 * ps.s; c.stroke();
      c.restore();
      break;
    }
    case "mask": c.fillStyle = "#000"; c.fillRect(0, 0, w, h); c.fillStyle = "#fff"; silhouette(c, p()); c.fill(); break;
    case "depth":
      if (o.depthOf === "city") drawCity(c, t, w, h, seed, true);
      else { c.fillStyle = vgrad(c, 0, h, [[0, gray(0.08)], [1, gray(0.28)]]); c.fillRect(0, 0, w, h); drawPersonDepth(c, p()); }
      break;
    case "sport": drawSport(c, t, w, h, seed); break;
    case "bars": drawBars(c, t, w, h); break;
    default: throw new Error(`demoScene: unknown scene "${String(scene)}"`);
  }
  c.restore();
}

/** Moving demo footage on a canvas (2D), on the motion engine clock. @tr Örnek görüntü. */
export function demoScene(canvas: HTMLCanvasElement | OffscreenCanvas, o: DemoSceneOptions = {}): DemoScene {
  const w = o.width ?? 960, h = o.height ?? 540;
  canvas.width = w; canvas.height = h;
  const c = (canvas as HTMLCanvasElement).getContext("2d") as C2D | null;
  if (!c) throw new Error("demoScene: no 2D context");
  let scene: DemoSceneId = o.scene ?? "city";
  const d: DrawOptions = { width: w, height: h, seed: o.seed ?? 1, shake: o.shake ?? 0, ...(o.depthOf ? { depthOf: o.depthOf } : {}) };
  const draw = (t?: number): void => drawDemoScene(c, scene, t ?? clockT + (o.time ?? 0), d);
  let leave: () => void = o.autoplay === false ? () => {} : join(() => draw());
  draw();
  return {
    canvas, draw,
    get scene() { return scene; },
    setScene(name) { scene = name; draw(); },
    stop() { leave(); leave = () => {}; },
  };
}
/** The person mask (white on black) that matches a "portrait"/"greenscreen" scene with the same seed. */
export const demoMask = (canvas: HTMLCanvasElement | OffscreenCanvas, o: Omit<DemoSceneOptions, "scene"> = {}): DemoScene =>
  demoScene(canvas, { ...o, scene: "mask" });
/** The depth map (near = white) that matches "portrait" (or "city" with depthOf: "city") with the same seed. */
export const demoDepth = (canvas: HTMLCanvasElement | OffscreenCanvas, o: Omit<DemoSceneOptions, "scene"> = {}): DemoScene =>
  demoScene(canvas, { ...o, scene: "depth" });
