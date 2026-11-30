// .editor.json → the visual editor of a form editor definition (march.editor/1) (march/editors/types). The left side
// edits what the definition says: its title (and Turkish title), the files it opens, and its fields one by one (key,
// kind, titles, default, widget, required, choices); the right side is the form those fields make, live, filled with
// their defaults, so a field's look is seen while it is defined. Keys and kinds the list does not know (a nested
// schema written by hand) are kept as they are.
import { h } from "../../dom/h.ts";
import { signal, computed, untrack } from "../../core/reactive.ts";
import { t } from "../../core/i18n.ts";
import { Alert } from "../../components/feedback/alert/index.ts";
import { FormFields, FormEditor, readEditorDef, defaultsOf, WIDGETS, type EditorDef, type EditorSchema } from "../form.ts";
import { createEditorDoc, DocGuard, stableJson, type AppFile, type EditorMountContext, type EditorDoc } from "../index.ts";

type Obj = Record<string, unknown>;
/** A field as the list edits it. */
export interface FieldRow { key: string; kind: string; title?: string; tr?: string; description?: string; default?: string; widget?: string; required?: boolean; choices?: string[]; rest?: Obj }
const KINDS = ["string", "number", "integer", "boolean", "choice", "list", "date", "color"];

/** Schema properties → rows. */
export function fieldRows(schema: EditorSchema): FieldRow[] {
  const req = new Set(schema.required ?? []);
  return Object.entries(schema.properties ?? {}).map(([key, s]) => {
    const { type, title, "x-tr": tr, description, default: def, widget, enum: en, format, items, ...rest } = s as EditorSchema & Obj;
    const kind = en ? "choice" : format === "date" ? "date" : format === "color" ? "color" : type === "array" && (items as EditorSchema | undefined)?.type === "string" && !(items as EditorSchema).enum ? "list" : typeof type === "string" && KINDS.includes(type) ? type : "string";
    const known = KINDS.includes(String(type)) || en || type === "array";
    const row: FieldRow = { key, kind };
    if (title) row.title = title;
    if (tr) row.tr = tr;
    if (description) row.description = description;
    if (def !== undefined) row.default = typeof def === "string" ? def : JSON.stringify(def);
    if (widget) row.widget = widget;
    if (req.has(key)) row.required = true;
    if (en) row.choices = en.map(String);
    const keep: Obj = { ...rest };
    if (!known) { if (type !== undefined) keep["type"] = type; if (items !== undefined) keep["items"] = items; }
    if (Object.keys(keep).length) row.rest = keep;
    return row;
  });
}
/** Rows → schema properties (+ required). */
export function schemaOfRows(rows: readonly FieldRow[]): EditorSchema {
  const properties: Record<string, EditorSchema> = {}, required: string[] = [];
  for (const r of rows) {
    if (!/^[A-Za-z_][\w-]*$/.test(r.key) || properties[r.key]) continue;
    const s: Obj = { ...(r.rest ?? {}) };
    if (r.kind === "choice") { s["type"] = "string"; s["enum"] = r.choices?.length ? r.choices : ["a", "b"]; }
    else if (r.kind === "list") { s["type"] = "array"; s["items"] = { type: "string" }; }
    else if (r.kind === "date") { s["type"] = "string"; s["format"] = "date"; }
    else if (r.kind === "color") { s["type"] = "string"; s["format"] = "color"; }
    else if (!s["type"]) s["type"] = r.kind;
    if (r.title) s["title"] = r.title;
    if (r.tr) s["x-tr"] = r.tr;
    if (r.description) s["description"] = r.description;
    if (r.widget) s["widget"] = r.widget;
    if (r.default !== undefined && r.default !== "") {
      const ty = s["type"];
      s["default"] = ty === "number" || ty === "integer" ? Number(r.default) : ty === "boolean" ? r.default === "true" : ty === "array" ? (() => { try { return JSON.parse(r.default!); } catch { return []; } })() : r.default;
    }
    if (r.required) required.push(r.key);
    properties[r.key] = s as EditorSchema;
  }
  return { type: "object", ...(required.length ? { required } : {}), properties };
}

