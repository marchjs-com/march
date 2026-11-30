// DesignInspector: the selected element's props, generated from the component's props table (the same metadata as
// the API reference and the Options panels) and drawn by PropertyGrid: switches for booleans, a choice for a set of
// values, numbers, texts; events and anything else (nodes, functions, objects) as code. Literal values are edited as
// values; anything the file computes stays code. The text of a text-only element is edited here too. Each change is
// one undo step of the designer; typing is written after a short pause, so a word is one step.
import { signal, computed, effect, untrack, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t } from "../../../core/i18n.ts";
import { val, cx, type MaybeFn, type ClassProp } from "../../../ui/util.ts";
import { attrOf, literalOf, isTextOnly, textOf, pathOf, atPath, type JsxNode } from "../../../designer/jsx.ts";
import type { PropInfo } from "../../../designer/props.ts";
import { PropertyGrid, type PropertySpec } from "../property-grid/index.ts";
import { Textarea, TextInput } from "../../../forms/inputs.ts";
import { Button } from "../../actions/button/index.ts";
import { Empty } from "../../feedback/empty/index.ts";
import { Badge } from "../../data/badge/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { code as codeIcon } from "../../../icons/glyphs/code.ts";
import { externalLink } from "../../../icons/glyphs/externalLink.ts";
import type { Designer } from "./designer.ts";

export interface DesignInspectorProps {
  /** The designer (createDesigner). @tr Tasarımcı (createDesigner). */
  designer: Designer;
  /** Props every HTML element offers (default class and id). @tr Her HTML öğesinin sunduğu özellikler (varsayılan class ve id). */
  htmlProps?: readonly PropInfo[] | undefined;
  /** The search box over the props (default true). @tr Özelliklerin üstündeki arama kutusu (varsayılan true). */
  search?: MaybeFn<boolean | undefined>;
  /** Opens a component's API page (default: the palette item's `href`, in a new tab). @tr Bir bileşenin API sayfasını açar (varsayılan: palet ögesinin `href` adresi, yeni sekmede). */
  onApi?: ((name: string) => void) | undefined;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: { region?: string; empty?: string; text?: string; props?: string; events?: string; code?: string; look?: string; several?: (n: number) => string } | undefined;
  /** Extra classes on the root. @tr Köke eklenen sınıflar. */
  class?: ClassProp;
}

const HTML_PROPS: readonly PropInfo[] = [
  { name: "class", kind: "string", doc: "CSS classes" },
  { name: "id", kind: "string", doc: "the element's id (an in-page link's target)" },
];
type Values = Record<string, unknown>;
/** A field edited as code: the attribute's code as written (`"text"` for a string, the expression otherwise). */
const isCode = (p: PropInfo): boolean => p.kind === "node" || p.kind === "function" || p.kind === "other" || p.kind === "icon";

