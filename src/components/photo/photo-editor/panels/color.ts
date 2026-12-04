// The Color panel: foreground / background chips (click picks the one you edit, X swaps, D resets), channel sliders
// in HSB, RGB, Lab, CMYK, Grayscale or Web colors (each track painted with the colors along its channel), a hex
// field, a color wheel view (hue ring + saturation / brightness square on a canvas; drag, or arrows on its two
// thumbs), the CMYK out-of-gamut warning (click: the nearest printable color), recent colors, and the full
// ColorPicker (eyedropper, palettes, contrast) composed under "Picker".
import { signal, computed, untrack, effect, onCleanup } from "../../../../core/reactive.ts";
import { h } from "../../../../dom/h.ts";
import { t } from "../../../../core/i18n.ts";
import { cx, setStyle, clamp } from "../../../../core/util.ts";
import { track } from "../../../../behaviors/drag/index.ts";
import { IconButton } from "../../../actions/icon-button/index.ts";
import { Button } from "../../../actions/button/index.ts";
import { Segmented } from "../../../forms/segmented/index.ts";
import { Slider } from "../../../forms/slider/index.ts";
import { TextInput } from "../../../forms/text-input/index.ts";
import { Swatch } from "../../../forms/swatch/index.ts";
import { ColorPicker } from "../../../composite/color-picker/index.ts";
import { Disclosure } from "../../../layout/disclosure/index.ts";
import { SectionLabel } from "../../../typography/section-label/index.ts";
import { color as C, type RGBA } from "../../../../image/doc/index.ts";
import { ICONS } from "../icons.ts";
import type { Editor } from "../editor.ts";
import { CICONS, hexOf, parseHexColor, cssOf, kept, pop, gridKeys, sameColor } from "./creative-common.ts";

export type ColorMode = "hsb" | "rgb" | "lab" | "cmyk" | "gray" | "web";
interface Channel { key: string; label: string; min: number; max: number; step: number; unit?: string }
interface ModeDef { label: string; title: string; channels: Channel[]; from(c: RGBA, hue: number): number[]; to(v: number[]): [number, number, number] }

const WEB = 51 / 255;
export const MODES: Record<ColorMode, ModeDef> = {
  hsb: {
    label: "HSB", title: "Hue, saturation, brightness",
    channels: [{ key: "h", label: "Hue", min: 0, max: 360, step: 1, unit: "°" }, { key: "s", label: "Saturation", min: 0, max: 100, step: 1, unit: "%" }, { key: "b", label: "Brightness", min: 0, max: 100, step: 1, unit: "%" }],
    from: (c, hue) => { const [hh, s, v] = C.rgbToHsb(c[0], c[1], c[2]); return [s > 0 && v > 0 ? hh : hue, s * 100, v * 100]; },
    to: (v) => C.hsbToRgb(v[0]!, v[1]! / 100, v[2]! / 100),
  },
  rgb: {
    label: "RGB", title: "Red, green, blue",
    channels: [{ key: "r", label: "Red", min: 0, max: 255, step: 1 }, { key: "g", label: "Green", min: 0, max: 255, step: 1 }, { key: "b", label: "Blue", min: 0, max: 255, step: 1 }],
    from: (c) => [c[0] * 255, c[1] * 255, c[2] * 255],
    to: (v) => [v[0]! / 255, v[1]! / 255, v[2]! / 255],
  },
  lab: {
    label: "Lab", title: "Lightness, a (green–red), b (blue–yellow)",
    channels: [{ key: "L", label: "Lightness", min: 0, max: 100, step: 1 }, { key: "a", label: "a", min: -128, max: 127, step: 1 }, { key: "b", label: "b", min: -128, max: 127, step: 1 }],
    from: (c) => C.rgbToLab(c[0], c[1], c[2]),
    to: (v) => C.labToRgb(v[0]!, v[1]!, v[2]!),
  },
  cmyk: {
    label: "CMYK", title: "Cyan, magenta, yellow, black (print)",
    channels: [{ key: "c", label: "Cyan", min: 0, max: 100, step: 1, unit: "%" }, { key: "m", label: "Magenta", min: 0, max: 100, step: 1, unit: "%" }, { key: "y", label: "Yellow", min: 0, max: 100, step: 1, unit: "%" }, { key: "k", label: "Black", min: 0, max: 100, step: 1, unit: "%" }],
    from: (c) => C.rgbToCmyk(c[0], c[1], c[2]).map((x) => x * 100),
    to: (v) => C.cmykToRgb(v[0]! / 100, v[1]! / 100, v[2]! / 100, v[3]! / 100),
  },
  gray: {
    label: "Gray", title: "Grayscale",
    channels: [{ key: "k", label: "Black", min: 0, max: 100, step: 1, unit: "%" }],
    from: (c) => [(1 - (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2])) * 100],
    to: (v) => { const g = 1 - v[0]! / 100; return [g, g, g]; },
  },
  web: {
    label: "Web", title: "Web colors (216 safe colors)",
    channels: [{ key: "r", label: "Red", min: 0, max: 255, step: 51 }, { key: "g", label: "Green", min: 0, max: 255, step: 51 }, { key: "b", label: "Blue", min: 0, max: 255, step: 51 }],
    from: (c) => C.nearestWebSafe(c[0], c[1], c[2]).map((x) => x * 255),
    to: (v) => [Math.round(v[0]! / 51) * WEB, Math.round(v[1]! / 51) * WEB, Math.round(v[2]! / 51) * WEB],
  },
};
const ORDER: ColorMode[] = ["hsb", "rgb", "lab", "cmyk", "gray", "web"];

