// Shared parts of the editor's dialogs: the modal frame (Dialog with Enter = OK, Esc = Cancel, the editor's motion
// preference), the live-preview transaction (doc.begin → cancel / commit: a preview never leaves a history step),
// labelled rows of March form controls, units, colors, file download and image encoding.
import "./dialogs.css";
import { signal, effect, untrack, type Signal } from "../../../../core/reactive.ts";
import { h, lazyChildren } from "../../../../dom/h.ts";
import { t, messages } from "../../../../core/i18n.ts";
import { openDialog } from "../../../overlays/dialog/index.ts";
import { Button } from "../../../actions/button/index.ts";
import { Field } from "../../../../forms/field.ts";
import { NumberInput } from "../../../forms/number-input/index.ts";
import { Select } from "../../../forms/select/index.ts";
import { Segmented } from "../../../forms/segmented/index.ts";
import { Checkbox } from "../../../forms/checkbox/index.ts";
import { Slider } from "../../../forms/slider/index.ts";
import { TextInput } from "../../../forms/text-input/index.ts";
import { ColorInput } from "../../../forms/color-input/index.ts";
import { SectionLabel } from "../../../typography/section-label/index.ts";
import { BLEND_MODES, BLEND_LABELS, renderRegionBytes, type ImageDocument, type RGBA, type Rect, type BlendMode } from "../../../../image/doc/index.ts";
import type { Editor } from "../editor.ts";
import tr from "./tr-dialogs.ts";

messages("tr", tr);

export type Size = "sm" | "md" | "lg" | "full";

export interface DialogSpec<T> {
  title: string;
  size?: Size | undefined;
  class?: string | undefined;
  /** The content; `ok()` runs the OK action (Enter does too). */
  body: (ok: () => void, close: (v?: T) => void) => unknown;
  /** OK button text (default "OK"); false: none. */
  ok?: string | false | undefined;
  cancel?: string | false | undefined;
  /** More footer buttons (left of Cancel). */
  extra?: ((close: (v?: T) => void) => unknown[]) | undefined;
  /** Runs on OK: its value resolves the dialog; false keeps it open. */
  onOk?: (() => T | false | undefined | Promise<T | false | undefined>) | undefined;
  /** Runs when the dialog closes without OK (Cancel, Escape, the scrim, ×). */
  onCancel?: (() => void) | undefined;
  role?: string | undefined;
  okDisabled?: (() => boolean) | undefined;
}

const NO_ENTER = "textarea,button,a,select,[role=combobox],[role=listbox],[role=option],[role=menuitem],[role=tab],[contenteditable=true],[data-no-enter]";

/** The editor's dialog frame: Enter = OK, Esc = Cancel, focus trap from Dialog, motion from ed.prefs.motion. */
export function dialog<T = true>(ed: Editor, s: DialogSpec<T>): Promise<T | undefined> {
  let done = false;
  const busy = signal(false);
  return openDialog<{ v: T | undefined } | undefined>((close) => {
    const ok = async (): Promise<void> => {
      if (untrack(busy) || s.okDisabled?.()) return;
      busy.set(true);
      try {
        const r = s.onOk ? await s.onOk() : (true as unknown as T);
        if (r === false) return;
        done = true;
        close({ v: r as T | undefined });
      } finally { busy.set(false); }
    };
    return h("div", {
      class: `m-pe-dlg ${s.class ?? ""}`,
      onKeyDown: (e: KeyboardEvent) => {
        if (e.key !== "Enter" || e.defaultPrevented || e.isComposing || e.shiftKey || e.altKey) return;
        if ((e.target as HTMLElement).closest?.(NO_ENTER)) return;
        e.preventDefault();
        void ok();
      },
    }, s.body(() => void ok(), (v) => { done = true; close({ v }); }));
  }, {
    title: s.title, size: s.size ?? "md", class: `m-pe-dialog m-pe-ui-${untrack(ed.prefs).uiColor}`, role: s.role,
    motion: untrack(ed.prefs).motion ? "scale" : "none", dismissValue: undefined,
    footer: (close) => [
      ...(s.extra?.((v) => { done = true; close({ v }); }) ?? []),
      h("span", { class: "m-pe-dlg-spacer" }),
      s.cancel === false ? null : h(Button, { variant: "secondary", size: "sm", "data-cancel": "", onClick: () => close(undefined) }, s.cancel ?? t`Cancel`),
      s.ok === false ? null : h(Button, {
        variant: "primary", size: "sm", "data-ok": "", loading: () => busy(), disabled: () => !!s.okDisabled?.(),
        onClick: (e: MouseEvent) => {
          // the OK button runs the same action as Enter, found through the dialog's content
          const host = (e.currentTarget as HTMLElement).closest(".m-dialog")?.querySelector<HTMLElement>(".m-pe-dlg");
          host?.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
        },
      }, s.ok ?? t`OK`),
    ],
  }).then((r) => {
    if (!done || !r) { s.onCancel?.(); return undefined; }
    return r.v;
  });
}

