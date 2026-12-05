// ApplicationBoard (march/company): the hiring pipeline on a Kanban. Columns are the stages (applied, screening,
// interview, offer, hired, not moving on: your own list works too), cards are the candidates: an Avatar, the name, the
// position, a star rating (Rating, read only), how many days in the stage and tags. Dragging a card, or Alt + arrow,
// moves it to another stage; that writes bind:candidates and calls onMove (your hook to save, mail or log). A search
// and a position filter narrow the board; each column counts its cards.
//
// READ prop candidates (bind), stages, query (bind), position (bind), now, onMove, onOpen, labels, motion
// STATE candidates, query, position (local when not bound)
// DERIVE the columns (stage → its matching candidates), days in stage
// COMPOSE Kanban, Avatar, Rating, Badge, SearchBox, ChoicePicker
// ANIMATE cards come in (Kanban animate)
// EMIT onMove, onOpen
// TRANSLATE every text
import "./application-board.css";
import { computed, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { model, live } from "../../../forms/util.ts";
import { still } from "../../../motion/engine/parts.ts";
import { Kanban } from "../../data/kanban/index.ts";
import { Avatar } from "../../social/avatar/index.ts";
import { Rating } from "../../forms/rating/index.ts";
import { Badge } from "../../data/badge/index.ts";
import { SearchBox } from "../../forms/search-box/index.ts";
import { ChoicePicker } from "../../forms/choice-picker/index.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** One candidate. @tr Bir aday. */
export interface Candidate { id: string; name: string; position?: string | undefined; stage: string; rating?: number | undefined; since?: string | undefined; tags?: readonly string[] | undefined; photo?: string | undefined }
/** One stage of the pipeline. @tr Sürecin bir aşaması. */
export interface HiringStage { id: string; title: string; color?: string | undefined }

/** Own texts. @tr Kendi metinler. */
export interface ApplicationBoardLabels {
  search?: string | undefined;
  allPositions?: string | undefined;
  position?: string | undefined;
  days?: ((n: number) => string) | undefined;
  rating?: ((n: number) => string) | undefined;
  stages?: Partial<Record<string, string>> | undefined;
}

export interface ApplicationBoardProps {
  /** The candidates; `bind:candidates`. @tr Adaylar; `bind:candidates`. */
  candidates?: MaybeFn<readonly Candidate[] | undefined>;
  /** Writes the candidates back after a move (`bind:candidates`). @tr Bir taşımadan sonra adayları geri yazar (`bind:candidates`). */
  setCandidates?: ((v: Candidate[]) => void) | undefined;
  /** The stages (default applied, screening, interview, offer, hired, rejected). @tr Aşamalar (varsayılan başvuru, ön eleme, mülakat, teklif, işe alındı, devam edilmiyor). */
  stages?: MaybeFn<readonly HiringStage[] | undefined>;
  /** The search text; `bind:query`. @tr Arama metni; `bind:query`. */
  query?: MaybeFn<string | undefined>;
  /** Writes the search back (`bind:query`). @tr Aramayı geri yazar (`bind:query`). */
  setQuery?: ((v: string) => void) | undefined;
  /** The position shown ("" all); `bind:position`. @tr Gösterilen pozisyon ("" hepsi); `bind:position`. */
  position?: MaybeFn<string | undefined>;
  /** Writes the position back (`bind:position`). @tr Pozisyonu geri yazar (`bind:position`). */
  setPosition?: ((v: string) => void) | undefined;
  /** Today (epoch ms) for "days in stage" (default now). @tr "Aşamadaki gün" için bugün (epoch ms; varsayılan şimdi). */
  now?: MaybeFn<number | undefined>;
  /** A card moved to another stage (save it, send a mail). @tr Bir kart başka aşamaya taşındı (kaydet, e-posta gönder). */
  onMove?: Handler<[candidate: Candidate, from: string, to: string]> | undefined;
  /** A card's name was pressed. @tr Bir kartın adına basıldı. */
  onOpen?: Handler<[candidate: Candidate]> | undefined;
  /** Own texts. @tr Kendi metinler. */
  labels?: ApplicationBoardLabels | undefined;
  /** false / "none": cards appear without motion (reduced motion does the same). @tr false / "none": kartlar animasyonsuz gelir (azaltılmış hareket de aynısını yapar). */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Extra classes. @tr Ek sınıflar. */
  class?: ClassProp;
}

const fold = (s: string): string => s.toLocaleLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ı/g, "i");

