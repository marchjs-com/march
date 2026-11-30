// .led.json → a pixel-art editor for LED sprites (march/editors/types). The file is a LedSprite (march/ui's
// parseLedJson / defineSprite format): a palette of one-letter colors and frames of text rows ("." is off).
// Paint with the pointer (drag paints a line of cells, right button erases), pick or add colors, add / duplicate /
// remove frames, set the size and the speed; the LedMatrix beside it plays the sprite as it will run.
import { h } from "../../dom/h.ts";
import { signal, computed, untrack, effect, onCleanup } from "../../core/reactive.ts";
import { t } from "../../core/i18n.ts";
import { LedMatrix } from "../../components/media/led-matrix/index.ts";
import { ledArt } from "../../components/media/led-matrix/frame.ts";
import type { LedSprite } from "../../components/media/pixel-sprite/sprites.ts";
import { ColorInput } from "../../components/forms/color-input/index.ts";
import { NumberInput } from "../../components/forms/number-input/index.ts";
import { Button } from "../../components/actions/button/index.ts";
import { IconButton } from "../../components/actions/icon-button/index.ts";
import { plus } from "../../icons/glyphs/plus.ts";
import { trash } from "../../icons/glyphs/trash.ts";
import { copy as copyIcon } from "../../icons/glyphs/copy.ts";
import { createEditorDoc, DocGuard, stableJson, type AppFile, type EditorMountContext, type EditorDoc } from "../index.ts";

type Sprite = { w?: number; h?: number; fps?: number; loop?: boolean; palette?: Record<string, string>; frames: string[][] };
const LETTERS = "abcdefghijklmnopqrstuvwxyz";
const sizeOf = (s: Sprite): [number, number] => [s.w ?? Math.max(1, ...s.frames.flat().map((r) => r.length)), s.h ?? Math.max(1, ...s.frames.map((f) => f.length))];
/** A frame resized to w × h ("." fills). */
export const fit = (rows: readonly string[], w: number, hh: number): string[] => Array.from({ length: hh }, (_, y) => (rows[y] ?? "").slice(0, w).padEnd(w, "."));
/** One cell changed. */
export const paint = (rows: readonly string[], x: number, y: number, ch: string): string[] => rows.map((r, i) => (i === y ? r.slice(0, x) + ch + r.slice(x + 1) : r));

