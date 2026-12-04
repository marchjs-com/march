// EpisodeList (march/video): the seasons and episodes of a series, or the lessons of a course. A season picker on top
// (ChoicePicker: Segmented for a few seasons, a combobox for many), then one ListRow per item in a listbox: a 16:9
// thumbnail with a thin watched line, the number, the title, the run time and a synopsis ("rows"), or a dense line
// ("compact"); "lessons" mode draws a number circle that turns into a tick when done. The playing item says "Now
// playing" with an equalizer glyph. Rows come in with a short stagger and a season switch slides (motion engine; off
// with `motion={false}` or reduced motion). Works on a dark player panel (`inverse`) and on a light page.
//
// Semantic pseudocode (semantic-map vocabulary):
//   READ prop seasons|items, season, current, progress, completed, mode, layout, thumbnails, synopsis, duration, labels
//   STATE season                          WRITE season ; EMIT seasonChange
//   COMPOSE ChoicePicker (seasons), ListRow, Picture, Progress, CheckMark
//   ROLE listbox / option   ARIA selected (current), disabled (locked)
//   FOCUS roving [roving()]   ON key Enter|Space [isActivateKey]
//   FORMAT duration [formatDuration]   TRANSLATE text
//   ANIMATE row stagger, season slide, equalizer [play()]   RESPECT motion off [still()]
//   EMIT pick   CLEANUP equalizer [onCleanup]
import "./episode-list.css";
import { h } from "../../../dom/h.ts";
import { signal, computed, untrack, onCleanup, type Signal } from "../../../core/reactive.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, glyph, isRtl, uid, type MaybeFn, type ClassProp } from "../../../ui/util.ts";
import { model } from "../../../forms/util.ts";
import { roving } from "../../../ui/focus.ts";
import { isActivateKey } from "../../../ui/behave.ts";
import { formatDuration } from "../../../ui/format.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { lock } from "../../../icons/glyphs/lock.ts";
import { ChoicePicker } from "../../forms/choice-picker/index.ts";
import { ListRow } from "../../data/list-row/index.ts";
import { Picture } from "../../media/picture/index.ts";
import { Progress } from "../../feedback/progress/index.ts";
import { CheckMark } from "../../feedback/check-mark/index.ts";
import type { Handler } from "../../../core/util.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** One episode or lesson. @tr Bir bölüm ya da ders. */
export interface Episode {
  /** Stable id. @tr Kararlı kimlik. */
  id: string | number;
  /** Title. @tr Başlık. */
  title: string;
  /** Its number (default: its place in the list, from 1). @tr Numarası (varsayılan: listedeki sırası, 1'den). */
  number?: number | undefined;
  /** Thumbnail (URL). @tr Küçük görsel (URL). */
  image?: string | undefined;
  /** Run time in seconds. @tr Süre (saniye). */
  duration?: number | undefined;
  /** Synopsis. @tr Özet. */
  description?: string | undefined;
  /** Cannot be played yet (not released, not bought): shown with a lock, not pickable. @tr Henüz oynatılamaz (yayında değil, satın alınmadı): kilitli görünür, seçilemez. */
  locked?: boolean | undefined;
}

/** A season (or a course section). @tr Bir sezon (ya da kurs bölümü). */
export interface Season {
  /** Stable id. @tr Kararlı kimlik. */
  id: string | number;
  /** Its name in the picker ("Season 1"). @tr Seçicideki adı ("Sezon 1"). */
  title: string;
  /** Its episodes. @tr Bölümleri. */
  items: readonly Episode[];
}

/** Every visible text. @tr Görünen her metin. */
export interface EpisodeListLabels {
  /** Name of the season picker. @tr Sezon seçicinin adı. */
  season?: string;
  /** The playing item's tag. @tr Oynayan öğenin etiketi. */
  nowPlaying?: string;
  /** Run time in minutes. @tr Dakika olarak süre. */
  minutes?: (m: number) => string;
  /** Number prefix of a row ("Episode 3"). @tr Satırın numara öneki ("3. Bölüm"). */
  episode?: (n: number) => string;
  /** Said for a completed item. @tr Tamamlanmış öğe için söylenir. */
  completed?: string;
  /** Said for a locked item. @tr Kilitli öğe için söylenir. */
  locked?: string;
  /** Watched part (percent). @tr İzlenen kısım (yüzde). */
  watched?: (percent: number) => string;
  /** Name of the list. @tr Listenin adı. */
  list?: string;
}

