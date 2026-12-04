// LanguagePicker (navigation: Menu, Select, Button): the language switch of a site or app, on March's i18n. It lists
// the languages the app really has (knownLocales: messages and lazy packs) or your own list, names each in its own
// language (Intl.DisplayNames, no table ships), applies a choice with setLocale (the lazy pack loads, <html lang dir>
// follows), remembers it, and on a first visit starts in the browser's language (startLocale: tr-TR finds tr) or the
// default. Four looks: a compact top-bar menu (globe + code), a select, a row of links for a footer, or a searchable
// list (search.ts, loaded the first time it is drawn) with the visitor's own languages and recent picks on top.
import "./language-picker.css";
import { h } from "../../../dom/h.ts";
import { t, locale, setLocale } from "../../../core/i18n.ts";
import { computed, untrack, signal } from "../../../core/reactive.ts";
import { knownLocales, languageName, saveLocale, startLocale, LOCALE_KEY } from "../../../i18n/locales.ts";
import { val, cx, icon as iconNode, type MaybeFn, type ClassProp } from "../../../ui/util.ts";
import { Menu, type MenuItem } from "../../actions/menu/index.ts";
import { Button, type ButtonSize } from "../../actions/button/index.ts";
import { Select } from "../../forms/select/index.ts";
import { globe } from "../../../icons/glyphs/globe.ts";
import type { IconProp } from "../../../icons/types.ts";
import type { Handler } from "../../../core/util.ts";
import type { Placement } from "../../../ui/popover.ts";

// the "search" look is its own part (search.ts), loaded the first time one is drawn: pages with the menu, the select or
// the list never load it
const searchPart = signal<typeof import("./search.ts") | null>(null);

/** One language of a LanguagePicker: its locale code, and optionally your own label, second line and flag. */
export interface LanguageSpec {
  /** The locale code ("tr", "en-GB", "ar"). */
  code: string;
  /** The name shown (default: the language's own name, "Türkçe"). */
  label?: string | undefined;
  /** The quieter second line in the menu (default: the name in the current language, "Turkish"); false: none. */
  sub?: string | false | undefined;
  /** A flag or mark shown before the name when `flags` is on (an emoji, an icon or a node). */
  flag?: unknown;
}

