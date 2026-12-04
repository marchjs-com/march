// DiffViewer's parts, shared with MergeResolver: the motion setting, FLIP of keyed rows, a line painted with syntax
// colours and changed pieces, the "show N hidden lines" button, the change navigator and the mini-map strip.
import { h } from "../../../dom/h.ts";
import { t } from "../../../core/i18n.ts";
import { cx, val, type MaybeFn } from "../../../core/util.ts";
import { play, type PlayFrames } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { labelWithKey } from "../../../ui/key-label.ts";
import { Button } from "../../actions/button/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { chevronUp } from "../../../icons/glyphs/chevronUp.ts";
import { chevronDown } from "../../../icons/glyphs/chevronDown.ts";
import { chevronsUpDown } from "../../../icons/glyphs/chevronsUpDown.ts";
import type { Token } from "../../../ui/highlight.ts";
import type { Segment } from "../../../diff/core.ts";

/** What a motion function is asked to play. `dx` / `dy`: how far a moved row came from (FLIP). */
export interface DiffMotionEffect { kind: "morph" | "enter" | "unfold" | "pulse" | "collapse" | "settle"; dx?: number; dy?: number; index?: number }
/** Your own animation of one element; return a promise to make the component wait for it (collapse). */
export type DiffMotionFn = (el: HTMLElement, effect: DiffMotionEffect) => unknown;
/**
 * The motion setting: `true` (default), `false`, an easing name ("expo", "spring", "out"…), `{ duration, easing,
 * stagger }` or your own function `(el, effect) => …`.
 */
export type DiffMotion = boolean | string | { duration?: number | undefined; easing?: string | undefined; stagger?: number | undefined } | DiffMotionFn | undefined;

/** The resolved motion setting (null: no motion, for `false`, "none" and reduced motion). */
export interface MotionSpec { duration: number; easing: string; stagger: number; fn: DiffMotionFn | null }

/** Read a `motion` prop. */
export function motionSpec(m: MaybeFn<DiffMotion>): MotionSpec | null {
  const v = typeof m === "function" && m.length ? m : val(m as MaybeFn<Exclude<DiffMotion, DiffMotionFn>>);
  if (still(v === undefined ? true : (v as unknown)) || v === false) return null;
  const spec: MotionSpec = { duration: 280, easing: "expo", stagger: 14, fn: null };
  if (typeof v === "function") spec.fn = v as DiffMotionFn;
  else if (typeof v === "string") spec.easing = v;
  else if (v && typeof v === "object") Object.assign(spec, Object.fromEntries(Object.entries(v).filter(([, x]) => x != null)));
  return spec;
}

/** Play one effect on the engine (or hand it to the motion function); resolves when it is over. */
export function fx(spec: MotionSpec | null, el: Element, effect: DiffMotionEffect, frames: PlayFrames, scale = 1): Promise<void> {
  if (!spec) return Promise.resolve();
  if (spec.fn) return Promise.resolve(spec.fn(el as HTMLElement, effect)).then(() => {}, () => {});
  const delay = effect.index ? Math.min(effect.index, 24) * spec.stagger : 0;
  return play(el, frames, { duration: spec.duration * scale, easing: spec.easing, delay }).finished;
}

/** The ready effects (keyframes on transform / opacity / filter only). */
export const FRAMES = {
  enter: [{ opacity: 0, transform: "scale(.98)" }, { opacity: 1, transform: "none" }],
  unfold: [{ opacity: 0, transform: "translateY(-8px) scaleY(.6)" }, { opacity: 1, transform: "none" }],
  pulse: [{ filter: "brightness(1)", transform: "none" }, { filter: "brightness(1.18) saturate(1.3)", transform: "scale(1.006)" }, { filter: "brightness(1)", transform: "none" }],
  collapse: [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scaleY(.3)" }],
  settle: [{ opacity: 0.4, transform: "scale(.96)" }, { opacity: 1, transform: "none" }],
} satisfies Record<string, PlayFrames>;

/**
 * FLIP keyed elements (`data-k`) under `root` around a DOM change: what moved glides from its old place, what is new
 * plays `enter` (unfold, fade). At most `limit` elements are measured (a virtual window is small anyway).
 */
export function flip(root: Element | null | undefined, mutate: () => void, spec: MotionSpec | null, enter: "enter" | "unfold" = "enter", limit = 240): void {
  if (!spec || !root || typeof (root as HTMLElement).getBoundingClientRect !== "function") { mutate(); return; }
  const first = new Map<string, DOMRect>();
  const keyed = (): HTMLElement[] => [...root.querySelectorAll<HTMLElement>("[data-k]")].slice(0, limit);
  for (const el of keyed()) first.set(el.dataset["k"] ?? el.getAttribute("data-k") ?? "", el.getBoundingClientRect());
  mutate();
  let fresh = 0;
  for (const el of keyed()) {
    const a = first.get(el.getAttribute("data-k") ?? "");
    if (!a) { void fx(spec, el, { kind: enter, index: fresh++ }, FRAMES[enter]); continue; }
    const b = el.getBoundingClientRect(), dx = a.left - b.left, dy = a.top - b.top;
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
    void fx(spec, el, { kind: "morph", dx, dy }, [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }]);
  }
}

