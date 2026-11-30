// The form editor's controls (march/editors/form, loaded on first use): the fields of a schema as a PropertyGrid, lists
// of objects as item cards, the form editor with its problems and live view, and a form file over its document.
import { signal, computed, untrack } from "../core/reactive.ts";
import { h } from "../dom/h.ts";
import { t } from "../core/i18n.ts";
import { PropertyGrid, type PropertyControl } from "../components/composite/property-grid/index.ts";
import { validateJson, type JsonSchema } from "../components/composite/tree-editor/json-path.ts";
import { Button } from "../components/actions/button/index.ts";
import { IconButton } from "../components/actions/icon-button/index.ts";
import { Disclosure } from "../components/layout/disclosure/index.ts";
import { Empty } from "../components/feedback/empty/index.ts";
import { plus } from "../icons/glyphs/plus.ts";
import { trash } from "../icons/glyphs/trash.ts";
import { arrowUp } from "../icons/glyphs/arrowUp.ts";
import { arrowDown } from "../icons/glyphs/arrowDown.ts";
import { rowsOf, titleOf, type EditorSchema, type EditorDef } from "./form.ts";
import { defaultsOf } from "./form.ts";
import { createEditorDoc, DocGuard, stableJson, type DocFormat, type EditorMountContext, type AppFile } from "./index.ts";

type Values = Record<string, unknown>;
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const getPath = (o: unknown, path: readonly string[]): unknown => path.reduce<unknown>((v, k) => (isObj(v) ? v[k] : undefined), o);
function setPath(o: Values, path: readonly string[], v: unknown): Values {
  const [k, ...rest] = path;
  if (k === undefined) return o;
  const next = { ...o };
  if (!rest.length) { if (v === undefined) delete next[k]; else next[k] = v; return next; }
  next[k] = setPath(isObj(o[k]) ? (o[k] as Values) : {}, rest, v);
  return next;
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


/** The item cards of a list of objects (the "items" widget of form rows). */
export function FormItems(props: Record<string, unknown> & { schema: EditorSchema }): unknown { return itemsControl(props.schema)(props); }