const META: EditorSchema = { type: "object", required: ["title"], properties: {
  title: { type: "string", title: "Title", "x-tr": "Başlık" },
  "x-tr": { type: "string", title: "Turkish title", "x-tr": "Türkçe başlık" },
  description: { type: "string", title: "Description", "x-tr": "Açıklama", widget: "textarea" },
  group: { type: "string", title: "New-file group", "x-tr": "Yeni dosya grubu" },
  suffix: { type: "array", title: "Opens files ending with", "x-tr": "Açtığı dosya sonekleri", items: { type: "string" } },
} };
const fieldSchema = (): EditorSchema => ({ type: "object", properties: { fields: { type: "array", title: "Fields", "x-tr": "Alanlar", items: { type: "object", required: ["key"], properties: {
  key: { type: "string", title: "Key", "x-tr": "Anahtar", pattern: "^[A-Za-z_][\\w-]*$" },
  kind: { type: "string", title: "Kind", "x-tr": "Tür", enum: KINDS, default: "string" },
  title: { type: "string", title: "Title", "x-tr": "Başlık" },
  tr: { type: "string", title: "Turkish title", "x-tr": "Türkçe başlık" },
  default: { type: "string", title: "Default", "x-tr": "Varsayılan" },
  widget: { type: "string", title: "Widget", "x-tr": "Denetim", enum: ["", "text", "textarea", "slider", "segmented", "select", ...Object.keys(WIDGETS)] },
  required: { type: "boolean", title: "Required", "x-tr": "Zorunlu" },
  choices: { type: "array", title: "Choices", "x-tr": "Seçenekler", items: { type: "string" } },
  description: { type: "string", title: "Help", "x-tr": "Yardım" },
} } } } });

function DefEditor(props: { doc: EditorDoc<Obj>; value: () => Obj }): Element {
  const { doc, value } = props;
  const check = computed(() => readEditorDef(value()));
  const def = computed(() => check().def);
  const sample = signal<Obj>({});
  // the sample restarts from the defaults whenever the fields change
  const fieldsKey = computed(() => JSON.stringify((value()["schema"] as EditorSchema | undefined)?.properties ?? {}));
  const meta = (): Obj => { const v = value(); return { title: v["title"], "x-tr": v["x-tr"], description: v["description"], group: v["group"], suffix: (v["match"] as { suffix?: string[] } | undefined)?.suffix ?? [] }; };
  const setMeta = (m: Obj): void => doc.update((v) => {
    const next: Obj = { ...v, title: m["title"] ?? "", match: { ...(v["match"] as Obj | undefined), suffix: m["suffix"] ?? [] } };
    for (const k of ["x-tr", "description", "group"]) { if (m[k]) next[k] = m[k]; else delete next[k]; }
    return next;
  }, { label: t`Edit editor`, merge: "meta" });
  const rows = (): Obj => ({ fields: fieldRows((value()["schema"] as EditorSchema | undefined) ?? { type: "object" }) });
  const setRows = (r: Obj): void => doc.update((v) => ({ ...v, schema: { ...(v["schema"] as Obj | undefined), ...schemaOfRows((r["fields"] as FieldRow[] | undefined) ?? []) } }), { label: t`Edit fields`, merge: "fields" });
  return h("div", { class: "m-ed-split" },
    h("div", { class: "m-ed-pad" },
      () => (check().errors.length ? h(Alert, { tone: "warning", title: t`Not usable yet` }, check().errors.join(" ")) : null),
      h(FormFields, { schema: META, value: meta, onChange: setMeta, label: t`Editor`, compact: true }),
      h(FormFields, { schema: fieldSchema(), value: rows, onChange: setRows, label: t`Fields`, compact: true })),
    h("div", { class: "m-ed-pad m-ed-def-preview", "aria-label": t`Form preview` }, () => {
      const d = def();
      fieldsKey();
      if (!d) return null;
      untrack(() => sample.set((defaultsOf(d.schema) as Obj) ?? {}));
      return untrack(() => h(FormEditor, { def: { ...d, view: undefined } as unknown as EditorDef, value: sample, onChange: (v: Obj) => sample.set(v) }));
    }));
}

/** A *.editor.json file in its visual editor. */
export function EditorDefFile(props: { file: AppFile; ctx: EditorMountContext }): unknown {
  const doc = createEditorDoc<Obj>(props.file, {
    parse: (text) => { const v = JSON.parse(text) as Obj; if (!v || typeof v !== "object" || Array.isArray(v)) throw new Error(t`An editor definition is a JSON object.`); return v; },
    serialize: (v) => stableJson(v, { order: ["format", "id", "title", "x-tr", "description", "icon", "group", "match", "schema", "ui", "view", "type", "required", "properties"] }),
  });
  return h(DocGuard as (p: Record<string, unknown>) => unknown, { doc, ctx: props.ctx, children: (value: () => Obj) => h(DefEditor, { doc, value }) });
}
