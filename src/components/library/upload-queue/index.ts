// UploadQueue (march/library): the upload queue on screen — a summary ("3 of 5 · 42 MB/s · 0:12 left") with pause all /
// resume all / cancel all / clear done, and a TransferRow per file. It follows the upload manager
// (march/managers/upload) by itself, or any list of task-like objects given as `tasks`. Three looks: a list, a compact
// list, and a floating tray in a corner that folds into a progress ring.
import "./upload-queue.css";
import { h } from "../../../dom/h.ts";
import { For } from "../../../dom/for.ts";
import { LEAVE } from "../../../dom/h.ts";
import { computed } from "../../../core/reactive.ts";
import { t, messages } from "../../../core/i18n.ts";
import { applyPipe } from "../../../core/pipes.ts";
import { cx, val, rest, type ClassProp, type MaybeFn } from "../../../ui/util.ts";
import { hasPart, ownPart } from "../../../ui/parts.ts";
import { formatDuration } from "../../../ui/format.ts";
import { model } from "../../../forms/util.ts";
import { still, motionPreset, type MotionPresetName } from "../../../motion/engine/parts.ts";
import { play } from "../../../motion/play.ts";
import { uploads } from "../../../managers/upload/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { ProgressRing } from "../../data/progress-ring/index.ts";
import { Progress } from "../../feedback/progress/index.ts";
import { TransferRow, type TransferLike, type TransferRowLabels, type TransferState } from "../../feedback/transfer-row/index.ts";
import { pause as pauseIcon } from "../../../icons/glyphs/pause.ts";
import { play as playIcon } from "../../../icons/glyphs/play.ts";
import { x as xIcon } from "../../../icons/glyphs/x.ts";
import { check } from "../../../icons/glyphs/check.ts";
import { chevronDown } from "../../../icons/glyphs/chevronDown.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** A header button. */
export type UploadQueueAction = "pauseAll" | "resumeAll" | "cancelAll" | "clearDone";
/** Totals the summary shows. */
export interface UploadQueueTotals { count: number; done: number; active: number; failed: number; loaded: number; size: number; speed: number; eta: number; progress: number }
/** A row's enter / leave: a preset name, or `(el, dir) => { finished }` your own (dir "in" | "out"). */
export type RowMotion = MotionPresetName | false | ((el: HTMLElement, dir: "in" | "out") => { finished: Promise<unknown> } | unknown);

export interface UploadQueueLabels {
  title?: string; empty?: string; region?: string;
  /** "3 of 5" */
  count?: (done: number, total: number) => string;
  /** "42 MB/s" */
  speed?: (perSecond: string) => string;
  /** "0:12 left" */
  left?: (time: string) => string;
  /** What the live region says: "3 of 5 uploaded". */
  status?: (done: number, total: number) => string;
  pauseAll?: string; resumeAll?: string; cancelAll?: string; clearDone?: string; collapse?: string; expand?: string;
}

