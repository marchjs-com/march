// Image › Image Size, Canvas Size, Image Rotation › Arbitrary and Trim.
import { signal, effect, untrack, type Signal } from "../../../../core/reactive.ts";
import { h } from "../../../../dom/h.ts";
import { t } from "../../../../core/i18n.ts";
import { defineIcon } from "../../../../icons/svg.ts";
import { IconButton } from "../../../actions/icon-button/index.ts";
import { renderRegionBytes, type RGBA } from "../../../../image/doc/index.ts";
import type { Editor } from "../editor.ts";
import type { DialogRequest, DialogContext } from "./index.ts";
import { dialog, row, num, pick, seg, check, color, lengthRow, section, paint, thumbBytes, fmtBytes, type Unit } from "./kit.ts";
import { resizeImage, resizeCanvas, rotateCanvas, trimDoc, type Resample, type TrimBase } from "./adapters.ts";

const A = (id: string, d: string[]): ReturnType<typeof defineIcon> => defineIcon(`pe-dlg-${id}`, d);
/** Anchor grid arrows (drawn here on the 24-px grid). */
const ARROWS: Record<string, ReturnType<typeof defineIcon>> = {
  "-1,-1": A("ar-nw", ["M17 17L7 7", "M7 14V7h7"]), "0,-1": A("ar-n", ["M12 19V5", "M6 11l6-6 6 6"]), "1,-1": A("ar-ne", ["M7 17L17 7", "M10 7h7v7"]),
  "-1,0": A("ar-w", ["M19 12H5", "M11 6l-6 6 6 6"]), "1,0": A("ar-e", ["M5 12h14", "M13 6l6 6-6 6"]),
  "-1,1": A("ar-sw", ["M17 7L7 17", "M7 10v7h7"]), "0,1": A("ar-s", ["M12 5v14", "M6 13l6 6 6-6"]), "1,1": A("ar-se", ["M7 7l10 10", "M17 10v7h-7"]),
};
const DOT = A("anchor", ["o:12,12,3.5"]);
const LINK = A("link-wh", ["M9 7H7a5 5 0 0 0 0 10h2", "M15 7h2a5 5 0 0 1 0 10h-2", "M8 12h8"]);

/** The accessible name of an anchor cell (column, row: 0–2). */
const anchorName = (ax: number, ay: number): string => [
  [t`Anchor top left`, t`Anchor top center`, t`Anchor top right`],
  [t`Anchor middle left`, t`Anchor center`, t`Anchor middle right`],
  [t`Anchor bottom left`, t`Anchor bottom center`, t`Anchor bottom right`],
][ay]![ax]!;

/** A pixel size pair that keeps its proportions while `link()` is on. */
function linkedPair(w: number, hgt: number, link: () => boolean): [Signal<number>, Signal<number>] {
  const W = signal(w), H = signal(hgt), ratio = hgt / w;
  const mk = (s: Signal<number>, other: Signal<number>, k: number): Signal<number> => {
    const f = (() => s()) as Signal<number>;
    Object.assign(f, { peek: () => s.peek(), set: (v: number) => { s.set(v); if (untrack(link)) other.set(Math.max(1, Math.round(v * k))); } });
    return f;
  };
  return [mk(W, H, ratio), mk(H, W, 1 / ratio)];
}

