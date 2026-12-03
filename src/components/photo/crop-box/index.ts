// CropBox (march/photo): a crop frame over any content (a picture, an ImageView, a canvas). Folder:
// src/components/photo/crop-box/.
//   <CropBox bind:value={$crop} aspect={1} grid="golden" source={raster}><ImageView src={file} /></CropBox>
// The value is { x, y, w, h } as 0–1 shares of the content plus `angle` (degrees, the content turns under the frame and
// grows to stay covered). Drag the frame to move it, its 8 handles to resize it (the aspect is kept), or press outside
// it to draw a new one; while dragging it may stretch past the edges, and on release it springs into place. Aspect
// presets, a round shape, thirds / golden / diagonal guides and an auto-straighten button (detectHorizon) sit below.
// Keys on the frame: arrows move, Shift + arrows resize, [ ] turn by 0.5°.
import "./crop-box.css";
import { signal, effect, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { cx, val, uid, clamp, setStyle, type ClassProp, type MaybeFn, type Handler } from "../../../core/util.ts";
import { locked } from "../../../ui/behave.ts";
import { glyph } from "../../../ui/util.ts";
import { hasPart } from "../../../ui/parts.ts";
import { observeSize } from "../../../ui/observe.ts";
import { model, live, type ControlProps } from "../../../forms/util.ts";
import { track as dragTrack, arrowStep } from "../../../behaviors/drag/index.ts";
import { track as follow } from "../../../motion/engine/value.ts";
import { still } from "../../../motion/engine/parts.ts";
import { Segmented } from "../../forms/segmented/index.ts";
import { Button } from "../../actions/button/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { sparkles } from "../../../icons/glyphs/sparkles.ts";
import { refresh } from "../../../icons/glyphs/refresh.ts";
import { detectHorizon } from "../../../image/ops/straighten.ts";
import type { Raster } from "../../../image/raster.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** A crop: x, y, w, h as 0–1 shares of the content; angle in degrees (clockwise). */
export interface CropRect { x: number; y: number; w: number; h: number; angle: number }
/** An aspect choice (value: width / height, null: free). */
export interface CropAspect { label: string; value: number | null }
/** The whole content, upright. */
export const FULL_CROP: CropRect = { x: 0, y: 0, w: 1, h: 1, angle: 0 };

export interface CropBoxProps extends ControlProps<CropRect> {
  /** The content to crop (an image, an ImageView, a canvas…). @tr Kırpılacak içerik (bir görsel, bir ImageView, bir tuval…). */
  children?: unknown;
  /** Width / height the frame keeps (null: free). Given alone it is fixed (the presets hide); `bind:aspect` follows them. @tr Çerçevenin koruduğu genişlik / yükseklik (null: serbest). Tek başına verilirse sabittir (hazır oranlar gizlenir); `bind:aspect` onları izler. */
  aspect?: number | null | undefined;
  /** Writes the picked aspect back (set by `bind:aspect`). @tr Seçilen oranı geri yazar (`bind:aspect` bunu verir). */
  setAspect?: ((v: number | null) => void) | undefined;
  /** Aspect presets (default Free, 1:1, 4:5, 4:3, 3:2, 16:9, 9:16); false hides them. @tr Hazır oranlar (varsayılan Serbest, 1:1, 4:5, 4:3, 3:2, 16:9, 9:16); false gizler. */
  aspects?: readonly CropAspect[] | false | undefined;
  /** "rect" (default) or "circle" (a round crop: avatars; the aspect is 1:1). @tr "rect" (varsayılan) ya da "circle" (yuvarlak kırpma: avatarlar; oran 1:1). */
  shape?: MaybeFn<"rect" | "circle" | undefined>;
  /** Guides inside the frame: "thirds" (default), "golden", "diagonal" or "none". @tr Çerçevedeki kılavuzlar: "thirds" (varsayılan), "golden", "diagonal" ya da "none". */
  grid?: MaybeFn<"thirds" | "golden" | "diagonal" | "none" | undefined>;
  /** The raster the auto-straighten button reads (detectHorizon); without it the button is hidden. @tr Otomatik düzeltme düğmesinin okuduğu raster (detectHorizon); yoksa düğme gizlenir. */
  source?: MaybeFn<Raster | null | undefined>;
  /** Smallest side of the frame, as a 0–1 share (default 0.08). @tr Çerçevenin en küçük kenarı, 0–1 pay olarak (varsayılan 0.08). */
  minSize?: number | undefined;
  /** The controls under the area: true (default), false, or the ones to keep. @tr Alanın altındaki denetimler: true (varsayılan), false ya da tutulacak olanlar. */
  controls?: boolean | readonly ("aspects" | "straighten" | "reset")[] | undefined;
  /** `false`: no spring (the frame jumps into place); reduced motion does the same. @tr `false`: yay yok (çerçeve yerine atlar); azaltılmış hareket de aynısını yapar. */
  motion?: MaybeFn<boolean | undefined>;
  /** Called once a change is finished (release, key press, button). @tr Bir değişiklik bitince çağrılır (bırakma, tuş, düğme). */
  onCommit?: Handler<[v: CropRect]> | undefined;
  /** Own texts; each falls back to the built-in one. @tr Kendi metinlerin; her biri yerleşik olana döner. */
  labels?: {
    cropper?: string; frame?: string; role?: string; hint?: string; free?: string; aspect?: string; straighten?: string; reset?: string;
    top?: string; bottom?: string; start?: string; end?: string; topStart?: string; topEnd?: string; bottomStart?: string; bottomEnd?: string;
  } | undefined;
  /** Extra classes on the root element. @tr Kök öğeye eklenen ek sınıflar. */
  class?: ClassProp;
}

const PRESETS = (free: string): CropAspect[] => [{ label: free, value: null }, { label: "1:1", value: 1 }, { label: "4:5", value: 4 / 5 }, { label: "4:3", value: 4 / 3 }, { label: "3:2", value: 3 / 2 }, { label: "16:9", value: 16 / 9 }, { label: "9:16", value: 9 / 16 }];

/**
 * Fit a crop into place: at least `min` on each side, the aspect (width / height in content pixels; `ratio` is the
 * content's own width / height) kept around its centre, and inside the content.
 */
export function fitCrop(r: CropRect, o: { aspect?: number | null | undefined; ratio?: number | undefined; min?: number | undefined } = {}): CropRect {
  const min = o.min ?? 0.08;
  let w = clamp(r.w, min, 1), hh = clamp(r.h, min, 1);
  const cxn = r.x + r.w / 2, cyn = r.y + r.h / 2;
  if (o.aspect) {
    const k = (o.ratio ?? 1) / o.aspect; // h = w · k
    hh = w * k;
    if (hh > 1) { hh = 1; w = 1 / k; }
    if (w > 1) { w = 1; hh = k; }
    if (hh < min) { hh = min; w = min / k; }
    if (w < min) { w = min; hh = min * k; }
  }
  return { x: clamp(cxn - w / 2, 0, 1 - w), y: clamp(cyn - hh / 2, 0, 1 - hh), w, h: hh, angle: clamp(r.angle || 0, -45, 45) };
}

/** Resize from a handle (hx, hy ∈ −1 / 0 / 1) by dx, dy (0–1 shares), keeping the aspect; the opposite side stays. */
export function resizeCrop(s: CropRect, hx: number, hy: number, dx: number, dy: number, o: { aspect?: number | null | undefined; ratio?: number | undefined; min?: number | undefined } = {}): CropRect {
  const min = (o.min ?? 0.08) / 2;
  let x0 = s.x, x1 = s.x + s.w, y0 = s.y, y1 = s.y + s.h;
  if (hx < 0) x0 = Math.min(x0 + dx, x1 - min); else if (hx > 0) x1 = Math.max(x1 + dx, x0 + min);
  if (hy < 0) y0 = Math.min(y0 + dy, y1 - min); else if (hy > 0) y1 = Math.max(y1 + dy, y0 + min);
  if (o.aspect) {
    const k = (o.ratio ?? 1) / o.aspect;
    let w = x1 - x0, hh = y1 - y0;
    if (hx && hy) { if (Math.abs(dx) >= Math.abs(dy) / k) hh = w * k; else w = hh / k; }
    else if (hx) hh = w * k;
    else w = hh / k;
    // the opposite corner (or the centre of the opposite edge) stays where it was
    if (hx < 0) x0 = x1 - w; else if (hx > 0) x1 = x0 + w; else { const c = s.x + s.w / 2; x0 = c - w / 2; x1 = c + w / 2; }
    if (hy < 0) y0 = y1 - hh; else if (hy > 0) y1 = y0 + hh; else { const c = s.y + s.h / 2; y0 = c - hh / 2; y1 = c + hh / 2; }
  }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0, angle: s.angle };
}

