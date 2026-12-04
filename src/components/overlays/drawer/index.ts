// Drawer (march/ui): a sheet from any edge — start / end (logical: mirrored in RTL), top, bottom. Drag to close,
// snap points, modal or non-modal. Reuses the Dialog frame (focus, Escape, stacking, aria) inside a Portal layer;
// every movement runs on the motion engine (transform only), the gesture only feeds it offsets. The sheet itself
// (sheet.ts: frame, drag, snap points, scrim, peek, keys, haptic) loads with the first Drawer: march/ui carries only this.
import { signal, effect, untrack, onCleanup, createRoot } from "../../../core/reactive.ts";
import type { PortalProps } from "../../../dom/portal.ts";
import type { DialogProps, DialogOptions } from "../../../ui/dialog.ts";
import { val, type MaybeFn } from "../../../ui/util.ts";
import type { Handler } from "../../../core/util.ts";
import type { HapticKind } from "../../../behaviors/haptic/index.ts";
import "./drawer.css";

/** Edge the drawer comes from. `start` / `end` follow the writing direction; `left` / `right` are aliases of them. */
export type DrawerPlacement = "start" | "end" | "top" | "bottom" | "left" | "right";

export interface DrawerProps extends Omit<DialogProps, "side" | "size" | "motion"> {
  /** Edge (read when it opens). Default "end". @tr Kenar (açılırken okunur). Varsayılan "end". */
  side?: MaybeFn<DrawerPlacement | undefined>;
  /** Width (start / end) or height (top / bottom): sm, md, lg, full. Ignored with snapPoints. @tr Genişlik (start / end) ya da yükseklik (top / bottom): sm, md, lg, full. snapPoints ile yok sayılır. */
  size?: MaybeFn<"sm" | "md" | "lg" | "full" | undefined>;
  /** false: no scrim, the page stays usable, focus is not trapped. Default true. @tr false: örtü yok, sayfa kullanılabilir kalır, odak hapsedilmez. Varsayılan true. */
  modal?: boolean | undefined;
  /** Drag the panel toward its edge to close it. Default true (needs `dismissable`). @tr Paneli kenarına doğru sürükleyince kapanır. Varsayılan true (`dismissable` gerekir). */
  dragToClose?: boolean | undefined;
  /** Resting sizes: fractions of the viewport (0.4) or pixels (320). The largest sets the panel size. @tr Durma boyutları: görüntü alanının kesri (0.4) ya da piksel (320). En büyüğü panelin boyutunu belirler. */
  snapPoints?: readonly number[] | undefined;
  /** Index into snapPoints (controlled). Default 0: it opens at the first listed point. @tr snapPoints içindeki sıra (denetimli). Varsayılan 0: listedeki ilk noktada açılır. */
  snap?: MaybeFn<number | undefined>;
  /** Called with the index of the snap point the panel settles at. @tr Panelin durduğu durma noktasının sırasıyla çağrılır. */
  onSnap?: Handler<[index: number]> | undefined;
  /** The grab handle (default true: on top / bottom sheets and with snap points). Dragging the head still works without it. @tr Tutma çubuğu (varsayılan true: üst / alt sayfalarda ve durma noktalarıyla). Onsuz da başlıktan sürüklenir. */
  handle?: boolean | undefined;
  /** Accessible name of the handle button of a sheet with snap points (default "Resize panel"). @tr Durma noktalı bir sayfanın tutma düğmesinin erişilebilir adı (varsayılan "Resize panel"). */
  handleLabel?: MaybeFn<string | undefined>;
  /** With snapPoints: the smallest point is a peek — the sheet is non-modal, the page stays usable and undimmed there; growing it dims the page, and a press on the dimmed page brings it back to the peek. @tr snapPoints ile: en küçük nokta bir göz atmadır — sayfa kipsizdir, orada sayfa kullanılabilir ve karartılmamış kalır; büyütünce sayfa kararır, karartılmış sayfaya basınca göz atmaya döner. */
  peek?: boolean | undefined;
  /** Haptic when a drag settles at another snap point: true (selection, default), false, or a kind (march/behaviors/haptic). @tr Sürükleme başka bir durma noktasına oturunca dokunsal geri bildirim: true (selection, varsayılan), false ya da bir tür (march/behaviors/haptic). */
  haptic?: boolean | HapticKind | undefined;
  /**
   * Movement: true (default), false (it appears and leaves at once), or your own timing
   * `{ duration, exit, easing }` (ms; easing: a motion engine easing such as "easeOutBack").
   * @tr Hareket: true (varsayılan), false (hemen görünür ve gider) ya da kendi zamanlaman `{ duration, exit, easing }` (ms; easing: "easeOutBack" gibi bir hareket motoru eğrisi).
   */
  motion?: boolean | { duration?: number | undefined; exit?: number | undefined; easing?: string | undefined } | undefined;
  /** Where it opens: the nearest <OverlayScope> (default), the whole page ("page") or a scope element. @tr Nerede açılır: en yakın <OverlayScope> (varsayılan), tüm sayfa ("page") ya da bir kapsam öğesi. */
  target?: PortalProps["target"];
}

/** @internal What a sheet hands its Drawer: animate out, come back. */
export interface Controls { exit(done: () => void): void; reopen(): void }
// the sheet module, once loaded (one for the page)
let part: typeof import("./sheet.ts") | null = null;

/**
 * A panel that slides in from an edge (side panels, bottom sheets), shown while `open` is true. It adds drag to close,
 * snap points and a non-modal mode to the Dialog frame, and animates out before it leaves the document.
 */
export function Drawer(props: DrawerProps): () => unknown {
  return drawer(props);
}

// `gone` runs when the panel has left the document (after its exit).
function drawer(props: DrawerProps, gone?: () => void): () => unknown {
  const shown = signal(false);
  const hide = (): void => { shown.set(false); gone?.(); };
  let ctl: Controls | null = null;
  const mod = signal(part);
  if (!part) void import("./sheet.ts").then((m) => { mod.set(part = m); });
  effect(() => {
    const open = !!val(props.open);
    untrack(() => {
      if (open) { if (shown.peek()) ctl?.reopen(); else shown.set(true); }
      else if (shown.peek()) { if (ctl) ctl.exit(() => { if (!val(props.open)) hide(); }); else hide(); }
    });
  });
  return () => { const m = mod(); return shown() && m ? untrack(() => m.sheet(props, (c) => { ctl = c; onCleanup(() => { if (ctl === c) ctl = null; }); })) : null; };
}

/** The Drawer options openDrawer() passes on (besides those of openDialog()). */
export type SheetOptions = Pick<DrawerProps, "modal" | "snapPoints" | "snap" | "onSnap" | "dragToClose" | "handle" | "handleLabel" | "peek" | "haptic">;

/**
 * @internal What openDrawer() and openDialog({ kind: "drawer" }) of the dialog module run: the same promise contract
 * on a <Drawer> (`scope`: the overlay scope it opens in, null for the page).
 */
export function openSheet(render: (close: (value?: unknown) => void) => unknown, opts: DialogOptions & SheetOptions, scope: HTMLElement | null): Promise<unknown> {
  return new Promise((resolve) => {
    createRoot((dispose) => {
      const open = signal(true);
      let done = false;
      const close = (v?: unknown): void => { if (done) return; done = true; open.set(false); resolve(v); };
      const view = drawer({
        ...opts, open, target: scope ?? "page", motion: opts.motion !== "none",
        onClose: () => close(opts.dismissValue), footer: opts.footer?.(close), get children() { return render(close); },
      } as DrawerProps, () => queueMicrotask(dispose));
      effect(() => { view(); });
    }, null);
  });
}
