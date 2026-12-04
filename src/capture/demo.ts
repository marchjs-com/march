// march/capture/demo: a camera stand-in with no device and no permission: march/vfx's demo footage (a person in a
// studio, a city at dusk, a green screen…, drawn by drawDemoScene: one set of demo scenes in March) or an app window for
// screen demos, as a MediaStream. Pages, tests and the playground use it where a camera is off, refused or missing, so
// every camera component still shows something alive. It runs on the motion engine's clock (global pause, reduced
// motion: it stands still).
import { onCleanup, getOwner } from "../core/reactive.ts";
import { onFrame } from "../motion/engine/clock.ts";
import { drawDemoScene, type DemoSceneId } from "../vfx/demo.ts";

/** The stand-in scenes. @tr Yedek sahneler. */
export type DemoSourceScene = "studio" | "street" | "greenscreen" | "nature" | "screen";
const VFX_SCENE: Record<Exclude<DemoSourceScene, "screen">, DemoSceneId> = { studio: "portrait", street: "city", greenscreen: "greenscreen", nature: "nature" };

export interface DemoSourceOptions {
  /** Width × height in px. Default 1280 × 720. @tr Genişlik × yükseklik (px). Varsayılan 1280 × 720. */
  width?: number | undefined;
  height?: number | undefined;
  /** "studio" (default: a person in a lit room), "street" (a city at dusk), "greenscreen" (the person before a green screen, for chroma key), "nature" or "screen" (an app window, for screen demos). @tr "studio" (varsayılan: ışıklı odada bir kişi), "street" (alacakaranlıkta şehir), "greenscreen" (yeşil perde önünde kişi, renk anahtarı için), "nature" ya da "screen" (ekran demoları için bir uygulama penceresi). */
  scene?: DemoSourceScene | undefined;
  /** Another person / framing for the same scene (tell guests apart). Default 1. @tr Aynı sahne için başka bir kişi / kadraj (konukları ayırmak için). Varsayılan 1. */
  seed?: number | undefined;
  /** A label drawn in the corner (e.g. a guest's name). @tr Köşeye yazılan etiket (ör. bir konuğun adı). */
  label?: string | undefined;
  /** Hue shift 0–360 (tell guests apart). @tr Renk tonu kayması 0–360 (konukları ayırmak için). */
  hue?: number | undefined;
}

export interface DemoSource {
  canvas: HTMLCanvasElement;
  /** The canvas as a 30 fps stream (null where captureStream is missing). @tr Tuval 30 fps akış olarak (captureStream yoksa null). */
  stream: MediaStream | null;
  stop(): void;
}

/** An animated stand-in camera (see the top of this file). @tr Hareketli yedek kamera (dosyanın başına bak). */
export function demoSource(opts: DemoSourceOptions = {}): DemoSource {
  const w = opts.width ?? 1280, h = opts.height ?? 720, scene = opts.scene ?? "studio", hue = opts.hue ?? 0;
  const canvas = globalThis.document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext?.("2d") ?? null;
  const hsl = (H: number, s: number, l: number, a = 1): string => `hsla(${(H + hue) % 360} ${s}% ${l}% / ${a})`;
  const draw = (time: number): void => {
    if (!ctx) return;
    const s = time / 1000;
    if (scene === "screen") {
      ctx.fillStyle = hsl(220, 25, 12); ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = hsl(220, 20, 20); ctx.fillRect(w * 0.06, h * 0.08, w * 0.88, h * 0.84);
      ctx.fillStyle = hsl(220, 20, 28); ctx.fillRect(w * 0.06, h * 0.08, w * 0.88, h * 0.07);
      for (let i = 0; i < 3; i++) { ctx.fillStyle = [hsl(5, 80, 60), hsl(40, 90, 60), hsl(140, 60, 50)][i]!; ctx.beginPath(); ctx.arc(w * 0.08 + i * 28, h * 0.115, 8, 0, 7); ctx.fill(); }
      for (let i = 0; i < 9; i++) {
        const y = h * 0.22 + i * h * 0.075, len = 0.25 + 0.5 * Math.abs(Math.sin(i * 1.7 + s * 0.6));
        ctx.fillStyle = hsl(200 + i * 14, 70, 62, 0.85); ctx.fillRect(w * 0.12, y, w * 0.6 * len, h * 0.03);
      }
      const cx = w * (0.5 + 0.3 * Math.sin(s * 0.7)), cy = h * (0.5 + 0.25 * Math.cos(s * 0.9));
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + 16, cy + 30); ctx.lineTo(cx + 22, cy + 18); ctx.lineTo(cx + 34, cy + 16); ctx.closePath(); ctx.fill();
    } else {
      if (hue) ctx.filter = `hue-rotate(${hue}deg)`;
      drawDemoScene(ctx, VFX_SCENE[scene], s, { width: w, height: h, seed: opts.seed ?? 1 });
      ctx.filter = "none";
    }
    if (opts.label) {
      ctx.font = `600 ${Math.round(h * 0.045)}px system-ui, sans-serif`; ctx.fillStyle = "rgba(255,255,255,0.9)";
      ctx.fillText(opts.label, w * 0.04, h * 0.93);
    }
  };
  draw(0);
  const stopFrame = onFrame((time) => draw(time), { phase: "render" });
  const cap = (canvas as HTMLCanvasElement & { captureStream?(fps?: number): MediaStream }).captureStream;
  const stream = typeof cap === "function" ? cap.call(canvas, 30) : null;
  const stop = (): void => { stopFrame(); if (stream) for (const tr of stream.getTracks()) tr.stop(); };
  if (getOwner()) onCleanup(stop);
  return { canvas, stream, stop };
}
