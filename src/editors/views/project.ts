// march.project.json → the project manifest editor (march/editors/types). Keys are grouped (Proje, Özellikler,
// Bağımlılıklar, Backend / API, Dil, Tema, Derleme, Yayın); each set key is edited with its controls, says what it
// does and has a remove button that says what removing changes; each key not set yet is an "Ekle" row with one line
// of explanation; keys MarchIDE does not know are flagged with a remove button. Problems are listed in Turkish at the
// top and beside their key. Everything writes the manifest through the editor document (undo / redo, `</>`).
import { h } from "../../dom/h.ts";
import { computed, untrack, signal } from "../../core/reactive.ts";
import { t } from "../../core/i18n.ts";
import { Button } from "../../components/actions/button/index.ts";
import { IconButton } from "../../components/actions/icon-button/index.ts";
import { Badge } from "../../components/data/badge/index.ts";
import { SearchBox } from "../../components/forms/search-box/index.ts";
import { Tooltip } from "../../components/overlays/tooltip/index.ts";
import { plus } from "../../icons/glyphs/plus.ts";
import { trash } from "../../icons/glyphs/trash.ts";
import { FormFields } from "../form-ui.ts";
import { defaultsOf } from "../form.ts";
import { PROJECT_KEYS, PROJECT_GROUPS, PROJECT_ORDER, checkProject, projectKey, type ProjectKey } from "../project-schema.ts";
import { createEditorDoc, DocGuard, stableJson, type AppFile, type EditorMountContext, type EditorDoc } from "../index.ts";

type Manifest = Record<string, unknown>;

/** The value a key gets when it is added: its default, else an empty value of its type. */
export function addValue(k: ProjectKey): unknown {
  const d = defaultsOf(k.schema);
  if (d !== undefined && d !== null) return d;
  const ty = Array.isArray(k.schema.type) ? k.schema.type[0] : k.schema.type;
  return ty === "array" ? [] : ty === "object" ? {} : ty === "boolean" ? false : ty === "integer" || ty === "number" ? 0 : "";
}