/** `<DesignInspector designer={d} />`. */
export function DesignInspector(props: DesignInspectorProps): Element {
  const d = props.designer;
  const L = (k: Exclude<keyof NonNullable<DesignInspectorProps["labels"]>, "several">, dflt: () => string): string => props.labels?.[k] ?? dflt();
  const primary = computed(() => d.selected()[0] ?? null);
  // the grid is made again for another element (its kind or place); values follow the file in between
  const count = computed(() => d.selection().length);
  const key = computed(() => { const x = primary(); return x ? `${pathOf(d.doc(), x).join(".")}:${x.name}` : ""; });

  const panel = (x0: JsxNode): unknown => {
    const path = pathOf(untrack(d.doc), x0), name = x0.name;
    const current = (): JsxNode | null => atPath(untrack(d.doc), path);
    const infos = computed((): PropInfo[] => {
      const known = /^[A-Z]/.test(name) ? d.propsOf(name) : props.htmlProps ?? HTML_PROPS;
      const x = atPath(d.doc(), path);
      const extra = (x?.attrs ?? []).filter((a) => a.name && !known.some((p) => p.name === a.name)).map((a): PropInfo => ({ name: a.name, kind: a.name.startsWith("on") ? "function" : literalOf(a) !== undefined ? (typeof literalOf(a) === "boolean" ? "boolean" : typeof literalOf(a) === "number" ? "number" : "string") : "other" }));
      return [...known.filter((p) => p.name !== "children"), ...extra];
    });
    const valuesOf = (x: JsxNode | null): Values => {
      const out: Values = {};
      if (!x) return out;
      for (const p of untrack(infos)) {
        const a = attrOf(x, p.name);
        if (isCode(p)) { out[p.name] = !a ? "" : a.value.kind === "expr" ? a.value.code : a.value.kind === "string" ? JSON.stringify(a.value.text) : a.value.kind === "bool" ? "true" : ""; continue; }
        const v = literalOf(a);
        // a value the file computes ({size}) stays as it is: shown as code, not overwritten by a default
        out[p.name] = v ?? (p.kind === "boolean" ? p.default === "true" : p.kind === "number" ? (p.default && !Number.isNaN(Number(p.default)) ? Number(p.default) : null) : "");
      }
      return out;
    };
    const values = signal<Values>(valuesOf(x0));
    let pending: ReturnType<typeof setTimeout> | undefined, waiting: Values | null = null;
    // a hand edit (or an undo) changes the file: the grid follows, unless a change of ours is still on its way
    effect(() => { d.doc(); infos(); untrack(() => { if (!waiting) values.set(valuesOf(current())); }); });
    const write = (next: Values): void => {
      const x = current();
      if (!x) return;
      const before = valuesOf(x);
      for (const p of untrack(infos)) {
        const v = next[p.name];
        if (Object.is(v, before[p.name]) || (v ?? "") === (before[p.name] ?? "")) continue;
        const node = current();
        if (!node) return;
        const a = attrOf(node, p.name);
        if (isCode(p)) { const c = String(v ?? "").trim(); d.setAttr(node, p.name, c ? (/^"(?:[^"\\]|\\.)*"$/.test(c) ? (JSON.parse(c) as string) : { code: c }) : null); continue; }
        if (p.kind === "boolean") { d.setAttr(node, p.name, v ? true : p.default === "true" ? false : null); continue; }
        if (p.kind === "number") { d.setAttr(node, p.name, v == null || v === "" || Number.isNaN(v) ? null : Number(v)); continue; }
        // a string or a choice: empty, or the default, removes it (the component's default is shorter code)
        const s = String(v ?? "");
        d.setAttr(node, p.name, !s || (!a && s === p.default) ? null : s);
      }
    };
    const onChange = (next: Values): void => {
      // a switch or a choice is written now; typing after a pause (one undo step per word, not per letter)
      const typed = untrack(infos).some((p) => (p.kind === "string" || isCode(p)) && next[p.name] !== untrack(values)[p.name]);
      values.set(next);
      clearTimeout(pending);
      if (!typed) { waiting = null; write(next); return; }
      waiting = next;
      pending = setTimeout(() => { const w = waiting; waiting = null; if (w) write(w); }, 450);
    };
    onCleanup(() => { clearTimeout(pending); if (waiting) { const w = waiting; waiting = null; write(w); } });

    const specs = computed((): PropertySpec[] => infos().map((p): PropertySpec => {
      const group = p.name.startsWith("on") ? L("events", () => t`Events`) : isCode(p) ? L("code", () => t`Code`) : p.name === "class" || p.name === "id" ? L("look", () => t`Look`) : L("props", () => t`Props`);
      const base = { key: p.name, name: p.name, label: p.name, group, ...(p.doc ? { description: p.doc } : {}), keywords: `${p.type ?? ""} ${p.doc ?? ""}` };
      if (p.kind === "boolean") return { ...base, type: "switch" };
      if (p.kind === "number") return { ...base, type: "number", ...(p.default ? { placeholder: p.default } : {}) };
      if (p.kind === "enum") return { ...base, type: (p.options?.length ?? 0) <= 3 ? "segmented" : "select", options: [{ value: "", label: p.default ? t`default (${p.default})` : t`default` }, ...(p.options ?? []).map((o) => ({ value: o, label: o }))] };
      if (isCode(p)) return { ...base, type: "text", placeholder: p.name.startsWith("on") ? "() => { … }" : p.type ? `{ ${p.type} }` : "{ … }" };
      return { ...base, type: "text", ...(p.default ? { placeholder: p.default } : {}) };
    }));

    const text = computed(() => { const x = atPath(d.doc(), path); return x && isTextOnly(x) ? textOf(x) : null; });
    let textTimer: ReturnType<typeof setTimeout> | undefined, typing = false;
    // the field's own value: follows the file, except while the user is typing in it
    const textValue = signal(untrack(text) ?? "");
    effect(() => { const v = text(); untrack(() => { if (!typing) textValue.set(v ?? ""); }); });
    const item = d.itemOf(name);
    return h("div", { class: "m-dzi-panel" },
      h("header", { class: "m-dzi-head" },
        h("span", { class: "m-dzi-titles" },
          h("strong", { class: "m-dzi-title" }, item?.title ?? (x0.kind === "fragment" ? t`Fragment` : name)),
          item?.title || /^[a-z]/.test(name) ? h("code", { class: "m-dzi-name" }, x0.kind === "fragment" ? "<>" : `<${name}>`) : null,
          x0.slot ? h(Badge, { size: "xs" as const, tone: "neutral" as const }, x0.slot === "expr" ? "{…}" : x0.slot) : null),
        item?.href || props.onApi ? h(IconButton, { icon: externalLink, size: "sm", variant: "ghost", label: t`API reference`, onClick: () => { if (props.onApi) props.onApi(name); else globalThis.open?.(item!.href, "_blank", "noopener"); } }) : null,
        h(IconButton, { icon: codeIcon, size: "sm", variant: "ghost", label: t`Show in code`, onClick: () => { const x = current(); if (x) d.reveal.set(x); } })),
      () => (text() === null ? null : h("label", { class: "m-dzi-text" },
        h("span", { class: "m-dzi-textlabel" }, L("text", () => t`Text`)),
        h(Textarea, { rows: 2, value: textValue, disabled: d.readonly, onInput: (e: Event) => {
          const v = (e.target as HTMLTextAreaElement).value;
          clearTimeout(textTimer); typing = true;
          textTimer = setTimeout(() => { typing = false; const x = current(); if (x && v.trim() !== textOf(x)) d.setText(x, v.trim()); }, 450);
        } }))),
      x0.kind === "fragment" ? null : h(PropertyGrid, {
        properties: specs, value: values, onChange, history: false, dirty: false, footer: false, resetButtons: false, changeMarks: false,
        search: val(props.search) ?? true, label: () => item?.title ?? name, layout: "stacked",
      }),
    );
  };

  // a data item (a nav link, a pricing row…): its text and fields, and the actions on its list
  const dataKey = computed(() => { const it = d.data.item(); return it ? `${it.path}:${it.array?.start ?? -1}:${it.index}` : ""; });
  const dataPanel = (): unknown => {
    const it0 = untrack(d.data.item)!;
    const timers = new Map<string, ReturnType<typeof setTimeout>>();
    onCleanup(() => { for (const x of timers.values()) clearTimeout(x); });
    const later = (k: string, fn: () => void): void => { clearTimeout(timers.get(k)); timers.set(k, setTimeout(fn, 450)); };
    const field = (label: string, value: () => string, write: (v: string) => void, k: string): unknown => {
      const v = signal(untrack(value));
      effect(() => { const x = value(); untrack(() => { if (!timers.has(k)) v.set(x); }); });
      return h(TextInput, { label, size: "sm", value: v, disabled: d.readonly, onInput: (e: Event) => { const x = (e.target as HTMLInputElement).value; later(k, () => { timers.delete(k); write(x); }); } });
    };
    const src = (n: { start: number; end: number }): string => d.data.docs.get(it0.path)?.file.text().slice(n.start, n.end) ?? "";
    const many = !!it0.array;
    return h("div", { class: "m-dzi-panel" },
      h("header", { class: "m-dzi-head" },
        h("span", { class: "m-dzi-titles" },
          h("strong", { class: "m-dzi-title" }, many ? t`List item` : t`Text`),
          h("code", { class: "m-dzi-name" }, `${it0.path.replace(/^\/+/, "")}${many ? ` · ${it0.index + 1}/${it0.array!.items.length}` : ""}`))),
      it0.fields.length
        ? it0.fields.map((f) => field(f.key, () => { const it = d.data.item(); const g = it?.fields.find((x) => x.key === f.key); return g ? (g.node.kind === "string" ? g.node.value ?? "" : src(g.node)) : ""; }, (x) => d.data.setField(f.key, f.node.kind === "string" ? x : Number(x)), f.key))
        : field(t`Text`, () => d.data.item()?.str.value ?? "", (x) => d.data.setText(x), "text"),
      many ? h("div", { class: "m-dzi-actions" },
        h(Button, { size: "sm", variant: "secondary", onClick: () => d.data.add("after") }, t`Add a new item after`),
        h(Button, { size: "sm", variant: "ghost", onClick: () => d.data.add("before") }, t`Add an item before`),
        h(Button, { size: "sm", variant: "ghost", onClick: () => d.data.duplicate() }, t`Duplicate`),
        h(Button, { size: "sm", variant: "ghost", disabled: it0.index <= 0, onClick: () => d.data.move(-1) }, t`Move up`),
        h(Button, { size: "sm", variant: "ghost", disabled: it0.index >= it0.array!.items.length - 1, onClick: () => d.data.move(1) }, t`Move down`),
        h(Button, { size: "sm", variant: "danger", onClick: () => d.data.remove() }, t`Delete`)) : null,
    );
  };

  return h("div", { class: () => cx("m-dzi", val(props.class)), role: "region", "aria-label": () => L("region", () => t`Inspector`) },
    () => {
      if (dataKey()) return untrack(dataPanel);
      const k = key(), n = count();
      if (!k) return h(Empty, { size: "sm", class: "m-dzi-empty", title: L("empty", () => t`Select an element on the page or in the layers.`) });
      const x = untrack(primary)!;
      return [n > 1 ? h("p", { class: "m-dzi-several", role: "status" }, props.labels?.several?.(n) ?? t`${n} elements selected; showing the first.`) : null, untrack(() => panel(x))];
    });
}
