// Drawer's sheet (loaded with the first Drawer; march/ui carries only the component that opens it): the Dialog frame in a
// Portal layer from an edge, the drag (the swipe behavior: drag to close, snap points with fling and rubber band), the
// scrim that follows the sheet, a peek point that leaves the page usable, the handle's keys and a haptic at a new snap
// point. Every movement runs on the motion engine (transform and opacity only); the gesture only feeds it offsets.
import { signal, effect, untrack, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { Portal } from "../../../dom/portal.ts";
import { t } from "../../../core/i18n.ts";
import { frame } from "../../../ui/dialog.ts";
import { val, cx, clamp } from "../../../ui/util.ts";
import { play } from "../../../motion/play.ts";
import { setStyle } from "../../../motion/env.ts";
import { isRtl } from "../../../core/util.ts";
import { swipeable, rubberBand, fling, nearest, type SwipePoint } from "../../../behaviors/swipe/index.ts";
import { haptic, hapticOf } from "../../../behaviors/haptic/index.ts";
import type { DrawerPlacement, DrawerProps, Controls } from "./index.ts";

type Edge = "start" | "end" | "top" | "bottom";
const edgeOf = (s: DrawerPlacement | undefined): Edge => (s === "left" ? "start" : s === "right" || !s ? "end" : s);
const SETTLE = 300, EXIT = 220;
const INTERACTIVE = "button, a, input, select, textarea, label, [contenteditable], [role=slider]";

/** The sheet of an open Drawer (`register` receives its exit / reopen controls). */
export function sheet(props: DrawerProps, register: (c: Controls) => void): unknown {
  const edge = edgeOf(val(props.side));
  const axis = edge === "start" || edge === "end" ? "x" : "y";
  const peek = !!props.peek && !!props.snapPoints && props.snapPoints.length > 1;
  const modal = props.modal !== false && !peek;
  const mo = props.motion;
  const own = typeof mo === "object" ? mo : null;
  const settleMs = mo === false ? 0 : own?.duration ?? SETTLE, exitMs = mo === false ? 0 : own?.exit ?? EXIT, ease = own?.easing ?? "easeOutCubic";
  const snaps = props.snapPoints?.length ? [...props.snapPoints] : null;
  const dismissable = (): boolean => val(props.dismissable) !== false;
  const canClose = (): boolean => dismissable() && props.dragToClose !== false;
  const win = globalThis as unknown as Window;
  // the room the sheet opens in: its layer (the window, or an <OverlayScope> box such as a preview), else the window
  let layer: HTMLElement | null = null;
  const vp = (): number => {
    const r = layer?.isConnected ? layer.getBoundingClientRect() : null;
    return (r && (axis === "x" ? r.width : r.height)) || (axis === "x" ? win.innerWidth : win.innerHeight) || 0;
  };
  const px = (p: number): number => (p <= 1 ? p * vp() : p);
  // the content's own size along the axis (head, handle and the whole body): a sheet never grows past it, and snap
  // points above it are cut down to it (Infinity until the panel is in the page, or across the axis)
  let natural = Infinity;
  const snapPx = (i: number): number => Math.min(px(snaps![i]!), natural);
  // snap indexes from the smallest to the largest size
  const order = snaps ? snaps.map((_, i) => i).sort((a, b) => px(snaps[a]!) - px(snaps[b]!)) : [];
  const largest = (): number => (snaps ? order[order.length - 1]! : 0);
  const smallest = (): number => (snaps ? order[0]! : 0);
  const first = untrack(() => val(props.snap));
  const idx = signal(snaps && first != null && snaps[first] != null ? first : 0);

  // keyboard on the handle: the arrow pointing away from the edge grows the sheet, the other shrinks it; Home / End
  // go to the smallest / largest point (Enter / Space cycle, as a click)
  const stepKey = (e: KeyboardEvent): void => {
    const grow = axis === "y" ? (edge === "bottom" ? "ArrowUp" : "ArrowDown") : sign() > 0 ? "ArrowLeft" : "ArrowRight";
    const shrink = ({ ArrowUp: "ArrowDown", ArrowDown: "ArrowUp", ArrowLeft: "ArrowRight", ArrowRight: "ArrowLeft" } as Record<string, string>)[grow];
    const i = order.indexOf(idx.peek()), n = order.length;
    const to = e.key === grow ? Math.min(n - 1, i + 1) : e.key === shrink ? Math.max(0, i - 1) : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : -1;
    if (to < 0) return;
    e.preventDefault();
    choose(order[to]!);
  };
  const handle = props.handle !== false && (axis === "y" || snaps) && (snaps
    ? h("button", { type: "button", class: "m-sheet-handle", "aria-label": () => val(props.handleLabel) ?? t`Resize panel`, "aria-keyshortcuts": axis === "y" ? "ArrowUp ArrowDown Home End" : "ArrowLeft ArrowRight Home End", onKeyDown: stepKey, onClick: () => { const i = order.indexOf(idx.peek()); choose(order[(i + 1) % order.length]!); } })
    : h("div", { class: "m-sheet-handle", "aria-hidden": "true" })) as HTMLElement | false;

  const root = frame({
    kind: "drawer", modal, title: props.title === undefined ? undefined : () => val(props.title),
    dismissable, label: props.label, footer: props.footer, children: props.children,
    closeButton: props.closeButton, closeLabel: () => val(props.closeLabel),
    class: cx("m-sheet", `m-sheet-${edge}`, !snaps && `m-sheet-${val(props.size) ?? "md"}`, snaps && "m-sheet-snap", props.class),
    onClose: () => props.onClose?.(),
  });
  root.classList.add("m-sheet-at", `m-sheet-at-${edge}`);
  layer = root;
  // the scrim is its own element, so its opacity can follow the sheet (it lets presses through to the overlay, which
  // closes; on a peek sheet a press on the dimmed page brings it back to the peek)
  const scrim = (modal || peek) && h("div", { class: "m-sheet-scrim", "aria-hidden": "true", onClick: () => { if (peek) choose(smallest()); } }) as HTMLElement | false;
  const panel = root.firstElementChild as HTMLElement;
  if (scrim) { root.classList.add("m-sheet-dim"); setStyle(scrim, { opacity: "0" }); root.prepend(scrim); }
  const body = panel.querySelector<HTMLElement>(".m-dialog-body");
  if (handle) { if (edge === "top") panel.append(handle); else panel.prepend(handle); }
  const fit = (): void => {
    if (axis === "y" && body) { setStyle(panel, { "--m-sheet-size": null, "--m-sheet-off": null }); const n = panel.offsetHeight - body.clientHeight + body.scrollHeight; natural = n > 0 ? n : Infinity; }
    if (snaps) setStyle(panel, { "--m-sheet-size": `${Math.ceil(snapPx(largest()))}px` });
  };

  // offset: distance from the open position toward the edge (0 = fully open, size = hidden)
  let cur = 0, size = 0, from0 = 0;
  let run: { cancel(): void; finished: Promise<void> } | null = null, fade: { cancel(): void } | null = null;
  const rtl = (): boolean => isRtl(panel);
  const sign = (): number => (edge === "top" ? -1 : edge === "bottom" ? 1 : (edge === "end") !== rtl() ? 1 : -1);
  const tr = (o: number): string => (axis === "x" ? `translate3d(${sign() * o}px, 0, 0)` : `translate3d(0, ${sign() * o}px, 0)`);
  const measure = (): number => { const r = panel.getBoundingClientRect(); return (axis === "x" ? r.width : r.height) || vp(); };
  const rest = (i = idx.peek()): number => (snaps ? Math.max(0, size - snapPx(i)) : 0);
  // the part pushed past the edge at a smaller snap point is padding: the body fits the visible part and scrolls to its
  // end (past the smallest point, closing, it stays put and slides away whole)
  const reveal = (o: number): void => { if (snaps) setStyle(panel, { "--m-sheet-off": `${Math.round(Math.min(Math.max(0, o), rest(smallest())))}px` }); };
  // how dark the scrim is at offset `o`: full from the largest point down to the smallest (the peek: none), fading out
  // toward closed (toward the peek on a peek sheet)
  const dim = (o: number): number => {
    if (!size) return 1;
    const lo = peek ? rest(largest()) : snaps ? rest(smallest()) : 0, hi = peek ? rest(smallest()) : size;
    return hi - lo <= 0 ? 1 : clamp((hi - o) / (hi - lo), 0, 1);
  };
  let dimRun: { cancel(): void } | null = null;
  const shade = (o: number): void => {
    if (!scrim) return;
    const d = dim(o);
    setStyle(scrim, { opacity: String(d) });
    root.classList.toggle("is-dimmed", d > 0.02);
  };
  const to = (o: number, duration = settleMs): Promise<void> => {
    run?.cancel(); dimRun?.cancel();
    const from = cur;
    cur = o;
    setStyle(panel, { transform: o ? tr(o) : null });
    shade(o);
    // motion off: the panel is simply there (or gone)
    if (duration <= 0) { run = null; reveal(o); touchPolicy(); return Promise.resolve(); }
    // growing: the body takes the room at once (it slides in filled); shrinking: once the sheet has settled
    if (o <= from) reveal(o);
    if (scrim) dimRun = play(scrim, [{ opacity: dim(from) }, { opacity: dim(o) }], { duration, easing: ease, fill: "none" });
    const r = play(panel, [{ transform: tr(from) }, { transform: tr(o) }], { duration, easing: ease, fill: "none" });
    run = r;
    touchPolicy();
    if (o > from) void r.finished.then(() => { if (run === r) reveal(o); });
    return r.finished;
  };
  const choose = (i: number): void => { if (i !== idx.peek()) { idx.set(i); props.onSnap?.(i); } void to(rest(i)); };

  // touch: the body scrolls natively unless the gesture belongs to the sheet (content at its edge, or sheet still growable)
  const touchPolicy = (): void => {
    if (!body) return;
    if (axis === "x") { setStyle(body, { touchAction: "pan-y" }); return; }
    const atEdge = edge === "bottom" ? body.scrollTop <= 0 : body.scrollTop + body.clientHeight >= body.scrollHeight - 1;
    setStyle(body, { touchAction: !atEdge ? "pan-x pan-y" : cur > rest(largest()) + 1 ? "none" : edge === "bottom" ? "pan-x pan-down" : "pan-x pan-up" });
  };
  const bodyLets = (delta: number): boolean => {
    if (!body || axis === "x") return true;
    const atStart = body.scrollTop <= 0, atEnd = body.scrollTop + body.clientHeight >= body.scrollHeight - 1;
    // toward the edge: only when the content cannot scroll that way; away from it: only while the sheet can still grow
    if (delta > 0) return edge === "bottom" ? atStart : atEnd;
    return cur > rest(largest()) + 1;
  };

  // drag: the swipe behavior along the axis (touch, pen, mouse); release picks the nearest resting point, projected by
  // the release velocity (fling)
  let fromBody = false, d0 = 0;
  const along = (p: SwipePoint): number => (axis === "x" ? p.dx : p.dy) * sign();
  swipeable(panel, {
    axis, ignore: ":not(*)",
    onPress: (e) => {
      if (!canClose() && !snaps) return false;
      const el = e.target as Element;
      if (el !== handle && el.closest?.(INTERACTIVE)) return false;
      fromBody = !!body?.contains(el);
      return true;
    },
    accept: (p) => !fromBody || bodyLets((axis === "x" ? p.dx : p.dy) * sign()),
    onStart: (p) => { run?.cancel(); dimRun?.cancel(); from0 = cur; d0 = along(p); panel.classList.add("is-dragging"); },
    onMove: (p) => {
      const raw = from0 + (along(p) - d0);
      const lo = rest(largest()), hi = canClose() ? size : rest(smallest());
      cur = raw < lo ? lo - rubberBand(lo - raw) : raw > hi ? hi + rubberBand(raw - hi) : raw;
      setStyle(panel, { transform: tr(cur) });
      // the scrim follows the finger
      shade(cur);
      if (cur < from0) reveal(cur);
    },
    onEnd: (p) => {
      panel.classList.remove("is-dragging");
      const projected = fling(cur, (axis === "x" ? p.vx : p.vy) * sign());
      const spots: [number, number][] = snaps ? order.map((i) => [rest(i), i]) : [[0, 0]];
      if (canClose()) spots.push([size, -1]);
      const at = nearest(spots.map((x) => x[0]), projected);
      const [o, i] = spots.find((x) => x[0] === at) as [number, number];
      if (i < 0) {
        void to(size, exitMs);
        props.onClose?.();
        // a parent that keeps it open gets it back
        queueMicrotask(() => { if (val(props.open)) void to(rest()); });
      } else if (snaps) {
        if (i !== idx.peek()) { const k = hapticOf(props.haptic, "selection"); if (k) haptic(k); }
        choose(i);
      } else void to(o);
    },
  });
  body?.addEventListener("scroll", touchPolicy, { passive: true });
  const onResize = (): void => {
    fit();
    size = measure(); cur = rest(); setStyle(panel, { transform: cur ? tr(cur) : null }); reveal(cur);
  };
  win.addEventListener?.("resize", onResize);
  onCleanup(() => { run?.cancel(); fade?.cancel(); win.removeEventListener?.("resize", onResize); });

  // controlled snap
  if (snaps) effect(() => { const i = val(props.snap); if (i != null && snaps[i] != null && i !== untrack(idx)) untrack(() => { idx.set(i); void to(rest(i)); }); });

  // enter: from the edge to the resting offset (the motion engine skips it with reduced motion)
  queueMicrotask(() => { if (!panel.isConnected) return; fit(); size = measure(); cur = size; reveal(rest()); void to(rest()); });

  register({
    exit(done) {
      fade?.cancel();
      if (modal && exitMs > 0) fade = play(root, [{ opacity: 1 }, { opacity: 0 }], { duration: exitMs, fill: "forwards" });
      if (!size) size = measure();
      void to(size, exitMs).then(done);
    },
    reopen() { fade?.cancel(); fade = null; setStyle(root, { opacity: null }); void to(rest()); },
  });
  return h(Portal, { layer: modal ? "drawer" : "popover", ...(props.target ? { target: props.target } : null), children: root });
}
