// KeyframeTimeline (march/ui): edit and play a keyframe timeline on the motion engine. Folder: src/components/composite/keyframe-timeline/.
//   <KeyframeTimeline bind:value={$model} />
// Transport (play / pause, back to start, loop, speed), a ruler you scrub, a playhead you drag, one lane per track with
// its value curve and draggable keyframes (snapped to 50 ms; Alt for free), and an inspector with an EasingCurveEditor
// for the selected keyframe. Playback is an engine Playback: global speed, Stop all and reduced motion apply.
import "./keyframe-timeline.css";
import { signal, computed, effect, untrack, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { track, arrowStep } from "../../../behaviors/drag/index.ts";
import { t, messages } from "../../../core/i18n.ts";
import { cx, uid, val, clamp, setStyle, type ClassProp } from "../../../core/util.ts";
import { locked } from "../../../ui/behave.ts";
import { glyph } from "../../../ui/util.ts";
import { model, ctl, live, type ControlProps } from "../../../forms/util.ts";
import { hasPart } from "../../../ui/parts.ts";
import { formatDuration } from "../../../ui/format.ts";
import { BRAND_COLORS } from "../../../theme/colors.ts";
import { IconButton } from "../../../ui/button.ts";
import { Segmented } from "../../../forms/inputs.ts";
import { Field } from "../../../forms/field.ts";
import { NumberInput } from "../../forms/number-input/index.ts";
import { Card } from "../../data/card/index.ts";
import { ListRow } from "../../data/list-row/index.ts";
import { TimeRuler, timePercent } from "../../data/time-ruler/index.ts";
import { StatusDot } from "../../feedback/status-dot/index.ts";
import { Toolbar } from "../../layout/stack/index.ts";
import { timeline, type Playback } from "../../../motion/engine/playback.ts";
import { EasingCurveEditor } from "../../motion/easing-curve-editor/index.ts";
import { play as playIcon } from "../../../icons/glyphs/play.ts";
import { pause as pauseIcon } from "../../../icons/glyphs/pause.ts";
import { skipBack } from "../../../icons/glyphs/skipBack.ts";
import { repeat } from "../../../icons/glyphs/repeat.ts";
import { trash } from "../../../icons/glyphs/trash.ts";
import * as M from "./model.ts";
import tr from "./tr.ts";

messages("tr", tr);

export * from "./model.ts";

export interface KeyframeTimelineProps extends ControlProps<M.TimelineModel> {
  /** Draws a preview target (default: a labelled pill in the track's color). @tr Önizleme hedefini çizer (varsayılan: izin renginde etiketli bir hap). */
  renderTarget?: ((name: string) => Element) | undefined;
  /** Snap step in ms (default 50; 0 turns snapping off). @tr ms cinsinden yapışma adımı (varsayılan 50; 0 yapışmayı kapatır). */
  snap?: number | undefined;
  /** Start playing when shown (default false). @tr Gösterilince oynatmaya başlar (varsayılan false). */
  autoplay?: boolean | undefined;
  /** Loop (default true). @tr Döngü (varsayılan true). */
  loop?: boolean | undefined;
  /** Preview stage over the lanes (default true). @tr Şeritlerin üstündeki önizleme sahnesi (varsayılan true). */
  stage?: boolean | undefined;
  /** The playback bar: true (default), false, or the parts to keep. Space still plays and pauses. @tr Oynatma çubuğu: true (varsayılan), false ya da tutulacak parçalar. Boşluk tuşu yine oynatır ve duraklatır. */
  transport?: boolean | readonly ("play" | "start" | "loop" | "time" | "speed")[] | undefined;
  /** Speed choices (default 0.25, 0.5, 1, 2). @tr Hız seçenekleri (varsayılan 0.25, 0.5, 1, 2). */
  speeds?: readonly number[] | undefined;
  /** The keyframe inspector under the lanes: time, value, delete, easing (default true). @tr Şeritlerin altındaki anahtar kare denetçisi: zaman, değer, silme, yumuşatma (varsayılan true). */
  inspector?: boolean | undefined;
  /** The text shown in the inspector's place while no keyframe is selected (default true). @tr Hiç anahtar kare seçili değilken denetçinin yerinde gösterilen metin (varsayılan true). */
  hint?: boolean | undefined;
  /** The value curve drawn in every lane (default true). @tr Her şeritte çizilen değer eğrisi (varsayılan true). */
  curves?: boolean | undefined;
  /**
   * Own texts; each falls back to the built-in one: `timeline`, `playback`, `play`, `pause`, `start`, `loop`, `speed`,
   * `playhead`, `hint`, `time`, `value`, `remove`, `easing`, `keyframe(number, target, prop)`, `lane(target, prop)`.
   * @tr Kendi metinlerin; her biri yerleşik olana döner: `timeline`, `playback`, `play`, `pause`, `start`, `loop`, `speed`, `playhead`, `hint`, `time`, `value`, `remove`, `easing`, `keyframe(number, target, prop)`, `lane(target, prop)`.
   */
  labels?: {
    timeline?: string; playback?: string; play?: string; pause?: string; start?: string; loop?: string; speed?: string; playhead?: string;
    hint?: string; time?: string; value?: string; remove?: string; easing?: string;
    keyframe?: ((number: number, target: string, prop: string) => string) | undefined;
    lane?: ((target: string, prop: string) => string) | undefined;
  } | undefined;
  /** Extra classes on the root element. @tr Kök öğeye eklenen ek sınıflar. */
  class?: ClassProp;
}

const SPEEDS = [0.25, 0.5, 1, 2];
const fmt = (ms: number): string => formatDuration(ms, { pad: true, decimals: 2 });

/**
 * Editor for keyframe animations on a time axis: transport, scrub ruler, lanes with draggable keyframes, a preview stage and an inspector.
 * The value is a `TimelineModel`: `<KeyframeTimeline bind:value={$timeline} />`.
 */
export function KeyframeTimeline(props: KeyframeTimelineProps): unknown {
  const [get, set] = model<M.TimelineModel>(props, { duration: 2000, tracks: [] });
  const id = uid("m-kt");
  const c = ctl(props);
  const ro = (): boolean => locked(props);
  const L = (): NonNullable<KeyframeTimelineProps["labels"]> => props.labels ?? {};
  const keyName = (n: number, target: string, prop: string): string => L().keyframe?.(n, target, prop) ?? t`Keyframe ${n} of ${target} ${prop}`;
  const bar = (k: "play" | "start" | "loop" | "time" | "speed"): boolean => hasPart(props.transport, k);
  const now = signal(0);
  const playing = signal(false);
  const loop = signal(untrack(() => props.loop !== false));
  const speed = signal(1);
  const selected = signal<{ track: number; key: number } | null>(null);
  const D = computed(() => Math.max(100, get().duration));
  const targets = computed(() => [...new Set(get().tracks.map((x) => x.target))]);
  // lanes are re-drawn only when tracks or keyframes are added / removed (a drag keeps its pointer capture)
  const shape = computed(() => get().tracks.map((x) => `${x.id}:${x.keys.length}`).join("|"));
  let root: HTMLElement | undefined;
  const targetEls = new Map<string, HTMLElement>();
  const snapMs = (ms: number, free: boolean): number => { const s = props.snap ?? 50; return clamp(!s || free ? Math.round(ms) : Math.round(ms / s) * s, 0, D.peek()); };
  const colorOf = (i: number, tk: M.TimelineTrack): string => tk.color ?? BRAND_COLORS[targets.peek().indexOf(tk.target) % 4] ?? BRAND_COLORS[i % 4]!;

  const update = (fn: (m: M.TimelineModel) => M.TimelineModel): void => { if (!ro()) set(fn(untrack(get))); };
  const setKey = (ti: number, ki: number, patch: Partial<M.Keyframe>): void => update((m) => ({ ...m, tracks: m.tracks.map((x, i) => (i !== ti ? x : { ...x, keys: x.keys.map((k, j) => (j === ki ? { ...k, ...patch } : k)) })) }));
  const addKey = (ti: number, at: number): void => {
    const tk = untrack(get).tracks[ti];
    if (!tk) return;
    update((m) => ({ ...m, tracks: m.tracks.map((x, i) => (i !== ti ? x : { ...x, keys: [...x.keys, { at, value: Math.round(M.sampleTrack(x, at) * 100) / 100 }] })) }));
    selected.set({ track: ti, key: tk.keys.length });
  };
  const removeKey = (ti: number, ki: number): void => {
    if ((untrack(get).tracks[ti]?.keys.length ?? 0) <= 1) return;
    update((m) => ({ ...m, tracks: m.tracks.map((x, i) => (i !== ti ? x : { ...x, keys: x.keys.filter((_, j) => j !== ki) })) }));
    selected.set(null);
  };

  // ------------------------------------------------------------------ painting and playback (engine clock)
  const paint = (time: number): void => {
    now.set(time);
    const vals = M.sample(untrack(get), time);
    for (const [name, el] of targetEls) setStyle(el, M.targetVars(vals[name] ?? {}));
    if (root) setStyle(root, { "--m-kt-f": String(time / D.peek()) });
  };
  let pb: Playback | null = null;
  const clock = { t: 0 };
  effect(() => {
    const d = D();
    untrack(() => {
      pb?.cancel();
      const p = timeline({ autoplay: false });
      p.add(clock, [{ t: 0 }, { t: d }], { duration: d, easing: "linear", at: 0 });
      p.onUpdate = () => paint(clock.t);
      p.onComplete = () => { if (loop.peek() && playing.peek()) { p.seek(0); p.play(); } else playing.set(false); };
      p.playbackRate = speed.peek();
      p.seek(Math.min(now.peek(), d));
      pb = p;
      if (playing.peek()) p.play();
    });
  });
  onCleanup(() => pb?.cancel());
  effect(() => { const r = speed(); if (pb) pb.playbackRate = r; });
  effect(() => { get(); untrack(() => paint(now.peek())); });
  const toggle = (): void => {
    if (!pb) return;
    if (playing.peek()) { pb.pause(); playing.set(false); }
    else { if (now.peek() >= D.peek() - 1) pb.seek(0); playing.set(true); pb.play(); }
  };
  const seek = (ms: number): void => { const v = clamp(ms, 0, D.peek()); pb?.seek(v); clock.t = v; paint(v); };
  if (untrack(() => props.autoplay)) queueMicrotask(toggle);

  // ------------------------------------------------------------------ ruler, playhead, lanes
  // scrub ruler: one frame per arrow key (Shift: ten), drags snap like the keyframes
  const ruler = h(TimeRuler, {
    class: "m-kt-ruler", headClass: "m-kt-head", duration: D, value: now, keyStep: 1000 / 60, valueText: fmt,
    step: () => (D() > 6000 ? 500 : D() > 3000 ? 250 : 100), major: () => (D() > 3000 ? 1000 : 500),
    snap: (ms: number, e: PointerEvent) => snapMs(ms, e.altKey), onSeekStart: () => { if (playing.peek()) toggle(); }, onSeek: seek,
    labels: live(() => ({ playhead: L().playhead })),
  });

  const diamond = (ti: number, ki: number): Element => {
    const key = (): M.Keyframe | undefined => get().tracks[ti]?.keys[ki];
    const isSel = (): boolean => selected()?.track === ti && selected()?.key === ki;
    const el = h("button", {
      type: "button", class: () => cx("m-kt-key", isSel() && "is-selected", Math.abs((key()?.at ?? -1e9) - now()) < 1000 / 60 && "is-hit"), role: "slider",
      style: () => ({ "--m-kt-at": timePercent(key()?.at ?? 0, D()) }), tabindex: () => (isSel() || (!selected() && ti === 0 && ki === 0) ? "0" : "-1"),
      "aria-label": () => keyName(ki + 1, get().tracks[ti]?.target ?? "", get().tracks[ti]?.prop ?? ""), "aria-valuemin": "0", "aria-valuemax": () => String(D()),
      "aria-valuenow": () => String(Math.round(key()?.at ?? 0)), "aria-valuetext": () => `${fmt(key()?.at ?? 0)}, ${key()?.value ?? ""}`, disabled: ro,
      onFocus: () => selected.set({ track: ti, key: ki }),
      onKeyDown: (e: KeyboardEvent) => {
        if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); removeKey(ti, ki); return; }
        if (e.key === "Enter") { e.preventDefault(); seek(key()?.at ?? 0); return; }
        const st = arrowStep(e);
        if (!st || st.dy) return;
        e.preventDefault();
        const at = key()?.at ?? 0, step = props.snap || 50;
        setKey(ti, ki, { at: st.home ? 0 : st.end ? D.peek() : clamp(at + Math.sign(st.dx) * (e.shiftKey ? step * 10 : step), 0, D.peek()) });
      },
    }) as HTMLElement;
    track(el, {
      area: () => el.parentElement, onStart: () => { if (ro()) return false; selected.set({ track: ti, key: ki }); },
      onMove: (p) => { if (Math.abs(p.dx) > 2) setKey(ti, ki, { at: snapMs(p.x * D.peek(), p.event.altKey) }); },
      onEnd: () => el.focus({ preventScroll: true }),
    });
    return el;
  };
  const spark = (ti: number): Element => h("svg", { xmlns: "http://www.w3.org/2000/svg", class: "m-kt-spark", viewBox: "0 0 100 20", preserveAspectRatio: "none", "aria-hidden": "true" },
    h("path", {
      d: () => {
        const tk = get().tracks[ti];
        if (!tk) return "";
        const d = D(), vs = Array.from({ length: 61 }, (_, i) => M.sampleTrack(tk, (i / 60) * d));
        const lo = Math.min(...vs), hi = Math.max(...vs), span = hi - lo || 1;
        return vs.map((v, i) => `${i ? "L" : "M"}${(i / 60) * 100} ${18 - ((v - lo) / span) * 16}`).join(" ");
      },
    }));
  const lanes = () => {
    shape();
    return untrack(() => get().tracks.map((tk, ti) => h("div", { class: "m-kt-row", "data-m-color": colorOf(ti, tk) },
      h(ListRow, { class: "m-kt-label", size: "sm", overflow: "ellipsis", lead: h(StatusDot, { class: "m-kt-dot", tone: "primary" }), title: tk.target, trail: h("span", { class: "m-kt-prop" }, () => `${get().tracks[ti]?.prop ?? ""}`) }),
      h("div", {
        class: "m-kt-lane", role: "group", "aria-label": () => L().lane?.(tk.target, tk.prop) ?? t`${tk.target} ${tk.prop}: double-click to add a keyframe`,
        onDblClick: (e: MouseEvent) => { if (ro() || (e.target as Element).closest(".m-kt-key")) return; const r = (e.currentTarget as HTMLElement).getBoundingClientRect(); addKey(ti, snapMs(((e.clientX - r.left) / r.width) * D.peek(), e.altKey)); },
      }, props.curves === false ? null : spark(ti), tk.keys.map((_, ki) => diamond(ti, ki))))));
  };

  // ------------------------------------------------------------------ inspector
  const inspector = () => {
    if (props.inspector === false) return null;
    const s = selected();
    if (!s) return props.hint === false ? null : h("p", { class: "m-kt-empty" }, () => L().hint ?? t`Select a keyframe to edit its time, value and easing. Double-click a lane to add one.`);
    return untrack(() => {
      const tk = get().tracks[s.track], k = tk?.keys[s.key];
      if (!tk || !k) return null;
      const [lo, hi] = M.PROP_RANGE[tk.prop], fine = tk.prop === "opacity" || tk.prop === "scale";
      return h("div", { class: "m-kt-inspector", role: "group", "aria-label": () => keyName(s.key + 1, tk.target, tk.prop) },
        h("div", { class: "m-kt-fields" },
          h(Field, { id: `${id}-at`, compact: true, class: "m-kt-field", label: () => L().time ?? t`Time (ms)` },
            h(NumberInput, { id: `${id}-at`, min: 0, max: live(() => D()), step: live(() => props.snap || 10), value: live(() => get().tracks[s.track]?.keys[s.key]?.at ?? 0), readonly: live(() => !!props.readonly), onChange: (n: number | null) => { if (n != null) setKey(s.track, s.key, { at: clamp(n, 0, D.peek()) }); } })),
          h(Field, { id: `${id}-val`, compact: true, class: "m-kt-field", label: () => `${L().value ?? t`Value`} (${tk.prop}${M.PROP_UNIT[tk.prop] ? `, ${M.PROP_UNIT[tk.prop]}` : ""})` },
            h(NumberInput, { id: `${id}-val`, min: lo, max: hi, step: fine ? 0.05 : 1, value: live(() => get().tracks[s.track]?.keys[s.key]?.value ?? 0), readonly: live(() => !!props.readonly), onChange: (n: number | null) => { if (n != null) setKey(s.track, s.key, { value: clamp(n, lo, hi) }); } })),
          ro() ? null : h(IconButton, { icon: glyph(trash), label: () => L().remove ?? t`Delete keyframe`, size: "sm", variant: "danger", disabled: () => (get().tracks[s.track]?.keys.length ?? 0) <= 1, onClick: () => removeKey(s.track, s.key) })),
        h(EasingCurveEditor, { value: live(() => get().tracks[s.track]?.keys[s.key]?.easing ?? k.easing ?? "in-out"), onChange: (v: string) => setKey(s.track, s.key, { easing: v }), preview: "none", duration: 600, compact: true, readonly: live(() => props.readonly), class: "m-kt-ease", "aria-label": L().easing ?? t`Easing into this keyframe` }));
    });
  };

  // ------------------------------------------------------------------ stage and transport
  const stage = () => (props.stage === false ? null : h("div", { class: "m-kt-stage", "aria-hidden": "true" }, () => {
    // the actors are drawn again for the new targets: a target that is gone must not be kept (nor painted)
    targetEls.clear();
    return targets().map((name, i) => {
      const el = (props.renderTarget?.(name) ?? h("div", { class: "m-kt-target" }, name)) as HTMLElement;
      el.classList.add("m-kt-actor");
      el.setAttribute("data-m-color", BRAND_COLORS[i % 4]!);
      targetEls.set(name, el);
      queueMicrotask(() => paint(now.peek()));
      return el;
    });
  }));
  const transport = props.transport === false ? null : h(Toolbar, { class: "m-kt-transport", label: () => L().playback ?? t`Playback` },
    bar("play") && h(IconButton, { label: () => (playing() ? L().pause ?? t`Pause` : L().play ?? t`Play`), variant: "solid", shape: "round", size: "lg", class: "m-kt-play", "aria-keyshortcuts": "Space", onClick: toggle, icon: () => glyph(playing() ? pauseIcon : playIcon) }),
    bar("start") && h(IconButton, { icon: glyph(skipBack), label: () => L().start ?? t`Back to start`, size: "sm", class: "m-kt-start", onClick: () => seek(0) }),
    bar("loop") && h(IconButton, { icon: glyph(repeat), label: () => L().loop ?? t`Loop`, size: "sm", class: "m-kt-loop", pressed: loop, onClick: () => loop.set(!loop.peek()) }),
    bar("time") && h("span", { class: "m-kt-time", "aria-live": "off" }, h("b", null, () => fmt(now())), " / ", () => fmt(D())),
    bar("speed") && h(Segmented, { class: "m-kt-speed", "aria-label": L().speed ?? t`Speed`, options: (props.speeds ?? SPEEDS).map((s) => ({ value: s, label: `${s}×` })), value: 1, onChange: (s: number | null) => { if (s) speed.set(s); } }));

  return h(Card, {
    as: "div", class: () => cx("m-kt", playing() && "is-playing", ro() && "is-readonly", val(props.class)), role: "group", "aria-label": () => c["aria-label"]() ?? L().timeline ?? t`Keyframe timeline`, id,
    ref: (el: HTMLElement) => { root = el; },
    onKeyDown: (e: KeyboardEvent) => { if (e.key === " " && !(e.target as Element).closest("input, textarea, button, [role=slider]")) { e.preventDefault(); toggle(); } },
  },
  stage,
  transport,
  h("div", { class: "m-kt-grid" },
    h("div", { class: "m-kt-corner" }),
    ruler,
    h("div", { class: "m-kt-rows" }, lanes, h("div", { class: "m-kt-playline", "aria-hidden": "true" }))),
  inspector);
}
