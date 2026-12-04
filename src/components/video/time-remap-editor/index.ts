// TimeRemapEditor (march/video): the speed / time-remap panel of a clip. Folder: src/components/video/time-remap-editor/.
//   <TimeRemapEditor bind:clip={$clip} fps={25} time={$playhead} onPreview={showFrame} />
// A speed graph (speed % over the clip's length; drag a segment up or down to change its speed, a key sideways to move
// it; double-click adds a key) or the value graph (source time over timeline time), constant speed with a "maintain
// pitch" hint for audio, reverse, frame blending (nearest / blend / optical flow through the renderer's hook), linear or
// smooth curves, ramp presets, a freeze frame at the playhead and the duration before and after. All math is
// march/video/pro/remap.
//
// Pseudocode:
//   READ prop clip, fps, time, presets
//   DERIVE curve, speed and source samples, segment speeds, clip length
//   COMPOSE Segmented, NumberInput, Toggle, Chip, Button, Field
//   ROLE slider
//   ON key Arrows|Delete|Enter
//   DRAG
//   LOCK IF readonly|disabled
//   ANIMATE
//   RESPECT reduced-motion
//   FORMAT time (timecode)
//   WRITE clip
//   EMIT change, preview
import "./time-remap-editor.css";
import { signal, computed, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { cx, uid, val, clamp, type ClassProp, type MaybeFn } from "../../../core/util.ts";
import { locked } from "../../../ui/behave.ts";
import { model, live, type ControlProps } from "../../../forms/util.ts";
import { Field } from "../../../forms/field.ts";
import { play, type Played } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { track } from "../../../behaviors/drag/index.ts";
import { Segmented } from "../../forms/segmented/index.ts";
import { NumberInput } from "../../forms/number-input/index.ts";
import { Toggle } from "../../forms/toggle/index.ts";
import { Chip } from "../../actions/chip/index.ts";
import { Button } from "../../actions/button/index.ts";
import { pause } from "../../../icons/glyphs/pause.ts";
import {
  curveOf, remapOf, withRemap, setSpeed, reverse, freezeFrame, speedRamp, sourceAt, speedAt, lengthOf as clipLength, type FrameBlend, type RemapKey,
} from "../../../video/pro/remap.ts";
import { withExt, type Clip } from "../../../video/pro/model.ts";
import { timecode } from "../../../video/pro/timecode.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** A preset: a new clip from the clip and the playhead (timeline seconds). */
export type RemapPreset = (clip: Clip, time: number) => Clip;
/** A replaceable animation: gets the element and what it needs; returns the played effect (or nothing). */
export type RemapMotionFn = (el: Element, opts: { from?: number[] | undefined; to?: number[] | undefined; draw?: ((pts: number[]) => void) | undefined }) => Played | void;
/** The named animations: `curve` (the graph morphs to a new curve), `handle` (pop on grab), `preset` (chip press). */
export interface RemapMotion {
  curve?: boolean | RemapMotionFn | undefined;
  handle?: boolean | RemapMotionFn | undefined;
  preset?: boolean | RemapMotionFn | undefined;
}

/** Texts TimeRemapEditor writes itself. */
export interface TimeRemapLabels {
  panel?: string; graph?: string; mode?: string; speedMode?: string; valueMode?: string; speed?: string; pitch?: string; pitchHint?: string;
  reverse?: string; frames?: string; nearest?: string; blend?: string; optical?: string; opticalHint?: string; curve?: string; linear?: string;
  smooth?: string; presets?: string; freeze?: string; hold?: string; duration?: string; playhead?: string; freezeSegment?: string;
  segmentSpeed?: ((n: number) => string) | undefined;
  key?: ((n: number) => string) | undefined;
}

export interface TimeRemapEditorProps extends Omit<ControlProps<Clip>, "value" | "setValue"> {
  /** The clip (`bind:clip`); its curve lives in `ext.remap`. @tr Klip (`bind:clip`); eğrisi `ext.remap` içinde durur. */
  clip?: MaybeFn<Clip | undefined>;
  /** Writes the clip back (set by `bind:clip`). @tr Klibi geri yazar (`bind:clip` bunu verir). */
  setClip?: ((c: Clip) => void) | undefined;
  /** While a handle is dragged: the clip as it would be. @tr Bir tutamaç sürüklenirken: klibin olacağı hâl. */
  onPreview?: ((c: Clip) => void) | undefined;
  /** Frames per second: key steps and timecodes (default 25). @tr Saniyedeki kare: anahtar adımları ve zaman kodları (varsayılan 25). */
  fps?: number | undefined;
  /** The playhead on the timeline, seconds: the cursor line and "freeze here". @tr Zaman çizelgesindeki oynatma kafası, saniye: imleç çizgisi ve "burada dondur". */
  time?: MaybeFn<number | undefined>;
  /** Presets as chips: `{ name: (clip, time) => clip }`; false: none (default: slow, fast, ramps, bullet time, freeze, reverse). @tr Çip olarak hazır ayarlar: `{ ad: (klip, zaman) => klip }`; false: hiç. */
  presets?: false | Readonly<Record<string, RemapPreset>> | undefined;
  /** The graph (default true). @tr Grafik (varsayılan true). */
  graph?: boolean | undefined;
  /** Which graph shows first: "speed" (default) or "value". @tr İlk gösterilen grafik: "speed" (varsayılan) ya da "value". */
  mode?: "speed" | "value" | undefined;
  /** The speed / value toggle (default true). @tr Hız / değer anahtarı (varsayılan true). */
  modeToggle?: boolean | undefined;
  /** The numeric speed field (default true). @tr Sayısal hız alanı (varsayılan true). */
  speedField?: boolean | undefined;
  /** The "maintain pitch" toggle for audio (default true). @tr Ses için "perdeyi koru" anahtarı (varsayılan true). */
  pitch?: boolean | undefined;
  /** The reverse toggle (default true). @tr Ters oynatma anahtarı (varsayılan true). */
  reverse?: boolean | undefined;
  /** Frame blending picker (default true). @tr Kare harmanlama seçici (varsayılan true). */
  frames?: boolean | undefined;
  /** Linear / smooth curve picker (default true). @tr Doğrusal / yumuşak eğri seçici (varsayılan true). */
  curve?: boolean | undefined;
  /** Freeze-frame button and its duration (default true). @tr Kare dondurma düğmesi ve süresi (varsayılan true). */
  freeze?: boolean | undefined;
  /** Duration readout, old → new (default true). @tr Süre göstergesi, eski → yeni (varsayılan true). */
  duration?: boolean | undefined;
  /** Animations: false turns all off; each named one can be false or your own function. @tr Animasyonlar: false hepsini kapatır; her biri false ya da kendi fonksiyonunuz olabilir. */
  motion?: boolean | RemapMotion | undefined;
  /** Own texts; each falls back to the built-in one. @tr Kendi metinlerin; her biri yerleşik olana döner. */
  labels?: TimeRemapLabels | undefined;
  /** Extra classes on the root element. @tr Kök öğeye eklenen ek sınıflar. */
  class?: ClassProp;
}

const W = 1000, H = 300, N = 120;
const NICE = [150, 200, 300, 400, 600, 800, 1000, 1500, 2000, 4000, 10000];
const DEFAULT_CLIP: Clip = { id: "clip", track: "v1", source: { media: "" }, start: 0, in: 0, out: 4 };

/** The default presets, named in the current language. */
export function remapPresets(): Record<string, RemapPreset> {
  const ramp = (at: "in" | "out"): RemapPreset => (c) => {
    const len = clipLength(c);
    return at === "in" ? speedRamp(c, c.start, c.start + len / 3, 0.4, "smooth") : speedRamp(c, c.start + (2 * len) / 3, c.start + len, 0.4, "smooth");
  };
  return {
    [t`Slow 50%`]: (c) => setSpeed(c, 0.5),
    [t`Fast 200%`]: (c) => setSpeed(c, 2),
    [t`Ramp in`]: ramp("in"),
    [t`Ramp out`]: ramp("out"),
    [t`Bullet time`]: (c) => { const f = setSpeed(c, 2), len = clipLength(f); return speedRamp(f, f.start + len * 0.35, f.start + len * 0.65, 0.2, "smooth"); },
    [t`Freeze 1 s`]: (c, time) => freezeFrame(c, time, 1),
    [t`Reverse`]: (c) => reverse(c),
  };
}

const segSpeed = (k: readonly RemapKey[], i: number): number => { const a = k[i], b = k[i + 1]; return a && b ? (b.src - a.src) / (b.at - a.at || 1) : 1; };
const pathOf = (pts: readonly number[]): string => { let d = ""; for (let i = 0; i < pts.length; i += 2) d += `${i ? "L" : "M"}${pts[i]!.toFixed(1)} ${pts[i + 1]!.toFixed(1)}`; return d; };

/** Speed / time-remap panel of a clip: `<TimeRemapEditor bind:clip={$clip} fps={25} time={$t} />`. */
export function TimeRemapEditor(props: TimeRemapEditorProps): unknown {
  const [get, set] = model<Clip>(props, DEFAULT_CLIP, "clip");
  const id = uid("m-tr");
  const ro = (): boolean => locked(props);
  const L = (): TimeRemapLabels => props.labels ?? {};
  const fps = (): number => props.fps ?? 25;
  const tc = (sec: number): string => timecode(sec, fps());
  const preview = signal<Clip | null>(null);
  const cur = (): Clip => preview() ?? get();
  const mode = signal<"speed" | "value">(untrack(() => props.mode) ?? "speed");
  const selSeg = signal<number | null>(null);
  const hold = signal(1);
  const spanLock = signal<number | null>(null);
  const axisLock = signal<[number, number] | null>(null);
  const morph = signal<{ speed: number[]; value: number[] } | null>(null);

  // ------------------------------------------------------------------ derived curve and samples (march/video/pro/remap)
  const curve = computed(() => curveOf(cur()));
  const keys = computed(() => curve().keys);
  const len = computed(() => clipLength(cur()));
  const span = (): number => Math.max(1e-3, spanLock() ?? len());
  const samples = (c: Clip, s: number, lock: [number, number] | null = null): { speed: number[]; value: number[]; lo: number; hi: number; slo: number; shi: number } => {
    const r = curveOf(c), l = clipLength(c), sp: number[] = [], vs: number[] = [];
    for (let i = 0; i <= N; i++) { const at = (i / N) * l; sp.push(at, speedAt(r, at) * 100); vs.push(at, sourceAt(r, at)); }
    let mx = 100, mn = 0, slo = Infinity, shi = -Infinity;
    for (let i = 1; i < sp.length; i += 2) { mx = Math.max(mx, sp[i]!); mn = Math.min(mn, sp[i]!); slo = Math.min(slo, vs[i]!); shi = Math.max(shi, vs[i]!); }
    const nice = (v: number): number => NICE.find((x) => x >= v * 1.08) ?? Math.ceil(v / 1000) * 1000;
    const hi = lock ? lock[1] : nice(mx), lo = lock ? lock[0] : mn < 0 ? -nice(-mn) : 0;
    const x = (at: number): number => (at / s) * W;
    const toY = (v: number, a: number, b: number): number => H - ((v - a) / (b - a || 1)) * H;
    const speed: number[] = [], value: number[] = [];
    for (let i = 0; i < sp.length; i += 2) { speed.push(x(sp[i]!), toY(sp[i + 1]!, lo, hi)); value.push(x(vs[i]!), toY(vs[i + 1]!, slo, shi)); }
    return { speed, value, lo, hi, slo, shi };
  };
  const view = computed(() => samples(cur(), span(), axisLock()));
  const yOf = (pct: number): number => { const v = view(); return ((v.hi - pct) / (v.hi - v.lo || 1)) * 100; };
  const curveMode = (c: Clip): "linear" | "smooth" => { const r = remapOf(c); return r ? r.curve ?? "smooth" : "linear"; };
  const reversed = (): boolean => { const k = keys(); return k.length > 1 && k[0]!.src > k[k.length - 1]!.src; };

  // ------------------------------------------------------------------ motion (each named animation replaceable)
  const motionOn = (name: keyof RemapMotion): boolean | RemapMotionFn => {
    const m = props.motion;
    if (m === false || still(m === undefined || m === true ? undefined : m)) return false;
    const own = typeof m === "object" ? m[name] : undefined;
    return own === undefined ? true : own;
  };
  const run = (name: keyof RemapMotion, el: Element | undefined, o: Parameters<RemapMotionFn>[1], def: () => Played): void => {
    const m = motionOn(name);
    if (!el || m === false) return;
    if (typeof m === "function") m(el, o); else def();
  };
  const pop = (el: Element): void => run("handle", el, {}, () => play(el, [{ scale: "1" }, { scale: "1.45" }, { scale: "1.15" }], { duration: 260, easing: "back" }));

  // ------------------------------------------------------------------ edits
  let graphEl: HTMLElement | undefined, lineEl: SVGPathElement | undefined;
  const commit = (c: Clip, animate = false): void => {
    if (ro()) return;
    const before = animate ? untrack(() => samples(get(), len())) : null;
    preview.set(null);
    set(c);
    if (!before) return;
    const after = untrack(() => samples(c, span()));
    const draw = (pts: number[]): void => { const k = pts.length / 2; morph.set({ speed: pts.slice(0, k), value: pts.slice(k) }); };
    const from = [...before.speed, ...before.value], to = [...after.speed, ...after.value];
    run("curve", lineEl, { from, to, draw }, () => {
      const p = play(lineEl!, [{ opacity: 1 }, { opacity: 1 }], {
        duration: 460, easing: "expo",
        onUpdate: (q: number) => draw(from.map((a, i) => a + (to[i]! - a) * q)),
        onComplete: () => morph.set(null),
      });
      void p.finished.then(() => morph.set(null));
      return p;
    });
  };
  const show = (c: Clip): void => { preview.set(c); props.onPreview?.(c); };
  const endDrag = (): void => { const p = untrack(preview); spanLock.set(null); axisLock.set(null); if (p) commit(p); };
  const segRamp = (c: Clip, i: number, speed: number): Clip => { const k = curveOf(c).keys; return speedRamp(c, c.start + k[i]!.at, c.start + k[i + 1]!.at, speed, curveMode(c)); };
  const setSegSpeed = (i: number, pct: number): void => {
    const c = untrack(get), s0 = segSpeed(curveOf(c).keys, i);
    if (!s0) return;
    commit(segRamp(c, i, Math.sign(s0) * clamp(pct, 5, 1000) / 100));
  };
  const moveKey = (c: Clip, i: number, at: number): Clip => {
    const r = curveOf(c), k = r.keys, f = 1 / fps();
    const lo = (k[i - 1]?.at ?? 0) + f, hi = k[i + 1] ? k[i + 1]!.at - f : Math.max(lo, clipLength(c) * 4);
    return withRemap(c, { ...r, keys: k.map((x, j) => (j === i ? { ...x, at: clamp(Math.round(at * fps()) / fps(), lo, hi) } : x)) });
  };
  const removeKey = (i: number): void => {
    const c = untrack(get), r = curveOf(c);
    if (i <= 0 || i >= r.keys.length - 1) return;
    commit(withRemap(c, { ...r, keys: r.keys.filter((_, j) => j !== i) }), true);
  };
  const addKey = (at: number): void => {
    const c = untrack(get), r = curveOf(c);
    if (ro() || r.keys.some((k) => Math.abs(k.at - at) < 1 / fps())) return;
    commit(withRemap(c, { ...r, curve: r.curve ?? curveMode(c), keys: [...r.keys, { at, src: sourceAt(r, at) }] }));
  };

  // ------------------------------------------------------------------ graph: speed (or source time) over the clip's length
  let speedInput: HTMLInputElement | undefined;
  const segName = (i: number): string => L().segmentSpeed?.(i + 1) ?? t`Segment ${i + 1} speed`;
  const pill = (i: number): Element => {
    const sp = (): number => segSpeed(keys(), i) * 100;
    const el = h("div", {
      class: () => cx("m-tr-seg", selSeg() === i && "is-selected", sp() === 0 && "is-freeze"), role: "slider", tabindex: "0", "aria-orientation": "vertical",
      "aria-label": () => segName(i), "aria-valuemin": "5", "aria-valuemax": "1000", "aria-valuenow": () => String(Math.round(Math.abs(sp()))),
      "aria-valuetext": () => (sp() === 0 ? L().freezeSegment ?? t`Freeze` : `${Math.round(sp())} %`), "aria-disabled": () => (ro() || sp() === 0 ? "true" : null),
      style: () => { const k = keys(), a = k[i]?.at ?? 0, b = k[i + 1]?.at ?? a; return { "--m-tr-x": String(((a + b) / 2 / span()) * 100), "--m-tr-w": String(((b - a) / span()) * 100), "--m-tr-y": String(yOf(sp())) }; },
      onFocus: () => selSeg.set(i),
      onKeyDown: (e: KeyboardEvent) => {
        if (e.key === "Enter") { e.preventDefault(); selSeg.set(i); speedInput?.focus(); speedInput?.select(); return; }
        if (ro() || (e.key !== "ArrowUp" && e.key !== "ArrowDown")) return;
        e.preventDefault();
        setSegSpeed(i, Math.abs(sp()) + (e.key === "ArrowUp" ? 1 : -1) * (e.shiftKey ? 25 : 5));
      },
    }, h("span", { class: "m-tr-seg-label" }, () => (sp() === 0 ? L().freezeSegment ?? t`Freeze` : `${Math.round(Math.abs(sp()))}%`))) as HTMLElement;
    let base: Clip = untrack(get), s0 = 1;
    track(el, {
      area: () => graphEl,
      onStart: () => {
        base = untrack(get); s0 = segSpeed(curveOf(base).keys, i);
        if (ro() || !s0 || untrack(mode) !== "speed") return false;
        const v = untrack(view);
        axisLock.set([v.lo, v.hi]); spanLock.set(untrack(len)); selSeg.set(i); pop(el);
      },
      onMove: (p) => {
        if (Math.abs(p.dy) < 2) return;
        const [lo, hi] = untrack(axisLock) ?? [0, 200];
        const pct = clamp(Math.abs(s0) * 100 - (p.dy / (p.rect.height || 1)) * (hi - lo) * Math.sign(s0), 5, 1000);
        show(segRamp(base, i, (Math.sign(s0) * pct) / 100));
      },
      onEnd: endDrag,
    });
    return el;
  };
  const handle = (i: number): Element => {
    const k = (): RemapKey | undefined => keys()[i];
    const el = h("div", {
      class: () => cx("m-tr-key", i === 0 && "is-fixed"), role: "slider", tabindex: "0",
      "aria-label": () => L().key?.(i + 1) ?? t`Key ${i + 1}`, "aria-valuemin": "0", "aria-valuemax": () => String(Math.round(span() * fps() * 4)),
      "aria-valuenow": () => String(Math.round((k()?.at ?? 0) * fps())), "aria-valuetext": () => tc(k()?.at ?? 0), "aria-readonly": () => (ro() || i === 0 ? "true" : null),
      style: () => ({ "--m-tr-x": String(((k()?.at ?? 0) / span()) * 100) }),
      onKeyDown: (e: KeyboardEvent) => {
        if (ro()) return;
        const c = untrack(get), n = curveOf(c).keys.length;
        if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); removeKey(i); }
        else if ((e.key === "ArrowLeft" || e.key === "ArrowRight") && i > 0) { e.preventDefault(); commit(moveKey(c, i, (k()?.at ?? 0) + (e.key === "ArrowRight" ? 1 : -1) / fps())); }
        else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
          e.preventDefault();
          const s = Math.min(i, n - 2), now = Math.abs(segSpeed(curveOf(c).keys, s)) * 100;
          setSegSpeed(s, now + (e.key === "ArrowUp" ? 1 : -1) * (e.shiftKey ? 5 : 1));
        }
      },
    }) as HTMLElement;
    let base: Clip = untrack(get), baseLen = 1;
    track(el, {
      area: () => graphEl, clamp: false,
      onStart: () => { if (ro() || i === 0) return false; base = untrack(get); baseLen = clipLength(base); spanLock.set(baseLen); axisLock.set([untrack(view).lo, untrack(view).hi]); pop(el); },
      onMove: (p) => {
        if (Math.abs(p.dx) < 2) return;
        const next = moveKey(base, i, (p.px / (p.rect.width || 1)) * baseLen);
        spanLock.set(Math.max(baseLen, clipLength(next)));
        show(next);
      },
      onEnd: () => { endDrag(); el.focus({ preventScroll: true }); },
    });
    return el;
  };
  const shape = computed(() => keys().length);
  const gid = `${id}-fill`;
  const graph = props.graph === false ? null : h("div", {
    class: "m-tr-graph", role: "group", "aria-label": () => L().graph ?? t`Speed graph: drag a segment up or down, a key sideways; double-click adds a key`,
    ref: (x: HTMLElement) => { graphEl = x; },
    onDblClick: (e: MouseEvent) => {
      if ((e.target as Element).closest(".m-tr-seg, .m-tr-key") || !graphEl) return;
      const r = graphEl.getBoundingClientRect();
      if (r.width) addKey(((e.clientX - r.left) / r.width) * untrack(span));
    },
  },
  h("svg", { xmlns: "http://www.w3.org/2000/svg", class: "m-tr-svg", viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: "none", "aria-hidden": "true" },
    h("defs", null, h("linearGradient", { id: gid, x1: "0", y1: "0", x2: "0", y2: "1" }, h("stop", { offset: "0", class: "m-tr-stop-a" }), h("stop", { offset: "1", class: "m-tr-stop-b" }))),
    h("line", { class: "m-tr-base", x1: "0", x2: String(W), y1: () => String((yOf(100) / 100) * H), y2: () => String((yOf(100) / 100) * H), "vector-effect": "non-scaling-stroke" }),
    h("path", { class: "m-tr-area", fill: `url(#${gid})`, d: () => { const v = view(), pts = morph()?.[mode()] ?? v[mode()], base = mode() === "speed" ? (yOf(0) / 100) * H : H; return `${pathOf(pts)}L${pts[pts.length - 2] ?? W} ${base}L${pts[0] ?? 0} ${base}Z`; } }),
    h("path", { class: "m-tr-line", "vector-effect": "non-scaling-stroke", ref: (x: SVGPathElement) => { lineEl = x; }, d: () => pathOf(morph()?.[mode()] ?? view()[mode()]) })),
  h("div", { class: "m-tr-axis", "aria-hidden": "true" },
    h("span", { class: "m-tr-axis-hi" }, () => (mode() === "speed" ? `${view().hi}%` : tc(view().shi))),
    h("span", { class: "m-tr-axis-mid", style: () => ({ "--m-tr-y": String(yOf(100)) }), hidden: () => mode() !== "speed" }, "100%"),
    h("span", { class: "m-tr-axis-lo" }, () => (mode() === "speed" ? `${view().lo}%` : tc(view().slo)))),
  h("div", { class: "m-tr-cursor", "aria-hidden": "true", hidden: () => { const tm = val(props.time); if (tm == null) return true; const x = (tm - cur().start) / span(); return x < 0 || x > 1; }, style: () => ({ "--m-tr-x": String((((val(props.time) ?? 0) - cur().start) / span()) * 100) }) }),
  h("div", { class: "m-tr-segs" }, () => { const n = shape(); return untrack(() => Array.from({ length: Math.max(0, n - 1) }, (_, i) => pill(i))); }),
  h("div", { class: "m-tr-keys" }, () => { const n = shape(); return untrack(() => Array.from({ length: n }, (_, i) => handle(i))); }));

  // ------------------------------------------------------------------ controls
  const shownSpeed = (): number => {
    const s = selSeg(), k = keys();
    if (s != null && s < k.length - 1) return Math.round(Math.abs(segSpeed(k, s)) * 1000) / 10;
    const l = len(), a = k[0]?.src ?? 0, b = k[k.length - 1]?.src ?? 0;
    return Math.round((l ? Math.abs(b - a) / l : 1) * 1000) / 10;
  };
  const speedField = props.speedField === false ? null : h(Field, {
    id: `${id}-speed`, compact: true, class: "m-tr-field m-tr-speed",
    label: () => { const s = selSeg(); return s != null && s < keys().length - 1 ? segName(s) : L().speed ?? t`Speed`; },
  }, h(NumberInput, {
    id: `${id}-speed`, min: 5, max: 1000, step: 5, decimals: 1, suffix: "%", value: live(shownSpeed), readonly: live(ro),
    ref: (x: HTMLInputElement) => { speedInput = x; },
    onChange: (n: number | null) => {
      if (n == null || ro()) return;
      const s = untrack(selSeg), c = untrack(get);
      if (s != null && s < curveOf(c).keys.length - 1) setSegSpeed(s, n);
      else commit(setSpeed(c, ((untrack(reversed) ? -1 : 1) * clamp(n, 5, 1000)) / 100), true);
    },
  }));
  const pitch = props.pitch === false ? null : h("div", { class: "m-tr-pitch" },
    h(Toggle, { value: live(() => cur().ext?.["pitch"] !== false), disabled: live(ro), label: () => L().pitch ?? t`Maintain audio pitch`, onChange: (v: boolean | null) => commit(withExt(untrack(get), "pitch", v ? undefined : false)) }),
    h("small", { class: "m-tr-hint" }, () => L().pitchHint ?? t`Audio keeps its pitch at any speed (the renderer's time-stretch).`));
  const reverseToggle = props.reverse === false ? null : h(Toggle, { class: "m-tr-reverse", value: live(reversed), disabled: live(ro), label: () => L().reverse ?? t`Reverse`, onChange: () => commit(reverse(untrack(get)), true) });
  const frames = props.frames === false ? null : h(Field, { id: `${id}-frames`, compact: true, class: "m-tr-field", label: () => L().frames ?? t`Frame blending` },
    h(Segmented, {
      id: `${id}-frames`, size: "sm" as const, value: live((): FrameBlend => remapOf(cur())?.frames ?? "blend"), disabled: live(ro),
      options: live(() => [
        { value: "nearest", label: L().nearest ?? t`Nearest` },
        { value: "blend", label: L().blend ?? t`Blend` },
        { value: "optical", label: L().optical ?? t`Optical flow`, title: L().opticalHint ?? t`Uses the renderer's optical-flow hook (blends without one)` },
      ]),
      onChange: (v: FrameBlend | null) => { if (v) { const c = untrack(get); commit(withRemap(c, { ...curveOf(c), curve: curveMode(c), frames: v })); } },
    }));
  const curvePick = props.curve === false ? null : h(Field, { id: `${id}-curve`, compact: true, class: "m-tr-field", label: () => L().curve ?? t`Curve` },
    h(Segmented, {
      id: `${id}-curve`, size: "sm" as const, value: live(() => curveMode(cur())), disabled: live(ro),
      options: live(() => [{ value: "linear", label: L().linear ?? t`Linear` }, { value: "smooth", label: L().smooth ?? t`Smooth` }]),
      onChange: (v: "linear" | "smooth" | null) => { if (v) { const c = untrack(get); commit(withRemap(c, { ...curveOf(c), curve: v }), true); } },
    }));
  const presetList = (): [string, RemapPreset][] => Object.entries(props.presets === undefined ? remapPresets() : props.presets || {});
  const presets = props.presets === false ? null : h("div", { class: "m-tr-presets", role: "group", "aria-label": () => L().presets ?? t`Presets` },
    () => presetList().map(([name, fn]) => h(Chip, {
      size: "sm", class: "m-tr-preset",
      onClick: (e: MouseEvent) => {
        if (ro()) return;
        const chip = (e.currentTarget as Element).closest(".m-tr-preset") ?? undefined;
        run("preset", chip, {}, () => play(chip!, [{ scale: ".9" }, { scale: "1" }], { duration: 320, easing: "back" }));
        const c = untrack(get), tm = val(props.time);
        selSeg.set(null);
        commit(fn(c, tm != null && tm >= c.start && tm <= c.start + clipLength(c) ? tm : c.start + clipLength(c) / 2), true);
      },
    }, name)));
  const freeze = props.freeze === false ? null : h("div", { class: "m-tr-freeze" },
    h(Button, {
      variant: "secondary", size: "sm", icon: pause, class: "m-tr-freeze-btn", disabled: ro,
      onClick: () => { const c = untrack(get), tm = val(props.time), l = clipLength(c); commit(freezeFrame(c, tm != null && tm >= c.start && tm <= c.start + l ? tm : c.start + l / 2, untrack(hold)), true); },
    }, () => L().freeze ?? t`Freeze frame`),
    h(Field, { id: `${id}-hold`, compact: true, class: "m-tr-field m-tr-hold", label: () => L().hold ?? t`Hold (s)` },
      h(NumberInput, { id: `${id}-hold`, min: 1 / 25, max: 600, step: 0.5, decimals: 2, value: live(hold), onChange: (n: number | null) => { if (n != null) hold.set(n); } })));
  const duration = props.duration === false ? null : h("p", { class: "m-tr-duration", "aria-live": "polite" },
    h("span", { class: "m-tr-duration-label" }, () => L().duration ?? t`Duration`),
    h("span", { class: "m-tr-tc m-tr-old" }, () => tc(Math.abs(cur().out - cur().in))),
    h("span", { class: "m-tr-arrow", "aria-hidden": "true" }, "→"),
    h("b", { class: "m-tr-tc m-tr-new" }, () => tc(len())));

  return h("div", {
    class: () => cx("m-tr", `is-${mode()}`, ro() && "is-readonly", val(props.class)), id, role: "group",
    "aria-label": () => props["aria-label"] ?? L().panel ?? t`Speed and time remapping`,
  },
  props.modeToggle === false || props.graph === false ? null : h(Segmented, {
    size: "sm" as const, class: "m-tr-mode", indicator: "slide" as const, "aria-label": L().mode ?? t`Graph`, value: live(mode), onChange: (v: "speed" | "value" | null) => { if (v) mode.set(v); },
    options: live(() => [{ value: "speed", label: L().speedMode ?? t`Speed` }, { value: "value", label: L().valueMode ?? t`Source time` }]),
  }),
  graph, duration,
  h("div", { class: "m-tr-controls" }, speedField, reverseToggle, curvePick, frames, freeze),
  pitch, presets);
}