/** How far (ΔE 2000) the color moves when printed: > 2.5 is a visible change, the gamut warning. */
export function gamutDistance(c: ArrayLike<number>): number {
  const k = C.rgbToCmyk(c[0]!, c[1]!, c[2]!), back = C.cmykToRgb(k[0], k[1], k[2], k[3]);
  return C.deltaE2000(C.rgbToLab(c[0]!, c[1]!, c[2]!), C.rgbToLab(back[0], back[1], back[2]));
}
/** The printable color nearest to c. */
export function inGamut(c: RGBA): RGBA {
  const k = C.rgbToCmyk(c[0], c[1], c[2]), b = C.cmykToRgb(k[0], k[1], k[2], k[3]);
  return [clamp(b[0], 0, 1), clamp(b[1], 0, 1), clamp(b[2], 0, 1), c[3]];
}

/** The CSS gradient along one channel with the others fixed (the slider's track). */
export function channelRamp(mode: ColorMode, vals: number[], i: number): string {
  const def = MODES[mode], ch = def.channels[i]!, n = ch.key === "h" ? 13 : mode === "lab" ? 9 : 5, stops: string[] = [];
  for (let k = 0; k < n; k++) {
    const v = [...vals];
    v[i] = ch.min + ((ch.max - ch.min) * k) / (n - 1);
    const rgb = def.to(v);
    stops.push(`${cssOf([clamp(rgb[0], 0, 1), clamp(rgb[1], 0, 1), clamp(rgb[2], 0, 1), 1])} ${Math.round((k / (n - 1)) * 100)}%`);
  }
  return `linear-gradient(90deg, ${stops.join(", ")})`;
}