/** Props of <LanguagePicker>. */
export interface LanguagePickerProps {
  /** The languages: codes ("tr") or `{ code, label, sub, flag }`; default: the languages the app has (knownLocales()). @tr Diller: kodlar ("tr") ya da `{ code, label, sub, flag }`; varsayılan: uygulamanın sahip olduğu diller (knownLocales()). */
  languages?: MaybeFn<readonly (string | LanguageSpec)[] | null | undefined>;
  /** The look: "menu" (default: a compact button that opens a list), "select" (a native select), "list" (a row of links, for a footer) or "search" (a button that opens a searchable list, the visitor's own languages and recent picks on top; loaded on first use). @tr Görünüm: "menu" (varsayılan: liste açan küçük düğme), "select" (yerel seçim kutusu), "list" (altbilgi için bağlantı satırı) ya da "search" (aranabilir liste açan düğme; ziyaretçinin kendi dilleri ve son seçimler üstte; ilk kullanımda yüklenir). */
  variant?: "menu" | "select" | "list" | "search" | undefined;
  /** With variant "search": how many recent picks sit in their own group on top (default 3; 0: none, nothing is remembered). @tr variant "search" ile: üstte kendi grubunda duran son seçim sayısı (varsayılan 3; 0: yok, hiçbir şey hatırlanmaz). */
  recent?: number | undefined;
  /** With variant "search": the visitor's own languages (the browser's, found in the list) in a group on top (default true). @tr variant "search" ile: ziyaretçinin kendi dilleri (tarayıcınınkiler, listede bulunanlar) üstte bir grupta (varsayılan true). */
  suggest?: boolean | undefined;
  /** With variant "search": the search field's placeholder and accessible name (default "Search languages"). @tr variant "search" ile: arama alanının yer tutucusu ve erişilebilir adı (varsayılan "Search languages"). */
  searchLabel?: MaybeFn<string | undefined>;
  /** With variant "search": false keeps the button's name still when the language changes (default: it rolls in; reduced motion: still). @tr variant "search" ile: false, dil değişince düğmedeki adı sabit tutar (varsayılan: yuvarlanarak gelir; azaltılmış harekette sabit). */
  motion?: boolean | undefined;
  /** What the menu button shows: "code" (default: globe + "TR"), "name" (globe + "Türkçe") or "icon" (the globe alone). @tr Menü düğmesinin gösterdiği: "code" (varsayılan: küre + "TR"), "name" (küre + "Türkçe") ya da "icon" (yalnız küre). */
  trigger?: "code" | "name" | "icon" | undefined;
  /** The button's icon: your own, true or unset for the globe, false for none. @tr Düğmenin ikonu: kendi ikonun, küre için true ya da boş, hiçbiri için false. */
  icon?: IconProp | boolean;
  /** Show each language's `flag` (default false: flags stand for countries, not languages). @tr Her dilin `flag`'ini gösterir (varsayılan false: bayraklar dilleri değil ülkeleri temsil eder). */
  flags?: boolean | undefined;
  /** How languages are named: "both" (default: own name, and the current language's name under it), "native" (own name only) or "local" (in the current language). @tr Dillerin adlandırılışı: "both" (varsayılan: kendi adı ve altında geçerli dildeki adı), "native" (yalnız kendi adı) ya da "local" (geçerli dilde). */
  names?: "both" | "native" | "local" | undefined;
  /** Order: "given" (default: as listed) or "name" (alphabetical by the shown name). @tr Sıra: "given" (varsayılan: verildiği gibi) ya da "name" (gösterilen ada göre alfabetik). */
  order?: "given" | "name" | undefined;
  /** Apply a language when the picker appears: the remembered one, else the browser's, else `default` (default true). @tr Seçici göründüğünde bir dil uygular: hatırlanan, yoksa tarayıcınınki, yoksa `default` (varsayılan true). */
  auto?: boolean | undefined;
  /** With `auto`: use the browser's languages on a first visit (default true). @tr `auto` ile: ilk ziyarette tarayıcının dillerini kullan (varsayılan true). */
  detect?: boolean | undefined;
  /** The language when none of the browser's matches (default "en"). @tr Tarayıcının dillerinden hiçbiri uymazsa kullanılan dil (varsayılan "en"). */
  default?: string | undefined;
  /** Remember the choice: true (default, localStorage key "march-locale"), your own key, or false. @tr Seçimi hatırlar: true (varsayılan, localStorage anahtarı "march-locale"), kendi anahtarın ya da false. */
  persist?: boolean | string | undefined;
  /** The accessible name (default "Language"). @tr Erişilebilir ad (varsayılan "Language"). */
  label?: MaybeFn<string | undefined>;
  /** Button size: sm, md (default) or lg. @tr Düğme boyutu: sm, md (varsayılan) ya da lg. */
  size?: MaybeFn<ButtonSize | undefined>;
  /** Where the menu opens (default "bottom-end"). @tr Menünün açıldığı yer (varsayılan "bottom-end"). */
  placement?: Placement | undefined;
  /** Called with the code after the language is applied. @tr Dil uygulandıktan sonra koduyla çağrılır. */
  onChange?: Handler<[code: string]> | undefined;
  /** Extra classes on the picker. @tr Seçiciye eklenen ek sınıflar. */
  class?: ClassProp;
}

// one start-up per page: several pickers (top bar + footer) do not each detect and apply
let started = false;

/** The short code a menu button shows: "TR", "EN" (the base language, upper case). */
const short = (code: string): string => (code.split(/[-_]/)[0] ?? code).toUpperCase();

/**
 * The language switch: lists the languages the app has (or yours), names each in its own language, applies the choice
 * with setLocale (lazy packs load, `<html lang dir>` follows) and remembers it; on a first visit it starts in the
 * browser's language or `default`. `<LanguagePicker />`, `<LanguagePicker variant="list" />` (a footer).
 */
