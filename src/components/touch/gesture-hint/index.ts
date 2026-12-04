// GestureHint (march/touch): an animated finger that shows a gesture on a target element — tap, double tap, long
// press, swipe (four directions, or start / end), drag along a path, pinch in / out (two fingers) and scroll — with a
// press ripple, a trail and a caption beside the target. It closes on the user's first real interaction with the target
// (pointer, key or wheel), "Got it", Escape or after `repeat` loops; `remember` keeps "learned" in storage (replaceable).
// The finger is its own drawing (theme coloured), lives in a layer (Portal, "fx" by default) over the target and the
// caption is placed by the positioning engine (ui/popover place()). Every movement runs on the motion engine (play():
// transform and opacity); with reduced motion or `motion={false}` a still, illustrated pose with arrows is shown.
// `showGestureHint(target, opts)` opens one from code (a tour step with `gesture: "swipe-left"` calls it).
import { signal, effect, untrack, onCleanup, createRoot } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { Portal, type LayerKind } from "../../../dom/portal.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, on, later, load, save, uid, isRtl, clamp, setStyle, type MaybeFn, type ClassProp, type Handler } from "../../../ui/util.ts";
import { ownPart } from "../../../ui/parts.ts";
import { observeSize } from "../../../ui/observe.ts";
import { place, type Placement } from "../../../ui/popover.ts";
import { play, type Played } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { Button } from "../../actions/button/index.ts";
import tr from "./tr.ts";
import "./gesture-hint.css";

messages("tr", tr);

/** The gestures a hint can show. `swipe-start` / `swipe-end` follow the writing direction (mirrored in RTL). */
export type GestureKind = "tap" | "double-tap" | "long-press" | "swipe-left" | "swipe-right" | "swipe-up" | "swipe-down"
  | "swipe-start" | "swipe-end" | "drag" | "pinch-in" | "pinch-out" | "scroll";
/** Every gesture, in menu order. */
export const GESTURE_KINDS: readonly GestureKind[] = ["tap", "double-tap", "long-press", "swipe-left", "swipe-right", "swipe-up", "swipe-down", "swipe-start", "swipe-end", "drag", "pinch-in", "pinch-out", "scroll"];
/** Why a hint closed: the user touched the target, pressed "Got it", "Don't show again", Escape, or the loops ended. */
export type GestureHintCloseReason = "interact" | "dismiss" | "never" | "escape" | "done";
/** Where "learned" is kept: any get / set pair (default: localStorage under "m.gesture.<remember>"). */
export interface GestureHintStore { get(key: string): unknown; set(key: string, value: unknown): void }
/** The texts: the two buttons and the caption of each gesture. */
export interface GestureHintLabels {
  gotIt?: string | undefined;
  never?: string | undefined;
  captions?: Partial<Record<GestureKind, string>> | undefined;
}
/** A target: an element, a CSS selector, or an accessor for an element. */
export type GestureTarget = Element | string | (() => Element | null | undefined) | null | undefined;

