// AutosaveIndicator (march/entry): the small status line of a document that saves itself — nothing yet, unsaved
// changes, saving (a spinner), saved ("Saved · 2 minutes ago", a live relative time on an injectable clock), could not
// save (with Retry) and offline (changes queued). Drive it with a `status` prop, or with the `autosave()` helper next to
// it: give it the value (an accessor) and the save function; it debounces through march/managers/rate, keeps the last
// error, retries, waits while offline and saves at once when the page is hidden. States cross-fade on the motion engine.
import "./autosave-indicator.css";
import { signal, effect, untrack, createRoot, getOwner, type Accessor } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { applyPipe } from "../../../core/pipes.ts";
import { val, cx, on, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { errorText } from "../../../ui/format.ts";
import { ownIcon } from "../../../ui/parts.ts";
import { secondBeat } from "../../../ui/clock.ts";
import { play, type Played } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { rateLimit } from "../../../managers/rate/index.ts";
import { viewport } from "../../../managers/viewport/index.ts";
import { Spinner } from "../../feedback/spinner/index.ts";
import { Button } from "../../actions/button/index.ts";
import { LiveStatus } from "../../feedback/live-status/index.ts";
import { check as checkIcon } from "../../../icons/glyphs/check.ts";
import { alertCircle } from "../../../icons/glyphs/alertCircle.ts";
import { cloud } from "../../../icons/glyphs/cloud.ts";
import type { IconProp } from "../../../icons/types.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** Where an autosaving document stands. */
export type AutosaveStatus = "idle" | "dirty" | "saving" | "saved" | "error" | "offline";

/** What autosave() returns (and AutosaveIndicator reads through its `autosave` prop). */
export interface Autosave {
  /** The state now (reactive). */
  status: Accessor<AutosaveStatus>;
  /** When the last save finished (reactive), null before the first. */
  savedAt: Accessor<Date | null>;
  /** The last error (reactive), null after a good save. */
  error: Accessor<unknown>;
  /** A save is waiting for the pause in typing (reactive). */
  pending: Accessor<boolean>;
  /** Save now (a waiting or queued change). */
  flush(): void;
  /** Try again after an error. */
  retry(): void;
  /** Stop watching (also done with the owner). */
  dispose(): void;
}

export interface AutosaveOptions<T> {
  /** ms of quiet before saving (default 1000). */
  delay?: number | undefined;
  /** Save at least this often while changes keep coming (ms). */
  maxWait?: number | undefined;
  /** When two values are the same (default Object.is): an equal value is not saved again. */
  equals?: ((a: T, b: T) => boolean) | undefined;
  /** The network is up (default the viewport manager's online()); while false changes wait, then save. */
  online?: (() => boolean) | undefined;
  /** The clock for savedAt (default Date.now). */
  now?: (() => Date | number) | undefined;
  /** Save when the page is hidden or left (default true). */
  flushOnHide?: boolean | undefined;
}

/**
 * Save a value by itself: `const doc = autosave(() => $text, (v) => api.save(v), { delay: 800 })`, then
 * `<AutosaveIndicator autosave={doc} />`. The first value counts as saved; each change saves after `delay` ms of quiet.
 */
export function autosave<T>(value: () => T, save: (value: T) => unknown, o: AutosaveOptions<T> = {}): Autosave {
  return createRoot((dispose) => {
    const status = signal<AutosaveStatus>("idle"), savedAt = signal<Date | null>(null), error = signal<unknown>(null);
    const same = o.equals ?? Object.is;
    const online = o.online ?? ((): boolean => viewport().online());
    const clock = (): Date => { const n = o.now?.() ?? Date.now(); return n instanceof Date ? n : new Date(n); };
    let saved = untrack(value), running = false, queued = false, gone = false;
    const run = async (): Promise<void> => {
      if (gone || running) return;
      const v = untrack(value);
      if (!untrack(online)) { queued = true; status.set("offline"); return; }
      queued = false;
      running = true;
      status.set("saving");
      try { await save(v); } catch (e) {
        running = false;
        if (gone) return;
        error.set(e ?? new Error("save failed"));
        status.set("error");
        return;
      }
      running = false;
      if (gone) return;
      saved = v;
      error.set(null);
      savedAt.set(clock());
      // typed on while it saved: the newer text waits for its own pause
      if (!same(untrack(value), v)) { status.set("dirty"); later(); } else status.set("saved");
    };
    const later = rateLimit().debounce(() => void run(), o.delay ?? 1000, o.maxWait != null ? { maxWait: o.maxWait } : {});
    effect(() => {
      const v = value();
      untrack(() => {
        if (same(v, saved) && !running) { if (status.peek() === "dirty") { later.cancel(); status.set(savedAt.peek() ? "saved" : "idle"); } return; }
        if (!running && status.peek() !== "offline") status.set("dirty");
        later();
      });
    });
    // back online: the queued change saves
    effect(() => { if (online() && queued) untrack(() => void run()); });
    const flush = (): void => { if (later.pending()) later.flush(); else if (queued || status.peek() === "dirty") void run(); };
    if (o.flushOnHide !== false) {
      on(globalThis.document, "visibilitychange", () => { if (globalThis.document?.visibilityState === "hidden") flush(); });
      on(globalThis, "pagehide", flush);
    }
    return {
      status, savedAt, error, pending: later.pending, flush, retry: () => void run(),
      dispose: () => { gone = true; later.cancel(); dispose(); },
    };
  }, getOwner());
}

/** Own texts. */
export interface AutosaveIndicatorLabels {
  /** Shown before anything changed (default nothing). */
  idle?: string | undefined;
  /** default "Unsaved changes". */
  dirty?: string | undefined;
  /** default "Saving…". */
  saving?: string | undefined;
  /** default "Saved · 2 minutes ago": `(ago, date) => text`. */
  saved?: ((ago: string, date: Date | null) => string) | undefined;
  /** The relative time for a save within the last 10 s (default "just now"). */
  justNow?: string | undefined;
  /** default "Couldn't save" (the error's message is its tooltip): `(error) => text`. */
  error?: ((error: unknown) => string) | undefined;
  /** default "Retry". */
  retry?: string | undefined;
  /** default "Offline · changes queued". */
  offline?: string | undefined;
}

/** How one state gives way to the next: "fade" (default, a cross-fade), "none" / false, or `(el, status) => playback`. */
export type AutosaveIndicatorMotion = "fade" | "none" | false | ((el: HTMLElement, status: AutosaveStatus) => Played | void);

export interface AutosaveIndicatorProps {
  /** The state: "idle", "dirty", "saving", "saved", "error" or "offline" (ignored with `autosave`). @tr Durum: "idle", "dirty", "saving", "saved", "error" ya da "offline" (`autosave` verilince yok sayılır). */
  status?: MaybeFn<AutosaveStatus | undefined>;
  /** When the last save finished: a Date or epoch ms (ignored with `autosave`). @tr Son kaydın bittiği an: Date ya da epoch ms (`autosave` verilince yok sayılır). */
  savedAt?: MaybeFn<Date | number | null | undefined>;
  /** The last error (its message becomes the tooltip; ignored with `autosave`). @tr Son hata (mesajı ipucu olur; `autosave` verilince yok sayılır). */
  error?: MaybeFn<unknown>;
  /** Retry after an error: shows the Retry button (with `autosave` its retry is used). @tr Hatadan sonra yeniden dene: Retry düğmesini gösterir (`autosave` ile onun retry'ı kullanılır). */
  onRetry?: Handler<[]> | undefined;
  /** The state of an `autosave()` helper: status, savedAt, error and retry come from it. @tr Bir `autosave()` yardımcısının durumu: status, savedAt, error ve retry ondan gelir. */
  autosave?: Autosave | undefined;
  /** The clock for "2 minutes ago" (default Date.now); a signal keeps the text live in tests and previews. @tr "2 dakika önce" için saat (varsayılan Date.now); bir sinyal metni testlerde ve önizlemelerde canlı tutar. */
  now?: (() => Date | number) | undefined;
  /** Only the icon (the text is for screen readers and the tooltip). @tr Yalnız ikon (metin ekran okuyucular ve ipucu içindir). */
  compact?: MaybeFn<boolean | undefined>;
  /** Say saved, error and offline politely (default true). @tr Kaydedildi, hata ve çevrimdışı durumlarını kibarca söyler (varsayılan true). */
  announce?: boolean | undefined;
  /** Own icons per state: dirty, saving, saved, error, offline (a node, an icon, false for none). @tr Duruma göre kendi ikonların: dirty, saving, saved, error, offline (düğüm, ikon, hiçbiri için false). */
  icons?: Partial<Record<Exclude<AutosaveStatus, "idle">, IconProp | false | (() => unknown)>> | undefined;
  /** Own texts: idle, dirty, saving, saved(ago, date), justNow, error(err), retry, offline. @tr Kendi metinlerin: idle, dirty, saving, saved(ago, date), justNow, error(err), retry, offline. */
  labels?: AutosaveIndicatorLabels | undefined;
  /** How states give way: "fade" (default cross-fade), "none" / false, or `(el, status) => playback`. @tr Durumların yer değiştirmesi: "fade" (varsayılan çapraz geçiş), "none" / false ya da `(el, status) => playback`. */
  motion?: MaybeFn<AutosaveIndicatorMotion | undefined>;
  /** Extra classes on the root. @tr Köke eklenen sınıflar. */
  class?: ClassProp;
}

const toDate = (v: Date | number | null | undefined): Date | null => (v == null ? null : v instanceof Date ? v : new Date(v));

/**
 * The status line of an autosaving document: `<AutosaveIndicator status={$state} savedAt={$at} onRetry={save} />` or
 * `<AutosaveIndicator autosave={autosave(() => $doc, api.save)} />`.
 */
export function AutosaveIndicator(props: AutosaveIndicatorProps): Element {
  const a = props.autosave;
  const status = (): AutosaveStatus => (a ? a.status() : val(props.status) ?? "idle");
  const savedAt = (): Date | null => (a ? a.savedAt() : toDate(val(props.savedAt)));
  const err = (): unknown => (a ? a.error() : val(props.error));
  const retry = a ? a.retry : props.onRetry;
  const beat = secondBeat();
  const clock = (): Date => { beat.beat(); const n = props.now?.() ?? Date.now(); return n instanceof Date ? n : new Date(n); };
  const ago = (): string => {
    const d = savedAt();
    if (!d) return props.labels?.justNow ?? t`just now`;
    const now = clock();
    return now.getTime() - d.getTime() < 10_000 ? props.labels?.justNow ?? t`just now` : applyPipe("relative", d, now.getTime());
  };
  const text = (s: AutosaveStatus): string => {
    const L = props.labels;
    switch (s) {
      case "dirty": return L?.dirty ?? t`Unsaved changes`;
      case "saving": return L?.saving ?? t`Saving…`;
      case "saved": return L?.saved?.(ago(), savedAt()) ?? t`Saved · ${ago()}`;
      case "error": return L?.error?.(err()) ?? t`Couldn't save`;
      case "offline": return L?.offline ?? t`Offline · changes queued`;
      default: return L?.idle ?? "";
    }
  };
  const glyph = (s: AutosaveStatus): unknown => {
    if (s === "idle") return null;
    const own = props.icons?.[s];
    if (s === "saving" && own === undefined) return h(Spinner, { size: "sm", decorative: true, class: "m-autosave-spin" });
    if (s === "dirty" && own === undefined) return h("span", { class: "m-autosave-dot" });
    return ownIcon(own, s === "saved" ? checkIcon : s === "error" ? alertCircle : cloud, null);
  };
  const face = (s: AutosaveStatus): HTMLElement => h("span", { class: `m-autosave-face is-${s}` },
    h("span", { class: "m-autosave-icon", "aria-hidden": "true" }, glyph(s)),
    h("span", { class: () => cx("m-autosave-text", val(props.compact) && "m-sr-only"), title: () => (s === "error" && err() != null ? errorText(err()) : null) }, () => text(s)),
    s === "error" && retry ? h(Button, { class: "m-autosave-retry", size: "sm", variant: "link", onClick: () => retry() }, () => props.labels?.retry ?? t`Retry`) : null) as HTMLElement;

  let stage!: HTMLElement, current: HTMLElement | null = null;
  const said = signal("");
  const show = (s: AutosaveStatus, first: boolean): void => {
    const next = face(s), old = current;
    current = next;
    stage.append(next);
    const m = val(props.motion) ?? "fade";
    if (!old) return;
    if (first || still(m)) { old.remove(); return; }
    if (typeof m === "function") { old.remove(); m(next, s); return; }
    // a cross-fade: the new state comes in while the old one goes, in the same grid cell
    old.classList.add("is-leaving");
    play(next, [{ opacity: 0, transform: "translateY(3px)" }, { opacity: 1, transform: "none" }], { duration: 200, easing: "out", fill: "none" });
    void play(old, [{ opacity: 1 }, { opacity: 0 }], { duration: 140, easing: "in" }).finished.then(() => old.remove(), () => old.remove());
  };

  const root = h("span", {
    class: () => cx("m-autosave", `is-${status()}`, val(props.compact) && "is-compact", val(props.class)),
    title: () => (val(props.compact) ? text(status()) : null),
  },
  stage = h("span", { class: "m-autosave-stage" }) as HTMLElement,
  props.announce === false ? null : h(LiveStatus, { visible: false, text: said })) as HTMLElement;

  let first = true;
  effect(() => {
    const s = status();
    untrack(() => {
      show(s, first);
      if (!first && (s === "saved" || s === "error" || s === "offline")) said.set(s === "saved" ? props.labels?.saved?.(ago(), savedAt()) ?? t`Saved` : text(s));
      first = false;
    });
  });
  beat.watch(root);
  return root;
}
