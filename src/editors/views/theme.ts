// .theme.json → ThemeEditor (march/editors/types). The file holds a ThemeEditor draft (light and dark colors, type,
// shape, style, motion); the editor's own preview shows it live, and every change is written back as stable JSON.
import { h } from "../../dom/h.ts";
import { t } from "../../core/i18n.ts";
import { ThemeEditor, normalizeDraft, type ThemeDraft } from "../../components/composite/theme-editor/index.ts";
import { createEditorDoc, DocGuard, stableJson, type AppFile, type EditorMountContext } from "../index.ts";

/** A .theme.json file in the theme editor. */
export function ThemeFile(props: { file: AppFile; ctx: EditorMountContext }): unknown {
  const doc = createEditorDoc<ThemeDraft>(props.file, {
    parse: (text) => normalizeDraft(JSON.parse(text)) ?? (() => { throw new Error(t`A theme needs "light" and "dark" colors.`); })(),
    serialize: (d) => stableJson(d, { order: ["name", "light", "dark", "type", "shape", "style", "motion"] }),
  });
  return h(DocGuard as (p: Record<string, unknown>) => unknown, {
    doc, ctx: props.ctx,
    children: (value: () => ThemeDraft) => h(ThemeEditor, { get value() { return value(); }, onChange: (d: ThemeDraft) => doc.set(d, { label: t`Edit theme`, merge: "theme" }), storageKey: false }),
  });
}
