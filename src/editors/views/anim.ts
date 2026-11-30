// .anim.json → KeyframeTimeline (march/editors/types). The file is a timeline model: a duration and tracks (one
// property of one target each) with keyframes; the timeline plays it on its stage with the motion engine's easings.
import { h } from "../../dom/h.ts";
import { t } from "../../core/i18n.ts";
import { KeyframeTimeline } from "../../components/composite/keyframe-timeline/index.ts";
import type { TimelineModel } from "../../components/composite/keyframe-timeline/model.ts";
import { createEditorDoc, DocGuard, stableJson, type AppFile, type EditorMountContext } from "../index.ts";

const PROPS = new Set(["x", "y", "scale", "rotate", "opacity"]);
/** Checks a parsed timeline (readable reason, or null). */
export function checkTimeline(v: unknown): string | null {
  const m = v as Partial<TimelineModel> | null;
  if (!m || typeof m !== "object" || typeof m.duration !== "number" || m.duration <= 0) return t`"duration" (ms, above 0) is required.`;
  if (!Array.isArray(m.tracks)) return t`"tracks" must be a list.`;
  for (const tr of m.tracks) {
    if (!tr || typeof tr.id !== "string" || typeof tr.target !== "string" || !PROPS.has(tr.prop)) return t`Every track needs id, target and prop (x, y, scale, rotate, opacity).`;
    if (!Array.isArray(tr.keys) || tr.keys.some((k) => typeof k?.at !== "number" || typeof k?.value !== "number")) return t`Track ${tr.id}: keys are { at, value }.`;
  }
  return null;
}

/** A .anim.json file in the keyframe timeline. */
export function AnimFile(props: { file: AppFile; ctx: EditorMountContext }): unknown {
  const doc = createEditorDoc<TimelineModel>(props.file, {
    parse: (text) => { const v = JSON.parse(text) as TimelineModel; const e = checkTimeline(v); if (e) throw new Error(e); return v; },
    serialize: (m) => stableJson(m, { order: ["duration", "tracks", "id", "target", "prop", "color", "keys", "at", "value", "easing"] }),
  });
  return h(DocGuard as (p: Record<string, unknown>) => unknown, {
    doc, ctx: props.ctx,
    children: (value: () => TimelineModel) => h("div", { class: "m-ed-pad" },
      h(KeyframeTimeline, { get value() { return value(); }, onChange: (m: TimelineModel) => doc.set(structuredClone(m), { label: t`Edit animation`, merge: "anim" }), loop: true })),
  });
}