/** Ask with three answers (Save / Don't save / Cancel …): resolves the chosen value, or undefined (Esc). */
export function choose<T extends string>(ed: Editor, title: string, message: string, answers: { value: T; label: string; variant?: "primary" | "secondary" | "danger" }[]): Promise<T | undefined> {
  return dialog<T>(ed, {
    title, size: "sm", role: "alertdialog", ok: false, cancel: false,
    body: () => h("p", { class: "m-pe-dlg-msg" }, message),
    extra: (close) => answers.map((a, i) => h(Button, { variant: a.variant ?? "secondary", size: "sm", "data-autofocus": i === answers.length - 1 ? "" : null, onClick: () => close(a.value) }, a.label)),
  });
}

/** A live preview transaction on a document: every run starts from the original; OK keeps one step, Cancel none. */
export interface Preview { run(): void; stop(): void; commit(): void; readonly open: boolean }
export function preview(doc: ImageDocument, label: string, apply: () => void): Preview {
  let open = false;
  const start = (): void => {
    if (open) doc.cancel();
    doc.begin(label);
    open = true;
    try { apply(); } catch (e) { doc.cancel(); open = false; throw e; }
    doc.invalidate(null, true, true);
  };
  return {
    get open() { return open; },
    run: start,
    stop() { if (open) { open = false; doc.cancel(); } },
    commit() { start(); open = false; doc.commit(label); },
  };
}

/**
 * Wire a preview to a dialog: re-run it whenever `deps` change while `on()` is true (inside the dialog's owner).
 * Returns the onOk / onCancel pair for dialog().
 */
export function livePreview(p: Preview, on: () => boolean, deps: () => unknown): { onOk: () => true; onCancel: () => void } {
  effect(() => { deps(); if (on()) untrack(() => p.run()); else untrack(() => p.stop()); });
  return { onOk: () => { p.commit(); return true; }, onCancel: () => p.stop() };
}

// ——— rows of controls ———

/** A labelled row: the label beside one control (the control gets the Field's id). */
export const row = (label: string, control: () => unknown, extra?: unknown): unknown =>
  h("div", { class: "m-pe-dlg-row" }, h(Field, { label, inline: true, compact: true, class: "m-pe-dlg-field" }, lazyChildren(control)), extra ?? null);

export const section = (label: string, ...kids: unknown[]): unknown => h("div", { class: "m-pe-dlg-section" }, h(SectionLabel, { label }), ...kids);
export const grid = (...kids: unknown[]): unknown => h("div", { class: "m-pe-dlg-grid" }, ...kids);
export const cols = (...kids: unknown[]): unknown => h("div", { class: "m-pe-dlg-cols" }, ...kids);

export interface NumOpts { min?: number | undefined; max?: number | undefined; step?: number | undefined; decimals?: number | undefined; suffix?: string | undefined; label?: string | undefined; disabled?: (() => boolean) | undefined }
export const num = (v: Signal<number>, o: NumOpts = {}): unknown => h(NumberInput, {
  size: "sm", class: "m-pe-dlg-num", min: o.min, max: o.max, step: o.step ?? 1, decimals: o.decimals, suffix: o.suffix, "aria-label": o.label,
  get disabled() { return o.disabled?.() ?? false; },
  get value() { return v(); }, setValue: (x: number | null) => { if (x != null && Number.isFinite(x)) v.set(x); },
});
export const numRow = (label: string, v: Signal<number>, o: NumOpts = {}, extra?: unknown): unknown => row(label, () => num(v, o), extra);

export interface Opt<T> { value: T; label: string }
export const pick = <T>(v: Signal<T>, options: readonly Opt<T>[] | (() => readonly Opt<T>[]), label?: string): unknown => h(Select, {
  size: "sm", placeholder: false, "aria-label": label, options: typeof options === "function" ? options : [...options],
  get value() { return v(); }, setValue: (x: T) => v.set(x),
});
export const pickRow = <T>(label: string, v: Signal<T>, options: readonly Opt<T>[] | (() => readonly Opt<T>[])): unknown => row(label, () => pick(v, options));
export const seg = <T>(v: Signal<T>, options: readonly (Opt<T> & { icon?: unknown; title?: string })[], label: string): unknown => h(Segmented, {
  size: "sm", "aria-label": label, options: [...options], get value() { return v(); }, setValue: (x: T) => v.set(x),
});
export const check = (v: Signal<boolean>, label: string, disabled?: () => boolean): unknown => h(Checkbox, {
  label, get disabled() { return disabled?.() ?? false; }, get value() { return v(); }, setValue: (x: boolean | null) => v.set(!!x),
});
export const slider = (v: Signal<number>, o: { min: number; max: number; step?: number; label: string; suffix?: string }): unknown => h("div", { class: "m-pe-dlg-slide" },
  h(Slider, { "aria-label": o.label, min: o.min, max: o.max, step: o.step ?? 1, get value() { return v(); }, setValue: (x: number) => v.set(x) }),
  num(v, { min: o.min, max: o.max, step: o.step, suffix: o.suffix, label: o.label }));
