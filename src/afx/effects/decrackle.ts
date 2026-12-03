// Decrackle: crackle is many tiny clicks (worn vinyl, a dirty contact). The declick core with a softer detector (higher
// sensitivity), short runs only and a little smoothing over each repaired spot.
import { defineAudioEffect } from "../effect.ts";
import { blockEffect } from "../ar.ts";
import { clickRepairDsp, type DeclickParams } from "./declick.ts";

export const decrackle = defineAudioEffect<DeclickParams>({
  type: "decrackle",
  label: "Decrackle",
  group: "repair",
  desc: "Removes crackle: many small clicks, as on worn vinyl.",
  defaults: { sensitivity: 0.82, width: 0.4, smooth: 0.5 },
  params: {
    sensitivity: { min: 0, max: 1, step: 0.01 },
    width: { min: 0.05, max: 1.5, step: 0.05, unit: "ms", label: "Longest crackle" },
    smooth: { min: 0, max: 1, step: 0.01, label: "Smoothing" },
  },
  identity: (p) => p.sensitivity <= 0 && p.smooth <= 0,
  create: (ctx, p) => blockEffect(ctx, "decrackle", { clickRepairDsp }, p),
});
