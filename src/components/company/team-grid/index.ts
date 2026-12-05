// TeamGrid (march/company): the people behind a company. Filter chips per team (with counts), then a grid of cards:
// a photo or initials (Avatar), the name, the role, the team and the city. Pressing a card opens it in place (it grows
// across the row with the bio and contact links) and Escape closes it; the cards glide as a filter changes
// (animateList). A search finds people by name, role or skill.
//
// READ prop members, team (bind), query (bind), open (bind), search, columns, labels, motion, onContact
// STATE team, query, open (local when not bound)
// DERIVE the teams with counts, the shown members
// COMPOSE Avatar, Chip (team filter), SearchBox, Button (links), Badge
// ON key Escape (close the open card)
// ANIMATE cards glide (animateList), the open card's details fade in (play)
// EMIT onContact
// TRANSLATE every text
import "./team-grid.css";
import { computed, onCleanup, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { For } from "../../../dom/for.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { model } from "../../../forms/util.ts";
import { animateList } from "../../../motion/list.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { mail } from "../../../icons/glyphs/mail.ts";
import { link } from "../../../icons/glyphs/link.ts";
import { mapPin } from "../../../icons/glyphs/mapPin.ts";
import { svgIcon } from "../../../icons/svg.ts";
import { Avatar } from "../../social/avatar/index.ts";
import { Chip } from "../../actions/chip/index.ts";
import { SearchBox } from "../../forms/search-box/index.ts";
import { Button, type ButtonHref } from "../../actions/button/index.ts";
import { Badge } from "../../data/badge/index.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** One person on the team page. @tr Ekip sayfasındaki bir kişi. */
export interface TeamMember {
  id: string;
  name: string;
  role?: string | undefined;
  team?: string | undefined;
  city?: string | undefined;
  photo?: string | undefined;
  bio?: string | undefined;
  email?: string | undefined;
  links?: readonly { label: string; href: string }[] | undefined;
  skills?: readonly string[] | undefined;
}

/** Own texts. @tr Kendi metinler. */
export interface TeamGridLabels {
  all?: string | undefined;
  teams?: string | undefined;
  search?: string | undefined;
  open?: ((name: string) => string) | undefined;
  email?: string | undefined;
  count?: ((n: number) => string) | undefined;
  none?: string | undefined;
}

export interface TeamGridProps {
  /** The people. @tr Kişiler. */
  members: MaybeFn<readonly TeamMember[]>;
  /** The team shown ("" all); `bind:team`. @tr Gösterilen ekip ("" hepsi); `bind:team`. */
  team?: MaybeFn<string | undefined>;
  /** Writes the team back (`bind:team`). @tr Ekibi geri yazar (`bind:team`). */
  setTeam?: ((v: string) => void) | undefined;
  /** The search text; `bind:query`. @tr Arama metni; `bind:query`. */
  query?: MaybeFn<string | undefined>;
  /** Writes the search back (`bind:query`). @tr Aramayı geri yazar (`bind:query`). */
  setQuery?: ((v: string) => void) | undefined;
  /** The open card (a member id); `bind:open`. @tr Açık kart (kişi kimliği); `bind:open`. */
  open?: MaybeFn<string | null | undefined>;
  /** Writes the open card back (`bind:open`). @tr Açık kartı geri yazar (`bind:open`). */
  setOpen?: ((v: string | null) => void) | undefined;
  /** The search box (default true from 9 people). @tr Arama kutusu (9 kişiden itibaren varsayılan true). */
  search?: MaybeFn<boolean | undefined>;
  /** Columns (default: as many as fit). @tr Sütunlar (varsayılan: sığdığı kadar). */
  columns?: MaybeFn<number | undefined>;
  /** The e-mail button calls this instead of a mailto link. @tr E-posta düğmesi mailto bağlantısı yerine bunu çağırır. */
  onContact?: Handler<[member: TeamMember]> | undefined;
  /** Own texts. @tr Kendi metinler. */
  labels?: TeamGridLabels | undefined;
  /** false / "none": cards jump, details appear at once (reduced motion does the same). @tr false / "none": kartlar atlar, ayrıntılar hemen gelir (azaltılmış hareket de aynısını yapar). */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Extra classes. @tr Ek sınıflar. */
  class?: ClassProp;
}

const fold = (s: string): string => s.toLocaleLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ı/g, "i");