/**
 * A line's text as nodes: syntax tokens (`m-tok-*`, from the shared tokenizer) crossed with the changed pieces
 * (`m-dv-mark`). Either may be missing.
 */
export function paint(text: string, toks: readonly Token[] | null | undefined, segs: readonly Segment[] | null | undefined): unknown[] {
  if (!toks?.length && !segs?.some((s) => s.changed)) return [text];
  const tk: readonly Token[] = toks?.length ? toks : [["", text]];
  const sg: readonly Segment[] = segs?.length ? segs : [{ text, changed: false }];
  const out: unknown[] = [];
  let kind = "", mark = false, buf = "";
  const emit = (): void => { if (buf) out.push(kind || mark ? h(mark ? "mark" : "span", { class: cx(kind && `m-tok-${kind}`, mark && "m-dv-mark") }, buf) : buf); buf = ""; };
  let ti = 0, si = 0, to = 0, so = 0;
  while (ti < tk.length && si < sg.length) {
    const [k, s] = tk[ti]!, g = sg[si]!;
    const n = Math.min(s.length - to, g.text.length - so);
    if (n <= 0) { if (s.length - to <= 0) { ti++; to = 0; } if (g.text.length - so <= 0) { si++; so = 0; } continue; }
    if (k !== kind || g.changed !== mark) { emit(); kind = k; mark = g.changed; }
    buf += s.slice(to, to + n);
    to += n; so += n;
    if (to >= s.length) { ti++; to = 0; }
    if (so >= g.text.length) { si++; so = 0; }
  }
  emit();
  return out;
}

/** The "show N hidden lines" button of a folded run. `mirror`: the same look without a button (the second pane). */
export interface DiffGapProps {
  /** Hidden lines in the run. @tr Bölümdeki gizli satırlar. */
  count: number;
  /** Opens the run. @tr Bölümü açar. */
  onOpen: () => void;
  /** Your own text: `(count) => string`. @tr Kendi metniniz: `(count) => string`. */
  label?: ((count: number) => string) | undefined;
  /** The same look without a button (the second pane). @tr Düğme olmadan aynı görünüm (ikinci bölme). */
  mirror?: boolean | undefined;
}
/** The "show N hidden lines" button of a folded run. */
export function DiffGap(props: DiffGapProps): Element {
  const text = props.label?.(props.count) ?? t`Show ${props.count} hidden lines`;
  return props.mirror
    ? h("div", { class: "m-dv-gap is-mirror", "aria-hidden": "true", onClick: props.onOpen }, h("span", { class: "m-dv-gap-text" }, text))
    : h("div", { class: "m-dv-gap" }, h(Button, { variant: "ghost", size: "sm", icon: chevronsUpDown, class: "m-dv-gap-btn", onClick: props.onOpen }, text)) as Element;
}

/** Labels of the change navigator. */
export interface ChangeNavLabels { prev?: string | undefined; next?: string | undefined; counter?: ((current: number, total: number) => string) | undefined; none?: string | undefined }

