// The Adjustments panel: a grid of adjustment-layer buttons (icon + name) mapped to the image engine's op ids, and a few
// named presets. A click adds the adjustment layer above the active layer (one undo step) and shows Properties. An op
// the engine does not have is a disabled button saying so.
import { signal } from "../../../../core/reactive.ts";
import { h } from "../../../../dom/h.ts";
import { t } from "../../../../core/i18n.ts";
import { Button } from "../../../actions/button/index.ts";
import { SectionLabel } from "../../../typography/section-label/index.ts";
import { getFilter, defaultParams, type AdjustmentLayer } from "../../../../image/doc/index.ts";
import { defineIcon, svgIcon, type IconDef } from "../../../../icons/svg.ts";
import type { Editor } from "../editor.ts";
import { forActive } from "./common.ts";

export interface AdjustmentDef {
  /** The engine op id. */
  id: string;
  /** English name (translated by the UI). */
  label: string;
  icon: IconDef;
  /** Loads the op module when it is not registered yet (each op is its own module). */
  load?: (() => Promise<unknown>) | undefined;
  /** Starting parameters (defaults of the op otherwise). */
  params?: Record<string, unknown> | undefined;
}

const I = (name: string, d: string[]): IconDef => defineIcon(`pe-adj-${name}`, d);

/** Adjustment buttons → engine op ids (ops missing from the engine are shown disabled). */
export const ADJUSTMENTS: AdjustmentDef[] = [
  { id: "brightness", label: "Brightness", icon: I("brightness", ["o:12,12,4", "M12 3v2", "M12 19v2", "M3 12h2", "M19 12h2", "M5.6 5.6l1.4 1.4", "M17 17l1.4 1.4", "M5.6 18.4L7 17", "M17 7l1.4-1.4"]), load: () => import("../../../../image/ops/brightness.ts") },
  { id: "contrast", label: "Contrast", icon: I("contrast", ["o:12,12,8", "M12 4v16a8 8 0 0 0 0-16z"]), load: () => import("../../../../image/ops/contrast.ts") },
  { id: "levels", label: "Levels", icon: I("levels", ["M3 20h18", "M5 20l4-9 3 5 3-8 4 12"]) },
  { id: "curves", label: "Curves", icon: I("curves", ["b:3,3,18,18,2", "M3 21C9 21 9 3 21 3"]) },
  { id: "exposure", label: "Exposure", icon: I("exposure", ["b:3,3,18,18,2", "M3 21L21 3", "M6 8h4", "M8 6v4", "M14 16h4"]), load: () => import("../../../../image/ops/exposure.ts") },
  { id: "vibrance", label: "Vibrance", icon: I("vibrance", ["M12 3l9 16H3z", "M12 9v6"]), load: () => import("../../../../image/ops/vibrance.ts") },
  { id: "hue", label: "Hue", icon: I("hue", ["o:12,12,8", "M12 4a8 8 0 0 1 6.9 12", "M12 12l6.9 4"]), load: () => import("../../../../image/ops/hue.ts") },
  { id: "saturation", label: "Saturation", icon: I("saturation", ["M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z", "M9 14h6"]), load: () => import("../../../../image/ops/saturation.ts") },
  { id: "color-balance", label: "Color Balance", icon: I("color-balance", ["M12 4v16", "M5 8h14", "M5 8l-2 6h4z", "M19 8l-2 6h4z"]) },
  { id: "black-white", label: "Black & White", icon: I("bw", ["b:3,5,18,14,2", "M12 5v14"]) },
  { id: "photo-filter", label: "Photo Filter", icon: I("photo-filter", ["b:3,7,18,12,2", "o:12,13,3.5", "M8 7l1.5-3h5L16 7"]) },
  { id: "channel-mixer", label: "Channel Mixer", icon: I("channel-mixer", ["M6 4v16", "M12 4v16", "M18 4v16", "M4 9h4", "M10 15h4", "M16 7h4"]) },
  { id: "color-lookup", label: "Color Lookup", icon: I("color-lookup", ["b:3,3,8,8,1", "b:13,3,8,8,1", "b:3,13,8,8,1", "b:13,13,8,8,1"]) },
  { id: "invert", label: "Invert", icon: I("invert", ["b:3,3,18,18,2", "M3 21L21 3"]) },
  { id: "posterize", label: "Posterize", icon: I("posterize", ["M3 20h4v-5h4v-5h4V5h6"]) },
  { id: "threshold", label: "Threshold", icon: I("threshold", ["b:3,3,18,18,2", "M3 12h18"]) },
  { id: "gradient-map", label: "Gradient Map", icon: I("gradient-map", ["b:3,7,18,10,2", "M8 7v10", "M13 7v10"]) },
  { id: "selective-color", label: "Selective Color", icon: I("selective-color", ["o:9,10,5", "o:15,10,5", "o:12,15,5"]) },
  { id: "temperature", label: "Temperature", icon: I("temperature", ["M10 4a2 2 0 0 1 4 0v10a4 4 0 1 1-4 0z", "M12 10v6"]), load: () => import("../../../../image/ops/temperature.ts") },
  { id: "tint", label: "Tint", icon: I("tint", ["M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"]), load: () => import("../../../../image/ops/tint.ts") },
  { id: "shadows", label: "Shadows", icon: I("shadows", ["o:12,12,8", "M12 4a8 8 0 0 0 0 16"]), load: () => import("../../../../image/ops/shadows.ts") },
  { id: "highlights", label: "Highlights", icon: I("highlights", ["o:12,12,8", "M12 4a8 8 0 0 1 0 16"]), load: () => import("../../../../image/ops/highlights.ts") },
  { id: "whites", label: "Whites", icon: I("whites", ["M4 18h16", "M6 14h12", "M8 10h8"]), load: () => import("../../../../image/ops/whites.ts") },
  { id: "blacks", label: "Blacks", icon: I("blacks", ["M4 6h16", "M6 10h12", "M8 14h8"]), load: () => import("../../../../image/ops/blacks.ts") },
];

