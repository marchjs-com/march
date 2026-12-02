// march/editors/form: declarative form editors (`*.editor.json`, format "march.editor/1").
//
//   {
//     "format": "march.editor/1",
//     "title": "SEO", "x-tr": "Arama motoru", "match": { "suffix": [".seo.json"] },
//     "schema": { "type": "object", "required": ["title"], "properties": {
//       "title": { "type": "string", "title": "Title", "x-tr": "Başlık", "maxLength": 60, "default": "My page" },
//       "image": { "type": "string", "title": "Share image", "widget": "asset" },
//       "color": { "type": "string", "format": "color", "default": "#f2801f" }
//     } },
//     "ui": { "order": ["title", "color"], "groups": [{ "title": "Sharing", "fields": ["image"] }] },
//     "view": { "component": "Card", "props": { "title": "$.title" } }
//   }
//
// A JSON Schema plus `ui` (order, groups, widgets) draws a form with PropertyGrid, the same rows the Options panels and
// the designer's inspector draw: one source of truth for "an object edited with March controls". The widget of a
// field is guessed from its schema (enum → Segmented / Select, boolean → Toggle, format "color" → ColorInput, "date" →
// DatePicker …) or named (`"widget": "curve"` → EasingCurveEditor, "gradient", "code", "mask", "icon", "asset" …);
// heavy widgets load on first use. Validation is validateJson's (the TreeEditor's); a new file starts from the
// defaults. `editorJsonType(def)` makes a file type of it; `editorJsonPlugin` turns every *.editor.json of a project
// into a file type while it exists. HADİ Studio's "hadi.editor/1" files are read too (same shape, Turkish titles).
import { untrack, effect, onCleanup } from "../core/reactive.ts";
import { h } from "../dom/h.ts";
import { lazy } from "../dom/lazy.ts";
import { t, locale } from "../core/i18n.ts";
import type { PropertySpec, PropertyControl } from "../components/composite/property-grid/index.ts";
import { validateJson, type JsonSchema } from "../components/composite/tree-editor/json-path.ts";
import { defineFileType, stableJson, type FileTypeSpec } from "./index.ts";
import type * as UI from "./form-ui.ts";
export type { FormFieldsProps, FormEditorProps, FormFileProps, ViewResolver } from "./form-ui.ts";
type ViewResolver = UI.ViewResolver;

/** The format name of a form editor definition. */
export const EDITOR_FORMAT = "march.editor/1";
/** HADİ Studio's format, read through the adapter. */
export const HADI_EDITOR_FORMAT = "hadi.editor/1";

