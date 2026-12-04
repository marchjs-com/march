// TransferRow (march/feedback): one file on its way up or down — a thumbnail (or its kind's icon), the name, a progress
// bar, "12 MB of 40 MB · 3.2 MB/s · 0:12 left", a state badge, pause / resume / cancel / retry / remove buttons, and a
// check that pops on the thumbnail when it is done. Generic over a task-like object (each field a value or an
// accessor), so an upload task (march/managers/upload) and a download use the same row. UploadQueue lists these.
import "./transfer-row.css";
import { h } from "../../../dom/h.ts";
import { effect, untrack } from "../../../core/reactive.ts";
import { t, messages } from "../../../core/i18n.ts";
import { applyPipe } from "../../../core/pipes.ts";
import { cx, val, rest, type ClassProp, type MaybeFn } from "../../../ui/util.ts";
import { ownPart, ownIcon } from "../../../ui/parts.ts";
import { errorText, formatDuration } from "../../../ui/format.ts";
import { still } from "../../../motion/engine/parts.ts";
import { play } from "../../../motion/play.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { Badge } from "../../data/badge/index.ts";
import { Progress } from "../progress/index.ts";
import { CheckMark } from "../check-mark/index.ts";
import { OverflowText } from "../../typography/overflow-text/index.ts";
import { arrowUp } from "../../../icons/glyphs/arrowUp.ts";
import { arrowDown } from "../../../icons/glyphs/arrowDown.ts";
import { pause as pauseIcon } from "../../../icons/glyphs/pause.ts";
import { play as playIcon } from "../../../icons/glyphs/play.ts";
import { x as xIcon } from "../../../icons/glyphs/x.ts";
import { refresh } from "../../../icons/glyphs/refresh.ts";
import { trash } from "../../../icons/glyphs/trash.ts";
import { image } from "../../../icons/glyphs/image.ts";
import { film } from "../../../icons/glyphs/film.ts";
import { music } from "../../../icons/glyphs/music.ts";
import { fileText } from "../../../icons/glyphs/fileText.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** Where a transfer is. */
export type TransferState = "queued" | "uploading" | "downloading" | "paused" | "done" | "error" | "canceled";
type V<T> = T | (() => T);
/** What a row reads: every field a value or an accessor (an UploadTask fits as it is). */
export interface TransferLike {
  name: V<string>;
  /** "image" | "video" | "audio" | anything else (a file). */
  kind?: V<string | undefined> | undefined;
  /** A thumbnail URL. */
  thumb?: V<string | undefined | null> | undefined;
  state: V<TransferState>;
  /** 0..1 */
  progress?: V<number> | undefined;
  /** Bytes moved / in all. */
  loaded?: V<number> | undefined;
  total?: V<number> | undefined;
  /** Bytes per second. */
  speed?: V<number> | undefined;
  /** Seconds left. */
  eta?: V<number> | undefined;
  error?: V<unknown> | undefined;
  pause?(): void;
  resume?(): void;
  cancel?(): void;
  retry?(): void;
}

/** The row's texts; each defaults to the built-in (translated) one. */
export interface TransferRowLabels {
  queued?: string; uploading?: string; downloading?: string; paused?: string; done?: string; error?: string; canceled?: string;
  pause?: (name: string) => string; resume?: (name: string) => string; cancel?: (name: string) => string;
  retry?: (name: string) => string; remove?: (name: string) => string;
  /** "12 MB of 40 MB" */
  of?: (loaded: string, total: string) => string;
  /** "3.2 MB/s" */
  speed?: (perSecond: string) => string;
  /** "0:12 left" */
  left?: (time: string) => string;
  /** Accessible name of the progress bar. */
  progress?: (name: string) => string;
}
/** A row action. */
export type TransferAction = "pause" | "resume" | "cancel" | "retry" | "remove";

