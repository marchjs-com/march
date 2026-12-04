// Inbox (march/composite): a messaging inbox for mail, direct messages or support. A virtualized list of threads
// (ListRow rows: Avatar / AvatarGroup, sender, subject, snippet or a live TypingIndicator, time, unread weight and dot,
// star, pin, coloured label Chips, attachment and mention marks), a SearchBox, views and labels with rolling counts
// (CountRoll) as a sidebar or a row of chips, multi-select with Checkbox (shift ranges, select all) and a bulk bar that
// slides in, swipe actions on touch, rows dragged onto a label, and a thread pane made of ChatThread + ChatComposer
// with quick-reply chips and optimistic sends. Two or three panes side by side; in a narrow box the thread slides over
// the list with a back button. Every change moves on the motion engine: rows that leave fade aside and the rest glide
// up (FLIP), new threads drop in at the top and flash, the read dot fades, the bulk bar and the panes slide.
import { signal, computed, effect, untrack, onCleanup, batch } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages, locale } from "../../../core/i18n.ts";
import { val, cx, setStyle, type MaybeFn, type ClassProp } from "../../../ui/util.ts";
import { isRtl, type Handler } from "../../../core/util.ts";
import { applyPipe } from "../../../core/pipes.ts";
import { matches } from "../../../ui/key-label.ts";
import { observeSize, owned } from "../../../ui/observe.ts";
import { live } from "../../../forms/util.ts";
import { ownIcon } from "../../../ui/parts.ts";
import { play, type PlayOptions, type Played } from "../../../motion/play.ts";
import { still, motionPreset, type MotionPresetName } from "../../../motion/engine/parts.ts";
import { measure, mutate } from "../../../motion/engine/clock.ts";
import { moveCursor } from "../../../behaviors/list-nav/index.ts";
import { swipeable, fling } from "../../../behaviors/swipe/index.ts";
import { draggable } from "../../../behaviors/drag/index.ts";
import { dragGhost, type DragGhost } from "../../../behaviors/drag/ghost.ts";
import { withColor, type ColorToken } from "../../../theme/colors.ts";
import type { IconProp } from "../../../icons/types.ts";
import { inbox as inboxIcon } from "../../../icons/glyphs/inbox.ts";
import { mail } from "../../../icons/glyphs/mail.ts";
import { star } from "../../../icons/glyphs/star.ts";
import { starFilled } from "../../../icons/glyphs/starFilled.ts";
import { pin as pinIcon } from "../../../icons/glyphs/pin.ts";
import { packageBox } from "../../../icons/glyphs/packageBox.ts";
import { clock } from "../../../icons/glyphs/clock.ts";
import { trash } from "../../../icons/glyphs/trash.ts";
import { tag } from "../../../icons/glyphs/tag.ts";
import { x as xIcon } from "../../../icons/glyphs/x.ts";
import { arrowLeft } from "../../../icons/glyphs/arrowLeft.ts";
import { info } from "../../../icons/glyphs/info.ts";
import { link } from "../../../icons/glyphs/link.ts";
import { search as searchGlyph } from "../../../icons/glyphs/search.ts";
import { ListRow } from "../../data/list-row/index.ts";
import { VirtualList, type VirtualListApi } from "../../data/virtual-list/index.ts";
import { Avatar } from "../../social/avatar/index.ts";
import { AvatarGroup } from "../../social/avatar-group/index.ts";
import { TypingIndicator } from "../../social/typing-indicator/index.ts";
import { CountRoll } from "../../social/count-roll/index.ts";
import { Chip } from "../../actions/chip/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { Menu, type MenuItem } from "../../actions/menu/index.ts";
import { Checkbox } from "../../forms/checkbox/index.ts";
import { SearchBox } from "../../forms/search-box/index.ts";
import { StatusDot } from "../../feedback/status-dot/index.ts";
import { Empty } from "../../feedback/empty/index.ts";
import { Skeleton } from "../../feedback/skeleton/index.ts";
import { ChatThread, type ChatMessage, type ChatThreadProps } from "../chat-thread/index.ts";
import { ChatComposer, type ChatComposerProps } from "../chat-composer/index.ts";
import tr from "./tr.ts";
import "./inbox.css";

messages("tr", tr);

export type { ChatMessage } from "../chat-thread/index.ts";

/** A person of a thread: a name, or a name with a picture and a colour. */
export interface InboxPerson { name: string; avatar?: string | undefined; color?: ColorToken | undefined }
/** One conversation of the inbox. */
export interface InboxThread {
  id: string;
  /** Who wrote: one person, or several (a group: AvatarGroup). */
  from: string | InboxPerson | readonly (string | InboxPerson)[];
  subject?: string | undefined;
  /** The last line (shown under the subject). */
  snippet?: string | undefined;
  /** Time of the last message. */
  time: Date | string | number;
  unread?: boolean | undefined;
  starred?: boolean | undefined;
  pinned?: boolean | undefined;
  /** Ids of its labels (see the `labels` prop). */
  labels?: readonly string[] | undefined;
  /** Number of attachments (a paper clip mark). */
  attachments?: number | undefined;
  /** You are mentioned (an @ mark). */
  mention?: boolean | undefined;
  /** Names typing in this thread now: the snippet becomes a TypingIndicator. */
  typing?: readonly string[] | undefined;
  /** Messages in the thread (a count next to the sender). */
  count?: number | undefined;
  /** The messages, oldest first (else `loadThread` fetches them). */
  messages?: readonly ChatMessage[] | undefined;
  /** Quick replies offered under the thread. */
  suggestions?: readonly string[] | undefined;
}
/** A label (folder, tag, queue). */
export interface InboxLabel { id: string; name: string; color?: ColorToken | undefined; icon?: IconProp }
/** The built-in views; a label id is a view too. */
export type InboxView = "all" | "unread" | "starred" | (string & {});
/** What a row, a key, a swipe or the bulk bar can do. */
export type InboxAction = "archive" | "read" | "unread" | "star" | "pin" | "label" | "snooze" | "delete";
/** The named animations of Inbox. */
export type InboxAnimationName = "leave" | "enter" | "move" | "flash" | "read" | "star" | "bulk" | "pane" | "swap" | "chips";
/** One animation: false (off), a preset name, timing overrides, or your own `(el, frames) => playback`. */
export type InboxMotion = false | MotionPresetName | { duration?: number | undefined; easing?: string | undefined; delay?: number | undefined; stagger?: number | undefined }
  | ((el: HTMLElement, frames: Keyframe[]) => { finished: Promise<unknown> } | void);
/** Keyboard commands and their default keys. */
export type InboxKey = "next" | "prev" | "open" | "select" | "selectAll" | "archive" | "reply" | "search" | "star" | "read" | "delete";

/** The texts Inbox writes itself; every one is optional (default: the built-in text, translated). */
export interface InboxTexts {
  list?: string; labels?: string; search?: string; all?: string; unread?: string; starred?: string; selectAll?: string;
  selectRow?: (from: string) => string; selected?: (n: number) => string;
  archive?: string; markRead?: string; markUnread?: string; star?: string; unstar?: string; pin?: string; unpin?: string;
  label?: string; snooze?: string; delete?: string; clear?: string; close?: string; back?: string; details?: string; reply?: string;
  pick?: string; loading?: string; attachment?: string; mention?: string; pinned?: string; suggestions?: string;
  later?: string; tomorrow?: string; nextWeek?: string; failed?: string;
  /** Empty list text for a view (and the search text). */
  empty?: (view: InboxView, query: string) => string;
  /** What the status line says after an action on `n` threads. */
  done?: (action: InboxAction, n: number) => string;
  /** The ghost of a drag. */
  drag?: (n: number) => string;
}
/** Own icons (an icon of march/icons, an emoji / short text, or a node). */
export type InboxIcons = Partial<Record<"archive" | "read" | "unread" | "star" | "starred" | "pin" | "label" | "snooze" | "delete" | "attachment" | "mention" | "back" | "details" | "all" | "clear", IconProp>>;