export const sliderRow = (label: string, v: Signal<number>, o: { min: number; max: number; step?: number; suffix?: string }): unknown => row(label, () => slider(v, { ...o, label }));
export const text = (v: Signal<string>, label?: string, placeholder?: string): unknown => h(TextInput, { size: "sm", "aria-label": label, placeholder, get value() { return v(); }, setValue: (x: string) => v.set(x) });
export const textRow = (label: string, v: Signal<string>, placeholder?: string): unknown => row(label, () => text(v, undefined, placeholder));

// ——— colors ———
export const hex = (c: RGBA | readonly number[]): string => `#${[c[0]!, c[1]!, c[2]!].map((v) => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, "0")).join("")}`;
export const fromHex = (s: string, a = 1): RGBA => {
  let x = s.trim().replace("#", "");
  if (x.length === 3) x = [...x].map((c) => c + c).join("");
  const n = parseInt(x.slice(0, 6), 16);
  return Number.isNaN(n) ? [0, 0, 0, a] : [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, a];
};
export const color = (v: Signal<RGBA>, label: string): unknown => h(ColorInput, { size: "sm", swatchLabel: label, get value() { return hex(v()); }, setValue: (x: string) => v.set(fromHex(x, v.peek()[3])) });
export const colorRow = (label: string, v: Signal<RGBA>): unknown => row(label, () => color(v, label));

export const blendOptions = (): Opt<BlendMode>[] => BLEND_MODES.map((m) => ({ value: m, label: t(BLEND_LABELS[m]) }));

// ——— units ———
export type Unit = "px" | "in" | "cm" | "mm" | "pt" | "pc" | "%";
export const UNITS: Unit[] = ["px", "in", "cm", "mm", "pt", "pc", "%"];
export const unitOptions = (withPercent = false): Opt<Unit>[] => UNITS.filter((u) => withPercent || u !== "%").map((u) => ({ value: u, label: unitLabel(u) }));
export function unitLabel(u: Unit): string {
  return { px: t`Pixels`, in: t`Inches`, cm: t`Centimeters`, mm: t`Millimeters`, pt: t`Points`, pc: t`Picas`, "%": t`Percent` }[u];
}
const PER_INCH: Record<Exclude<Unit, "px" | "%">, number> = { in: 1, cm: 2.54, mm: 25.4, pt: 72, pc: 6 };
/** A length in `unit` → pixels (dpi for physical units, `base` px for percent). */
export function toPx(v: number, unit: Unit, dpi: number, base = 0): number {
  if (unit === "px") return v;
  if (unit === "%") return (v / 100) * base;
  return (v / PER_INCH[unit]) * dpi;
}
export function fromPx(px: number, unit: Unit, dpi: number, base = 0): number {
  if (unit === "px") return px;
  if (unit === "%") return base ? (px / base) * 100 : 100;
  return (px / dpi) * PER_INCH[unit];
}
export const unitDecimals = (u: Unit): number => (u === "px" ? 0 : u === "%" ? 1 : u === "pt" || u === "pc" ? 1 : 3);
export const round = (v: number, d: number): number => { const k = 10 ** d; return Math.round(v * k) / k; };

/**
 * A length field in units: a number and a unit select over a pixel signal (the source of truth stays in pixels).
 * `base` is the pixel size of 100 % for percent.
 */
export function lengthRow(label: string, px: Signal<number>, unit: Signal<Unit>, dpi: () => number, o: { base?: () => number; min?: number; percent?: boolean; disabled?: () => boolean } = {}): unknown {
  const base = (): number => o.base?.() ?? 0;
  return row(label, () => h(NumberInput, {
    size: "sm", class: "m-pe-dlg-num", min: 0, step: 1, decimals: 3,
    get disabled() { return o.disabled?.() ?? false; },
    get value() { const u = unit(); return round(fromPx(px(), u, dpi(), base()), unitDecimals(u)); },
    setValue: (x: number | null) => { if (x != null && Number.isFinite(x)) px.set(Math.max(o.min ?? 0, toPx(x, untrack(unit), untrack(dpi), untrack(base)))); },
  }), pick(unit, unitOptions(o.percent), t`${label} unit`));
}