export interface GestureHintProps {
  /** The element the gesture is shown on: an element, a selector or an accessor (default: the first child element). @tr Hareketin gösterildiği öğe: öğe, seçici ya da erişimci (varsayılan: ilk alt öğe). */
  target?: GestureTarget;
  /** The gesture (default "tap"). @tr Hareket (varsayılan "tap"). */
  gesture?: MaybeFn<GestureKind | undefined>;
  /** Drag path: points as fractions of the target's box, `[[0.2, 0.6], [0.8, 0.4]]`. @tr Sürükleme yolu: hedefin kutusunun kesirleri olarak noktalar, `[[0.2, 0.6], [0.8, 0.4]]`. */
  path?: readonly (readonly [number, number])[] | undefined;
  /** Shown (default true). With `setOpen` (`bind:open`) it is controlled. @tr Görünür (varsayılan true). `setOpen` ile (`bind:open`) denetimli olur. */
  open?: MaybeFn<boolean | undefined>;
  /** Writes `open` back (`bind:open`). @tr `open` değerini geri yazar (`bind:open`). */
  setOpen?: ((open: boolean) => void) | undefined;
  /** Called when it closes, with the reason. @tr Kapanınca nedeniyle çağrılır. */
  onClose?: Handler<[reason: GestureHintCloseReason]> | undefined;
  /** Called when the last loop has played (then it closes with "done"). @tr Son döngü oynayınca çağrılır (sonra "done" ile kapanır). */
  onDone?: Handler<[]> | undefined;
  /** Wait before it appears, ms (default 300). @tr Görünmeden önceki bekleme, ms (varsayılan 300). */
  delay?: number | undefined;
  /** The caption: text or a node (default: the gesture's name, translated); false: none. @tr Açıklama: metin ya da düğüm (varsayılan: hareketin çevrilmiş adı); false: yok. */
  caption?: MaybeFn<unknown>;
  /** Where the caption sits: top, bottom (default), top-start, bottom-end… @tr Açıklamanın yeri: top, bottom (varsayılan), top-start, bottom-end… */
  placement?: Placement | undefined;
  /** How many times the gesture plays before the hint closes (default 3; Infinity loops until the user acts). @tr Hareketin, ipucu kapanmadan kaç kez oynadığı (varsayılan 3; Infinity kullanıcı dokunana dek döner). */
  repeat?: number | undefined;
  /** The hand drawn: right (default) or left (mirrored). @tr Çizilen el: right (varsayılan) ya da left (aynalanır). */
  hand?: "right" | "left" | undefined;
  /** Width of the hand in px (default 56). @tr Elin genişliği, px (varsayılan 56). */
  size?: number | undefined;
  /** The press ripple (default true). @tr Basma dalgası (varsayılan true). */
  ripple?: boolean | undefined;
  /** The trail of a swipe, drag, pinch or scroll (default true). @tr Kaydırma, sürükleme, sıkıştırma ya da kaydırmanın izi (varsayılan true). */
  trail?: boolean | undefined;
  /** Your own drawing instead of the hand: a node or `() => node` (its top-left corner area is the fingertip). @tr El yerine kendi çizimin: düğüm ya da `() => düğüm` (sol üst bölgesi parmak ucudur). */
  figure?: unknown;
  /** The layer: "fx" (default, above everything) or "tooltip". @tr Katman: "fx" (varsayılan, her şeyin üstünde) ya da "tooltip". */
  layer?: "fx" | "tooltip" | undefined;
  /** Close on the user's first press, key or wheel on the target (default true). @tr Kullanıcının hedefteki ilk basışında, tuşunda ya da tekerleğinde kapanır (varsayılan true). */
  dismissOnInteract?: boolean | undefined;
  /** The "Got it" button (default true). @tr "Anladım" düğmesi (varsayılan true). */
  closeButton?: boolean | undefined;
  /** A key: once the user acts on the target (or picks "Don't show again") the hint never shows again. @tr Bir anahtar: kullanıcı hedefte bir şey yapınca (ya da "Bir daha gösterme"yi seçince) ipucu bir daha görünmez. */
  remember?: string | undefined;
  /** Where `remember` keeps its flag (default: localStorage). @tr `remember` bayrağının saklandığı yer (varsayılan: localStorage). */
  store?: GestureHintStore | undefined;
  /** Own texts: the buttons and the captions per gesture. @tr Kendi metinlerin: düğmeler ve her hareketin açıklaması. */
  labels?: GestureHintLabels | undefined;
  /** Movement: true (default), false (a still, illustrated pose) or `{ duration }` (ms per loop). @tr Hareket: true (varsayılan), false (durağan, çizimli bir duruş) ya da `{ duration }` (döngü başına ms). */
  motion?: boolean | { duration?: number | undefined } | undefined;
  /** Extra classes on the hint's layer. @tr İpucunun katmanına eklenen sınıflar. */
  class?: ClassProp;
  /** Content to wrap: the first element is the target when `target` is not given. @tr Sarılacak içerik: `target` verilmezse ilk öğe hedeftir. */
  children?: unknown;
}

const NEVER_KEY = (k: string): string => `m.gesture.${k}`;
const defaultStore: GestureHintStore = { get: (k) => load<unknown>(k, null), set: save };