export interface TransferRowProps {
  /** The transfer: `{ name, kind?, thumb?, state, progress, loaded, total, speed, eta, error? }`, values or accessors. @tr Aktarım: `{ name, kind?, thumb?, state, progress, loaded, total, speed, eta, error? }`, değerler ya da erişimciler. */
  task: TransferLike;
  /** "up" (default) or "down": the arrow beside the numbers. @tr "up" (varsayılan) ya da "down": sayıların yanındaki ok. */
  direction?: MaybeFn<"up" | "down" | undefined>;
  /** "row" (default: thumbnail, name, bar, numbers) or "compact" (one line, a thin bar under it). @tr "row" (varsayılan: küçük görsel, ad, çubuk, sayılar) ya da "compact" (tek satır, altında ince çubuk). */
  variant?: MaybeFn<"row" | "compact" | undefined>;
  /** The thumbnail: default the task's image or its kind's icon; `false` hides it; a node / `() => node` replaces it. @tr Küçük görsel: varsayılan görevin resmi ya da türünün ikonu; `false` gizler; düğüm / `() => node` yerine geçer. */
  thumb?: unknown;
  /** Icons per kind (`{ image, video, audio, file }`): an icon, text or node. @tr Türlere göre ikonlar (`{ image, video, audio, file }`): ikon, metin ya da düğüm. */
  kindIcons?: { image?: unknown; video?: unknown; audio?: unknown; file?: unknown } | undefined;
  /** The state badge: `false` hides it; a function `(state) => node` draws your own. @tr Durum rozeti: `false` gizler; `(state) => node` fonksiyonu kendininkini çizer. */
  badge?: boolean | ((state: TransferState) => unknown) | undefined;
  /** The numbers line ("12 MB of 40 MB · 3.2 MB/s · 0:12 left"): `false` hides it; a function `(task) => node` replaces it. @tr Sayılar satırı ("40 MB'ın 12 MB'ı · 3,2 MB/sn · 0:12 kaldı"): `false` gizler; `(task) => node` fonksiyonu yerine geçer. */
  meta?: boolean | ((task: TransferLike) => unknown) | undefined;
  /** The direction arrow: `false` hides it; an icon / node replaces it. @tr Yön oku: `false` gizler; ikon / düğüm yerine geçer. */
  directionIcon?: unknown;
  /** The buttons: true (default: those that fit the state), false, or the ones to keep. @tr Düğmeler: true (varsayılan: duruma uyanlar), false ya da tutulacak olanlar. */
  actions?: boolean | readonly TransferAction[] | undefined;
  /** Own icons per button. @tr Her düğme için kendi ikonu. */
  icons?: Partial<Record<TransferAction, unknown>> | undefined;
  /** Called instead of `task.pause()`. @tr `task.pause()` yerine çağrılır. */
  onPause?: (() => void) | undefined;
  /** Called instead of `task.resume()`. @tr `task.resume()` yerine çağrılır. */
  onResume?: (() => void) | undefined;
  /** Called instead of `task.cancel()`. @tr `task.cancel()` yerine çağrılır. */
  onCancel?: (() => void) | undefined;
  /** Called instead of `task.retry()`. @tr `task.retry()` yerine çağrılır. */
  onRetry?: (() => void) | undefined;
  /** Removes a finished row; the remove button shows only with it. @tr Biten satırı kaldırır; kaldır düğmesi yalnız bununla görünür. */
  onRemove?: (() => void) | undefined;
  /** The check that pops on the thumbnail when done (✕ on failure): "pop" (default), "fade", `false`, or `(el) => …` your own. @tr Bitince küçük görselin üstünde beliren onay (hata olunca ✕): "pop" (varsayılan), "fade", `false` ya da kendi `(el) => …` fonksiyonun. */
  doneMotion?: "pop" | "fade" | false | ((el: HTMLElement) => unknown) | undefined;
  /** Motion on / off (`false` / "none"; reduced motion also stops it). @tr Hareket açık / kapalı (`false` / "none"; azaltılmış hareket de durdurur). */
  motion?: MaybeFn<unknown>;
  /** Every text. @tr Bütün metinler. */
  labels?: TransferRowLabels | undefined;
  /** Extra classes on the row. @tr Satıra eklenen sınıflar. */
  class?: ClassProp;
  [attr: string]: unknown;
}

const KIND_ICON = { image, video: film, audio: music, file: fileText } as const;
const ACT_ICON = { pause: pauseIcon, resume: playIcon, cancel: xIcon, retry: refresh, remove: trash } as const;
const TONE: Record<TransferState, "neutral" | "info" | "success" | "warn" | "danger"> = {
  queued: "neutral", uploading: "info", downloading: "info", paused: "warn", done: "success", error: "danger", canceled: "neutral",
};
const bytes = (n: number): string => String(applyPipe("bytes", n));
const read = <T>(x: V<T> | undefined): T | undefined => (typeof x === "function" ? (x as () => T)() : x);

