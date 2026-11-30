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
import { signal, computed, untrack, effect, onCleanup } from "../core/reactive.ts";
import { h } from "../dom/h.ts";
import { lazy } from "../dom/lazy.ts";
import { t, locale } from "../core/i18n.ts";
import { PropertyGrid, type PropertySpec, type PropertyControl } from "../components/composite/property-grid/index.ts";
import { validateJson, type JsonSchema } from "../components/composite/tree-editor/json-path.ts";
import { TextInput } from "../components/forms/text-input/index.ts";
import { Button } from "../components/actions/button/index.ts";
import { IconButton } from "../components/actions/icon-button/index.ts";
import { Disclosure } from "../components/layout/disclosure/index.ts";
import { Empty } from "../components/feedback/empty/index.ts";
import { plus } from "../icons/glyphs/plus.ts";
import { trash } from "../icons/glyphs/trash.ts";
import { arrowUp } from "../icons/glyphs/arrowUp.ts";
import { arrowDown } from "../icons/glyphs/arrowDown.ts";
import { defineFileType, createEditorDoc, DocGuard, stableJson, type FileTypeSpec, type DocFormat, type EditorMountContext, type AppFile } from "./index.ts";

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
  code: lazy(() => import("../components/composite/code-editor/index.ts"), { pick: "CodeEditor", placeholder: "card", height: "10rem" }) as PropertyControl,
  json: lazy(() => import("../components/composite/json-editor/index.ts"), { pick: "JsonEditor", placeholder: "card", height: "10rem" }) as PropertyControl,
  mask: ((p: Record<string, unknown>) => TextInput(p as never)) as PropertyControl,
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
// (a control's props carry getters (value, readonly): options are merged under them, never by spreading them)
type Values = Record<string, unknown>;
const getPath = (o: unknown, path: readonly string[]): unknown => path.reduce<unknown>((v, k) => (isObj(v) ? v[k] : undefined), o);
function setPath(o: Values, path: readonly string[], v: unknown): Values {
  const [k, ...rest] = path;
  if (k === undefined) return o;
  const next = { ...o };
  if (!rest.length) { if (v === undefined) delete next[k]; else next[k] = v; return next; }
  next[k] = setPath(isObj(o[k]) ? (o[k] as Values) : {}, rest, v);
  return next;
}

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

/** A list of objects: each item a group of its own (open / close, move, remove), "Add" at the end. */
function itemsControl(s: EditorSchema): PropertyControl {
  const item = s.items ?? { type: "object", properties: {} };
  return (p: Record<string, unknown>) => {
    const get = (): Values[] => (Array.isArray((p["value"] as unknown)) ? (p["value"] as Values[]) : []);
    const set = (v: Values[]): void => (p["setValue"] as (v: unknown) => void)?.(v);
    const label = (v: Values, i: number): string => { const first = Object.keys(item.properties ?? {}).find((k) => typeof v[k] === "string" && v[k]); return first ? String(v[first]) : t`Item ${i + 1}`; };
    const at = (i: number) => ({ get value() { return get()[i] ?? {}; } });
    return h("div", { class: "m-edf-items" },
      () => (get().length ? null : h(Empty, { size: "sm", title: t`No items yet` })),
      () => get().map((_, i) => h(Disclosure, { class: "m-edf-item", title: () => label(get()[i] ?? {}, i) },
        h("div", { class: "m-edf-item-tools" },
          h(IconButton, { icon: arrowUp, size: "xs", variant: "ghost", label: t`Move up`, disabled: i === 0, onClick: () => { const a = [...get()]; [a[i - 1], a[i]] = [a[i]!, a[i - 1]!]; set(a); } }),
          h(IconButton, { icon: arrowDown, size: "xs", variant: "ghost", label: t`Move down`, disabled: () => i >= get().length - 1, onClick: () => { const a = [...get()]; [a[i + 1], a[i]] = [a[i]!, a[i + 1]!]; set(a); } }),
          h(IconButton, { icon: trash, size: "xs", variant: "ghost", label: t`Remove`, onClick: () => set(get().filter((_, j) => j !== i)) })),
        h(FormFields, { schema: item, value: () => at(i).value, onChange: (v: Values) => { const a = [...get()]; a[i] = v; set(a); }, compact: true }))),
      h(Button, { size: "sm", variant: "ghost", icon: plus, onClick: () => set([...get(), (defaultsOf(item) as Values) ?? {}]) }, t`Add`));
  };
}