// ——— storage ———
export function stored<T>(key: string, def: T): T {
  try { const raw = globalThis.localStorage?.getItem(key); return raw ? (JSON.parse(raw) as T) : def; } catch { return def; }
}
export function store(key: string, v: unknown): void {
  try { globalThis.localStorage?.setItem(key, JSON.stringify(v)); } catch { /* private mode or full */ }
}

// ——— files ———
/** Hand a file to the user: a Blob URL on a hidden link Button with `download`. */
export function download(blob: Blob, name: string): void {
  const d = globalThis.document, U = globalThis.URL as typeof URL | undefined;
  if (!d || !U?.createObjectURL) return;
  const url = U.createObjectURL(blob);
  const a = h(Button, { href: url, download: name, class: "m-sr-only", tabindex: "-1" }, name) as HTMLElement;
  d.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => U.revokeObjectURL(url), 60_000);
}

export type ImageType = "image/png" | "image/jpeg" | "image/webp" | "image/avif";

/** Encode RGBA bytes (w × h) to a file, scaled to (ow × oh) (browser: OffscreenCanvas; null without one). */
export async function encodeBytes(bytes: Uint8ClampedArray, w: number, h: number, type: ImageType, quality = 0.9, ow = w, oh = h): Promise<Blob | null> {
  const g = globalThis as { OffscreenCanvas?: typeof OffscreenCanvas; ImageData?: typeof ImageData; createImageBitmap?: typeof createImageBitmap };
  if (!g.OffscreenCanvas || !g.ImageData) return null;
  try {
    const src = new g.OffscreenCanvas(w, h);
    src.getContext("2d")!.putImageData(new g.ImageData(new Uint8ClampedArray(bytes), w, h), 0, 0);
    let c = src;
    if (ow !== w || oh !== h) {
      c = new g.OffscreenCanvas(Math.max(1, Math.round(ow)), Math.max(1, Math.round(oh)));
      const x = c.getContext("2d")!;
      x.imageSmoothingQuality = "high";
      x.drawImage(src, 0, 0, c.width, c.height);
    }
    return await c.convertToBlob({ type, quality });
  } catch { return null; }
}

/** The composite of a document (or a region) as a file. */
export function encodeDoc(doc: ImageDocument, type: ImageType = "image/png", o: { quality?: number | undefined; scale?: number | undefined; rect?: Rect | undefined; matte?: [number, number, number] | undefined; solo?: string | null | undefined } = {}): Promise<Blob | null> {
  const r = o.rect ?? doc.bounds, s = o.scale ?? 1;
  const matte = o.matte ?? (type === "image/jpeg" ? [1, 1, 1] as [number, number, number] : undefined);
  const bytes = renderRegionBytes(doc, r, { ...(matte ? { matte } : {}), ...(o.solo ? { solo: o.solo } : {}) });
  return encodeBytes(bytes, r.w, r.h, type, o.quality ?? 0.9, r.w * s, r.h * s);
}

/** Draw RGBA bytes into a canvas element (previews). */
export function paint(canvas: HTMLCanvasElement, bytes: Uint8ClampedArray, w: number, hgt: number): void {
  const g = globalThis as { ImageData?: typeof ImageData };
  const x = canvas.getContext?.("2d");
  if (!x || !g.ImageData) return;
  canvas.width = w; canvas.height = hgt;
  x.putImageData(new g.ImageData(new Uint8ClampedArray(bytes), w, hgt), 0, 0);
}

/** A small preview of the whole document fitting `max` px (nearest sampling of the composite). */
export function thumbBytes(doc: ImageDocument, max = 160): { w: number; h: number; bytes: Uint8ClampedArray } {
  const k = Math.min(1, max / Math.max(doc.width, doc.height)), w = Math.max(1, Math.round(doc.width * k)), hh = Math.max(1, Math.round(doc.height * k));
  const full = renderRegionBytes(doc, doc.bounds);
  const out = new Uint8ClampedArray(w * hh * 4);
  for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) {
    const sx = Math.min(doc.width - 1, Math.floor(x / k)), sy = Math.min(doc.height - 1, Math.floor(y / k));
    out.set(full.subarray((sy * doc.width + sx) * 4, (sy * doc.width + sx) * 4 + 4), (y * w + x) * 4);
  }
  return { w, h: hh, bytes: out };
}

export const fmtBytes = (n: number): string => (n >= 1 << 20 ? `${(n / (1 << 20)).toFixed(2)} MB` : n >= 1024 ? `${(n / 1024).toFixed(1)} KB` : `${n} B`);
export const nothing = (ed: Editor, what: string): void => ed.announce(t`${what}: no document`);