/** `<GestureHint gesture="swipe-left" caption="Swipe to archive" remember="inbox-swipe"><MailRow … /></GestureHint>` */
export function GestureHint(props: GestureHintProps): Element {
  let anchor!: HTMLElement;
  const store = props.store ?? defaultStore;
  const key = props.remember ? NEVER_KEY(props.remember) : "";
  const learned = signal(!!(key && untrack(() => store.get(key))));
  const closed = signal(false);
  const ready = signal(false);
  later(() => ready.set(true), Math.max(0, props.delay ?? 300));
  const isOpen = (): boolean => (props.open === undefined || !!val(props.open)) && (props.setOpen ? true : !closed());
  const close = (why: GestureHintCloseReason): void => {
    if (!untrack(isOpen)) return;
    if (key && (why === "interact" || why === "never")) { store.set(key, true); learned.set(true); }
    if (props.setOpen) props.setOpen(false); else closed.set(true);
    props.onClose?.(why);
  };
  // a controlled hint opened again shows again (unless learned)
  if (props.setOpen) effect(() => { if (val(props.open)) untrack(() => { closed.set(false); learned.set(!!(key && store.get(key))); }); });
  return h("span", { class: "m-gh-anchor", ref: (x: HTMLElement) => { anchor = x; } }, props.children,
    () => (ready() && isOpen() && !learned() ? (val(props.gesture), untrack(() => overlay(props, anchor, close))) : null));
}

/** Open a hint from code on `target` (a tour step, a first-run tip); returns close. Closes itself like the component. */
export function showGestureHint(target: GestureTarget, opts: Omit<GestureHintProps, "target" | "children"> = {}): () => void {
  let stop = (): void => {};
  createRoot((dispose) => {
    let done = false;
    stop = () => { if (!done) { done = true; queueMicrotask(dispose); } };
    const view = GestureHint({ ...opts, target, onClose: (why) => { opts.onClose?.(why); stop(); } });
    void view;
  }, null);
  return () => stop();
}

// ------------------------------------------------------------------ the overlay

const resolve = (x: GestureTarget, anchor: HTMLElement | undefined): Element | null => {
  const v = typeof x === "function" ? x() : x;
  if (typeof v === "string") return globalThis.document?.querySelector(v) ?? null;
  return v ?? anchor?.firstElementChild ?? null;
};
const scopedAttr = (el: Element, attr: string): string | null => {
  const s = el.closest?.(`[${attr}]`);
  return s && s !== s.ownerDocument?.documentElement ? s.getAttribute(attr) : null;
};

interface Box { x: number; y: number; w: number; h: number }

