// JobBoard (march/company): open positions with filters. A search box (title, team, place, tags), filter chips for the
// team, the work type and remote / hybrid / on-site (FilterChipBar, each with its count), the number found, then the
// jobs as cards: title, team, place, type, a "New" badge for the last days, the pay when given, tags, Apply and Details.
// Filtering glides the cards to their places (animateList); nothing found says so and offers to clear the filters.
//
// READ prop jobs, query (bind), filters (bind), newDays, now, onApply, onOpen, labels, motion
// STATE query, filters (local when not bound)
// DERIVE the filter options with counts, the matching jobs, "new"
// COMPOSE SearchBox, FilterChipBar, Badge, Button, Empty
// ANIMATE cards glide in and out (animateList), unless still(motion)
// FORMAT relative date
// EMIT onApply, onOpen
// TRANSLATE every text
import "./job-board.css";
import { computed, onCleanup, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { For } from "../../../dom/for.ts";
import { t, messages, locale } from "../../../core/i18n.ts";
import { val, cx, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { model, live } from "../../../forms/util.ts";
import { animateList } from "../../../motion/list.ts";
import { still } from "../../../motion/engine/parts.ts";
import { mapPin } from "../../../icons/glyphs/mapPin.ts";
import { svgIcon } from "../../../icons/svg.ts";
import { SearchBox } from "../../forms/search-box/index.ts";
import { FilterChipBar } from "../../workspace/filter-chip-bar/index.ts";
import { Badge } from "../../data/badge/index.ts";
import { Button } from "../../actions/button/index.ts";
import { Empty } from "../../feedback/empty/index.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** One open position. @tr Bir açık pozisyon. */
export interface Job {
  id: string;
  title: string;
  team?: string | undefined;
  location?: string | undefined;
  type?: "full-time" | "part-time" | "contract" | "internship" | undefined;
  remote?: "onsite" | "hybrid" | "remote" | undefined;
  /** When it was posted (ISO date). */
  posted?: string | undefined;
  salary?: string | undefined;
  summary?: string | undefined;
  tags?: readonly string[] | undefined;
}
/** The chosen filters: teams, types, remote kinds. @tr Seçilen süzgeçler: ekipler, türler, uzaktan çalışma biçimleri. */
export interface JobFilters { team?: string[] | undefined; type?: string[] | undefined; remote?: string[] | undefined }

/** Own texts. @tr Kendi metinler. */
export interface JobBoardLabels {
  search?: string | undefined;
  found?: ((n: number) => string) | undefined;
  none?: string | undefined;
  noneHint?: string | undefined;
  clear?: string | undefined;
  apply?: string | undefined;
  details?: string | undefined;
  isNew?: string | undefined;
  posted?: ((when: string) => string) | undefined;
  type?: Partial<Record<NonNullable<Job["type"]>, string>> | undefined;
  remote?: Partial<Record<NonNullable<Job["remote"]>, string>> | undefined;
  teams?: string | undefined;
  types?: string | undefined;
  places?: string | undefined;
}

export interface JobBoardProps {
  /** The open positions. @tr Açık pozisyonlar. */
  jobs: MaybeFn<readonly Job[]>;
  /** The search text; `bind:query`. @tr Arama metni; `bind:query`. */
  query?: MaybeFn<string | undefined>;
  /** Writes the search back (`bind:query`). @tr Aramayı geri yazar (`bind:query`). */
  setQuery?: ((v: string) => void) | undefined;
  /** The chosen filters; `bind:filters`. @tr Seçilen süzgeçler; `bind:filters`. */
  filters?: MaybeFn<JobFilters | undefined>;
  /** Writes the filters back (`bind:filters`). @tr Süzgeçleri geri yazar (`bind:filters`). */
  setFilters?: ((v: JobFilters) => void) | undefined;
  /** Days a job counts as new (default 7). @tr Bir ilanın yeni sayıldığı gün (varsayılan 7). */
  newDays?: number | undefined;
  /** Today (epoch ms) for "new" and "posted" (default now). @tr "Yeni" ve "yayımlandı" için bugün (epoch ms; varsayılan şimdi). */
  now?: MaybeFn<number | undefined>;
  /** Apply (a button on each card; without it there is none). @tr Başvur (her kartta bir düğme; verilmezse olmaz). */
  onApply?: Handler<[job: Job]> | undefined;
  /** Details (a button on each card). @tr Ayrıntılar (her kartta bir düğme). */
  onOpen?: Handler<[job: Job]> | undefined;
  /** Own texts. @tr Kendi metinler. */
  labels?: JobBoardLabels | undefined;
  /** false / "none": cards jump (reduced motion does the same). @tr false / "none": kartlar atlar (azaltılmış hareket de aynısını yapar). */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Extra classes. @tr Ek sınıflar. */
  class?: ClassProp;
}

const fold = (s: string): string => s.toLocaleLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ı/g, "i");

/** `<JobBoard jobs={jobs} onApply={(j) => apply(j)} />` */
export function JobBoard(props: JobBoardProps): Element {
  const L = (): JobBoardLabels => props.labels ?? {};
  const [query, setQuery] = model<string>(props, "", "query");
  const [filters, setFilters] = model<JobFilters>(props, {}, "filters");
  const jobs = (): readonly Job[] => val(props.jobs) ?? [];
  const now = (): number => val(props.now) ?? Date.now();
  const typeName = (k: string): string => (L().type as Record<string, string> | undefined)?.[k] ?? ({ "full-time": t`Full-time`, "part-time": t`Part-time`, contract: t`Contract`, internship: t`Internship` } as Record<string, string>)[k] ?? k;
  const remoteName = (k: string): string => (L().remote as Record<string, string> | undefined)?.[k] ?? ({ onsite: t`On-site`, hybrid: t`Hybrid`, remote: t`Remote` } as Record<string, string>)[k] ?? k;
  const matchQ = (j: Job): boolean => { const q = fold(query().trim()); return !q || fold([j.title, j.team, j.location, ...(j.tags ?? [])].filter(Boolean).join(" ")).includes(q); };
  const passes = (j: Job, skip?: keyof JobFilters): boolean => {
    const f = filters();
    if (skip !== "team" && f.team?.length && !f.team.includes(j.team ?? "")) return false;
    if (skip !== "type" && f.type?.length && !f.type.includes(j.type ?? "")) return false;
    if (skip !== "remote" && f.remote?.length && !f.remote.includes(j.remote ?? "")) return false;
    return matchQ(j);
  };
  const shown = computed(() => jobs().filter((j) => passes(j)));
  // each filter's count is what you would get with it (the others applied)
  const options = (key: keyof JobFilters, name: (v: string) => string): { value: string; label: string; count: number }[] => {
    const all = [...new Set(jobs().map((j) => j[key as "team"]).filter((v): v is string => !!v))];
    return all.map((v) => ({ value: v, label: name(v), count: jobs().filter((j) => passes(j, key) && j[key as "team"] === v).length }));
  };
  const setF = (key: keyof JobFilters, v: string[]): void => setFilters({ ...untrack(filters), [key]: v });
  const isNew = (j: Job): boolean => { if (!j.posted) return false; const d = Date.parse(j.posted); return !Number.isNaN(d) && now() - d < (props.newDays ?? 7) * 86_400_000; };
  const rel = computed(() => new Intl.RelativeTimeFormat(locale(), { numeric: "auto" }));
  const postedText = (j: Job): string => { const d = Date.parse(j.posted ?? ""); if (Number.isNaN(d)) return ""; const days = Math.round((d - now()) / 86_400_000); const w = Math.abs(days) < 30 ? rel().format(days, "day") : rel().format(Math.round(days / 30), "month"); return L().posted?.(w) ?? t`Posted ${w}`; };
  const anyFilter = (): boolean => !!query() || Object.values(filters()).some((v) => v?.length);

  const card = (j: () => Job): Element => h("li", { class: "m-jobs-item" },
    h("article", { class: "m-jobs-card" },
      h("header", { class: "m-jobs-head" },
        h("h3", { class: "m-jobs-title" }, () => j().title),
        () => (isNew(j()) ? h(Badge, { tone: "success", size: "xs" }, () => L().isNew ?? t`New`) : null)),
      h("p", { class: "m-jobs-meta" },
        () => (j().team ? h("span", { class: "m-jobs-team" }, j().team) : null),
        () => (j().location ? h("span", { class: "m-jobs-place" }, svgIcon(mapPin, "m-svg"), j().location) : null),
        () => (j().remote ? h(Badge, { size: "xs", tone: "info" }, remoteName(j().remote!)) : null),
        () => (j().type ? h(Badge, { size: "xs", tone: "neutral" }, typeName(j().type!)) : null)),
      () => (j().summary ? h("p", { class: "m-jobs-summary" }, j().summary) : null),
      () => (j().tags?.length ? h("ul", { class: "m-jobs-tags" }, ...j().tags!.map((tag) => h("li", { class: "m-jobs-tag" }, tag))) : null),
      h("footer", { class: "m-jobs-foot" },
        h("span", { class: "m-jobs-when" }, () => [j().salary, postedText(j())].filter(Boolean).join(" · ")),
        h("span", { class: "m-jobs-actions" },
          props.onOpen ? h(Button, { size: "sm", variant: "ghost", onClick: () => props.onOpen?.(j()) }, () => L().details ?? t`Details`) : null,
          props.onApply ? h(Button, { size: "sm", variant: "primary", onClick: () => props.onApply?.(j()) }, () => L().apply ?? t`Apply`) : null)))) as Element;
  const list = h("ul", { class: "m-jobs-list" }, h(For, { each: shown, key: "id", children: card })) as HTMLElement;
  if (!still(props.motion)) onCleanup(animateList(list, { enter: "rise", exit: "fade", duration: 360 }));

  return h("section", { class: () => cx("m-jobs", val(props.class)) },
    h("div", { class: "m-jobs-filters" },
      h(SearchBox, { class: "m-jobs-search", value: query, setValue: (v: string) => setQuery(v), placeholder: L().search ?? t`Search jobs`, label: L().search ?? t`Search jobs` }),
      () => (options("team", (v) => v).length > 1 ? h(FilterChipBar, { size: "sm", labels: { bar: L().teams ?? t`Teams` }, value: live(() => filters().team ?? []), onChange: (v: string[]) => setF("team", v), get options() { return options("team", (v) => v); } }) : null),
      h("div", { class: "m-jobs-row" },
        () => (options("type", typeName).length > 1 ? h(FilterChipBar, { size: "sm", labels: { bar: L().types ?? t`Work type` }, value: live(() => filters().type ?? []), onChange: (v: string[]) => setF("type", v), get options() { return options("type", typeName); } }) : null),
        () => (options("remote", remoteName).length > 1 ? h(FilterChipBar, { size: "sm", labels: { bar: L().places ?? t`Where` }, value: live(() => filters().remote ?? []), onChange: (v: string[]) => setF("remote", v), get options() { return options("remote", remoteName); } }) : null))),
    h("p", { class: "m-jobs-count", role: "status" }, () => L().found?.(shown().length) ?? t`${shown().length} open positions`),
    list,
    () => (shown().length ? null : h(Empty, { class: "m-jobs-empty", title: L().none ?? t`No positions match`, action: anyFilter() ? h(Button, { size: "sm", onClick: () => { setQuery(""); setFilters({}); } }, () => L().clear ?? t`Clear filters`) : undefined },
      () => L().noneHint ?? t`Try fewer filters or another word.`))) as Element;
}
