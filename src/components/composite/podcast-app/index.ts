// PodcastApp (march/composite): a whole podcast app over feeds you give (parsed, or URLs loaded with march/av/podcast):
// a library of shows, a show page (cover, description, episodes with new / played / progress marks, sort, filter,
// search), an episode page (show notes rendered safely with "12:34" turned into seek links, chapters with images, the
// transcript in TranscriptView, people, support links, highlights), an up-next queue (Playlist) and a mini player
// (AudioPlayer "mini") that stays at the bottom. Resume positions, played marks and the speed of each show are
// remembered. Downloads are a slot (an OfflineButton of march/managers/offline, or yours). No service of ours: every
// feed comes from props / your loader.
import "./podcast-app.css";
import { signal, computed, effect, untrack, batch, getOwner, runWithOwner, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages, locale } from "../../../core/i18n.ts";
import { val, cx, rest, icon, type MaybeFn, type ClassProp, type Handler } from "../../../ui/util.ts";
import { fold } from "../../../core/text.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { parseHtml } from "../../../dom/sanitize.ts";
import { markdownNodes } from "../../../dom/markdown.ts";
import { persisted } from "../../../managers/storage/index.ts";
import { mediaPlayer, queue as makeQueue, formatTime, parseTime } from "../../../av/index.ts";
import type { ResumeOptions, ResumePosition } from "../../../av/playback.ts";
import type { MediaItem, MediaPlayer, Queue } from "../../../av/types.ts";
import type { Chapter, CueTrack } from "../../../captions/model.ts";
import { loadFeed as defaultLoad, loadChapters, loadTranscript, pickTranscript, episodeItem, type PodcastEpisode, type PodcastFeed } from "../../../av/podcast.ts";
import { AudioPlayer, type AudioPlayerProps } from "../../media/audio-player/index.ts";
import { Playlist } from "../../media/playlist/index.ts";
import { PlayButton } from "../../media/play-button/index.ts";
import { TranscriptView } from "../../media/transcript-view/index.ts";
import { Picture } from "../../media/picture/index.ts";
import { Button, type ButtonHref } from "../../actions/button/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { Chip } from "../../actions/chip/index.ts";
import { Badge } from "../../data/badge/index.ts";
import { ListRow } from "../../data/list-row/index.ts";
import { Avatar } from "../../social/avatar/index.ts";
import { Tabs } from "../../navigation/tabs/index.ts";
import { SearchBox } from "../../forms/search-box/index.ts";
import { Segmented } from "../../forms/segmented/index.ts";
import { TextInput } from "../../forms/text-input/index.ts";
import { Progress } from "../../feedback/progress/index.ts";
import { Spinner } from "../../feedback/spinner/index.ts";
import { Empty } from "../../feedback/empty/index.ts";
import { chevronLeft } from "../../../icons/glyphs/chevronLeft.ts";
import { play as playIcon } from "../../../icons/glyphs/play.ts";
import { listOrdered } from "../../../icons/glyphs/listOrdered.ts";
import { check } from "../../../icons/glyphs/check.ts";
import { heart } from "../../../icons/glyphs/heart.ts";
import { plus } from "../../../icons/glyphs/plus.ts";
import { headphones } from "../../../icons/glyphs/headphones.ts";
import { externalLink } from "../../../icons/glyphs/externalLink.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** Where the app is. @tr Uygulamanın bulunduğu yer. */
export type PodcastView = { page: "shows" } | { page: "show"; feed: string } | { page: "episode"; feed: string; episode: string } | { page: "queue" };
/** Sort of the episode list. @tr Bölüm listesinin sırası. */
export type PodcastSort = "newest" | "oldest";
/** Filter of the episode list. @tr Bölüm listesinin süzgeci. */
export type PodcastFilter = "all" | "unplayed" | "started";
/** What a row / slot gets about an episode. @tr Bir satırın / yuvanın bölüm hakkında aldığı. */
export interface PodcastEpisodeState {
  feed: PodcastFeed; episode: PodcastEpisode; item: MediaItem;
  /** 0–1 (1 when played). @tr 0–1 (dinlendiyse 1). */
  progress: () => number;
  played: () => boolean; isNew: () => boolean; current: () => boolean;
  play(at?: number): void; open(): void;
}

/** Own texts. @tr Kendi metinleriniz. */
export interface PodcastAppLabels {
  region?: string; library?: string; upNext?: string; back?: string; noShows?: string; feedUrl?: string; follow?: string; unfollow?: string;
  episodes?: string; search?: string; newest?: string; oldest?: string; all?: string; unplayed?: string; started?: string; isNew?: string;
  played?: string; markPlayed?: string; markUnplayed?: string; play?: string; resume?: string; playNext?: string; notes?: string; chapters?: string;
  transcript?: string; people?: string; support?: string; highlights?: string; loading?: string; error?: string; retry?: string; noEpisodes?: string;
  seekTo?: string; left?: string; hours?: string; minutes?: string; season?: string; episode?: string; queueEmpty?: string; trailer?: string; bonus?: string;
  [key: string]: string | undefined;
}

