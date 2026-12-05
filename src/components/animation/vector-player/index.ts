// VectorPlayer (march/animation): plays vector animations written in March's own JSON format ("march.vector/v1",
// format.ts): layers of paths and shapes whose position, scale, rotation, opacity, stroke drawing and path data are
// keyframed. The SVG is built once; each frame of the motion clock samples the document at the current time and
// writes only transforms, opacity, the dash offset and morphing paths. Play / pause, a scrub bar and named markers
// (play just "intro", loop "idle"); reduced motion shows the poster frame and leaves playing to a press.
//
// READ prop src (a VectorDoc), playing (bind), time (bind), speed, loop, segment, autoplay, poster, controls, label, labels
// STATE time, playing
// DERIVE the segment (whole document or a marker), the layer elements with their samplers
// TIMER frame (onFrame on the motion clock: global speed, pause and off-screen stop apply)
// OBSERVE visible (plays only while on screen)
// COMPOSE IconButton (play / pause with MorphIcon), MorphIcon, Slider (scrub)
// EMIT onComplete, onMarker
// ROLE img (the drawing, named by label)
// TRANSLATE every text
import "./vector-player.css";
import { signal, computed, effect, untrack, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, clamp, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { model, live } from "../../../forms/util.ts";
import { whenVisible } from "../../../ui/observe.ts";
import { onFrame } from "../../../motion/engine/clock.ts";
import { still } from "../../../motion/engine/parts.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { Slider } from "../../forms/slider/index.ts";
import { MorphIcon } from "../morph-icon/index.ts";
import { sampleLayer, vectorColor, validateVector, sampleKeys, type VectorDoc, type VectorLayer, type VectorKey, type VectorKeys, type VectorMarker, type VectorFrame } from "./format.ts";
import tr from "./tr.ts";

messages("tr", tr);

export { validateVector, sampleLayer, sampleKeys, vectorColor, type VectorDoc, type VectorLayer, type VectorKey, type VectorKeys, type VectorMarker, type VectorFrame };

/** Own texts. @tr Kendi metinler. */
export interface VectorPlayerLabels { play?: string | undefined; pause?: string | undefined; seek?: string | undefined; invalid?: string | undefined }

export interface VectorPlayerProps {
  /** The animation (march.vector/v1). @tr Animasyon (march.vector/v1). */
  src: MaybeFn<VectorDoc | null | undefined>;
  /** Playing; `bind:playing`. @tr Oynuyor; `bind:playing`. */
  playing?: MaybeFn<boolean | undefined>;
  /** Writes playing back (`bind:playing`). @tr Oynama durumunu geri yazar (`bind:playing`). */
  setPlaying?: ((v: boolean) => void) | undefined;
  /** The time in ms; `bind:time` (written every frame while bound). @tr Zaman, ms; `bind:time` (bağlıyken her karede yazılır). */
  time?: MaybeFn<number | undefined>;
  /** Writes the time back (`bind:time`). @tr Zamanı geri yazar (`bind:time`). */
  setTime?: ((ms: number) => void) | undefined;
  /** Speed (default 1). @tr Hız (varsayılan 1). */
  speed?: MaybeFn<number | undefined>;
  /** Loop (default: the document's `loop`). @tr Döngü (varsayılan: belgenin `loop`'u). */
  loop?: MaybeFn<boolean | undefined>;
  /** Play only this marker's stretch. @tr Yalnız bu işaretin aralığını oynat. */
  segment?: MaybeFn<string | null | undefined>;
  /** Start playing when it comes on screen (default true; never under reduced motion). @tr Ekrana gelince oynamaya başla (varsayılan true; azaltılmış harekette asla). */
  autoplay?: boolean | undefined;
  /** The frame shown before playing and under reduced motion, ms (default: the end, or 0 for a loop). @tr Oynamadan önce ve azaltılmış harekette gösterilen kare, ms (varsayılan: son, döngüde 0). */
  poster?: number | undefined;
  /** Play / pause and the scrub bar (default false: a bare drawing). @tr Oynat / duraklat ve sarma çubuğu (varsayılan false: yalın çizim). */
  controls?: boolean | undefined;
  /** What the drawing shows (its accessible name). @tr Çizimin ne gösterdiği (erişilebilir adı). */
  label?: MaybeFn<string | undefined>;
  /** Called at the end (not with loop). @tr Sonda çağrılır (döngüde değil). */
  onComplete?: Handler<[]> | undefined;
  /** Called when the time enters a marker. @tr Zaman bir işaretin içine girince çağrılır. */
  onMarker?: Handler<[name: string]> | undefined;
  /** Own texts. @tr Kendi metinler. */
  labels?: VectorPlayerLabels | undefined;
  /** false / "none": shows the poster frame and does not play by itself (reduced motion does the same). @tr false / "none": afiş karesini gösterir ve kendiliğinden oynamaz (azaltılmış hareket de aynısını yapar). */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Extra classes. @tr Ek sınıflar. */
  class?: ClassProp;
}

interface Drawn { layer: VectorLayer; el: Element; ox: number; oy: number; frame?: VectorFrame }

const centre = (l: VectorLayer): [number, number] => {
  if (l.origin) return [l.origin[0], l.origin[1]];
  if (l.cx != null) return [l.cx, l.cy ?? 0];
  if (l.width != null) return [(l.x ?? 0) + l.width / 2, (l.y ?? 0) + (l.height ?? 0) / 2];
  if (l.x1 != null) return [((l.x1 ?? 0) + (l.x2 ?? 0)) / 2, ((l.y1 ?? 0) + (l.y2 ?? 0)) / 2];
  return [l.x ?? 0, l.y ?? 0];
};
const fmt = (ms: number): string => `${(ms / 1000).toFixed(1)} s`;

/** `<VectorPlayer src={logoAnimation} label="HADİ logo" />`, `<VectorPlayer src={doc} controls segment="intro" />` */
export function VectorPlayer(props: VectorPlayerProps): Element {
  const L = (): VectorPlayerLabels => props.labels ?? {};
  const [playing, setPlaying] = model<boolean>(props, false, "playing");
  const [timeProp, setTime] = model<number>(props, 0, "time");
  const now = signal(untrack(timeProp)), visible = signal(false);
  const doc = computed(() => val(props.src) ?? null);
  const errors = computed(() => { const d = doc(); return d ? validateVector(d) : []; });
  const span = computed(() => {
    const d = doc(), name = val(props.segment);
    const m = name ? d?.markers?.find((x) => x.name === name) : undefined;
    return m ? { start: m.start, end: m.end } : { start: 0, end: d?.duration ?? 0 };
  });
  const loops = (): boolean => val(props.loop) ?? doc()?.loop ?? false;
  const poster = (): number => props.poster ?? (untrack(loops) ? untrack(span).start : untrack(span).end);

  // the SVG, built once per document
  let drawn: Drawn[] = [];
  const build = (list: readonly VectorLayer[]): Element[] => list.map((l) => {
    const paint = { fill: vectorColor(l.fill ?? (l.shape === "line" || l.stroke ? "none" : "text")), stroke: vectorColor(l.stroke), "stroke-width": l.strokeWidth != null ? String(l.strokeWidth) : null, "stroke-linecap": "round", "stroke-linejoin": "round" };
    const attrs: Record<string, unknown> = l.shape === "path" ? { d: l.d }
      : l.shape === "circle" ? { cx: l.cx, cy: l.cy, r: l.r }
      : l.shape === "ellipse" ? { cx: l.cx, cy: l.cy, rx: l.rx, ry: l.ry }
      : l.shape === "rect" ? { x: l.x, y: l.y, width: l.width, height: l.height, rx: l.rx }
      : l.shape === "line" ? { x1: l.x1, y1: l.y1, x2: l.x2, y2: l.y2 }
      : l.shape === "text" ? { x: l.x, y: l.y, "font-size": l.size ?? 16, "font-weight": l.weight ?? 600, "text-anchor": "middle", "dominant-baseline": "middle" } : {};
    const tag = l.shape === "group" ? "g" : l.shape;
    const el = h(tag, { ...Object.fromEntries(Object.entries(attrs).filter(([, v]) => v != null).map(([k, v]) => [k, String(v)])), class: "m-vec-layer", "data-id": l.id ?? null },
      l.shape === "text" ? l.text ?? "" : null, ...(l.shape === "group" ? build(l.children ?? []) : [])) as Element;
    // colours through the style object: theme variables work there (not in presentation attributes)
    const s = (el as SVGElement).style;
    if (paint.fill) s?.setProperty("fill", paint.fill);
    if (paint.stroke) s?.setProperty("stroke", paint.stroke);
    if (paint["stroke-width"]) el.setAttribute("stroke-width", paint["stroke-width"]);
    if (l.stroke) { el.setAttribute("stroke-linecap", "round"); el.setAttribute("stroke-linejoin", "round"); }
    if (l.keys?.draw?.length) { el.setAttribute("pathLength", "1"); s?.setProperty("stroke-dasharray", "1 1"); }
    const [ox, oy] = centre(l);
    drawn.push({ layer: l, el, ox, oy });
    return el;
  });
  // one frame: only what changed is written
  const render = (ms: number): void => {
    for (const d of drawn) {
      const f = sampleLayer(d.layer, ms), p = d.frame;
      if (!p || p.x !== f.x || p.y !== f.y || p.scale !== f.scale || p.rotate !== f.rotate) {
        const moved = f.x || f.y, turned = f.rotate || f.scale !== 1;
        d.el.setAttribute("transform", !moved && !turned ? "" : `translate(${f.x} ${f.y})${turned ? ` translate(${d.ox} ${d.oy}) rotate(${f.rotate}) scale(${f.scale}) translate(${-d.ox} ${-d.oy})` : ""}`);
      }
      if (!p || p.opacity !== f.opacity) (d.el as SVGElement).style?.setProperty("opacity", String(f.opacity));
      if (f.draw != null && (!p || p.draw !== f.draw)) (d.el as SVGElement).style?.setProperty("stroke-dashoffset", String(1 - f.draw));
      if (f.d != null && (!p || p.d !== f.d)) d.el.setAttribute("d", f.d);
      d.frame = f;
    }
  };
  const svg = (): unknown => {
    const d = doc();
    drawn = [];
    if (!d || errors().length) return h("p", { class: "m-vec-error", role: "alert" }, L().invalid ?? t`This animation cannot be played`, errors().length ? `: ${errors()[0]}` : "");
    return untrack(() => {
      const el = h("svg", { class: "m-vec-svg", viewBox: `0 0 ${d.width} ${d.height}`, role: "img", "aria-label": () => val(props.label) ?? null, "aria-hidden": () => (val(props.label) ? null : "true") },
        d.background ? h("rect", { width: String(d.width), height: String(d.height), class: "m-vec-bg", style: { fill: vectorColor(d.background) ?? "none" } }) : null,
        ...build(d.layers));
      render(now.peek());
      return el;
    });
  };

  // the time follows bind:time when it is set from outside
  effect(() => { const x = timeProp(); if (Math.abs(x - untrack(now)) > 1) { now.set(x); render(x); } });
  effect(() => { doc(); untrack(() => { const p = still(props.motion) || !playing() ? poster() : span().start; now.set(p); render(p); }); });
  // autoplay when it comes on screen (never under reduced motion: a press plays it)
  let started = false;
  effect(() => { if (visible() && !started && props.autoplay !== false && !still(props.motion)) { started = true; untrack(() => { now.set(span().start); setPlaying(true); }); } });
  let inMarker: string | null = null;
  effect(() => {
    if (!playing() || !visible() || !doc() || errors().length) return;
    onCleanup(onFrame((_t, dt) => {
      const { start, end } = untrack(span);
      let x = now.peek() + dt * (val(props.speed) ?? 1);
      if (x >= end) {
        if (untrack(loops)) x = start + ((x - start) % Math.max(1, end - start));
        else { x = end; queueMicrotask(() => { setPlaying(false); props.onComplete?.(); }); }
      }
      now.set(x);
      render(x);
      if (props.setTime) setTime(x);
      const m = untrack(doc)?.markers?.find((k) => x >= k.start && x < k.end)?.name ?? null;
      if (m !== inMarker) { inMarker = m; if (m) props.onMarker?.(m); }
    }));
  });

  const toggle = (): void => {
    const { start, end } = untrack(span);
    if (!untrack(playing) && now.peek() >= end - 1) { now.set(start); render(start); }
    setPlaying(!untrack(playing));
  };
  const stage = h("div", { class: "m-vec-stage" }, svg) as HTMLElement;
  whenVisible(stage, (v) => visible.set(v));
  const bar = props.controls ? h("div", { class: "m-vec-bar" },
    h(IconButton, { class: "m-vec-play", size: "sm", variant: "ghost", label: () => (playing() ? L().pause ?? t`Pause` : L().play ?? t`Play`),
      icon: h(MorphIcon, { name: () => (playing() ? "pause" : "play") }), onClick: toggle }),
    h(Slider, { class: "m-vec-seek", get min() { return span().start; }, get max() { return span().end; }, step: 10, value: live(() => Math.round(now())), label: L().seek ?? t`Time`,
      valueText: (v: number) => fmt(v), setValue: (v: number) => { setPlaying(false); now.set(v); render(v); setTime(v); } }),
    h("span", { class: "m-vec-time", "aria-hidden": "true" }, () => `${fmt(now() - span().start)} / ${fmt(span().end - span().start)}`)) : null;
  return h("div", { class: () => cx("m-vec", playing() && "is-playing", val(props.class)) }, stage, bar) as Element;
}
