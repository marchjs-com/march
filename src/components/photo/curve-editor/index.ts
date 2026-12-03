// CurveEditor (march/photo): tone curves for march/image's `curves` op. Folder: src/components/photo/curve-editor/.
//   <CurveEditor bind:value={$curves} histogram={hist} />   value: { rgb, r, g, b: [x, y][] } (0–1, display values)
// The value is the op's params as they are: `doc.set("curves", $curves)`. The curve drawn is the op's own spline
// (curveTable), so what you see is exactly what is applied. Press the plot to add a point and drag it, double-click a
// point to remove it; on a focused point arrows move it (Shift ×10), Delete removes, + adds one, [ ] / Home / End go to
// another point. A reset (and switching channel, or a new value from outside) glides the curve on the motion engine.
import "./curve-editor.css";
import { signal, computed, effect, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { track, arrowStep } from "../../../behaviors/drag/index.ts";
import { t, messages } from "../../../core/i18n.ts";
import { cx, uid, val, clamp, later, type ClassProp } from "../../../core/util.ts";
import { locked } from "../../../ui/behave.ts";
import { glyph } from "../../../ui/util.ts";
import { model, ctl, live, type ControlProps } from "../../../forms/util.ts";
import { roving } from "../../../ui/focus.ts";
import { Segmented } from "../../forms/segmented/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { refresh } from "../../../icons/glyphs/refresh.ts";
import { animateValue } from "../../../motion/engine/value.ts";
import type { Playback } from "../../../motion/engine/playback.ts";
import { still } from "../../../motion/engine/parts.ts";
import { curveTable } from "../../../image/color.ts";
import type { Histogram } from "../../../image/analysis.ts";
import type { CurvesParams, CurvePoints } from "../../../image/ops/curves.ts";
import tr from "./tr.ts";

messages("tr", tr);

export type { CurvesParams, CurvePoints };
/** A curve of the `curves` op: the master curve or one colour channel. */
export type CurveChannel = "rgb" | "r" | "g" | "b";
/** Every channel, in the order the channel picker shows them. */
export const CURVE_CHANNELS: readonly CurveChannel[] = ["rgb", "r", "g", "b"];
/** The straight line: a channel that changes nothing. */
export const identityCurve = (): CurvePoints => [[0, 0], [1, 1]];
/** Params with every channel straight. */
export const identityCurves = (): CurvesParams => ({ rgb: identityCurve(), r: identityCurve(), g: identityCurve(), b: identityCurve() });

export interface CurveEditorProps extends ControlProps<CurvesParams> {
  /** The channel being edited; with `bind:channel` the picker writes it back. Default "rgb". @tr Düzenlenen kanal; `bind:channel` ile seçici geri yazar. Varsayılan "rgb". */
  channel?: CurveChannel | undefined;
  /** Writes the channel back (set by `bind:channel`). @tr Kanalı geri yazar (`bind:channel` bunu verir). */
  setChannel?: ((c: CurveChannel) => void) | undefined;
  /** The channel picker: true (every channel, default), false (none), or the channels to offer. @tr Kanal seçici: true (bütün kanallar, varsayılan), false (yok) ya da sunulacak kanallar. */
  channels?: boolean | readonly CurveChannel[] | undefined;
  /** Histogram behind the curve: march/image's `histogram()` (each channel shows its own) or 256 bins. @tr Eğrinin arkasındaki histogram: march/image'ın `histogram()` sonucu (her kanal kendininkini gösterir) ya da 256 kutu. */
  histogram?: Histogram | Uint32Array | null | undefined;
  /** The grid: true (quarters, default), false, or the number of divisions. @tr Izgara: true (çeyrekler, varsayılan), false ya da bölme sayısı. */
  grid?: boolean | number | undefined;
  /** The other channels' changed curves drawn faintly behind. Default true. @tr Diğer kanalların değişmiş eğrileri arkada soluk çizilir. Varsayılan true. */
  ghosts?: boolean | undefined;
  /** The "In 128 · Out 140" line of the active point. Default true. @tr Etkin noktanın "Giriş 128 · Çıkış 140" satırı. Varsayılan true. */
  readout?: boolean | undefined;
  /** The reset button (straightens the current channel). Default true. @tr Sıfırla düğmesi (geçerli kanalı düzeltir). Varsayılan true. */
  reset?: boolean | undefined;
  /** Called with the value when an edit ends (pointer released, a key, add, remove, reset): render at full size then. @tr Bir düzenleme bitince değerle çağrılır (işaretçi bırakılınca, tuş, ekleme, silme, sıfırlama): tam boyutlu çizim o zaman. */
  onCommit?: ((v: CurvesParams) => void) | undefined;
  /** Animations (the curve gliding on reset, channel change and new values); false turns them off. Reduced motion is respected. @tr Animasyonlar (sıfırlamada, kanal değişince ve yeni değerde eğrinin kayması); false kapatır. Azaltılmış hareket tercihine uyulur. */
  motion?: boolean | undefined;
  /** Your own words for the texts the editor writes (any subset). @tr Düzenleyicinin yazdığı metinler için kendi sözlerin (istediğin kadarı). */
  labels?: {
    /** Name of the editor (default "Tone curve"). */
    editor?: string;
    /** Name of the channel picker. */
    channel?: string;
    /** Channel names. */
    rgb?: string; r?: string; g?: string; b?: string;
    /** Name of the plot: `(channel) => "Curve RGB"`. */
    curve?: (channel: string) => string;
    /** Name of a point: `(n, count) => "Point 2 of 4"`. */
    point?: (n: number, count: number) => string;
    /** Value text of a point (0–255): `(input, output) => "input 128 → output 140"`. */
    pointValue?: (input: number, output: number) => string;
    /** The readout: `(input, output) => "In 128 · Out 140"`. */
    readout?: (input: number, output: number) => string;
    /** The reset button. */
    reset?: string;
    /** Key hint read with the plot. */
    hint?: string;
  } | undefined;
  /** Extra classes on the editor. @tr Düzenleyiciye eklenen sınıflar. */
  class?: ClassProp;
}

// plot: x 0–1 → 0–100 to the right, y 0–1 → 100–0 (up is brighter); strokes and dots keep their pixel size
const X = (x: number): number => x * 100, Y = (y: number): number => 100 - y * 100;
const N = 257; // samples of the drawn curve (x = i / 256: the op's own spline at those inputs)
const GAP = 1 / 255; // points never share an input
const r4 = (n: number): number => Math.round(n * 10000) / 10000;
const to255 = (n: number): number => Math.round(n * 255);
const pathOf = (tab: ArrayLike<number>): string => { let d = ""; for (let i = 0; i < tab.length; i++) d += `${i ? "L" : "M"}${r4((i / (tab.length - 1)) * 100)} ${r4(Y(tab[i]!))}`; return d; };
/** Points of a channel, sorted, inside 0–1; an empty channel is the straight line. */
export function curvePoints(v: Partial<CurvesParams> | null | undefined, ch: CurveChannel): CurvePoints {
  const p = v?.[ch];
  if (!p || !p.length) return identityCurve();
  return p.map(([x, y]) => [clamp(x, 0, 1), clamp(y, 0, 1)] as [number, number]).sort((a, b) => a[0] - b[0]);
}
const straight = (p: CurvePoints): boolean => p.length === 2 && p[0]![0] === 0 && p[0]![1] === 0 && p[1]![0] === 1 && p[1]![1] === 1;
/** Bins of a channel: a Histogram gives its own channel (luminance for rgb), plain bins are used as they are. */
const binsOf = (hg: Histogram | Uint32Array | null | undefined, ch: CurveChannel): Uint32Array | null =>
  !hg ? null : hg instanceof Uint32Array ? hg : ch === "rgb" ? hg.l : hg[ch];
/** Area path of the bins (0–100 box), softened [1 2 1] and scaled to the tallest inner bin (clipped ends don't flatten it). */
function histPath(bins: Uint32Array): string {
  const n = bins.length, s = new Float32Array(n);
  for (let i = 0; i < n; i++) s[i] = (bins[Math.max(0, i - 1)]! + 2 * bins[i]! + bins[Math.min(n - 1, i + 1)]!) / 4;
  let max = 0; for (let i = 1; i < n - 1; i++) max = Math.max(max, s[i]!);
  if (!max) return "";
  let d = "M0 100";
  for (let i = 0; i < n; i++) d += `L${r4((i / (n - 1)) * 100)} ${r4(100 - Math.min(1, s[i]! / max) * 100)}`;
  return `${d}L100 100Z`;
}
/** A round dot of fixed pixel size: a zero-length line with round caps and a non-scaling stroke. */
const dot = (cls: string, x: () => number, y: () => number, extra: Record<string, unknown> = {}): Element =>
  h("line", { class: cls, x1: x, y1: y, x2: x, y2: y, ...extra });

/** Tone curve editor for the `curves` op: `<CurveEditor bind:value={$curves} />`. */
export function CurveEditor(props: CurveEditorProps): unknown {
  const [get, set] = model<CurvesParams>(props, identityCurves());
  const [chan, setChan] = model<CurveChannel>(props, "rgb", "channel");
  const c = ctl(props);
  const id = uid("m-ce");
  const ro = (): boolean => locked(props);
  const L = (): NonNullable<CurveEditorProps["labels"]> => props.labels ?? {};
  const NAMES = (): Record<CurveChannel, string> => ({ rgb: L().rgb ?? t`RGB`, r: L().r ?? t`Red`, g: L().g ?? t`Green`, b: L().b ?? t`Blue` });
  const pts = computed(() => curvePoints(get(), chan()));
  const count = computed(() => pts().length);
  const activeRaw = signal(0);
  // the active point (the one Tab stop) stays inside the list when points go or the channel changes
  const active = Object.assign(() => Math.min(activeRaw(), count() - 1), { set: (i: number) => activeRaw.set(i) });
  const dragging = signal(false);
  let svg: SVGSVGElement;

  // ------------------------------------------------------------------ edits
  let mine: CurvesParams | null = null; // the last value this editor wrote: it is drawn at once, no glide
  const write = (p: CurvePoints, commit = false): void => {
    if (ro()) return;
    const v: CurvesParams = { ...identityCurves(), ...get(), [chan()]: p.map(([x, y]) => [r4(x), r4(y)]) };
    mine = v;
    set(v);
    if (commit) props.onCommit?.(v);
  };
  /** Move point i to (x, y): inside 0–1, its input between its neighbours'. */
  const moveTo = (p: CurvePoints, i: number, x: number, y: number): CurvePoints => {
    const lo = i > 0 ? p[i - 1]![0] + GAP : 0, hi = i < p.length - 1 ? p[i + 1]![0] - GAP : 1;
    const out = p.map((q) => [...q] as [number, number]);
    out[i] = [clamp(x, lo, Math.max(lo, hi)), clamp(y, 0, 1)];
    return out;
  };
  const focusPoint = (i: number): void => { active.set(i); later(() => (svg?.querySelector(`[data-i="${i}"]`) as SVGElement | null)?.focus?.(), 0); };
  const removeAt = (i: number): void => {
    const p = pts.peek();
    if (ro() || i <= 0 || i >= p.length - 1) return; // the two ends stay (move them for black and white points)
    write(p.filter((_, k) => k !== i), true);
    focusPoint(Math.min(i, p.length - 2));
  };
  /** Add a point at input x on the curve (or at output y); returns its index. */
  const addAt = (x: number, y?: number): number => {
    const p = pts.peek();
    if (p.some((q) => Math.abs(q[0] - x) < GAP * 2)) return p.findIndex((q) => Math.abs(q[0] - x) < GAP * 2);
    const yy = y ?? curveTable(p, N)[Math.round(clamp(x, 0, 1) * (N - 1))]!;
    const next = [...p, [x, yy] as [number, number]].sort((a, b) => a[0] - b[0]);
    write(next);
    return next.findIndex((q) => q[0] === x);
  };
  const resetChannel = (): void => { if (ro()) return; mine = null; const v: CurvesParams = { ...identityCurves(), ...get(), [chan()]: identityCurve() }; set(v); props.onCommit?.(v); active.set(0); };

  // ------------------------------------------------------------------ the drawn curve (glides on the motion engine)
  const target = computed(() => Array.from(curveTable(pts(), N)));
  const shown = signal<number[]>(untrack(target), { equals: false });
  const gliding = signal(false);
  let glide: Playback | null = null, lastChan = untrack(chan);
  effect(() => {
    const to = target(), v = get(), ch = chan();
    untrack(() => {
      glide?.cancel(); glide = null;
      const from = shown.peek().slice();
      const same = from.every((y, i) => Math.abs(y - to[i]!) < 1e-6);
      const jump = same || dragging.peek() || (v === mine && ch === lastChan) || still(props.motion);
      lastChan = ch;
      if (jump) { shown.set(to); gliding.set(false); return; }
      gliding.set(true);
      const me = (glide = animateValue<number[]>(from, to, { duration: 420, easing: "expo", onUpdate: (y) => shown.set(y as number[]) }));
      void me.finished.then(() => { if (glide === me) { glide = null; gliding.set(false); } });
    });
  });
  // the other channels' curves, faint, in their colours
  const ghosts = computed(() => (props.ghosts === false ? [] : CURVE_CHANNELS.filter((k) => k !== chan()).map((k) => ({ k, p: curvePoints(get(), k) })).filter((g) => !straight(g.p))));

  // ------------------------------------------------------------------ plot
  const NS = { xmlns: "http://www.w3.org/2000/svg" };
  const divisions = (): number => { const g = props.grid; return g === false ? 0 : typeof g === "number" ? Math.max(1, Math.round(g)) : 4; };
  const grid = () => { const n = divisions(), out: Element[] = []; for (let k = 1; k < n; k++) { const v = (k / n) * 100; out.push(h("line", { class: "m-ce-grid", x1: v, y1: 0, x2: v, y2: 100 }), h("line", { class: "m-ce-grid", x1: 0, y1: v, x2: 100, y2: v })); } return out; };
  const hist = computed(() => { const b = binsOf(val(props.histogram), chan()); return b ? histPath(b) : ""; });
  const valueText = (i: number): string => {
    const q = pts()[i] ?? [0, 0], a = to255(q[0]), b = to255(q[1]);
    return L().pointValue ? L().pointValue!(a, b) : t`input ${a} → output ${b}`;
  };
  const point = (i: number): Element => {
    const px = (): number => X(pts()[i]?.[0] ?? 0), py = (): number => Y(pts()[i]?.[1] ?? 0);
    return h("g", { class: () => cx("m-ce-point", active() === i && "is-active") },
      dot("m-ce-ring", px, py, { "aria-hidden": "true" }),
      dot("m-ce-knob", px, py, {
        "data-i": String(i), role: "slider", tabindex: () => (props.disabled ? "-1" : active() === i ? "0" : "-1"),
        "aria-label": () => (L().point ? L().point!(i + 1, count()) : t`Point ${i + 1} of ${count()}`),
        "aria-valuemin": "0", "aria-valuemax": "255", "aria-valuenow": () => String(to255(pts()[i]?.[1] ?? 0)), "aria-valuetext": () => valueText(i),
        "aria-disabled": () => (ro() ? "true" : null),
        onFocus: () => active.set(i),
        onDblClick: (e: MouseEvent) => { e.preventDefault(); removeAt(i); },
        onKeyDown: (e: KeyboardEvent) => onKey(e, i),
      }));
  };
  const onKey = (e: KeyboardEvent, i: number): void => {
    const p = pts.peek();
    if (e.key === "Home" || e.key === "End") { const el = roving(e, [...svg.querySelectorAll<SVGElement & HTMLElement>(".m-ce-knob")]); if (el) active.set(+(el.getAttribute("data-i") ?? 0)); return; }
    if (e.key === "[" || e.key === "]") { e.preventDefault(); focusPoint(clamp(i + (e.key === "]" ? 1 : -1), 0, p.length - 1)); return; }
    if (ro()) return;
    if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); removeAt(i); return; }
    if (e.key === "+" || e.key === "=" || e.key === "Insert") {
      e.preventDefault();
      const j = i < p.length - 1 ? i : i - 1;
      if (j < 0) return;
      const k = addAt((p[j]![0] + p[j + 1]![0]) / 2);
      props.onCommit?.(get());
      focusPoint(k);
      return;
    }
    const st = arrowStep(e); // curves read left → right in every writing direction: no mirroring
    if (!st || st.home || st.end) return;
    e.preventDefault();
    // steps of one level on the 0–255 scale the value text reads
    write(moveTo(p, i, (to255(p[i]![0]) + st.dx) / 255, (to255(p[i]![1]) - st.dy) / 255), true);
  };
  const channelClass = (k: CurveChannel): string => `is-ch-${k}`;
  svg = h("svg", {
    ...NS, class: "m-ce-plot", viewBox: "0 0 100 100", preserveAspectRatio: "none", role: "group",
    "aria-label": () => (L().curve ? L().curve!(NAMES()[chan()]) : t`Curve ${NAMES()[chan()]}`), "aria-describedby": `${id}-hint`,
  },
  h("rect", { class: "m-ce-zone", x: 0, y: 0, width: 100, height: 100 }),
  () => (hist() ? h("path", { class: "m-ce-hist", d: hist }) : null),
  grid,
  h("line", { class: "m-ce-diag", x1: 0, y1: 100, x2: 100, y2: 0 }),
  () => ghosts().map((g) => h("path", { class: cx("m-ce-ghost", channelClass(g.k)), d: pathOf(curveTable(g.p, N)) })),
  h("path", { class: "m-ce-curve-glow", d: () => pathOf(shown()) }),
  h("path", { class: "m-ce-curve", d: () => pathOf(shown()) }),
  h("g", { class: () => cx("m-ce-points", gliding() && "is-gliding") }, () => Array.from({ length: count() }, (_, i) => point(i)))) as SVGSVGElement;

  // pointer: press a point to drag it; press anywhere else to add a point there and drag it
  let drag = 0, ox = 0, oy = 0; // the point's offset from the press: it does not jump under the pointer
  track(svg, {
    onStart: (p) => {
      if (ro()) return false;
      const x = p.x, y = 1 - p.y, list = pts.peek();
      const hit = (p.event.target as Element)?.closest?.("[data-i]");
      let i = hit ? +(hit.getAttribute("data-i") ?? -1) : -1;
      if (i < 0) {
        // near a point (12 px): take it; else a new point where the press is
        const w = p.rect.width || 1, hh = p.rect.height || 1;
        let best = Infinity;
        list.forEach((q, k) => { const d = Math.hypot((q[0] - x) * w, (q[1] - y) * hh); if (d < best) { best = d; i = d <= 12 ? k : i; } });
        if (i < 0) i = addAt(x, y);
      }
      const q = pts.peek()[i] ?? [x, y];
      drag = i; ox = q[0] - x; oy = q[1] - y;
      dragging.set(true);
      active.set(i);
    },
    onMove: (p) => { write(moveTo(pts.peek(), drag, p.x + ox, 1 - p.y + oy)); },
    onEnd: () => { dragging.set(false); props.onCommit?.(get()); focusPoint(drag); },
  });

  // ------------------------------------------------------------------ picker, readout, reset
  const offered = (): CurveChannel[] => { const o = props.channels; return o === false ? [] : Array.isArray(o) ? CURVE_CHANNELS.filter((k) => o.includes(k)) : [...CURVE_CHANNELS]; };
  const picker = () => (offered().length > 1 ? h(Segmented, {
    class: "m-ce-channels", size: "sm" as const,"aria-label": live(() => L().channel ?? t`Channel`), disabled: live(() => !!props.disabled), readonly: live(() => !!props.readonly),
    options: live(() => offered().map((k) => ({ value: k, label: NAMES()[k] }))), value: live(chan), onChange: (v: CurveChannel | null) => { if (v) { setChan(v); active.set(0); } },
  }) : null);
  const readout = () => (props.readout === false ? null : h("span", { class: "m-ce-readout", "aria-hidden": "true" }, () => {
    const q = pts()[Math.min(active(), count() - 1)] ?? [0, 0], a = to255(q[0]), b = to255(q[1]);
    return L().readout ? L().readout!(a, b) : t`In ${a} · Out ${b}`;
  }));
  const resetBtn = () => (props.reset === false ? null : h(IconButton, {
    class: "m-ce-reset", icon: glyph(refresh), size: "sm", label: () => L().reset ?? t`Reset curve`, disabled: () => ro() || straight(pts()), onClick: resetChannel,
  }));

  return h("div", {
    class: () => cx("m-ce", channelClass(chan()), ro() && "is-readonly", props.disabled && "is-disabled", dragging() && "is-dragging", val(props.class)),
    role: "group", "aria-label": () => c["aria-label"]() ?? L().editor ?? t`Tone curve`,
  },
  () => (offered().length > 1 || props.reset !== false ? h("div", { class: "m-ce-bar" }, picker, h("span", { class: "m-ce-spacer" }), resetBtn) : null),
  h("div", { class: "m-ce-frame" }, svg),
  readout,
  h("span", { id: `${id}-hint`, class: "m-sr-only" }, () => L().hint ?? t`Press to add a point, drag to move it, double-click to remove it. On a point: arrows move it (Shift ×10), Delete removes, + adds, [ ] go to another point.`));
}