/** `<TeamGrid members={people} bind:team={$team} />` */
export function TeamGrid(props: TeamGridProps): Element {
  const L = (): TeamGridLabels => props.labels ?? {};
  const [team, setTeam] = model<string>(props, "", "team");
  const [query, setQuery] = model<string>(props, "", "query");
  const [open, setOpen] = model<string | null>(props, null, "open");
  const members = (): readonly TeamMember[] => val(props.members) ?? [];
  const teams = computed(() => { const m = new Map<string, number>(); for (const x of members()) if (x.team) m.set(x.team, (m.get(x.team) ?? 0) + 1); return [...m]; });
  const shown = computed(() => { const q = fold(query().trim()); return members().filter((x) => (!team() || x.team === team()) && (!q || fold([x.name, x.role, x.team, x.city, ...(x.skills ?? [])].filter(Boolean).join(" ")).includes(q))); });

  const card = (mm: () => TeamMember): Element => {
    const isOpen = (): boolean => open() === mm().id;
    const details = (): unknown => (isOpen() ? (() => {
      const d = h("div", { class: "m-team-more" },
        mm().bio ? h("p", { class: "m-team-bio" }, mm().bio) : null,
        mm().skills?.length ? h("div", { class: "m-team-skills" }, ...mm().skills!.map((s) => h(Badge, { size: "xs", tone: "neutral" }, s))) : null,
        h("div", { class: "m-team-links" },
          mm().email ? h(Button, { size: "sm", icon: mail, ...(props.onContact ? { onClick: () => props.onContact?.(mm()) } : { href: `mailto:${mm().email}` }) }, () => L().email ?? t`E-mail`) : null,
          ...(mm().links ?? []).map((l) => h(Button, { size: "sm", variant: "ghost", icon: link, href: l.href as ButtonHref }, l.label)))) as HTMLElement;
      if (!still(props.motion)) queueMicrotask(() => play(d, { opacity: [0, 1], transform: ["translateY(-4px)", "none"] }, { duration: 240, easing: "out" }));
      return d;
    })() : null);
    return h("li", { class: () => cx("m-team-item", isOpen() && "is-open") },
      h("article", { class: "m-team-card" },
        h("button", { type: "button", class: "m-team-face", "aria-expanded": () => String(isOpen()), "aria-label": () => L().open?.(mm().name) ?? `${mm().name}${mm().role ? `, ${mm().role}` : ""}`,
          onClick: () => setOpen(untrack(open) === mm().id ? null : mm().id), onKeyDown: (e: KeyboardEvent) => { if (e.key === "Escape" && isOpen()) { e.preventDefault(); setOpen(null); } } },
          h(Avatar, { class: "m-team-photo", size: "xl", name: () => mm().name, src: () => mm().photo, decorative: true }),
          h("span", { class: "m-team-text" },
            h("strong", { class: "m-team-name" }, () => mm().name),
            () => (mm().role ? h("span", { class: "m-team-role" }, mm().role) : null),
            h("span", { class: "m-team-sub" }, () => (mm().team ? h("span", {}, mm().team) : null), () => (mm().city ? h("span", { class: "m-team-city" }, svgIcon(mapPin, "m-svg"), mm().city) : null)))),
        details)) as Element;
  };
  const list = h("ul", { class: "m-team-grid", style: () => (val(props.columns) ? { "--m-team-cols": String(val(props.columns)) } : {}) }, h(For, { each: shown, key: "id", children: card })) as HTMLElement;
  if (!still(props.motion)) onCleanup(animateList(list, { enter: "scale", exit: "fade", duration: 380 }));

  return h("section", { class: () => cx("m-team", val(props.class)) },
    h("div", { class: "m-team-tools" },
      () => (teams().length > 1 ? h("div", { class: "m-team-filters", role: "group", "aria-label": () => L().teams ?? t`Teams` },
        h(Chip, { size: "sm", selected: () => !team(), onClick: () => setTeam("") }, () => `${L().all ?? t`Everyone`} · ${members().length}`),
        ...teams().map(([name, n]) => h(Chip, { size: "sm", selected: () => team() === name, onClick: () => setTeam(untrack(team) === name ? "" : name) }, `${name} · ${n}`))) : null),
      () => ((val(props.search) ?? members().length >= 9) ? h(SearchBox, { class: "m-team-search", size: "sm", value: query, setValue: (v: string) => setQuery(v), placeholder: L().search ?? t`Search people`, label: L().search ?? t`Search people` }) : null)),
    h("p", { class: "m-sr-only", role: "status" }, () => L().count?.(shown().length) ?? t`${shown().length} people`),
    list,
    () => (shown().length ? null : h("p", { class: "m-team-none" }, () => L().none ?? t`No one matches.`))) as Element;
}