export interface InboxProps {
  /** The threads, newest first (pinned ones float to the top). @tr Konuşmalar, en yenisi önce (sabitlenenler en üste çıkar). */
  threads: MaybeFn<readonly InboxThread[]>;
  /** Labels: `{ id, name, color, icon }` each; threads list label ids. @tr Etiketler: her biri `{ id, name, color, icon }`; konuşmalar etiket kimliklerini listeler. */
  labels?: MaybeFn<readonly InboxLabel[] | undefined>;
  /** The built-in views shown before the labels (default all, unread, starred); false: none. @tr Etiketlerden önce gösterilen yerleşik görünümler (varsayılan all, unread, starred); false: hiçbiri. */
  views?: readonly ("all" | "unread" | "starred")[] | false | undefined;
  /** The view shown: "all", "unread", "starred" or a label id (controlled with `onViewChange`; default "all"). @tr Gösterilen görünüm: "all", "unread", "starred" ya da bir etiket kimliği (`onViewChange` ile denetimli; varsayılan "all"). */
  view?: MaybeFn<InboxView | undefined>;
  /** Called with the view picked in the sidebar or the chips. @tr Kenar çubuğunda ya da çiplerde seçilen görünümle çağrılır. */
  onViewChange?: Handler<[view: InboxView]> | undefined;
  /** The search text (controlled with `onSearch`). @tr Arama metni (`onSearch` ile denetimli). */
  query?: MaybeFn<string | undefined>;
  /** Called with the search text (debounced); the list filters itself by sender, subject and snippet. @tr Arama metniyle çağrılır (gecikmeli); liste kendini gönderen, konu ve özete göre süzer. */
  onSearch?: Handler<[q: string]> | undefined;
  /** Your own filter for the search: `(thread, q) => boolean`; `false`: the list is not filtered (the owner filters `threads`). @tr Arama için kendi süzgecin: `(thread, q) => boolean`; `false`: liste süzülmez (`threads`'i sahibi süzer). */
  filter?: ((thread: InboxThread, q: string) => boolean) | false | undefined;
  /** Id of the open thread (controlled with `onOpen`). @tr Açık konuşmanın kimliği (`onOpen` ile denetimli). */
  open?: MaybeFn<string | null | undefined>;
  /** Called with the thread opened (null: closed). @tr Açılan konuşmayla çağrılır (null: kapandı). */
  onOpen?: Handler<[thread: InboxThread | null]> | undefined;
  /** Opening an unread thread marks it read (calls `onRead`). Default true. @tr Okunmamış bir konuşmayı açmak onu okundu sayar (`onRead` çağrılır). Varsayılan true. */
  readOnOpen?: boolean | undefined;
  /** Archive; may return a promise (rejected: the rows come back). @tr Arşivle; promise döndürebilir (reddedilirse satırlar geri gelir). */
  onArchive?: ((ids: string[]) => unknown) | undefined;
  /** Delete; may return a promise. @tr Sil; promise döndürebilir. */
  onDelete?: ((ids: string[]) => unknown) | undefined;
  /** Mark read (`true`) or unread; may return a promise. @tr Okundu (`true`) ya da okunmadı say; promise döndürebilir. */
  onRead?: ((ids: string[], read: boolean) => unknown) | undefined;
  /** Star or unstar; may return a promise. @tr Yıldızla ya da yıldızı kaldır; promise döndürebilir. */
  onStar?: ((ids: string[], on: boolean) => unknown) | undefined;
  /** Pin or unpin; may return a promise. @tr Sabitle ya da sabitlemeyi kaldır; promise döndürebilir. */
  onPin?: ((ids: string[], on: boolean) => unknown) | undefined;
  /** Add (`true`) or remove a label; may return a promise. @tr Etiket ekle (`true`) ya da kaldır; promise döndürebilir. */
  onLabel?: ((ids: string[], label: string, on: boolean) => unknown) | undefined;
  /** Snooze until a time; may return a promise. @tr Bir zamana dek ertele; promise döndürebilir. */
  onSnooze?: ((ids: string[], until: Date) => unknown) | undefined;
  /** Send a reply: return a promise of the stored message (or nothing); rejected: the message shows "failed" with Retry. @tr Yanıt gönder: kaydedilen mesajın promise'ini (ya da hiçbir şey) döndür; reddedilirse mesaj "gönderilemedi" ve Yeniden dene ile görünür. */
  onReply?: ((thread: InboxThread, text: string) => unknown) | undefined;
  /** Fetch a thread's messages when it opens without `messages`. @tr `messages` olmadan açılan bir konuşmanın mesajlarını getirir. */
  loadThread?: ((thread: InboxThread) => readonly ChatMessage[] | Promise<readonly ChatMessage[]>) | undefined;
  /** Called near the end of the list (infinite scroll); a promise shows loading rows until it settles. @tr Listenin sonuna yaklaşınca çağrılır (sonsuz kaydırma); promise bitene dek yükleniyor satırları gösterir. */
  loadMore?: (() => unknown) | undefined;
  /** More threads can be loaded (default true while `loadMore` is given). @tr Daha fazla konuşma yüklenebilir (`loadMore` verilmişken varsayılan true). */
  hasMore?: MaybeFn<boolean | undefined>;
  /** Buttons of the bulk bar, in order (default archive, read, label, snooze, delete). @tr Toplu işlem çubuğunun düğmeleri, sırayla (varsayılan archive, read, label, snooze, delete). */
  actions?: readonly InboxAction[] | undefined;
  /** Buttons in the thread header (default archive, unread, star, delete). @tr Konuşma başlığındaki düğmeler (varsayılan archive, unread, star, delete). */
  threadActions?: readonly InboxAction[] | undefined;
  /** Multi-select with checkboxes, shift ranges and the bulk bar. Default true. @tr Onay kutularıyla çoklu seçim, shift ile aralık ve toplu işlem çubuğu. Varsayılan true. */
  selectable?: boolean | undefined;
  /** Touch swipe on a row: `{ start, end }` (swipe toward the inline start / end; default archive / read) or false. @tr Satırda dokunmatik kaydırma: `{ start, end }` (satır başına / sonuna doğru; varsayılan archive / read) ya da false. */
  swipe?: { start?: InboxAction | false | undefined; end?: InboxAction | false | undefined } | false | undefined;
  /** Drag rows (mouse) onto a label or "starred". Default true. @tr Satırları (fareyle) bir etikete ya da "yıldızlı"ya sürükle. Varsayılan true. */
  drag?: boolean | undefined;
  /** Labels and views: "auto" (default: a sidebar in a wide box, chips otherwise), "sidebar", "chips" or false. @tr Etiketler ve görünümler: "auto" (varsayılan: geniş kutuda kenar çubuğu, değilse çipler), "sidebar", "chips" ya da false. */
  labelsAs?: MaybeFn<"auto" | "sidebar" | "chips" | false | undefined>;
  /** "auto" (default: stacked below `stackBelow`), "split" (panes side by side) or "stack" (the thread slides over the list). @tr "auto" (varsayılan: `stackBelow` altında üst üste), "split" (bölmeler yan yana) ya da "stack" (konuşma listenin üstüne kayar). */
  layout?: MaybeFn<"auto" | "split" | "stack" | undefined>;
  /** Width (px) below which "auto" stacks the panes. Default 720. @tr "auto"nun bölmeleri üst üste koyduğu genişlik sınırı (px). Varsayılan 720. */
  stackBelow?: number | undefined;
  /** Width (px) from which "auto" shows the labels as a sidebar. Default 1000. @tr "auto"nun etiketleri kenar çubuğu olarak gösterdiği genişlik (px). Varsayılan 1000. */
  sidebarFrom?: number | undefined;
  /** The details pane of the open thread: `(thread) => content` (a third column in a wide box, a panel otherwise). @tr Açık konuşmanın ayrıntı bölmesi: `(thread) => content` (geniş kutuda üçüncü sütun, değilse panel). */
  details?: ((thread: InboxThread) => unknown) | undefined;
  /** Width (px) from which details is a column. Default 1180. @tr Ayrıntıların sütun olduğu genişlik (px). Varsayılan 1180. */
  detailsFrom?: number | undefined;
  /** Details shown at first. Default true. @tr Ayrıntılar başta açık. Varsayılan true. */
  detailsOpen?: boolean | undefined;
  /** Quick replies: `(thread) => texts` (default: the thread's `suggestions`), or false. @tr Hızlı yanıtlar: `(thread) => metinler` (varsayılan: konuşmanın `suggestions`'ı) ya da false. */
  suggestions?: ((thread: InboxThread) => readonly string[] | undefined) | false | undefined;
  /** The avatar of a row: false (none) or `(thread) => node`. Default: Avatar, AvatarGroup for several people. @tr Satırın avatarı: false (yok) ya da `(thread) => node`. Varsayılan: Avatar, birden çok kişide AvatarGroup. */
  avatar?: false | ((thread: InboxThread) => unknown) | undefined;
  /** Label chips in rows. Default true. @tr Satırlarda etiket çipleri. Varsayılan true. */
  chips?: boolean | undefined;
  /** The star button in rows. Default true. @tr Satırlardaki yıldız düğmesi. Varsayılan true. */
  star?: boolean | undefined;
  /** Extra content at the end of a row (under the time): `(thread) => node`. @tr Satırın sonunda ek içerik (saatin altında): `(thread) => node`. */
  trail?: ((thread: InboxThread) => unknown) | undefined;
  /** The search box: true (default), false. @tr Arama kutusu: true (varsayılan), false. */
  search?: boolean | undefined;
  /** The empty state of a view: `(view, query) => node` (default: an Empty with the view's text). @tr Bir görünümün boş durumu: `(view, query) => node` (varsayılan: görünümün metniyle bir Empty). */
  empty?: ((view: InboxView, query: string) => unknown) | undefined;
  /** Time in a row: `(date) => text` (default: the time today, "Yesterday", a short date). @tr Satırdaki zaman: `(date) => metin` (varsayılan: bugün saat, "Dün", kısa tarih). */
  timeFormat?: ((date: Date) => string) | undefined;
  /** Props for the ChatThread of the open thread (onReact, days, jump …). @tr Açık konuşmanın ChatThread'i için özellikler (onReact, days, jump …). */
  thread?: Partial<ChatThreadProps> | undefined;
  /** Props for the reply ChatComposer (attachments, onVoice …); false: no composer. @tr Yanıt ChatComposer'ı için özellikler (attachments, onVoice …); false: yazma alanı yok. */
  composer?: Partial<ChatComposerProps> | false | undefined;
  /** Who is typing where, from a PresenceManager: peers with `meta.typingIn` (a thread id) and `meta.name`. @tr Kim nerede yazıyor, bir PresenceManager'dan: `meta.typingIn` (konuşma kimliği) ve `meta.name` taşıyan eşler. */
  presence?: { peers(): readonly { id: string; state: string; meta?: Record<string, unknown> | undefined }[] } | undefined;
  /** Keys: `{ archive: "e", next: "j" … }` (a combo or false each), or false for none. @tr Tuşlar: `{ archive: "e", next: "j" … }` (her biri bir birleşim ya da false) ya da hiç tuş için false. */
  keys?: Partial<Record<InboxKey, string | false>> | false | undefined;
  /** Own texts. Defaults: the built-in texts (translated). @tr Kendi metinlerin. Varsayılan: yerleşik metinler (çevrilir). */
  texts?: MaybeFn<InboxTexts | undefined>;
  /** Own icons. @tr Kendi ikonların. */
  icons?: InboxIcons | undefined;
  /** Motion of every change. Default true; false: changes happen at once. @tr Her değişikliğin hareketi. Varsayılan true; false: değişiklikler anında olur. */
  motion?: MaybeFn<boolean | undefined>;
  /** Each animation on its own: `{ leave: "fade", enter: { duration: 600 }, bulk: false, pane: (el, frames) => … }`. @tr Her animasyon ayrı ayrı: `{ leave: "fade", enter: { duration: 600 }, bulk: false, pane: (el, frames) => … }`. */
  animations?: Partial<Record<InboxAnimationName, InboxMotion>> | undefined;
  /** Accessible name of the inbox (default "Inbox"). @tr Gelen kutusunun erişilebilir adı (varsayılan "Gelen kutusu"). */
  label?: MaybeFn<string | undefined>;
  /** Extra classes on the root. @tr Köke eklenen sınıflar. */
  class?: ClassProp;
}

