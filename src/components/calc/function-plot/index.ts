// FunctionPlot (march/calc): a graphing calculator. People type formulas of x ("sin(x)", "x^2 - 2", "a·cos(b x)"),
// each is drawn on one LineChart (number x axis, tooltip, drag to zoom, a data table for screen readers) in its own
// colour; a formula with a mistake says where, and the others keep drawing. Letters other than x become parameters
// with a Slider each, and a parameter can play (it sweeps between its ends on the motion clock), so the curve morphs
// as it moves: LineChart animates every data change. Zoom in / out / reset buttons, the visible x range is bind:domain.
//
// READ prop functions (bind), domain (bind), range, params, samples, editable, axes, height, labels, motion
// STATE functions, domain, parameter values, playing parameter
// DERIVE compiled formulas (+ errors), sampled rows, the y range (outliers and asymptote jumps cut)
// COMPOSE LineChart, TextInput, Slider, IconButton, Button
// REACT errors → onError
// TIMER frame (onFrame: a playing parameter), CLEANUP
// ANIMATE the curves morph (LineChart), a new row slides in (play)
// TRANSLATE every text
import "./function-plot.css";
import { signal, computed, effect, untrack, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { For } from "../../../dom/for.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { model, live } from "../../../forms/util.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { onFrame } from "../../../motion/engine/clock.ts";
import { plus } from "../../../icons/glyphs/plus.ts";
import { x as xIcon } from "../../../icons/glyphs/x.ts";
import { minus } from "../../../icons/glyphs/minus.ts";
import { rotateCcw } from "../../../icons/glyphs/rotateCcw.ts";
import { play as playIcon } from "../../../icons/glyphs/play.ts";
import { pause } from "../../../icons/glyphs/pause.ts";
import { LineChart } from "../../data/line-chart/index.ts";
import { TextInput } from "../../forms/text-input/index.ts";
import { Slider } from "../../forms/slider/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { Button } from "../../actions/button/index.ts";
import { compileExpression, type CompiledExpression } from "./expr.ts";
import tr from "./tr.ts";

messages("tr", tr);

export { compileExpression, EXPRESSION_FUNCTIONS, type CompiledExpression, type ExprScope } from "./expr.ts";

/** A formula to draw: the text, or the text with its own label, colour token or hidden flag. @tr Çizilecek formül: metin ya da kendi etiketi, renk jetonu veya gizli bayrağıyla metin. */
export type PlotFunction = string | { expr: string; label?: string | undefined; color?: string | undefined; hidden?: boolean | undefined };
/** A parameter of the formulas (a letter other than x) with its slider. @tr Formüllerin bir parametresi (x dışındaki bir harf) ve kaydırıcısı. */
export interface PlotParam { name: string; min?: number | undefined; max?: number | undefined; step?: number | undefined; value?: number | undefined; label?: string | undefined }

/** Own texts. @tr Kendi metinler. */
export interface FunctionPlotLabels {
  title?: string | undefined;
  add?: string | undefined;
  remove?: ((n: number) => string) | undefined;
  formula?: ((n: number) => string) | undefined;
  placeholder?: string | undefined;
  invalid?: ((message: string) => string) | undefined;
  zoomIn?: string | undefined;
  zoomOut?: string | undefined;
  reset?: string | undefined;
  play?: ((name: string) => string) | undefined;
  stop?: ((name: string) => string) | undefined;
}

export interface FunctionPlotProps {
  /** The formulas of x; `bind:functions`. @tr x'in formülleri; `bind:functions`. */
  functions?: MaybeFn<readonly PlotFunction[] | undefined>;
  /** Writes the formulas back (`bind:functions`). @tr Formülleri geri yazar (`bind:functions`). */
  setFunctions?: ((v: PlotFunction[]) => void) | undefined;
  /** The visible x range `[from, to]` (default −10…10); `bind:domain`. @tr Görünen x aralığı `[from, to]` (varsayılan −10…10); `bind:domain`. */
  domain?: MaybeFn<readonly [number, number] | undefined>;
  /** Writes the x range back (`bind:domain`). @tr x aralığını geri yazar (`bind:domain`). */
  setDomain?: ((v: [number, number]) => void) | undefined;
  /** The y range `[from, to]`, or "auto" (default: fitted, asymptotes cut). @tr y aralığı `[from, to]` ya da "auto" (varsayılan: sığdırılır, asimptotlar kesilir). */
  range?: MaybeFn<readonly [number, number] | "auto" | undefined>;
  /** Parameters with their sliders (default: every letter other than x a formula uses, −5…5). @tr Kaydırıcılarıyla parametreler (varsayılan: formüllerin kullandığı x dışındaki her harf, −5…5). */
  params?: MaybeFn<readonly PlotParam[] | undefined>;
  /** Called when a parameter moves. @tr Bir parametre değişince çağrılır. */
  onParams?: Handler<[values: Record<string, number>]> | undefined;
  /** Points per formula (default 240). @tr Formül başına nokta (varsayılan 240). */
  samples?: MaybeFn<number | undefined>;
  /** The formula list with inputs, add and remove (default true); false draws only the chart. @tr Girişli, ekle ve kaldırlı formül listesi (varsayılan true); false yalnız grafiği çizer. */
  editable?: MaybeFn<boolean | undefined>;
  /** The x = 0 and y = 0 lines (default true). @tr x = 0 ve y = 0 çizgileri (varsayılan true). */
  axes?: MaybeFn<boolean | undefined>;
  /** Zoom buttons over the chart (default true). @tr Grafiğin üstünde yakınlaştırma düğmeleri (varsayılan true). */
  controls?: MaybeFn<boolean | undefined>;
  /** Chart height in px (default 320). @tr Grafik yüksekliği, px (varsayılan 320). */
  height?: MaybeFn<number | undefined>;
  /** Colour tokens of the formulas in order (default the brand colours). @tr Formüllerin sırayla renk jetonları (varsayılan marka renkleri). */
  colors?: MaybeFn<readonly string[] | undefined>;
  /** Called when a formula cannot be read (index, message) or reads again (index, null). @tr Bir formül okunamayınca (sıra, mesaj) ya da yeniden okununca (sıra, null) çağrılır. */
  onError?: Handler<[index: number, message: string | null]> | undefined;
  /** Own texts. @tr Kendi metinler. */
  labels?: FunctionPlotLabels | undefined;
  /** false / "none": curves jump to new shapes, rows appear without motion (reduced motion does the same). @tr false / "none": eğriler yeni biçime atlar, satırlar animasyonsuz gelir (azaltılmış hareket de aynısını yapar). */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Extra classes. @tr Ek sınıflar. */
  class?: ClassProp;
}

const PALETTE = ["brand-blue", "brand-orange", "brand-green", "brand-purple", "brand-pink", "brand-gold"];
const exprOf = (f: PlotFunction): string => (typeof f === "string" ? f : f.expr);
const nice = (v: number): number => { const p = 10 ** Math.floor(Math.log10(Math.abs(v) || 1)); return Math.round(v / p * 100) / 100 * p; };

/** Sample a formula over `[from, to]` (`n` points): y is null where it is not a finite number or jumps (an asymptote). @tr Bir formülü `[from, to]` üzerinde örnekler (`n` nokta): sonlu sayı olmayan ya da sıçrayan yerde (asimptot) y null olur. */
export function sampleFunction(f: (x: number) => number, from: number, to: number, n = 240): { x: number; y: number | null }[] {
  const out: { x: number; y: number | null }[] = [];
  const step = (to - from) / Math.max(1, n - 1);
  for (let i = 0; i < n; i++) { const x = from + i * step, y = f(x); out.push({ x: Math.round(x * 1e9) / 1e9, y: Number.isFinite(y) ? y : null }); }
  // a sign flip with a huge step is a pole (tan, 1/x): break the line there
  const ys = out.map((p) => p.y).filter((y): y is number => y != null).map(Math.abs).sort((a, b) => a - b);
  const typical = ys[Math.floor(ys.length * 0.9)] ?? 1;
  for (let i = 1; i < out.length; i++) {
    const a = out[i - 1]!.y, b = out[i]!.y;
    if (a != null && b != null && Math.sign(a) !== Math.sign(b) && Math.abs(a - b) > typical * 4 + 1) out[i]!.y = null;
  }
  return out;
}

/** `<FunctionPlot functions={["sin(x)", "x^2/10"]} />`, `<FunctionPlot bind:functions={$fs} bind:domain={$view} />` */
export function FunctionPlot(props: FunctionPlotProps): Element {
  const L = (): FunctionPlotLabels => props.labels ?? {};
  const [functions, setFunctions] = model<readonly PlotFunction[]>(props, ["sin(x)", "x^2/10 - 2"], "functions");
  const [domain, setDomain] = model<readonly [number, number]>(props, [-10, 10], "domain");
  const home = untrack(domain);
  const values = signal<Record<string, number>>({});
  const playing = signal<string | null>(null);
  const colorOf = (f: PlotFunction, i: number): string => (typeof f !== "string" && f.color) || (val(props.colors) ?? PALETTE)[i % (val(props.colors) ?? PALETTE).length] || "primary";

  const compiled = computed(() => functions().map((f): { fn: CompiledExpression | null; error: string | null } => {
    try { return { fn: compileExpression(exprOf(f)), error: null }; } catch (e) { return { fn: null, error: (e as Error).message }; }
  }));
  let lastErrors: (string | null)[] = [];
  const params = computed((): PlotParam[] => {
    const own = val(props.params);
    if (own) return [...own];
    const names = new Set<string>();
    for (const c of compiled()) for (const v of c.fn?.vars ?? []) if (v !== "x") names.add(v);
    return [...names].sort().map((name) => ({ name }));
  });
  const valueOf = (p: PlotParam): number => values()[p.name] ?? p.value ?? 1;
  const setParam = (name: string, v: number): void => { values.set({ ...untrack(values), [name]: v }); props.onParams?.(untrack(values)); };

  const rows = computed(() => {
    const [from, to] = domain(), n = Math.max(8, Math.min(2000, val(props.samples) ?? 240));
    const scope: Record<string, number> = {};
    for (const p of params()) scope[p.name] = valueOf(p);
    const list = compiled(), fs = functions();
    const data: Record<string, number | null>[] = [];
    for (let i = 0; i < n; i++) data.push({ x: Math.round((from + ((to - from) * i) / (n - 1)) * 1e9) / 1e9 });
    list.forEach((c, k) => {
      const f = fs[k];
      if (!c.fn || (f && typeof f !== "string" && f.hidden)) return;
      const fn = c.fn;
      const pts = sampleFunction((x) => { scope.x = x; return fn(scope); }, from, to, n);
      pts.forEach((p, i) => { data[i]![`f${k}`] = p.y; });
    });
    return data;
  });
  const yRange = computed((): [number, number] | null => {
    const own = val(props.range);
    if (own && own !== "auto") return [own[0], own[1]];
    const ys: number[] = [];
    for (const r of rows()) for (const k in r) if (k !== "x" && r[k] != null) ys.push(r[k] as number);
    if (!ys.length) return null;
    ys.sort((a, b) => a - b);
    const lo = ys[Math.floor(ys.length * 0.02)]!, hi = ys[Math.ceil(ys.length * 0.98) - 1]!;
    const pad = (hi - lo) * 0.12 || 1;
    return [nice(lo - pad), nice(hi + pad)];
  });
  // values far outside the fitted range would draw off the plot: cut them like asymptotes
  const shown = computed(() => {
    const r = yRange(), own = val(props.range);
    if (!r || (own && own !== "auto")) return rows();
    const span = r[1] - r[0], lo = r[0] - span * 2, hi = r[1] + span * 2;
    return rows().map((row) => { const o: Record<string, number | null> = { x: row.x ?? 0 }; for (const k in row) if (k !== "x") { const v = row[k]; o[k] = v != null && v >= lo && v <= hi ? v : null; } return o; });
  });
  const series = computed(() => functions().map((f, i) => ({ f, i })).filter(({ f, i }) => compiled()[i]?.fn && !(typeof f !== "string" && f.hidden))
    .map(({ f, i }) => ({ key: `f${i}`, label: (typeof f !== "string" && f.label) || exprOf(f) })));
  const colors = computed(() => functions().map((f, i) => ({ f, i })).filter(({ f, i }) => compiled()[i]?.fn && !(typeof f !== "string" && f.hidden)).map(({ f, i }) => `var(--m-${colorOf(f, i)})`));

  // report errors as they come and go
  effect(() => {
    const errs = compiled().map((c) => c.error);
    errs.forEach((e, i) => { if (e !== (lastErrors[i] ?? null)) untrack(() => props.onError?.(i, e)); });
    lastErrors = errs;
  });

  const zoomBy = (k: number): void => {
    const [a, b] = untrack(domain), mid = (a + b) / 2, half = ((b - a) / 2) * k;
    setDomain([Math.round((mid - half) * 1e6) / 1e6, Math.round((mid + half) * 1e6) / 1e6]);
  };

  // a playing parameter sweeps between its ends on the motion clock (global pause and speed apply)
  let dir = 1;
  const stopLoop = onFrame((_t, dt) => {
    const name = untrack(playing);
    if (!name) return;
    const p = untrack(params).find((q) => q.name === name);
    if (!p) return playing.set(null);
    const lo = p.min ?? -5, hi = p.max ?? 5;
    let v = untrack(() => valueOf(p)) + dir * (hi - lo) * (dt / 4000);
    if (v >= hi) { v = hi; dir = -1; } else if (v <= lo) { v = lo; dir = 1; }
    setParam(name, Math.round(v * 1000) / 1000);
  });
  onCleanup(stopLoop);

  const editRow = (item: () => { f: PlotFunction; i: number }): Element => {
    const i = (): number => item().i, err = (): string | null => compiled()[i()]?.error ?? null;
    const el = h("li", { class: () => cx("m-fplot-row", err() && "is-invalid") },
      h("span", { class: "m-fplot-dot", "aria-hidden": "true", style: () => ({ "--m-fplot-c": `var(--m-${colorOf(item().f, i())})` }) }),
      h("span", { class: "m-fplot-fx", "aria-hidden": "true" }, "y ="),
      h(TextInput, {
        class: "m-fplot-input", value: live(() => exprOf(item().f)), placeholder: L().placeholder ?? "sin(x)", spellcheck: false, autocomplete: "off",
        "aria-label": L().formula?.(i() + 1) ?? t`Formula ${i() + 1}`, invalid: live(() => !!err()),
        onChange: (v: string) => { const list = [...untrack(functions)]; const f = list[i()]; list[i()] = f == null || typeof f === "string" ? v : { ...f, expr: v }; setFunctions(list); },
      }),
      h(IconButton, { class: "m-fplot-remove", size: "sm", icon: xIcon, label: () => L().remove?.(i() + 1) ?? t`Remove formula ${i() + 1}`, onClick: () => setFunctions(untrack(functions).filter((_, k) => k !== i())) }),
      h("p", { class: "m-fplot-error", role: "alert", hidden: () => !err() }, () => (err() ? L().invalid?.(err()!) ?? t`Cannot read this formula: ${err()!}` : ""))) as HTMLElement;
    if (!still(props.motion)) queueMicrotask(() => play(el, { opacity: [0, 1], transform: ["translateY(-6px)", "translateY(0)"] }, { duration: 220, easing: "out" }));
    return el;
  };
  const paramRow = (p: () => PlotParam): Element => h("div", { class: "m-fplot-param" },
    h(Slider, { class: "m-fplot-slider", min: p().min ?? -5, max: p().max ?? 5, step: p().step ?? 0.1, value: live(() => valueOf(p())), label: () => p().label ?? p().name,
      onChange: (v: number) => setParam(p().name, v), format: (v: number) => `${p().label ?? p().name} = ${Math.round(v * 100) / 100}` }),
    h(IconButton, { size: "sm", variant: "ghost" as never, icon: () => (playing() === p().name ? pause : playIcon), pressed: () => playing() === p().name,
      label: () => (playing() === p().name ? L().stop?.(p().name) ?? t`Stop ${p().name}` : L().play?.(p().name) ?? t`Play ${p().name}`),
      onClick: () => playing.set(untrack(playing) === p().name ? null : p().name) })) as Element;

  const chart = h(LineChart, {
    class: "m-fplot-chart", data: shown, x: "x", xType: "linear" as const, get y() { return series(); }, get colors() { return colors(); },
    get height() { return val(props.height) ?? 320; }, get yMin() { return yRange()?.[0]; }, get yMax() { return yRange()?.[1]; },
    grid: "both" as const, zoom: true, connectNulls: false, legend: false, xLabel: "x", get title() { return L().title ?? t`Function plot`; },
    get marks() { return val(props.axes) === false ? [] : [{ x: 0, label: false, class: "m-fplot-axis" }, { y: 0, label: false, class: "m-fplot-axis" }]; },
    get animate() { return still(props.motion) ? false : { duration: 260 }; },
  });

  return h("div", { class: () => cx("m-fplot", val(props.class)) },
    h("div", { class: "m-fplot-stage" }, chart,
      () => (val(props.controls) === false ? null : h("div", { class: "m-fplot-zoom" },
        h(IconButton, { size: "sm", icon: plus, label: () => L().zoomIn ?? t`Zoom in`, onClick: () => zoomBy(0.5) }),
        h(IconButton, { size: "sm", icon: minus, label: () => L().zoomOut ?? t`Zoom out`, onClick: () => zoomBy(2) }),
        h(IconButton, { size: "sm", icon: rotateCcw, label: () => L().reset ?? t`Reset view`, onClick: () => setDomain([home[0], home[1]]) })))),
    () => (val(props.editable) === false ? null : h("div", { class: "m-fplot-side" },
      h("ul", { class: "m-fplot-list" }, h(For, { each: () => functions().map((f, i) => ({ f, i, key: i })), key: "key", children: editRow })),
      h(Button, { class: "m-fplot-add", size: "sm", icon: plus, onClick: () => setFunctions([...untrack(functions), ""]) }, () => L().add ?? t`Add formula`),
      h("div", { class: "m-fplot-params", hidden: () => !params().length }, h(For, { each: params, key: "name", children: paramRow }))))) as Element;
}