function overlay(props: GestureHintProps, anchor: HTMLElement, close: (why: GestureHintCloseReason) => void): unknown {
  const target = resolve(props.target, anchor);
  if (!target) return null;
  const raw = val(props.gesture) ?? "tap";
  const rtl = isRtl(target);
  const gesture: GestureKind = raw === "swipe-start" ? (rtl ? "swipe-right" : "swipe-left") : raw === "swipe-end" ? (rtl ? "swipe-left" : "swipe-right") : raw;
  const quiet = still(props.motion);
  const mo = typeof props.motion === "object" ? props.motion : null;
  const id = uid("m-gh");
  const scope = target.closest?.(".m-overlay-scope") as HTMLElement | null;
  const box = signal<Box>({ x: 0, y: 0, w: 0, h: 0 });
  let layer!: HTMLElement, stage!: HTMLElement, cap: HTMLElement | null = null;
  let running: Played[] = [];
  const stopAll = (): void => { for (const p of running) p.cancel(); running = []; };
  onCleanup(stopAll);

  const measure = (): Box => {
    const r = target.getBoundingClientRect(), s = scope?.getBoundingClientRect();
    return { x: r.left - (s?.left ?? 0), y: r.top - (s?.top ?? 0), w: r.width, h: r.height };
  };
  const placeCaption = (): void => { if (cap) setStyle(cap, place(target, cap, props.placement ?? "bottom", 14) as unknown as Record<string, string>); };
  // draw the gesture for the current box: moving (play) or still (the key pose)
  const build = (): void => {
    stopAll();
    if (!stage) return;
    const b = untrack(box);
    stage.replaceChildren();
    const s = script(gesture, b.w, b.h, props);
    const dur = mo?.duration ?? s.dur;
    const iterations = props.repeat ?? 3;
    let main: Played | null = null;
    for (const it of s.items) {
      if ((it.kind === "ripple" && props.ripple === false) || ((it.kind === "trail" || it.kind === "path") && props.trail === false)) continue;
      const el = part(it, props, b);
      stage.appendChild(el);
      if (quiet) { setStyle(el, it.still); continue; }
      const p = play(el, it.frames, { duration: dur, iterations, easing: "in-out", fill: "both" });
      running.push(p);
      if (!main && (it.kind === "finger" || it.kind === "dot")) main = p;
    }
    // the loops ended: done. Only this build's run, and only when it really played (no WAAPI: it ends at once)
    const run = ++builds, t0 = Date.now();
    if (main && iterations !== Infinity) void main.finished.then(() => { if (run === builds && running.length && Date.now() - t0 > dur * 0.4) { props.onDone?.(); close("done"); } });
  };
  let last: Box | null = null, builds = 0;
  const update = (): void => {
    const b = measure();
    box.set(b);
    placeCaption();
    if (stage && (!last || Math.abs(last.w - b.w) > 1 || Math.abs(last.h - b.h) > 1)) { last = b; build(); }
  };

  // closes on the user's first real interaction with the target, and on Escape
  if (props.dismissOnInteract !== false) for (const type of ["pointerdown", "keydown", "wheel"]) on(target, type, () => close("interact"), { capture: true, passive: true });
  on(globalThis.document, "keydown", (e: KeyboardEvent) => { if (e.key === "Escape") close("escape"); });
  on(globalThis.window, "resize", update);
  on(globalThis.window, "scroll", update, true);
  observeSize(target, () => update());
  // the target is described by the caption
  const ids = (target.getAttribute("aria-describedby") ?? "").split(/\s+/).filter(Boolean);
  target.setAttribute("aria-describedby", [...ids, id].join(" "));
  onCleanup(() => { const rest = (target.getAttribute("aria-describedby") ?? "").split(/\s+/).filter((x) => x && x !== id); if (rest.length) target.setAttribute("aria-describedby", rest.join(" ")); else target.removeAttribute("aria-describedby"); });

  const captionText = (): unknown => {
    const c = val(props.caption as MaybeFn<unknown>);
    if (c === false || c === null) return null;
    return c ?? props.labels?.captions?.[raw] ?? props.labels?.captions?.[gesture] ?? defaultCaption(gesture);
  };
  const showCap = captionText() != null || props.closeButton !== false || remembers(props);
  const view = h("div", {
    class: cx("m-gh-layer", quiet && "is-still", val(props.class)), "data-gesture": gesture,
    "data-m-color": scopedAttr(anchor.isConnected ? anchor : target, "data-m-color") ?? scopedAttr(target, "data-m-color"),
    "data-m-theme": scopedAttr(target, "data-m-theme"),
    ref: (x: HTMLElement) => { layer = x; },
  },
  h("div", {
    class: cx("m-gh", props.hand === "left" && "is-left"), "aria-hidden": "true",
    style: () => { const b = box(); return { left: `${Math.round(b.x)}px`, top: `${Math.round(b.y)}px`, width: `${Math.round(b.w)}px`, height: `${Math.round(b.h)}px`, "--m-gh-size": `${props.size ?? 56}px` }; },
    ref: (x: HTMLElement) => { stage = x; },
  }),
  showCap && h("div", { class: "m-gh-caption", id, role: "status", "aria-live": "polite", ref: (x: HTMLElement) => { cap = x; } },
    () => { const c = captionText(); return c == null ? null : h("span", { class: "m-gh-text" }, c); },
    (props.closeButton !== false || remembers(props)) && h("span", { class: "m-gh-actions" },
      remembers(props) && h(Button, { size: "sm", variant: "link", class: "m-gh-never", onClick: () => close("never") }, () => props.labels?.never ?? t`Don't show again`),
      props.closeButton !== false && h(Button, { size: "sm", variant: "primary", shape: "pill", class: "m-gh-ok", onClick: () => close("dismiss") }, () => props.labels?.gotIt ?? t`Got it`))));
  void layer;
  queueMicrotask(() => {
    update();
    if (cap && !quiet) play(cap, [{ opacity: 0, transform: "translateY(6px) scale(0.98)" }, { opacity: 1, transform: "none" }], { duration: 260, easing: "out", fill: "none" });
  });
  return h(Portal, { layer: (props.layer ?? "fx") as LayerKind, target: scope ?? "page", children: view });
}
const remembers = (p: GestureHintProps): boolean => !!p.remember;