/** The default stages. @tr Varsayılan aşamalar. */
export const hiringStages = (): HiringStage[] => [
  { id: "applied", title: t`Applied`, color: "brand-blue" }, { id: "screening", title: t`Screening`, color: "brand-purple" },
  { id: "interview", title: t`Interview`, color: "brand-orange" }, { id: "offer", title: t`Offer`, color: "brand-gold" },
  { id: "hired", title: t`Hired`, color: "brand-green" }, { id: "rejected", title: t`Not moving on`, color: "neutral" },
];

/** `<ApplicationBoard bind:candidates={$people} onMove={(c, from, to) => api.move(c.id, to)} />` */
export function ApplicationBoard(props: ApplicationBoardProps): Element {
  const L = (): ApplicationBoardLabels => props.labels ?? {};
  const [candidates, setCandidates] = model<readonly Candidate[]>(props, [], "candidates");
  const [query, setQuery] = model<string>(props, "", "query");
  const [position, setPosition] = model<string>(props, "", "position");
  const now = (): number => val(props.now) ?? Date.now();
  const stages = (): readonly HiringStage[] => val(props.stages) ?? hiringStages();
  const positions = computed(() => [...new Set(candidates().map((c) => c.position).filter((p): p is string => !!p))]);
  const visible = (c: Candidate): boolean => { const q = fold(query().trim()); return (!position() || c.position === position()) && (!q || fold([c.name, c.position, ...(c.tags ?? [])].join(" ")).includes(q)); };
  const columns = computed(() => stages().map((s) => ({ id: s.id, title: L().stages?.[s.id] ?? s.title, color: s.color as never, items: candidates().filter((c) => c.stage === s.id && visible(c)) })));
  const days = (c: Candidate): number | null => { const d = Date.parse(c.since ?? ""); return Number.isNaN(d) ? null : Math.max(0, Math.floor((now() - d) / 86_400_000)); };

  const card = (c: Candidate): unknown => h("div", { class: "m-apply-card" },
    h("div", { class: "m-apply-head" },
      h(Avatar, { size: "sm", name: c.name, src: c.photo, decorative: true }),
      h("div", { class: "m-apply-who" },
        props.onOpen ? h("button", { type: "button", class: "m-apply-name", onClick: (e: MouseEvent) => { e.stopPropagation(); props.onOpen?.(c); } }, c.name) : h("strong", { class: "m-apply-name" }, c.name),
        c.position ? h("span", { class: "m-apply-pos" }, c.position) : null)),
    h("div", { class: "m-apply-foot" },
      c.rating != null ? h(Rating, { size: "sm", value: c.rating, readonly: true, label: L().rating?.(c.rating) ?? t`Rated ${c.rating} of 5` }) : h("span"),
      (() => { const d = days(c); return d == null ? null : h("span", { class: cx("m-apply-days", d > 14 && "is-stale") }, L().days?.(d) ?? t`${d} d`); })()),
    c.tags?.length ? h("div", { class: "m-apply-tags" }, ...c.tags.map((tag) => h(Badge, { size: "xs", tone: "neutral" }, tag))) : null);

  return h("section", { class: () => cx("m-apply", val(props.class)) },
    h("div", { class: "m-apply-tools" },
      h(SearchBox, { class: "m-apply-search", size: "sm", value: query, setValue: (v: string) => setQuery(v), placeholder: L().search ?? t`Search candidates`, label: L().search ?? t`Search candidates` }),
      () => (positions().length > 1 ? h(ChoicePicker, { class: "m-apply-positions", "aria-label": L().position ?? t`Position`, value: live(position), onChange: (v: string | null) => setPosition(v ?? ""),
        get options() { return [{ value: "", label: L().allPositions ?? t`All positions` }, ...positions().map((p) => ({ value: p, label: p }))]; } }) : null)),
    h(Kanban, {
      class: "m-apply-board", get columns() { return columns(); }, itemKey: (c: Candidate) => c.id, card, get animate() { return !still(props.motion); },
      onMove: (c: Candidate, from: string, to: string) => {
        setCandidates(untrack(candidates).map((x) => (x.id === c.id ? { ...x, stage: to, since: new Date(untrack(now)).toISOString().slice(0, 10) } : x)));
        props.onMove?.(c, from, to);
      },
    })) as Element;
}