function ProjectForm(props: { doc: EditorDoc<Manifest>; value: () => Manifest }): Element {
  const { doc, value } = props;
  const query = signal("");
  const problems = computed(() => checkProject(value()));
  const byKey = computed(() => { const m = new Map<string, string[]>(); for (const p of problems()) m.set(p.key, [...(m.get(p.key) ?? []), p.message]); return m; });
  const unknown = computed(() => Object.keys(value()).filter((k) => !projectKey(k) && k !== "$schema"));
  const match = (k: ProjectKey): boolean => { const q = query().trim().toLocaleLowerCase("tr"); return !q || `${k.key} ${k.help} ${k.schema["x-tr"] ?? ""} ${k.group}`.toLocaleLowerCase("tr").includes(q); };
  const setKey = (key: string, v: unknown, label: string, merge?: string): void => doc.update((m) => {
    const next: Manifest = {};
    // the manifest keeps the schema's order: an added key lands in its place, not at the end
    for (const k of [...PROJECT_ORDER, ...Object.keys(m)]) { if (k in next) continue; const x = k === key ? v : m[k]; if (x !== undefined) next[k] = x; }
    if (!(key in next) && v !== undefined) next[key] = v;
    return next;
  }, { label, ...(merge ? { merge } : {}) });
  const row = (k: ProjectKey): Element => h("div", { class: "m-ed-pj-key", "data-key": k.key },
    h("div", { class: "m-ed-pj-key-head" },
      h("code", null, k.key),
      h("span", { class: "m-ed-pj-help" }, k.help),
      k.required ? h(Badge, { size: "xs", tone: "info" }, t`required`) : h(Tooltip, { text: k.remove ?? "" },
        h(IconButton, { icon: trash, size: "xs", variant: "ghost", label: t`Remove ${k.key}: ${k.remove ?? ""}`, onClick: () => setKey(k.key, undefined, t`Remove ${k.key}`) }))),
    k.effect ? h("p", { class: "m-ed-pj-effect" }, k.effect) : null,
    () => (byKey().get(k.key)?.length ? h("ul", { class: "m-ed-pj-errs", role: "alert" }, byKey().get(k.key)!.map((m) => h("li", null, m))) : null),
    h(FormFields, { schema: { type: "object", properties: { [k.key]: k.schema } }, value: () => ({ [k.key]: value()[k.key] }), onChange: (v: Manifest) => setKey(k.key, v[k.key], t`Edit ${k.key}`, k.key), compact: true, label: k.key }));
  return h("div", { class: "m-ed-pj" },
    h("div", { class: "m-ed-i18n-tools" },
      h(SearchBox, { size: "sm", value: query, placeholder: t`Search keys`, label: t`Search keys` }),
      h("span", { class: "m-ed-fill" }),
      () => { const e = problems().filter((p) => p.level === "error").length, w = problems().length - e; return h(Badge, { tone: e ? "danger" : w ? "warning" : "success" }, e || w ? t`${e} errors · ${w} warnings` : t`Valid`); }),
    // the top list is short (the first three); every problem also sits beside its own key below
    () => (problems().length ? h("ul", { class: "m-edf-problems", role: "status" }, problems().slice(0, 3).map((p) => h("li", null, p.key ? h("code", null, p.key) : null, " ", p.message)), problems().length > 3 ? h("li", { class: "is-info" }, t`and ${problems().length - 3} more, beside their keys`) : null) : null),
    ...PROJECT_GROUPS.map((g) => { const setKeys = computed(() => PROJECT_KEYS.filter((k) => k.group === g && value()[k.key] !== undefined).map((k) => k.key).join(",")); return h("section", { class: "m-ed-pj-group", "aria-label": g },
      h("h3", { class: "m-ed-pj-title" }, g),
      // set keys: edited in place (keyed by the set, so typing never redraws a row)
      () => { const set = setKeys().split(","); return untrack(() => PROJECT_KEYS.filter((k) => set.includes(k.key)).map((k) => () => (match(k) ? untrack(() => row(k)) : null))); },
      // keys not set yet: what can be added, one line each
      () => { const free = PROJECT_KEYS.filter((k) => k.group === g && value()[k.key] === undefined && match(k)); return free.length ? h("div", { class: "m-ed-pj-add" }, free.map((k) => h("div", { class: "m-ed-pj-addrow" },
        h(Button, { size: "sm", variant: "ghost", icon: plus, onClick: () => setKey(k.key, addValue(k), t`Add ${k.key}`) }, t`Add`),
        h("code", null, k.key), h("span", { class: "m-ed-pj-help" }, k.help)))) : null; }); }),
    () => (unknown().length ? h("section", { class: "m-ed-pj-group is-unknown", "aria-label": t`Unknown keys` },
      h("h3", { class: "m-ed-pj-title" }, t`Unknown keys`),
      unknown().map((k) => h("div", { class: "m-ed-pj-addrow" },
        h("code", null, k), h("span", { class: "m-ed-pj-help" }, t`MarchIDE does not use this key (a typo?).`),
        h(Button, { size: "sm", variant: "ghost", icon: trash, onClick: () => setKey(k, undefined, t`Remove ${k}`) }, t`Remove`)))) : null));
}

/** march.project.json in the manifest editor. */
export function ProjectFile(props: { file: AppFile; ctx: EditorMountContext }): unknown {
  const doc = createEditorDoc<Manifest>(props.file, {
    parse: (text) => { const v = JSON.parse(text.trim() ? text : "{}") as Manifest; if (!v || typeof v !== "object" || Array.isArray(v)) throw new Error(t`march.project.json must be a JSON object.`); return v; },
    serialize: (m) => stableJson(m, { order: PROJECT_ORDER }),
  });
  return DocGuard({ doc, ctx: props.ctx, children: (value: () => Manifest) => h(ProjectForm, { doc, value }) });
}
