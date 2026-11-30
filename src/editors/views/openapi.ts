// openapi.json / *.api.json → an API editor (march/editors/types). The info block (title, version, description,
// servers) is a form; the endpoints are listed by path with a colored method badge, their summary, tags,
// parameters and response codes; endpoints are added (method + path), renamed, given a summary or removed, and the
// list filters as you type. Everything else in the file (schemas, security) is kept untouched for the text view.
import { h } from "../../dom/h.ts";
import { signal, computed, untrack } from "../../core/reactive.ts";
import { For as ForList } from "../../dom/for.ts";
import { t } from "../../core/i18n.ts";
import { TextInput } from "../../components/forms/text-input/index.ts";
import { Select } from "../../components/forms/select/index.ts";
import { SearchBox } from "../../components/forms/search-box/index.ts";
import { Button } from "../../components/actions/button/index.ts";
import { IconButton } from "../../components/actions/icon-button/index.ts";
import { Badge } from "../../components/data/badge/index.ts";
import { Empty } from "../../components/feedback/empty/index.ts";
import { plus } from "../../icons/glyphs/plus.ts";
import { trash } from "../../icons/glyphs/trash.ts";
import { FormFields, type EditorSchema } from "../form.ts";
import { createEditorDoc, DocGuard, stableJson, type AppFile, type EditorMountContext, type EditorDoc } from "../index.ts";

const For = ForList as unknown as (p: Record<string, unknown>) => unknown;
type Obj = Record<string, unknown>;
/** An OpenAPI document (only what the editor reads is typed; the rest is kept). */
export interface OpenApiDoc { openapi?: string; swagger?: string; info?: Obj; servers?: { url: string; description?: string }[]; paths?: Record<string, Record<string, Obj>>; [k: string]: unknown }
export const METHODS = ["get", "post", "put", "patch", "delete", "head", "options"] as const;
const TONE: Record<string, string> = { get: "info", post: "success", put: "warning", patch: "warning", delete: "danger" };

/** Every operation of the document, in path order. */
export function operationsOf(d: OpenApiDoc): { path: string; method: string; op: Obj }[] {
  const out: { path: string; method: string; op: Obj }[] = [];
  for (const [path, item] of Object.entries(d.paths ?? {})) for (const m of METHODS) { const op = item?.[m]; if (op && typeof op === "object") out.push({ path, method: m, op: op as Obj }); }
  return out;
}
const INFO: EditorSchema = { type: "object", properties: {
  title: { type: "string", title: "Title", "x-tr": "Başlık" },
  version: { type: "string", title: "Version", "x-tr": "Sürüm" },
  description: { type: "string", title: "Description", "x-tr": "Açıklama", widget: "textarea" },
} };