/** Named presets: one or more adjustment layers (more than one go into a group). */
export interface AdjustmentPreset { name: string; layers: { id: string; params: Record<string, unknown> }[] }
export const PRESETS: AdjustmentPreset[] = [
  { name: "Brighten", layers: [{ id: "exposure", params: { amount: 0.5 } }] },
  { name: "Punchy", layers: [{ id: "contrast", params: { amount: 25 } }, { id: "vibrance", params: { amount: 30 } }] },
  { name: "Warm", layers: [{ id: "temperature", params: { amount: 30 } }] },
  { name: "Cool", layers: [{ id: "temperature", params: { amount: -30 } }] },
  { name: "Muted", layers: [{ id: "saturation", params: { amount: -40 } }, { id: "contrast", params: { amount: -10 } }] },
  { name: "Lift Shadows", layers: [{ id: "shadows", params: { amount: 40 } }, { id: "highlights", params: { amount: -20 } }] },
];

const byId = (id: string): AdjustmentDef | undefined => ADJUSTMENTS.find((a) => a.id === id);
/** The engine has (or can load) this op. */
export const adjustmentAvailable = (a: AdjustmentDef | string): boolean => { const d = typeof a === "string" ? byId(a) : a; const id = typeof a === "string" ? a : a.id; return !!getFilter(id) || !!d?.load; };
async function ensure(id: string): Promise<boolean> {
  if (getFilter(id)) return true;
  const d = byId(id);
  if (!d?.load) return false;
  try { await d.load(); } catch { return false; }
  return !!getFilter(id);
}

/** Show a panel (the shell provides `ed.shared.showPanel` or a DockLayout api in `ed.shared.dock`). */
export function showPanel(ed: Editor, id: string): void {
  const show = ed.shared.showPanel as ((id: string) => void) | undefined;
  if (show) show(id);
  else (ed.shared.dock as { open?: (id: string) => void } | undefined)?.open?.(id);
}

/** Add an adjustment layer above the active layer (one undo step) and show Properties. */
export async function addAdjustment(ed: Editor, a: AdjustmentDef | string, params?: Record<string, unknown>): Promise<AdjustmentLayer | null> {
  const def = typeof a === "string" ? byId(a) : a;
  const id = typeof a === "string" ? a : a.id;
  if (!(await ensure(id))) { ed.announce(t`${t(def?.label ?? id)}: not available`); return null; }
  const label = def?.label ?? id;
  const l = ed.change(label, (d) => d.add(d.newAdjustment(id, { ...defaultParams(id), ...(def?.params ?? {}), ...(params ?? {}) }, d.nextName(label))));
  if (!l) return null;
  ed.announce(t`${t(label)} adjustment layer added`);
  showPanel(ed, "properties");
  return l;
}

/** Add a preset (several layers go into a group named after it). */
export async function addPreset(ed: Editor, p: AdjustmentPreset): Promise<void> {
  for (const x of p.layers) if (!(await ensure(x.id))) { ed.announce(t`${t(p.name)}: not available`); return; }
  ed.change(p.name, (d) => {
    const made = p.layers.map((x) => d.add(d.newAdjustment(x.id, { ...defaultParams(x.id), ...x.params }, t(byId(x.id)?.label ?? x.id))));
    if (made.length > 1) { const g = d.group(made.map((m) => m.id), t(p.name)); if (g) g.blend = "pass-through"; }
  });
  ed.announce(t`Preset ${t(p.name)} added`);
  showPanel(ed, "properties");
}

export default function AdjustmentsPanel(ed: Editor): Element {
  return forActive(ed, "m-pe-adjustments", t`Adjustments`, () => {
    const busy = signal(false);
    const run = (fn: () => Promise<unknown>): void => { if (busy.peek()) return; busy.set(true); void fn().finally(() => busy.set(false)); };
    return [
      h(SectionLabel, { label: t`Add an adjustment`, size: "sm" }),
      h("div", { class: "m-pe-adjgrid", role: "group", "aria-label": t`Adjustment layers` },
        ...ADJUSTMENTS.map((a) => {
          const ok = adjustmentAvailable(a);
          return h(Button, {
            size: "sm", variant: "ghost", class: "m-pe-adjbtn", disabled: () => !ok || busy(),
            "m:tip": ok ? t(a.label) : t`${t(a.label)}: not available`, "aria-label": ok ? t(a.label) : t`${t(a.label)}: not available`,
            onClick: () => run(() => addAdjustment(ed, a)),
          }, svgIcon(a.icon, "m-svg m-pe-adjicon"), h("span", { class: "m-pe-adjname" }, t(a.label)));
        }),
      ),
      h(SectionLabel, { label: t`Presets`, size: "sm" }),
      h("div", { class: "m-pe-adjpresets", role: "group", "aria-label": t`Adjustment presets` },
        ...PRESETS.map((p) => {
          const ok = p.layers.every((x) => adjustmentAvailable(x.id));
          return h(Button, { size: "sm", variant: "secondary", class: "m-pe-adjpreset", disabled: () => !ok || busy(), onClick: () => run(() => addPreset(ed, p)) }, t(p.name));
        }),
      ),
    ];
  });
}
