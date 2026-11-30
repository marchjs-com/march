// .env → a list of variables with masked values (march/editors/types). Comments and blank lines are kept where they
// are; a value is hidden until its eye is pressed (or "Show values" for all), so a screen share does not leak it.
// Values with spaces, # or quotes are written in double quotes; the rest stays as it was typed.
import { h } from "../../dom/h.ts";
import { signal, computed, untrack } from "../../core/reactive.ts";
import { For as ForList } from "../../dom/for.ts";
import { t } from "../../core/i18n.ts";
import { TextInput } from "../../components/forms/text-input/index.ts";
import { PasswordInput } from "../../components/forms/password-input/index.ts";
import { Button } from "../../components/actions/button/index.ts";
import { IconButton } from "../../components/actions/icon-button/index.ts";
import { Empty } from "../../components/feedback/empty/index.ts";
import { plus } from "../../icons/glyphs/plus.ts";
import { trash } from "../../icons/glyphs/trash.ts";
import { createEditorDoc, DocGuard, type AppFile, type EditorMountContext, type EditorDoc } from "../index.ts";

const For = ForList as unknown as (p: Record<string, unknown>) => unknown;

/** One line of a .env file: a variable (with an optional comment after it) or a line kept as it is. */
export type EnvLine = { id: number; key: string; value: string; export?: boolean } | { id: number; raw: string };
let seq = 0;
const KEY = /^[A-Za-z_][A-Za-z0-9_.-]*$/;

/** Reads a .env text (KEY=value, export KEY=value, "quoted" and 'quoted' values, comments). */
export function parseEnv(text: string): EnvLine[] {
  return text.replace(/\r\n?/g, "\n").replace(/\n$/, "").split("\n").map((line): EnvLine => {
    const m = /^\s*(export\s+)?([A-Za-z_][A-Za-z0-9_.-]*)\s*=\s*(.*)$/.exec(line);
    if (!m) return { id: ++seq, raw: line };
    let v = m[3]!.trim();
    if (/^"(.*)"$/.test(v)) v = v.slice(1, -1).replace(/\\n/g, "\n").replace(/\\"/g, '"').replace(/\\\\/g, "\\");
    else if (/^'(.*)'$/.test(v)) v = v.slice(1, -1);
    else v = v.replace(/\s+#.*$/, "");
    return { id: ++seq, key: m[2]!, value: v, ...(m[1] ? { export: true } : {}) };
  });
}
/** Writes the lines back (a value that needs it is double-quoted). */
export function serializeEnv(lines: readonly EnvLine[]): string {
  const out = lines.map((l) => {
    if ("raw" in l) return l.raw;
    const v = /[\s#"'\\]|^$/.test(l.value) && l.value !== "" ? `"${l.value.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n")}"` : l.value;
    return `${l.export ? "export " : ""}${l.key}=${v}`;
  });
  return out.join("\n") + "\n";
}

function EnvList(props: { doc: EditorDoc<EnvLine[]>; value: () => EnvLine[] }): Element {
  const { doc, value } = props;
  const reveal = signal(false), newKey = signal("");
  const vars = computed(() => value().filter((l): l is Extract<EnvLine, { key: string }> => "key" in l));
  const dupes = computed(() => { const seen = new Set<string>(), d = new Set<string>(); for (const v of vars()) { if (seen.has(v.key)) d.add(v.key); seen.add(v.key); } return d; });
  const edit = (id: number, patch: Partial<{ key: string; value: string }>, merge: string): void =>
    doc.update((ls) => ls.map((l) => (l.id === id && "key" in l ? { ...l, ...patch } : l)), { label: t`Edit variable`, merge });
  const add = (): void => {
    const k = untrack(newKey).trim();
    if (!KEY.test(k)) return;
    doc.update((ls) => [...ls, { id: ++seq, key: k, value: "" }], { label: t`Add variable` });
    newKey.set("");
  };
  return h("div", { class: "m-ed-env" },
    h("div", { class: "m-ed-i18n-tools" },
      h(Button, { size: "sm", variant: "ghost", pressed: reveal, onClick: () => reveal.set(!untrack(reveal)) }, () => (reveal() ? t`Hide values` : t`Show values`)),
      h("span", { class: "m-ed-fill" }),
      h("span", { class: "m-ed-count" }, () => t`${vars().length} variables`)),
    h("div", { class: "m-ed-env-list", role: "list" },
      h(For, {
        each: vars, key: "id", fallback: h(Empty, { size: "sm", title: t`No variables yet` }),
        children: (v: () => Extract<EnvLine, { key: string }>) => h("div", { class: () => (dupes().has(v().key) ? "m-ed-env-row is-dupe" : "m-ed-env-row"), role: "listitem" },
          h(TextInput, { class: "m-ed-env-key", get value() { return v().key; }, onChange: (k: string) => edit(untrack(v).id, { key: k }, `k${untrack(v).id}`), "aria-label": t`Name`, error: () => (!KEY.test(v().key) ? t`Letters, digits and _` : dupes().has(v().key) ? t`Defined twice` : null) }),
          h("span", { class: "m-ed-env-eq", "aria-hidden": "true" }, "="),
          () => (reveal()
            ? h(TextInput, { get value() { return untrack(v).value; }, onChange: (s: string) => edit(untrack(v).id, { value: s }, `v${untrack(v).id}`), "aria-label": t`Value` })
            : h(PasswordInput, { get value() { return untrack(v).value; }, onChange: (s: string) => edit(untrack(v).id, { value: s }, `v${untrack(v).id}`), "aria-label": t`Value`, autocomplete: "off" })),
          h(IconButton, { icon: trash, size: "xs", variant: "ghost", label: t`Remove`, onClick: () => doc.update((ls) => ls.filter((l) => l.id !== untrack(v).id), { label: t`Remove variable` }) })),
      })),
    h("div", { class: "m-ed-i18n-add" },
      h(TextInput, { value: newKey, placeholder: "API_URL", "aria-label": t`New variable name`, onKeyDown: (e: KeyboardEvent) => { if (e.key === "Enter") add(); } }),
      h(Button, { size: "sm", icon: plus, disabled: () => !KEY.test(newKey().trim()), onClick: add }, t`Add variable`)),
    h("p", { class: "m-ed-hint" }, t`Never commit real secrets: keep .env in .gitignore and share a .env.example.`));
}

/** A .env file as masked variables. */
export function EnvFile(props: { file: AppFile; ctx: EditorMountContext }): unknown {
  // the lines keep their ids while the text is the editor's own; an outside edit reads them again
  const doc = createEditorDoc<EnvLine[]>(props.file, { parse: parseEnv, serialize: serializeEnv });
  return h(DocGuard as (p: Record<string, unknown>) => unknown, { doc, ctx: props.ctx, children: (value: () => EnvLine[]) => h(EnvList, { doc, value }) });
}
