// SettingsPage (march/settings): a searchable settings screen drawn from data. Sections (icon, title) are listed in a
// side nav (tabs on top, or a select, when the page is narrow) that follows the scroll; rows (label, description,
// keywords) carry a built-in control (toggle, choice, text, number, select) or your own. The search filters rows across
// sections with the words marked and says "no results" with a clear button. A deep link (`focus` or `api.focus(key)`)
// scrolls to a setting and flashes it. Each row has a reset to its default (FieldReset) while it differs, changed rows
// are marked, and `bind:value` holds one object of all settings.
//
// Pseudocode (semantic-map vocabulary):
//   READ prop sections|value|saved|focus|search|nav|height|offset|resetButtons|changeMarks|undo|labels|header|footer|motion
//   STATE query, pinned section; DERIVE values (defaults filled), changed keys, matching rows, shown sections
//   WRITE value (bind:value) on every control change
//   COMPOSE SearchBox, TabList (side: vertical / top: horizontal) | Select (narrow), Toggle | Segmented | TextInput |
//     NumberInput | Select per row, FieldReset per row, StatusDot (changed), Empty + Button (no results)
//   OBSERVE size (observeSize: nav look by width)
//   REACT shown sections → scroll().spy(ids) (scroll manager) → active nav item
//   ON nav select → scroll section into view (RESPECT reduced-motion: no smooth scroll)
//   REACT focus key → clear a hiding search, scroll into view, ANIMATE flash (play), FOCUS move to the control
//   TRANSLATE text; ARIA live result count
import "./settings-page.css";
import { signal, computed, effect, untrack, batch } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, uid, later, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { deepEqual } from "../../../core/equal.ts";
import { score } from "../../../ui/fold.ts";
import { markText } from "../../../ui/mark.ts";
import { observeSize } from "../../../ui/observe.ts";
import { icon as drawIcon } from "../../../ui/util.ts";
import { formatCount } from "../../../ui/format.ts";
import { model, live, type OptionsProp } from "../../../forms/util.ts";
import { play, type Played } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { scroll } from "../../../managers/scroll/index.ts";
import type { IconProp } from "../../../icons/types.ts";
import { Button } from "../../actions/button/index.ts";
import { Empty } from "../../feedback/empty/index.ts";
import { StatusDot } from "../../feedback/status-dot/index.ts";
import { SearchBox } from "../../forms/search-box/index.ts";
import { Toggle } from "../../forms/toggle/index.ts";
import { Segmented } from "../../forms/segmented/index.ts";
import { TextInput } from "../../forms/text-input/index.ts";
import { NumberInput } from "../../forms/number-input/index.ts";
import { Select } from "../../forms/select/index.ts";
import { TabList, type TabSpec } from "../../navigation/tabs/index.ts";
import { FieldReset } from "../field-reset/index.ts";
import tr from "./tr.ts";

messages("tr", tr);

type Values = Record<string, unknown>;

/** The built-in controls of a row. */
export type SettingKind = "toggle" | "choice" | "text" | "number" | "select";

/** What a row's own `control` gets. */
export interface SettingControlProps {
  /** The row's value (reactive). */
  value: () => unknown;
  setValue: (v: unknown) => void;
  /** The id to give the control's field. */
  id: string;
  /** The id of the row's label (aria-labelledby) and of its description (aria-describedby, or null). */
  labelledby: string;
  describedby: string | null;
  disabled: () => boolean;
  row: SettingRow;
}