function defaultCaption(g: GestureKind): string {
  switch (g) {
    case "double-tap": return t`Double tap`;
    case "long-press": return t`Press and hold`;
    case "swipe-left": return t`Swipe left`;
    case "swipe-right": return t`Swipe right`;
    case "swipe-up": return t`Swipe up`;
    case "swipe-down": return t`Swipe down`;
    case "drag": return t`Drag`;
    case "pinch-in": return t`Pinch to zoom out`;
    case "pinch-out": return t`Spread to zoom in`;
    case "scroll": return t`Scroll`;
    default: return t`Tap`;
  }
}

// ------------------------------------------------------------------ the gesture scripts

type Pt = readonly [number, number];
/** A waypoint: [time 0–1, point, pressed, visible]. */
type Way = readonly [number, Pt, boolean, boolean];
interface Item { kind: "finger" | "dot" | "ripple" | "trail" | "path"; frames: Keyframe[]; still: Record<string, string>; from?: Pt; to?: Pt; points?: readonly Pt[] }

const DRAG_PATH: readonly (readonly [number, number])[] = [[0.18, 0.64], [0.46, 0.36], [0.8, 0.52]];
const add = (a: Pt, b: Pt, k = 1): Pt => [a[0] + b[0] * k, a[1] + b[1] * k];
const pose = (p: Pt, s: number): string => `translate(${Math.round(p[0])}px, ${Math.round(p[1])}px) scale(${s})`;

/** The keyframes of one gesture in a w × h box. */
function script(g: GestureKind, w: number, hgt: number, props: GestureHintProps): { dur: number; items: Item[] } {
  const c: Pt = [w / 2, hgt / 2];
  const off: Pt = [(props.hand === "left" ? -1 : 1) * 26, 38];
  const tapWays = (presses: readonly [number, number][], end: number): Way[] => {
    const ways: Way[] = [[0, add(c, off), false, false], [0.16, add(c, off, 0.3), false, true], [presses[0]![0] - 0.06, c, false, true]];
    for (const [a, b] of presses) ways.push([a, c, true, true], [b, c, false, true]);
    ways.push([end, add(c, off, 0.4), false, true], [end + 0.13, add(c, off, 0.8), false, false], [1, add(c, off), false, false]);
    return ways;
  };
  const stroke = (pts: readonly Pt[], t0 = 0.26, t1 = 0.64): Way[] => {
    const a = pts[0]!, z = pts[pts.length - 1]!;
    const ways: Way[] = [[0, add(a, off, 0.6), false, false], [0.13, add(a, off, 0.2), false, true], [t0 - 0.06, a, false, true], [t0, a, true, true]];
    pts.slice(1).forEach((p, i) => ways.push([t0 + ((t1 - t0) * (i + 1)) / (pts.length - 1), p, true, true]));
    ways.push([t1 + 0.07, z, false, true], [t1 + 0.2, add(z, off, 0.5), false, false], [1, add(a, off, 0.6), false, false]);
    return ways;
  };
  // a stroke stays readable on a small target: at least `min` px (it may reach past the target's edges)
  const span = (len: number, min: number): number => Math.max(len * 0.56, min);
  switch (g) {
    case "double-tap": return { dur: 1900, items: track("finger", tapWays([[0.32, 0.38], [0.46, 0.52]], 0.68)) };
    case "long-press": return { dur: 2400, items: track("finger", tapWays([[0.3, 0.74]], 0.8)) };
    case "swipe-left": case "swipe-right": case "swipe-up": case "swipe-down": case "scroll": {
      const vert = g === "swipe-up" || g === "swipe-down" || g === "scroll";
      const d = vert ? span(hgt, 110) / 2 : span(w, 120) / 2;
      const sign = g === "swipe-left" || g === "swipe-up" || g === "scroll" ? -1 : 1;
      const from: Pt = vert ? [c[0], c[1] - sign * d] : [c[0] - sign * d, c[1]];
      const to: Pt = vert ? [c[0], c[1] + sign * d] : [c[0] + sign * d, c[1]];
      return { dur: g === "scroll" ? 1700 : 1800, items: track("finger", stroke([from, to])) };
    }
    case "drag": {
      const src: readonly (readonly [number, number])[] = props.path?.length ? props.path : DRAG_PATH;
      // fractions of the target, read over at least 140 × 90 px around its centre (a small target still shows the path)
      const W = Math.max(w, 140), H = Math.max(hgt, 90);
      const pts = src.map(([u, v]) => [c[0] + (u - 0.5) * W, c[1] + (v - 0.5) * H] as Pt);
      return { dur: 2400, items: track("finger", stroke(pts.length > 1 ? pts : [pts[0]!, add(pts[0]!, [60, 0])], 0.26, 0.7), true) };
    }
    case "pinch-in": case "pinch-out": {
      const d = clamp(Math.min(w, hgt) * 0.32, 26, 90), e = d * 0.28;
      const far = (k: number): Pt => [c[0] + k * d, c[1] + k * d], near = (k: number): Pt => [c[0] + k * e, c[1] + k * e];
      const items: Item[] = [];
      for (const k of [-1, 1]) {
        const [a, z] = g === "pinch-in" ? [far(k), near(k)] : [near(k), far(k)];
        const ways: Way[] = [[0, a, false, false], [0.14, a, false, true], [0.22, a, true, true], [0.64, z, true, true], [0.72, z, false, true], [0.84, z, false, false], [1, a, false, false]];
        items.push(...track("dot", ways));
      }
      return { dur: 2000, items };
    }
    default: return { dur: 1600, items: track("finger", tapWays([[0.36, 0.46]], 0.66)) };
  }
}

