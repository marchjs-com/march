// The commands the built-in menus call by id but that belong to an area of the core: canvas rotation and flips, crop,
// reveal all and Transform Again (march/image/doc/transform), Auto Tone / Contrast / Color (march/image's auto-tone and
// white balance, applied to the active layer), smart objects, rasterizing, aligning layers, Transform Selection and the
// subject / sky / focus-area selections. Each one is one undo step through the area's own function: no logic here.

import { untrack } from "../../../core/reactive.ts";
import {
  hasRaster, convertToSmart, editContents, rasterizeSmart, rasterizeShape, rasterizeType, alignLayers,
  transformSelection, selectSubject, selectSky, selectFocusArea, type AlignEdge, type Layer,
} from "../../../image/doc/index.ts";
import { rotateCanvas, flipCanvas, crop, revealAll, transformAgainCommand } from "../../../image/doc/transform/index.ts";
import { toLinear, type Raster } from "../../../image/raster.ts";
import type { ImageOp } from "../../../image/op.ts";
import { applyOp } from "./filters.ts";
import type { Editor, EditorCommand } from "./editor.ts";

/** The active pixel layer's pixels as a linear-light Raster (what march/image's analysis reads). */
function linearOf(l: Layer & { raster: { read(x: number, y: number, w: number, h: number): Float32Array } }, w: number, h: number): Raster {
  const data = l.raster.read(0, 0, w, h);
  for (let i = 0; i < data.length; i += 4) { data[i] = toLinear(data[i]!); data[i + 1] = toLinear(data[i + 1]!); data[i + 2] = toLinear(data[i + 2]!); }
  return { width: w, height: h, data, space: "srgb" };
}

/** Auto Tone / Contrast / Color: the engine picks the ops from the image, they are applied to the layer as one step. */
async function auto(ed: Editor, which: "tone" | "contrast" | "color"): Promise<void> {
  const doc = ed.doc, l = doc?.active;
  if (!doc || !l || !hasRaster(l)) return;
  const r = linearOf(l, doc.width, doc.height);
  let ops: ImageOp[];
  if (which === "color") ops = [...(await import("../../../image/ops/auto-white-balance.ts")).autoWhiteBalance(r)];
  else {
    const all = (await import("../../../image/ops/auto-tone.ts")).autoTone(r);
    ops = which === "contrast" ? all.filter((o) => o.type === "levels" || o.type === "contrast") : all;
  }
  const label = which === "tone" ? "Auto Tone" : which === "contrast" ? "Auto Contrast" : "Auto Color";
  if (!ops.length) { ed.announce(`${label}: no change`); return; }
  ed.change(label, () => { for (const op of ops) applyOp(doc, l, op.type, op.params as Record<string, unknown>); });
}

export function areaCommands(): EditorCommand[] {
  const c = (id: string, label: string, run: EditorCommand["run"]): EditorCommand => ({ id, label, run, hidden: true, enabled: (ed) => !!ed.doc });
  return [
    c("canvas.rotate", "Rotate Canvas", (ed, deg) => { const d = ed.doc; if (d) rotateCanvas(d, Number(deg) || 0, { color: untrack(ed.bg) }); }),
    c("canvas.flip", "Flip Canvas", (ed, axis) => { const d = ed.doc; if (d) flipCanvas(d, axis === "v" ? "v" : "h"); }),
    c("canvas.cropToSelection", "Crop", (ed) => { const d = ed.doc, b = d?.selection?.bounds(); if (d && b) crop(d, b); }),
    c("canvas.revealAll", "Reveal All", (ed) => { const d = ed.doc; if (d) revealAll(d); }),
    c("transform.again", "Transform Again", (ed) => { const d = ed.doc; if (d && !transformAgainCommand(d)) ed.announce("Nothing to repeat"); }),
    c("adjust.autoTone", "Auto Tone", (ed) => auto(ed, "tone")),
    c("adjust.autoContrast", "Auto Contrast", (ed) => auto(ed, "contrast")),
    c("adjust.autoColor", "Auto Color", (ed) => auto(ed, "color")),
    c("smart.convert", "Convert to Smart Object", (ed) => { const d = ed.doc; if (d) convertToSmart(d); }),
    c("smart.edit", "Edit Contents", (ed) => {
      const d = ed.doc, l = d?.active;
      const child = d && l?.kind === "smart" ? editContents(d, l.id) : null;
      if (child) ed.addDoc(child);
    }),
    c("layer.rasterizeNow", "Rasterize Layer", (ed) => {
      const d = ed.doc, l = d?.active;
      if (!d || !l) return;
      if (l.kind === "smart") rasterizeSmart(d, l.id);
      else if (l.kind === "shape") rasterizeShape(d, l.id);
      else if (l.kind === "text") rasterizeType(d, l.id);
    }),
    c("move.align", "Align Layers", (ed, edge) => { const d = ed.doc; if (d && typeof edge === "string") alignLayers(d, d.selected, edge as AlignEdge); }),
    c("select.transformSel", "Transform Selection", (ed, t) => {
      const d = ed.doc;
      if (!d?.selection) return;
      if (t && typeof t === "object") transformSelection(d, t as Parameters<typeof transformSelection>[1]);
      else ed.setTool("transform");
    }),
    c("select.subjectNow", "Select Subject", (ed) => { const d = ed.doc; if (d) return selectSubject(d, { ai: ed.shared.ai as NonNullable<Parameters<typeof selectSubject>[1]>["ai"] }); }),
    c("select.skyNow", "Select Sky", (ed) => { const d = ed.doc; if (d) return selectSky(d, { ai: ed.shared.ai as NonNullable<Parameters<typeof selectSky>[1]>["ai"] }); }),
    c("select.focus", "Focus Area", (ed) => { const d = ed.doc; if (d) selectFocusArea(d); }),
  ];
}