/** How much the content grows so that, turned by `deg`, it still covers its own box (w × h). */
export function frameCoverScale(w: number, hh: number, deg: number): number {
  const a = Math.abs((deg * Math.PI) / 180), c = Math.cos(a), s = Math.sin(a);
  return w && hh ? Math.max((w * c + hh * s) / w, (w * s + hh * c) / hh) : 1;
}

/**
 * The crop as march/image `crop` params for content of `width` × `height` px: CropBox turns the content about its own
 * centre and grows it to stay covered, so the cut is the frame mapped back into the unturned image.
 *   render(raster, [crop(cropParams($crop, raster.width, raster.height))])
 */
export function cropParams(r: CropRect, width: number, height: number, shape: "rect" | "circle" = "rect"): { x: number; y: number; w: number; h: number; angle: number; shape: "rect" | "circle" } {
  const s = frameCoverScale(width, height, r.angle), a = (r.angle * Math.PI) / 180, c = Math.cos(a), sn = Math.sin(a);
  // frame centre from the content centre (px), back through the turn and the growth: R(−a) · v / s
  const fx = (r.x + r.w / 2 - 0.5) * width, fy = (r.y + r.h / 2 - 0.5) * height;
  const qx = (c * fx + sn * fy) / s, qy = (-sn * fx + c * fy) / s, w = r.w / s, hh = r.h / s;
  return { x: 0.5 + qx / width - w / 2, y: 0.5 + qy / height - hh / 2, w, h: hh, angle: r.angle, shape };
}

