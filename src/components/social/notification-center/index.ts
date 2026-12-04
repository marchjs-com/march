// NotificationCenter (march/social): the in-app notification center. A bell (IconButton) with an unread Badge whose
// number rolls (CountRoll) and pops, and a bell that swings when something new arrives; it opens the panel in a
// Popover (a bottom Drawer on narrow screens), or the panel sits in the page (`inline`). The panel: filter tabs (All /
// Unread / Mentions / your own), day groups (Today / Yesterday / This week / Earlier), threads stacked under their
// newest item ("+3 more", expanding), unread dots that shrink away when read, mark one / mark all, hover tools and
// swipe (archive, mute thread, snooze), inline actions (accept / decline), infinite loading with Skeleton rows, an
// Empty state and a preferences pane (per kind: in-app / push / e-mail, quiet hours) that slides in. Data: `items`
// (controlled, `bind:items` or uncontrolled) or the NotificationManager (`source="manager"`, loaded on demand).
// Every movement runs on the motion engine (play()), each one replaceable or off; reduced motion is honoured.
import { signal, computed, effect, untrack, getOwner, runWithOwner } from "../../../core/reactive.ts";
import { h, LEAVE } from "../../../dom/h.ts";
import { For } from "../../../dom/for.ts";
import { t, messages } from "../../../core/i18n.ts";
import { applyPipe } from "../../../core/pipes.ts";
import { val, cx, uid, isRtl, later, setStyle, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { icon as iconOf, glyph } from "../../../ui/util.ts";
import { isActivateKey } from "../../../ui/behave.ts";
import { roving } from "../../../ui/focus.ts";
import { whenVisible, whenMedia } from "../../../ui/observe.ts";
import { model, live } from "../../../forms/util.ts";
import type { Placement } from "../../../ui/popover.ts";
import { play, type Played } from "../../../motion/play.ts";
import { still, motionPreset, type MotionPresetName } from "../../../motion/engine/parts.ts";
import { measure } from "../../../motion/engine/clock.ts";
import { swipeable } from "../../../behaviors/swipe/index.ts";
import { announce } from "../../../managers/announcer/index.ts";
import type { Notifications, NotificationRecord } from "../../../managers/notification/index.ts";
import { colorAttr, type ColorToken } from "../../../theme/colors.ts";
import type { IconProp } from "../../../icons/types.ts";
import { bell } from "../../../icons/glyphs/bell.ts";
import { check } from "../../../icons/glyphs/check.ts";
import { settings } from "../../../icons/glyphs/settings.ts";
import { heart } from "../../../icons/glyphs/heart.ts";
import { message } from "../../../icons/glyphs/message.ts";
import { userCheck } from "../../../icons/glyphs/userCheck.ts";
import { mail } from "../../../icons/glyphs/mail.ts";
import { info } from "../../../icons/glyphs/info.ts";
import { inbox } from "../../../icons/glyphs/inbox.ts";
import { eyeOff } from "../../../icons/glyphs/eyeOff.ts";
import { clock } from "../../../icons/glyphs/clock.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { Button } from "../../actions/button/index.ts";
import { Badge } from "../../data/badge/index.ts";
import { CountRoll } from "../count-roll/index.ts";
import { Avatar } from "../avatar/index.ts";
import { AvatarGroup } from "../avatar-group/index.ts";
import { Popover } from "../../overlays/popover/index.ts";
import { Drawer } from "../../overlays/drawer/index.ts";
import { Tabs } from "../../navigation/tabs/index.ts";
import { Skeleton } from "../../feedback/skeleton/index.ts";
import { Empty } from "../../feedback/empty/index.ts";
import tr from "./tr.ts";
import "./notification-center.css";

messages("tr", tr);

/** Built-in kinds (any other string works too: give it a look in `kinds`). */
export type NotificationKind = "mention" | "like" | "comment" | "follow" | "invite" | "system" | (string & {});
/** A person behind a notification. */
export interface NotificationActor { name: string; src?: string | undefined; color?: ColorToken | undefined }
/** An inline action of a notification (accept / decline an invite). `done`: the text shown once it was taken. */
export interface NotificationAction { id: string; label: string; variant?: "primary" | "secondary" | "danger" | "ghost" | undefined; done?: string | undefined }
/** One notification. */
export interface NotificationItem {
  id: string | number;
  kind?: NotificationKind | undefined;
  /** The people: "Ayşe and 4 others liked your post". */
  actors?: readonly NotificationActor[] | undefined;
  /** Bold lead when there are no actors (a system message title). */
  title?: string | undefined;
  /** The sentence after the names: "liked your post". */
  text?: string | undefined;
  /** A quote under it (the comment, the post). */
  body?: string | undefined;
  time: Date | string | number;
  read?: boolean | undefined;
  /** Items of the same thread (source) stack under the newest one. */
  thread?: string | undefined;
  actions?: readonly NotificationAction[] | undefined;
  /** Id of the action already taken. */
  resolved?: string | undefined;
  /** Own icon instead of the kind's. */
  icon?: IconProp | undefined;
}
export type NotificationChannel = "inApp" | "push" | "email";
/** Preferences: per kind and channel on / off (missing = on), quiet hours ("22:00"–"08:00"). */
export interface NotificationPreferences {
  kinds?: Readonly<Record<string, Partial<Record<NotificationChannel, boolean>>>> | undefined;
  quiet?: { on: boolean; from: string; to: string } | undefined;
}
/** A filter tab: by kinds, by a test, or both. */
export interface NotificationFilter { id: string; label: string; kinds?: readonly string[] | undefined; test?: ((item: NotificationItem, read: boolean) => boolean) | undefined }
/** How a kind looks: its label (filters, preferences), icon and colour. */
export interface NotificationKindLook { label?: string | undefined; icon?: IconProp | undefined; color?: ColorToken | undefined }
/** One named animation: false (off), an appear preset, timing over the default, or your own `(el) => play(…)`. */
export type NotificationAnimation = false | MotionPresetName | { duration?: number | undefined; easing?: string | undefined; stagger?: number | undefined } | ((el: HTMLElement) => Played | void);
export interface NotificationAnimations {
  /** New items slide in from the top. */
  enter?: NotificationAnimation | undefined;
  /** Archived / muted / snoozed items leave. */
  leave?: NotificationAnimation | undefined;
  /** The others glide to their new place. */
  move?: NotificationAnimation | undefined;
  /** The unread badge pops. */
  badge?: NotificationAnimation | undefined;
  /** The bell swings on a new item. */
  bell?: NotificationAnimation | undefined;
  /** The unread dot shrinks away. */
  dot?: NotificationAnimation | undefined;
  /** Stacked items unfold. */
  expand?: NotificationAnimation | undefined;
  /** The preferences pane slides in. */
  pane?: NotificationAnimation | undefined;
}
/** Every text of the center (defaults are translated). */
export interface NotificationLabels {
  title?: string; bell?: string; markAll?: string; settings?: string; back?: string; preferences?: string; filters?: string; list?: string;
  all?: string; unread?: string; mentions?: string; today?: string; yesterday?: string; thisWeek?: string; earlier?: string;
  markRead?: string; markUnread?: string; archive?: string; mute?: string; snooze?: string; actions?: string; less?: string;
  empty?: string; emptyText?: string; emptyUnread?: string; unreadPrefix?: string; loading?: string;
  inApp?: string; push?: string; email?: string; quiet?: string; quietText?: string; from?: string; until?: string;
  /** "+3 more" on a stack. */
  more?: (n: number) => string;
  /** The bell's name with a count. */
  bellCount?: (n: number) => string;
  /** What screen readers hear for new items. */
  announce?: (n: number, items: readonly NotificationItem[]) => string;
}
/** Handed to `renderItem`. */
export interface NotificationItemContext { readonly read: boolean; open(): void; markRead(read?: boolean): void; archive(): void; mute(): void; snooze(): void; act(actionId: string): void }
/** Handed to `header` / `footer`. */
export interface NotificationPanelContext { readonly unread: number; close(): void; markAllRead(): void; preferences(): void }
export type NotificationTool = "read" | "archive" | "mute" | "snooze";
export type NotificationBucket = "today" | "yesterday" | "week" | "earlier";

export interface NotificationCenterProps {
  /** The notifications (newest first is not required: they are sorted). A plain array is the starting list (uncontrolled); a signal, a getter or `bind:items` is yours. @tr Bildirimler (en yeni önce olmak zorunda değil: sıralanır). Düz dizi başlangıç listesidir (denetimsiz); sinyal, erişimci ya da `bind:items` sizindir. */
  items?: MaybeFn<readonly NotificationItem[] | undefined>;
  /** Writes the list back (set by `bind:items`). @tr Listeyi geri yazar (`bind:items` verir). */
  setItems?: ((items: readonly NotificationItem[]) => void) | undefined;
  /** "manager": the NotificationManager inbox (loaded on demand), or a manager instance; replaces `items`. @tr "manager": NotificationManager gelen kutusu (gerektiğinde yüklenir) ya da bir yönetici örneği; `items` yerine geçer. */
  source?: "manager" | Notifications | undefined;
  /** The panel in the page instead of the bell and its popover. @tr Zil ve açılır pencere yerine panel sayfanın içinde. */
  inline?: boolean | undefined;
  /** Open state of the panel (controlled; `bind:open`). @tr Panelin açık durumu (denetimli; `bind:open`). */
  open?: MaybeFn<boolean | undefined>;
  /** Writes the open state back (set by `bind:open`). @tr Açık durumunu geri yazar (`bind:open` verir). */
  setOpen?: ((open: boolean) => void) | undefined;
  /** Own state: open at first. @tr Kendi durumu: başta açık. */
  defaultOpen?: boolean | undefined;
  /** Called when the panel opens or closes. @tr Panel açılınca ya da kapanınca çağrılır. */
  onOpenChange?: Handler<[open: boolean]> | undefined;
  /** Filter tabs: "all", "unread", "mentions" and your own `{ id, label, kinds, test }`; false hides the tabs. Default all, unread, mentions. @tr Süzgeç sekmeleri: "all", "unread", "mentions" ve kendi `{ id, label, kinds, test }` süzgeçleriniz; false sekmeleri gizler. Varsayılan all, unread, mentions. */
  filters?: readonly ("all" | "unread" | "mentions" | NotificationFilter)[] | false | undefined;
  /** Active filter id (controlled; `bind:filter`). @tr Etkin süzgeç id'si (denetimli; `bind:filter`). */
  filter?: MaybeFn<string | undefined>;
  /** Writes the filter back (set by `bind:filter`). @tr Süzgeci geri yazar (`bind:filter` verir). */
  setFilter?: ((id: string) => void) | undefined;
  /** Called with the new filter id. @tr Yeni süzgeç id'siyle çağrılır. */
  onFilterChange?: Handler<[id: string]> | undefined;
  /** "day" (default): Today / Yesterday / This week / Earlier headings; false: one list. @tr "day" (varsayılan): Bugün / Dün / Bu hafta / Daha önce başlıkları; false: tek liste. */
  groupBy?: "day" | false | undefined;
  /** Your own day heading: `(bucket, date) => content`. @tr Kendi gün başlığınız: `(bucket, date) => içerik`. */
  groupLabel?: ((bucket: NotificationBucket, date: Date) => unknown) | undefined;
  /** Stack items of one thread under the newest ("+3 more"). Default true. @tr Aynı konunun bildirimlerini en yeninin altında toplar ("+3 bildirim daha"). Varsayılan true. */
  stack?: boolean | undefined;
  /** Looks of kinds (label, icon, color), merged over the built-in ones; new keys add kinds (preferences list them). @tr Türlerin görünümü (etiket, ikon, renk), hazır olanların üstüne; yeni anahtarlar tür ekler (tercihler bunları listeler). */
  kinds?: Readonly<Record<string, NotificationKindLook>> | undefined;
  /** Hover / focus tools on an item: read, archive, mute, snooze (default all); false: none. @tr Bir bildirimin üzerine gelince / odakta araçlar: read, archive, mute, snooze (varsayılan hepsi); false: hiçbiri. */
  tools?: readonly NotificationTool[] | false | undefined;
  /** Swipe an item: toward the end archives, toward the start toggles read. Default true. @tr Bildirimi kaydırma: sona doğru arşivler, başa doğru okundu durumunu değiştirir. Varsayılan true. */
  swipe?: boolean | undefined;
  /** How long Snooze hides an item (ms). Default one hour. @tr Ertele'nin bir bildirimi ne kadar gizlediği (ms). Varsayılan bir saat. */
  snoozeFor?: number | undefined;
  /** An item was opened (click, Enter); it is marked read. @tr Bir bildirim açıldı (tıklama, Enter); okundu sayılır. */
  onOpen?: Handler<[item: NotificationItem, e: Event]> | undefined;
  /** Close the popover after opening an item. Default true. @tr Bir bildirim açılınca açılır pencereyi kapatır. Varsayılan true. */
  closeOnOpen?: boolean | undefined;
  /** Items marked read / unread; a rejected promise rolls the change back. @tr Okundu / okunmadı sayılan bildirimler; reddedilen söz değişikliği geri alır. */
  onRead?: ((items: readonly NotificationItem[], read: boolean) => unknown) | undefined;
  /** "Mark all as read"; given, it is called instead of onRead. A rejected promise rolls back. @tr "Tümünü okundu say"; verilirse onRead yerine çağrılır. Reddedilen söz geri alır. */
  onReadAll?: (() => unknown) | undefined;
  /** Archive an item (it leaves at once; a rejected promise brings it back). @tr Bildirimi arşivler (hemen gider; reddedilen söz geri getirir). */
  onArchive?: ((item: NotificationItem) => unknown) | undefined;
  /** Mute the item's thread (its items leave; a rejected promise brings them back). @tr Bildirimin konusunu sessize alır (konunun bildirimleri gider; reddedilen söz geri getirir). */
  onMute?: ((item: NotificationItem) => unknown) | undefined;
  /** Snooze an item until a time (it comes back then). @tr Bildirimi bir zamana kadar erteler (o zaman geri gelir). */
  onSnooze?: ((item: NotificationItem, until: Date) => unknown) | undefined;
  /** An inline action was taken (shown as done at once; a rejected promise undoes it). @tr Satır içi bir eylem seçildi (hemen yapıldı görünür; reddedilen söz geri alır). */
  onAction?: ((item: NotificationItem, actionId: string) => unknown) | undefined;
  /** Load older items when the end of the list comes into view: return them (appended) or append them yourself. An empty array ends it. @tr Listenin sonu görününce eski bildirimleri yükler: onları döndürün (eklenir) ya da kendiniz ekleyin. Boş dizi bitirir. */
  loadMore?: (() => Promise<readonly NotificationItem[] | void> | readonly NotificationItem[] | void) | undefined;
  /** More can be loaded (default true while loadMore is given). @tr Daha fazlası yüklenebilir (loadMore verildiğinde varsayılan true). */
  hasMore?: MaybeFn<boolean | undefined>;
  /** First load: Skeleton rows instead of the list. @tr İlk yükleme: liste yerine Skeleton satırları. */
  loading?: MaybeFn<boolean | undefined>;
  /** Preferences (controlled; `bind:preferences`); false hides the settings pane. @tr Tercihler (denetimli; `bind:preferences`); false ayarlar bölmesini gizler. */
  preferences?: MaybeFn<NotificationPreferences | undefined> | false;
  /** Writes the preferences back (set by `bind:preferences`). @tr Tercihleri geri yazar (`bind:preferences` verir). */
  setPreferences?: ((prefs: NotificationPreferences) => void) | undefined;
  /** Preferences changed; a rejected promise rolls back. @tr Tercihler değişti; reddedilen söz geri alır. */
  onPreferencesChange?: ((prefs: NotificationPreferences) => unknown) | undefined;
  /** Channel columns of the preferences. Default inApp, push, email. @tr Tercihlerdeki kanal sütunları. Varsayılan inApp, push, email. */
  channels?: readonly NotificationChannel[] | undefined;
  /** The quiet hours block of the preferences. Default true. @tr Tercihlerdeki sessiz saatler bölümü. Varsayılan true. */
  quietHours?: boolean | undefined;
  /** The trigger: an icon instead of the bell, or `(ctx) => node` (your own trigger; ctx.unread, ctx.open). @tr Tetikleyici: zil yerine bir ikon ya da `(ctx) => node` (kendi tetikleyiciniz; ctx.unread, ctx.open). */
  bell?: IconProp | ((ctx: { readonly unread: number; readonly open: boolean }) => unknown) | undefined;
  /** The unread badge on the bell: false hides it, `(count) => node` draws your own. @tr Zildeki okunmamış rozeti: false gizler, `(count) => node` kendinizinkini çizer. */
  badge?: false | ((count: number) => unknown) | undefined;
  /** Largest count before "99+". Default 99. @tr "99+" öncesindeki en büyük sayı. Varsayılan 99. */
  badgeMax?: number | undefined;
  /** The panel head: false hides it, `(ctx) => node` replaces it. @tr Panel başlığı: false gizler, `(ctx) => node` yerine geçer. */
  header?: false | ((ctx: NotificationPanelContext) => unknown) | undefined;
  /** Under the list (a "See all" link): a node or `(ctx) => node`. @tr Listenin altı ("Tümünü gör" bağlantısı): düğüm ya da `(ctx) => node`. */
  footer?: unknown;
  /** The empty state: your own node, or false for none. @tr Boş durum: kendi düğümünüz ya da hiçbiri için false. */
  empty?: unknown;
  /** Draw an item's content yourself (the row, its dot, tools, swipe and keys stay). @tr Bildirimin içeriğini kendiniz çizin (satır, noktası, araçları, kaydırma ve tuşlar kalır). */
  renderItem?: ((item: NotificationItem, ctx: NotificationItemContext) => unknown) | undefined;
  /** Media query under which the panel opens as a bottom Drawer (default "(max-width: 640px)"); false: always a popover. @tr Panelin alttan Drawer olarak açıldığı medya sorgusu (varsayılan "(max-width: 640px)"); false: her zaman açılır pencere. */
  narrow?: string | false | undefined;
  /** Side of the popover (default bottom-end). @tr Açılır pencerenin yönü (varsayılan bottom-end). */
  placement?: Placement | undefined;
  /** Screen readers hear new items (throttled). Default true. @tr Ekran okuyucular yeni bildirimleri duyar (seyreltilmiş). Varsayılan true. */
  announce?: boolean | undefined;
  /** Items arriving within this many ms are announced together. Default 1500. @tr Bu kadar ms içinde gelen bildirimler birlikte duyurulur. Varsayılan 1500. */
  announceDelay?: number | undefined;
  /** Every text (see NotificationLabels). @tr Tüm metinler (bkz. NotificationLabels). */
  labels?: MaybeFn<NotificationLabels | undefined>;
  /** Motion on / off (reduced motion turns it off too). Default true. @tr Hareket açık / kapalı (azaltılmış hareket de kapatır). Varsayılan true. */
  motion?: MaybeFn<boolean | undefined>;
  /** Each named animation off, a preset, own timing or own function. @tr Her adlandırılmış animasyon: kapalı, hazır biçim, kendi zamanlaması ya da kendi işlevi. */
  animations?: NotificationAnimations | undefined;
  /** Theme colour of the panel (unread tint, dots). @tr Panelin tema rengi (okunmamış tonu, noktalar). */
  color?: ColorToken | undefined;
  /** Extra class on the root. @tr Köke eklenen sınıf. */
  class?: ClassProp;
}

type Id = string | number;
interface GroupRow { key: string; type: "group"; bucket: NotificationBucket; date: Date }
interface ItemRow { key: string; type: "item"; item: NotificationItem; read: boolean; more: number; expanded: boolean; child: boolean; stack: string; pos: number; size: number }
type Row = GroupRow | ItemRow;

const DAY = 86_400_000;
const startOfDay = (d: Date): number => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
/** Which day group a time falls in: today, yesterday, week (the 7 days before) or earlier. */
function dayBucket(time: Date | string | number, now = new Date()): NotificationBucket {
  const d = startOfDay(new Date(time)), today = startOfDay(now);
  return d >= today ? "today" : d >= today - DAY ? "yesterday" : d >= today - 7 * DAY ? "week" : "earlier";
}
/** "Ayşe", "Ayşe and Can", "Ayşe and 4 others". */
function actorNames(actors: readonly NotificationActor[] | undefined): string {
  const a = actors ?? [];
  if (!a.length) return "";
  if (a.length === 1) return a[0]!.name;
  if (a.length === 2) return t`${a[0]!.name} and ${a[1]!.name}`;
  return t`${a[0]!.name} and ${a.length - 1} others`;
}

const KINDS: Record<string, { icon: IconProp; color: ColorToken; label: () => string }> = {
  mention: { icon: "@", color: "brand-blue", label: () => t`Mentions` },
  like: { icon: heart, color: "brand-pink", label: () => t`Likes` },
  comment: { icon: message, color: "brand-purple", label: () => t`Comments` },
  follow: { icon: userCheck, color: "brand-green", label: () => t`Follows` },
  invite: { icon: mail, color: "brand-orange", label: () => t`Invites` },
  system: { icon: info, color: "neutral", label: () => t`System` },
};

const POP = [{ transform: "scale(.4)" }, { transform: "scale(1.2)", offset: 0.6 }, { transform: "scale(1)" }];
const SWING = [{ transform: "rotate(0deg)" }, { transform: "rotate(18deg)" }, { transform: "rotate(-15deg)" }, { transform: "rotate(10deg)" }, { transform: "rotate(-6deg)" }, { transform: "rotate(2deg)" }, { transform: "rotate(0deg)" }];
const ENTER = [{ opacity: 0, transform: "translateY(-14px) scale(.98)" }, { opacity: 1, transform: "none" }];
const UNFOLD = [{ opacity: 0, transform: "translateY(-10px)" }, { opacity: 1, transform: "none" }];
const DOT_OUT = [{ transform: "scale(1)", opacity: 1 }, { transform: "scale(0)", opacity: 0 }];
const SWIPE_AT = 72;

// a value the caller owns (signal, getter, bind:x) or keeps here; a plain function counts as a getter
function twoWay<T>(props: object, name: string, def: T): [() => T, (v: T) => void] {
  const d = Object.getOwnPropertyDescriptor(props, name);
  if (d && !d.get && typeof d.value === "function" && !(d.value as { signal?: boolean }).signal) {
    const fn = d.value as () => T, setter = (props as Record<string, unknown>)[`set${name[0]!.toUpperCase()}${name.slice(1)}`] as ((v: T) => void) | undefined;
    return [() => fn() ?? def, (v) => setter?.(v)];
  }
  return model<T>(props, def, name);
}
const settles = (r: unknown): r is PromiseLike<unknown> => !!r && typeof (r as PromiseLike<unknown>).then === "function";

/** `<NotificationCenter bind:items={$items} onOpen={(n) => go(n)} loadMore={older} />` · `<NotificationCenter source="manager" />` */
export function NotificationCenter(props: NotificationCenterProps): Element {
  const owner = getOwner();
  const labels = (): NotificationLabels => val(props.labels) ?? {};
  const L = (k: Exclude<keyof NotificationLabels, "more" | "bellCount" | "announce">, def: () => string): string => labels()[k] ?? def();
  const moves = (): boolean => !still(props.motion);
  const anims = props.animations ?? {};

  // one named animation: off, a preset, own timing, own function, or the default frames
  const run = (name: keyof NotificationAnimations, el: Element, frames: Keyframe[], opts: { duration: number; easing: string; fill?: FillMode }, i = 0, back = false): Played | null => {
    const spec = anims[name];
    if (!moves() || spec === false) return null;
    if (typeof spec === "function") { const r = spec(el as HTMLElement); return r && "finished" in r ? r : null; }
    let f: Keyframe[] = frames;
    const o: { duration: number; easing: string; delay?: number; fill?: FillMode } = { ...opts };
    if (typeof spec === "string") { const p = motionPreset(spec) as unknown as Keyframe[]; f = back ? [p[1]!, p[0]!] : p; }
    else if (spec) { if (spec.duration != null) o.duration = spec.duration; if (spec.easing) o.easing = spec.easing; if (spec.stagger != null) o.delay = i * spec.stagger; }
    if (o.delay == null && i) o.delay = i * 45;
    return play(el, f, o);
  };

  // ---- data: items (yours or kept here) or the NotificationManager inbox
  const [getItems, setItems] = twoWay<readonly NotificationItem[]>(props, "items", []);
  const mgr = signal<Notifications | null>(props.source && typeof props.source === "object" ? props.source : null);
  if (props.source === "manager") void import("../../../managers/notification/index.ts").then((m) => mgr.set(m.notifications()));
  const fromRecord = (r: NotificationRecord): NotificationItem => ({ id: r.id, kind: "system", title: r.title, text: r.body, time: r.at, read: r.read });
  const raw = computed((): NotificationItem[] => {
    const m = mgr();
    const list = m ? m.inbox().map(fromRecord) : [...(getItems() ?? [])];
    return list.sort((a, b) => +new Date(b.time) - +new Date(a.time));
  });
  // optimistic layers by id: read state and items that left (archived, muted, snoozed) until the data agrees
  const readOver = signal<ReadonlyMap<Id, boolean>>(new Map());
  const hidden = signal<ReadonlySet<Id>>(new Set());
  const snoozed = new Set<Id>();
  effect(() => {
    const list = raw();
    untrack(() => {
      const byId = new Map(list.map((x) => [x.id, x]));
      const ro = readOver.peek();
      if (ro.size) { const next = new Map([...ro].filter(([id, v]) => byId.has(id) && !!byId.get(id)!.read !== v)); if (next.size !== ro.size) readOver.set(next); }
      const hi = hidden.peek();
      if (hi.size) { const next = new Set([...hi].filter((id) => byId.has(id) || snoozed.has(id))); if (next.size !== hi.size) hidden.set(next); }
    });
  });
  const isRead = (x: NotificationItem): boolean => readOver().get(x.id) ?? !!x.read;
  const all = computed(() => { const hi = hidden(); return raw().filter((x) => !hi.has(x.id)); });
  const unread = computed(() => all().filter((x) => !isRead(x)).length);
  const kindOf = (k: string | undefined): { icon: IconProp; color: ColorToken | undefined; label: () => string } => {
    const key = k ?? "system", own = props.kinds?.[key], base = KINDS[key] ?? KINDS["system"]!;
    return { icon: own?.icon ?? base.icon, color: own?.color ?? (KINDS[key] ? base.color : undefined), label: () => own?.label ?? (KINDS[key] ? base.label() : key) };
  };

  // ---- writes (optimistic, rolled back when the hook rejects)
  const setRead = (items: readonly NotificationItem[], on: boolean, viaAll = false): void => {
    const ids = new Set(items.filter((x) => isRead(x) !== on).map((x) => x.id));
    if (!ids.size) return;
    const prevOver = readOver.peek(), prevList = untrack(raw);
    readOver.set(new Map([...prevOver, ...[...ids].map((id) => [id, on] as const)]));
    const m = mgr.peek();
    if (m) { if (on) { if (viaAll) m.markRead(); else ids.forEach((id) => m.markRead(id as number)); } }
    else setItems(prevList.map((x) => (ids.has(x.id) ? { ...x, read: on } : x)));
    const res = viaAll && props.onReadAll ? props.onReadAll() : props.onRead?.(items.filter((x) => ids.has(x.id)), on);
    if (settles(res)) res.then(undefined, () => { readOver.set(prevOver); if (!m) setItems(prevList); });
  };
  const markAll = (): void => setRead(untrack(all), true, true);
  const commitRemove = (x: NotificationItem, why: "archive" | "mute" | "snooze"): void => {
    const prevList = untrack(raw), prevHidden = hidden.peek();
    const ids = why === "mute" && x.thread ? prevList.filter((y) => y.thread === x.thread).map((y) => y.id) : [x.id];
    hidden.set(new Set([...prevHidden, ...ids]));
    const m = mgr.peek();
    let res: unknown;
    if (why === "snooze") {
      const ms = props.snoozeFor ?? 3_600_000, until = new Date(Date.now() + ms);
      snoozed.add(x.id);
      // comes back by itself (long snoozes are the owner's: the item returns when the data says so)
      if (ms < 2 ** 31) runWithOwner(owner, () => later(() => { snoozed.delete(x.id); const s = new Set(hidden.peek()); s.delete(x.id); hidden.set(s); }, ms));
      res = props.onSnooze?.(x, until);
    } else {
      if (!m) setItems(prevList.filter((y) => !ids.includes(y.id)));
      res = why === "mute" ? props.onMute?.(x) : props.onArchive?.(x);
    }
    if (settles(res)) res.then(undefined, () => { snoozed.delete(x.id); hidden.set(prevHidden); if (!m && why !== "snooze") setItems(prevList); });
  };
  const resolved = signal<ReadonlyMap<Id, string>>(new Map());
  const act = (x: NotificationItem, actionId: string): void => {
    const prev = resolved.peek();
    resolved.set(new Map([...prev, [x.id, actionId]]));
    if (!isRead(x)) setRead([x], true);
    const res = props.onAction?.(x, actionId);
    if (settles(res)) res.then(undefined, () => { const n = new Map(resolved.peek()); n.delete(x.id); resolved.set(n); });
  };

  // ---- open state, filters, stacks, preferences
  const [isOpenRaw, setOpenRaw] = twoWay<boolean>(props, "open", !!props.defaultOpen);
  const isOpen = (): boolean => !!isOpenRaw();
  const narrow = props.narrow === false || props.inline ? () => false : whenMedia(props.narrow ?? "(max-width: 640px)");
  const [getFilter, setFilterRaw] = twoWay<string>(props, "filter", "all");
  let quiet = false; // a filter switch swaps the list without enter / leave motion
  const filters = computed((): NotificationFilter[] => (props.filters === false ? [] : (props.filters ?? ["all", "unread", "mentions"]).map((f) => (typeof f !== "string" ? f
    : f === "unread" ? { id: f, label: L("unread", () => t`Unread`), test: (_x: NotificationItem, read: boolean) => !read }
    : f === "mentions" ? { id: f, label: L("mentions", () => t`Mentions`), kinds: ["mention"] }
    : { id: f, label: L("all", () => t`All`) }))));
  const current = computed(() => { const fs = filters(), id = getFilter(); return fs.find((f) => f.id === id) ?? fs[0] ?? null; });
  const passes = (f: NotificationFilter | null, x: NotificationItem, read: boolean): boolean => !f || ((!f.kinds || f.kinds.includes(x.kind ?? "system")) && (!f.test || f.test(x, read)));
  const chooseFilter = (id: string): void => { quiet = true; setTimeout(() => { quiet = false; }, 0); setFilterRaw(id); props.onFilterChange?.(id); };
  const expanded = signal<ReadonlySet<string>>(new Set());
  const toggleStack = (k: string): void => { const s = new Set(expanded.peek()); if (!s.delete(k)) s.add(k); expanded.set(s); };

  const rows = computed((): Row[] => {
    const f = current(), list = all().filter((x) => passes(f, x, isRead(x))), exp = expanded(), out: Row[] = [];
    const groups = new Map<string, { bucket: NotificationBucket; date: Date; items: NotificationItem[] }>();
    for (const x of list) {
      const b = props.groupBy === false ? "today" : dayBucket(x.time), g = groups.get(b) ?? { bucket: b, date: new Date(x.time), items: [] };
      g.items.push(x); groups.set(b, g);
    }
    let pos = 0;
    for (const [b, g] of groups) {
      if (props.groupBy !== false) out.push({ key: `g:${b}`, type: "group", bucket: g.bucket, date: g.date });
      const threads = new Map<string, NotificationItem[]>();
      for (const x of g.items) { const k = props.stack === false || !x.thread ? `#${x.id}` : `${b}|${x.thread}`; threads.set(k, [...(threads.get(k) ?? []), x]); }
      for (const [k, xs] of threads) {
        const open = exp.has(k);
        out.push({ key: `i:${xs[0]!.id}`, type: "item", item: xs[0]!, read: isRead(xs[0]!), more: xs.length - 1, expanded: open, child: false, stack: k, pos: ++pos, size: 0 });
        if (open) for (const x of xs.slice(1)) out.push({ key: `i:${x.id}`, type: "item", item: x, read: isRead(x), more: 0, expanded: false, child: true, stack: k, pos: ++pos, size: 0 });
      }
    }
    for (const r of out) if (r.type === "item") r.size = pos;
    return out;
  });

  const prefsOn = props.preferences !== false;
  const [getPrefs, setPrefsRaw] = twoWay<NotificationPreferences | false | undefined>(props, "preferences", {});
  const prefs = (): NotificationPreferences => getPrefs() || {};
  const changePrefs = (next: NotificationPreferences): void => {
    const prev = prefs();
    setPrefsRaw(next);
    const res = props.onPreferencesChange?.(next);
    if (settles(res)) res.then(undefined, () => setPrefsRaw(prev));
  };

  // ---- loading more
  const loadingMore = signal(false), ended = signal(false);
  let endVisible = false;
  const canLoad = (): boolean => !!props.loadMore && !ended() && val(props.hasMore) !== false;
  const loadNext = (): void => {
    if (loadingMore.peek() || !untrack(canLoad)) return;
    loadingMore.set(true);
    Promise.resolve(props.loadMore!()).then((list) => {
      if (!Array.isArray(list)) return;
      if (!list.length) { ended.set(true); return; }
      const have = new Set(untrack(raw).map((x) => x.id));
      setItems([...untrack(raw), ...(list as NotificationItem[]).filter((x) => !have.has(x.id))]);
    }, () => {}).finally(() => { loadingMore.set(false); if (endVisible) runWithOwner(owner, () => later(loadNext, 0)); });
  };

  // ---- motion bookkeeping: what is new, FLIP of the rows that stay
  let ready = false, feed!: HTMLElement, bellIcon: HTMLElement | null = null, trigger: HTMLElement | null = null, batch = 0;
  const seen = new Set<string>();
  const gone = new WeakSet<Element>();
  let snap: Map<string, number> | null = null;
  const keyed = (): HTMLElement[] => (feed ? [...feed.querySelectorAll<HTMLElement>(":scope > [data-key]")] : []);
  const flipSoon = (): void => {
    if (snap || !ready || quiet || !moves() || anims.move === false || !feed?.isConnected) return;
    snap = new Map(keyed().map((el) => [el.getAttribute("data-key")!, el.offsetTop]));
    measure(() => {
      const before = snap; snap = null;
      if (!before) return;
      for (const el of keyed()) {
        const b = before.get(el.getAttribute("data-key")!);
        const dy = b == null ? 0 : b - el.offsetTop;
        if (Math.abs(dy) > 1) run("move", el, [{ transform: `translateY(${dy}px)` }, { transform: "none" }], { duration: 340, easing: "expo" });
      }
    });
  };
  const leaveFrames = (el: Element): Keyframe[] => [{ opacity: 1, transform: "none" }, { opacity: 0, transform: `translateX(${isRtl(el) ? 48 : -48}px)` }];
  const keepUntilDone = (el: HTMLElement): void => {
    (el as unknown as Record<symbol, () => Promise<void>>)[LEAVE] = () => {
      const p = gone.has(el) || quiet ? null : run("leave", el, leaveFrames(el), { duration: 220, easing: "in" }, 0, true);
      return (p ? p.finished : Promise.resolve()).then(() => flipSoon());
    };
  };
  const remove = (x: NotificationItem, why: "archive" | "mute" | "snooze", el?: HTMLElement | null): void => {
    const doc = el?.ownerDocument, focused = !!el && !!doc && el.contains(doc.activeElement);
    const next = focused ? (keyed().slice(keyed().indexOf(el!) + 1).find((n) => n.tagName === "ARTICLE") ?? keyed().slice(0, keyed().indexOf(el!)).reverse().find((n) => n.tagName === "ARTICLE")) : null;
    const done = (): void => { commitRemove(x, why); if (next) queueMicrotask(() => next.focus()); };
    const p = el ? run("leave", el, leaveFrames(el), { duration: 220, easing: "in" }, 0, true) : null;
    if (el && p) { gone.add(el); void p.finished.then(done); } else { if (el) gone.add(el); done(); }
  };
  const openItem = (x: NotificationItem, e: Event): void => {
    if (!isRead(x)) setRead([x], true);
    props.onOpen?.(x, e);
    if (!props.inline && props.closeOnOpen !== false && props.onOpen) setOpen(false);
  };

  // ---- one row
  const active = signal<string | null>(null);
  const activeShown = computed(() => { const a = active(); return a != null && rows().some((x) => x.key === a); });
  const groupLabel = (g: GroupRow): unknown => props.groupLabel ? props.groupLabel(g.bucket, g.date)
    : g.bucket === "today" ? L("today", () => t`Today`) : g.bucket === "yesterday" ? L("yesterday", () => t`Yesterday`) : g.bucket === "week" ? L("thisWeek", () => t`This week`) : L("earlier", () => t`Earlier`);
  const lead = (x: () => NotificationItem): unknown => () => {
    const it = x(), k = kindOf(it.kind), a = it.actors ?? [];
    return untrack(() => {
      const chip = h("span", { class: "m-notif-kind", "data-m-color": colorAttr(k.color), "aria-hidden": "true" }, iconOf(it.icon ?? k.icon, "m-notif-kind-icon"));
      if (a.length === 1) return h("span", { class: "m-notif-lead" }, h(Avatar, { name: a[0]!.name, src: a[0]!.src, color: a[0]!.color, size: "md", decorative: true }), chip);
      return h("span", { class: cx("m-notif-lead", "is-icon") }, chip);
    });
  };
  const itemRow = (r: () => ItemRow): HTMLElement => {
    const first = untrack(r), key = first.key;
    const item = computed(() => r().item), read = computed(() => r().read), more = computed(() => r().more), open = computed(() => r().expanded), child = computed(() => r().child);
    const fresh = ready && !quiet && !seen.has(key);
    seen.add(key);
    if (fresh) flipSoon();
    const textId = uid("m-notif-t"), timeId = uid("m-notif-time");
    let el!: HTMLElement, card!: HTMLElement, dot!: HTMLElement, under!: HTMLElement;
    const ctx: NotificationItemContext = {
      get read() { return read(); }, open: () => openItem(untrack(item), new Event("open")), markRead: (on = true) => setRead([untrack(item)], on),
      archive: () => remove(untrack(item), "archive", el), mute: () => remove(untrack(item), "mute", el), snooze: () => remove(untrack(item), "snooze", el), act: (id) => act(untrack(item), id),
    };
    const content = (): unknown => props.renderItem ? () => { const it = item(); return untrack(() => props.renderItem!(it, ctx)); } : [
      lead(item),
      h("div", { class: "m-notif-main" },
        () => { const a = item().actors ?? []; return a.length > 1 ? untrack(() => h(AvatarGroup, { names: a.map((p) => ({ name: p.name, src: p.src, color: p.color })), size: "xs", max: 5, class: "m-notif-actors" })) : null; },
        h("p", { class: "m-notif-text", id: textId },
          () => (read() ? null : h("span", { class: "m-sr-only" }, L("unreadPrefix", () => t`Unread:`), " ")),
          () => { const it = item(), who = actorNames(it.actors) || it.title || ""; return who ? h("strong", { class: "m-notif-who" }, who) : null; },
          () => { const it = item(); return it.text ? ` ${it.text}` : ""; }),
        () => { const b = item().body; return b ? h("p", { class: "m-notif-quote" }, b) : null; },
        h("p", { class: "m-notif-meta" },
          h("span", { class: "m-notif-kind-dot", "data-m-color": () => colorAttr(kindOf(item().kind).color), "aria-hidden": "true" }),
          h("time", { id: timeId, datetime: () => new Date(item().time).toISOString() }, () => applyPipe("relative", new Date(item().time)))),
        () => {
          const it = item(), acts = it.actions ?? [];
          if (!acts.length) return null;
          const done = resolved().get(it.id) ?? it.resolved;
          return untrack(() => {
            if (done) { const a = acts.find((y) => y.id === done); return h("div", { class: "m-notif-actions" }, h(Badge, { tone: "success", dot: true, class: "m-notif-done" }, a?.done ?? a?.label ?? done)); }
            return h("div", { class: "m-notif-actions", role: "group", "aria-label": L("actions", () => t`Actions`) },
              acts.map((a, i) => h(Button, { size: "sm", variant: a.variant ?? (i === 0 ? "primary" : "secondary"), class: "m-notif-act", onClick: () => act(it, a.id) }, a.label)));
          });
        },
        () => (more() > 0 ? untrack(() => h(Button, {
          variant: "ghost", size: "sm", class: "m-notif-more", "aria-expanded": () => String(open()), onClick: () => toggleStack(untrack(r).stack),
        }, () => (open() ? L("less", () => t`Show less`) : labels().more?.(more()) ?? t`+${more()} more`))) : null)),
    ];
    const tools = props.tools === false ? [] : props.tools ?? ["read", "archive", "mute", "snooze"];
    card = h("div", { class: "m-notif-card" },
      h("span", { class: "m-notif-tint", "aria-hidden": "true" }),
      content(),
      dot = h("span", { class: "m-notif-dot", "aria-hidden": "true" }) as HTMLElement,
      tools.length ? h("div", { class: "m-notif-tools", role: "group", "aria-label": () => L("actions", () => t`Actions`) },
        tools.map((k) => k === "read" ? h(IconButton, { size: "sm", variant: "raised", icon: check, label: () => (read() ? L("markUnread", () => t`Mark as unread`) : L("markRead", () => t`Mark as read`)), onClick: () => setRead([untrack(item)], !untrack(read)) })
          : k === "archive" ? h(IconButton, { size: "sm", variant: "raised", icon: inbox, label: () => L("archive", () => t`Archive`), onClick: () => remove(untrack(item), "archive", el) })
          : k === "mute" ? h(IconButton, { size: "sm", variant: "raised", icon: eyeOff, label: () => L("mute", () => t`Mute thread`), onClick: () => remove(untrack(item), "mute", el) })
          : h(IconButton, { size: "sm", variant: "raised", icon: clock, label: () => L("snooze", () => t`Snooze`), onClick: () => remove(untrack(item), "snooze", el) }))) : null) as HTMLElement;
    under = h("div", { class: "m-notif-under", "aria-hidden": "true" },
      h("span", { class: "m-notif-under-read" }, glyph(check)), h("span", { class: "m-notif-under-archive" }, glyph(inbox))) as HTMLElement;
    el = h("article", {
      class: () => cx("m-notif-item", `m-notif-k-${item().kind ?? "system"}`, !read() && "is-unread", more() > 0 && !open() && "is-stacked", child() && "is-child"),
      "data-key": key,
      tabindex: () => (active() === key || (!activeShown() && r().pos === 1) ? "0" : "-1"),
      "aria-labelledby": textId, "aria-describedby": timeId, "aria-posinset": () => r().pos, "aria-setsize": () => r().size,
      onFocusIn: () => active.set(key),
      onKeyDown: (e: KeyboardEvent) => {
        if (e.target !== el) return;
        if (isActivateKey(e)) { e.preventDefault(); openItem(untrack(item), e); }
        else if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); remove(untrack(item), "archive", el); }
      },
      onClick: (e: MouseEvent) => { if (!(e.target as Element).closest?.("button, a, input, label, [role=switch]")) openItem(untrack(item), e); },
    }, under, card) as HTMLElement;
    keepUntilDone(el);
    // the unread dot (and the tint) shrink away when it is read, pop back when unread again
    let wasRead = first.read;
    effect(() => {
      const now = read();
      untrack(() => {
        if (now === wasRead) return;
        wasRead = now;
        if (now) run("dot", dot, DOT_OUT, { duration: 280, easing: "in", fill: "none" });
        else run("dot", dot, [DOT_OUT[1]!, { transform: "scale(1.35)", opacity: 1, offset: 0.6 }, DOT_OUT[0]!], { duration: 360, easing: "out", fill: "none" });
      });
    });
    // swipe: toward the end archives, toward the start toggles read (mirrored in RTL)
    if (props.swipe !== false) {
      let dx = 0;
      swipeable(card, {
        axis: "x", ignore: "button, a, input, label",
        onMove: (p) => {
          dx = p.dx;
          setStyle(card, { transform: `translateX(${dx}px)` });
          const toEnd = isRtl(el) ? dx > 0 : dx < 0;
          under.classList.toggle("is-archive", toEnd);
          under.classList.toggle("is-armed", Math.abs(dx) > SWIPE_AT);
          setStyle(under, { opacity: String(Math.min(1, Math.abs(dx) / SWIPE_AT)) });
        },
        onEnd: (_p, cancelled) => {
          const from = dx, far = !cancelled && Math.abs(dx) > SWIPE_AT, toEnd = isRtl(el) ? dx > 0 : dx < 0, w = card.offsetWidth || 320;
          dx = 0;
          setStyle(card, { transform: null }); setStyle(under, { opacity: null }); under.classList.remove("is-armed");
          if (far && toEnd) {
            gone.add(el);
            const p = run("leave", card, [{ transform: `translateX(${from}px)`, opacity: 1 }, { transform: `translateX(${Math.sign(from) * w}px)`, opacity: 0 }], { duration: 200, easing: "in" });
            void (p ? p.finished : Promise.resolve()).then(() => commitRemove(untrack(item), "archive"));
            return;
          }
          if (moves()) play(card, [{ transform: `translateX(${from}px)` }, { transform: "none" }], { duration: 300, easing: "easeOutBack" });
          if (far) setRead([untrack(item)], !untrack(read));
        },
      });
    }
    if (fresh) { const i = batch++; queueMicrotask(() => { batch = 0; run(first.child ? "expand" : "enter", el, first.child ? UNFOLD : ENTER, { duration: first.child ? 280 : 380, easing: "expo" }, i); }); }
    return el;
  };
  const row = (r: () => Row): unknown => {
    const first = untrack(r);
    if (first.type === "group") {
      const fresh = ready && !quiet && !seen.has(first.key);
      seen.add(first.key);
      if (fresh) flipSoon();
      const el = h("h3", { class: "m-notif-day", "data-key": first.key }, () => groupLabel(r() as GroupRow)) as HTMLElement;
      keepUntilDone(el);
      return el;
    }
    return itemRow(r as () => ItemRow);
  };

  // ---- the panel
  const ctx: NotificationPanelContext = {
    get unread() { return unread(); }, close: () => setOpen(false), markAllRead: markAll, preferences: () => showPrefs(true),
  };
  const prefsOpen = signal(false), moving = signal(false), prefsBuilt = signal(false);
  let gear: HTMLElement | null = null, back: HTMLElement | null = null, main!: HTMLElement, pane: HTMLElement | null = null;
  const showPrefs = (on: boolean): void => {
    if (on === prefsOpen.peek() || !prefsOn) return;
    // the pane's module comes on the first press; the slide starts once it is drawn
    if (!prefsMod.peek()) { void import("./prefs.ts").then((m) => { prefsMod.set(m); showPrefs(on); }); return; }
    prefsBuilt.set(true);
    moving.set(true);
    prefsOpen.set(on);
    queueMicrotask(() => {
      const rtl = isRtl(main), s = rtl ? -1 : 1;
      const a = pane ? run("pane", pane, on ? [{ transform: `translateX(${s * 100}%)` }, { transform: "none" }] : [{ transform: "none" }, { transform: `translateX(${s * 100}%)` }], { duration: 320, easing: "expo" }) : null;
      run("pane", main, on ? [{ transform: "none", opacity: 1 }, { transform: `translateX(${-s * 28}%)`, opacity: 0 }] : [{ transform: `translateX(${-s * 28}%)`, opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 320, easing: "expo" });
      void (a ? a.finished : Promise.resolve()).then(() => { moving.set(false); (on ? back : gear)?.focus(); });
    });
  };
  const empty = (): unknown => {
    if (props.empty === false) return null;
    if (props.empty != null) return props.empty;
    const unreadTab = current()?.id === "unread";
    return untrack(() => h(Empty, { size: "sm", icon: bell, class: "m-notif-empty", title: () => (unreadTab ? L("emptyUnread", () => t`No unread notifications`) : L("empty", () => t`You're all caught up`)) },
      () => L("emptyText", () => t`New notifications will show up here.`)));
  };
  const skeleton = (n: number): unknown[] => Array.from({ length: n }, () => h("div", { class: "m-notif-skel", "aria-hidden": "true" }, h(Skeleton, { shape: "circle", class: "m-notif-skel-av" }), h(Skeleton, { lines: 2, shortLast: true, class: "m-notif-skel-lines" })));
  const header = (): unknown => {
    if (props.header === false) return null;
    if (typeof props.header === "function") return props.header(ctx);
    return h("div", { class: "m-notif-head" },
      h("h2", { class: "m-notif-title", id: titleId }, () => L("title", () => t`Notifications`),
        h("span", { class: () => cx("m-notif-count", !unread() && "is-zero") }, h(CountRoll, { value: unread, hideZero: true }))),
      h("div", { class: "m-notif-head-tools" },
        h(Button, { variant: "ghost", size: "sm", icon: check, class: "m-notif-markall", disabled: () => !unread(), onClick: markAll }, () => L("markAll", () => t`Mark all as read`)),
        prefsOn ? h(IconButton, { icon: settings, class: "m-notif-gear", label: () => L("settings", () => t`Notification settings`), onClick: () => showPrefs(true), ref: (x: HTMLElement) => { gear = x; } }) : null));
  };
  const titleId = uid("m-notif-title"), prefsTitleId = uid("m-notif-prefs");
  const channelLabel = (c: NotificationChannel): string => c === "inApp" ? L("inApp", () => t`In-app`) : c === "push" ? L("push", () => t`Push`) : L("email", () => t`E-mail`);
  const prefsMod = signal<typeof import("./prefs.ts") | null>(null);
  const buildPrefs = (m: typeof import("./prefs.ts")): HTMLElement => m.buildPrefs({
    L: L as (k: string, d: () => string) => string, channels: props.channels ?? ["inApp", "push", "email"],
    kindKeys: [...new Set([...Object.keys(KINDS), ...Object.keys(props.kinds ?? {})])], kindOf, channelLabel, prefs, changePrefs,
    quietHours: props.quietHours !== false, titleId: prefsTitleId, inert: () => (!prefsOpen() && !moving() ? "" : null),
    back: () => showPrefs(false), refs: (p, b) => { pane = p; back = b; },
  });
  const loadingFirst = (): boolean => !!val(props.loading) || (props.source === "manager" && !mgr());
  const buildPanel = (): HTMLElement => {
    let sentinel!: HTMLElement;
    feed = h("div", {
      class: "m-notif-feed", role: "feed", "aria-label": () => L("list", () => t`Notification list`), "aria-busy": () => String(loadingMore() || loadingFirst()),
      onKeyDown: (e: KeyboardEvent) => { if ((e.target as Element).tagName === "ARTICLE") roving(e, keyed().filter((n) => n.tagName === "ARTICLE"), { wrap: false }); },
    }, h(For as never, { each: rows, key: "key", children: (r: () => Row) => row(r) })) as HTMLElement;
    main = h("section", { class: "m-notif-pane", "aria-labelledby": props.header === false ? null : titleId, inert: () => (prefsOpen() && !moving() ? "" : null) },
      header(),
      () => (filters().length > 1 ? untrack(() => h(Tabs, {
        tabs: () => filters().map((f) => ({ id: f.id, label: f.label, badge: f.id === "all" ? undefined : () => all().filter((x) => !isRead(x) && passes(f, x, false)).length })),
        value: () => current()?.id, onChange: chooseFilter, panel: false, variant: "pill", label: () => L("filters", () => t`Notification filters`), class: "m-notif-tabs",
      })) : null),
      h("div", { class: "m-notif-scroll" },
        () => (loadingFirst() ? h("div", { class: "m-notif-skels", role: "status", "aria-label": L("loading", () => t`Loading notifications`) }, skeleton(4)) : null),
        feed,
        () => (!loadingFirst() && !rows().some((x) => x.type === "item") && !loadingMore() ? empty() : null),
        () => (loadingMore() ? h("div", { class: "m-notif-skels", "aria-hidden": "true" }, skeleton(2)) : null),
        sentinel = h("div", { class: "m-notif-end", "aria-hidden": "true" }) as HTMLElement),
      props.footer == null ? null : h("div", { class: "m-notif-foot" }, typeof props.footer === "function" ? (props.footer as (c: NotificationPanelContext) => unknown)(ctx) : props.footer)) as HTMLElement;
    if (props.loadMore) whenVisible(sentinel, (v) => { endVisible = v; if (v) loadNext(); });
    const panel = h("div", {
      class: () => cx("m-notif-panel", prefsOpen() && "is-prefs", moving() && "is-moving"), "data-m-color": colorAttr(props.color),
      onKeyDown: (e: KeyboardEvent) => {
        if (e.key !== "Escape") return;
        if (prefsOpen.peek()) { e.preventDefault(); e.stopPropagation(); showPrefs(false); }
        else if (!props.inline && isOpen()) { e.preventDefault(); setOpen(false); trigger?.focus(); }
      },
    }, main, () => { const m = prefsMod(); return prefsBuilt() && m ? untrack(() => buildPrefs(m)) : null; }) as HTMLElement;
    queueMicrotask(() => { ready = true; });
    return panel;
  };
  let panelEl: HTMLElement | null = null;
  const getPanel = (): HTMLElement => (panelEl ??= runWithOwner(owner, () => untrack(buildPanel)));

  const setOpen = (v: boolean): void => {
    if (v === untrack(isOpen)) return;
    setOpenRaw(v);
    props.onOpenChange?.(v);
  };
  // focus the active item when the panel opens; back to the list when it closes
  effect(() => {
    if (!isOpen() || props.inline) { untrack(() => { if (prefsOpen.peek()) { prefsOpen.set(false); moving.set(false); } }); return; }
    queueMicrotask(() => { const list = keyed().filter((n) => n.tagName === "ARTICLE"); (list.find((n) => n.getAttribute("tabindex") === "0") ?? list[0] ?? feed)?.focus?.(); });
  });

  // ---- new arrivals: bell swing, badge pop, a throttled announcement
  const known = new Set<Id>();
  let primed = false, newest = 0, queued: NotificationItem[] = [], timer = false;
  const flushAnnounce = (): void => {
    timer = false;
    const n = queued.length, items = queued;
    queued = [];
    if (!n) return;
    const one = items[0]!;
    announce(labels().announce?.(n, items) ?? (n === 1 ? t`New notification: ${`${actorNames(one.actors) || one.title || ""} ${one.text ?? ""}`.trim()}` : t`${n} new notifications`));
  };
  effect(() => {
    const list = raw();
    untrack(() => {
      const fresh = list.filter((x) => !known.has(x.id));
      fresh.forEach((x) => known.add(x.id));
      const before = newest;
      for (const x of list) newest = Math.max(newest, +new Date(x.time));
      if (!primed) { primed = props.source !== "manager" || !!mgr.peek(); return; }
      const news = fresh.filter((x) => !isRead(x) && +new Date(x.time) >= before);
      if (!news.length) return;
      if (bellIcon) run("bell", bellIcon, SWING, { duration: 900, easing: "ease-out" });
      if (props.announce !== false) { queued.push(...news); if (!timer) { timer = true; runWithOwner(owner, () => later(flushAnnounce, props.announceDelay ?? 1500)); } }
    });
  });
  let lastUnread = untrack(unread);
  effect(() => {
    const n = unread();
    untrack(() => {
      const grew = n > lastUnread;
      lastUnread = n;
      if (grew && trigger) queueMicrotask(() => { const b = trigger?.querySelector(".m-notif-badge"); if (b) run("badge", b, POP, { duration: 420, easing: "out" }); });
    });
  });

  // ---- inline: the panel in the page
  if (props.inline) return h("div", { class: () => cx("m-notif", "m-notif-inline", val(props.class)) }, getPanel()) as HTMLElement;

  // ---- the bell, its popover and the narrow-screen drawer
  const hasUnread = computed(() => (unread() > 0 ? 1 : 0));
  const max = props.badgeMax ?? 99;
  const badge = props.badge === false ? null : typeof props.badge === "function" ? () => (props.badge as (n: number) => unknown)(unread())
    : h(Badge, { count: hasUnread, size: "xs", variant: "solid", tone: "danger", max, class: "m-notif-badge",
      format: () => h(CountRoll, { value: unread, formatter: (n: number) => (n > max ? `${max}+` : String(n)), class: "m-notif-badge-roll" }) });
  const bellLabel = (): string => { const n = unread(); return n ? labels().bellCount?.(n) ?? t`Notifications, ${n} unread` : L("bell", () => t`Notifications`); };
  if (typeof props.bell === "function" && props.bell.length > 0) {
    const own = props.bell as (c: { readonly unread: number; readonly open: boolean }) => unknown;
    trigger = own({ get unread() { return unread(); }, get open() { return isOpen(); } }) as HTMLElement;
  } else {
    bellIcon = h("span", { class: "m-notif-bell-icon", "aria-hidden": "true" }, iconOf(props.bell ?? bell, "m-notif-bell-glyph")) as HTMLElement;
    trigger = h(IconButton, { icon: bellIcon, label: bellLabel, title: false, class: () => cx("m-notif-bell", unread() && "has-unread"), "aria-expanded": () => String(isOpen()) }, badge) as HTMLElement;
  }
  const pop = h(Popover, {
    trigger, open: () => isOpen() && !narrow(), setOpen: (v: boolean) => setOpen(v), placement: props.placement ?? "bottom-end",
    label: () => L("title", () => t`Notifications`), flush: true, autoFocus: false, closeOnEscape: false, panelClass: "m-notif-pop",
    children: () => getPanel(),
  });
  const sheet = props.narrow === false ? null : h(Drawer, {
    open: () => isOpen() && narrow(), onClose: () => setOpen(false), side: "bottom", size: "lg", label: L("title", () => t`Notifications`), class: "m-notif-sheet",
    children: () => getPanel(),
  });
  return h("span", { class: () => cx("m-notif", val(props.class)) }, pop, sheet) as HTMLElement;
}