type Patch = { unread?: boolean | undefined; starred?: boolean | undefined; pinned?: boolean | undefined; labels?: readonly string[] | undefined; gone?: boolean | undefined };
type Over = { base: InboxThread; patch: Patch };
type Sent = { m: ChatMessage; base: readonly ChatMessage[] | undefined; done: boolean };
type ViewItem = { id: InboxView; name: () => string; icon?: IconProp | undefined; color?: ColorToken | undefined; drop?: string | undefined };

const KEYS: Record<InboxKey, string> = { next: "j", prev: "k", open: "o", select: "x", selectAll: "mod+a", archive: "e", reply: "r", search: "/", star: "s", read: "u", delete: "#" };
const dayKey = (d: Date): string => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
const NONE: Played = { finished: Promise.resolve(), cancel() {}, finish() {} };
const isPromise = (x: unknown): x is Promise<unknown> => !!x && typeof (x as { then?: unknown }).then === "function";

/** The people of a thread as `{ name, avatar, color }`. */
function threadPeople(th: InboxThread): InboxPerson[] {
  const list = (Array.isArray(th.from) ? th.from : [th.from]) as readonly (string | InboxPerson)[];
  return list.map((p) => (typeof p === "string" ? { name: p } : p));
}
/** Time of a row: the time today, "Yesterday", a short date this year, else a date with the year. */
function inboxTime(v: Date | string | number, now = new Date()): string {
  const d = new Date(v), y = new Date(now);
  y.setDate(y.getDate() - 1);
  if (dayKey(d) === dayKey(now)) return applyPipe("time", d);
  if (dayKey(d) === dayKey(y)) return t`Yesterday`;
  return applyPipe("date", d, d.getFullYear() === now.getFullYear() ? { day: "numeric", month: "short" } : "short");
}