// past an edge while dragging the frame stretches a little (it springs back on release)
const rubber = (v: number, lo: number, hi: number): number => (v < lo ? lo - (lo - v) * 0.3 : v > hi ? hi + (v - hi) * 0.3 : v);
const vec = (r: CropRect): number[] => [r.x, r.y, r.w, r.h, r.angle];
const rect = (v: readonly number[]): CropRect => ({ x: v[0]!, y: v[1]!, w: v[2]!, h: v[3]!, angle: v[4]! });
const pct = (n: number): string => `${Math.round(n * 100)}%`;

const HANDLES: readonly [hx: number, hy: number, key: string][] = [[-1, -1, "topStart"], [0, -1, "top"], [1, -1, "topEnd"], [1, 0, "end"], [1, 1, "bottomEnd"], [0, 1, "bottom"], [-1, 1, "bottomStart"], [-1, 0, "start"]];

/** `<CropBox bind:value={$crop} aspect={1}><Picture src={url} /></CropBox>` */
export function CropBox(props: CropBoxProps): Element {
  const [get, set] = model<CropRect>(props, { ...FULL_CROP });
  // the aspect: the prop (bind:aspect) or a local pick (not model(): its set would call onChange with a number)
  const localAspect = signal<number | null>(null);
  const getAspect = (): number | null => (props.aspect !== undefined ? props.aspect : localAspect());
  const setAspect = (v: number | null): void => { localAspect.set(v); props.setAspect?.(v); };
  const id = uid("m-cb");
  const L = (): NonNullable<CropBoxProps["labels"]> => props.labels ?? {};
  const ro = (): boolean => locked(props);
  const circle = (): boolean => val(props.shape) === "circle";
  const aspect = (): number | null => (circle() ? 1 : getAspect());
  const size = signal<[number, number]>([0, 0]);
  const ratio = (): number => { const [w, hh] = size.peek(); return w && hh ? w / hh : 1; };
  const fit = (r: CropRect): CropRect => fitCrop(r, { aspect: aspect(), ratio: ratio(), min: props.minSize });
  const dragging = signal(false);
  const said = signal("");

  // ------------------------------------------------------------------ STATE: the shown frame follows the goal on a spring
  const goal = signal<number[]>(vec(fit({ ...FULL_CROP, ...untrack(get) })));
  const shown = follow(() => goal(), { spring: { stiffness: 320, damping: 26 } });
  /** Put the frame somewhere: `jump` (while dragging, or motion off) or glide there on the spring. */
  const place = (r: CropRect, jump: boolean): void => { const v = vec(r); if (jump || still(props.motion)) shown.snap(v); goal.set(v); };
  const current = (): CropRect => rect(goal.peek());
  /** A finished change: fitted, written, glided into place, announced. */
  const commit = (r: CropRect): void => {
    const f = fit(r);
    place(f, false);
    set(f);
    props.onCommit?.(f);
    said.set(t`Crop ${pct(f.w)} × ${pct(f.h)}${f.angle ? `, ${Math.round(f.angle * 10) / 10}°` : ""}`);
  };
  // a value, aspect or shape from outside glides the frame there (not while a drag owns it); a value the new aspect or
  // content size no longer fits is written back fitted
  effect(() => {
    const v = { ...FULL_CROP, ...get() };
    aspect(); size();
    if (untrack(dragging)) return;
    untrack(() => {
      const f = fit(v);
      place(f, false);
      if (Math.abs(f.x - v.x) + Math.abs(f.y - v.y) + Math.abs(f.w - v.w) + Math.abs(f.h - v.h) + Math.abs(f.angle - v.angle) > 1e-6) set(f);
    });
  });

  // ------------------------------------------------------------------ RENDER: content, frame, grid, 8 handles
  const content = h("div", { class: "m-cb-content" }, props.children) as HTMLElement;
  const guides = (): unknown => {
    const g = val(props.grid) ?? "thirds";
    if (g === "none") return null;
    const line = (x1: number, y1: number, x2: number, y2: number): Element => h("line", { x1, y1, x2, y2 });
    const at = g === "golden" ? [38.2, 61.8] : [100 / 3, 200 / 3];
    const lines = g === "diagonal" ? [line(0, 0, 100, 100), line(100, 0, 0, 100)] : at.flatMap((p) => [line(p, 0, p, 100), line(0, p, 100, p)]);
    return h("svg", { class: cx("m-cb-grid", `m-cb-grid-${g}`), viewBox: "0 0 100 100", preserveAspectRatio: "none", "aria-hidden": "true" }, lines);
  };
  const handle = ([hx, hy, key]: readonly [number, number, string]): Element => {
    const name = (): string => (L() as Record<string, string | undefined>)[key] ?? HANDLE_TEXT[key]!();
    const el = h("span", { class: cx("m-cb-h", `m-cb-h-${hy < 0 ? "t" : hy > 0 ? "b" : "m"}${hx < 0 ? "s" : hx > 0 ? "e" : "m"}`, !hx || !hy ? "m-cb-h-edge" : "m-cb-h-corner"), role: "presentation", "aria-label": name, title: name }) as HTMLElement;
    let start: CropRect | null = null;
    dragTrack(el, {
      area: () => stage, clamp: false,
      onStart: () => { if (ro()) return false; start = current(); dragging.set(true); frame.focus({ preventScroll: true }); },
      onMove: (p) => {
        if (!start) return;
        const r = resizeCrop(start, hx, hy, p.dx / p.rect.width, p.dy / p.rect.height, { aspect: aspect(), ratio: ratio(), min: props.minSize });
        const x0 = rubber(r.x, 0, 1), y0 = rubber(r.y, 0, 1), x1 = rubber(r.x + r.w, 0, 1), y1 = rubber(r.y + r.h, 0, 1);
        const raw = { ...r, x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
        place(raw, true);
        set(fit(raw));
      },
      onEnd: () => { if (!start) return; start = null; dragging.set(false); commit(current()); },
    });
    return el;
  };
  const frame = h("div", {
    class: () => cx("m-cb-frame", circle() && "m-cb-circle"), tabindex: () => (props.disabled ? "-1" : "0"), role: "group",
    "aria-roledescription": () => L().role ?? t`crop frame`,
    "aria-label": () => { const r = rect(goal()); return `${L().frame ?? t`Crop frame`}: ${pct(r.w)} × ${pct(r.h)}`; },
    "aria-describedby": `${id}-keys`,
    onKeyDown: (e: KeyboardEvent) => {
      if (ro()) return;
      const r = current();
      if (e.key === "[" || e.key === "]") { e.preventDefault(); commit({ ...r, angle: r.angle + (e.key === "]" ? 0.5 : -0.5) }); return; }
      const st = e.key.startsWith("Arrow") ? arrowStep(e) : null;
      if (!st) return;
      e.preventDefault();
      const dx = Math.sign(st.dx) * 0.01, dy = Math.sign(st.dy) * 0.01;
      // Shift + arrows resize from the end / bottom edge (the start / top stays)
      commit(e.shiftKey ? resizeCrop(r, dx ? 1 : 0, dy ? 1 : 0, dx, dy, { aspect: aspect(), ratio: ratio(), min: props.minSize }) : { ...r, x: r.x + dx, y: r.y + dy });
    },
  }, guides, HANDLES.map(handle)) as HTMLElement;

  const stage = h("div", { class: () => cx("m-cb-stage", dragging() && "is-dragging") }, content, frame) as HTMLElement;
  // DRAG the frame to move it; a press outside it draws a new one
  let from: CropRect | null = null, anchor: [number, number] | null = null;
  dragTrack(stage, {
    clamp: false,
    onStart: (p) => {
      const tg = p.event.target as Element;
      if (ro() || tg.closest(".m-cb-h")) return false;
      dragging.set(true);
      frame.focus({ preventScroll: true });
      if (tg.closest(".m-cb-frame")) from = current(); else anchor = [clamp(p.x, 0, 1), clamp(p.y, 0, 1)];
    },
    onMove: (p) => {
      if (from) {
        const raw = { ...from, x: rubber(from.x + p.dx / p.rect.width, 0, 1 - from.w), y: rubber(from.y + p.dy / p.rect.height, 0, 1 - from.h) };
        place(raw, true); set(fit(raw));
      } else if (anchor) {
        const x = clamp(p.x, 0, 1), y = clamp(p.y, 0, 1);
        let r: CropRect = { x: Math.min(anchor[0], x), y: Math.min(anchor[1], y), w: Math.abs(x - anchor[0]), h: Math.abs(y - anchor[1]), angle: current().angle };
        if (aspect()) r = resizeCrop({ ...r, x: anchor[0], y: anchor[1], w: 0, h: 0 }, x < anchor[0] ? -1 : 1, y < anchor[1] ? -1 : 1, x - anchor[0], y - anchor[1], { aspect: aspect(), ratio: ratio(), min: 0 });
        place(r, true);
      }
    },
    onEnd: () => { if (!from && !anchor) return; from = null; anchor = null; dragging.set(false); commit(current()); },
  });
  observeSize(stage, (s) => size.set([s.width, s.height]));
  // the shown frame → CSS variables; the content turns by the angle and grows to stay covered
  effect(() => {
    const [x, y, w, hh, a] = shown(), [W, H] = size();
    setStyle(stage, { "--m-cb-x": String(x), "--m-cb-y": String(y), "--m-cb-w": String(w), "--m-cb-h": String(hh), "--m-cb-rot": `${a}deg`, "--m-cb-scale": String(frameCoverScale(W, H, a!)) });
  });

  // ------------------------------------------------------------------ controls: aspects, straighten, reset
  // a fixed aspect (given without bind:aspect) hides the presets
  const presets = (): readonly CropAspect[] => (props.aspects === false || circle() || (props.aspect !== undefined && !props.setAspect) ? [] : props.aspects ?? PRESETS(L().free ?? t`Free`));
  const straighten = (): void => {
    const src = val(props.source);
    if (!src || ro()) return;
    const a = detectHorizon(src);
    commit({ ...current(), angle: a });
    said.set(a ? t`Straightened by ${Math.round(a * 10) / 10}°` : t`Already level`);
  };
  const reset = (): void => { if (!ro()) commit({ ...FULL_CROP }); };
  const controls = props.controls;
  return h("div", { class: () => cx("m-cb", ro() && "is-readonly", val(props.class)), role: "group", "aria-label": () => props["aria-label"] ?? L().cropper ?? t`Crop` },
    stage,
    h("p", { id: `${id}-keys`, class: "m-sr-only" }, () => L().hint ?? t`Arrows move the frame, Shift and arrows resize it, [ and ] turn the picture.`),
    !hasPart(controls) ? null : h("div", { class: "m-cb-controls" },
      () => (hasPart(controls, "aspects") && presets().length ? h(Segmented, {
        class: "m-cb-aspects", size: "sm" as const, "aria-label": L().aspect ?? t`Aspect ratio`,
        options: presets().map((a) => ({ value: a.value ?? "free", label: a.label })),
        value: live(() => aspect() ?? "free"), disabled: live(ro),
        onChange: (v: unknown) => { setAspect(typeof v === "number" ? v : null); queueMicrotask(() => commit(current())); },
      }) : null),
      () => (hasPart(controls, "straighten") && val(props.source) ? h(Button, { size: "sm", variant: "ghost", icon: glyph(sparkles), class: "m-cb-straighten", disabled: ro, onClick: straighten }, () => L().straighten ?? t`Straighten`) : null),
      hasPart(controls, "reset") ? h(IconButton, { icon: glyph(refresh), label: () => L().reset ?? t`Reset crop`, size: "sm", disabled: ro, onClick: reset }) : null),
    h("span", { class: "m-sr-only", "aria-live": "polite" }, said)) as HTMLElement;
}

const HANDLE_TEXT: Record<string, () => string> = {
  top: () => t`Top edge`, bottom: () => t`Bottom edge`, start: () => t`Left edge`, end: () => t`Right edge`,
  topStart: () => t`Top left corner`, topEnd: () => t`Top right corner`, bottomStart: () => t`Bottom left corner`, bottomEnd: () => t`Bottom right corner`,
};