function Painter(props: { doc: EditorDoc<Sprite>; value: () => Sprite }): Element {
  const { doc, value } = props;
  const frame = signal(0), ink = signal("a"), down = signal<"paint" | "erase" | null>(null);
  const size = computed(() => sizeOf(value()));
  const frames = computed(() => value().frames.map((f) => fit(f, ...size())));
  const current = computed(() => frames()[Math.min(frame(), frames().length - 1)] ?? []);
  const palette = computed(() => value().palette ?? {});
  const set = (fn: (s: Sprite) => Sprite, label: string, merge?: string): void => doc.update(fn, { label, ...(merge ? { merge } : {}) });
  const put = (x: number, y: number, erase: boolean): void => {
    const ch = erase ? "." : untrack(ink), f = untrack(frame);
    if (untrack(current)[y]?.[x] === ch) return;
    set((s) => ({ ...s, frames: s.frames.map((rows, i) => (i === f ? paint(fit(rows, ...sizeOf(s)), x, y, ch) : rows)) }), t`Paint`, `paint${f}`);
  };
  const cellAt = (e: PointerEvent): [number, number] | null => { const el = (e.target as Element).closest?.("[data-x]"); return el ? [Number(el.getAttribute("data-x")), Number(el.getAttribute("data-y"))] : null; };
  const up = (): void => { down.set(null); };
  window.addEventListener("pointerup", up); onCleanup(() => window.removeEventListener("pointerup", up));
  const grid = h("div", {
    class: "m-ed-led-grid", role: "grid", "aria-label": t`Pixels`,
    ref: (el: HTMLElement) => { effect(() => { el.style.setProperty("--m-ed-w", String(size()[0])); el.style.setProperty("--m-ed-h", String(size()[1])); }); },
    "on:contextmenu": (e: Event) => e.preventDefault(),
    "on:pointerdown": (e: PointerEvent) => { const c = cellAt(e); if (!c) return; e.preventDefault(); const erase = e.button === 2 || e.altKey; down.set(erase ? "erase" : "paint"); put(c[0], c[1], erase); },
    "on:pointerover": (e: PointerEvent) => { const d = untrack(down), c = cellAt(e); if (d && c) put(c[0], c[1], d === "erase"); },
  }, () => {
    const [w, hh] = size();
    // the cells are drawn once per size; their color follows the frame
    return Array.from({ length: hh }, (_, y) => h("div", { role: "row", class: "m-ed-led-row" }, Array.from({ length: w }, (_, x) => h("button", {
      type: "button", role: "gridcell", class: "m-ed-led-cell", "data-x": String(x), "data-y": String(y), tabindex: x === 0 && y === 0 ? "0" : "-1",
      "aria-label": () => `${x + 1},${y + 1}: ${current()[y]?.[x] === "." ? t`off` : current()[y]?.[x] ?? "."}`,
      ref: (b: HTMLElement) => { effect(() => { const ch = current()[y]?.[x] ?? "."; if (ch === ".") b.style.removeProperty("--m-ed-c"); else b.style.setProperty("--m-ed-c", palette()[ch] ?? "var(--m-accent)"); }); },
      "on:keydown": (e: KeyboardEvent) => {
        const mv: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
        if (e.key === " " || e.key === "Enter") { e.preventDefault(); put(x, y, current()[y]?.[x] === untrack(ink)); return; }
        const d = mv[e.key]; if (!d) return;
        e.preventDefault();
        (grid.querySelector(`[data-x="${Math.min(w - 1, Math.max(0, x + d[0]))}"][data-y="${Math.min(hh - 1, Math.max(0, y + d[1]))}"]`) as HTMLElement | null)?.focus();
      },
    }))));
  }) as HTMLElement;
  const newColor = (): void => { const used = Object.keys(untrack(palette)); const k = [...LETTERS].find((c) => !used.includes(c)); if (k) { set((s) => ({ ...s, palette: { ...s.palette, [k]: "#4aa8ff" } }), t`Add color`); ink.set(k); } };
  return h("div", { class: "m-ed-split m-ed-led" },
    h("div", { class: "m-ed-pad m-ed-led-paint" },
      h("div", { class: "m-ed-led-inks", role: "radiogroup", "aria-label": t`Colors` },
        () => Object.entries(palette()).map(([k, c]) => h("span", { class: () => (ink() === k ? "m-ed-led-ink is-on" : "m-ed-led-ink") },
          h("button", { type: "button", role: "radio", "aria-checked": () => String(ink() === k), "aria-label": `${k} ${c}`, class: "m-ed-led-chip", ref: (b: HTMLElement) => b.style.setProperty("--m-ed-c", c), onclick: () => ink.set(k) }, k),
          h(ColorInput, { value: c, onChange: (v: string) => set((s) => ({ ...s, palette: { ...s.palette, [k]: v } }), t`Change color`, `c${k}`), "aria-label": t`Color ${k}` }))),
        h(IconButton, { icon: plus, size: "sm", variant: "ghost", label: t`Add color`, onClick: newColor })),
      grid,
      h("p", { class: "m-ed-hint" }, t`Drag to paint; right button or Alt erases; arrows and Space work too.`)),
    h("div", { class: "m-ed-view m-ed-led-side" },
      h(LedMatrix, { get frame() { return ledArt(current(), palette()); }, label: t`Frame preview` }),
      h("div", { class: "m-ed-led-frames", role: "tablist", "aria-label": t`Frames` },
        () => frames().map((f, i) => h("button", { type: "button", role: "tab", class: "m-ed-led-thumb", "aria-selected": () => String(frame() === i), onclick: () => frame.set(i), "aria-label": t`Frame ${i + 1}` },
          h(LedMatrix, { frame: ledArt(f, untrack(palette)), label: "" })))),
      h("div", { class: "m-ed-i18n-add" },
        h(Button, { size: "sm", icon: plus, onClick: () => { set((s) => ({ ...s, frames: [...s.frames, fit([], ...sizeOf(s))] }), t`Add frame`); frame.set(untrack(frames).length); } }, t`Frame`),
        h(Button, { size: "sm", variant: "ghost", icon: copyIcon, onClick: () => { const i = untrack(frame); set((s) => { const fs = [...s.frames]; fs.splice(i + 1, 0, [...(fs[i] ?? [])]); return { ...s, frames: fs }; }, t`Duplicate frame`); frame.set(i + 1); } }, t`Duplicate`),
        h(Button, { size: "sm", variant: "ghost", icon: trash, disabled: () => frames().length < 2, onClick: () => { const i = untrack(frame); set((s) => ({ ...s, frames: s.frames.filter((_, j) => j !== i) }), t`Remove frame`); frame.set(Math.max(0, i - 1)); } }, t`Remove`)),
      h("div", { class: "m-ed-led-size" },
        h(NumberInput, { get value() { return size()[0]; }, min: 1, max: 64, onChange: (n: number) => set((s) => ({ ...s, w: n, frames: s.frames.map((f) => fit(f, n, sizeOf(s)[1])) }), t`Width`, "w"), "aria-label": t`Width`, suffix: "W" }),
        h(NumberInput, { get value() { return size()[1]; }, min: 1, max: 64, onChange: (n: number) => set((s) => ({ ...s, h: n, frames: s.frames.map((f) => fit(f, sizeOf(s)[0], n)) }), t`Height`, "h"), "aria-label": t`Height`, suffix: "H" }),
        h(NumberInput, { get value() { return value().fps ?? 4; }, min: 1, max: 30, onChange: (n: number) => set((s) => ({ ...s, fps: n }), t`Speed`, "fps"), "aria-label": t`Frames per second`, suffix: "fps" }))));
}

/** A .led.json sprite in the pixel editor. */
export function LedFile(props: { file: AppFile; ctx: EditorMountContext }): unknown {
  const doc = createEditorDoc<Sprite>(props.file, {
    parse: (text) => {
      const x = JSON.parse(text) as LedSprite;
      if (!x || !Array.isArray(x.frames) || !x.frames.length || !x.frames.every((f) => Array.isArray(f) && f.every((r) => typeof r === "string"))) throw new Error(t`A sprite needs "frames": lists of text rows.`);
      return x as unknown as Sprite;
    },
    serialize: (s) => stableJson(s, { order: ["w", "h", "fps", "loop", "palette", "frames"], width: 120 }),
  });
  return h(DocGuard as (p: Record<string, unknown>) => unknown, { doc, ctx: props.ctx, children: (value: () => Sprite) => h(Painter, { doc, value }) });
}