/** A schema node of a form editor: JSON Schema with titles, defaults and the widget to use. */
export interface EditorSchema extends Omit<JsonSchema, "properties" | "items" | "additionalProperties" | "format"> {
  /** JSON Schema formats (email, uri, date, date-time) and the form's own (color, time, password). */
  format?: string;
  title?: string;
  /** Turkish title (used when the locale is Turkish). */
  "x-tr"?: string;
  description?: string;
  default?: unknown;
  /** The control: a name from `WIDGETS` ("color", "curve", "code"…), or `{ widget, …options }` in `ui.widgets`. */
  widget?: string;
  /** Options handed to the widget (mask, lang, rows, step, unit, placeholder…). */
  options?: Record<string, unknown>;
  properties?: Readonly<Record<string, EditorSchema>>;
  items?: EditorSchema;
  additionalProperties?: boolean | EditorSchema;
  step?: number;
  unit?: string;
}
/** A form group: a title and the fields in it. */
export interface EditorGroup { title: string; "x-tr"?: string; fields: readonly string[] }
/** A form editor definition (`*.editor.json`). */
export interface EditorDef {
  format: typeof EDITOR_FORMAT;
  /** File type id (default: from the suffix). */
  id?: string;
  title: string;
  "x-tr"?: string;
  description?: string;
  icon?: string;
  /** Its "new file" dialog group. */
  group?: string;
  /** The files it opens (suffixes such as ".seo.json", or exact names). */
  match?: { suffix?: readonly string[]; names?: readonly string[] };
  schema: EditorSchema;
  ui?: { order?: readonly string[]; groups?: readonly EditorGroup[]; widgets?: Readonly<Record<string, string | { widget: string; [k: string]: unknown }>> };
  /** A live preview beside the form: a component name and its props (`"$.title"` reads a field; anything else is literal). */
  view?: { component: string; props?: Readonly<Record<string, unknown>> };
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const tr = (): boolean => /^tr/i.test(locale());
/** A node's title in the current locale. */
export const titleOf = (s: { title?: string; "x-tr"?: string } | undefined, key = ""): string => (tr() && s?.["x-tr"] ? s["x-tr"] : s?.title) || key;

/** Reads a definition (text or object): the definition, or why it cannot be used. hadi.editor/1 is adapted. */
export function readEditorDef(src: unknown): { def: EditorDef | null; errors: string[] } {
  let v: unknown = src;
  if (typeof src === "string") { try { v = JSON.parse(src); } catch (e) { return { def: null, errors: [String((e as Error).message)] }; } }
  if (!isObj(v)) return { def: null, errors: [t`An editor definition is a JSON object.`] };
  const errors: string[] = [];
  let d = v as Record<string, unknown>;
  if (d["format"] === HADI_EDITOR_FORMAT) d = fromHadi(d);
  if (d["format"] !== EDITOR_FORMAT) errors.push(t`"format" must be "${EDITOR_FORMAT}".`);
  if (typeof d["title"] !== "string" || !d["title"]) errors.push(t`"title" is required.`);
  const s = d["schema"];
  if (!isObj(s) || s["type"] !== "object" || !isObj(s["properties"])) errors.push(t`"schema" must be { "type": "object", "properties": { … } }.`);
  const m = d["match"];
  if (m !== undefined && (!isObj(m) || ![m["suffix"], m["names"]].some((x) => Array.isArray(x) && x.every((y) => typeof y === "string")))) errors.push(t`"match" needs "suffix" or "names" (lists of text).`);
  return errors.length ? { def: null, errors } : { def: d as unknown as EditorDef, errors };
}
/** hadi.editor/1 → march.editor/1: the same schema; its titles are Turkish, its `suffix` moves into `match`. */
function fromHadi(d: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = { ...d, format: EDITOR_FORMAT };
  if (typeof d["title"] === "string") out["x-tr"] = d["title"];
  if (typeof d["desc"] === "string" && !d["description"]) out["description"] = d["desc"];
  if (typeof d["suffix"] === "string" && !d["match"]) out["match"] = { suffix: [d["suffix"]] };
  const mark = (s: unknown): unknown => {
    if (!isObj(s)) return s;
    const c: Record<string, unknown> = { ...s };
    if (typeof s["title"] === "string" && !s["x-tr"]) c["x-tr"] = s["title"];
    if (isObj(s["properties"])) c["properties"] = Object.fromEntries(Object.entries(s["properties"]).map(([k, x]) => [k, mark(x)]));
    if (isObj(s["items"])) c["items"] = mark(s["items"]);
    return c;
  };
  out["schema"] = mark(d["schema"]);
  return out;
}

/** The starting value of a schema: every default, nested objects filled, required texts empty. */
export function defaultsOf(s: EditorSchema | undefined): unknown {
  if (!s) return null;
  if (s.default !== undefined) return structuredClone(s.default);
  const type = Array.isArray(s.type) ? s.type[0] : s.type;
  if (type === "object" || s.properties) {
    const o: Record<string, unknown> = {};
    for (const [k, p] of Object.entries(s.properties ?? {})) { const v = defaultsOf(p); if (v !== undefined && (v !== null || s.required?.includes(k))) o[k] = v ?? ""; }
    return o;
  }
  if (type === "array") return [];
  if (s.enum?.length) return s.required ? s.enum[0] : undefined;
  if (type === "boolean") return false;
  if (type === "number" || type === "integer") return s.minimum ?? undefined;
  if (type === "string") return undefined;
  return undefined;
}

// ------------------------------------------------------------------------------------------------- widgets
/** The controls a field can name (`"widget": "…"`): PropertyGrid's own and March components; add your own with
 *  `registerWidget`. A control gets `value` (getter), `setValue`, `id`, `labelledby` and the field's options. */
export const WIDGETS: Record<string, PropertyControl> = {
  date: lazy(() => import("../components/forms/date-picker/index.ts"), { pick: "DatePicker", placeholder: "form" }) as PropertyControl,
  time: lazy(() => import("../components/forms/time-input/index.ts"), { pick: "TimeInput", placeholder: "form" }) as PropertyControl,
  datetime: lazy(() => import("../components/forms/date-time-input/index.ts"), { pick: "DateTimeInput", placeholder: "form" }) as PropertyControl,
  password: lazy(() => import("../components/forms/password-input/index.ts"), { pick: "PasswordInput", placeholder: "form" }) as PropertyControl,
  list: lazy(() => import("../components/forms/list-editor/index.ts"), { pick: "ListEditor", placeholder: "form" }) as PropertyControl,
  map: lazy(() => import("../components/forms/key-value-editor/index.ts"), { pick: "KeyValueEditor", placeholder: "form" }) as PropertyControl,
  multi: lazy(() => import("../components/forms/multi-select/index.ts"), { pick: "MultiSelect", placeholder: "form" }) as PropertyControl,
  rating: lazy(() => import("../components/forms/rating/index.ts"), { pick: "Rating", placeholder: "form" }) as PropertyControl,
  icon: lazy(() => import("../components/forms/icon-picker/index.ts"), { pick: "IconPicker", placeholder: "form" }) as PropertyControl,
  curve: lazy(() => import("../components/motion/easing-curve-editor/index.ts"), { pick: "EasingCurveEditor", placeholder: "card", height: "16rem" }) as PropertyControl,
  gradient: lazy(() => import("../components/composite/gradient-editor/index.ts"), { pick: "GradientEditor", placeholder: "card", height: "14rem" }) as PropertyControl,
  code: lazy(() => import("../components/composite/source-editor/index.ts"), { pick: "SourceEditor", placeholder: "card", height: "10rem" }) as PropertyControl,
  json: lazy(() => import("../components/composite/json-editor/index.ts"), { pick: "JsonEditor", placeholder: "card", height: "10rem" }) as PropertyControl,
  mask: lazy(() => import("../components/forms/text-input/index.ts"), { pick: "TextInput", placeholder: "form" }) as PropertyControl,
};
/** Adds (or replaces) a named widget for every form editor. */
export function registerWidget(name: string, control: PropertyControl): () => void {
  const before = WIDGETS[name];
  WIDGETS[name] = control;
  return () => { if (before) WIDGETS[name] = before; else delete WIDGETS[name]; };
}
const GRID_TYPES = new Set(["text", "textarea", "number", "int", "slider", "switch", "select", "segmented", "color"]);

/** The widget a schema node gets when it names none. */
export function widgetOf(s: EditorSchema): string {
  if (s.widget) return s.widget;
  const type = Array.isArray(s.type) ? s.type[0] : s.type;
  if (s.enum) return s.enum.length <= 4 && s.enum.every((x) => String(x).length <= 12) ? "segmented" : "select";
  if (type === "boolean") return "switch";
  if (type === "integer") return s.minimum !== undefined && s.maximum !== undefined && s.maximum - s.minimum <= 100 ? "slider" : "int";
  if (type === "number") return s.minimum !== undefined && s.maximum !== undefined ? "slider" : "number";
  if (type === "array") return s.items?.enum ? "multi" : s.items && (s.items.type === "object" || s.items.properties) ? "items" : "list";
  if (type === "object") return s.properties ? "group" : "map";
  switch (s.format) {
    case "color": return "color";
    case "date": return "date";
    case "date-time": return "datetime";
    case "time": return "time";
    case "password": return "password";
  }
  return (s.maxLength ?? 0) > 160 ? "textarea" : "text";
}

// ------------------------------------------------------------------------------------------------- rows
// The form's controls (PropertyGrid, item cards) are in form-ui.ts, a chunk of its own: a page that only reads or checks
// definitions does not load them.
const Items = lazy(() => import("./form-ui.ts"), { pick: "FormItems", placeholder: "form" }) as unknown as (p: Record<string, unknown>) => unknown;
/** A list of objects: item cards (form-ui.ts). */
const itemsControl = (s: EditorSchema): PropertyControl => (p: Record<string, unknown>) => Items(Object.defineProperties({ schema: s }, Object.getOwnPropertyDescriptors(p)));
// (a control's props carry getters (value, readonly): options are merged under them, never by spreading them)
type Values = Record<string, unknown>;
/** The PropertyGrid rows of a definition: nested objects become groups, their fields "a.b" keys. */
export function rowsOf(def: Pick<EditorDef, "schema" | "ui">, o: { components?: Record<string, PropertyControl> } = {}): PropertySpec[] {
  const ui = def.ui ?? {}, rows: PropertySpec[] = [];
  const groupOf = new Map<string, string>();
  for (const g of ui.groups ?? []) for (const f of g.fields) groupOf.set(f, titleOf(g));
  const walk = (s: EditorSchema, path: string[], group: string | undefined, order?: readonly string[]): void => {
    const props = s.properties ?? {};
    const keys = [...(order ?? []).filter((k) => k in props), ...Object.keys(props).filter((k) => !(order ?? []).includes(k))];
    for (const k of keys) {
      const p = props[k]!, full = [...path, k], key = full.join(".");
      const named = ui.widgets?.[key];
      const spec: EditorSchema = named ? { ...p, widget: typeof named === "string" ? named : named.widget, options: { ...p.options, ...(typeof named === "string" ? {} : named) } } : p;
      const w = widgetOf(spec);
      const g = groupOf.get(key) ?? group;
      if (w === "group") { walk(spec, full, titleOf(spec, k), undefined); continue; }
      rows.push(rowOf(spec, key, k, w, g, s.required?.includes(k) ?? false, o.components));
    }
  };
  walk(def.schema, [], undefined, ui.order);
  return rows;
}
function rowOf(s: EditorSchema, key: string, name: string, w: string, group: string | undefined, required: boolean, own?: Record<string, PropertyControl>): PropertySpec {
  const opts = { ...(s.options ?? {}) };
  delete opts["widget"];
  const row: PropertySpec = { key, label: () => titleOf(s, name) + (required ? " *" : "") };
  if (group) row.group = group;
  if (s.description) row.description = s.description;
  if (s.minimum !== undefined) row.min = s.minimum;
  if (s.maximum !== undefined) row.max = s.maximum;
  if (s.step !== undefined) row.step = s.step;
  if (s.unit !== undefined) row.unit = s.unit;
  if (s.enum) row.options = s.enum.map((v) => ({ value: v, label: String(v) }));
  if (typeof opts["placeholder"] === "string") row.placeholder = opts["placeholder"];
  row.keywords = `${name} ${s.title ?? ""} ${s["x-tr"] ?? ""}`;
  row.validate = (v) => {
    if (required && (v === undefined || v === null || v === "")) return t`Required`;
    return v === undefined || v === null || v === "" ? null : validateJson(v, s as unknown as JsonSchema)[0]?.message ?? null;
  };
  const ctl = own?.[w] ?? (w === "items" ? itemsControl(s) : WIDGETS[w]);
  if (ctl) row.control = Object.keys(opts).length ? (p: Record<string, unknown>) => ctl(Object.defineProperties({ ...opts }, Object.getOwnPropertyDescriptors(p))) : ctl;
  else row.type = GRID_TYPES.has(w) ? (w as NonNullable<PropertySpec["type"]>) : "text";
  return row;
}

/** The fields of a schema as a compact PropertyGrid (no header, history or footer): a nested editor's body. Loads its
 *  chunk on first use. */
export const FormFields = lazy<UI.FormFieldsProps>(() => import("./form-ui.ts"), { pick: "FormFields", placeholder: "form" });
/** A form editor over a document: the form, its problems and the live view. Loads its chunk on first use. */
export const FormEditor = lazy<UI.FormEditorProps>(() => import("./form-ui.ts"), { pick: "FormEditor", placeholder: "form" });
/** A form editor's view of a file (its own undo / redo and the "fix in the text view" guard). Loads its chunk on first use. */
export const FormFile = lazy<UI.FormFileProps>(() => import("./form-ui.ts"), { pick: "FormFile", placeholder: "form" });

const slug = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "form";

/** A file type from a definition: its files open in the form editor; "new file" starts from the defaults. */
export function editorJsonType(def: EditorDef, o: { id?: string; priority?: number; views?: ViewResolver; components?: Record<string, PropertyControl> } = {}): FileTypeSpec<typeof UI> {
  const suffix = def.match?.suffix ?? [], names = def.match?.names ?? [];
  const id = o.id ?? def.id ?? `form.${slug(suffix[0] ?? names[0] ?? def.title)}`;
  const sample = suffix[0] ? `new${suffix[0]}` : (names[0] ?? "new.json");
  return defineFileType<typeof UI>({
    id, title: titleOf(def), match: { suffix, names }, priority: o.priority ?? 12,
    ...(def.icon ? { icon: def.icon } : {}),
    ...(def.description ? { description: def.description } : {}),
    newFile: [{ title: titleOf(def), name: sample, ...(def.group ? { group: def.group } : {}), ...(def.description ? { description: def.description } : {}), text: () => stableJson(defaultsOf(def.schema) ?? {}) }],
    load: () => import("./form-ui.ts"),
    mount: (file, m, ctx) => m.FormFile({ file, def, ctx, ...(o.views ? { views: o.views } : {}), ...(o.components ? { components: o.components } : {}) }),
  });
}

/** The project's own form editors: every `*.editor.json` in `sources()` (path → text) is a file type while it exists
 *  and parses; it changes as the file is edited. Register the result with the "editors" service (`add`) or pass it
 *  to `editorsPlugin(() => list())`. */
export function projectEditorTypes(sources: () => Readonly<Record<string, string>>, o: { views?: ViewResolver } = {}): () => FileTypeSpec<typeof UI>[] {
  const cache = new Map<string, { text: string; type: FileTypeSpec<typeof UI> | null }>();
  return () => {
    const out: FileTypeSpec<typeof UI>[] = [];
    for (const [path, text] of Object.entries(sources())) {
      if (!/\.editor\.json$/i.test(path)) continue;
      let c = cache.get(path);
      if (!c || c.text !== text) {
        const { def } = readEditorDef(text);
        c = { text, type: def && (def.match?.suffix?.length || def.match?.names?.length) ? editorJsonType(def, { id: `project.${slug(path)}`, priority: 14, ...(o.views ? { views: o.views } : {}) }) : null };
        cache.set(path, c);
      }
      if (c.type) out.push(c.type);
    }
    return out;
  };
}

/** Follows a reactive list of types inside the "editors" service (adds new ones, removes gone ones). */
export function followTypes(add: (t: FileTypeSpec<never>) => () => void, list: () => readonly FileTypeSpec<never>[]): void {
  const on = new Map<FileTypeSpec<never>, () => void>();
  effect(() => {
    const now = new Set(list());
    untrack(() => {
      for (const [t0, off] of on) if (!now.has(t0)) { off(); on.delete(t0); }
      for (const t0 of now) if (!on.has(t0)) on.set(t0, add(t0));
    });
  });
  onCleanup(() => { for (const off of on.values()) off(); on.clear(); });
}
