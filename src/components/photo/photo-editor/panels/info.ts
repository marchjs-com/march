// The Info panel: the color under the pointer in two readouts (each RGB, HSB, Lab, CMYK or grayscale, from the doc
// color module), the pointer position, the selection's size, the color samplers' readouts, and the document's size,
// resolution, mode, depth and profile. The pointer comes from the canvas (ed.shared.pointer and the doc:change event),
// read once per frame at most.
import { signal, untrack, onCleanup } from "../../../../core/reactive.ts";
import { h } from "../../../../dom/h.ts";
import { For } from "../../../../dom/for.ts";
import { t } from "../../../../core/i18n.ts";
import { Select } from "../../../forms/select/index.ts";
import { renderRegion, color as colorMod, type ImageDocument, type Sampler } from "../../../../image/doc/index.ts";
import type { DocEntry, Editor } from "../editor.ts";
import { forActive, later, chip, cssColor } from "./common.ts";
import { clamp } from "../../../../core/util.ts";

export type Readout = "rgb" | "hsb" | "lab" | "cmyk" | "gray" | "web";
const READOUTS: Readout[] = ["rgb", "hsb", "lab", "cmyk", "gray", "web"];
const READOUT_LABELS: Record<Readout, string> = { rgb: "RGB Color", hsb: "HSB Color", lab: "Lab Color", cmyk: "CMYK Color", gray: "Grayscale", web: "Web Color" };

/** Straight RGBA of the composite under a document point (averaged over `size` × `size`), or null outside. */
export function sampleAt(doc: ImageDocument, x: number, y: number, size = 1): [number, number, number, number] | null {
  const half = Math.floor(size / 2), x0 = Math.floor(x) - half, y0 = Math.floor(y) - half;
  if (x < 0 || y < 0 || x >= doc.width || y >= doc.height) return null;
  const r = { x: Math.max(0, x0), y: Math.max(0, y0), w: Math.min(doc.width, x0 + size) - Math.max(0, x0), h: Math.min(doc.height, y0 + size) - Math.max(0, y0) };
  const px = renderRegion(doc, r);
  let R = 0, G = 0, B = 0, A = 0;
  for (let i = 0; i < px.length; i += 4) { R += px[i]!; G += px[i + 1]!; B += px[i + 2]!; A += px[i + 3]!; }
  const n = px.length / 4;
  return A > 0 ? [R / A, G / A, B / A, A / n] : [0, 0, 0, 0];
}

/** The rows of one readout of a straight sRGB-encoded color: [label, value][] in the document's profile. */
export function readout(c: readonly number[], how: Readout, profile = "sRGB IEC61966-2.1"): [string, string][] {
  const [r, g, b] = [c[0] ?? 0, c[1] ?? 0, c[2] ?? 0];
  const i8 = (v: number): string => String(Math.round(clamp(v, 0, 1) * 255));
  const pc = (v: number): string => `${Math.round(v * 100)}%`;
  switch (how) {
    case "rgb": return [["R", i8(r)], ["G", i8(g)], ["B", i8(b)]];
    case "hsb": { const [hh, s, v] = colorMod.rgbToHsb(r, g, b); return [["H", `${Math.round(hh)}°`], ["S", pc(s)], ["B", pc(v)]]; }
    case "lab": { const [L, a, bb] = colorMod.rgbToLab(r, g, b, profile); return [["L", String(Math.round(L))], ["a", String(Math.round(a))], ["b", String(Math.round(bb))]]; }
    case "cmyk": { const [C, M, Y, K] = colorMod.rgbToCmyk(r, g, b, undefined, profile); return [["C", pc(C)], ["M", pc(M)], ["Y", pc(Y)], ["K", pc(K)]]; }
    case "gray": { const k = 1 - (0.2126 * r + 0.7152 * g + 0.0722 * b); return [["K", pc(k)]]; }
    case "web": return [["#", colorMod.toHex(r, g, b).replace("#", "").slice(0, 6)]];
  }
}

export default function InfoPanel(ed: Editor): Element {
  return forActive(ed, "m-pe-info", t`Info`, (e) => infoOf(ed, e));
}