export interface PodcastAppProps {
  /** The shows: parsed feeds (march/av/podcast `parseFeed`) or feed URLs (loaded with `loadFeed`). @tr Programlar: ayrıştırılmış beslemeler ya da besleme adresleri. */
  feeds?: MaybeFn<readonly (PodcastFeed | string)[] | undefined>;
  /** Loads a feed URL (default march/av/podcast `loadFeed`; give one with a CORS proxy or your API). @tr Besleme adresini yükler (varsayılan `loadFeed`). */
  loadFeed?: ((url: string) => Promise<PodcastFeed>) | undefined;
  /** An existing MediaPlayer (the app's own; not disposed with the component). @tr Var olan bir MediaPlayer. */
  player?: MediaPlayer | undefined;
  /** No <audio> element: time runs by itself (previews, tests). @tr <audio> yok: zaman kendi akar (önizleme, test). */
  virtual?: boolean | undefined;
  /** The view to start on (`{ page: "show", feed: url }`…). @tr Başlangıç görünümü. */
  view?: PodcastView | undefined;
  /** Called on every navigation. @tr Her gezinmede çağrılır. */
  onNavigate?: Handler<[view: PodcastView]> | undefined;
  /** A feed address field on the library page; its feed goes to `onSubscribe` (default: shown when onSubscribe is given). @tr Kütüphanede besleme adresi alanı. */
  addFeed?: boolean | undefined;
  /** Follow a show (the address field). Add it to `feeds` yourself. @tr Bir programı takip et. */
  onSubscribe?: Handler<[feed: PodcastFeed]> | undefined;
  /** Unfollow (the button on a show page; shown when given). Remove it from `feeds` yourself. @tr Takibi bırak. */
  onUnsubscribe?: Handler<[feed: PodcastFeed]> | undefined;
  /** An episode started. @tr Bir bölüm başladı. */
  onPlay?: Handler<[episode: PodcastEpisode, feed: PodcastFeed]> | undefined;
  /** Played episode ids (`bind:played`; default kept in local storage under `storageKey`). @tr Dinlenen bölüm kimlikleri. */
  played?: MaybeFn<readonly string[] | undefined>;
  /** Writes played back (set by `bind:played`). @tr played'i geri yazar. */
  setPlayed?: ((ids: string[]) => void) | undefined;
  /** Local storage key of played marks and speeds (default "av.podcast"). @tr Dinlenme ve hızların yerel depo anahtarı. */
  storageKey?: string | undefined;
  /** Start each episode where it was left (default true), or its options. @tr Her bölümü kaldığı yerden başlat. */
  resume?: boolean | ResumeOptions | undefined;
  /** Remember the speed per show (default true). @tr Program başına hızı hatırla. */
  rememberSpeed?: boolean | undefined;
  /** Episodes this many days old or newer, not started, are "New" (default 7; 0 = never). @tr Bu kadar gün yeni ve başlanmamış bölümler "Yeni". */
  newDays?: number | undefined;
  /** First sort of episode lists (default "newest"). @tr Bölüm listesinin ilk sırası. */
  sort?: PodcastSort | undefined;
  /** First filter (default "all"). @tr İlk süzgeç. */
  filter?: PodcastFilter | undefined;
  /** The episode search box (default true). @tr Bölüm arama kutusu. */
  search?: boolean | undefined;
  /** The sort switch (default true). @tr Sıralama düğmesi. */
  sorting?: boolean | undefined;
  /** The filter switch (default true). @tr Süzgeç düğmesi. */
  filtering?: boolean | undefined;
  /** The transcript tab (default true, when the episode has a timed transcript). @tr Döküm sekmesi. */
  transcript?: boolean | undefined;
  /** The chapters tab (default true, when the episode has chapters). @tr Bölüm başlıkları sekmesi. */
  chapters?: boolean | undefined;
  /** Turn "12:34" in show notes into seek links (default true). @tr Notlardaki "12:34"ü atlama bağlantısı yap. */
  timestamps?: boolean | undefined;
  /** Download / offline control per episode (another module's OfflineButton): a node or `(item, episode) => node`. @tr Bölüm başına indirme denetimi. */
  download?: unknown | ((item: MediaItem, episode: PodcastEpisode) => unknown);
  /** Your own episode row: `(state) => node`. @tr Kendi bölüm satırınız. */
  row?: ((s: PodcastEpisodeState) => unknown) | undefined;
  /** Your own show notes: `(state) => node` (default: the safe HTML / Markdown renderer). @tr Kendi bölüm notlarınız. */
  notes?: ((s: PodcastEpisodeState) => unknown) | undefined;
  /** The mini player: false hides it, or AudioPlayer props to merge. @tr Mini oynatıcı: false gizler ya da AudioPlayer seçenekleri. */
  miniPlayer?: false | Partial<AudioPlayerProps> | undefined;
  /** The header bar: false hides it, a node replaces it. @tr Başlık çubuğu: false gizler, düğüm değiştirir. */
  header?: unknown;
  /** Motion: false (or reduced motion) keeps pages still. @tr Hareket: false sayfaları durgun tutar. */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Named animations: `page` (a page enters; `(el, dir) => void`), false turns it off. @tr Adlı animasyonlar: `page`. */
  animations?: { page?: false | ((el: Element, dir: 1 | -1) => unknown) } | undefined;
  /** Own texts. @tr Kendi metinleriniz. */
  labels?: PodcastAppLabels | undefined;
  /** Extra classes on the root. @tr Köke eklenen sınıflar. */
  class?: ClassProp;
  [attr: string]: unknown;
}