/** Props of FormFields. */
export interface FormFieldsProps {
  /** The object schema whose fields are drawn. @tr Alanları çizilen nesne şeması. */
  schema: EditorSchema;
  /** Order, groups and widgets. @tr Sıra, gruplar ve denetimler. */
  ui?: EditorDef["ui"];
  /** The edited object (a getter). @tr Düzenlenen nesne (bir erişimci). */
  value: () => Values;
  /** Called with the new object on every edit. @tr Her düzenlemede yeni nesneyle çağrılır. */
  onChange: (v: Values) => void;
  /** Stacked labels, no search, group tools or change marks (a nested form). @tr Üst üste etiketler; arama, grup araçları ve değişiklik işaretleri yok (iç içe form). */
  compact?: boolean;
  /** Accessible name of the fields. @tr Alanların erişilebilir adı. */
  label?: string;
  /** Own widgets by name (they win over `WIDGETS`). @tr Ada göre kendi denetimlerin (`WIDGETS`'in önüne geçer). */
  components?: Record<string, PropertyControl>;
}
/** The fields of a schema as a compact PropertyGrid (no header, history or footer): a nested editor's body. */
export function FormFields(props: FormFieldsProps): unknown {
  const rows = rowsOf({ schema: props.schema, ...(props.ui ? { ui: props.ui } : {}) }, props.components ? { components: props.components } : {});
  const flat = computed((): Values => { const v = props.value() ?? {}; return Object.fromEntries(rows.map((r) => [r.key, getPath(v, r.key.split("."))])); });
  return h(PropertyGrid, {
    properties: rows, get value() { return flat() ?? {}; }, label: props.label ?? t`Fields`, history: false, dirty: false,
    setValue: (next: Values) => {
      let out = untrack(props.value) ?? {};
      const before = untrack(flat);
      for (const r of rows) if (next[r.key] !== before[r.key]) out = setPath(out, r.key.split("."), next[r.key]);
      props.onChange(out);
    },
    search: !props.compact && rows.length > 8, footer: false, historyButtons: false, resetButtons: !props.compact, changeMarks: !props.compact,
    groupTools: !props.compact, layout: props.compact ? "stacked" : "auto", class: props.compact ? "m-edf-grid is-compact" : "m-edf-grid",
  });
}

// ------------------------------------------------------------------------------------------------- the form editor
/** Where `view` components come from (default: March's component set, loaded when a view is first shown). */
export type ViewResolver = (name: string) => Promise<((props: Record<string, unknown>) => unknown) | undefined>;
const defaultViews: ViewResolver = async (name) => {
  const m = (await import("../ui/index.ts")) as unknown as Record<string, unknown>;
  return typeof m[name] === "function" ? (m[name] as (p: Record<string, unknown>) => unknown) : undefined;
};

/** Props of FormEditor. */
export interface FormEditorProps {
  /** The form editor definition (march.editor/1). @tr Form düzenleyici tanımı (march.editor/1). */
  def: EditorDef;
  /** The edited object (a getter). @tr Düzenlenen nesne (bir erişimci). */
  value: () => Values;
  /** Called with the new object on every edit. @tr Her düzenlemede yeni nesneyle çağrılır. */
  onChange: (v: Values) => void;
  /** Where `view` components come from (default: March's components). @tr `view` bileşenlerinin kaynağı (varsayılan: March bileşenleri). */
  views?: ViewResolver;
  /** Own widgets by name. @tr Ada göre kendi denetimlerin. */
  components?: Record<string, PropertyControl>;
}
/** A form editor over a document: the form, its problems and the live view. */
export function FormEditor(props: FormEditorProps): Element {
  const def = props.def;
  const problems = computed(() => validateJson(props.value(), def.schema as unknown as JsonSchema).slice(0, 6));
  const form = h("div", { class: "m-edf" },
    def.description ? h("p", { class: "m-edf-desc" }, def.description) : null,
    () => (problems().length ? h("ul", { class: "m-edf-problems", role: "status" }, problems().map((p) => h("li", null, h("code", null, p.path.join(".") || "/"), " ", p.message))) : null),
    h(FormFields, { schema: def.schema, ...(def.ui ? { ui: def.ui } : {}), value: props.value, onChange: props.onChange, label: titleOf(def), ...(props.components ? { components: props.components } : {}) }));
  if (!def.view) return form;
  const comp = signal<((p: Record<string, unknown>) => unknown) | null | undefined>(null);
  void (props.views ?? defaultViews)(def.view.component).then((c) => comp.set(c), () => comp.set(undefined));
  const viewProps = computed((): Record<string, unknown> => {
    const v = props.value(), out: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(def.view!.props ?? {})) out[k] = typeof x === "string" && x.startsWith("$.") ? getPath(v, x.slice(2).split(".")) : x;
    return out;
  });
  return h("div", { class: "m-ed-split" }, form,
    h("div", { class: "m-ed-view", "aria-label": t`Preview` }, () => {
      const c = comp();
      if (c === undefined) return h(Empty, { size: "sm", title: t`No component named ${def.view!.component}` });
      if (!c) return null;
      // drawn again when a field changes: the preview is the component with the file's values
      return (viewProps(), untrack(() => c(viewProps())));
    }));
}