/** `<Inbox threads={$threads} labels={labels} onArchive={archive} onReply={(th, text) => api.reply(th.id, text)} loadMore={more} />` */
export function Inbox(props: InboxProps): Element {
  const T = (): InboxTexts => val(props.texts) ?? {};
  const I = props.icons ?? {};
  const moves = (): boolean => !still(props.motion);
  const keyOf = (k: InboxKey): string | null => { const ks = props.keys; if (ks === false) return null; const v = ks?.[k]; return v === false ? null : v ?? KEYS[k]; };
  const selectable = props.selectable !== false;

  // ---------------------------------------------------------------- state
  const view = signal<InboxView>(untrack(() => val(props.view)) ?? "all");
  effect(() => { const v = val(props.view); if (v !== undefined) untrack(() => view.set(v)); });
  const query = signal<string>(untrack(() => val(props.query)) ?? "");
  effect(() => { const q = val(props.query); if (q !== undefined) untrack(() => query.set(q)); });
  const opened = signal<string | null>(untrack(() => val(props.open)) ?? null);
  effect(() => { const o = val(props.open); if (o !== undefined) untrack(() => opened.set(o)); });
  const selected = signal<ReadonlySet<string>>(new Set());
  const cursor = signal<string | null>(null);
  const overlay = signal<ReadonlyMap<string, Over>>(new Map());
  const cache = signal<ReadonlyMap<string, readonly ChatMessage[]>>(new Map());
  const loadingThread = signal<ReadonlySet<string>>(new Set());
  const outbox = signal<ReadonlyMap<string, readonly Sent[]>>(new Map());
  const loadingMore = signal(false);
  const said = signal("");
  const width = signal(0);
  const detailsOn = signal(props.detailsOpen !== false);
  const over = signal<string | null>(null);
  let anchor: string | null = null, seq = 0;

  // the owner's threads with the optimistic changes on top; a change stands until the owner sends a new object for it
  const threads = computed((): InboxThread[] => {
    const loc = overlay(), out: InboxThread[] = [], pinned: InboxThread[] = [];
    for (const th of val(props.threads)) {
      const o = loc.get(th.id);
      const cur = o && o.base === th ? (o.patch.gone ? null : { ...th, ...o.patch }) : th;
      if (cur) (cur.pinned ? pinned : out).push(cur as InboxThread);
    }
    return pinned.length ? [...pinned, ...out] : out;
  });
  const byId = computed(() => new Map(threads().map((th) => [th.id, th])));
  const labelList = computed(() => val(props.labels) ?? []);
  const labelById = computed(() => new Map(labelList().map((l) => [l.id, l])));
  const typingOf = (th: InboxThread): readonly string[] => {
    const own = th.typing ?? [];
    const peers = props.presence?.peers().filter((p) => p.meta?.["typingIn"] === th.id).map((p) => String(p.meta?.["name"] ?? p.id)) ?? [];
    return peers.length ? [...own, ...peers] : own;
  };
  const inView = (th: InboxThread, v: InboxView): boolean => (v === "all" ? true : v === "unread" ? !!th.unread : v === "starred" ? !!th.starred : !!th.labels?.includes(v));
  const hit = (th: InboxThread, q: string): boolean => {
    if (!q || props.filter === false) return true;
    if (props.filter) return props.filter(th, q);
    const lq = q.toLocaleLowerCase(locale.peek());
    return [...threadPeople(th).map((p) => p.name), th.subject ?? "", th.snippet ?? ""].some((s) => s.toLocaleLowerCase(locale.peek()).includes(lq));
  };
  const shown = computed(() => { const v = view(), q = query().trim(); return threads().filter((th) => inView(th, v) && hit(th, q)); });
  const counts = computed(() => {
    const c = new Map<string, number>([["all", 0], ["unread", 0], ["starred", 0]]);
    for (const th of threads()) {
      if (th.unread) { c.set("all", (c.get("all") ?? 0) + 1); c.set("unread", (c.get("unread") ?? 0) + 1); }
      if (th.starred) c.set("starred", (c.get("starred") ?? 0) + 1);
      if (th.unread) for (const l of th.labels ?? []) c.set(l, (c.get(l) ?? 0) + 1);
    }
    return c;
  });

  // ---------------------------------------------------------------- motion
  /** Plays one named animation (or its replacement); its `finished` resolves when it ends (at once when off). */
  const fx = (name: InboxAnimationName, el: Element | null | undefined, frames: Keyframe[], o: PlayOptions = {}, exit = false, i = 0): Played => {
    if (!el || !moves()) return NONE;
    const spec = props.animations?.[name];
    if (spec === false) return NONE;
    if (typeof spec === "function") { const r = spec(el as HTMLElement, frames); return r ? { finished: r.finished.then(() => {}, () => {}), cancel() {}, finish() {} } : NONE; }
    let f = frames, opts: PlayOptions = { ...o };
    if (typeof spec === "string") { const [a, b] = motionPreset(spec); f = (exit ? [b, a] : [a, b]) as Keyframe[]; }
    else if (spec) {
      if (spec.duration != null) opts.duration = spec.duration;
      if (spec.easing != null) opts.easing = spec.easing;
      if (spec.delay != null || spec.stagger != null) opts.delay = (spec.delay ?? o.delay ?? 0) + (spec.stagger ?? 0) * i;
    }
    return play(el, f, opts);
  };
  const side = (el: Element | null | undefined): number => (isRtl(el) ? -1 : 1);

  // ---------------------------------------------------------------- the displayed rows (presence + FLIP)
  // rows that leave stay in place until their exit has played; new ones are marked to drop in
  const display = signal<readonly InboxThread[]>([]);
  const leaving = new Set<string>(), fresh = new Set<string>(), quiet = new Set<string>();
  const rowEls = new Map<string, HTMLElement>(), exits = new Map<string, Played>();
  const tops = new Map<string, number>();
  let listKey = "", first = true, listEl: HTMLElement | null = null, vapi: VirtualListApi | null = null;
  const itemOf = (id: string): HTMLElement | null => rowEls.get(id)?.querySelector<HTMLElement>(".m-inbox-item") ?? null;
  // FLIP: where every drawn row was before the list changes (read before the list redraws), then glide them
  const flipNext = (): void => {
    if (!moves() || props.animations?.move === false) return;
    measure(() => { tops.clear(); for (const [id, el] of rowEls) if (el.isConnected) tops.set(id, el.getBoundingClientRect().top); });
    mutate(() => {
      for (const [id, el] of rowEls) {
        const was = tops.get(id);
        if (was == null || fresh.has(id) || leaving.has(id) || !el.isConnected) continue;
        const d = was - el.getBoundingClientRect().top;
        if (Math.abs(d) > 1) fx("move", el, [{ transform: `translateY(${d}px)` }, { transform: "none" }], { duration: 320, easing: "expo", fill: "none" });
      }
      tops.clear();
    });
  };
  let pruneQueued = false;
  const finishLeave = (id: string): void => {
    if (!leaving.delete(id)) return;
    if (pruneQueued) return;
    pruneQueued = true;
    queueMicrotask(() => { pruneQueued = false; flipNext(); display.set(display.peek().filter((th) => !(leavingDone(th.id)))); });
  };
  const leavingDone = (id: string): boolean => !leaving.has(id) && !shownIds().has(id);
  const shownIds = computed(() => new Set(shown().map((th) => th.id)));
  const exitRows = (ids: readonly string[]): void => {
    for (const id of ids) {
      const el = rowEls.get(id);
      if (!el || quiet.delete(id)) { finishLeave(id); continue; }
      el.classList.add("is-leaving");
      const p = fx("leave", el, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: `translateX(${-28 * side(el)}px) scale(.97)` }], { duration: 240, easing: "in-out", fill: "forwards" }, true);
      exits.set(id, p);
      p.finished.then(() => { if (exits.get(id) === p) exits.delete(id); finishLeave(id); });
    }
  };
  effect(() => {
    const next = shown(), key = `${view()}\u0000${query().trim()}`;
    untrack(() => {
      const prev = display.peek();
      if (first || key !== listKey || !moves()) {
        const swap = !first && key !== listKey;
        first = false; listKey = key; leaving.clear(); fresh.clear(); quiet.clear();
        display.set(next);
        if (swap && listEl) fx("swap", listEl, [{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], { duration: 260, easing: "expo", fill: "none" });
        return;
      }
      const ids = new Set(next.map((th) => th.id)), before = new Set(prev.map((th) => th.id));
      for (const th of next) if (!before.has(th.id)) fresh.add(th.id);
      const out = [...next], gone: string[] = [];
      prev.forEach((th, i) => {
        if (ids.has(th.id)) { leaving.delete(th.id); return; }
        let at = 0;
        for (let j = i - 1; j >= 0; j--) { const k = out.findIndex((x) => x.id === (prev[j] as InboxThread).id); if (k >= 0) { at = k + 1; break; } }
        out.splice(at, 0, th);
        if (!leaving.has(th.id)) { leaving.add(th.id); gone.push(th.id); }
      });
      // a row that came back (a rollback) stops leaving
      for (const id of ids) { rowEls.get(id)?.classList.remove("is-leaving"); exits.get(id)?.cancel(); exits.delete(id); }
      flipNext();
      display.set(out);
      if (gone.length) mutate(() => exitRows(gone));
    });
  });
  const posOf = computed(() => new Map(display().map((th, i) => [th.id, i + 1])));

  // ---------------------------------------------------------------- actions (optimistic, rolled back on reject)
  const announce = (text: string): void => { said.set(""); queueMicrotask(() => said.set(text)); };
  const doneText = (a: InboxAction, n: number): string => T().done?.(a, n)
    ?? (a === "archive" ? t`Archived: ${n}` : a === "delete" ? t`Deleted: ${n}` : a === "snooze" ? t`Snoozed: ${n}` : t`Updated: ${n}`);
  const apply = (action: InboxAction, ids: readonly string[], patchOf: (th: InboxThread) => Patch, call: (() => unknown) | undefined): void => {
    const src = new Map(val(props.threads).map((th) => [th.id, th]));
    const before = overlay.peek(), next = new Map<string, Over>();
    // forget changes the owner has taken over (it sent a new object)
    for (const [id, o] of before) if (src.get(id) === o.base) next.set(id, o);
    const kept = new Map(next);
    const list = ids.filter((id) => src.has(id));
    for (const id of list) {
      const base = src.get(id) as InboxThread, cur = next.get(id), shownTh = byId().get(id) ?? base;
      next.set(id, { base, patch: { ...(cur?.patch ?? {}), ...patchOf(shownTh) } });
    }
    if (!list.length) return;
    const removes = action === "archive" || action === "delete" || action === "snooze";
    batch(() => {
      overlay.set(next);
      if (removes) {
        const sel = new Set(selected.peek()); let changed = false;
        for (const id of list) changed = sel.delete(id) || changed;
        if (changed) selected.set(sel);
        const o = opened.peek();
        if (o && list.includes(o)) moveOpenAfter(o, list);
      }
    });
    announce(doneText(action, list.length));
    let r: unknown;
    try { r = call?.(); } catch (e) { r = Promise.reject(e); }
    if (isPromise(r)) r.then(null, () => {
      const now = new Map(overlay.peek());
      for (const id of list) { const k = kept.get(id); if (k) now.set(id, k); else now.delete(id); }
      overlay.set(now);
      announce(T().failed ?? t`Something went wrong: the change was undone`);
    });
  };
  const archive = (ids: readonly string[]): void => apply("archive", ids, () => ({ gone: true }), props.onArchive && (() => props.onArchive?.([...ids])));
  const remove = (ids: readonly string[]): void => apply("delete", ids, () => ({ gone: true }), props.onDelete && (() => props.onDelete?.([...ids])));
  const snooze = (ids: readonly string[], until: Date): void => apply("snooze", ids, () => ({ gone: true }), props.onSnooze && (() => props.onSnooze?.([...ids], until)));
  const setRead = (ids: readonly string[], read: boolean): void => apply(read ? "read" : "unread", ids, () => ({ unread: !read }), props.onRead && (() => props.onRead?.([...ids], read)));
  const setStar = (ids: readonly string[], on: boolean): void => apply("star", ids, () => ({ starred: on }), props.onStar && (() => props.onStar?.([...ids], on)));
  const setPin = (ids: readonly string[], on: boolean): void => apply("pin", ids, () => ({ pinned: on }), props.onPin && (() => props.onPin?.([...ids], on)));
  const setLabel = (ids: readonly string[], label: string, on: boolean): void => apply("label", ids,
    (th) => ({ labels: on ? [...new Set([...(th.labels ?? []), label])] : (th.labels ?? []).filter((l) => l !== label) }), props.onLabel && (() => props.onLabel?.([...ids], label, on)));
  const when = (k: "later" | "tomorrow" | "week"): Date => {
    const d = new Date();
    if (k === "later") { d.setHours(d.getHours() + 3, 0, 0, 0); return d; }
    d.setDate(d.getDate() + (k === "tomorrow" ? 1 : ((8 - d.getDay()) % 7) || 7));
    d.setHours(8, 0, 0, 0);
    return d;
  };
  const run = (a: InboxAction, ids: readonly string[]): void => {
    if (!ids.length) return;
    const ths = ids.map((id) => byId().get(id)).filter((x): x is InboxThread => !!x);
    if (a === "archive") archive(ids);
    else if (a === "delete") remove(ids);
    else if (a === "snooze") snooze(ids, when("tomorrow"));
    else if (a === "read" || a === "unread") setRead(ids, a === "read" && ths.some((x) => x.unread));
    else if (a === "star") setStar(ids, !ths.every((x) => x.starred));
    else if (a === "pin") setPin(ids, !ths.every((x) => x.pinned));
  };

  // ---------------------------------------------------------------- open, selection, focus
  const mode = computed((): "split" | "stack" => { const l = val(props.layout) ?? "auto"; if (l !== "auto") return l; const w = width(); return w && w < (props.stackBelow ?? 720) ? "stack" : "split"; });
  const sideMode = computed((): "sidebar" | "chips" | "none" => {
    const s = val(props.labelsAs);
    if (s === false) return "none";
    if (s === "sidebar" || s === "chips") return s;
    return width() >= (props.sidebarFrom ?? 1000) && mode() === "split" ? "sidebar" : "chips";
  });
  const openThread = (id: string | null): void => {
    if (opened.peek() === id) return;
    opened.set(id);
    const th = id ? byId.peek().get(id) ?? null : null;
    props.onOpen?.(th);
    if (th?.unread && props.readOnOpen !== false) setRead([th.id], true);
  };
  const moveOpenAfter = (id: string, removed: readonly string[]): void => {
    if (mode.peek() === "stack") { openThread(null); return; }
    const list = display.peek(), i = list.findIndex((th) => th.id === id);
    const next = list.slice(i + 1).find((th) => !removed.includes(th.id) && !leaving.has(th.id)) ?? list.slice(0, Math.max(0, i)).reverse().find((th) => !removed.includes(th.id) && !leaving.has(th.id));
    openThread(next?.id ?? null);
  };
  const focusRow = (id: string): void => {
    cursor.set(id);
    const i = display.peek().findIndex((th) => th.id === id);
    if (i >= 0) vapi?.scrollToIndex(i);
    mutate(() => itemOf(id)?.focus({ preventScroll: true }));
  };
  const step = (key: string, from: string | null): string | null => {
    const list = display.peek().filter((th) => !leaving.has(th.id));
    if (!list.length) return null;
    const i = from ? list.findIndex((th) => th.id === from) : -1;
    const n = i < 0 ? 0 : moveCursor({ key, index: i, count: list.length, ctrl: true });
    return n == null ? null : (list[n] as InboxThread).id;
  };
  const toggleSel = (id: string, on: boolean): void => {
    const s = new Set(selected.peek());
    if (on) s.add(id); else s.delete(id);
    selected.set(s); anchor = id;
  };
  const selectRange = (to: string): void => {
    const list = display.peek(), a = list.findIndex((th) => th.id === anchor), b = list.findIndex((th) => th.id === to);
    if (a < 0 || b < 0) { toggleSel(to, !selected.peek().has(to)); return; }
    const s = new Set(selected.peek());
    for (let i = Math.min(a, b); i <= Math.max(a, b); i++) s.add((list[i] as InboxThread).id);
    selected.set(s);
  };
  const selectAll = (on: boolean): void => { selected.set(on ? new Set(shown.peek().map((th) => th.id)) : new Set()); };
  const targets = (id?: string | null): string[] => { const s = selected.peek(); return s.size ? [...s] : id ? [id] : cursor.peek() ? [cursor.peek() as string] : []; };
  // a new view or search starts with nothing selected
  effect(() => { view(); query(); untrack(() => { if (selected.peek().size) selected.set(new Set()); }); });

  // ---------------------------------------------------------------- parts
  const labelChip = (id: string): unknown => {
    const l = labelById().get(id);
    if (!l) return null;
    return withColor(h(Chip, { size: "sm", tone: "primary", icon: l.icon, class: "m-inbox-chip" }, l.name), l.color ?? "primary");
  };
  const avatarOf = (th: () => InboxThread): unknown => {
    if (props.avatar === false) return null;
    if (props.avatar) { const own = props.avatar; return () => own(th()); }
    return () => {
      const ps = threadPeople(th());
      return ps.length > 1
        ? h(AvatarGroup, { names: ps.map((p) => ({ name: p.name, src: p.avatar, color: p.color })), max: 2, size: "sm", class: "m-inbox-avatars" })
        : h(Avatar, { name: ps[0]?.name ?? "", src: ps[0]?.avatar, color: ps[0]?.color, size: "md", decorative: true, class: "m-inbox-avatar" });
    };
  };
  const timeOf = (v: Date | string | number): string => (props.timeFormat ? props.timeFormat(new Date(v)) : inboxTime(v));

  /** One row: the swipe surface and the ListRow article on it. */
  const row = (item: () => InboxThread): unknown => {
    const id = untrack(item).id;
    const isSel = (): boolean => selected().has(id);
    const typingNow = computed(() => typingOf(item()).length > 0);
    const from = (): string => threadPeople(item()).map((p) => p.name).join(", ");
    let dot: HTMLElement | null = null, flash: HTMLElement | null = null, starEl: HTMLElement | null = null, item$: HTMLElement | null = null;
    const summary = (): string => {
      const th = item();
      return [th.unread ? T().unread ?? t`Unread` : "", from(), th.subject ?? "", th.snippet ?? "", timeOf(th.time)].filter(Boolean).join(". ");
    };
    const swipeSet = props.swipe === false ? null : { start: props.swipe?.start ?? "archive", end: props.swipe?.end ?? "read" };
    const wrap = h("div", { class: "m-inbox-row", "data-id": id },
      swipeSet ? h("div", { class: "m-inbox-swipe", "aria-hidden": "true" },
        h("span", { class: "m-inbox-swipe-start" }, swipeIcon(swipeSet.end)),
        h("span", { class: "m-inbox-swipe-end" }, swipeIcon(swipeSet.start))) : null,
      h(ListRow, {
        as: "article", align: "start", overflow: "ellipsis",
        class: () => cx("m-inbox-item", item().unread && "is-unread", isSel() && "is-selected", opened() === id && "is-open", item().pinned && "is-pinned"),
        ref: (x: HTMLElement) => { item$ = x; },
        tabindex: () => (cursor() === id || (!cursor() && display()[0]?.id === id) ? "0" : "-1"),
        "aria-label": summary, "aria-posinset": () => String(posOf().get(id) ?? 0), "aria-setsize": () => (val(props.hasMore) ?? !!props.loadMore ? "-1" : String(display().length)),
        "aria-current": () => (opened() === id ? "true" : null),
        active: () => opened() === id,
        onFocusIn: () => cursor.set(id),
        onClick: (e: MouseEvent) => {
          if ((e.target as Element).closest?.(".m-inbox-check, .m-inbox-star")) return;
          if (selectable && e.shiftKey && anchor) { e.preventDefault(); selectRange(id); return; }
          if (selectable && (e.ctrlKey || e.metaKey)) { toggleSel(id, !isSel()); return; }
          cursor.set(id); openThread(id);
        },
        lead: h("span", { class: "m-inbox-lead" },
          h("span", { class: "m-inbox-flash", "aria-hidden": "true", ref: (x: HTMLElement) => { flash = x; } }),
          avatarOf(item),
          selectable ? h(Checkbox, {
            class: "m-inbox-check", tabIndex: -1, value: live(isSel), "aria-label": live(() => T().selectRow?.(from()) ?? t`Select conversation from ${from()}`),
            onChange: (on: boolean) => toggleSel(id, on),
            onClick: (e: MouseEvent) => { if (e.shiftKey && anchor) { e.preventDefault(); selectRange(id); } },
          }) : null),
        title: h("span", { class: "m-inbox-top" },
          h("span", { class: "m-inbox-from" }, from),
          () => ((item().count ?? 0) > 1 ? h("span", { class: "m-inbox-count" }, String(item().count)) : null),
          () => (item().pinned ? h("span", { class: "m-inbox-pin", role: "img", "aria-label": T().pinned ?? t`Pinned` }, ownIcon(I.pin, pinIcon, null)) : null)),
        sub: h("span", { class: "m-inbox-body" },
          () => (item().subject ? h("span", { class: "m-inbox-subject" }, () => item().subject ?? "") : null),
          () => (typingNow() ? h(TypingIndicator, { names: () => typingOf(item()), variant: "inline", class: "m-inbox-typing" }) : h("span", { class: "m-inbox-snippet" }, () => item().snippet ?? "")),
          () => {
            const th = item(), labs = props.chips === false ? [] : th.labels ?? [];
            if (!labs.length && !th.attachments && !th.mention) return null;
            return h("span", { class: "m-inbox-meta" },
              th.mention ? h("span", { class: "m-inbox-mark is-mention", role: "img", "aria-label": T().mention ?? t`Mentions you` }, (I.mention === undefined ? "@" : ownIcon(I.mention, info, null))) : null,
              th.attachments ? h("span", { class: "m-inbox-mark is-file", role: "img", "aria-label": T().attachment ?? t`Has attachments` }, ownIcon(I.attachment, link, null), th.attachments > 1 ? h("span", null, String(th.attachments)) : null) : null,
              labs.map(labelChip));
          }),
        trail: h("span", { class: "m-inbox-trail" },
          h("time", { class: "m-inbox-time", dateTime: () => new Date(item().time).toISOString() }, () => timeOf(item().time)),
          h("span", { class: "m-inbox-marks" },
            h(StatusDot, { class: "m-inbox-dot", tone: "primary", size: "sm", ref: (x: HTMLElement) => { dot = x; } }),
            props.star === false ? null : h(IconButton, {
              class: () => cx("m-inbox-star", item().starred && "is-on"), size: "xs", tabindex: "-1", title: false, pressed: () => !!item().starred,
              ref: (x: HTMLElement) => { starEl = x; },
              label: () => (item().starred ? T().unstar ?? t`Remove star` : T().star ?? t`Star`),
              icon: () => (item().starred ? ownIcon(I.starred, starFilled, null) : ownIcon(I.star, star, null)),
              onClick: (e: MouseEvent) => { e.stopPropagation(); setStar([id], !item().starred); },
            })),
          props.trail ? () => props.trail?.(item()) : null),
      })) as HTMLElement;
    rowEls.set(id, wrap);
    onCleanup(() => { if (rowEls.get(id) === wrap) rowEls.delete(id); });
    // read state fades: the dot pops in or out, the tint follows (CSS)
    let wasUnread = !!untrack(item).unread, wasStar = !!untrack(item).starred, wasTime = new Date(untrack(item).time).getTime();
    effect(() => {
      const th = item(), u = !!th.unread, s = !!th.starred, tm = new Date(th.time).getTime();
      untrack(() => {
        if (u !== wasUnread) fx("read", dot, u ? [{ opacity: 0, transform: "scale(0)" }, { opacity: 1, transform: "scale(1)" }] : [{ opacity: 1, transform: "scale(1.3)" }, { opacity: 0, transform: "scale(0)" }], { duration: 320, easing: u ? "back" : "in-out", fill: "none" }, !u);
        if (s !== wasStar && s) fx("star", starEl, [{ transform: "scale(.6) rotate(-40deg)" }, { transform: "scale(1.25) rotate(8deg)", offset: 0.6 }, { transform: "scale(1) rotate(0)" }], { duration: 420, easing: "out", fill: "none" });
        if (tm > wasTime) fx("flash", flash, [{ opacity: 0.9 }, { opacity: 0 }], { duration: 1400, easing: "out", fill: "none" });
        wasUnread = u; wasStar = s; wasTime = tm;
      });
    });
    // new threads drop in at the top and flash
    if (fresh.delete(id)) queueMicrotask(() => {
      fx("enter", wrap, [{ opacity: 0, transform: "translateY(-18px) scale(.98)" }, { opacity: 1, transform: "none" }], { duration: 420, easing: "expo", fill: "backwards" });
      fx("flash", flash, [{ opacity: 1 }, { opacity: 0 }], { duration: 1600, easing: "out", fill: "none", delay: 120 });
    });
    // touch swipe: the row follows the finger over its action; far enough (or flung) runs it
    if (swipeSet) {
      let dx = 0, wide = 0;
      owned(swipeable(wrap, {
        axis: "x", ignore: "button, a, input, label",
        onPress: (e) => e.pointerType !== "mouse" && !leaving.has(id),
        onStart: () => { wide = wrap.getBoundingClientRect().width || 320; },
        onMove: (p) => {
          const toEnd = p.di > 0, act = toEnd ? swipeSet.end : swipeSet.start;
          dx = act ? p.dx : p.dx * 0.15;
          setStyle(item$, { transform: `translateX(${dx}px)` });
          wrap.classList.toggle("is-swiping-end", toEnd); wrap.classList.toggle("is-swiping-start", !toEnd);
          wrap.classList.toggle("is-armed", !!act && Math.abs(dx) > wide * 0.35);
        },
        onEnd: (p, cancelled) => {
          const toEnd = p.di > 0, act = toEnd ? swipeSet.end : swipeSet.start, from = dx;
          const fired = !cancelled && !!act && Math.abs(fling(dx, p.vx)) > wide * 0.35;
          wrap.classList.remove("is-armed", "is-swiping-end", "is-swiping-start");
          setStyle(item$, { transform: null }); dx = 0;
          const removes = act === "archive" || act === "delete" || act === "snooze";
          if (fired && removes) {
            quiet.add(id);
            fx("leave", item$, [{ transform: `translateX(${from}px)` }, { transform: `translateX(${Math.sign(from || 1) * wide}px)`, opacity: 0 }], { duration: 200, easing: "out", fill: "forwards" }).finished.then(() => run(act, [id]));
            return;
          }
          fx("move", item$, [{ transform: `translateX(${from}px)` }, { transform: "none" }], { duration: 300, easing: "back", fill: "none" });
          if (fired && act) run(act, [id]);
        },
      }));
    }
    return wrap;
  };
  function swipeIcon(a: InboxAction | false): unknown {
    if (!a) return null;
    return ownIcon(I[a], a === "archive" ? packageBox : a === "delete" ? trash : a === "snooze" ? clock : a === "star" ? starFilled : a === "pin" ? pinIcon : a === "label" ? tag : mail, null);
  }

  // views and labels: sidebar rows or chips, each a drop target, each with a rolling count
  const views = computed((): ViewItem[] => {
    const built = props.views === false ? [] : props.views ?? ["all", "unread", "starred"];
    return [
      ...built.map((v): ViewItem => ({
        id: v, icon: v === "all" ? ownIcon(I.all, inboxIcon, null) : v === "unread" ? ownIcon(I.unread, mail, null) : ownIcon(I.starred, starFilled, null),
        name: () => (v === "all" ? T().all ?? t`Inbox` : v === "unread" ? T().unread ?? t`Unread` : T().starred ?? t`Starred`),
        ...(v === "starred" ? { drop: "starred" } : {}),
      })),
      ...labelList().map((l): ViewItem => ({ id: l.id, name: () => l.name, icon: l.icon, color: l.color ?? "primary", drop: `label:${l.id}` })),
    ];
  });
  const setView = (v: InboxView): void => { if (view.peek() === v) return; view.set(v); props.onViewChange?.(v); };
  const count = (id: string): unknown => h(CountRoll, { value: () => counts().get(id) ?? 0, hideZero: true, class: "m-inbox-n" });
  const sidebar = (): unknown => h("nav", { class: "m-inbox-side", "aria-label": () => T().labels ?? t`Labels` },
    () => views().map((v) => h(ListRow, {
      class: () => cx("m-inbox-view", over() === v.drop && v.drop && "is-over"), size: "sm", indicator: true,
      "data-drop": v.drop ?? null, active: () => view() === v.id, "aria-current": () => (view() === v.id ? "true" : null),
      lead: v.icon != null && !v.color ? v.icon : withColor(h(StatusDot, { tone: "primary", size: "md", class: "m-inbox-swatch" }), v.color),
      title: v.name, trail: count(v.id), onClick: () => setView(v.id),
    })));
  const chipsRow = (): unknown => h("div", { class: "m-inbox-chips", role: "group", "aria-label": () => T().labels ?? t`Labels` },
    () => views().map((v) => withColor(h("span", { class: () => cx("m-inbox-chipwrap", over() === v.drop && v.drop && "is-over"), "data-drop": v.drop ?? null },
      h(Chip, { size: "sm", tone: "primary", selected: () => view() === v.id, selectedIcon: false, icon: v.icon, onClick: () => setView(v.id) }, v.name, count(v.id))), v.color)));

  // the bulk bar: slides in when something is selected, out when nothing is
  let bar: HTMLElement | null = null, barAnim: Played = NONE;
  const anySel = computed(() => selected().size > 0);
  const barShown = signal(false);
  effect(() => {
    const on = anySel();
    untrack(() => {
      barAnim.cancel();
      if (on) {
        const again = barShown.peek();
        barShown.set(true);
        if (!again) queueMicrotask(() => { barAnim = fx("bulk", bar, [{ opacity: 0, transform: "translateY(-100%)" }, { opacity: 1, transform: "none" }], { duration: 300, easing: "expo", fill: "backwards" }); });
      } else if (barShown.peek()) {
        const p = barAnim = fx("bulk", bar, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(-60%)" }], { duration: 180, easing: "in-out", fill: "forwards" }, true);
        p.finished.then(() => { if (!anySel.peek() && barAnim === p) barShown.set(false); });
      }
    });
  });
  const allOn = (): boolean => { const n = shown().length; return n > 0 && selected().size >= n && shown().every((th) => selected().has(th.id)); };
  const actionButton = (a: InboxAction, ids: () => string[], size: "sm" | "md" = "md"): unknown => {
    if (a === "label") {
      if (!labelList().length) return null;
      return h(Menu, {
        icon: ownIcon(I.label, tag, null), label: () => T().label ?? t`Label`, variant: "ghost", size: "sm", class: "m-inbox-act",
        items: () => labelList().map((l): MenuItem => {
          const all = (): boolean => { const list = ids().map((id) => byId().get(id)); return list.length > 0 && list.every((th) => th?.labels?.includes(l.id)); };
          return { label: l.name, icon: l.icon, checked: all, onSelect: () => setLabel(ids(), l.id, !all()) };
        }),
      });
    }
    if (a === "snooze") return h(Menu, {
      icon: ownIcon(I.snooze, clock, null), label: () => T().snooze ?? t`Snooze`, variant: "ghost", size: "sm", class: "m-inbox-act",
      items: () => [
        { label: T().later ?? t`Later today`, onSelect: () => snooze(ids(), when("later")) },
        { label: T().tomorrow ?? t`Tomorrow`, onSelect: () => snooze(ids(), when("tomorrow")) },
        { label: T().nextWeek ?? t`Next week`, onSelect: () => snooze(ids(), when("week")) },
      ],
    });
    const ths = (): InboxThread[] => ids().map((id) => byId().get(id)).filter((x): x is InboxThread => !!x);
    const anyUnread = (): boolean => ths().some((th) => th.unread);
    const labelOf = (): string => {
      if (a === "archive") return labelKey(T().archive ?? t`Archive`, "archive");
      if (a === "delete") return labelKey(T().delete ?? t`Delete`, "delete");
      if (a === "read" || a === "unread") return labelKey(anyUnread() && a === "read" ? T().markRead ?? t`Mark as read` : T().markUnread ?? t`Mark as unread`, "read");
      if (a === "star") return labelKey(ths().every((th) => th.starred) ? T().unstar ?? t`Remove star` : T().star ?? t`Star`, "star");
      return ths().every((th) => th.pinned) ? T().unpin ?? t`Unpin` : T().pin ?? t`Pin`;
    };
    const iconOf = (): unknown => (a === "archive" ? ownIcon(I.archive, packageBox, null) : a === "delete" ? ownIcon(I.delete, trash, null)
      : a === "read" || a === "unread" ? (anyUnread() && a === "read" ? ownIcon(I.read, mail, null) : ownIcon(I.unread, mail, null))
      : a === "star" ? (ths().every((th) => th.starred) ? ownIcon(I.starred, starFilled, null) : ownIcon(I.star, star, null)) : ownIcon(I.pin, pinIcon, null));
    return h(IconButton, {
      class: cx("m-inbox-act", `is-${a}`), size, label: labelOf, icon: iconOf, variant: a === "delete" ? "danger" : undefined,
      pressed: a === "star" ? () => ths().length > 0 && ths().every((th) => th.starred) : a === "pin" ? () => ths().length > 0 && ths().every((th) => th.pinned) : undefined,
      onClick: () => {
        const list = ids();
        if (a === "read" || a === "unread") setRead(list, a === "read" ? anyUnread() : false);
        else run(a, list);
      },
    });
  };
  const labelKey = (label: string, k: InboxKey): string => { const c = keyOf(k); return c ? `${label} (${c.toUpperCase()})` : label; };
  const bulkBar = (): unknown => h("div", { class: "m-inbox-bulk", role: "toolbar", "aria-label": () => T().selected?.(selected().size) ?? t`${selected().size} selected`, ref: (x: HTMLElement) => { bar = x; } },
    h(Checkbox, {
      class: "m-inbox-all", value: live(allOn), indeterminate: live(() => !allOn() && selected().size > 0),
      "aria-label": live(() => T().selectAll ?? t`Select all`), onChange: (on: boolean) => selectAll(on),
    }),
    h("span", { class: "m-inbox-picked", "aria-hidden": "true" }, () => (T().selected ? T().selected?.(selected().size)
      : [h(CountRoll, { value: () => selected().size, format: "full" }), h("span", { class: "m-inbox-picked-text" }, t`selected`)])),
    h("span", { class: "m-inbox-acts" }, (props.actions ?? ["archive", "read", "label", "snooze", "delete"]).map((a) => actionButton(a, () => [...selected()]))),
    h(IconButton, { class: "m-inbox-clear", size: "md", label: () => T().clear ?? t`Clear selection`, icon: ownIcon(I.clear, xIcon, null), onClick: () => selected.set(new Set()) }));

  // the list pane: search, views as chips, the virtual list, empty states, loading rows
  let searchEl: HTMLInputElement | null = null;
  const emptyOf = (): unknown => {
    const v = view(), q = query().trim();
    if (props.empty) return props.empty(v, q);
    const text = T().empty?.(v, q) ?? (q ? t`No results for “${q}”` : v === "all" ? t`Inbox zero: all caught up` : v === "unread" ? t`No unread conversations` : v === "starred" ? t`No starred conversations` : t`Nothing with this label`);
    return h(Empty, { size: "sm", icon: q ? searchGlyph : v === "starred" ? star : v === "unread" ? mail : inboxIcon, title: text, class: "m-inbox-empty" });
  };
  const more = (): void => {
    if (!props.loadMore || loadingMore.peek() || val(props.hasMore) === false) return;
    const r = props.loadMore();
    if (isPromise(r)) { loadingMore.set(true); r.then(() => loadingMore.set(false), () => loadingMore.set(false)); }
  };
  const listPane = h("section", { class: "m-inbox-listpane", "aria-label": () => T().list ?? t`Conversations` },
    h("div", { class: "m-inbox-head" },
      selectable ? h(Checkbox, {
        class: "m-inbox-all", value: live(allOn), indeterminate: live(() => !allOn() && selected().size > 0),
        "aria-label": live(() => T().selectAll ?? t`Select all`), onChange: (on: boolean) => selectAll(on),
      }) : null,
      props.search === false ? null : h(SearchBox, {
        class: "m-inbox-search", size: "sm", value: query, debounce: 200, placeholder: () => T().search ?? t`Search mail`,
        shortcutHint: keyOf("search") ?? false,
        inputRef: (x: HTMLInputElement) => { searchEl = x; },
        onSearch: (q: string) => props.onSearch?.(q),
      }),
      () => (barShown() ? bulkBar() : null)),
    () => (sideMode() === "chips" ? chipsRow() : null),
    h("div", { class: "m-inbox-listwrap" },
      h(VirtualList<InboxThread>, {
        items: display, key: (th) => th.id, estimate: 92, role: "feed", class: "m-inbox-list",
        label: () => T().list ?? t`Conversations`, render: (it) => row(it), onEndReached: more,
        api: (a: VirtualListApi) => { vapi = a; },
        footer: h("div", { class: "m-inbox-more", "aria-busy": () => String(loadingMore()) }, () => (loadingMore() ? [0, 1].map(() => h(Skeleton, { lines: 2, class: "m-inbox-skel", label: T().loading ?? t`Loading` })) : null)),
      }),
      () => (display().length ? null : (() => { const el = emptyOf() as Element; queueMicrotask(() => fx("swap", el, [{ opacity: 0, transform: "scale(.96)" }, { opacity: 1, transform: "none" }], { duration: 300, easing: "expo", fill: "backwards" })); return el; })()))) as HTMLElement;
  listEl = listPane.querySelector<HTMLElement>(".m-inbox-list");

  // ---------------------------------------------------------------- the thread pane
  const merged = (th: InboxThread): readonly ChatMessage[] => {
    const base = th.messages ?? cache().get(th.id), mine = outbox().get(th.id) ?? [];
    if (!mine.length) return base ?? [];
    const have = new Set((base ?? []).map((m) => m.id));
    return [...(base ?? []), ...mine.filter((s) => !have.has(s.m.id) && (!s.done || s.base === base)).map((s) => s.m)];
  };
  const patchSent = (tid: string, mid: string, fn: (s: Sent) => Sent | null): void => {
    const all = new Map(outbox.peek()), list = (all.get(tid) ?? []).map((s) => (s.m.id === mid ? fn(s) : s)).filter((s): s is Sent => !!s);
    all.set(tid, list); outbox.set(all);
  };
  const send = (th: InboxThread, text: string): void => {
    const body = text.trim();
    if (!body) return;
    const m: ChatMessage = { id: `m-inbox-${++seq}`, mine: true, text: body, time: new Date(), status: "sending" };
    const all = new Map(outbox.peek());
    all.set(th.id, [...(all.get(th.id) ?? []), { m, base: th.messages ?? cache.peek().get(th.id), done: false }]);
    outbox.set(all);
    let r: unknown;
    try { r = props.onReply?.(th, body); } catch (e) { r = Promise.reject(e); }
    Promise.resolve(r).then(
      (res) => patchSent(th.id, m.id, (s) => ({ ...s, done: true, m: res && typeof res === "object" && "id" in res ? { ...(res as ChatMessage), mine: true } : { ...s.m, status: "sent" } })),
      () => patchSent(th.id, m.id, (s) => ({ ...s, m: { ...s.m, status: "failed" } })));
  };
  const suggestionsOf = (th: InboxThread): readonly string[] => (props.suggestions === false ? [] : (props.suggestions ? props.suggestions(th) : th.suggestions) ?? []);
  const wide = computed(() => width() >= (props.detailsFrom ?? 1180) && mode() === "split");
  let paneEl: HTMLElement | null = null, paneAnim: Played = NONE;
  const threadView = (id: string): Element => {
    let last = byId.peek().get(id) as InboxThread;
    const th = (): InboxThread => { const x = byId().get(id); if (x) last = x; return last; };
    if (!th()) return h("div");
    const tid = th().id;
    if (!th().messages && !cache.peek().has(tid) && props.loadThread) {
      loadingThread.set(new Set([...loadingThread.peek(), tid]));
      const stop = (): void => { const s = new Set(loadingThread.peek()); s.delete(tid); loadingThread.set(s); };
      Promise.resolve(props.loadThread(th())).then((list) => { cache.set(new Map([...cache.peek(), [tid, list]])); stop(); }, stop);
    }
    const people = (): InboxPerson[] => threadPeople(th());
    return h("section", { class: "m-inbox-thread", "aria-label": () => th().subject ?? people().map((p) => p.name).join(", ") },
      h("header", { class: "m-inbox-thead" },
        () => (mode() === "stack" ? h(IconButton, { class: "m-inbox-back", label: () => T().back ?? t`Back`, icon: ownIcon(I.back, arrowLeft, null), onClick: () => { const o = opened.peek(); openThread(null); if (o) focusRow(o); } }) : null),
        h(AvatarGroup, { names: () => people().map((p) => ({ name: p.name, src: p.avatar, color: p.color })), max: 3, size: "sm", class: "m-inbox-tpeople" }),
        h("div", { class: "m-inbox-ttext" },
          h("h2", { class: "m-inbox-tsubject" }, () => th().subject ?? people().map((p) => p.name).join(", ")),
          h("span", { class: "m-inbox-tlabels" }, () => (props.chips === false ? null : (th().labels ?? []).map(labelChip)))),
        h("span", { class: "m-inbox-tacts" },
          (props.threadActions ?? ["archive", "unread", "star", "delete"]).map((a) => actionButton(a === "read" ? "unread" : a, () => [tid], "md")),
          props.details ? h(IconButton, { class: "m-inbox-dbtn", label: () => T().details ?? t`Details`, icon: ownIcon(I.details, info, null), pressed: detailsOn, "aria-expanded": () => String(detailsOn()), onClick: () => detailsOn.set(!detailsOn.peek()) }) : null)),
      h("div", { class: "m-inbox-tbody" },
        () => (loadingThread().has(tid) ? h("div", { class: "m-inbox-tload" }, h(Skeleton, { lines: 3, label: T().loading ?? t`Loading` }), h(Skeleton, { lines: 2 }))
          : h(ChatThread, {
            ...props.thread, messages: () => merged(th()), typing: () => typingOf(th()), group: () => people().length > 1,
            label: () => th().subject ?? t`Conversations`, motion: () => moves(),
            onRetry: (m: ChatMessage) => { patchSent(tid, m.id, () => null); send(th(), m.text ?? ""); props.thread?.onRetry?.(m); },
          }))),
      () => {
        const sg = suggestionsOf(th());
        if (!sg.length || props.composer === false) return null;
        const box = h("div", { class: "m-inbox-quick", role: "group", "aria-label": T().suggestions ?? t`Quick replies` },
          sg.map((s) => h(Chip, { size: "sm", tone: "primary", class: "m-inbox-qchip", onClick: () => send(th(), s) }, s))) as HTMLElement;
        queueMicrotask(() => [...box.children].forEach((c, i) => fx("chips", c, [{ opacity: 0, transform: "translateY(10px) scale(.9)" }, { opacity: 1, transform: "none" }], { duration: 320, easing: "back", delay: 60 * i, fill: "backwards" }, false, i)));
        return box;
      },
      props.composer === false ? null : h("div", { class: "m-inbox-reply" },
        h(ChatComposer, { placeholder: () => T().reply ?? t`Reply`, ...props.composer, onSend: (text: string) => { send(th(), text); if (props.composer) props.composer.onSend?.(text); } }))) as Element;
  };
  // the details of the open thread: a column in a wide box, a panel sliding over the thread otherwise
  const detailsPane = (id: string): unknown => {
    const th = byId.peek().get(id);
    if (!th || !props.details) return null;
    const el = h("aside", { class: () => cx("m-inbox-details", !wide() && "is-over"), "aria-label": () => T().details ?? t`Details` },
      !wide.peek() ? h(IconButton, { class: "m-inbox-dclose", size: "sm", label: () => T().close ?? t`Close`, icon: ownIcon(I.clear, xIcon, null), onClick: () => detailsOn.set(false) }) : null,
      () => { const x = byId().get(id); return x ? untrack(() => props.details?.(x)) : null; }) as HTMLElement;
    queueMicrotask(() => fx("pane", el, [{ opacity: 0, transform: `translateX(${24 * side(el)}px)` }, { opacity: 1, transform: "none" }], { duration: 300, easing: "expo", fill: "backwards" }));
    return el;
  };
  // the pane follows `opened`; stacked, it slides over the list and back out before it goes
  const paneId = signal<string | null>(untrack(opened));
  effect(() => {
    const id = opened(), m = mode();
    untrack(() => {
      const was = paneId.peek();
      if (id === was) return;
      if (!id && m === "stack" && was && paneEl) {
        paneAnim.cancel();
        const p = paneAnim = fx("pane", paneEl, [{ transform: "none" }, { transform: `translateX(${100 * side(paneEl)}%)` }], { duration: 260, easing: "in-out", fill: "forwards" }, true);
        p.finished.then(() => { if (!opened.peek() && paneAnim === p) { paneId.set(null); p.cancel(); } });
        return;
      }
      paneAnim.cancel();
      paneId.set(id);
    });
  });
  const pane = h("div", { class: "m-inbox-pane", ref: (x: HTMLElement) => { paneEl = x; } }, () => {
    const id = paneId();
    return untrack(() => {
      if (!id) return mode() === "stack" ? null : h(Empty, { size: "sm", icon: mail, title: T().pick ?? t`Pick a conversation`, class: "m-inbox-pick" });
      const el = threadView(id) as HTMLElement;
      queueMicrotask(() => {
        if (mode.peek() === "stack" && paneEl) paneAnim = fx("pane", paneEl, [{ transform: `translateX(${100 * side(paneEl)}%)` }, { transform: "none" }], { duration: 340, easing: "expo", fill: "backwards" });
        else fx("pane", el, [{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }], { duration: 300, easing: "expo", fill: "backwards" });
      });
      return el;
    });
  }) as HTMLElement;

  // ---------------------------------------------------------------- keyboard
  const onKeyDown = (e: KeyboardEvent): void => {
    if (e.defaultPrevented || props.keys === false) return;
    const target = e.target as HTMLElement, typing = !!target.closest?.("input, textarea, select, [contenteditable]:not([contenteditable=false])");
    if (e.key === "Escape") {
      if (typing && target === searchEl) { e.preventDefault(); searchEl?.blur(); const c = cursor.peek() ?? display.peek()[0]?.id; if (c) focusRow(c); return; }
      if (typing) return;
      if (selected.peek().size) { e.preventDefault(); selected.set(new Set()); return; }
      if (opened.peek() && mode.peek() === "stack") { e.preventDefault(); const o = opened.peek() as string; openThread(null); focusRow(o); }
      return;
    }
    if (typing) return;
    const is = (k: InboxKey): boolean => { const c = keyOf(k); return !!c && matches(e, c); };
    const inList = !!target.closest?.(".m-inbox-listpane");
    const nav = e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Home" || e.key === "End" || e.key === "PageDown" || e.key === "PageUp";
    if ((inList && nav) || is("next") || is("prev")) {
      const key = is("next") ? "ArrowDown" : is("prev") ? "ArrowUp" : e.key;
      const id = step(key, cursor.peek());
      if (!id) return;
      e.preventDefault();
      if (!inList && opened.peek()) openThread(id);
      focusRow(id);
      return;
    }
    const cur = cursor.peek() ?? opened.peek();
    if (is("search") && searchEl) { e.preventDefault(); searchEl.focus(); return; }
    if (is("selectAll") && inList && selectable) { e.preventDefault(); selectAll(!allOn()); return; }
    if ((is("open") || (e.key === "Enter" && inList)) && cur) { e.preventDefault(); openThread(cur); return; }
    if (is("select") && cur && selectable) { e.preventDefault(); toggleSel(cur, !selected.peek().has(cur)); return; }
    if (is("archive")) { e.preventDefault(); run("archive", targets(cur)); return; }
    if (is("delete") || e.key === "Delete") { e.preventDefault(); run("delete", targets(cur)); return; }
    if (is("star")) { e.preventDefault(); run("star", targets(cur)); return; }
    if (is("read")) { e.preventDefault(); const ids = targets(cur); setRead(ids, ids.some((id) => byId.peek().get(id)?.unread)); return; }
    if (is("reply") && cur && props.composer !== false) {
      e.preventDefault(); openThread(cur);
      mutate(() => paneEl?.querySelector<HTMLElement>(".m-inbox-reply textarea")?.focus());
    }
  };

  // ---------------------------------------------------------------- drag rows onto a label (mouse and pen)
  let ghost: DragGhost | null = null, dragIds: string[] = [], pressed: string | null = null;
  const dropAt = (x: number, y: number): string | null => {
    const el = root.ownerDocument.elementFromPoint?.(x, y)?.closest<HTMLElement>("[data-drop]");
    return el && root.contains(el) ? el.getAttribute("data-drop") : null;
  };

  const root = h("div", {
    class: () => cx("m-inbox", `is-${mode()}`, sideMode() === "sidebar" && "is-side", paneId() && "is-open", wide() && "is-wide", props.details && detailsOn() && paneId() && "is-details", val(props.class)),
    role: "region", "aria-label": () => val(props.label) ?? t`Inbox`, onKeyDown,
  },
  () => (sideMode() === "sidebar" ? sidebar() : null),
  listPane,
  pane,
  () => { const id = paneId(); return id && props.details && detailsOn() ? untrack(() => detailsPane(id)) : null; },
  h("span", { class: "m-sr-only", role: "status", "aria-live": "polite" }, said)) as HTMLElement;

  if (props.drag !== false) owned(draggable(root, {
    handle: ".m-inbox-item", ignore: "input, button, label, a[href], textarea",
    onPress: (e) => {
      pressed = (e.target as Element | null)?.closest?.(".m-inbox-row")?.getAttribute("data-id") ?? null;
      return e.pointerType !== "touch" && !!pressed && views().some((v) => v.drop);
    },
    onStart: () => {
      const id = pressed;
      if (!id) return;
      dragIds = selected.peek().has(id) ? [...selected.peek()] : [id];
      const label = T().drag?.(dragIds.length) ?? (dragIds.length > 1 ? t`${dragIds.length} conversations` : threadPeople(byId.peek().get(id) as InboxThread).map((x) => x.name).join(", "));
      ghost = dragGhost(h("div", { class: "m-inbox-ghost" }, h("span", { class: "m-inbox-ghost-n" }, String(dragIds.length)), label) as HTMLElement, { motion: props.motion });
      root.classList.add("is-dragging");
    },
    onMove: (p) => { ghost?.move(p.clientX, p.clientY); over.set(dropAt(p.clientX, p.clientY)); },
    onEnd: (p, cancelled) => {
      const to = cancelled ? null : dropAt(p.clientX, p.clientY);
      root.classList.remove("is-dragging");
      if (ghost) void (to ? ghost.leave([{ opacity: 1, transform: "scale(1)" }, { opacity: 0, transform: "scale(.4)" }]) : ghost.leave([{ opacity: 1 }, { opacity: 0 }]));
      ghost = null; over.set(null);
      if (to === "starred") setStar(dragIds, true);
      else if (to?.startsWith("label:")) setLabel(dragIds, to.slice(6), true);
      dragIds = [];
    },
  }));
  owned(observeSize(root, (s) => width.set(Math.round(s.width))));
  return root;
}
