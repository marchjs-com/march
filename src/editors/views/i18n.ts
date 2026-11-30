// .i18n.json → a translation table (march/editors/types). The file maps languages to their texts:
//   { "en": { "hello": "Hello" }, "tr": { "hello": "Merhaba" } }
// One row per key, one column per language; a missing text is marked and counted, the search finds keys and texts,
// keys and languages are added, renamed and removed in place. Rows are keyed, so typing never redraws the table.
import { h } from "../../dom/h.ts";
import { signal, computed, untrack, effect } from "../../core/reactive.ts";
import { For as ForList } from "../../dom/for.ts";
const For = ForList as unknown as (p: Record<string, unknown>) => unknown;
import { t } from "../../core/i18n.ts";
import { TextInput } from "../../components/forms/text-input/index.ts";
import { SearchBox } from "../../components/forms/search-box/index.ts";
import { Button } from "../../components/actions/button/index.ts";
import { IconButton } from "../../components/actions/icon-button/index.ts";
import { Badge } from "../../components/data/badge/index.ts";
import { Empty } from "../../components/feedback/empty/index.ts";
import { plus } from "../../icons/glyphs/plus.ts";
import { trash } from "../../icons/glyphs/trash.ts";
import { createEditorDoc, DocGuard, stableJson, type AppFile, type EditorMountContext, type EditorDoc } from "../index.ts";

/** Languages → key → text. */
export type I18nDoc = Record<string, Record<string, string>>;
/** Every key in first-seen order. */
export const keysOf = (d: I18nDoc): string[] => { const s = new Set<string>(); for (const l of Object.values(d)) for (const k of Object.keys(l)) s.add(k); return [...s]; };
/** Checks the shape: an object of objects of texts. */
export function checkI18n(v: unknown): string | null {
  if (!v || typeof v !== "object" || Array.isArray(v)) return t`The file maps languages to { key: text } objects.`;
  for (const [lang, m] of Object.entries(v)) {
    if (!m || typeof m !== "object" || Array.isArray(m)) return t`"${lang}" must be an object of texts.`;
    for (const [k, x] of Object.entries(m)) if (typeof x !== "string") return t`"${lang}.${k}" must be a text.`;
  }
  return null;
}