/** One setting. */
export interface SettingRow {
  key: string;
  label: MaybeFn<string>;
  /** A line under the label (searched and marked too). */
  description?: MaybeFn<string | undefined>;
  /** More search words ("dark mode night"). */
  keywords?: string | readonly string[] | undefined;
  /** The built-in control (default "text"; "toggle" for a boolean default). */
  kind?: SettingKind | undefined;
  /** Your own control instead of a built-in one. */
  control?: ((p: SettingControlProps) => unknown) | undefined;
  /** choice / select options. */
  options?: OptionsProp;
  min?: number | undefined;
  max?: number | undefined;
  step?: number | undefined;
  /** number: unit after the value ("px"). */
  unit?: string | undefined;
  placeholder?: string | undefined;
  /** The default: the value while the setting has none, and what the reset button puts back. */
  default?: unknown;
  disabled?: MaybeFn<boolean | undefined>;
  /** Hide the row for these values (a sub-setting of a switched-off feature). */
  hidden?: ((values: Values) => boolean) | undefined;
}

/** One section of rows. */
export interface SettingsSection {
  id: string;
  title: MaybeFn<string>;
  icon?: IconProp;
  /** A line under the section's title. */
  description?: MaybeFn<string | undefined>;
  rows: readonly SettingRow[];
}

/** Imperative control (`api={(a) => page = a}`). */
export interface SettingsPageApi {
  /** Scroll to a setting, flash it and focus its control (a search that hides it is cleared). */
  focus(key: string): void;
  /** Scroll to a section. */
  section(id: string): void;
  /** Set the search text. */
  search(query: string): void;
  /** Keys that differ from the saved values (reactive). */
  changes(): string[];
  /** Put one setting back to its default. */
  reset(key: string): void;
  /** Put every setting back to its default. */
  resetAll(): void;
}

/** Own texts. */
export interface SettingsPageLabels {
  page?: string | undefined; search?: string | undefined; nav?: string | undefined;
  noResults?: ((query: string) => string) | undefined; noResultsHint?: string | undefined; clear?: string | undefined;
  results?: ((n: number) => string) | undefined; changed?: string | undefined; sectionChanged?: string | undefined;
  /** Texts of the reset buttons (FieldReset's labels). */
  reset?: import("../field-reset/index.ts").FieldResetLabels | undefined;
}

/** How a deep-linked setting draws the eye: "flash" (default), "none" / false, or your own `(row) => playback`. */
export type SettingsPageMotion = "flash" | "none" | false | ((row: HTMLElement) => Played | void);

