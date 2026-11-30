// .mock.json → mock data (march/editors/types): collections of records for a mock backend
// ({ "users": [{ "id": 1, "name": "Ada" }], "posts": [] }). Each collection is a tab with its record count; its
// records are edited in the TreeEditor (types, search, add, duplicate, remove), and a collection is added or removed.
import { h } from "../../dom/h.ts";
import { signal, computed, untrack } from "../../core/reactive.ts";
import { t } from "../../core/i18n.ts";
import { TreeEditor } from "../../components/composite/tree-editor/index.ts";
import { TabList } from "../../components/navigation/tabs/index.ts";
import { TextInput } from "../../components/forms/text-input/index.ts";
import { Button } from "../../components/actions/button/index.ts";
import { Empty } from "../../components/feedback/empty/index.ts";
import { plus } from "../../icons/glyphs/plus.ts";
import { trash } from "../../icons/glyphs/trash.ts";
import { createEditorDoc, DocGuard, stableJson, type AppFile, type EditorMountContext, type EditorDoc } from "../index.ts";

type Mock = Record<string, unknown[]>;

function Collections(props: { doc: EditorDoc<Mock>; value: () => Mock }): Element {
  const { doc, value } = props;
  const names = computed(() => Object.keys(value()));
  const tab = signal<string>(untrack(names)[0] ?? ""), fresh = signal("");
  const current = computed(() => (names().includes(tab()) ? tab() : names()[0] ?? ""));
  const add = (): void => { const n = untrack(fresh).trim(); if (!/^[\w-]+$/.test(n) || n in untrack(value)) return; doc.update((d) => ({ ...d, [n]: [] }), { label: t`Add collection` }); tab.set(n); fresh.set(""); };
  return h("div", { class: "m-ed-mock" },
    h("div", { class: "m-ed-i18n-tools" },
      () => (names().length ? h(TabList, { value: current, onSelect: (v: string) => tab.set(v), tabs: names().map((n) => ({ id: n, label: () => `${n} · ${value()[n]?.length ?? 0}` })), label: t`Collections` }) : null),
      h("span", { class: "m-ed-fill" }),
      () => (current() ? h(Button, { size: "sm", variant: "ghost", icon: trash, onClick: () => { const n = untrack(current); doc.update((d) => { const c = { ...d }; delete c[n]; return c; }, { label: t`Remove collection` }); } }, t`Remove collection`) : null)),
    () => {
      const n = current();
      if (!n) return h(Empty, { size: "sm", title: t`No collections yet` });
      return untrack(() => h(TreeEditor, { get value() { return value()[n] ?? []; }, onChange: (v: unknown) => doc.update((d) => ({ ...d, [n]: Array.isArray(v) ? v : [] }), { label: t`Edit records`, merge: `m${n}` }), label: n, search: true, history: false, expand: 2 }));
    },
    h("div", { class: "m-ed-i18n-add" },
      h(TextInput, { value: fresh, placeholder: "users", "aria-label": t`New collection name`, onKeyDown: (e: KeyboardEvent) => { if (e.key === "Enter") add(); } }),
      h(Button, { size: "sm", icon: plus, onClick: add }, t`Add collection`)));
}

/** A .mock.json file as collections of records. */
export function MockFile(props: { file: AppFile; ctx: EditorMountContext }): unknown {
  const doc = createEditorDoc<Mock>(props.file, {
    parse: (text) => {
      const v = JSON.parse(text.trim() ? text : "{}") as Mock;
      if (!v || typeof v !== "object" || Array.isArray(v) || Object.values(v).some((x) => !Array.isArray(x))) throw new Error(t`Mock data maps collection names to lists of records.`);
      return v;
    },
    serialize: (d) => stableJson(d),
  });
  return h(DocGuard as (p: Record<string, unknown>) => unknown, { doc, ctx: props.ctx, children: (value: () => Mock) => h(Collections, { doc, value }) });
}
