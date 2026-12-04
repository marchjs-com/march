// LanguagePicker's "search" look, loaded the first time it is drawn (the menu, select and list looks do not carry it):
// a button with the current language's own name opens a Popover with a SearchBox over an OptionList. The search
// ignores accents, case and the Turkish dotted / dotless i (the shared rank()) and finds a language by its own name,
// its name in the current language, its English name or its code. With no search, the visitor's own languages
// (navigator.languages found in the list) and the recent picks sit on top in their own groups.
import "./search.css";
import { h } from "../../../dom/h.ts";
import { t, locale } from "../../../core/i18n.ts";
import { signal, computed, effect, untrack } from "../../../core/reactive.ts";
import { languageName, matchLocale } from "../../../i18n/locales.ts";
import { cx, val, uid } from "../../../ui/util.ts";
import { rank } from "../../../ui/fold.ts";
import { live } from "../../../forms/util.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { persisted } from "../../../managers/storage/index.ts";
import { Button } from "../../actions/button/index.ts";
import { Popover } from "../../overlays/popover/index.ts";
import { SearchBox } from "../../forms/search-box/index.ts";
import { OptionList, type OptionItem } from "../../forms/option-list/index.ts";
import { chevronsUpDown } from "../../../icons/glyphs/chevronsUpDown.ts";
import type { IconProp } from "../../../icons/types.ts";
import type { LanguagePickerProps, LanguageSpec } from "./index.ts";

/** What LanguagePicker hands its search look: its props, its language list and its helpers. */
export interface LanguageSearchProps {
  p: LanguagePickerProps;
  list: () => LanguageSpec[];
  labelOf: (l: LanguageSpec) => string;
  subOf: (l: LanguageSpec) => string | null;
  flagOf: (l: LanguageSpec) => unknown;
  pick: (code: string) => void;
  label: () => string;
  icon: IconProp | null;
}

const short = (code: string): string => (code.split(/[-_]/)[0] ?? code).toUpperCase();

/** The visitor's own languages found in `codes` (navigator.languages, exact or by base language), in their order. */
export function suggestedLanguages(codes: readonly string[], wanted: readonly string[] = globalThis.navigator?.languages ?? []): string[] {
  const out: string[] = [];
  for (const w of wanted) { const m = matchLocale([w], codes); if (m && !out.includes(m)) out.push(m); }
  return out;
}

export function LanguageSearch(o: LanguageSearchProps): unknown {
  const spec = (code: string): LanguageSpec => o.list().find((l) => l.code === code) ?? { code };
  // the picker's helpers by code, and its props with their defaults
  const p = {
    codes: () => o.list().map((l) => l.code), labelOf: (c: string) => o.labelOf(spec(c)), subOf: (c: string) => o.subOf(spec(c)),
    flagOf: (c: string) => o.flagOf(spec(c)), pick: o.pick, label: o.label, icon: o.icon, size: o.p.size, placement: o.p.placement,
    recent: o.p.recent ?? 3, suggest: o.p.suggest !== false, searchLabel: o.p.searchLabel, motion: o.p.motion, class: o.p.class,
  };
  const query = signal(""), active = signal(-1), open = signal(false);
  const recent = p.recent > 0 ? persisted<string[]>("march-locale.recent", []) : signal<string[]>([]);
  const listId = uid("m-langpick-list");
  let field: HTMLInputElement | null = null;

  const items = computed<OptionItem<string>[]>(() => {
    locale();
    const q = query().trim();
    const codes = p.codes();
    const item = (code: string, group?: string): OptionItem<string> => ({
      value: code, group, icon: p.flagOf(code) ?? undefined,
      label: h("span", { class: "m-langpick-native", lang: code, dir: "auto" }, p.labelOf(code)),
      hint: p.subOf(code) ?? undefined,
      trailing: h("span", { class: "m-langpick-tag", "aria-hidden": "true" }, short(code)),
    });
    if (q) return rank(q, codes, (code) => ({ title: p.labelOf(code), keywords: [p.subOf(code) ?? "", languageName(code, "en"), code] })).map((r) => item(r.item));
    const out: OptionItem<string>[] = [];
    const seen = new Set<string>();
    const group = (list: readonly string[], name: string): void => {
      for (const code of list) if (codes.includes(code) && !seen.has(code)) { seen.add(code); out.push(item(code, name)); }
    };
    if (p.suggest) group(suggestedLanguages(codes), t`Suggested`);
    if (p.recent > 0) group(recent().slice(0, p.recent), t`Recent`);
    const restName = out.length ? t`All languages` : undefined;
    for (const code of codes) if (!seen.has(code)) out.push(item(code, restName));
    return out;
  });
  // a new search: the first match is the one Enter picks
  effect(() => { query(); active.set(untrack(query) ? 0 : -1); });

  const close = (): void => { open.set(false); query.set(""); active.set(-1); trigger.focus(); };
  const choose = (code: string): void => {
    if (p.recent > 0) recent.set([code, ...recent.peek().filter((x) => x !== code)].slice(0, 8));
    p.pick(code);
    close();
  };

  const nameEl = h("span", { class: "m-langpick-name", lang: () => locale(), dir: "auto" }, () => p.labelOf(locale())) as HTMLElement;
  // the name rolls in when the language changes
  let first = true;
  effect(() => {
    locale();
    if (first) { first = false; return; }
    if (p.motion !== false && !still(undefined)) untrack(() => play(nameEl, [{ transform: "translateY(60%)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 280, easing: "back" }));
  });
  const trigger = h(Button, {
    class: "m-langpick-trigger", variant: "secondary", size: () => val(p.size), icon: p.icon ?? undefined, iconEnd: chevronsUpDown,
    "aria-label": () => t`${p.label()}: ${p.labelOf(locale())}`,
  }, nameEl) as HTMLElement;

  return h(Popover, {
    class: cx("m-langpick", "m-langpick-search", p.class), trigger, open: live(() => open()),
    onOpenChange: (v: boolean) => { open.set(v); if (!v) { query.set(""); active.set(-1); } },
    placement: p.placement ?? "bottom-end", motion: p.motion === false ? "none" : "scale", flush: true, panelClass: "m-langpick-pop", label: p.label,
    children: () => h("div", { class: "m-langpick-sheet" },
      h(SearchBox, {
        class: "m-langpick-find", value: query, debounce: 0, size: "sm", controls: listId,
        placeholder: () => val(p.searchLabel) ?? t`Search languages…`, label: () => val(p.searchLabel) ?? t`Search languages`,
        inputRef: (el: HTMLInputElement) => { field = el; el.setAttribute("data-autofocus", ""); },
      }),
      h(OptionList<string>, {
        id: listId, class: "m-langpick-options", options: () => items(), value: live(() => locale()), onPick: (v: string) => choose(v),
        overflow: "ellipsis", label: p.label, active, keysFrom: () => field, empty: () => t`No language matches`,
      })),
  });
}
