// Lower third: a two-line name / title card that slides, wipes or fades in at `inAt` and out at `outAt` seconds
// (or follows a `progress` 0–1 when timing is "progress"); the name leads, the title follows a beat later.
// Styles: bar (dark panel, accent stripe and title band), glass (frosted panel over a blur of the picture), underline
// (bare text over an accent rule).
import { defineVideoFilter, type FilterContext } from "../filter.ts";
import { fontOf, layerCache, layerUniforms, LAYER, measurer, paint, placeIn, rgba, roundRect, type Drawn } from "../overlay-kit.ts";
import { clamp } from "../../core/util.ts";

interface LowerThirdParams {
  name: string; title: string; style: "bar" | "glass" | "underline"; accent: string; color: string; size: number; family: string;
  position: [number, number]; transition: "slide" | "wipe" | "fade"; timing: "time" | "progress"; inAt: number; outAt: number; duration: number;
  progress: number; opacity: number;
}
const cache = layerCache(6);
const light = (hex: string): boolean => { const n = parseInt(String(hex).replace("#", "").padEnd(6, "f").slice(0, 6), 16) || 0; return ((n >> 16) & 255) * 0.299 + ((n >> 8) & 255) * 0.587 + (n & 255) * 0.114 > 150; };

function card(p: LowerThirdParams, ctx: FilterContext): Drawn | null {
  if (!p.name && !p.title) return null;
  const H = ctx.height, px = (p.size / 100) * H, tpx = px * 0.6;
  return cache(JSON.stringify([p.name, p.title, p.style, p.accent, p.color, p.size, p.family, ctx.width, H]), () => {
    const m = measurer();
    if (!m) return null;
    const nf = fontOf(700, px, p.family), tf = fontOf(500, tpx, p.family);
    m.font = nf; const nw = p.name ? m.measureText(p.name).width : 0;
    m.font = tf; const tw = p.title ? m.measureText(p.title).width : 0;
    const padX = px * 0.55, stripe = p.style === "bar" ? px * 0.14 : 0;
    const nh = p.name ? px * 1.45 : 0, th = p.title ? tpx * 1.9 : 0;
    const sm = Math.ceil(px * 0.25);
    const w = stripe + padX * 2 + Math.max(nw, tw), h = nh + th + (p.style === "underline" ? px * 0.2 : 0);
    const x0 = sm, y0 = sm;
    return paint(w + sm * 2, h + sm * 2, (g) => {
      if (p.style === "bar") {
        g.fillStyle = "rgba(14,15,20,0.86)"; g.fillRect(x0, y0, w, nh || h);
        g.fillStyle = p.accent; g.fillRect(x0, y0, stripe, h);
        if (th) { g.fillStyle = p.accent; g.fillRect(x0 + stripe, y0 + nh, Math.max(tw + padX * 2, w * 0.6) - stripe, th); }
      } else if (p.style === "glass") {
        roundRect(g, x0, y0, w, h, px * 0.3);
        g.fillStyle = "rgba(255,255,255,0.14)"; g.fill();
        g.lineWidth = Math.max(1, px * 0.03); g.strokeStyle = "rgba(255,255,255,0.35)"; g.stroke();
        g.fillStyle = p.accent; roundRect(g, x0 + padX * 0.45, y0 + h * 0.22, px * 0.08, h * 0.56, px * 0.04); g.fill();
      }
      g.textBaseline = "middle";
      if (p.style === "underline") { g.shadowColor = "rgba(0,0,0,0.5)"; g.shadowBlur = px * 0.2; g.shadowOffsetY = px * 0.04; }
      const tx = x0 + stripe + padX;
      if (p.name) { g.font = nf; g.fillStyle = p.color; g.fillText(p.name, tx, y0 + nh / 2); }
      if (p.style === "underline" && p.name) { g.shadowColor = "transparent"; g.fillStyle = p.accent; g.fillRect(tx, y0 + nh - px * 0.06, Math.max(nw, px * 2) * 0.6, px * 0.08); }
      if (p.title) {
        g.font = tf;
        g.fillStyle = p.style === "bar" ? (light(p.accent) ? "#111418" : "#ffffff") : rgba(p.color, 0.82);
        g.fillText(p.title, tx, y0 + nh + th / 2 + (p.style === "underline" ? px * 0.15 : 0));
      }
    }, { split: (sm + h - nh) / (h + sm * 2) });
  });
}
/** 0 hidden → 1 shown, from the clock or the progress param. */
export function lowerThirdProgress(p: Pick<LowerThirdParams, "timing" | "progress" | "inAt" | "outAt" | "duration">, time: number): number {
  if (p.timing === "progress") return clamp(p.progress, 0, 1);
  const d = Math.max(0.05, p.duration), c = (x: number): number => clamp(x, 0, 1);
  const k = c((time - p.inAt) / d);
  return p.outAt > p.inAt ? k * (1 - c((time - p.outAt) / d)) : k;
}