function Table(props: { doc: EditorDoc<I18nDoc>; value: () => I18nDoc }): Element {
  const { doc, value } = props;
  const query = signal(""), onlyMissing = signal(false), newKey = signal(""), newLang = signal("");
  const langs = computed(() => Object.keys(value()));
  const keys = computed(() => keysOf(value()));
  const missing = computed(() => Object.fromEntries(langs().map((l) => [l, keys().filter((k) => !value()[l]?.[k]).length])));
  const shown = computed(() => {
    const q = query().trim().toLocaleLowerCase(), v = untrack(value);
    return keys().filter((k) => (!onlyMissing() || langs().some((l) => !value()[l]?.[k])) && (!q || k.toLocaleLowerCase().includes(q) || langs().some((l) => (v[l]?.[k] ?? "").toLocaleLowerCase().includes(q))));
  });
  const setText = (lang: string, key: string, text: string): void => doc.update((d) => ({ ...d, [lang]: { ...d[lang], [key]: text } }), { label: t`Edit text`, merge: `${lang}.${key}` });
  const addKey = (): void => {
    const k = untrack(newKey).trim();
    if (!k || keys().includes(k)) return;
    doc.update((d) => Object.fromEntries(Object.entries(d).map(([l, m]) => [l, { ...m, [k]: "" }])), { label: t`Add key` });
    newKey.set("");
  };
  const removeKey = (k: string): void => doc.update((d) => Object.fromEntries(Object.entries(d).map(([l, m]) => { const c = { ...m }; delete c[k]; return [l, c]; })), { label: t`Remove key` });
  const addLang = (): void => {
    const l = untrack(newLang).trim();
    if (!l || langs().includes(l)) return;
    doc.update((d) => ({ ...d, [l]: Object.fromEntries(keysOf(d).map((k) => [k, ""])) }), { label: t`Add language` });
    newLang.set("");
  };
  const removeLang = (l: string): void => doc.update((d) => { const c = { ...d }; delete c[l]; return c; }, { label: t`Remove language` });
  return h("div", { class: "m-ed-i18n" },
    h("div", { class: "m-ed-i18n-tools" },
      h(SearchBox, { size: "sm", value: query, placeholder: t`Search keys and texts`, label: t`Search keys and texts` }),
      h(Button, { size: "sm", variant: () => (onlyMissing() ? "primary" : "ghost"), pressed: onlyMissing, onClick: () => onlyMissing.set(!untrack(onlyMissing)) }, t`Only missing`),
      h("span", { class: "m-ed-fill" }),
      h("span", { class: "m-ed-count" }, () => t`${keys().length} keys`)),
    h("div", { class: "m-ed-i18n-grid", role: "table", "aria-label": t`Translations`,
      // the column count through the CSSOM (the CSP refuses style="")
      ref: (el: HTMLElement) => { effect(() => el.style.setProperty("--m-ed-cols", String(langs().length))); } },
      h("div", { class: "m-ed-i18n-row is-head", role: "row" },
        h("span", { role: "columnheader" }, t`Key`),
        h(For, { each: langs, children: (l: () => string) => h("span", { role: "columnheader", class: "m-ed-i18n-lang" },
          h("b", null, l), () => (missing()[l()] ? h(Badge, { size: "xs", tone: "warning", label: t`missing` }, () => String(missing()[l()])) : h(Badge, { size: "xs", tone: "success" }, "✓")),
          h(IconButton, { icon: trash, size: "xs", variant: "ghost", label: () => t`Remove language ${l()}`, onClick: () => removeLang(l()) })) })),
      h(For, {
        each: shown, fallback: h(Empty, { size: "sm", title: () => (keys().length ? t`Nothing matches` : t`No keys yet`) }),
        children: (k: () => string) => h("div", { class: "m-ed-i18n-row", role: "row" },
          h("span", { role: "rowheader", class: "m-ed-i18n-key" }, h("code", null, k), h(IconButton, { icon: trash, size: "xs", variant: "ghost", label: () => t`Remove key ${k()}`, onClick: () => removeKey(k()) })),
          h(For, { each: langs, children: (l: () => string) => h("span", { role: "cell", class: () => (value()[l()]?.[k()] ? "" : "is-missing") },
            h(TextInput, { get value() { return value()[l()]?.[k()] ?? ""; }, onChange: (s: string) => setText(l(), k(), s), "aria-label": `${untrack(k)} · ${untrack(l)}`, placeholder: untrack(() => value()[langs()[0] ?? ""]?.[k()] ?? "") })) })),
      })),
    h("div", { class: "m-ed-i18n-add" },
      h(TextInput, { value: newKey, placeholder: t`new.key`, "aria-label": t`New key`, onKeyDown: (e: KeyboardEvent) => { if (e.key === "Enter") addKey(); } }),
      h(Button, { size: "sm", icon: plus, onClick: addKey }, t`Add key`),
      h(TextInput, { value: newLang, placeholder: "de", "aria-label": t`New language code`, onKeyDown: (e: KeyboardEvent) => { if (e.key === "Enter") addLang(); } }),
      h(Button, { size: "sm", variant: "ghost", icon: plus, onClick: addLang }, t`Add language`)));
}

/** A .i18n.json file as a translation table. */
export function I18nFile(props: { file: AppFile; ctx: EditorMountContext }): unknown {
  const doc = createEditorDoc<I18nDoc>(props.file, {
    parse: (text) => { const v = JSON.parse(text.trim() ? text : "{}") as I18nDoc; const e = checkI18n(v); if (e) throw new Error(e); return v; },
    serialize: (d) => stableJson(d),
  });
  return h(DocGuard as (p: Record<string, unknown>) => unknown, { doc, ctx: props.ctx, children: (value: () => I18nDoc) => h(Table, { doc, value }) });
}