export default function ColorPanel(ed: Editor): Element {
  const which = kept<"fg" | "bg">(ed, "color.which", () => "fg");
  const mode = kept<ColorMode>(ed, "color.mode", () => "hsb");
  const view = kept<"sliders" | "wheel">(ed, "color.view", () => "sliders");
  const hue = signal(0);
  const cur = (): RGBA => (which() === "fg" ? ed.fg() : ed.bg());
  const vals = computed(() => MODES[mode()].from(cur(), untrack(hue)));
  effect(() => { const c = cur(), [hh, s, v] = C.rgbToHsb(c[0], c[1], c[2]); if (s > 0 && v > 0) hue.set(hh); });

  /** Live while dragging: the signal only; on commit: ed.setColor (recent colors, the color event). */
  const live = (c: RGBA): void => { (untrack(which) === "fg" ? ed.fg : ed.bg).set(c); };
  const commit = (c: RGBA = untrack(cur)): void => { ed.setColor(untrack(which), c); };
  const fromVals = (v: number[], done: boolean): void => {
    const rgb = MODES[untrack(mode)].to(v), c: RGBA = [clamp(rgb[0], 0, 1), clamp(rgb[1], 0, 1), clamp(rgb[2], 0, 1), untrack(cur)[3]];
    if (untrack(mode) === "hsb") hue.set(v[0]!);
    if (done) commit(c); else live(c);
  };

  // ——— foreground / background chips ———
  const chip = (w: "fg" | "bg"): unknown => h(Swatch, {
    class: cx("m-pe-c-chip", `is-${w}`), size: "lg", shape: "square", checker: true,
    color: () => cssOf(w === "fg" ? ed.fg() : ed.bg()), selected: () => which() === w,
    label: () => (w === "fg" ? t`Foreground color ${hexOf(ed.fg())}` : t`Background color ${hexOf(ed.bg())}`),
    onClick: (e: MouseEvent) => { which.set(w); pop(ed, e.currentTarget as Element); ed.announce(w === "fg" ? t`Editing the foreground color` : t`Editing the background color`); },
  });
  const chips = h("div", { class: "m-pe-c-chips", role: "group", "aria-label": t`Colors`, onKeyDown: (e: KeyboardEvent) => {
    if (e.key === "x" || e.key === "X") { e.preventDefault(); ed.swapColors(); ed.announce(t`Colors swapped`); }
    if (e.key === "d" || e.key === "D") { e.preventDefault(); ed.resetColors(); ed.announce(t`Default colors`); }
  } },
  h("div", { class: "m-pe-c-chipstack" }, chip("bg"), chip("fg")),
  h("div", { class: "m-pe-c-chiptools" },
    h(IconButton, { icon: ICONS.swap, size: "xs", variant: "ghost", label: t`Swap colors (X)`, onClick: () => { ed.swapColors(); ed.announce(t`Colors swapped`); } }),
    h(IconButton, { icon: ICONS.defaults, size: "xs", variant: "ghost", label: t`Default colors (D)`, onClick: () => { ed.resetColors(); ed.announce(t`Default colors`); } })));

  // ——— sliders ———
  const sliders = (): unknown => {
    const m = mode();
    return untrack(() => h("div", { class: "m-pe-c-sliders", role: "group", "aria-label": () => t(MODES[m].title) },
      MODES[m].channels.map((ch, i) => {
        const trackEl = h("span", { class: "m-pe-c-track", "aria-hidden": "true" }) as HTMLElement;
        effect(() => setStyle(trackEl, { "--m-pe-c-ramp": channelRamp(m, vals(), i) }));
        return h("div", { class: "m-pe-c-row" },
          h("span", { class: "m-pe-c-key", "aria-hidden": "true" }, ch.key.toUpperCase()),
          h(Slider, {
            class: "m-pe-c-slider", track: trackEl, min: ch.min, max: ch.max, step: ch.step, "aria-label": t(ch.label),
            get value() { return Math.round(vals()[i]!); },
            format: (v: number) => `${Math.round(v)}${ch.unit ?? ""}`,
            valueText: (v: number) => `${Math.round(v)}${ch.unit ?? ""}`,
            onChange: (v: number) => { const next = [...untrack(vals)]; next[i] = v; fromVals(next, false); },
            onCommit: (v: number) => { const next = [...untrack(vals)]; next[i] = v; fromVals(next, true); },
          }));
      })));
  };

  // ——— wheel: hue ring + saturation / brightness square ———
  const wheel = (): Element => {
    const S = 176, R = S / 2, ring = 14, inner = R - ring - 3, side = Math.floor(inner * Math.SQRT2) - 4, off = (S - side) / 2;
    const canvas = h("canvas", { class: "m-pe-c-wheel-canvas", width: S, height: S, "aria-hidden": "true" }) as HTMLCanvasElement;
    const hsb = (): [number, number, number] => { const v = MODES.hsb.from(cur(), hue()); return [v[0]!, v[1]! / 100, v[2]! / 100]; };
    const ctx = canvas.getContext?.("2d") ?? null;
    let ringImg: ImageData | null = null;
    const draw = (hh: number): void => {
      if (!ctx) return;
      if (!ringImg) {
        ringImg = ctx.createImageData(S, S);
        const d = ringImg.data;
        for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
          const dx = x + 0.5 - R, dy = y + 0.5 - R, r = Math.hypot(dx, dy);
          if (r > R - 1 || r < R - ring - 1) continue;
          const c = C.hsbToRgb(((Math.atan2(dy, dx) * 180) / Math.PI + 450) % 360, 1, 1), i = (y * S + x) * 4;
          const a = Math.min(1, R - 1 - r + 0.5, r - (R - ring - 1) + 0.5);
          d[i] = c[0] * 255; d[i + 1] = c[1] * 255; d[i + 2] = c[2] * 255; d[i + 3] = a * 255;
        }
      }
      ctx.putImageData(ringImg, 0, 0);
      const pure = C.hsbToRgb(hh, 1, 1);
      const gx = ctx.createLinearGradient(off, 0, off + side, 0);
      gx.addColorStop(0, "#fff"); gx.addColorStop(1, cssOf([pure[0], pure[1], pure[2], 1]));
      ctx.fillStyle = gx; ctx.fillRect(off, off, side, side);
      const gy = ctx.createLinearGradient(0, off, 0, off + side);
      gy.addColorStop(0, "rgba(0,0,0,0)"); gy.addColorStop(1, "#000");
      ctx.fillStyle = gy; ctx.fillRect(off, off, side, side);
    };
    effect(() => draw(hue()));
    const set = (hh: number, s: number, b: number, done: boolean): void => fromValsHsb([hh, s * 100, b * 100], done);
    const fromValsHsb = (v: number[], done: boolean): void => {
      hue.set(v[0]!);
      const rgb = MODES.hsb.to(v), c: RGBA = [rgb[0], rgb[1], rgb[2], untrack(cur)[3]];
      if (done) commit(c); else live(c);
    };
    const thumbKeys = (kind: "hue" | "sv") => (e: KeyboardEvent): void => {
      const [hh, s, b] = untrack(hsb), k = e.shiftKey ? 10 : 1;
      let n: [number, number, number] | null = null;
      if (kind === "hue") {
        if (e.key === "ArrowRight" || e.key === "ArrowUp") n = [(hh + k) % 360, s, b];
        else if (e.key === "ArrowLeft" || e.key === "ArrowDown") n = [(hh - k + 360) % 360, s, b];
        else if (e.key === "Home") n = [0, s, b]; else if (e.key === "End") n = [359, s, b];
      } else {
        if (e.key === "ArrowRight") n = [hh, clamp(s + k / 100, 0, 1), b];
        else if (e.key === "ArrowLeft") n = [hh, clamp(s - k / 100, 0, 1), b];
        else if (e.key === "ArrowUp") n = [hh, s, clamp(b + k / 100, 0, 1)];
        else if (e.key === "ArrowDown") n = [hh, s, clamp(b - k / 100, 0, 1)];
      }
      if (!n) return;
      e.preventDefault();
      set(n[0], n[1], n[2], true);
    };
    const hueThumb = h("div", {
      class: "m-pe-c-thumb is-hue", role: "slider", tabindex: "0", "aria-label": t`Hue`, "aria-valuemin": "0", "aria-valuemax": "360",
      "aria-valuenow": () => String(Math.round(hsb()[0])), "aria-valuetext": () => t`${Math.round(hsb()[0])} degrees`, onKeyDown: thumbKeys("hue"),
    }) as HTMLElement;
    const svThumb = h("div", {
      class: "m-pe-c-thumb is-sv", role: "slider", tabindex: "0", "aria-label": t`Saturation and brightness`, "aria-valuemin": "0", "aria-valuemax": "100",
      "aria-valuenow": () => String(Math.round(hsb()[1] * 100)), "aria-valuetext": () => t`Saturation ${Math.round(hsb()[1] * 100)}%, brightness ${Math.round(hsb()[2] * 100)}%`, onKeyDown: thumbKeys("sv"),
    }) as HTMLElement;
    effect(() => {
      const [hh, s, b] = hsb(), a = ((hh - 90) * Math.PI) / 180, rr = R - ring / 2 - 1;
      setStyle(hueThumb, { left: `${((R + Math.cos(a) * rr) / S) * 100}%`, top: `${((R + Math.sin(a) * rr) / S) * 100}%` });
      setStyle(svThumb, { left: `${((off + s * side) / S) * 100}%`, top: `${((off + (1 - b) * side) / S) * 100}%`, "--m-pe-c-thumb": cssOf(cur()) });
    });
    const box = h("div", { class: "m-pe-c-wheel" }, canvas, hueThumb, svThumb) as HTMLElement;
    let part: "hue" | "sv" | null = null;
    const at = (p: { x: number; y: number }, done: boolean): void => {
      const x = p.x * S, y = p.y * S;
      if (part === "hue") { const [, s, b] = untrack(hsb); set(((Math.atan2(y - R, x - R) * 180) / Math.PI + 450) % 360, s, b, done); hueThumb.focus({ preventScroll: true }); }
      else if (part === "sv") { set(untrack(hue), clamp((x - off) / side, 0, 1), clamp(1 - (y - off) / side, 0, 1), done); svThumb.focus({ preventScroll: true }); }
    };
    onCleanup(track(box, {
      onStart: (p) => { const x = p.x * S - R, y = p.y * S - R, r = Math.hypot(x, y); part = r >= R - ring - 3 && r <= R ? "hue" : Math.abs(x) <= side / 2 && Math.abs(y) <= side / 2 ? "sv" : null; return part ? undefined : false; },
      onMove: (p) => at(p, false),
      onEnd: (p) => { at(p, true); part = null; },
    }));
    return box;
  };

  // ——— hex, gamut, recent ———
  const draft = signal<string | null>(null);
  const hex = h(TextInput, {
    size: "sm", class: "m-pe-c-hex", prefix: "#", spellcheck: "false", autocomplete: "off", "aria-label": t`Hex color`,
    get value() { return draft() ?? hexOf(cur()).slice(1); },
    get invalid() { return draft() != null && !parseHexColor(draft()!); },
    onChange: (v: string) => { draft.set(v); const c = parseHexColor(v, untrack(cur)[3]); if (c) live(c); },
    onBlur: () => { if (untrack(draft) != null) { const c = parseHexColor(untrack(draft)!, untrack(cur)[3]); draft.set(null); if (c) commit(c); } },
    onKeyDown: (e: KeyboardEvent) => { if (e.key === "Enter") { const c = parseHexColor(untrack(draft) ?? "", untrack(cur)[3]); draft.set(null); if (c) commit(c); } },
  });
  const gamut = (): unknown => {
    const c = cur();
    if (gamutDistance(c) <= 2.5) return null;
    const fix = inGamut(c);
    return untrack(() => h(Button, {
      size: "sm", variant: "ghost", class: "m-pe-c-gamut", icon: CICONS.warn, "m:tip": t`Out of print gamut: click for the nearest printable color`,
      "aria-label": t`Out of print gamut: use the nearest printable color ${hexOf(fix)}`,
      onClick: () => { commit(fix); ed.announce(t`Color moved into the print gamut`); },
    }, h(Swatch, { size: "xs", color: cssOf(fix), checker: false })));
  };
  let recentEl: HTMLElement | undefined;
  const recent = (): unknown => {
    const list = ed.recent();
    if (!list.length) return null;
    return untrack(() => h("div", { class: "m-pe-c-recent", role: "toolbar", "aria-label": t`Recent colors`, ref: (x: HTMLElement) => { recentEl = x; }, onKeyDown: (e: KeyboardEvent) => gridKeys(e, recentEl, ".m-pe-c-recent-swatch") },
      list.map((c, i) => h(Swatch, {
        class: "m-pe-c-recent-swatch", size: "sm", color: cssOf(c), label: hexOf(c), tabindex: i ? "-1" : "0",
        selected: () => sameColor(c, cur()),
        onClick: (e: MouseEvent) => { ed.setColor(e.altKey ? "bg" : untrack(which), [...c] as RGBA); pop(ed, e.currentTarget as Element); },
      }))));
  };

  let rest: ReturnType<typeof setTimeout> | undefined;
  onCleanup(() => clearTimeout(rest));
  return h("div", { class: "m-pe-creative m-pe-color", role: "region", "aria-label": t`Color` },
    h("div", { class: "m-pe-c-head" },
      chips,
      h("div", { class: "m-pe-c-headright" },
        h(Segmented<"sliders" | "wheel">, {
          size: "sm", class: "m-pe-c-view", "aria-label": t`View`,
          options: [{ value: "sliders", icon: CICONS.sliders, title: t`Sliders`, label: "" }, { value: "wheel", icon: CICONS.wheel, title: t`Color wheel`, label: "" }],
          get value() { return view(); }, setValue: (v: "sliders" | "wheel" | null) => { if (v) view.set(v); },
        }),
        gamut)),
    h(Segmented<ColorMode>, {
      size: "sm", class: "m-pe-c-modes", "aria-label": t`Color model`,
      options: ORDER.map((m) => ({ value: m, label: MODES[m].label, title: t(MODES[m].title) })),
      get value() { return mode(); }, setValue: (v: ColorMode | null) => { if (v) { mode.set(v); ed.announce(t(MODES[v].title)); } },
    }),
    () => (view() === "wheel" ? untrack(wheel) : null),
    sliders,
    h("div", { class: "m-pe-c-hexrow" }, h("span", { class: "m-pe-c-key" }, "HEX"), hex),
    h(SectionLabel, { as: "span", size: "sm", class: "m-pe-c-label" }, t`Recent`),
    () => recent() ?? h("span", { class: "m-pe-c-none" }, t`Colors you use show here`),
    h(Disclosure, {
      class: "m-pe-c-more", title: t`Picker`,
      children: () => h(ColorPicker, {
        alpha: false, recent: 0,
        get value() { return hexOf(cur()); },
        // live while the picker drags; one recent entry when it rests
        onChange: (v: string) => {
          const c = parseHexColor(v, untrack(cur)[3]);
          if (!c || sameColor(c, untrack(cur))) return;
          live(c);
          clearTimeout(rest);
          rest = setTimeout(() => commit(), 400);
        },
      }),
    }));
}