/** Previous / next change buttons with "2 / 5" between them; `keys` names the keys shown in the tooltips. */
export interface ChangeNavProps {
  /** The current change (0-based; -1 for none yet). @tr Geçerli değişiklik (0'dan; henüz yoksa -1). */
  index: () => number;
  /** How many changes there are. @tr Kaç değişiklik olduğu. */
  total: () => number;
  /** Goes to the previous change. @tr Önceki değişikliğe gider. */
  onPrev: () => void;
  /** Goes to the next change. @tr Sonraki değişikliğe gider. */
  onNext: () => void;
  /** Own texts. @tr Kendi metinleriniz. */
  labels?: ChangeNavLabels | undefined;
  /** Keys shown in the tooltips, or false. @tr İpuçlarında gösterilen tuşlar ya da false. */
  keys?: { prev?: string; next?: string } | false | undefined;
}
/** Previous / next change buttons with "2 / 5" between them. */
export function ChangeNav(props: ChangeNavProps): Element {
  const L = props.labels ?? {}, K = props.keys === false ? {} : props.keys ?? {};
  return h("div", { class: "m-dv-nav", role: "group", "aria-label": () => t`Changes` },
    h(IconButton, { size: "sm", variant: "ghost", icon: chevronUp, class: "m-dv-prev", label: () => labelWithKey(L.prev ?? t`Previous change`, K.prev ?? null), disabled: () => props.total() === 0, onClick: props.onPrev }),
    h("span", { class: "m-dv-count", "aria-hidden": "true" }, () => {
      const n = props.total(), i = props.index();
      return n ? L.counter?.(Math.max(1, i + 1), n) ?? `${i < 0 ? "–" : i + 1} / ${n}` : L.none ?? t`No changes`;
    }),
    h(IconButton, { size: "sm", variant: "ghost", icon: chevronDown, class: "m-dv-next", label: () => labelWithKey(L.next ?? t`Next change`, K.next ?? null), disabled: () => props.total() === 0, onClick: props.onNext }));
}

/** One mark of the mini-map: a share of the height (0–1) and its kind. */
export interface MinimapMark { top: number; size: number; kind: "add" | "del" | "change" | "conflict" | "done"; current?: boolean | undefined }

/** The strip beside the rows: every change as a mark, the visible part as a frame; a press jumps there. */
export interface DiffMinimapProps {
  /** Every change as a mark. @tr Her değişiklik bir işaret olarak. */
  marks: () => readonly MinimapMark[];
  /** The visible part (shares of the height), or null. @tr Görünen kısım (yüksekliğin payları) ya da null. */
  view: () => { top: number; size: number } | null;
  /** A press at a share of the height (0–1). @tr Yüksekliğin bir payına (0–1) basış. */
  onPick: (share: number) => void;
}
/** The strip beside the rows: every change as a mark, the visible part as a frame; a press jumps there. */
export function DiffMinimap(props: DiffMinimapProps): Element {
  const strip = h("div", {
    class: "m-dv-map", "aria-hidden": "true",
    onPointerDown: (e: PointerEvent) => {
      const r = (strip as HTMLElement).getBoundingClientRect?.();
      if (r && r.height) props.onPick(Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)));
    },
  },
  () => props.marks().map((m) => h("span", { class: cx("m-dv-map-mark", `is-${m.kind}`, m.current && "is-current"), style: { top: `${(m.top * 100).toFixed(3)}%`, height: `max(3px, ${(m.size * 100).toFixed(3)}%)` } })),
  () => { const v = props.view(); return v ? h("span", { class: "m-dv-map-view", style: { top: `${(v.top * 100).toFixed(3)}%`, height: `${(v.size * 100).toFixed(3)}%` } }) : null; });
  return strip as Element;
}

/** "+12 −4" with a spoken version. */
export interface DiffStatsProps {
  /** Added lines. @tr Eklenen satırlar. */
  added: () => number;
  /** Removed lines. @tr Silinen satırlar. */
  removed: () => number;
  /** The spoken text: `(added, removed) => string`. @tr Okunan metin: `(added, removed) => string`. */
  label?: ((added: number, removed: number) => string) | undefined;
}
/** "+12 −4" with a spoken version. */
export function DiffStats(props: DiffStatsProps): Element {
  return h("span", { class: "m-dv-stats" },
    h("span", { class: "m-dv-stat-add", "aria-hidden": "true" }, () => `+${props.added()}`),
    h("span", { class: "m-dv-stat-del", "aria-hidden": "true" }, () => `−${props.removed()}`),
    h("span", { class: "m-sr-only" }, () => props.label?.(props.added(), props.removed()) ?? t`${props.added()} added, ${props.removed()} removed`));
}