/** A finger (or a dot) following the waypoints, plus its ripples (at every press) and trails (every pressed move). */
function track(kind: "finger" | "dot", ways: readonly Way[], polyline = false): Item[] {
  const down = kind === "dot" ? 0.8 : 0.86;
  const frames: Keyframe[] = ways.map(([at, p, pressed, vis]) => ({ offset: at, transform: pose(p, pressed ? down : 1), opacity: vis ? 1 : 0 }));
  const firstPress = ways.find((w) => w[2]) ?? ways[0]!;
  const items: Item[] = [{ kind, frames, still: { transform: pose(firstPress[1], down), opacity: "1" } }];
  // presses: where pressed turns on; a press held long is a long press (the ring grows while it is held)
  let n = 0;
  for (let i = 1; i < ways.length; i++) {
    const [at, p, pressed] = ways[i]!;
    if (!pressed || ways[i - 1]![2]) continue;
    let j = i; while (j + 1 < ways.length && ways[j + 1]![2]) j++;
    const until = ways[Math.min(j + 1, ways.length - 1)]![0];
    const moved = ways.slice(i, j + 1).some((w) => w[1][0] !== p[0] || w[1][1] !== p[1]);
    const held = !moved && until - at > 0.2;
    const r = (s: number, o: number, off: number): Keyframe => ({ offset: off, transform: pose(p, s), opacity: o });
    const fr = held
      ? [r(0.3, 0, 0), r(0.3, 0, at), r(0.35, 0.55, at + 0.01), r(1.1, 0.4, until), r(1.6, 0, Math.min(until + 0.12, 1)), r(1.6, 0, 1)]
      : [r(0.3, 0, 0), r(0.3, 0, at), r(0.35, 0.6, at + 0.01), r(1.6, 0, Math.min(at + 0.3, 1)), r(1.6, 0, 1)];
    items.unshift({ kind: "ripple", frames: dedupe(fr), still: { transform: pose(p, 0.75 + 0.5 * n), opacity: n ? "0.25" : "0.45" } });
    n++;
    if (moved) {
      const pts = ways.slice(i, j + 1).map((w) => w[1]);
      const end = ways[j]![0];
      const fade = Math.min(end + 0.16, 1);
      if (polyline) {
        items.unshift({ kind: "path", points: pts, frames: dedupe([{ offset: 0, opacity: 0 }, { offset: at, opacity: 0 }, { offset: at + 0.04, opacity: 0.9 }, { offset: end, opacity: 0.9 }, { offset: fade, opacity: 0 }, { offset: 1, opacity: 0 }]), still: { opacity: "0.9" } });
      } else {
        const a = pts[0]!, z = pts[pts.length - 1]!, ang = Math.atan2(z[1] - a[1], z[0] - a[0]) * 180 / Math.PI;
        const base = `translate(${Math.round(a[0])}px, ${Math.round(a[1])}px) rotate(${ang.toFixed(1)}deg)`;
        const k = (s: number, o: number, off: number): Keyframe => ({ offset: off, transform: `${base} scaleX(${s})`, opacity: o });
        items.unshift({ kind: "trail", from: a, to: z, frames: dedupe([k(0, 0, 0), k(0, 0, at), k(0.02, 0.9, at + 0.01), k(1, 0.9, end), k(1, 0, fade), k(1, 0, 1)]), still: { transform: `${base} scaleX(1)`, opacity: "0.9" } });
      }
    }
  }
  return items;
}
// WAAPI wants offsets in order and inside 0–1
const dedupe = (frames: Keyframe[]): Keyframe[] => {
  let prev = -1;
  return frames.map((f) => { const o = clamp(Math.max(prev, (f.offset as number) ?? 0), 0, 1); prev = o; return { ...f, offset: o }; });
};

