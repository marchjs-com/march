// TranslationEditor (march/configure): translate an app's texts key by key. The catalogs (one object of key → text per
// language) become rows: the key, the source text and the translation in the chosen language, edited in place (a
// Textarea). A bar per language fills with how much is translated (Progress); a filter shows all, missing or plural
// keys and a search finds a key or a word. Plural messages ("{n, plural, one {# item} other {# items}}") list the plural
// categories the target language needs (Intl.PluralRules: Arabic six, Turkish two…) and mark the ones missing. The
// preview under a row shows the translation formatted for sample numbers, right to left for Arabic, Hebrew, Persian…
//
// READ prop catalogs (bind), source, target (bind), filter (bind), query (bind), samples, labels, motion
// STATE catalogs, target, filter, query, the open row (local when not bound)
// DERIVE keys, missing per language, plural categories needed / present, the preview
// COMPOSE ChoicePicker (language), Segmented (filter), SearchBox, Textarea, Progress, Badge
// ANIMATE the progress bars fill, a finished row flashes (play)
// FORMAT percent, plural (Intl.PluralRules), direction (rtl)
// EMIT onEdit
// TRANSLATE every text
import "./translation-editor.css";
import { signal, computed, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { For } from "../../../dom/for.ts";
import { t, messages, locale } from "../../../core/i18n.ts";
import { val, cx, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { model, live } from "../../../forms/util.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { ChoicePicker } from "../../forms/choice-picker/index.ts";
import { Segmented } from "../../forms/segmented/index.ts";
import { SearchBox } from "../../forms/search-box/index.ts";
import { Textarea } from "../../forms/textarea/index.ts";
import { Progress } from "../../feedback/progress/index.ts";
import { Badge } from "../../data/badge/index.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** Every language's texts: language → key → text. @tr Her dilin metinleri: dil → anahtar → metin. */
export type Catalogs = Record<string, Record<string, string>>;

/** Own texts. @tr Kendi metinler. */
export interface TranslationEditorLabels {
  language?: string | undefined;
  filter?: string | undefined;
  all?: string | undefined;
  missing?: string | undefined;
  plural?: string | undefined;
  search?: string | undefined;
  done?: ((percent: string) => string) | undefined;
  needs?: ((cats: string) => string) | undefined;
  lacks?: ((cats: string) => string) | undefined;
  preview?: string | undefined;
  empty?: string | undefined;
  translation?: ((key: string) => string) | undefined;
}

export interface TranslationEditorProps {
  /** The catalogs; `bind:catalogs`. @tr Kataloglar; `bind:catalogs`. */
  catalogs?: MaybeFn<Catalogs | undefined>;
  /** Writes the catalogs back (`bind:catalogs`). @tr Katalogları geri yazar (`bind:catalogs`). */
  setCatalogs?: ((v: Catalogs) => void) | undefined;
  /** The source language (default the first). @tr Kaynak dil (varsayılan ilki). */
  source?: MaybeFn<string | undefined>;
  /** The language being translated; `bind:target`. @tr Çevrilen dil; `bind:target`. */
  target?: MaybeFn<string | undefined>;
  /** Writes the target back (`bind:target`). @tr Hedefi geri yazar (`bind:target`). */
  setTarget?: ((v: string) => void) | undefined;
  /** "all" (default), "missing" or "plural"; `bind:filter`. @tr "all" (varsayılan), "missing" ya da "plural"; `bind:filter`. */
  filter?: MaybeFn<"all" | "missing" | "plural" | undefined>;
  /** Writes the filter back (`bind:filter`). @tr Süzgeci geri yazar (`bind:filter`). */
  setFilter?: ((v: "all" | "missing" | "plural") => void) | undefined;
  /** The search text; `bind:query`. @tr Arama metni; `bind:query`. */
  query?: MaybeFn<string | undefined>;
  /** Writes the search back (`bind:query`). @tr Aramayı geri yazar (`bind:query`). */
  setQuery?: ((v: string) => void) | undefined;
  /** Sample numbers for the plural preview (default 0, 1, 2, 5, 21). @tr Çoğul önizleme için örnek sayılar (varsayılan 0, 1, 2, 5, 21). */
  samples?: MaybeFn<readonly number[] | undefined>;
  /** Called with every edit. @tr Her düzenlemede çağrılır. */
  onEdit?: Handler<[lang: string, key: string, text: string]> | undefined;
  /** Own texts. @tr Kendi metinler. */
  labels?: TranslationEditorLabels | undefined;
  /** false / "none": bars and rows change without motion (reduced motion does the same). @tr false / "none": çubuklar ve satırlar animasyonsuz değişir (azaltılmış hareket de aynısını yapar). */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Extra classes. @tr Ek sınıflar. */
  class?: ClassProp;
}

const RTL = new Set(["ar", "he", "fa", "ur", "ps", "sd", "ug", "yi", "dv", "ckb"]);
/** The writing direction of a language. @tr Bir dilin yazı yönü. */
export const langDir = (lang: string): "rtl" | "ltr" => (RTL.has(lang.split(/[-_]/)[0]!.toLowerCase()) ? "rtl" : "ltr");
/** The plural categories a language needs (Intl.PluralRules). @tr Bir dilin gerektirdiği çoğul kategorileri (Intl.PluralRules). */
export function pluralCategories(lang: string): string[] {
  try { return [...new Intl.PluralRules(lang).resolvedOptions().pluralCategories]; } catch { return ["one", "other"]; }
}

interface PluralPart { start: number; end: number; variable: string; cases: Map<string, string> }
/** The first `{x, plural, …}` of an ICU message: its variable and cases. @tr Bir ICU mesajının ilk `{x, plural, …}` kısmı: değişkeni ve durumları. */
export function parsePlural(msg: string): PluralPart | null {
  const m = /\{\s*(\w+)\s*,\s*plural\s*,/.exec(msg);
  if (!m) return null;
  let i = m.index + m[0].length;
  const cases = new Map<string, string>();
  for (;;) {
    while (/\s/.test(msg[i] ?? "")) i++;
    if (msg[i] === "}" || i >= msg.length) break;
    const sel = /^(=\d+|\w+)/.exec(msg.slice(i));
    if (!sel) return null;
    i += sel[0].length;
    while (/\s/.test(msg[i] ?? "")) i++;
    if (msg[i] !== "{") return null;
    let depth = 0, j = i;
    for (; j < msg.length; j++) { if (msg[j] === "{") depth++; else if (msg[j] === "}" && --depth === 0) break; }
    cases.set(sel[1]!, msg.slice(i + 1, j));
    i = j + 1;
  }
  return { start: m.index, end: i + 1, variable: m[1]!, cases };
}
/** Format a message's plural for a number in a language (`#` is the number; other `{var}` stay). @tr Bir mesajın çoğulunu bir dilde bir sayı için biçimler (`#` sayıdır; diğer `{var}` kalır). */
export function previewPlural(msg: string, n: number, lang: string): string {
  const p = parsePlural(msg);
  if (!p) return msg;
  let cat = "other";
  try { cat = new Intl.PluralRules(lang).select(n); } catch { /* the default */ }
  const body = p.cases.get(`=${n}`) ?? p.cases.get(cat) ?? p.cases.get("other") ?? "";
  const num = new Intl.NumberFormat(lang).format(n);
  return msg.slice(0, p.start) + body.replace(/#/g, num) + msg.slice(p.end);
}

const fold = (s: string): string => s.toLocaleLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ı/g, "i");

/** `<TranslationEditor bind:catalogs={$catalogs} source="en" bind:target={$lang} />` */
export function TranslationEditor(props: TranslationEditorProps): Element {
  const L = (): TranslationEditorLabels => props.labels ?? {};
  const [catalogs, setCatalogs] = model<Catalogs>(props, {}, "catalogs");
  const langs = computed(() => Object.keys(catalogs()));
  const source = (): string => val(props.source) ?? langs()[0] ?? "en";
  const [target, setTarget] = model<string>(props, untrack(() => langs().find((l) => l !== source()) ?? source()), "target");
  const [filter, setFilter] = model<"all" | "missing" | "plural">(props, "all", "filter");
  const [query, setQuery] = model<string>(props, "", "query");
  const open = signal<string | null>(null);
  const keys = computed(() => [...new Set(Object.values(catalogs()).flatMap((c) => Object.keys(c)))].sort());
  const text = (lang: string, key: string): string => catalogs()[lang]?.[key] ?? "";
  const lacking = (key: string, lang: string): string[] => {
    const tx = text(lang, key), src = text(source(), key);
    if (!parsePlural(src)) return [];
    const p = parsePlural(tx);
    if (!p) return tx ? pluralCategories(lang) : [];
    return pluralCategories(lang).filter((c) => !p.cases.has(c));
  };
  const isMissing = (key: string, lang: string): boolean => !text(lang, key).trim() || lacking(key, lang).length > 0;
  const done = (lang: string): number => (keys().length ? keys().filter((k) => !isMissing(k, lang)).length / keys().length : 1);
  const pct = (v: number): string => new Intl.NumberFormat(locale(), { style: "percent", maximumFractionDigits: 0 }).format(v);
  const shown = computed(() => {
    const q = fold(query().trim()), f = filter(), tg = target();
    return keys().filter((k) => (f === "all" || (f === "missing" ? isMissing(k, tg) : !!parsePlural(text(source(), k)))) && (!q || fold(`${k} ${text(source(), k)} ${text(tg, k)}`).includes(q)));
  });
  const edit = (key: string, v: string): void => {
    const tg = untrack(target), all = untrack(catalogs);
    const wasMissing = untrack(() => isMissing(key, tg));
    setCatalogs({ ...all, [tg]: { ...(all[tg] ?? {}), [key]: v } });
    props.onEdit?.(tg, key, v);
    if (wasMissing && !untrack(() => isMissing(key, tg)) && !still(props.motion)) {
      const row = [...root.querySelectorAll(".m-i18n-row")].find((r) => r.getAttribute("data-key") === key);
      if (row) play(row, { transform: ["scale(1.015)", "none"] }, { duration: 420, easing: "spring" });
    }
  };
  const samples = (): readonly number[] => val(props.samples) ?? [0, 1, 2, 5, 21];

  const row = (k: () => string): Element => {
    const key = k();
    const plural = (): boolean => !!parsePlural(text(source(), key));
    return h("li", { class: () => cx("m-i18n-row", isMissing(key, target()) && "is-missing", open() === key && "is-open"), "data-key": key },
      h("div", { class: "m-i18n-key" },
        h("code", {}, key),
        () => (plural() ? h(Badge, { size: "xs", tone: "info" }, () => L().plural ?? t`Plural`) : null),
        () => (isMissing(key, target()) ? h(Badge, { size: "xs", tone: "warn" }, () => L().missing ?? t`Missing`) : null)),
      h("p", { class: "m-i18n-source", dir: () => langDir(source()), lang: source }, () => text(source(), key)),
      h("div", { class: "m-i18n-target", dir: () => langDir(target()), lang: target, onFocusIn: () => open.set(key) },
        h(Textarea, { rows: 1, value: live(() => text(target(), key)), "aria-label": L().translation?.(key) ?? t`Translation of ${key}`, onChange: (v: string) => edit(key, v) })),
      () => (plural() && open() === key ? h("div", { class: "m-i18n-plural" },
        h("p", { class: "m-i18n-needs" }, () => L().needs?.(pluralCategories(target()).join(", ")) ?? t`${target()} needs: ${pluralCategories(target()).join(", ")}`),
        () => (lacking(key, target()).length ? h("p", { class: "m-i18n-lacks" }, () => L().lacks?.(lacking(key, target()).join(", ")) ?? t`Missing forms: ${lacking(key, target()).join(", ")}`) : null)) : null),
      () => (open() === key && text(target(), key) ? h("div", { class: "m-i18n-preview", dir: langDir(target()), lang: target(), "aria-label": L().preview ?? t`Preview` },
        ...(plural() ? samples().map((n) => h("span", { class: "m-i18n-sample" }, previewPlural(text(target(), key), n, target()))) : [h("span", { class: "m-i18n-sample" }, text(target(), key))])) : null)) as Element;
  };

  const root: HTMLElement = h("section", { class: () => cx("m-i18n", val(props.class)) },
    h("ul", { class: "m-i18n-langs" }, () => langs().filter((l) => l !== source()).map((l) => h("li", { class: cx("m-i18n-lang", l === target() && "is-target") },
      h(Progress, { size: "sm", value: () => done(l) * 100, max: 100, smooth: !still(props.motion), tone: () => (done(l) >= 1 ? "success" : "primary"), label: () => `${l} · ${L().done?.(pct(done(l))) ?? t`${pct(done(l))} translated`}` })))),
    h("div", { class: "m-i18n-tools" },
      h(ChoicePicker, { class: "m-i18n-picker", "aria-label": L().language ?? t`Language`, value: live(target), onChange: (v: string | null) => { if (v) setTarget(v); }, get options() { return langs().filter((l) => l !== source()); } }),
      h(Segmented, { size: "sm" as const, "aria-label": L().filter ?? t`Show`, value: live(filter), onChange: (v: "all" | "missing" | "plural" | null) => { if (v) setFilter(v); },
        get options() { return [{ value: "all", label: L().all ?? t`All` }, { value: "missing", label: L().missing ?? t`Missing` }, { value: "plural", label: L().plural ?? t`Plural` }]; } }),
      h(SearchBox, { class: "m-i18n-search", size: "sm", value: query, setValue: (v: string) => setQuery(v), placeholder: L().search ?? t`Search keys and texts`, label: L().search ?? t`Search keys and texts` })),
    h("ul", { class: "m-i18n-rows" }, h(For, { each: shown, children: row })),
    () => (shown().length ? null : h("p", { class: "m-i18n-empty" }, () => L().empty ?? t`Nothing to show.`))) as HTMLElement;
  return root;
}