const OWN = ["feeds", "loadFeed", "player", "virtual", "view", "onNavigate", "addFeed", "onSubscribe", "onUnsubscribe", "onPlay", "played", "setPlayed",
  "storageKey", "resume", "rememberSpeed", "newDays", "sort", "filter", "search", "sorting", "filtering", "transcript", "chapters", "timestamps", "download",
  "row", "notes", "miniPlayer", "header", "motion", "animations", "labels", "class"];
const fill = (s: string, ...v: unknown[]): string => v.reduce<string>((acc, x, i) => acc.replace(`{${i}}`, String(x)), s);
const DAY = 86_400_000;
/** A feed's stable key (its URL, else its guid, else its title), for subscriptions and saved state. @tr Bir beslemenin kalıcı anahtarı (adresi, yoksa guid'i, yoksa başlığı); abonelikler ve kayıtlı durum için. */
export const feedKey = (f: PodcastFeed): string => f.url || f.guid || f.title;

const STAMP = /(?<![\d:])(?:(\d{1,2}):)?([0-5]?\d):([0-5]\d)(?![\d:])/g;
/**
 * Show notes as safe DOM: HTML through the sanitizer (allowlisted tags, checked links, never assigned as markup), plain text and
 * Markdown through markdownNodes. With `onSeek`, every "12:34" / "1:02:03" outside links becomes a seek button.
 * @tr Bölüm notlarını güvenli DOM olarak çizer; "12:34" atlama düğmesi olur.
 */
export function notesNodes(text: string, opts: { onSeek?: ((sec: number) => void) | undefined; label?: ((clock: string) => string) | undefined } = {}): Node[] {
  const src = String(text ?? "");
  const nodes: Node[] = /<\/?[a-z][\w-]*(\s[^>]*)?>/i.test(src) ? [...parseHtml(src).childNodes] : markdownNodes(src);
  const wrap = (n: Node): void => {
    if (n.nodeType === 3) {
      const s = n.nodeValue ?? "";
      STAMP.lastIndex = 0;
      if (!opts.onSeek || !STAMP.test(s)) return;
      STAMP.lastIndex = 0;
      const out: Node[] = [];
      let at = 0, m: RegExpExecArray | null;
      while ((m = STAMP.exec(s))) {
        if (m.index > at) out.push(document.createTextNode(s.slice(at, m.index)));
        const sec = parseTime(m[0]);
        out.push(h(Button, { variant: "link", class: "m-pod-stamp", "aria-label": opts.label ? opts.label(m[0]) : undefined, onClick: () => opts.onSeek?.(sec) }, m[0]) as Node);
        at = m.index + m[0].length;
      }
      if (at < s.length) out.push(document.createTextNode(s.slice(at)));
      (n as ChildNode).replaceWith(...out);
      return;
    }
    const el = n as Element;
    if (el.nodeType !== 1) return;
    const tag = el.tagName.toLowerCase();
    if (tag === "a") {
      const href = el.getAttribute("href") ?? "";
      if (/^https?:/i.test(href)) { el.setAttribute("target", "_blank"); el.setAttribute("rel", "noopener noreferrer nofollow"); }
      return;
    }
    if (tag === "code" || tag === "pre") return;
    for (const c of [...el.childNodes]) wrap(c);
  };
  const holder = h("div", null, nodes) as Element;
  for (const c of [...holder.childNodes]) wrap(c);
  return [...holder.childNodes];
}

/**
 * `<PodcastApp feeds={["/media/podcast.xml"]} />`, `<PodcastApp feeds={$subs} onSubscribe={(f) => $subs = [...$subs, f.url]}
 * download={(item) => <OfflineButton url={item.src} />} />`.
 */