export interface UploadQueueProps {
  /** The tasks (values or accessors, see TransferRow); default: the upload manager's queue. @tr Görevler (değerler ya da erişimciler, bkz. TransferRow); varsayılan: yükleme yöneticisinin kuyruğu. */
  tasks?: MaybeFn<readonly TransferLike[] | undefined>;
  /** "list" (default), "compact" (thin rows) or "floating" (a tray in a corner that folds into a ring). @tr "list" (varsayılan), "compact" (ince satırlar) ya da "floating" (köşede, halkaya katlanan bir tepsi). */
  variant?: MaybeFn<"list" | "compact" | "floating" | undefined>;
  /** Corner of the floating tray (default "bottom-end"). @tr Yüzen tepsinin köşesi (varsayılan "bottom-end"). */
  placement?: MaybeFn<"bottom-end" | "bottom-start" | "top-end" | "top-start" | undefined>;
  /** Floating: folded into the ring (`bind:collapsed`). @tr Yüzen: halkaya katlanmış (`bind:collapsed`). */
  collapsed?: boolean | undefined;
  /** Floating: called when it folds or opens. @tr Yüzen: katlanınca ya da açılınca çağrılır. */
  onCollapsedChange?: ((collapsed: boolean) => void) | undefined;
  /** "up" (default) or "down" for every row. @tr Her satır için "up" (varsayılan) ya da "down". */
  direction?: MaybeFn<"up" | "down" | undefined>;
  /** The header title: text, node, or `false` for none. @tr Başlık: metin, düğüm ya da hiç olmaması için `false`. */
  title?: unknown;
  /** The summary line: `false` hides it; `(totals) => node` writes your own. @tr Özet satırı: `false` gizler; `(totals) => node` kendininkini yazar. */
  summary?: boolean | ((totals: UploadQueueTotals) => unknown) | undefined;
  /** Header buttons: true (default), false, or the ones to keep. @tr Başlık düğmeleri: true (varsayılan), false ya da tutulacak olanlar. */
  actions?: boolean | readonly UploadQueueAction[] | undefined;
  /** Clears the finished rows (default with the manager: it forgets them; with `tasks` the button shows only with this). @tr Biten satırları temizler (yöneticiyle varsayılan: onları unutur; `tasks` ile düğme yalnız bununla görünür). */
  onClear?: ((finished: TransferLike[]) => void) | undefined;
  /** Removes one finished row (default with the manager: it forgets it). @tr Biten bir satırı kaldırır (yöneticiyle varsayılan: onu unutur). */
  onRemove?: ((task: TransferLike) => void) | undefined;
  /** Draws a row yourself: `(task) => node` (default a TransferRow). @tr Satırı kendin çiz: `(task) => node` (varsayılan bir TransferRow). */
  row?: ((task: TransferLike) => unknown) | undefined;
  /** Thumbnails in the rows (default true). @tr Satırlarda küçük görseller (varsayılan true). */
  thumbs?: boolean | undefined;
  /** Shown while the queue is empty (not in the floating tray, which hides): text / node, or `false`. @tr Kuyruk boşken gösterilir (gizlenen yüzen tepside değil): metin / düğüm ya da `false`. */
  empty?: unknown;
  /** Rows come and go with this: "slide" (default), "fade", "pop", "rise", `false`, or `(el, dir) => …`. @tr Satırlar bununla gelip gider: "slide" (varsayılan), "fade", "pop", "rise", `false` ya da `(el, dir) => …`. */
  rowMotion?: RowMotion | undefined;
  /** The check on a finished row's thumbnail (see TransferRow `doneMotion`). @tr Biten satırın küçük görselindeki onay (bkz. TransferRow `doneMotion`). */
  doneMotion?: "pop" | "fade" | false | ((el: HTMLElement) => unknown) | undefined;
  /** Motion on / off (`false` / "none"; reduced motion also stops it). @tr Hareket açık / kapalı (`false` / "none"; azaltılmış hareket de durdurur). */
  motion?: MaybeFn<unknown>;
  /** The queue's texts. @tr Kuyruğun metinleri. */
  labels?: UploadQueueLabels | undefined;
  /** The rows' texts (TransferRow `labels`). @tr Satırların metinleri (TransferRow `labels`). */
  rowLabels?: TransferRowLabels | undefined;
  /** Extra classes on the root. @tr Köke eklenen sınıflar. */
  class?: ClassProp;
  [attr: string]: unknown;
}

type V<T> = T | (() => T);
const read = <T>(x: V<T> | undefined): T | undefined => (typeof x === "function" ? (x as () => T)() : x);
const bytes = (n: number): string => String(applyPipe("bytes", n));
const stateOf = (x: TransferLike): TransferState => read(x.state) ?? "queued";
const FINISHED = new Set<TransferState>(["done", "error", "canceled"]);

/** Totals over task-like objects (canceled ones are left out). */
export function queueTotals(list: readonly TransferLike[]): UploadQueueTotals {
  const o: UploadQueueTotals = { count: 0, done: 0, active: 0, failed: 0, loaded: 0, size: 0, speed: 0, eta: 0, progress: 0 };
  for (const x of list) {
    const s = stateOf(x);
    if (s === "canceled") continue;
    const total = read(x.total) ?? 0, p = read(x.progress);
    o.count++;
    o.size += total;
    o.loaded += read(x.loaded) ?? (p != null ? p * total : s === "done" ? total : 0);
    if (s === "done") o.done++;
    else if (s === "error") o.failed++;
    else if (s === "uploading" || s === "downloading") { o.active++; o.speed += read(x.speed) ?? 0; }
  }
  o.progress = o.size ? o.loaded / o.size : o.count ? o.done / o.count : 0;
  o.eta = o.done + o.failed === o.count ? 0 : o.speed > 0 ? Math.max(0, o.size - o.loaded) / o.speed : Infinity;
  return o;
}