export function LanguagePicker(props: LanguagePickerProps = {}): unknown {
  // the languages: rows are drawn from these, their texts follow the locale in place (a switch keeps the rows and focus)
  const specs = (): LanguageSpec[] => { const given = val(props.languages); return (given?.length ? given : knownLocales()).map((x) => (typeof x === "string" ? { code: x } : x)); };
  const names = props.names ?? "both";
  const labelOf = (s: LanguageSpec): string => s.label ?? (names === "local" ? languageName(s.code, locale()) : languageName(s.code));
  const subOf = (s: LanguageSpec): string | null => {
    if (s.sub === false || names !== "both") return null;
    const local = languageName(s.code, locale());
    return s.sub ?? (local !== labelOf(s) ? local : null);
  };
  // alphabetical order reads the names (so the locale); the given order reads only the list
  const ordered = (): LanguageSpec[] => (props.order === "name" ? [...specs()].sort((a, b) => labelOf(a).localeCompare(labelOf(b), locale())) : specs());
  const key = typeof props.persist === "string" ? props.persist : LOCALE_KEY;
  const remember = (code: string): void => { if (props.persist !== false) saveLocale(code, key); props.onChange?.(code); };
  const pick = (code: string): void => { void setLocale(code).then(() => remember(code)); };
  const ariaLabel = (): string => val(props.label) ?? t`Language`;

  // first visit: the remembered language, else the browser's, else the default (once per page)
  if (props.auto !== false && !started) {
    started = true;
    const available = specs().map((l) => l.code);
    void startLocale({ available, default: props.default, detect: props.detect, persist: props.persist });
  }

  const variant = props.variant ?? "menu";
  if (variant === "select") {
    // the native select: the current language shown, a pick applied (with its lazy pack) and remembered
    return h(Select<string>, {
      class: cx("m-select-sm", "m-langpick", props.class), get ariaLabel() { return ariaLabel(); }, placeholder: false,
      options: () => ordered().map((l) => ({ value: l.code, label: labelOf(l) })), get value() { return locale(); },
      onChange: (v: string | null) => { if (v != null) pick(v); },
    });
  }
  const flagOf = (l: LanguageSpec): unknown => (!props.flags || l.flag == null ? undefined : h("span", { class: "m-langpick-flag", "aria-hidden": "true" }, l.flag));
  if (variant === "list") {
    // a footer row: each language a link-styled button in its own language; the current one is marked
    // rows are rebuilt only when the order of codes changes (a sort by name reads the locale; the same order keeps the
    // rows, so the link just pressed keeps its focus)
    const codes = computed(() => ordered().map((l) => l.code).join("\n"));
    return h("nav", { class: cx("m-langpick", "m-langpick-list", props.class), "aria-label": ariaLabel }, () => { codes(); return untrack(ordered).map((l) =>
      h(Button, {
        variant: "link", size: () => val(props.size), lang: l.code, dir: "auto", icon: flagOf(l),
        "aria-current": () => (locale() === l.code ? "true" : null), class: () => cx("m-langpick-link", locale() === l.code && "is-current"),
        onClick: () => pick(l.code), children: () => labelOf(l),
      })); });
  }
  const icon = props.icon === false ? null : props.icon == null || props.icon === true ? globe : props.icon;
  if (variant === "search") {
    if (!untrack(searchPart)) void import("./search.ts").then(searchPart.set);
    return () => { const m = searchPart(); return m && h(m.LanguageSearch, { p: props, list: ordered, labelOf, subOf, flagOf, pick, label: ariaLabel, icon }); };
  }
  // the menu: one radio entry per language; the button shows the globe and the code (or the name)
  const shown = props.trigger ?? "code";
  const current = (): LanguageSpec | undefined => specs().find((l) => l.code === locale());
  const items = (): MenuItem[] => ordered().map((l) => ({
    label: () => labelOf(l), lang: l.code, radio: true, checked: () => locale() === l.code, onSelect: () => pick(l.code),
    ...(subOf(l) != null ? { sub: () => subOf(l) ?? undefined } : {}), ...(props.flags && l.flag != null ? { icon: flagOf(l) } : {}),
  }));
  const trigger = shown === "icon" && icon ? undefined : [
    icon ? iconNode(icon) : null, shown === "name"
      ? h("span", { class: "m-langpick-name", lang: () => locale(), dir: "auto" }, () => { const c = current(); return c ? labelOf(c) : languageName(locale()); })
      : h("span", { class: "m-langpick-code", "aria-hidden": "true" }, () => short(locale())),
  ];
  return h(Menu, {
    label: ariaLabel, items, size: () => val(props.size), placement: props.placement ?? "bottom-end",
    variant: "ghost", class: cx("m-langpick", "m-langpick-btn", props.class), panelClass: "m-langpick-panel",
    ...(trigger ? { trigger } : { icon }),
  });
}

/** For tests: forget that a picker already applied the start-up language (the next picker detects again). */
export const _resetLanguagePicker = (): void => { started = false; };