export function PodcastApp(props: PodcastAppProps): Element {
  const L = (k: keyof PodcastAppLabels & string, def: () => string): string => props.labels?.[k] ?? def();
  const owner = getOwner();
  const quiet = (): boolean => still(props.motion);
  const loader = props.loadFeed ?? ((u: string) => defaultLoad(u));

  // ── feeds: given, or loaded from their URLs ─────────────────────────────────────────────────────────────────────
  const cache = signal<Record<string, PodcastFeed | "loading" | "error">>({});
  const fetchFeed = (url: string): void => {
    cache.update((c) => ({ ...c, [url]: "loading" }));
    loader(url).then((f) => cache.update((c) => ({ ...c, [url]: { ...f, url: f.url ?? url } })), () => cache.update((c) => ({ ...c, [url]: "error" })));
  };
  effect(() => { for (const x of val(props.feeds) ?? []) if (typeof x === "string" && !(x in untrack(cache))) untrack(() => fetchFeed(x)); });
  type Entry = { key: string; feed: PodcastFeed | null; state: "ready" | "loading" | "error"; url?: string };
  const entries = computed<Entry[]>(() => (val(props.feeds) ?? []).map((x): Entry => {
    if (typeof x !== "string") return { key: feedKey(x), feed: x, state: "ready" };
    const c = cache()[x];
    return c && typeof c === "object" ? { key: x, feed: c, state: "ready", url: x } : { key: x, feed: null, state: c === "error" ? "error" : "loading", url: x };
  }));
  const feedOf = (key: string): Entry | undefined => entries().find((e) => e.key === key);

  // ── player, queue, items ────────────────────────────────────────────────────────────────────────────────────────
  const player: MediaPlayer = props.player ?? mediaPlayer(null, {});
  let mediaEl: Element | null = null;
  if (!props.player && !props.virtual) {
    mediaEl = h("audio", { class: "m-pod-media", preload: "metadata" });
    if (typeof (mediaEl as HTMLMediaElement).play === "function" && typeof (mediaEl as HTMLMediaElement).canPlayType === "function") player.attach(mediaEl as HTMLMediaElement);
  }
  if (!props.player) onCleanup(() => player.dispose());
  const q: Queue = makeQueue([]);
  const items = new Map<string, MediaItem>();
  const where = new Map<string, { feed: PodcastFeed; ep: PodcastEpisode; key: string }>();
  const itemOf = (ep: PodcastEpisode, feed: PodcastFeed): MediaItem => {
    let it = items.get(ep.id);
    if (!it) { it = episodeItem(ep, feed); items.set(ep.id, it); }
    where.set(ep.id, { feed, ep, key: feedKey(feed) });
    return it;
  };
  const curId = computed(() => player.item()?.id ?? null);

  // ── remembered: played marks, speed per show, resume positions ─────────────────────────────────────────────────
  const store = persisted<{ played: string[]; rates: Record<string, number> }>(props.storageKey ?? "av.podcast", { played: [], rates: {} });
  const playedIds = computed(() => new Set(val(props.played) ?? store().played ?? []));
  const setPlayed = (id: string, on: boolean): void => {
    const s = new Set(untrack(playedIds));
    if (on) s.add(id); else s.delete(id);
    const list = [...s];
    if (props.played === undefined) store.update((x) => ({ ...x, played: list }));
    props.setPlayed?.(list);
    tick.update((n) => n + 1);
  };
  const tick = signal(0);
  const resume = signal<ResumePosition | null>(null);
  if (props.resume !== false) {
    void import("../../../av/playback.ts").then((m) => runWithOwner(owner, () => resume.set(m.resumePosition(player, typeof props.resume === "object" ? props.resume : { minimum: 5 }))));
  }
  player.on("ended", () => { const id = untrack(curId); if (id) { untrack(resume)?.forget(id); setPlayed(id, true); } });
  player.on("pause", () => tick.update((n) => n + 1));
  player.on("item", () => {
    tick.update((n) => n + 1);
    const id = untrack(curId), w = id ? where.get(id) : undefined;
    if (props.rememberSpeed !== false && w) { const r = untrack(store).rates?.[w.key]; if (r && Math.abs(r - untrack(player.rate)) > 1e-3) player.setRate(r); }
  });
  player.on("ratechange", () => {
    const id = untrack(curId), w = id ? where.get(id) : undefined;
    if (props.rememberSpeed === false || !w) return;
    const r = untrack(player.rate);
    if (untrack(store).rates?.[w.key] !== r) store.update((x) => ({ ...x, rates: { ...x.rates, [w.key]: r } }));
  });

  const stateOf = (ep: PodcastEpisode, feed: PodcastFeed): PodcastEpisodeState => {
    const item = itemOf(ep, feed);
    const current = (): boolean => curId() === ep.id;
    const played = (): boolean => playedIds().has(ep.id);
    const saved = (): number => { tick(); return untrack(resume)?.saved(ep.id) ?? 0; };
    const length = (): number => (current() && player.duration()) || ep.duration || 0;
    const progress = (): number => { if (played()) return 1; const d = length(); if (!d) return 0; return Math.min(1, (current() ? player.time() : saved()) / d); };
    const days = props.newDays ?? 7;
    const isNew = (): boolean => days > 0 && !played() && !progress() && !!ep.published && Date.now() - ep.published < days * DAY;
    return { feed, episode: ep, item, progress, played, isNew, current, play: (at) => playEpisode(ep, feed, at), open: () => go({ page: "episode", feed: feedKey(feed), episode: ep.id }) };
  };

  const playEpisode = (ep: PodcastEpisode, feed: PodcastFeed, at?: number): void => {
    const item = itemOf(ep, feed);
    if (untrack(curId) === ep.id) {
      if (at != null) player.seek(at);
      void player.play();
      return;
    }
    // the queue loads the item (connectQueue, maybe after the event's batch): seek and play once it is in
    const off = player.on("item", () => { if (untrack(curId) !== ep.id) return; off(); if (at != null) player.seek(at); void player.play(); });
    batch(() => {
      let i = untrack(q.items).indexOf(item);
      if (i < 0) { q.add(item, untrack(q.index) < 0 ? "end" : "next"); i = untrack(q.items).indexOf(item); }
      q.goto(i);
    });
    queueMicrotask(() => { if (untrack(curId) !== ep.id) player.load(item); });
    props.onPlay?.(ep, feed);
  };
  const enqueue = (ep: PodcastEpisode, feed: PodcastFeed): void => {
    const item = itemOf(ep, feed);
    const i = untrack(q.items).indexOf(item);
    if (i >= 0 && i !== untrack(q.index)) q.remove(i);
    if (untrack(q.index) < 0) { q.add(item, "end"); return; }
    if (i !== untrack(q.index)) q.add(item, "next");
  };

  // ── navigation ──────────────────────────────────────────────────────────────────────────────────────────────────
  const ORDER = { shows: 0, queue: 0, show: 1, episode: 2 } as const;
  const view = signal<PodcastView>(props.view ?? { page: "shows" });
  const history: PodcastView[] = [];
  let moved = false;
  const go = (v: PodcastView, back = false): void => {
    if (!back) history.push(untrack(view));
    moved = true;
    view.set(v);
    props.onNavigate?.(v);
  };
  const goBack = (): void => {
    const prev = history.pop();
    const cur = untrack(view);
    go(prev ?? (cur.page === "episode" ? { page: "show", feed: cur.feed } : { page: "shows" }), true);
  };

  // ── the list of an open show: sort, filter, search ──────────────────────────────────────────────────────────────
  const sort = signal<PodcastSort>(props.sort ?? "newest");
  const filter = signal<PodcastFilter>(props.filter ?? "all");
  const query = signal("");
  effect(() => { view(); untrack(() => query.set("")); });

  // ── texts ───────────────────────────────────────────────────────────────────────────────────────────────────────
  const T = {
    region: () => L("region", () => t`Podcasts`), library: () => L("library", () => t`Library`), upNext: () => L("upNext", () => t`Up next`),
    back: () => L("back", () => t`Back`), noShows: () => L("noShows", () => t`No shows yet`), feedUrl: () => L("feedUrl", () => t`Feed address`),
    follow: () => L("follow", () => t`Follow`), unfollow: () => L("unfollow", () => t`Unfollow`), episodes: () => L("episodes", () => t`{0} episodes`),
    search: () => L("search", () => t`Search episodes`), newest: () => L("newest", () => t`Newest`), oldest: () => L("oldest", () => t`Oldest`),
    all: () => L("all", () => t`All`), unplayed: () => L("unplayed", () => t`Unplayed`), started: () => L("started", () => t`In progress`),
    isNew: () => L("isNew", () => t`New`), played: () => L("played", () => t`Played`), markPlayed: () => L("markPlayed", () => t`Mark as played`),
    markUnplayed: () => L("markUnplayed", () => t`Mark as unplayed`), play: () => L("play", () => t`Play`), resume: () => L("resume", () => t`Resume`),
    playNext: () => L("playNext", () => t`Play next`), notes: () => L("notes", () => t`Notes`), chapters: () => L("chapters", () => t`Chapters`),
    transcript: () => L("transcript", () => t`Transcript`), people: () => L("people", () => t`People`), support: () => L("support", () => t`Support the show`),
    highlights: () => L("highlights", () => t`Highlights`), loading: () => L("loading", () => t`Loading…`), error: () => L("error", () => t`The feed could not be loaded`),
    retry: () => L("retry", () => t`Retry`), noEpisodes: () => L("noEpisodes", () => t`No episodes match`), seekTo: () => L("seekTo", () => t`Go to {0}`),
    left: () => L("left", () => t`{0} left`), hours: () => L("hours", () => t`{0} h {1} min`), minutes: () => L("minutes", () => t`{0} min`),
    season: () => L("season", () => t`Season {0}`), episode: () => L("episode", () => t`Episode {0}`), queueEmpty: () => L("queueEmpty", () => t`Nothing up next`),
    trailer: () => L("trailer", () => t`Trailer`), bonus: () => L("bonus", () => t`Bonus`),
  };
  const long = (sec: number): string => { const m = Math.max(1, Math.round(sec / 60)); return m >= 60 ? fill(T.hours(), Math.floor(m / 60), m % 60) : fill(T.minutes(), m); };
  const date = (ms?: number): string => {
    if (!ms) return "";
    const d = new Date(ms), same = d.getFullYear() === new Date().getFullYear();
    try { return new Intl.DateTimeFormat(locale(), { day: "numeric", month: "short", ...(same ? {} : { year: "numeric" }) }).format(d); } catch { return d.toDateString(); }
  };
  const slot = (x: unknown, ...a: unknown[]): unknown => (typeof x === "function" ? (x as (...a: unknown[]) => unknown)(...a) : x);
  const downloadOf = (s: PodcastEpisodeState): unknown => (props.download == null ? null : h("span", { class: "m-pod-download" }, slot(props.download, s.item, s.episode)));

  // ── an episode row ──────────────────────────────────────────────────────────────────────────────────────────────
  const episodeRow = (s: PodcastEpisodeState): unknown => {
    if (props.row) return props.row(s);
    const ep = s.episode;
    const meta = (): string => {
      const parts = [date(ep.published)];
      const p = s.progress(), d = ep.duration ?? 0;
      if (d) parts.push(p > 0 && p < 1 ? fill(T.left(), long(d * (1 - p))) : long(d));
      if (ep.episodeType === "trailer") parts.push(T.trailer());
      else if (ep.episodeType === "bonus") parts.push(T.bonus());
      return parts.filter(Boolean).join(" · ");
    };
    return h("li", { class: () => cx("m-pod-ep", s.played() && "is-played", s.current() && "is-current") },
      h(ListRow, {
        class: "m-pod-ep-row", align: "start", overflow: "wrap", onClick: () => s.open(),
        lead: h(Picture, { src: ep.image ?? s.feed.image, alt: "", class: "m-pod-ep-art", width: 56, height: 56 }),
        title: ep.title, titleAs: "h3",
        sub: () => h("span", { class: "m-pod-ep-meta" }, meta()),
        trail: () => (s.isNew() ? h(Badge, { tone: "info", size: "xs", class: "m-pod-new" }, T.isNew()) : s.played() ? h("span", { class: "m-pod-played", title: T.played() }, h(Badge, { tone: "success", size: "xs", dot: true }, T.played())) : null),
      }),
      h("div", { class: "m-pod-ep-tools" },
        () => (s.current() ? h(PlayButton, { player, size: "sm", variant: "soft", motion: quiet() ? false : undefined }) : h(IconButton, { icon: playIcon, size: "sm", variant: "soft", shape: "round", label: () => `${s.progress() > 0 && !s.played() ? T.resume() : T.play()}: ${ep.title}`, onClick: () => s.play() })),
        h(IconButton, { icon: listOrdered, size: "sm", label: () => `${T.playNext()}: ${ep.title}`, onClick: () => enqueue(ep, s.feed) }),
        h(IconButton, { icon: check, size: "sm", pressed: s.played, label: () => (s.played() ? T.markUnplayed() : T.markPlayed()), onClick: () => setPlayed(ep.id, !untrack(s.played)) }),
        downloadOf(s)),
      () => { const p = s.progress(); return p > 0 && p < 1 ? h(Progress, { variant: "line", value: p * 100, size: "sm", decorative: true, class: "m-pod-ep-progress" }) : null; });
  };

  // ── pages ───────────────────────────────────────────────────────────────────────────────────────────────────────
  const heading = (text: MaybeFn<string>, tag = "h2"): Element => h(tag, { class: "m-pod-heading", tabindex: "-1" }, text) as Element;
  const loadingView = (e: Entry): unknown => e.state === "error"
    ? h(Empty, { size: "sm", title: T.error(), action: [h(Button, { size: "sm", onClick: () => e.url && fetchFeed(e.url) }, T.retry())] }, e.url)
    : h("div", { class: "m-pod-loading", role: "status" }, h(Spinner, { size: "sm", decorative: true }), T.loading());

  const showsPage = (): unknown => {
    const url = signal("");
    const adding = signal(false), failed = signal(false);
    const add = (): void => {
      const u = untrack(url).trim();
      if (!u) return;
      adding.set(true); failed.set(false);
      loader(u).then((f) => { batch(() => { adding.set(false); url.set(""); }); props.onSubscribe?.({ ...f, url: f.url ?? u }); }, () => batch(() => { adding.set(false); failed.set(true); }));
    };
    const showAdd = props.addFeed ?? !!props.onSubscribe;
    return h("div", { class: "m-pod-page m-pod-shows" },
      heading(T.library),
      showAdd ? h("form", { class: "m-pod-add", onSubmit: (e: Event) => { e.preventDefault(); add(); } },
        h(TextInput, { value: url, placeholder: "https://…/feed.xml", "aria-label": T.feedUrl(), type: "url", error: () => (failed() ? T.error() : null), class: "m-pod-add-input" }),
        h(Button, { type: "submit", variant: "primary", icon: plus, loading: adding }, T.follow())) : null,
      () => {
        const list = entries();
        if (!list.length) return h(Empty, { icon: headphones, title: T.noShows() });
        return h("ul", { class: "m-pod-grid", role: "list" }, list.map((e) => h("li", { class: "m-pod-show" },
          e.feed ? h(ListRow, {
            direction: "column", class: "m-pod-show-tile", overflow: "ellipsis", onClick: () => go({ page: "show", feed: e.key }),
            lead: h("span", { class: "m-pod-cover" }, h(Picture, { src: e.feed.image, alt: "", fit: "cover" }),
              () => { const n = e.feed!.episodes.filter((ep) => stateOf(ep, e.feed!).isNew()).length; return n ? h(Badge, { variant: "solid", tone: "primary", count: n, class: "m-pod-count", label: T.isNew() }) : null; }),
            title: e.feed.title, sub: e.feed.author ?? "",
          }) : loadingView(e))));
      });
  };

  const showPage = (key: string): unknown => () => {
    const e = feedOf(key);
    if (!e) return h(Empty, { size: "sm", title: T.error() });
    if (!e.feed) return loadingView(e);
    const feed = e.feed;
    const states = feed.episodes.map((ep) => stateOf(ep, feed));
    const shown = computed(() => {
      const f = filter(), qy = fold(query().trim());
      let list = states.filter((s) => f === "all" || (f === "unplayed" ? !s.played() && !s.progress() : s.progress() > 0 && !s.played()));
      if (qy) list = list.filter((s) => fold(`${s.episode.title} ${s.episode.summary ?? ""} ${s.episode.notes}`).includes(qy));
      const dir = sort() === "oldest" ? 1 : -1;
      return [...list].sort((a, b) => dir * ((a.episode.published ?? 0) - (b.episode.published ?? 0)));
    });
    return h("div", { class: "m-pod-page m-pod-show-page" },
      h("header", { class: "m-pod-hero" },
        h("span", { class: "m-pod-hero-art" }, h(Picture, { src: feed.image, alt: "", fit: "cover", loading: "eager" })),
        h("div", { class: "m-pod-hero-text" },
          heading(feed.title),
          feed.author ? h("p", { class: "m-pod-author" }, feed.author) : null,
          feed.categories.length ? h("div", { class: "m-pod-chips" }, feed.categories.slice(0, 4).map((c) => h(Chip, { size: "sm" }, c))) : null,
          h("div", { class: "m-pod-notes m-pod-desc" }, notesNodes(feed.description)),
          h("div", { class: "m-pod-actions" },
            states.length ? h(Button, { variant: "primary", icon: playIcon, onClick: () => { const s = shown()[0] ?? states[0]!; s.play(); } }, T.play()) : null,
            props.onUnsubscribe ? h(Button, { variant: "ghost", onClick: () => { props.onUnsubscribe?.(feed); goBack(); } }, T.unfollow()) : null,
            feed.funding.map((f) => h(Button, { variant: "ghost", icon: heart, href: f.url as ButtonHref, target: "_blank", rel: "noopener noreferrer" }, f.text || T.support()))))),
      h("div", { class: "m-pod-toolbar" },
        h("span", { class: "m-pod-count-text" }, () => fill(T.episodes(), shown().length)),
        props.search !== false ? h(SearchBox, { value: query, debounce: 0, size: "sm", placeholder: T.search(), label: T.search(), class: "m-pod-search" }) : null,
        props.filtering !== false ? h(Segmented, { value: filter, size: "sm" as const, "aria-label": T.all(), options: [{ value: "all", label: T.all() }, { value: "unplayed", label: T.unplayed() }, { value: "started", label: T.started() }] }) : null,
        props.sorting !== false ? h(Segmented, { value: sort, size: "sm" as const, "aria-label": T.newest(), options: [{ value: "newest", label: T.newest() }, { value: "oldest", label: T.oldest() }] }) : null),
      () => (shown().length ? h("ul", { class: "m-pod-eps", role: "list" }, shown().map(episodeRow)) : h(Empty, { size: "sm", title: T.noEpisodes() })));
  };

  const episodePage = (key: string, id: string): unknown => () => {
    const e = feedOf(key);
    if (!e?.feed) return e ? loadingView(e) : h(Empty, { size: "sm", title: T.error() });
    const feed = e.feed, ep = feed.episodes.find((x) => x.id === id);
    if (!ep) return h(Empty, { size: "sm", title: T.noEpisodes() });
    const s = stateOf(ep, feed);
    const seek = (sec: number): void => s.play(sec);
    const chapters = signal<Chapter[]>(ep.chapters ?? []);
    if (props.chapters !== false && !ep.chapters?.length && ep.chaptersUrl) void loadChapters(ep).then((c) => chapters.set(c));
    const hasTranscript = props.transcript !== false && !!pickTranscript(ep);
    const transcript = signal<CueTrack | null>(null);
    const time = computed(() => (s.current() ? player.time() : 0));
    const activeChapter = computed(() => { if (!s.current()) return -1; const tm = player.time(); let k = -1; chapters().forEach((c, i) => { if (c.start <= tm) k = i; }); return k; });
    const tab = signal("notes");
    const notesTab = (): unknown => h("div", { class: "m-pod-notes" },
      props.notes ? props.notes(s) : notesNodes(ep.notes, props.timestamps === false ? {} : { onSeek: seek, label: (c) => fill(T.seekTo(), c) }),
      ep.soundbites.length ? h("section", { class: "m-pod-sub" }, h("h3", null, T.highlights()),
        h("div", { class: "m-pod-chips" }, ep.soundbites.map((b) => h(Chip, { onClick: () => seek(b.start) }, `${formatTime(b.start)} · ${b.title ?? long(b.duration)}`)))) : null,
      ep.persons.length ? h("section", { class: "m-pod-sub" }, h("h3", null, T.people()),
        h("ul", { class: "m-pod-people", role: "list" }, ep.persons.map((p) => h("li", null, h(ListRow, {
          lead: h(Avatar, { name: p.name, src: p.img, size: "sm" }), title: p.name, sub: p.role ?? "", size: "sm",
          ...(p.href ? { href: p.href, target: "_blank", rel: "noopener noreferrer", trail: h("span", { class: "m-pod-ext", "aria-hidden": "true" }, icon(externalLink)) } : {}),
        }))))) : null,
      feed.funding.length ? h("section", { class: "m-pod-sub m-pod-actions" }, feed.funding.map((f) => h(Button, { variant: "ghost", icon: heart, href: f.url as ButtonHref, target: "_blank", rel: "noopener noreferrer" }, f.text || T.support()))) : null);
    const chaptersTab = (): unknown => h("ol", { class: "m-pod-chapters", role: "list" }, () => chapters().map((c, i) => h("li", null, h(ListRow, {
      class: "m-pod-chapter", active: () => activeChapter() === i, onClick: () => seek(c.start),
      lead: c.image ? h(Picture, { src: c.image, alt: "", width: 48, height: 48, class: "m-pod-chapter-art" }) : h("span", { class: "m-pod-chapter-n", "aria-hidden": "true" }, String(i + 1)),
      title: c.title || formatTime(c.start), trail: h("span", { class: "m-pod-chapter-time" }, formatTime(c.start)),
    }))));
    const transcriptTab = (): unknown => {
      if (!untrack(transcript)) void loadTranscript(ep, feed.language).then((tk) => transcript.set(tk ?? { cues: [] }));
      return h(TranscriptView, { track: transcript, time, onSeek: seek, lang: feed.language, motion: quiet() ? false : undefined, class: "m-pod-transcript" });
    };
    return h("div", { class: "m-pod-page m-pod-episode" },
      h("header", { class: "m-pod-hero m-pod-ep-hero" },
        h("span", { class: "m-pod-hero-art" }, h(Picture, { src: ep.image ?? feed.image, alt: "", fit: "cover", loading: "eager" })),
        h("div", { class: "m-pod-hero-text" },
          h(Button, { variant: "link", class: "m-pod-show-link", onClick: () => go({ page: "show", feed: key }) }, feed.title),
          heading(ep.title),
          h("p", { class: "m-pod-ep-meta" }, [date(ep.published), ep.duration ? long(ep.duration) : "", ep.season != null ? fill(T.season(), ep.seasonName ?? ep.season) : "", ep.episode != null ? fill(T.episode(), ep.episode) : ""].filter(Boolean).join(" · ")),
          h("div", { class: "m-pod-actions" },
            () => (s.current() ? h(PlayButton, { player, size: "lg", motion: quiet() ? false : undefined }) : h(Button, { variant: "primary", icon: playIcon, onClick: () => s.play() }, s.progress() > 0 && !s.played() ? T.resume() : T.play())),
            h(Button, { variant: "ghost", icon: listOrdered, onClick: () => enqueue(ep, feed) }, T.playNext()),
            h(IconButton, { icon: check, pressed: s.played, label: () => (s.played() ? T.markUnplayed() : T.markPlayed()), onClick: () => setPlayed(ep.id, !untrack(s.played)) }),
            downloadOf(s)),
          () => { const p = s.progress(); return p > 0 && p < 1 ? h(Progress, { variant: "line", value: p * 100, size: "sm", ariaLabel: () => fill(T.left(), long((ep.duration ?? 0) * (1 - s.progress()))) }) : null; })),
      h(Tabs, {
        value: tab, onChange: (id: string) => tab.set(id), label: ep.title, motion: quiet() ? "none" : undefined, class: "m-pod-tabs",
        tabs: [
          { id: "notes", label: T.notes(), content: notesTab },
          { id: "chapters", label: T.chapters(), badge: () => chapters().length || null, hidden: () => props.chapters === false || !chapters().length, content: chaptersTab },
          { id: "transcript", label: T.transcript(), hidden: !hasTranscript, content: transcriptTab },
        ],
      }));
  };

  const queuePage = (): unknown => h("div", { class: "m-pod-page m-pod-queue" },
    heading(T.upNext),
    () => (q.items().length ? h(Playlist, { queue: q, player, connect: false, motion: quiet() ? false : undefined }) : h(Empty, { size: "sm", icon: listOrdered, title: T.queueEmpty() })));

  // ── assemble ────────────────────────────────────────────────────────────────────────────────────────────────────
  const main = h("div", { class: "m-pod-main" }) as HTMLElement;
  let lastDepth = 0;
  const pageNode = computed(() => {
    const v = view();
    return untrack(() => v.page === "shows" ? showsPage() : v.page === "queue" ? queuePage() : v.page === "show" ? showPage(v.feed) : episodePage(v.feed, v.episode));
  });
  const holder = h("div", { class: "m-pod-stage" }, () => pageNode()) as HTMLElement;
  main.appendChild(holder);
  effect(() => {
    const v = view();
    pageNode();
    untrack(() => {
      const depth = ORDER[v.page];
      const dir: 1 | -1 = depth >= lastDepth ? 1 : -1;
      lastDepth = depth;
      if (!moved) return;
      queueMicrotask(() => {
        const anim = props.animations?.page;
        if (anim !== false && !quiet()) { if (anim) anim(holder, dir); else play(holder, [{ opacity: 0, transform: `translateX(${dir * 1.25}rem)` }, { opacity: 1, transform: "none" }], { duration: 260, easing: "out" }); }
        (holder.querySelector(".m-pod-heading") as HTMLElement | null)?.focus?.({ preventScroll: true });
      });
    });
  });

  const nav = (): unknown => {
    if (props.header === false) return null;
    if (props.header !== undefined) return slot(props.header, { view, go, back: goBack });
    const top = computed(() => (view().page === "queue" ? "queue" : "library"));
    return h("div", { class: "m-pod-bar" },
      () => (view().page === "show" || view().page === "episode" ? h(IconButton, { icon: chevronLeft, label: T.back(), class: "m-pod-back", onClick: goBack }) : null),
      h(Tabs, {
        panel: false, variant: "pill", label: T.region(), value: top, class: "m-pod-nav", motion: quiet() ? "none" : undefined,
        onChange: (id: string) => { if (id !== untrack(top) || untrack(view).page !== "shows") go(id === "queue" ? { page: "queue" } : { page: "shows" }); },
        tabs: [{ id: "library", label: T.library() }, { id: "queue", label: T.upNext(), badge: () => q.upNext().length || null }],
      }));
  };

  const mini = props.miniPlayer === false ? null : h("div", { class: "m-pod-mini", hidden: () => !player.item() },
    h(AudioPlayer, {
      variant: "mini", player, queue: q, motion: props.motion,
      download: props.download == null ? undefined : (it: MediaItem) => { const w = where.get(it.id ?? ""); return w ? slot(props.download, it, w.ep) : null; },
      ...(props.miniPlayer ?? {}),
    }));
  if (props.miniPlayer === false) void import("../../../av/index.ts").then((m) => runWithOwner(owner, () => m.connectQueue(player, q)));

  return h("section", { ...rest(props, OWN), class: () => cx("m-pod", val(props.class)), role: "region", "aria-label": T.region() },
    mediaEl, nav(), main, mini) as Element;
}

export type { PodcastFeed, PodcastEpisode } from "../../../av/podcast.ts";
