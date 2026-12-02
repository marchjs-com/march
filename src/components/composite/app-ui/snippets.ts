// The code editor's snippets for March (march-app-ui's code files): a short word that writes a whole piece (a
// component, a signal, an effect, a list…), the caret where the writing goes on (`$0`). codeEditorPlugin offers the ones
// whose word starts with what is typed, beside the other suggestions.
import type { CodeSuggestion } from "../source-editor/types.ts";
import { t, messages } from "../../../core/i18n.ts";

messages("tr", {
  "Component": "Bileşen", "Async component (waits for data)": "Async bileşen (veri bekler)", "Generator component (list in steps)": "Generator bileşen (kademeli liste)",
  "Signal ($ variable)": "Sinyal ($ değişken)", "Computed value": "Hesaplanan değer", "Effect (runs on change)": "Etki (değişince çalışır)", "List (<For>)": "Liste (<For>)",
  "Condition (<If>)": "Koşul (<If>)", "Loading / error (<Try>)": "Yükleniyor / hata (<Try>)", "Data query": "Veri sorgusu", "Click event": "Tıklama olayı",
  "March import": "March içe aktarma", "Snippets": "Kalıplar", "snippet": "kalıp",
});

/** A snippet: its word, what it is, and its text (`$0`: where the caret lands). */
export interface CodeSnippet { word: string; title: string; body: string }

/** March's snippets (TSX; English titles, shown in the active language). */
export const MARCH_SNIPPETS: readonly CodeSnippet[] = [
  { word: "comp", title: "Component", body: "export function $0Name(props: { label?: string }) {\n  return <div>\n    {props.label}\n  </div>\n}" },
  { word: "acomp", title: "Async component (waits for data)", body: "export async function Page() {\n  const data = await $0\n  return <div>{data}</div>\n}" },
  { word: "gcomp", title: "Generator component (list in steps)", body: "export function* List(props: { items: string[] }) {\n  for (const item of props.items) yield <li>{item}</li>$0\n}" },
  { word: "sig", title: "Signal ($ variable)", body: "let $$0name = 0" },
  { word: "computed", title: "Computed value", body: "const $0name = computed(() => )" },
  { word: "eff", title: "Effect (runs on change)", body: "effect(() => {\n  $0\n})" },
  { word: "forj", title: "List (<For>)", body: "<For each={$0$items}>{(item) => <li>{item()}</li>}</For>" },
  { word: "ifj", title: "Condition (<If>)", body: "<If when={$0$open}>\n  \n</If>" },
  { word: "tryj", title: "Loading / error (<Try>)", body: "<Try loading={<Spinner />} fallback={(e, retry) => <ErrorBox error={e} onRetry={retry} />}>\n  $0\n</Try>" },
  { word: "query", title: "Data query", body: "const data = query(() => fetch(\"$0/api\").then((r) => r.json()))" },
  { word: "onclick", title: "Click event", body: "on:click={() => { $0 }}" },
  { word: "imp", title: "March import", body: "import { $0 } from \"march/ui\"" },
];

/**
 * The rows for the word being typed (`word`): the snippets that start with it, each written with the line's indent
 * (`pad`) on its next lines and the caret at its `$0`.
 */
export function snippetRows(word: string, pad: string, list: readonly CodeSnippet[] = MARCH_SNIPPETS): CodeSuggestion[] {
  if (word.length < 2) return [];
  const w = word.toLowerCase();
  return list.filter((s) => s.word.startsWith(w)).map((s) => {
    const text = s.body.replace(/\n/g, `\n${pad}`), at = text.indexOf("$0"), insert = text.replace("$0", "");
    const title = MARCH_SNIPPETS.includes(s) ? t(s.title) : s.title;
    return { label: s.word, hint: title, insert, back: at < 0 ? 0 : insert.length - at, source: "march", group: t`Snippets`,
      doc: { kind: t`snippet`, signature: title, doc: insert } };
  });
}
