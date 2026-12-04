// TrimMonitor (march/ui): the trim-mode view of a pro editor. Folder: src/components/video/trim-monitor/.
//   <TrimMonitor renderSide={(side, t, canvas) => draw(side, t, canvas)} aTime={out} bTime={inn} offset={n} bind:side={$side} onTrim={apply} />
// Two pictures side by side: the outgoing clip's last frame (A) and the incoming clip's first frame (B). Pick the edge
// to trim (click a picture, `[` A, `]` B, `\` both = roll), trim with the buttons or Ctrl/⌘ ←/→ (Shift: five frames).
// The editor applies the trim (`rippleTrim` / `roll` from march/video/pro/trim) and passes the new times and offset.
//
// Pseudocode:
//   READ prop renderSide, aTime, bTime, fps, offset, steps
//   STATE side, offset
//   WRITE side
//   ON key [ ] \ , Ctrl|Meta+Arrows
//   ON press (a picture picks its side)
//   LOCK IF readonly|disabled
//   OBSERVE size
//   COMPOSE IconButton, Toolbar, Chip
//   FORMAT time (SMPTE timecode)
//   EMIT Trim, SideChange
//   ANIMATE (play: nudge; slidingIndicator: the side highlight glides)
//   RESPECT reduced-motion / motion off
import "./trim-monitor.css";
import { signal, effect, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { cx, uid, val, type ClassProp, type Handler } from "../../../core/util.ts";
import { locked, keepFocus } from "../../../ui/behave.ts";
import { hasPart } from "../../../ui/parts.ts";
import { observeSize } from "../../../ui/observe.ts";
import { labelWithKey, isMod } from "../../../ui/key-label.ts";
import { model } from "../../../forms/util.ts";
import { still } from "../../../motion/engine/parts.ts";
import { play } from "../../../motion/play.ts";
import { slidingIndicator } from "../../../motion/engine/indicator.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { Chip } from "../../actions/chip/index.ts";
import { Toolbar } from "../../layout/stack/index.ts";
import { timecode } from "../../../video/pro/timecode.ts";
import tr from "./tr.ts";

messages("tr", tr);

export type TrimMonitorSide = "a" | "b" | "roll";
/** A replaced animation: gets the element and what happened. */
export type TrimMotionFn = (el: HTMLElement, opts: { kind: "nudge" | "side"; side: TrimMonitorSide; frames?: number | undefined }) => unknown;
/** The named animations: `false` turns one off, a function replaces it. */
export interface TrimMonitorMotion {
  nudge?: false | TrimMotionFn | undefined;
  side?: false | TrimMotionFn | undefined;
}

export interface TrimMonitorProps {
  /** Draws a side's frame (A: the outgoing clip at `aTime`, B: the incoming clip at `bTime`) into its canvas. @tr Bir tarafın karesini tuvaline çizer (A: `aTime`'daki çıkan klip, B: `bTime`'daki giren klip). */
  renderSide?: ((side: "a" | "b", time: number, canvas: HTMLCanvasElement) => void | Promise<void>) | undefined;
  /** Source time of the A side's last frame, seconds. @tr A tarafının son karesinin kaynak zamanı, saniye. */
  aTime?: number | undefined;
  /** Source time of the B side's first frame, seconds. @tr B tarafının ilk karesinin kaynak zamanı, saniye. */
  bTime?: number | undefined;
  /** Frames per second (default 25). @tr Saniyedeki kare (varsayılan 25). */
  fps?: number | undefined;
  /** Frames trimmed so far (shown signed); without it the monitor counts by itself. @tr Şimdiye dek kırpılan kare (işaretli gösterilir); verilmezse monitör kendisi sayar. */
  offset?: number | undefined;
  /** The edge being trimmed: "a", "b" (ripple) or "roll" (default); `bind:side`. @tr Kırpılan kenar: "a", "b" (ripple) ya da "roll" (varsayılan); `bind:side`. */
  side?: TrimMonitorSide | undefined;
  /** Trim buttons, in frames (default −5, −1, +1, +5). @tr Kırpma düğmeleri, kare (varsayılan −5, −1, +1, +5). */
  steps?: readonly number[] | undefined;
  /** Picture size: its aspect (default 1920 × 1080). @tr Resim boyutu: oranı (varsayılan 1920 × 1080). */
  width?: number | undefined;
  /** Picture height (default 1080). @tr Resim yüksekliği (varsayılan 1080). */
  height?: number | undefined;
  /** The timecode under each picture (default true). @tr Her resmin altındaki zaman kodu (varsayılan true). */
  timecode?: boolean | undefined;
  /** The trim offset under each picture (default true). @tr Her resmin altındaki kırpma farkı (varsayılan true). */
  offsets?: boolean | undefined;
  /** Trim buttons: true (default), false, or the rows to keep. @tr Kırpma düğmeleri: true (varsayılan), false ya da tutulacak satırlar. */
  buttons?: boolean | readonly TrimMonitorSide[] | undefined;
  /** The A / B captions on the pictures (default true). @tr Resimlerin üstündeki A / B yazıları (varsayılan true). */
  captions?: boolean | undefined;
  /** The ripple / roll chip (it toggles roll): true (default), false, or your own node. @tr Ripple / roll çipi (roll'u açar/kapar): true (varsayılan), false ya da kendi düğümün. */
  modeChip?: boolean | Node | undefined;
  /** Animations: `false` turns all off; `nudge` and `side` can each be off or replaced. @tr Animasyonlar: `false` hepsini kapatır; `nudge` ve `side` ayrı ayrı kapatılabilir ya da değiştirilebilir. */
  motion?: boolean | TrimMonitorMotion | undefined;
  /** No trims (the side can still be picked). @tr Kırpma yok (taraf yine seçilebilir). */
  readonly?: boolean | undefined;
  /** Fully disabled. @tr Tümüyle devre dışı. */
  disabled?: boolean | undefined;
  /**
   * Own texts: `trim`, `a`, `b`, `ripple`, `roll`, `offset`, `buttons`, `step(frames, side)`.
   * @tr Kendi metinlerin: `trim`, `a`, `b`, `ripple`, `roll`, `offset`, `buttons`, `step(frames, side)`.
   */
  labels?: {
    trim?: string; a?: string; b?: string; ripple?: string; roll?: string; offset?: string; buttons?: string;
    step?: ((frames: number, side: TrimMonitorSide) => string) | undefined;
  } | undefined;
  /** A trim: the side and frames (+ later, − earlier). Apply `rippleTrim` / `roll` from march/video/pro/trim. @tr Bir kırpma: taraf ve kare (+ ileri, − geri). march/video/pro/trim'deki `rippleTrim` / `roll` ile uygulayın. */
  onTrim?: Handler<[trim: { side: TrimMonitorSide; frames: number }]> | undefined;
  /** The edge in use changed (a, b or roll). @tr Kullanılan kenar değişti (a, b ya da roll). */
  onSideChange?: Handler<[side: TrimMonitorSide]> | undefined;
  /** Extra classes on the root element. @tr Kök öğeye eklenen ek sınıflar. */
  class?: ClassProp;
}

/** Signed frames: 3 → "+3", −2 → "−2", 0 → "0". */
export const signedFrames = (n: number): string => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "0");