export default function imageSize(ed: Editor, req: DialogRequest, _ctx: DialogContext): Promise<unknown> | undefined {
  const doc = ed.doc;
  if (!doc) return undefined;
  const units = signal<Unit>(untrack(ed.prefs).units === "%" ? "px" : untrack(ed.prefs).units);

  if (req.what === "imageSize") {
    const link = signal(true), resample = signal(true), method = signal<Resample>("auto"), scaleStyles = signal(true);
    const [w, hh] = linkedPair(doc.width, doc.height, link);
    const dpi = signal(doc.dpi), fit = signal("original"), zoom = signal<"fit" | "1">("fit");
    const FITS: { value: string; label: string; w?: number; h?: number; dpi?: number }[] = [
      { value: "original", label: t`Original Size`, w: doc.width, h: doc.height, dpi: doc.dpi },
      { value: "web", label: t`1024 × 768 px, 72 ppi`, w: 1024, h: 768, dpi: 72 },
      { value: "hd", label: t`1920 × 1080 px, 72 ppi`, w: 1920, h: 1080, dpi: 72 },
      { value: "a4", label: t`A4, 300 ppi`, w: 2480, h: 3508, dpi: 300 },
      { value: "letter", label: t`Letter, 300 ppi`, w: 2550, h: 3300, dpi: 300 },
      { value: "4x6", label: t`4 × 6 in, 300 ppi`, w: 1800, h: 1200, dpi: 300 },
      { value: "custom", label: t`Custom` },
    ];
    let canvas: HTMLCanvasElement | undefined;
    return dialog(ed, {
      title: t`Image Size`, size: "lg", class: "m-pe-isz",
      onOk: () => {
        const W = Math.round(untrack(w)), H = Math.round(untrack(hh));
        if (W === doc.width && H === doc.height && untrack(dpi) === doc.dpi) return true;
        if (!untrack(resample)) { resizeImage(doc, doc.width, doc.height, { dpi: untrack(dpi), resample: false }); return true; }
        resizeImage(doc, W, H, { dpi: untrack(dpi), method: untrack(method), scaleStyles: untrack(scaleStyles) });
        ed.announce(t`Image size ${W} × ${H} px`);
        return true;
      },
      body: () => {
        effect(() => {
          const f = FITS.find((x) => x.value === fit());
          if (f?.w && f.h) untrack(() => { const keep = link(); link.set(false); const landscape = doc.width >= doc.height; const [a, b] = landscape === (f.w! >= f.h!) ? [f.w!, f.h!] : [f.h!, f.w!]; w.set(a); hh.set(link() ? Math.round(a * doc.height / doc.width) : b); link.set(keep); if (f.dpi) dpi.set(f.dpi); });
        });
        effect(() => { if (canvas) { const tb = thumbBytes(doc, zoom() === "fit" ? 220 : 520); paint(canvas, tb.bytes, tb.w, tb.h); } });
        return h("div", { class: "m-pe-isz-body" },
          h("div", { class: "m-pe-isz-preview" },
            h("canvas", { ref: (c: HTMLCanvasElement) => { canvas = c; const tb = thumbBytes(doc, 220); paint(c, tb.bytes, tb.w, tb.h); }, role: "img", "aria-label": t`Preview of ${doc.name}` }),
            seg(zoom, [{ value: "fit", label: t`Fit` }, { value: "1", label: t`Larger` }], t`Preview zoom`)),
          h("div", { class: "m-pe-isz-fields" },
            h("p", { class: "m-pe-dlg-note", "aria-live": "polite" }, () => t`Image size: ${fmtBytes(Math.round(w()) * Math.round(hh()) * 4 * (doc.depth / 8))} (was ${fmtBytes(doc.width * doc.height * 4 * (doc.depth / 8))})`),
            row(t`Fit to`, () => pick(fit, FITS.map(({ value, label }) => ({ value, label })))),
            h("div", { class: "m-pe-isz-dims" },
              h("div", {},
                lengthRow(t`Width`, w, units, () => dpi(), { base: () => doc.width, min: 1, percent: true, disabled: () => !resample() }),
                lengthRow(t`Height`, hh, units, () => dpi(), { base: () => doc.height, min: 1, percent: true, disabled: () => !resample() })),
              h(IconButton, { class: "m-pe-isz-link", icon: LINK, size: "sm", variant: "ghost", label: t`Constrain proportions`, pressed: () => link(), onClick: () => link.set(!untrack(link)) })),
            row(t`Resolution`, () => num(dpi, { min: 1, max: 9999, suffix: t`ppi` })),
            row(t`Resample`, () => check(resample, t`Resample`), () => pick(method, [
              { value: "auto", label: t`Automatic` }, { value: "details", label: t`Preserve Details (enlargement)` }, { value: "smoother", label: t`Bicubic Smoother (enlargement)` },
              { value: "sharper", label: t`Bicubic Sharper (reduction)` }, { value: "bicubic", label: t`Bicubic (smooth gradients)` }, { value: "bilinear", label: t`Bilinear` }, { value: "nearest", label: t`Nearest Neighbor (hard edges)` },
            ] as { value: Resample; label: string }[], t`Resample method`)),
            row(t`Scale styles`, () => check(scaleStyles, t`Scale Styles`))));
      },
    });
  }

  if (req.what === "canvasSize") {
    const relative = signal(false), anchor = signal<[number, number]>([0, 0]);
    const W = signal(doc.width), H = signal(doc.height);
    const ext = signal<"fg" | "bg" | "white" | "black" | "gray" | "other">("bg"), other = signal<RGBA>([0.5, 0.5, 0.5, 1]);
    // relative: the fields show the change; the pixel signals stay absolute
    const rel = (s: Signal<number>, cur: number): Signal<number> => {
      const f = (() => (relative() ? s() - cur : s())) as Signal<number>;
      Object.assign(f, { peek: () => (untrack(relative) ? s.peek() - cur : s.peek()), set: (v: number) => s.set(untrack(relative) ? cur + v : v) });
      return f;
    };
    const fill = (): RGBA | null => {
      const e = untrack(ext);
      return e === "fg" ? untrack(ed.fg) : e === "bg" ? untrack(ed.bg) : e === "white" ? [1, 1, 1, 1] : e === "black" ? [0, 0, 0, 1] : e === "gray" ? [0.5, 0.5, 0.5, 1] : untrack(other);
    };
    const cell = (ax: number, ay: number): unknown => {
      const d = (): string => { const [x, y] = anchor(); return `${Math.sign(ax - 1 - (x * 2 - 1))},${Math.sign(ay - 1 - (y * 2 - 1))}`; };
      return h(IconButton, {
        class: "m-pe-anchor-cell", size: "sm", variant: "ghost", "data-anchor": `${ax},${ay}`,
        icon: () => { const k = d(); return k === "0,0" ? DOT : Math.abs(ax - anchor()[0] * 2) <= 1 && Math.abs(ay - anchor()[1] * 2) <= 1 ? ARROWS[k] ?? null : null; },
        label: anchorName(ax, ay),
        pressed: () => anchor()[0] === ax / 2 && anchor()[1] === ay / 2, tabindex: () => (anchor()[0] === ax / 2 && anchor()[1] === ay / 2 ? "0" : "-1"),
        onClick: () => anchor.set([ax / 2, ay / 2]),
      });
    };
    return dialog(ed, {
      title: t`Canvas Size`, size: "md", class: "m-pe-csz",
      onOk: () => {
        const nw = Math.max(1, Math.round(untrack(W))), nh = Math.max(1, Math.round(untrack(H)));
        if (nw === doc.width && nh === doc.height) return true;
        resizeCanvas(doc, nw, nh, untrack(anchor), fill());
        ed.announce(t`Canvas ${nw} × ${nh} px`);
        return true;
      },
      body: () => [
        section(t`Current Size`, h("p", { class: "m-pe-dlg-note" }, t`${doc.width} × ${doc.height} px · ${fmtBytes(doc.width * doc.height * 4)}`)),
        section(t`New Size`,
          lengthRow(t`Width`, rel(W, doc.width), units, () => doc.dpi, { base: () => doc.width, percent: true, min: -1e6 }),
          lengthRow(t`Height`, rel(H, doc.height), units, () => doc.dpi, { base: () => doc.height, percent: true, min: -1e6 }),
          row(t`Relative`, () => check(relative, t`Relative`)),
          row(t`Anchor`, () => h("div", {
            class: "m-pe-anchor", role: "group", "aria-label": t`Anchor`,
            onKeyDown: (e: KeyboardEvent) => {
              const map: Record<string, [number, number]> = { ArrowLeft: [-0.5, 0], ArrowRight: [0.5, 0], ArrowUp: [0, -0.5], ArrowDown: [0, 0.5] };
              const m = map[e.key];
              if (!m) return;
              e.preventDefault();
              const [x, y] = untrack(anchor), nx = Math.min(1, Math.max(0, x + m[0])), ny = Math.min(1, Math.max(0, y + m[1]));
              anchor.set([nx, ny]);
              (e.currentTarget as HTMLElement).querySelector<HTMLElement>(`[data-anchor="${nx * 2},${ny * 2}"]`)?.focus();
            },
          }, [0, 1, 2].flatMap((ay) => [0, 1, 2].map((ax) => cell(ax, ay)))))),
        row(t`Canvas extension color`, () => pick(ext, [{ value: "fg", label: t`Foreground` }, { value: "bg", label: t`Background` }, { value: "white", label: t`White` }, { value: "black", label: t`Black` }, { value: "gray", label: t`Gray` }, { value: "other", label: t`Other…` }]),
          () => (ext() === "other" ? color(other, t`Extension color`) : null)),
      ],
    });
  }

  if (req.what === "rotateAny") {
    const angle = signal(15), dir = signal<"cw" | "ccw">("cw");
    return dialog(ed, {
      title: t`Rotate Canvas`, size: "sm",
      onOk: () => { rotateCanvas(ed, doc, untrack(dir) === "cw" ? untrack(angle) : -untrack(angle)); return true; },
      body: () => [
        row(t`Angle`, () => num(angle, { min: -359.99, max: 359.99, step: 1, decimals: 2, suffix: "°" })),
        row(t`Direction`, () => seg(dir, [{ value: "cw", label: t`° Clockwise` }, { value: "ccw", label: t`° Counter Clockwise` }], t`Direction`)),
      ],
    });
  }

  if (req.what === "trim") {
    const based = signal<TrimBase>(renderRegionBytes(doc, { x: 0, y: 0, w: 1, h: 1 })[3]! < 255 ? "transparent" : "top-left");
    const top = signal(true), bottom = signal(true), left = signal(true), right = signal(true);
    return dialog(ed, {
      title: t`Trim`, size: "sm",
      onOk: () => {
        if (!trimDoc(doc, untrack(based), { top: untrack(top), bottom: untrack(bottom), left: untrack(left), right: untrack(right) })) ed.announce(t`Nothing to trim`);
        return true;
      },
      body: () => [
        section(t`Based On`, seg(based, [{ value: "transparent", label: t`Transparent Pixels` }, { value: "top-left", label: t`Top Left Pixel Color` }, { value: "bottom-right", label: t`Bottom Right Pixel Color` }], t`Based On`)),
        section(t`Trim Away`, h("div", { class: "m-pe-dlg-cols" }, check(top, t`Top`), check(bottom, t`Bottom`), check(left, t`Left`), check(right, t`Right`))),
      ],
    });
  }
  return undefined;
}