export interface EpisodeListProps {
  /** Seasons with their episodes. @tr Bölümleriyle sezonlar. */
  seasons?: MaybeFn<readonly Season[] | undefined>;
  /** One flat list instead of seasons (no picker). @tr Sezonlar yerine tek düz liste (seçici yok). */
  items?: MaybeFn<readonly Episode[] | undefined>;
  /** The shown season's id (`bind:season`, a signal or a value; default the first). @tr Gösterilen sezonun kimliği (`bind:season`, sinyal ya da değer; varsayılan ilki). */
  season?: string | number | Signal<string | number | null> | null | undefined;
  /** Writes the season back (set by `bind:season`). @tr Sezonu geri yazar (`bind:season` bunu verir). */
  setSeason?: ((id: string | number | null) => void) | undefined;
  /** Called when another season is picked. @tr Başka bir sezon seçilince çağrılır. */
  onSeasonChange?: Handler<[id: string | number]> | undefined;
  /** Id of the playing item: marked "Now playing" with an equalizer. @tr Oynayan öğenin kimliği: ekolayzerle "Şimdi oynuyor" olarak işaretlenir. */
  current?: MaybeFn<string | number | null | undefined>;
  /** Watched part of an item (0–1): a thin line on the row. @tr Bir öğenin izlenen kısmı (0–1): satırda ince bir çizgi. */
  progress?: ((item: Episode) => number | null | undefined) | undefined;
  /** An item is finished: a tick. @tr Öğe bitti: bir tik. */
  completed?: ((item: Episode) => boolean | null | undefined) | undefined;
  /** "episodes" (default) or "lessons" (number circle that turns into a tick, compact). @tr "episodes" (varsayılan) ya da "lessons" (tike dönen numara dairesi, sıkı). */
  mode?: MaybeFn<"episodes" | "lessons" | undefined>;
  /** "rows" (default: 16:9 thumbnail, synopsis) or "compact" (one dense line). @tr "rows" (varsayılan: 16:9 küçük görsel, özet) ya da "compact" (tek sık satır). */
  layout?: MaybeFn<"rows" | "compact" | undefined>;
  /** Show thumbnails (rows layout). Default true. @tr Küçük görselleri göster (rows düzeni). Varsayılan true. */
  thumbnails?: MaybeFn<boolean | undefined>;
  /** Show synopses (rows layout). Default true. @tr Özetleri göster (rows düzeni). Varsayılan true. */
  synopsis?: MaybeFn<boolean | undefined>;
  /** Show run times. Default true. @tr Süreleri göster. Varsayılan true. */
  duration?: MaybeFn<boolean | undefined>;
  /** Show the season picker (when there are 2+ seasons). Default true. @tr Sezon seçiciyi göster (2+ sezon varsa). Varsayılan true. */
  picker?: MaybeFn<boolean | undefined>;
  /** Show the "Now playing" text beside the equalizer. Default true. @tr Ekolayzerin yanında "Şimdi oynuyor" metnini göster. Varsayılan true. */
  nowPlaying?: MaybeFn<boolean | undefined>;
  /** Light text for a dark player panel. @tr Koyu oynatıcı paneli için açık renk metin. */
  inverse?: MaybeFn<boolean | undefined>;
  /** An item was picked (click, Enter, Space). @tr Bir öğe seçildi (tıklama, Enter, Space). */
  onPick?: Handler<[item: Episode]> | undefined;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: EpisodeListLabels | undefined;
  /** "stagger" (default: rows come in, a season switch slides) or false (no movement). @tr "stagger" (varsayılan: satırlar sırayla gelir, sezon değişimi kayar) ya da false (hareketsiz). */
  motion?: MaybeFn<"stagger" | false | undefined>;
  /** Extra class on the root. @tr Köke eklenen sınıf. */
  class?: ClassProp;
}

type Id = string | number;

/** The animated "now playing" bars (three bars on the motion engine; still when motion is off). */
function equalizer(motion: MaybeFn<unknown>): Element {
  const bars = [0, 1, 2].map(() => h("span", { class: "m-epl-eq-bar" }) as HTMLElement);
  if (!still(motion)) {
    const runs = bars.map((b, i) => play(b, [{ transform: "scaleY(.3)" }, { transform: "scaleY(1)" }],
      { duration: [460, 620, 540][i] as number, delay: i * 90, iterations: Infinity, direction: "alternate", easing: "in-out" }));
    onCleanup(() => runs.forEach((r) => r.cancel()));
  }
  return h("span", { class: "m-epl-eq", "aria-hidden": "true" }, bars);
}