/** A JSON document whose value is an object (a form editor's file). */
const objectFormat: DocFormat<Values> = {
  parse: (text) => { const v = JSON.parse(text.trim() ? text : "{}") as unknown; if (!isObj(v)) throw new Error(t`The file must hold a JSON object.`); return v; },
  serialize: (v) => stableJson(v),
};

/** Props of FormFile. */
export interface FormFileProps {
  /** The file (its text and setter). @tr Dosya (metni ve yazıcısı). */
  file: AppFile;
  /** The form editor definition. @tr Form düzenleyici tanımı. */
  def: EditorDef;
  /** The mount context (text view switch). @tr Bağlama bağlamı (metin görünümüne geçiş). */
  ctx?: EditorMountContext;
  /** Where `view` components come from. @tr `view` bileşenlerinin kaynağı. */
  views?: ViewResolver;
  /** Own widgets by name. @tr Ada göre kendi denetimlerin. */
  components?: Record<string, PropertyControl>;
}
/** A form editor's view of a file (with its own undo / redo and the "fix in the text view" guard). */
export function FormFile(props: FormFileProps): Element {
  const doc = createEditorDoc(props.file, { ...objectFormat, serialize: (v) => stableJson(v, { order: props.def.ui?.order ?? Object.keys(props.def.schema.properties ?? {}) }) });
  return DocGuard({
    doc, ...(props.ctx ? { ctx: props.ctx } : {}),
    children: (value: () => Values) => h(FormEditor, { def: props.def, value, onChange: (v: Values) => doc.set(v, { label: t`Edit ${titleOf(props.def)}`, merge: "form" }), ...(props.views ? { views: props.views } : {}), ...(props.components ? { components: props.components } : {}) }),
  }) as Element;
}

const slug = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "form";

/** A file type from a definition: its files open in the form editor; "new file" starts from the defaults. */
export function editorJsonType(def: EditorDef, o: { id?: string; priority?: number; views?: ViewResolver; components?: Record<string, PropertyControl> } = {}): FileTypeSpec<undefined> {
  const suffix = def.match?.suffix ?? [], names = def.match?.names ?? [];
  const id = o.id ?? def.id ?? `form.${slug(suffix[0] ?? names[0] ?? def.title)}`;
  const sample = suffix[0] ? `new${suffix[0]}` : (names[0] ?? "new.json");
  return defineFileType<undefined>({
    id, title: titleOf(def), match: { suffix, names }, priority: o.priority ?? 12,
    ...(def.icon ? { icon: def.icon } : {}),
    ...(def.description ? { description: def.description } : {}),
    newFile: [{ title: titleOf(def), name: sample, ...(def.group ? { group: def.group } : {}), ...(def.description ? { description: def.description } : {}), text: () => stableJson(defaultsOf(def.schema) ?? {}) }],
    mount: (file, _m, ctx) => h(FormFile, { file, def, ctx, ...(o.views ? { views: o.views } : {}), ...(o.components ? { components: o.components } : {}) }),
  });
}

/** The project's own form editors: every `*.editor.json` in `sources()` (path → text) is a file type while it exists
 *  and parses; it changes as the file is edited. Register the result with the "editors" service (`add`) or pass it
 *  to `editorsPlugin(() => list())`. */
export function projectEditorTypes(sources: () => Readonly<Record<string, string>>, o: { views?: ViewResolver } = {}): () => FileTypeSpec<undefined>[] {
  const cache = new Map<string, { text: string; type: FileTypeSpec<undefined> | null }>();
  return () => {
    const out: FileTypeSpec<undefined>[] = [];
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