export interface SettingsPageProps {
  /** The sections and their rows (an array or an accessor). @tr Bölümler ve satırları (dizi ya da erişimci). */
  sections: MaybeFn<readonly SettingsSection[]>;
  /** All settings as one object (`bind:value`, a signal, or a value with onChange). @tr Tüm ayarlar tek nesnede (`bind:value`, sinyal ya da onChange ile değer). */
  value?: Values | null | undefined;
  /** Writes the settings object back (set by `bind:value`). @tr Ayarlar nesnesini geri yazar (`bind:value` bunu verir). */
  setValue?: ((v: Values) => void) | undefined;
  /** Called with the new object on every change. @tr Her değişiklikte yeni nesneyle çağrılır. */
  onChange?: Handler<[v: Values]> | undefined;
  /** The saved settings the changed marks compare with (default: the value at start). @tr Değişti işaretlerinin karşılaştırıldığı kayıtlı ayarlar (varsayılan: başlangıçtaki değer). */
  saved?: MaybeFn<Values | null | undefined>;
  /** A setting to scroll to, flash and focus (a deep link: `focus={params.setting}`). @tr Kaydırılıp parlatılacak ve odaklanılacak ayar (derin bağlantı: `focus={params.setting}`). */
  focus?: MaybeFn<string | null | undefined>;
  /** The search field (default true). @tr Arama alanı (varsayılan true). */
  search?: boolean | undefined;
  /** Called with the search text as it changes. @tr Arama metni değiştikçe onunla çağrılır. */
  onSearch?: Handler<[query: string]> | undefined;
  /** The section nav: "auto" (default: side when wide, tabs on top when narrower, a select when narrow), "side", "tabs", "select", or false. @tr Bölüm gezintisi: "auto" (varsayılan: genişken yanda, daralınca üstte sekmeler, darda seçim kutusu), "side", "tabs", "select" ya da false. */
  nav?: MaybeFn<"auto" | "side" | "tabs" | "select" | false | undefined>;
  /** A height for the page's own scroll area ("32rem"); default: the page scrolls with the document. @tr Sayfanın kendi kaydırma alanı için yükseklik ("32rem"); varsayılan: sayfa belgeyle kayar. */
  height?: string | undefined;
  /** Room above a section when scrolled to, for a sticky header, px (default 64 in the document, 12 in its own area). @tr Bir bölüme kayınca üstte bırakılan pay, yapışkan başlık için, px (varsayılan belgede 64, kendi alanında 12). */
  offset?: number | undefined;
  /** The reset-to-default button of each row (default true). @tr Her satırın varsayılana sıfırla düğmesi (varsayılan true). */
  resetButtons?: boolean | undefined;
  /** A reset offers Undo in a toast (default false). @tr Sıfırlama bir bildirimde Geri al sunar (varsayılan false). */
  undo?: boolean | undefined;
  /** The dot of a changed row and of its section in the nav (default true). @tr Değişen satırın ve navigasyondaki bölümünün noktası (varsayılan true). */
  changeMarks?: boolean | undefined;
  /** Content above the search (the page title, an avatar). @tr Aramanın üstündeki içerik (sayfa başlığı, bir avatar). */
  header?: unknown;
  /** Content after the last section, inside the scroll area (an UnsavedChangesBar sticks there). @tr Son bölümden sonra, kaydırma alanının içinde içerik (UnsavedChangesBar orada yapışır). */
  footer?: unknown;
  /** Receives the page API: `focus(key)`, `section(id)`, `search(q)`, `changes()`, `reset(key)`, `resetAll()`. @tr Sayfa API'sini alır: `focus(key)`, `section(id)`, `search(q)`, `changes()`, `reset(key)`, `resetAll()`. */
  api?: ((api: SettingsPageApi) => void) | undefined;
  /** Icon of the reset buttons (default ↺). @tr Sıfırlama düğmelerinin ikonu (varsayılan ↺). */
  resetIcon?: IconProp;
  /** How a deep-linked setting draws the eye: "flash" (default), "none" / false, or `(row) => playback`. @tr Derin bağlantıyla gelinen ayarın dikkat çekişi: "flash" (varsayılan), "none" / false ya da `(row) => playback`. */
  motion?: MaybeFn<SettingsPageMotion | undefined>;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: SettingsPageLabels | undefined;
  /** Extra classes on the page. @tr Sayfaya eklenen sınıflar. */
  class?: ClassProp;
}

/** The query's words marked in a text (each word, accent / case / Turkish-i insensitive). */
const markWords = (text: string, query: string): unknown[] =>
  query.split(/\s+/).filter(Boolean).reduce<unknown[]>((parts, w) => parts.flatMap((p) => (typeof p === "string" ? markText(p, w) : [p])), [text]);

const FIELDS = "input, select, textarea, button, [role=switch], [role=radio][tabindex='0'], [tabindex='0']";

const words = (k: SettingRow["keywords"]): string => (Array.isArray(k) ? k.join(" ") : (k as string | undefined) ?? "");

/**
 * A searchable settings screen from data: sections in a nav that follows the scroll, rows with built-in or own controls,
 * search with marked words, deep links, per-row reset and changed marks. `<SettingsPage sections={sections} bind:value={$settings} />`
 */