/** The texts of the numbers line: "12 MB of 40 MB", "3.2 MB/s", "0:12 left" (shared with UploadQueue's summary). */
export function transferText(labels: TransferRowLabels | undefined, loaded: number, total: number, speed: number, eta: number): string[] {
  const out: string[] = [];
  out.push(total ? labels?.of?.(bytes(loaded), bytes(total)) ?? t`${bytes(loaded)} of ${bytes(total)}` : bytes(loaded));
  if (speed > 0) out.push(labels?.speed?.(bytes(speed)) ?? t`${bytes(speed)}/s`);
  if (speed > 0 && isFinite(eta) && eta > 0) { const time = formatDuration(eta * 1000); out.push(labels?.left?.(time) ?? t`${time} left`); }
  return out;
}

/** One upload or download as a row: thumbnail, name, progress, numbers, state and the buttons its state allows. `<TransferRow task={uploadTask} />`, `<TransferRow task={{ name, state: "downloading", progress: $p }} direction="down" onCancel={stop} />` */
export function TransferRow(props: TransferRowProps): Element {
  const f = <K extends keyof TransferLike>(k: K) => read(props.task[k] as V<unknown>);
  const name = (): string => String(f("name") ?? "");
  const state = (): TransferState => (f("state") as TransferState | undefined) ?? "queued";
  const moving = (): boolean => state() === "uploading" || state() === "downloading";
  const kind = (): keyof typeof KIND_ICON => { const k = f("kind") as string | undefined; return k === "image" || k === "video" || k === "audio" ? k : "file"; };
  const L = (): TransferRowLabels | undefined => props.labels;
  const stateText = (s: TransferState): string => L()?.[s] ?? (
    s === "queued" ? t`Waiting` : s === "uploading" ? t`Uploading` : s === "downloading" ? t`Downloading` : s === "paused" ? t`Paused`
      : s === "done" ? t`Done` : s === "error" ? t`Failed` : t`Canceled`);
  const progress = (): number => {
    const p = f("progress") as number | undefined;
    if (p != null) return p;
    const l = f("loaded") as number | undefined, tot = f("total") as number | undefined;
    return tot ? (l ?? 0) / tot : state() === "done" ? 1 : 0;
  };

  // the thumbnail: the task's picture, its kind's icon, or yours; the done / failed check sits on its corner
  const finished = (): boolean => state() === "done" || state() === "error";
  const mark = h("span", { class: "m-transfer-mark", "aria-hidden": "true" }) as HTMLElement;
  effect(() => {
    const show = finished(), ok = state() === "done";
    untrack(() => {
      mark.replaceChildren(...(show ? [h(CheckMark, { value: ok, variant: "solid", size: "sm", label: false }) as Node] : []));
      const m = props.doneMotion;
      if (!show || m === false || still(props.motion) || !mark.isConnected) return;
      if (typeof m === "function") { void m(mark); return; }
      play(mark, m === "fade" ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: "scale(.2)" }, { opacity: 1, transform: "scale(1.18)", offset: 0.65 }, { opacity: 1, transform: "none" }], { duration: m === "fade" ? 200 : 420, easing: "out" });
    });
  });
  const thumb = (): unknown => ownPart(props.thumb, () => {
    const src = f("thumb") as string | undefined | null;
    const k = kind();
    return src && k !== "audio"
      ? h("img", { class: "m-transfer-img", src, alt: "", loading: "lazy", decoding: "async" })
      : h("span", { class: cx("m-transfer-kind", `is-${k}`) }, ownIcon(props.kindIcons?.[k], KIND_ICON[k]));
  });

  const has = (a: TransferAction): boolean => props.actions !== false && (props.actions == null || props.actions === true || props.actions.includes(a));
  const handler = (a: TransferAction): (() => void) | undefined => {
    const own = a === "pause" ? props.onPause : a === "resume" ? props.onResume : a === "cancel" ? props.onCancel : a === "retry" ? props.onRetry : props.onRemove;
    if (own) return own;
    const m = a === "remove" ? undefined : (props.task[a] as (() => void) | undefined);
    return m ? () => m.call(props.task) : undefined;
  };
  // which buttons the state allows: pause ⇄ resume is one button (focus stays on it), then cancel, retry, remove
  const allowed = (a: TransferAction): boolean => {
    const s = state();
    const fits = a === "pause" ? moving() || s === "queued" : a === "resume" ? s === "paused"
      : a === "cancel" ? moving() || s === "queued" || s === "paused" : a === "retry" ? s === "error" || s === "canceled" : s === "done" || s === "error" || s === "canceled";
    return fits && has(a) && !!handler(a);
  };
  const actionName = (a: TransferAction, n: string): string => L()?.[a]?.(n) ?? (
    a === "pause" ? t`Pause ${n}` : a === "resume" ? t`Resume ${n}` : a === "cancel" ? t`Cancel ${n}` : a === "retry" ? t`Retry ${n}` : t`Remove ${n}`);
  const button = (pick: () => TransferAction, cls: string): Element => h(IconButton, {
    class: cls, size: "sm", hidden: () => !allowed(pick()), label: () => actionName(pick(), name()),
    icon: () => ownIcon(props.icons?.[pick()], ACT_ICON[pick()], null), onClick: () => handler(pick())?.(),
  }) as Element;
  const toggle = (): TransferAction => (state() === "paused" ? "resume" : "pause");

  // the numbers line: built once, its text follows the task; a failure shows its message instead
  const nums = (): string => transferText(L(), (f("loaded") as number | undefined) ?? 0, (f("total") as number | undefined) ?? 0,
    moving() ? (f("speed") as number | undefined) ?? 0 : 0, (f("eta") as number | undefined) ?? Infinity).join(" · ");
  const metaLine = (): unknown => {
    if (props.meta === false) return null;
    if (typeof props.meta === "function") return h("div", { class: "m-transfer-meta" }, () => (props.meta as (x: TransferLike) => unknown)(props.task));
    return h("div", { class: "m-transfer-meta" },
      ownPart(props.directionIcon, () => h("span", { class: "m-transfer-dir", "aria-hidden": "true" }, () => ownIcon(undefined, val(props.direction) === "down" ? arrowDown : arrowUp, null))),
      () => (state() === "error"
        ? h("span", { class: "m-transfer-error", role: "alert" }, () => errorText(f("error") ?? stateText("error")))
        : h("span", { class: "m-transfer-nums" }, nums)));
  };

  return h("div", {
    ...rest(props, ["task", "direction", "variant", "thumb", "kindIcons", "badge", "meta", "directionIcon", "actions", "icons", "onPause", "onResume", "onCancel", "onRetry", "onRemove", "doneMotion", "motion", "labels"]),
    class: () => cx("m-transfer", `m-transfer-${val(props.variant) ?? "row"}`, `is-${state()}`, val(props.direction) === "down" && "is-down", val(props.class)),
    role: "group", "aria-label": name,
  },
  props.thumb === false ? null : h("span", { class: "m-transfer-thumb" }, thumb, mark),
  h("div", { class: "m-transfer-main" },
    h("div", { class: "m-transfer-top" },
      h(OverflowText, { class: "m-transfer-name", text: name }),
      () => (props.badge === false ? null : typeof props.badge === "function" ? props.badge(state())
        : h(Badge, { class: "m-transfer-badge", size: "xs", tone: () => TONE[state()] }, () => stateText(state())))),
    h(Progress, {
      class: "m-transfer-bar", size: untrack(() => val(props.variant)) === "compact" ? 3 : "sm", max: 100, value: () => Math.round(progress() * 1000) / 10,
      tone: () => (state() === "error" ? "danger" : state() === "done" ? "success" : state() === "paused" ? "warn" : "primary"),
      ariaLabel: () => L()?.progress?.(name()) ?? (val(props.direction) === "down" ? t`Downloading ${name()}` : t`Uploading ${name()}`),
    }),
    metaLine()),
  props.actions === false ? null : h("div", { class: "m-transfer-actions" },
    button(toggle, "m-transfer-toggle"), button(() => "cancel", "m-transfer-cancel"), button(() => "retry", "m-transfer-retry"), button(() => "remove", "m-transfer-remove")));
}