/** `<UploadQueue />` (the upload manager's queue), `<UploadQueue variant="floating" />`, `<UploadQueue tasks={$downloads} direction="down" />` */
export function UploadQueue(props: UploadQueueProps): Element {
  const managed = props.tasks === undefined;
  const list = (): readonly TransferLike[] => (managed ? uploads().tasks() as unknown as TransferLike[] : val(props.tasks) ?? []);
  const totals = computed(() => queueTotals(list()));
  const variant = (): string => val(props.variant) ?? "list";
  const floating = (): boolean => variant() === "floating";
  const [collapsed, setCollapsed] = model<boolean>(props, false, "collapsed");
  const L = (): UploadQueueLabels | undefined => props.labels;
  const off = (): boolean => still(props.motion);

  const finished = (): TransferLike[] => list().filter((x) => FINISHED.has(stateOf(x)));
  const clear = (): void => { if (props.onClear) props.onClear(finished()); else if (managed) uploads().clear(); };
  const removeOne = (x: TransferLike): (() => void) | undefined =>
    props.onRemove ? () => props.onRemove!(x) : managed ? () => uploads().clear([(x as unknown as { id: string }).id]) : undefined;
  // a bulk action touches only the tasks it applies to: "pause all" leaves finished ones finished (a done upload paused
  // would no longer count as finished, so "clear finished" would find nothing), "resume all" only paused ones
  const applies: Record<"pause" | "resume" | "cancel", (s: TransferState) => boolean> = {
    pause: (s) => s === "queued" || s === "uploading" || s === "downloading", resume: (s) => s === "paused", cancel: (s) => !FINISHED.has(s),
  };
  const each = (fn: "pause" | "resume" | "cancel"): void => { for (const x of list()) if (applies[fn](stateOf(x))) (x[fn] as (() => void) | undefined)?.call(x); };
  const can = (a: UploadQueueAction): boolean => {
    if (!hasPart(props.actions, a)) return false;
    const states = list().map(stateOf);
    if (a === "pauseAll") return states.some((s) => s === "queued" || s === "uploading" || s === "downloading");
    if (a === "resumeAll") return states.some((s) => s === "paused");
    if (a === "cancelAll") return states.some((s) => !FINISHED.has(s));
    return states.some((s) => FINISHED.has(s)) && (managed || !!props.onClear);
  };
  const actName = (a: UploadQueueAction): string => L()?.[a] ?? (a === "pauseAll" ? t`Pause all` : a === "resumeAll" ? t`Resume all` : a === "cancelAll" ? t`Cancel all` : t`Clear finished`);
  const ACT = { pauseAll: pauseIcon, resumeAll: playIcon, cancelAll: xIcon, clearDone: check } as const;
  const button = (a: UploadQueueAction): Element => h(IconButton, {
    class: `m-uq-${a}`, size: "sm", icon: ACT[a], label: () => actName(a), hidden: () => !can(a),
    onClick: () => (a === "pauseAll" ? each("pause") : a === "resumeAll" ? each("resume") : a === "cancelAll" ? each("cancel") : clear()),
  }) as Element;

  // "3 of 5 · 42 MB/s · 0:12 left"
  const summaryText = (): string => {
    const s = totals(), parts = [L()?.count?.(s.done, s.count) ?? t`${s.done} of ${s.count}`];
    if (s.speed > 0) parts.push(L()?.speed?.(bytes(s.speed)) ?? t`${bytes(s.speed)}/s`);
    if (s.speed > 0 && isFinite(s.eta) && s.eta > 0) { const time = formatDuration(s.eta * 1000); parts.push(L()?.left?.(time) ?? t`${time} left`); }
    return parts.join(" · ");
  };
  // what a screen reader hears: only when a count changes (not every speed sample)
  const status = computed(() => { const s = totals(); return s.count ? L()?.status?.(s.done, s.count) ?? t`${s.done} of ${s.count} uploaded` : ""; });

  // rows: enter / leave on the motion engine (play), or your own function
  const frames = (name: MotionPresetName): [Keyframe, Keyframe] => motionPreset(name, name === "slide" ? { y: 10 } : {}) as unknown as [Keyframe, Keyframe];
  const move = (el: HTMLElement, dir: "in" | "out"): Promise<unknown> => {
    const m = props.rowMotion ?? "slide";
    if (m === false || off()) return Promise.resolve();
    if (typeof m === "function") { const r = m(el, dir) as { finished?: Promise<unknown> } | undefined; return Promise.resolve(r?.finished).catch(() => undefined); }
    const [a, b] = frames(m);
    return play(el, dir === "in" ? [a, b] : [b, a], { duration: dir === "in" ? 260 : 200, easing: dir === "in" ? "expo" : "in" }).finished.catch(() => undefined);
  };
  const row = (item: () => TransferLike): Node => {
    const x = item();
    const li = h("li", { class: "m-uq-item" }, props.row ? props.row(x) : h(TransferRow, {
      task: x, direction: () => val(props.direction), variant: () => (variant() === "list" ? "row" : "compact"),
      thumb: props.thumbs === false ? false : undefined, doneMotion: props.doneMotion, motion: props.motion, labels: props.rowLabels,
      onRemove: removeOne(x),
    })) as HTMLElement & { [LEAVE]?: () => Promise<void> };
    queueMicrotask(() => { if (li.isConnected) void move(li, "in"); });
    li[LEAVE] = () => move(li, "out").then(() => undefined);
    return li;
  };

  const title = (): unknown => ownPart(props.title, () => L()?.title ?? t`Uploads`);
  const header = h("div", { class: "m-uq-head" },
    h("div", { class: "m-uq-heading" },
      () => { const ti = title(); return ti == null ? null : h("strong", { class: "m-uq-title" }, ti); },
      () => (props.summary === false ? null : typeof props.summary === "function" ? props.summary(totals()) : h("span", { class: "m-uq-summary" }, summaryText))),
    props.actions === false ? null : h("div", { class: "m-uq-actions" }, button("pauseAll"), button("resumeAll"), button("cancelAll"), button("clearDone")),
    () => (floating() ? h(IconButton, { class: "m-uq-collapse", size: "sm", icon: chevronDown, label: () => L()?.collapse ?? t`Minimize`, onClick: () => fold(true) }) : null));

  const panel = h("div", { class: "m-uq-panel" },
    header,
    h(Progress, { class: "m-uq-total", variant: "line", size: 2, value: () => totals().progress * 100, max: 100, decorative: true, tone: () => (totals().failed ? "danger" : "primary") }),
    h("ul", { class: "m-uq-list" }, h(For<TransferLike>, { each: list, key: (x: TransferLike) => (x as { id?: unknown }).id ?? x, children: row })),
    () => (list().length || floating() || props.empty === false ? null : h("p", { class: "m-uq-empty" }, ownPart(props.empty, () => L()?.empty ?? t`Nothing to upload`)))) as HTMLElement;

  // floating: the tray folds into a ring with the overall progress and the number of files
  const ring = h("button", {
    type: "button", class: () => cx("m-uq-ring", totals().failed && "is-failed", totals().count > 0 && totals().done === totals().count && "is-complete"), "aria-expanded": "false",
    "aria-label": () => `${L()?.expand ?? t`Show uploads`}: ${summaryText()}`, onClick: () => fold(false),
  }, h(ProgressRing, {
    value: () => Math.round(totals().progress * 100), size: 52, thickness: 4, label: () => L()?.title ?? t`Uploads`,
    // the middle says how many files are left (all of them once everything is done)
    format: (_v: unknown) => String(totals().count - totals().done || totals().count),
  })) as HTMLElement;
  const fold = (on: boolean): void => {
    setCollapsed(on);
    props.onCollapsedChange?.(on);
    queueMicrotask(() => {
      const el = on ? ring : panel;
      if (el.isConnected && !off()) play(el, [{ opacity: 0, transform: on ? "scale(.6)" : "translateY(16px) scale(.96)" }, { opacity: 1, transform: "none" }], { duration: on ? 240 : 300, easing: "expo" });
      (on ? ring : panel.querySelector<HTMLElement>(".m-uq-collapse"))?.focus?.();
    });
  };

  return h("section", {
    ...rest(props, ["tasks", "variant", "placement", "collapsed", "setCollapsed", "onCollapsedChange", "direction", "title", "summary", "actions", "onClear", "onRemove", "row", "thumbs", "empty", "rowMotion", "doneMotion", "motion", "labels", "rowLabels"]),
    class: () => cx("m-uq", `m-uq-${variant()}`, floating() && `m-uq-${val(props.placement) ?? "bottom-end"}`, floating() && collapsed() && "is-collapsed", floating() && !list().length && "is-idle", val(props.class)),
    "aria-label": () => L()?.region ?? (typeof title() === "string" ? title() as string : t`Uploads`),
  },
  h("span", { class: "m-sr-only", "aria-live": "polite" }, status),
  () => (floating() && collapsed() ? ring : panel));
}