/** The element of one item. */
function part(it: Item, props: GestureHintProps, b: Box): HTMLElement | SVGElement {
  if (it.kind === "finger") return h("div", { class: "m-gh-finger" }, ownPart(props.figure, hand)) as HTMLElement;
  if (it.kind === "dot") return h("div", { class: "m-gh-dot" }) as HTMLElement;
  if (it.kind === "ripple") return h("div", { class: "m-gh-ripple" }) as HTMLElement;
  if (it.kind === "trail") {
    const [a, z] = [it.from!, it.to!];
    return h("div", { class: "m-gh-trail", style: { width: `${Math.round(Math.hypot(z[0] - a[0], z[1] - a[1]))}px` } }) as HTMLElement;
  }
  const pts = it.points ?? [];
  const last = pts[pts.length - 1] ?? [0, 0];
  return h("svg", { class: "m-gh-path", width: Math.max(1, Math.round(b.w)), height: Math.max(1, Math.round(b.h)), viewBox: `0 0 ${Math.max(1, Math.round(b.w))} ${Math.max(1, Math.round(b.h))}` },
    h("polyline", { points: pts.map((p) => `${Math.round(p[0])},${Math.round(p[1])}`).join(" ") }),
    h("circle", { cx: Math.round(last[0]), cy: Math.round(last[1]), r: 5 })) as SVGElement;
}

// the hand: a pointing finger drawn once; outline (stroke) under the skin gives one clean silhouette
const SHAPES: readonly (readonly [number, number, number, number, number])[] = [
  [13, 1, 10, 34, 5], [21.5, 21, 9, 16, 4.5], [29.5, 23, 8.5, 15, 4.25], [37, 26, 7.5, 13, 3.75], [11, 28, 34, 25, 11],
];
function hand(): Element {
  const shapes = (): Element[] => [
    ...SHAPES.map(([x, y, w, hh, r]) => h("rect", { x, y, width: w, height: hh, rx: r })),
    h("rect", { x: 3, y: 31, width: 10, height: 19, rx: 5, transform: "rotate(-38 8 40.5)" }),
  ];
  return h("svg", { class: "m-gh-hand", viewBox: "0 0 50 62", "aria-hidden": "true" },
    h("g", { class: "m-gh-outline" }, shapes()),
    h("g", { class: "m-gh-skin" }, shapes()),
    h("path", { class: "m-gh-nail", d: "M15.6 6.2a2.4 2.4 0 0 1 4.8 0v2.6h-4.8z" }),
    h("path", { class: "m-gh-crease", d: "M25.5 33.5v2.4M33.6 35v2.2M40.6 36.6v1.8M15 22.5h6" }),
    h("rect", { class: "m-gh-cuff", x: 15.5, y: 50.5, width: 25, height: 10, rx: 3 }));
}