function Api(props: { doc: EditorDoc<OpenApiDoc>; value: () => OpenApiDoc }): Element {
  const { doc, value } = props;
  const q = signal(""), method = signal("get"), path = signal("/items");
  const ops = computed(() => operationsOf(value()));
  const shown = computed(() => { const s = q().trim().toLowerCase(); return ops().filter((o) => !s || `${o.method} ${o.path} ${String(o.op["summary"] ?? "")}`.toLowerCase().includes(s)); });
  const setOp = (p: string, m: string, fn: (op: Obj) => Obj | null, label: string, merge?: string): void => doc.update((d) => {
    const paths = { ...(d.paths ?? {}) }, item = { ...(paths[p] ?? {}) };
    const next = fn(item[m] ?? {});
    if (next) item[m] = next; else delete item[m];
    if (Object.keys(item).length) paths[p] = item; else delete paths[p];
    return { ...d, paths };
  }, { label, ...(merge ? { merge } : {}) });
  const add = (): void => {
    const p = untrack(path).trim(), m = untrack(method);
    if (!p.startsWith("/") || value().paths?.[p]?.[m]) return;
    setOp(p, m, () => ({ summary: "", responses: { "200": { description: "OK" } } }), t`Add endpoint`);
  };
  return h("div", { class: "m-ed-api" },
    h("section", { class: "m-ed-api-info" },
      h(FormFields, { schema: INFO, value: () => (value().info ?? {}) as Obj, onChange: (info: Obj) => doc.update((d) => ({ ...d, info }), { label: t`Edit API info`, merge: "info" }), compact: true, label: t`API` })),
    h("div", { class: "m-ed-i18n-tools" },
      h(SearchBox, { size: "sm", value: q, placeholder: t`Filter endpoints`, label: t`Filter endpoints` }),
      h("span", { class: "m-ed-fill" }),
      h("span", { class: "m-ed-count" }, () => t`${ops().length} endpoints`)),
    h("ul", { class: "m-ed-api-list" },
      h(For, {
        each: shown, key: (o: { path: string; method: string }) => `${o.method} ${o.path}`,
        fallback: h(Empty, { size: "sm", title: () => (ops().length ? t`Nothing matches` : t`No endpoints yet`) }),
        children: (o: () => { path: string; method: string; op: Obj }) => h("li", { class: "m-ed-api-op" },
          h(Badge, { tone: TONE[untrack(o).method] ?? "neutral", variant: "solid", class: "m-ed-api-method" }, untrack(o).method.toUpperCase()),
          h("code", { class: "m-ed-api-path" }, () => o().path),
          h(TextInput, { class: "m-ed-api-sum", get value() { return String(o().op["summary"] ?? ""); }, placeholder: t`Summary`, "aria-label": t`Summary`,
            onChange: (s: string) => { const { path: p, method: m } = untrack(o); setOp(p, m, (op) => ({ ...op, summary: s }), t`Edit summary`, `s ${m} ${p}`); } }),
          h("span", { class: "m-ed-api-meta" },
            () => { const ps = (o().op["parameters"] as unknown[] | undefined)?.length ?? 0; return ps ? h(Badge, { size: "xs" }, t`${ps} params`) : null; },
            () => Object.keys((o().op["responses"] as Obj | undefined) ?? {}).map((c) => h(Badge, { size: "xs", tone: c.startsWith("2") ? "success" : c.startsWith("4") || c.startsWith("5") ? "danger" : "neutral" }, c))),
          h(IconButton, { icon: trash, size: "xs", variant: "ghost", label: t`Remove endpoint`, onClick: () => { const { path: p, method: m } = untrack(o); setOp(p, m, () => null, t`Remove endpoint`); } })),
      })),
    h("div", { class: "m-ed-i18n-add" },
      h(Select, { value: method, options: METHODS.map((m) => ({ value: m, label: m.toUpperCase() })), "aria-label": t`Method` }),
      h(TextInput, { value: path, placeholder: "/items/{id}", "aria-label": t`Path`, onKeyDown: (e: KeyboardEvent) => { if (e.key === "Enter") add(); } }),
      h(Button, { size: "sm", icon: plus, onClick: add }, t`Add endpoint`)));
}

/** An OpenAPI document in the API editor. */
export function OpenApiFile(props: { file: AppFile; ctx: EditorMountContext }): unknown {
  const doc = createEditorDoc<OpenApiDoc>(props.file, {
    parse: (text) => {
      const v = JSON.parse(text) as OpenApiDoc;
      if (!v || typeof v !== "object" || (!v.openapi && !v.swagger)) throw new Error(t`An OpenAPI file starts with "openapi": "3.x".`);
      return v;
    },
    serialize: (d) => stableJson(d, { order: ["openapi", "swagger", "info", "servers", "tags", "paths", "components", "title", "version", "description", "summary", "operationId", "parameters", "requestBody", "responses"] }),
  });
  return h(DocGuard as (p: Record<string, unknown>) => unknown, { doc, ctx: props.ctx, children: (value: () => OpenApiDoc) => h(Api, { doc, value }) });
}
