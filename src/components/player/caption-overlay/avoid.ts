// Smart position: keep captions off text burned into the picture (signs, lower thirds, on-screen titles). Rectangles
// come from the caller, or from a look at the frame: rows of the frame with many sharp light/dark edges are text.

/** A rectangle of the frame in fractions (0–1) of its width and height. @tr Karede kesirlerle (0–1) bir dikdörtgen. */
export interface AvoidRect { x: number; y: number; w: number; h: number }

/** A box in fractions of the overlay (top / bottom / left / right). */
export interface FracBox { top: number; bottom: number; left: number; right: number }

const hits = (b: FracBox, r: AvoidRect): boolean => b.left < r.x + r.w && b.right > r.x && b.top < r.y + r.h && b.bottom > r.y;

/**
 * How far (a fraction of the height; minus is up) the box must move to stay clear of every rectangle: up first,
 * down when up does not fit; 0 when it is clear or cannot be cleared.
 * @tr Kutunun bütün dikdörtgenlerden uzak durmak için ne kadar kayması gerektiği (eksi yukarı); sığmazsa 0.
 */
export function avoidShift(box: FracBox, rects: readonly AvoidRect[], margin = 0.015): number {
  const clear = (d: number): boolean => { const b = { ...box, top: box.top + d, bottom: box.bottom + d }; return b.top >= 0 && b.bottom <= 1 && !rects.some((r) => hits(b, r)); };
  if (!rects.some((r) => hits(box, r))) return 0;
  // candidate places: just above or just below each rectangle, nearest first
  const tries = rects.flatMap((r) => [r.y - margin - box.bottom, r.y + r.h + margin - box.top]).sort((a, b) => Math.abs(a) - Math.abs(b) || a - b);
  for (const d of tries) if (clear(d)) return d;
  return 0;
}

/**
 * Bands of burned-in text in a video frame: the frame is drawn small on a canvas and each row's light/dark edges are
 * counted; runs of busy rows are text. Only the `band` part of the frame (default: the bottom 40% and the top 20%) is
 * looked at. Returns null when the frame cannot be read (a cross-origin video taints the canvas).
 * @tr Bir video karesindeki gömülü yazı bantları; kare okunamıyorsa (başka kökenli video) null.
 */
export function detectTextBands(video: HTMLVideoElement, canvas: HTMLCanvasElement, o: { rows?: [number, number][] | undefined; threshold?: number | undefined } = {}): AvoidRect[] | null {
  const W = 160, H = 90;
  if (!video.videoWidth || video.readyState < 2) return [];
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext("2d", { willReadFrequently: true } as CanvasRenderingContext2DSettings);
  if (!ctx) return null;
  let data: Uint8ClampedArray;
  try { ctx.drawImage(video, 0, 0, W, H); data = ctx.getImageData(0, 0, W, H).data; } catch { return null; }
  const lum = (x: number, y: number): number => { const i = (y * W + x) * 4; return 0.299 * data[i]! + 0.587 * data[i + 1]! + 0.114 * data[i + 2]!; };
  const busy: { y: number; a: number; b: number }[] = [];
  const zones = o.rows ?? [[0.6, 1], [0, 0.2]];
  const need = o.threshold ?? 0.14;
  for (const [z0, z1] of zones) {
    for (let y = Math.floor(z0 * H); y < Math.min(H, Math.ceil(z1 * H)); y++) {
      let n = 0, a = W, b = 0, prev = lum(0, y);
      for (let x = 1; x < W; x++) { const l = lum(x, y); if (Math.abs(l - prev) > 70) { n++; a = Math.min(a, x); b = Math.max(b, x); } prev = l; }
      if (n / W >= need) busy.push({ y, a, b });
    }
  }
  const out: AvoidRect[] = [];
  for (const r of busy) {
    const last = out[out.length - 1];
    if (last && Math.abs(r.y / H - (last.y + last.h)) <= 2 / H) { const x0 = Math.min(last.x, r.a / W), x1 = Math.max(last.x + last.w, r.b / W); last.x = x0; last.w = x1 - x0; last.h = (r.y + 1) / H - last.y; }
    else out.push({ x: r.a / W, y: r.y / H, w: Math.max(1, r.b - r.a) / W, h: 1 / H });
  }
  // a single busy row is noise (a horizon, a fence): text is a few rows tall
  return out.filter((r) => r.h >= 3 / H);
}