export const lowerThird = defineVideoFilter({
  type: "lower-third",
  label: "Lower third",
  group: "composite",
  desc: "An animated name and title card: bar, glass or underline style, sliding, wiping or fading in and out.",
  animated: true,
  defaults: {
    name: "Alex Morgan", title: "Director of Photography", style: "bar", accent: "#ff5a36", color: "#ffffff", size: 5, family: "",
    position: [0.05, 0.85], transition: "slide", timing: "time", inAt: 0.5, outAt: 6, duration: 0.7, progress: 1, opacity: 1,
  } as LowerThirdParams,
  params: {
    name: { kind: "text" },
    title: { kind: "text" },
    style: { kind: "choice", options: ["bar", "glass", "underline"], labels: ["Bar", "Glass", "Underline"] },
    accent: { kind: "color", label: "Accent colour" },
    color: { kind: "color", label: "Text colour" },
    size: { min: 2, max: 12, step: 0.25, unit: "%", label: "Name size" },
    family: { kind: "text", label: "Font family" },
    position: { kind: "point" },
    transition: { kind: "choice", options: ["slide", "wipe", "fade"], labels: ["Slide", "Wipe", "Fade"] },
    timing: { kind: "choice", options: ["time", "progress"], labels: ["In / out times", "Progress"] },
    inAt: { min: 0, max: 30, step: 0.1, unit: "s", label: "In at" },
    outAt: { min: 0, max: 60, step: 0.1, unit: "s", label: "Out at (≤ in: stays)" },
    duration: { min: 0.1, max: 3, step: 0.05, unit: "s", label: "Animation length" },
    progress: { min: 0, max: 1, step: 0.01 },
    opacity: { min: 0, max: 1, step: 0.01 },
  },
  identity: (p) => !p.opacity || (!p.name && !p.title),
  uniforms: {
    decl: "uniform vec4 x_rect; uniform float x_on; uniform float x_k; uniform float x_split;",
    set: (p, ctx) => {
      const d = card(p, ctx);
      return { ...layerUniforms(d, d ? placeIn(ctx.width, ctx.height, d.w, d.h, p.position, 0.04) : []), x_k: lowerThirdProgress(p, ctx.time), x_split: d?.split ?? 0.5 };
    },
  },
  textures: { card: (p, ctx) => card(p, ctx)?.canvas ?? null },
  glsl: `${LAYER}
vec3 frost(vec2 uv){
  vec2 r = vec2(u_res.y / u_res.x, 1.0) * 0.012; vec3 s = src(uv).rgb;
  for (int i = 0; i < 12; i++){ float a = float(i) * 0.5235988; s += src(uv + vec2(cos(a), sin(a)) * r * (0.5 + 0.5 * float(i - (i / 2) * 2))).rgb; }
  return s / 13.0;
}
vec4 fx(vec2 uv){
  vec4 c = src(uv);
  if (x_on < 0.5 || x_k <= 0.0) return c;
  vec2 q = layerUV(uv);
  if (!inLayer(q)) return c;
  // the name (upper part) leads, the title follows
  float k = clamp(q.y > x_split ? x_k * 1.3 : x_k * 1.3 - 0.3, 0.0, 1.0);
  k = k * k * (3.0 - 2.0 * k);
  vec2 s = q; float vis = 1.0;
  if (p_transition < 0.5){ s.x += (1.0 - k) * 0.6; vis = smoothstep(0.0, 0.5, k); }
  else if (p_transition < 1.5) vis = 1.0 - smoothstep(k * 1.08 - 0.08, k * 1.08, q.x);
  else { s.y += (1.0 - k) * 0.12; vis = k; }
  if (s.x > 1.0 || s.y > 1.0) return c;
  vec4 t = texture(t_card, s);
  float a = vis * p_opacity;
  if (p_style > 0.5 && p_style < 1.5) c.rgb = mix(c.rgb, frost(uv), smoothstep(0.0, 0.1, t.a) * a);
  return vec4(mix(c.rgb, t.rgb, t.a * a), c.a);
}`,
});