/** `<EpisodeList seasons={show.seasons} current={$playing} progress={(e) => watched[e.id]} onPick={(e) => play(e)} />` */
export function EpisodeList(props: EpisodeListProps): Element {
  const L = (): EpisodeListLabels => props.labels ?? {};
  const [getSeason, setSeason] = model<Id | null>(props, null, "season");
  const seasons = (): readonly Season[] => val(props.seasons) ?? [];
  const lessons = (): boolean => val(props.mode) === "lessons";
  const compact = (): boolean => lessons() || val(props.layout) === "compact";
  const on = (k: "thumbnails" | "synopsis" | "duration" | "picker" | "nowPlaying"): boolean => val(props[k]) !== false;
  // the shown season: the chosen one when it exists, else the first
  const season = computed<Season | null>(() => { const all = seasons(), id = getSeason(); return all.find((s) => s.id === id) ?? all[0] ?? null; });
  const items = computed<readonly Episode[]>(() => (props.seasons != null ? season()?.items ?? [] : val(props.items) ?? []));
  const listId = uid("m-epl");
  let list: HTMLElement;
  let lastSeason: Id | null = null;

  const pickSeason = (id: Id): void => {
    if (id === season()?.id) return;
    focused.set(-1);
    setSeason(id);
    props.onSeasonChange?.(id);
  };
  const pick = (it: Episode): void => { if (!it.locked) props.onPick?.(it); };

  // keyboard focus: one tab stop (the focused row, else the playing one, else the first)
  const focused = signal<number>(-1);
  const tabIndex = (i: number): string => {
    const f = focused(), all = items();
    const home = f >= 0 && f < all.length ? f : Math.max(0, all.findIndex((x) => x.id === val(props.current)));
    return i === home ? "0" : "-1";
  };
  const rowsOf = (): HTMLElement[] => Array.from(list.querySelectorAll<HTMLElement>('[role="option"]'));
  const onKeyDown = (e: KeyboardEvent): void => {
    if (roving(e, rowsOf())) return;
    const row = (e.target as Element).closest?.('[role="option"]');
    if (row && isActivateKey(e)) { e.preventDefault(); const it = items()[rowsOf().indexOf(row as HTMLElement)]; if (it) pick(it); }
  };

  const minutes = (s: number): string => {
    const own = L().minutes;
    if (s < 60 || lessons()) return formatDuration(s * 1000);
    const m = Math.round(s / 60);
    return own ? own(m) : t`${m} min`;
  };
  const numberOf = (it: Episode, i: number): number => it.number ?? i + 1;

  const row = (it: Episode, i: number): Element => {
    const n = numberOf(it, i);
    const isCurrent = (): boolean => val(props.current) === it.id;
    const done = (): boolean => !!props.completed?.(it);
    const part = (): number => Math.max(0, Math.min(1, props.progress?.(it) ?? 0));
    // the watched line (not once it is done) and the tick: live, so a finished episode updates in place
    const watched = (): unknown => {
      const p = Math.round(part() * 100);
      return p > 0 && !done() ? h(Progress, { class: "m-epl-watched", variant: "line", size: "sm", value: p, smooth: false,
        inverse: !!val(props.inverse), ariaLabel: L().watched?.(p) ?? t`${p}% watched` }) : null;
    };
    const check = (): unknown => (done() ? h(CheckMark, { class: "m-epl-done", variant: "solid", size: "sm", label: L().completed ?? t`Completed` }) : null);
    const lockMark = it.locked ? h("span", { class: "m-epl-lock" }, glyph(lock, "m-svg m-epl-lock-icon"), h("span", { class: "m-sr-only" }, L().locked ?? t`Locked`)) : null;
    const time = on("duration") && it.duration ? h("span", { class: "m-epl-time" }, minutes(it.duration)) : null;
    const hasThumb = !compact() && on("thumbnails");
    // "Now playing": the equalizer sits in the thumbnail / number / circle; only a thumbless row carries it in the text
    const playingTag = (): unknown => (isCurrent() && on("nowPlaying")
      ? h("span", { class: "m-epl-now" }, !compact() && !hasThumb ? equalizer(props.motion) : null, L().nowPlaying ?? t`Now playing`) : null);
    const said = h("span", { class: "m-sr-only" }, `${L().episode?.(n) ?? t`Episode ${n}`}: `);

    let lead: unknown, title: unknown, sub: unknown, trail: unknown;
    if (lessons()) {
      // a number circle that turns into a tick; the playing lesson's circle holds the equalizer
      lead = h("span", { class: () => cx("m-epl-circle", done() && "is-done", isCurrent() && "is-current") },
        () => (done() ? check() : isCurrent() ? equalizer(props.motion) : h("span", { class: "m-epl-num", "aria-hidden": "true" }, String(n))));
      title = h("span", { class: "m-epl-head" }, said, h("span", { class: "m-epl-title" }, it.title));
      sub = [watched, playingTag];
      trail = [time, lockMark];
    } else if (compact()) {
      lead = h("span", { class: "m-epl-num", "aria-hidden": "true" }, () => (isCurrent() ? equalizer(props.motion) : String(n)));
      title = h("span", { class: "m-epl-head" }, said, h("span", { class: "m-epl-title" }, it.title));
      sub = [watched, playingTag];
      trail = [time, check, lockMark];
    } else {
      lead = hasThumb
        ? h("span", { class: "m-epl-thumb" },
          it.image ? h(Picture, { src: it.image, alt: "", fit: "cover", loading: "lazy", class: "m-epl-pic" }) : h("span", { class: "m-epl-pic m-epl-pic-empty", "aria-hidden": "true" }, String(n)),
          () => (isCurrent() ? h("span", { class: "m-epl-thumb-eq" }, equalizer(props.motion)) : null), watched)
        : null;
      title = h("span", { class: "m-epl-head" },
        h("span", { class: "m-epl-num-inline", "aria-hidden": "true" }, `${n}. `), said, h("span", { class: "m-epl-title" }, it.title));
      sub = [playingTag, on("synopsis") && it.description ? h("span", { class: "m-epl-synopsis" }, it.description) : null, hasThumb ? null : watched];
      trail = [time, check, lockMark];
    }
    return h(ListRow, {
      as: "li", role: "option", id: `${listId}-${i}`, class: () => cx("m-epl-row", it.locked && "is-locked", done() && "is-completed"),
      selected: isCurrent, active: isCurrent, disabled: !!it.locked, interactive: !it.locked, overflow: "wrap", align: compact() ? "center" : "start",
      size: compact() ? "sm" : "md", tabindex: () => tabIndex(i), lead, title, sub, trail,
      onFocusIn: () => focused.set(i), onClick: () => pick(it),
    }) as Element;
  };

  // the rows of the shown season; a season switch slides the list in from the side it lies on
  const rows = (): unknown => {
    const all = items(), s = season()?.id ?? null;
    // the look decides how a row is drawn: a change rebuilds the rows
    lessons(); compact(); on("thumbnails"); on("synopsis"); on("duration"); on("nowPlaying"); val(props.inverse);
    return untrack(() => {
      const els = all.map(row);
      const moving = !still(props.motion);
      if (moving) {
        const prev = lastSeason, list0 = seasons();
        const dir = prev == null || s == null ? 0 : Math.sign(list0.findIndex((x) => x.id === s) - list0.findIndex((x) => x.id === prev));
        const flip = list && isRtl(list) ? -1 : 1;
        els.forEach((el, i) => {
          if (i > 11) return; // the rest is below the fold: no need to wait for it
          const from = dir ? `translateX(${dir * flip * 28}px)` : "translateY(10px)";
          play(el, [{ opacity: 0, transform: from }, { opacity: 1, transform: "none" }], { duration: 360, delay: i * 35, easing: "expo" });
        });
      }
      lastSeason = s;
      return els;
    });
  };

  const picker = (): unknown => {
    const all = seasons();
    if (props.seasons == null || all.length < 2 || !on("picker")) return null;
    return untrack(() => h("div", { class: "m-epl-seasons" }, h(ChoicePicker, {
      options: all.map((s) => ({ value: s.id, label: s.title })), kind: all.length <= 6 ? ("auto" as const) : ("combobox" as const),
      get value() { return (season()?.id ?? null) as unknown; }, setValue: (v: unknown) => { if (v != null) pickSeason(v as Id); },
      ariaLabel: L().season ?? t`Season`,
    })));
  };

  list = h("ul", {
    id: listId, role: "listbox", class: "m-epl-list", onKeyDown,
    "aria-label": () => (L().list ?? (lessons() ? t`Lessons` : t`Episodes`)) + (season() ? `, ${season()?.title}` : ""),
  }, rows) as HTMLElement;

  return h("div", {
    class: () => cx("m-epl", `m-epl-${lessons() ? "lessons" : "episodes"}`, compact() ? "m-epl-compact" : "m-epl-rows", val(props.inverse) && "m-epl-inverse", val(props.class)),
  }, picker, list);
}