/** Trim-mode view: `<TrimMonitor renderSide={draw} aTime={a} bTime={b} offset={n} onTrim={apply} />`. */
export function TrimMonitor(props: TrimMonitorProps): Element {
  const id = uid("m-tm");
  const L = (): NonNullable<TrimMonitorProps["labels"]> => props.labels ?? {};
  const fps = (): number => (props.fps && props.fps > 0 ? props.fps : 25);
  const ro = (): boolean => locked(props);
  const [side, writeSide] = model<TrimMonitorSide>(props, "roll", "side");
  let ripple: "a" | "b" = untrack(side) === "b" ? "b" : "a";
  const setSide = (s: TrimMonitorSide): void => {
    if (props.disabled || s === untrack(side)) return;
    if (s !== "roll") ripple = s;
    writeSide(s);
    props.onSideChange?.(s);
  };
  const off = signal(0);
  effect(() => { const o = props.offset; if (o !== undefined) untrack(() => off.set(o)); });
  const sideName = (s: TrimMonitorSide): string => (s === "a" ? L().a ?? t`Outgoing (A)` : s === "b" ? L().b ?? t`Incoming (B)` : L().roll ?? t`Roll`);

  // ------------------------------------------------------------------ motion
  const own = (name: keyof TrimMonitorMotion): false | TrimMotionFn | undefined => {
    if (still(props.motion)) return false;
    const m = props.motion;
    return m && typeof m === "object" ? m[name] : undefined;
  };

  // ------------------------------------------------------------------ pictures
  const W = (): number => props.width ?? 1920, H = (): number => props.height ?? 1080;
  const sizes = { a: signal(0), b: signal(0) };
  const canvases = { a: h("canvas", { class: "m-tm-canvas" }) as HTMLCanvasElement, b: h("canvas", { class: "m-tm-canvas" }) as HTMLCanvasElement };
  const pic = (s: "a" | "b"): HTMLElement => {
    const el = h("button", {
      type: "button", class: () => cx("m-tm-pic", `m-tm-pic-${s}`, (side() === s || side() === "roll") && "is-active"),
      style: () => ({ "--m-tm-ar": `${W()} / ${H()}` }), "aria-pressed": () => String(side() === s), "aria-label": () => sideName(s),
      "aria-keyshortcuts": s === "a" ? "[" : "]", disabled: () => !!props.disabled, onClick: () => setSide(s),
    }, canvases[s], props.captions === false ? null : h("span", { class: "m-tm-caption", "aria-hidden": "true" }, () => sideName(s))) as HTMLElement;
    observeSize(el, ({ width, height }) => {
      const c = canvases[s], dpr = Math.min(globalThis.devicePixelRatio || 1, 2);
      c.width = Math.max(1, Math.min(W(), Math.round(width * dpr)));
      c.height = Math.max(1, Math.min(H(), Math.round(height * dpr)));
      sizes[s].set(width * 10000 + height);
    });
    return el;
  };
  const draw = (s: "a" | "b", time: number): void => {
    try { const r = props.renderSide?.(s, time, canvases[s]); if (r && typeof r.catch === "function") r.catch((e) => globalThis.console?.error?.(e)); }
    catch (e) { globalThis.console?.error?.(e); }
  };
  effect(() => { const tA = props.aTime ?? 0; sizes.a(); untrack(() => draw("a", tA)); });
  effect(() => { const tB = props.bTime ?? 0; sizes.b(); untrack(() => draw("b", tB)); });
  const picA = pic("a"), picB = pic("b");
  const hl = h("span", { class: "m-tm-hl", "aria-hidden": "true" }) as HTMLElement;
  const pics = h("div", { class: "m-tm-pics", dir: "ltr" }, picA, picB, hl) as HTMLElement;
  const glide = slidingIndicator(hl, pics, { sizeVar: "--m-tm-hl-w", duration: 360, motion: () => own("side") === undefined });
  const target = (s: TrimMonitorSide): HTMLElement => (s === "a" ? picA : s === "b" ? picB : pics);
  let placed = false;
  effect(() => {
    const s = side();
    untrack(() => {
      if (!pics.isConnected) { queueMicrotask(() => { glide.moveTo(target(untrack(side)), true); placed = true; }); return; }
      const fn = own("side"), first = !placed;
      glide.moveTo(target(s), first || typeof fn === "function");
      placed = true;
      if (!first && typeof fn === "function") fn(hl, { kind: "side", side: s });
    });
  });
  observeSize(pics, () => { glide.reset(); glide.moveTo(target(untrack(side)), true); });

  // ------------------------------------------------------------------ trims
  const nudge = (s: TrimMonitorSide, frames: number): void => {
    const fn = own("nudge");
    if (fn === false) return;
    for (const el of s === "roll" ? [picA, picB] : [target(s)]) {
      if (typeof fn === "function") fn(el, { kind: "nudge", side: s, frames });
      else play(el, { transform: ["translateX(0)", `translateX(${Math.sign(frames) * Math.min(8, 3 + Math.abs(frames))}px)`, "translateX(0)"] }, { duration: 240, easing: "out" });
    }
  };
  const trim = (s: TrimMonitorSide, frames: number): void => {
    if (ro() || !frames) return;
    setSide(s);
    if (props.offset === undefined) off.set(off.peek() + frames);
    props.onTrim?.({ side: s, frames });
    nudge(s, frames);
  };
  const steps = (): readonly number[] => props.steps ?? [-5, -1, 1, 5];
  const stepLabel = (n: number, s: TrimMonitorSide): string => L().step?.(n, s) ?? t`Trim ${sideName(s)} by ${signedFrames(n)} frames`;
  const row = (s: TrimMonitorSide): unknown => (!hasPart(props.buttons, s) ? null : h(Toolbar, { class: cx("m-tm-steps", `m-tm-steps-${s}`), label: () => `${L().buttons ?? t`Trim`}: ${sideName(s)}` },
    () => steps().map((n) => h(IconButton, {
      class: "m-tm-step", size: "sm", inverse: true, label: () => stepLabel(n, s), title: () => labelWithKey(stepLabel(n, s), Math.abs(n) === 1 ? `Mod+${n < 0 ? "ArrowLeft" : "ArrowRight"}` : Math.abs(n) === 5 ? `Mod+Shift+${n < 0 ? "ArrowLeft" : "ArrowRight"}` : null),
      onMouseDown: keepFocus, disabled: ro, onClick: () => trim(s, n),
    }, h("span", { class: "m-tm-step-n" }, signedFrames(n))))));
  const info = (s: "a" | "b"): Element => h("div", { class: cx("m-tm-info", `m-tm-info-${s}`) },
    props.timecode === false ? null : h("span", { class: "m-tm-tc" }, () => timecode((s === "a" ? props.aTime : props.bTime) ?? 0, fps())),
    props.offsets === false ? null : h("span", { class: () => cx("m-tm-off", (side() === s || side() === "roll") && "is-active"), "aria-live": () => (side() === s ? "polite" : null) },
      h("span", { class: "m-tm-off-k" }, () => L().offset ?? t`Offset`), () => signedFrames(off())),
    row(s));

  const chip = props.modeChip === false ? null : props.modeChip && props.modeChip !== true ? props.modeChip
    : h(Chip, { size: "sm", class: "m-tm-mode", selected: () => side() === "roll", onClick: () => setSide(untrack(side) === "roll" ? ripple : "roll") },
      () => (side() === "roll" ? L().roll ?? t`Roll` : `${L().ripple ?? t`Ripple`} ${side() === "a" ? "A" : "B"}`));

  const onKeyDown = (e: KeyboardEvent): void => {
    if (e.defaultPrevented || props.disabled) return;
    const mod = isMod(e);
    if (mod && (e.key === "ArrowLeft" || e.key === "ArrowRight")) { e.preventDefault(); trim(untrack(side), (e.key === "ArrowLeft" ? -1 : 1) * (e.shiftKey ? 5 : 1)); return; }
    if (mod || e.altKey) return;
    const s: TrimMonitorSide | null = e.key === "[" ? "a" : e.key === "]" ? "b" : e.key === "\\" ? "roll" : null;
    if (s) { e.preventDefault(); setSide(s); }
  };

  return h("div", {
    class: () => cx("m-tm", `is-${side()}`, ro() && "is-readonly", props.disabled && "is-disabled", val(props.class)), id, role: "group", tabindex: "0",
    "aria-label": () => L().trim ?? t`Trim`, "aria-keyshortcuts": "[ ] \\ Control+ArrowLeft Control+ArrowRight", onKeyDown,
  },
  chip && h("div", { class: "m-tm-head" }, chip),
  pics,
  h("div", { class: "m-tm-infos" }, info("a"), info("b")),
  hasPart(props.buttons, "roll") && h("div", { class: "m-tm-roll" }, row("roll"))) as HTMLElement;
}