function infoOf(ed: Editor, e: DocEntry): unknown {
  const doc = e.doc;
  const pointer = signal<[number, number] | null>((ed.shared.pointer as [number, number] | undefined) ?? null);
  const color = signal<[number, number, number, number] | null>(null);
  const first = signal<Readout>("rgb"), second = signal<Readout>("cmyk");
  const key = {};
  const read = (): void => {
    const p = ed.shared.pointer as [number, number] | null | undefined;
    if (!p) { pointer.set(null); color.set(null); return; }
    pointer.set([p[0], p[1]]);
    const size = Number((ed.options("eyedropper").sampleSize as number | string | undefined) ?? 1) || 1;
    color.set(sampleAt(doc, p[0], p[1], size));
  };
  onCleanup(ed.on("doc:change", (d) => { const x = d as { entry?: DocEntry; pointer?: unknown } | undefined; if (!x?.entry || x.entry === e) later(key, read); }));
  read();

  const R = (): number => e.rev();
  const pickReadout = (sig: typeof first, label: string): unknown => h(Select, {
    size: "sm" as const, placeholder: false as const, class: "m-pe-iselect", "aria-label": label,
    options: () => READOUTS.map((r) => ({ value: r, label: t(READOUT_LABELS[r]) })),
    get value() { return sig(); }, setValue: (v: string | null) => { if (v) sig.set(v as Readout); },
  });
  const colorBlock = (sig: typeof first, label: string): Element => h("div", { class: "m-pe-icolor", role: "group", "aria-label": label },
    pickReadout(sig, label),
    h("dl", { class: "m-pe-idl" }, () => { const c = color(); return readout(c ?? [0, 0, 0, 0], sig(), doc.profile).flatMap(([k, v]) => [h("dt", {}, k), h("dd", {}, c ? v : "—")]); }),
  );
  const unit = (n: number): string => `${Math.round(n)} px`;
  return [
    h("div", { class: "m-pe-igrid" }, colorBlock(first, t`First color readout`), colorBlock(second, t`Second color readout`)),
    h("div", { class: "m-pe-igrid" },
      h("dl", { class: "m-pe-idl", "aria-label": t`Position` },
        h("dt", {}, "X"), h("dd", {}, () => (pointer() ? unit(pointer()![0]) : "—")),
        h("dt", {}, "Y"), h("dd", {}, () => (pointer() ? unit(pointer()![1]) : "—")),
      ),
      h("dl", { class: "m-pe-idl", "aria-label": t`Selection size` },
        h("dt", {}, "W"), h("dd", {}, () => { R(); const b = doc.selection?.bounds(); return b ? unit(b.w) : "—"; }),
        h("dt", {}, "H"), h("dd", {}, () => { R(); const b = doc.selection?.bounds(); return b ? unit(b.h) : "—"; }),
      ),
    ),
    () => (color() ? h("div", { class: "m-pe-isample" }, chip(cssColor(color()!), "m-pe-ichip"), h("span", {}, () => { const c = color(); return c ? colorMod.toHex(c[0], c[1], c[2]) : ""; })) : null),
    h("div", { class: "m-pe-isamplers", role: "list", "aria-label": t`Color samplers` },
      h(For, {
        each: () => { R(); return doc.samplers; }, key: "id",
        children: (s: () => Sampler) => h("div", { class: "m-pe-isampler", role: "listitem" },
          h("span", { class: "m-pe-ilabel" }, () => `#${doc.samplers.indexOf(untrack(s)) + 1}`),
          h("span", {}, () => { R(); const x = s(), c = sampleAt(doc, x.x, x.y, x.size); return c ? readout(c, x.space === "gray" ? "gray" : x.space, doc.profile).map(([k, v]) => `${k} ${v}`).join("  ") : "—"; }),
        ),
      }),
    ),
    h("p", { class: "m-pe-idoc" }, () => { R(); return t`Doc: ${doc.width} × ${doc.height} px · ${doc.dpi} ppi · ${doc.mode.toUpperCase()} ${doc.depth} bit · ${doc.profile}`; }),
  ];
}