export function SettingsPage(props: SettingsPageProps): Element {
  const base = uid("m-setp");
  const [get, set] = model<Values>(props, {});
  const L = (): SettingsPageLabels => props.labels ?? {};
  const sections = computed(() => val(props.sections) ?? []);
  const rows = computed(() => sections().flatMap((s) => s.rows.map((r) => ({ row: r, section: s }))));
  const valueOf = (r: SettingRow): unknown => { const v = get()[r.key]; return v === undefined ? r.default : v; };
  const write = (key: string, v: unknown): void => set({ ...untrack(get), [key]: v });
  // the saved values: `saved`, else the values at start (defaults filled in)
  const start = untrack(() => { const v = { ...get() }; for (const { row } of rows()) if (v[row.key] === undefined && row.default !== undefined) v[row.key] = row.default; return v; });
  const savedOf = (r: SettingRow): unknown => { const s = val(props.saved) ?? start; return s[r.key] === undefined ? r.default : s[r.key]; };
  const changes = computed(() => rows().filter(({ row }) => !deepEqual(valueOf(row), savedOf(row))).map(({ row }) => row.key));
  const changedSet = computed(() => new Set(changes()));

  // ── search ───────────────────────────────────────────────────────────────────────────────────
  const query = signal("");
  const q = (): string => query().trim();
  const matches = computed(() => {
    const text = q(), v = get();
    return new Set(rows().filter(({ row, section }) => !row.hidden?.(v)
      && (!text || score(text, val(row.label) ?? row.key, [words(row.keywords), val(row.description) ?? "", val(section.title) ?? "", row.key]) > 0)).map(({ row }) => row.key));
  }, { equals: (a, b) => !!a && !!b && a.size === b.size && [...a].every((k) => b.has(k)) });
  const shown = computed(() => sections().filter((s) => s.rows.some((r) => matches().has(r.key))));
  effect(() => { const text = query(); untrack(() => props.onSearch?.(text)); });

  // ── nav: which look, which section ───────────────────────────────────────────────────────────
  const width = signal(0);
  const look = (): "side" | "tabs" | "select" | false => {
    const n = val(props.nav) ?? "auto";
    if (n !== "auto") return n;
    const w = width();
    return !w || w >= 720 ? "side" : w >= 420 ? "tabs" : "select";
  };
  const secId = (id: string): string => `${base}-s-${id}`;
  const own = props.height != null;
  const offset = (): number => props.offset ?? (own ? 12 : 64);
  let body!: HTMLElement, root!: HTMLElement;
  const spied = signal<(() => string | null) | null>(null);
  const ready = signal(false);
  const pinned = signal<string | null>(null);
  const active = (): string | null => {
    const p = pinned();
    if (p) return p;
    const id = spied()?.();
    const s = shown();
    return (id && s.find((x) => secId(x.id) === id)?.id) || s[0]?.id || null;
  };
  // the section being read: the scroll manager's scrollspy over the shown sections (again when the search changes them)
  effect(() => {
    const ids = shown().map((s) => secId(s.id));
    if (!ready()) return;
    untrack(() => {
      spied.set(scroll().spy(ids, { offset: offset(), root: own ? body : null }).active);
    });
  });
  // a picked section stays lit while the scroll travels to it
  effect(() => { const p = pinned(), id = spied()?.(); if (p && id === secId(p)) untrack(() => pinned.set(null)); });
  const smooth = (): ScrollBehavior => (still(props.motion) ? "auto" : "smooth");
  const jump = (id: string): void => {
    const el = globalThis.document?.getElementById(secId(id));
    if (!el) return;
    pinned.set(id);
    later(() => { if (untrack(pinned) === id) pinned.set(null); }, 1200);
    el.scrollIntoView?.({ behavior: smooth(), block: "start" });
  };

  // ── deep link ────────────────────────────────────────────────────────────────────────────────
  const focusKey = (key: string): void => {
    const hit = untrack(rows).find((x) => x.row.key === key);
    if (!hit) return;
    if (!untrack(matches).has(key)) query.set("");
    later(() => {
      const el = globalThis.document?.getElementById(`${base}-r-${key}`);
      if (!el || el.hidden) return;
      pinned.set(hit.section.id);
      later(() => { if (untrack(pinned) === hit.section.id) pinned.set(null); }, 1200);
      el.scrollIntoView?.({ behavior: smooth(), block: "center" });
      // a still outline for a moment (also with reduced motion), and the flash
      el.classList.add("is-target");
      later(() => el.classList.remove("is-target"), 2000);
      const m = untrack(() => val(props.motion)) ?? "flash";
      if (typeof m === "function") m(el);
      else if (!still(m)) { const fl = el.querySelector(".m-setp-flash"); if (fl) play(fl, { opacity: [0, 1, 0.2, 1, 0] }, { duration: 1400, easing: "out", fill: "none" }); }
      // the control's field: its own id when that is a field, else the first field inside the row's control
      const mine = globalThis.document?.getElementById(`${base}-f-${key}`);
      const pick = (x: Element | null | undefined): HTMLElement | null => (x?.matches(FIELDS) ? x as HTMLElement : x?.querySelector<HTMLElement>(FIELDS) ?? null);
      (pick(mine) ?? pick(el.querySelector(".m-setp-control")))?.focus?.({ preventScroll: true });
    }, 0);
  };
  effect(() => { const k = val(props.focus); if (k) untrack(() => focusKey(k)); });

  const resetRow = (r: SettingRow): void => { if (r.default !== undefined) write(r.key, r.default); };
  props.api?.({
    focus: focusKey, section: jump, search: (text) => query.set(text), changes: () => changes(),
    reset: (key) => { const hit = untrack(rows).find((x) => x.row.key === key); if (hit) resetRow(hit.row); },
    resetAll: () => { const v = { ...untrack(get) }; for (const { row } of untrack(rows)) if (row.default !== undefined) v[row.key] = row.default; set(v); },
  });

  // ── rows ─────────────────────────────────────────────────────────────────────────────────────
  const control = (r: SettingRow, p: SettingControlProps): unknown => {
    if (r.control) return r.control(p);
    const common = { id: p.id, labelledby: p.labelledby, describedby: p.describedby, value: live(p.value), setValue: p.setValue, disabled: live(p.disabled) };
    const kind = r.kind ?? (typeof r.default === "boolean" ? "toggle" : typeof r.default === "number" ? "number" : "text");
    if (kind === "toggle") return h(Toggle, common as never);
    if (kind === "choice") return h(Segmented, { ...common, options: r.options, size: "sm" } as never);
    if (kind === "select") return h(Select, { ...common, options: r.options } as never);
    if (kind === "number") return h(NumberInput, { ...common, min: r.min, max: r.max, step: r.step, suffix: r.unit, placeholder: r.placeholder } as never);
    return h(TextInput, { ...common, placeholder: r.placeholder } as never);
  };
  const row = (r: SettingRow): Element => {
    const id = `${base}-r-${r.key}`, labelId = `${id}-l`, descId = `${id}-d`;
    const changed = (): boolean => changedSet().has(r.key);
    const p: SettingControlProps = {
      value: () => valueOf(r), setValue: (v) => write(r.key, v), id: `${base}-f-${r.key}`, labelledby: labelId,
      describedby: r.description != null ? descId : null, disabled: () => !!val(r.disabled), row: r,
    };
    return h("div", { id, class: () => cx("m-setp-row", props.changeMarks !== false && changed() && "is-changed"), "data-key": r.key, hidden: () => !matches().has(r.key) },
      h("span", { class: "m-setp-flash", "aria-hidden": "true" }),
      h("div", { class: "m-setp-text" },
        h("span", { class: "m-setp-label" },
          h("span", { id: labelId, class: "m-setp-name" }, () => markWords(val(r.label) ?? r.key, q())),
          props.changeMarks === false ? null : () => (changed() ? h(StatusDot, { class: "m-setp-dot", tone: "primary", size: "xs", label: () => L().changed ?? t`changed` }) : null)),
        r.description != null ? h("span", { id: descId, class: "m-setp-desc" }, () => markWords(val(r.description) ?? "", q())) : null),
      h("div", { class: "m-setp-control" }, untrack(() => control(r, p)),
        props.resetButtons === false || r.default === undefined ? null : h(FieldReset, {
          class: "m-setp-reset", value: live(() => valueOf(r)), setValue: (v: unknown) => write(r.key, v), defaultValue: () => r.default,
          label: () => val(r.label) ?? r.key, options: r.options, undo: props.undo, target: p.id, icon: props.resetIcon, labels: L().reset,
          motion: live(() => { const m = val(props.motion); return m === false || m === "none" ? false : undefined; }),
        })));
  };
  const section = (s: SettingsSection): Element => {
    const head = `${secId(s.id)}-h`;
    return h("section", { id: secId(s.id), class: "m-setp-sec", "aria-labelledby": head, hidden: () => !shown().includes(s), style: { scrollMarginTop: `${offset()}px` } },
      h("div", { class: "m-setp-sec-head" },
        s.icon != null ? drawIcon(s.icon, "m-setp-sec-icon") : null,
        h("h2", { id: head, class: "m-setp-sec-title" }, () => val(s.title)),
        s.description != null ? h("p", { class: "m-setp-sec-desc" }, () => val(s.description)) : null),
      h("div", { class: "m-setp-rows" }, s.rows.map(row)));
  };

  // ── nav ──────────────────────────────────────────────────────────────────────────────────────
  const tabs = (): TabSpec[] => shown().map((s) => ({ id: s.id, label: () => val(s.title), icon: s.icon,
    ...(props.changeMarks === false ? {} : { dirty: () => s.rows.some((r) => changedSet().has(r.key)) }) }));
  const navName = (): string => L().nav ?? t`Settings sections`;
  const navLook = computed(() => { const l = look(); return l && shown().length > 1 ? l : false; });
  const nav = (): unknown => {
    const l = navLook();
    if (!l) return null;
    return untrack(() => l === "select"
      ? h("div", { class: "m-setp-nav m-setp-nav-select" }, h(Select, { "aria-label": live(navName), options: live(() => shown().map((s) => ({ value: s.id, label: val(s.title) }))),
        value: live(active), onChange: (id: unknown) => { if (id) jump(String(id)); } }))
      : h("nav", { class: `m-setp-nav m-setp-nav-${l}`, "aria-label": navName },
        h(TabList, { tabs, value: active, onSelect: jump, orientation: l === "side" ? "vertical" : "horizontal", label: navName, variant: l === "side" ? "pill" : "line",
          labels: { dirty: () => L().sectionChanged ?? t`has changes` } })));
  };

  const count = (): number => matches().size;
  root = h("section", { class: () => cx("m-setp", `m-setp-${look() || "plain"}`, own && "m-setp-own", val(props.class)), "aria-label": () => L().page ?? t`Settings` },
    props.header != null || props.search !== false ? h("div", { class: "m-setp-top" },
      props.header ?? null,
      props.search === false ? null : h(SearchBox, { class: "m-setp-search", size: "sm", debounce: 0, value: query,
        label: () => L().search ?? t`Search settings`, placeholder: () => L().search ?? t`Search settings` }),
      h("span", { class: "m-sr-only", "aria-live": "polite", "aria-atomic": "true" }, () => (q() ? (L().results?.(count()) ?? (count() === 1 ? t`1 setting found` : t`${formatCount(count(), "full")} settings found`)) : ""))) : null,
    h("div", { class: "m-setp-main" },
      () => nav(),
      body = h("div", { class: "m-setp-body", style: own ? { blockSize: props.height } : undefined },
        () => sections().map((s) => untrack(() => section(s))),
        () => (count() ? null : h(Empty, { class: "m-setp-empty", size: "sm", icon: "🔍", title: () => (q() ? L().noResults?.(q()) ?? t`No settings match “${q()}”` : L().noResultsHint ?? t`No settings`),
          action: q() ? h(Button, { size: "sm", variant: "secondary", class: "m-setp-clear", onClick: () => { query.set(""); (root.querySelector(".m-setp-search input") as HTMLElement | null)?.focus(); } }, () => L().clear ?? t`Clear search`) : null })),
        props.footer ?? null) as HTMLElement)) as HTMLElement;
  observeSize(root, (s) => width.set(Math.round(s.width)));
  // start the spy now that the body exists
  ready.set(true);
  return root;
}
