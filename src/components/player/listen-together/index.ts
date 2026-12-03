// ListenTogether (march/player): the face of march/av/sync. Who is listening (avatars), whether you are in step with
// the host ("In sync", or how many ms off), an invite link, the host's "only I control" switch, and a row of reactions
// that burst up over the bar for everyone in the room. Give it a `player` and a `room`; it starts listenTogether()
// itself (or takes one you made with `sync`).
import "./listen-together.css";
import { signal, computed, untrack, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, rest, later, type MaybeFn, type ClassProp, type Handler } from "../../../ui/util.ts";
import { live } from "../../../forms/util.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { listenTogether, type ListenTogether as SyncRoom, type ListenTogetherOptions, type SyncReaction, type SyncStatus } from "../../../av/sync.ts";
import type { MediaPlayer } from "../../../av/types.ts";
import { mediaPlayer } from "../../../av/index.ts";
import { users } from "../../../icons/glyphs/users.ts";
import { play as playIcon } from "../../../icons/glyphs/play.ts";
import { AvatarGroup } from "../../social/avatar-group/index.ts";
import { ReactionPicker } from "../../social/reaction-picker/index.ts";
import { MomentShare } from "../moment-share/index.ts";
import { Badge } from "../../data/badge/index.ts";
import { Toggle } from "../../forms/toggle/index.ts";
import { Button } from "../../actions/button/index.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** Own texts of ListenTogether. @tr ListenTogether'ın kendi metinleri. */
export interface ListenTogetherLabels {
  /** "{0} listening". */
  listening?: string | undefined;
  alone?: string | undefined;
  host?: string | undefined;
  syncing?: string | undefined;
  inSync?: string | undefined;
  /** "{0} ms off". */
  drift?: string | undefined;
  hostOnly?: string | undefined;
  invite?: string | undefined;
  /** The invite panel's title. */
  inviteTitle?: string | undefined;
  join?: string | undefined;
  you?: string | undefined;
  reactions?: string | undefined;
  /** "{0} reacted {1}" (spoken when announce is on). */
  reacted?: string | undefined;
}

export interface ListenTogetherProps {
  /** The player kept in step (march/av); without it a silent stand-in (previews). @tr Eşzamanlı tutulan oynatıcı (march/av); yoksa sessiz bir yedek (önizleme). */
  player?: MediaPlayer | undefined;
  /** Room name: everyone with the same name listens together. @tr Oda adı: aynı adı kullanan herkes birlikte dinler. */
  room?: string | undefined;
  /** A march/channel channel, a WebSocket URL or `{ send, listen }` (default: the other tabs of this site). @tr Bir kanal, WebSocket adresi ya da `{ send, listen }` (varsayılan: bu sitenin diğer sekmeleri). */
  transport?: ListenTogetherOptions["transport"];
  /** A room you started with listenTogether() (then room / transport / name are not used). @tr listenTogether() ile başlattığınız oda. */
  sync?: SyncRoom | undefined;
  /** Your name. @tr Adınız. */
  name?: string | undefined;
  /** Your picture (URL). @tr Resminiz. */
  avatar?: string | undefined;
  /** Claim the host role when joining. @tr Katılırken ev sahibi ol. */
  host?: boolean | undefined;
  /** More listenTogether() options (tolerance, hardSeek, nudge, heartbeat, presence, id). @tr Diğer listenTogether() seçenekleri. */
  options?: Partial<ListenTogetherOptions> | undefined;
  /** Avatars before "+N" (default 5). @tr "+N" öncesi avatar sayısı (varsayılan 5). */
  max?: MaybeFn<number | undefined>;
  /** The sync status chip: true (default), false, or `(status, driftMs) => node`. @tr Eşzamanlama çipi: true, false ya da kendi düğümünüz. */
  status?: boolean | ((status: SyncStatus, drift: number) => unknown) | undefined;
  /** The invite button (default true). @tr Davet düğmesi (varsayılan true). */
  invite?: boolean | undefined;
  /** The page the invite link opens (default the current address). @tr Davet bağlantısının açtığı sayfa (varsayılan geçerli adres). */
  inviteUrl?: MaybeFn<string | undefined>;
  /** The host's "only the host controls" switch (default true). @tr Ev sahibinin "yalnız ev sahibi yönetir" anahtarı (varsayılan true). */
  hostControls?: boolean | undefined;
  /** The reactions row: emoji (default the quick reactions) or false. @tr Tepki satırı: emojiler ya da false. */
  reactions?: readonly string[] | false | undefined;
  /** How a reaction bursts: your own `(layer, reaction) => void`, or false for none. @tr Tepkinin nasıl patladığı: kendi fonksiyonunuz ya da false. */
  burst?: ((layer: HTMLElement, r: SyncReaction) => void) | false | undefined;
  /** Read others' reactions aloud (polite; default false). @tr Diğerlerinin tepkilerini sesli oku (varsayılan false). */
  announce?: boolean | undefined;
  /** Reactions float up and the status chip pops; false (or reduced motion) keeps them still. @tr Tepkiler yükselir; false sabit tutar. */
  motion?: MaybeFn<boolean | undefined>;
  /** Own texts. @tr Kendi metinleriniz. */
  labels?: ListenTogetherLabels | undefined;
  /** Called with every reaction (yours too). @tr Her tepkiyle çağrılır. */
  onReaction?: Handler<[r: SyncReaction]> | undefined;
  /** Gets the room (listenTogether handle). @tr Odayı alır. */
  onReady?: Handler<[room: SyncRoom]> | undefined;
  /** Extra classes on the root. @tr Köke eklenen sınıflar. */
  class?: ClassProp;
  [attr: string]: unknown;
}

const fill = (s: string, ...a: string[]): string => a.reduce((acc, x, i) => acc.replace(`{${i}}`, x), s);
const TONE: Record<SyncStatus, "neutral" | "info" | "success" | "warn" | "primary"> = { alone: "neutral", host: "primary", syncing: "info", "in-sync": "success", drifting: "warn" };

/** `<ListenTogether player={player} room="friday-mix" name="Ada" />` @tr Birlikte dinleme çubuğu. */
export function ListenTogether(props: ListenTogetherProps): Element {
  const L = (): ListenTogetherLabels => props.labels ?? {};
  const own = !props.sync;
  const player: MediaPlayer = props.player ?? mediaPlayer(null, { duration: 180, manager: false });
  const room: SyncRoom = props.sync ?? listenTogether(player, {
    ...props.options, room: props.room ?? props.options?.room ?? "listen", transport: props.transport ?? props.options?.transport,
    name: props.name ?? props.options?.name, avatar: props.avatar ?? props.options?.avatar, host: props.host ?? props.options?.host,
  });
  if (own) onCleanup(room.dispose);
  props.onReady?.(room);

  const people = computed(() => room.listeners().map((l) => ({ name: l.me ? (l.name ? `${l.name} (${L().you ?? t`you`})` : L().you ?? t`You`) : l.name || t`Listener`, ...(l.avatar ? { src: l.avatar } : {}) })));
  const hostName = computed(() => room.listeners().find((l) => l.host)?.name ?? "");
  const statusText = (): string => {
    const s = room.status();
    if (s === "alone") return L().alone ?? t`Only you`;
    if (s === "host") return L().host ?? t`You lead`;
    if (s === "syncing") return L().syncing ?? t`Syncing…`;
    if (s === "in-sync") return L().inSync ?? t`In sync`;
    const d = room.drift();
    return fill(L().drift ?? t`{0} ms off`, `${d > 0 ? "+" : "−"}${Math.abs(d)}`);
  };

  // reactions burst up over the bar
  const said = signal("");
  const layer = h("div", { class: "m-lt-burst", "aria-hidden": "true" }) as HTMLElement;
  const burst = (r: SyncReaction): void => {
    if (props.burst === false) return;
    if (props.burst) { props.burst(layer, r); return; }
    const x = 8 + Math.random() * 84;
    const el = h("span", { class: cx("m-lt-pop", r.me && "is-me"), style: { "inset-inline-start": `${x}%` } },
      h("span", { class: "m-lt-pop-emoji" }, r.emoji), r.name && !r.me ? h("span", { class: "m-lt-pop-name" }, r.name) : null) as HTMLElement;
    layer.appendChild(el);
    if (untrack(() => still(props.motion))) { later(() => el.remove(), 1200); return; }
    const drift = (Math.random() - 0.5) * 40;
    play(el, [
      { opacity: 0, transform: "translate(0, 0) scale(.4)" },
      { opacity: 1, transform: `translate(${drift * 0.3}px, -28px) scale(1.15)`, offset: 0.2 },
      { opacity: 1, transform: `translate(${drift * 0.7}px, -70px) scale(1)`, offset: 0.7 },
      { opacity: 0, transform: `translate(${drift}px, -110px) scale(.9)` },
    ], { duration: 1600, easing: "out" }).finished.then(() => el.remove(), () => el.remove());
  };
  const offReact = room.onReaction((r) => {
    burst(r);
    if (props.announce && !r.me) said.set(fill(L().reacted ?? t`{0} reacted {1}`, r.name || t`Listener`, r.emoji));
    props.onReaction?.(r);
  });
  onCleanup(offReact);

  const chip = (): unknown => {
    if (props.status === false) return null;
    if (typeof props.status === "function") return props.status(room.status(), room.drift());
    return h(Badge, { class: "m-lt-status", tone: () => TONE[room.status()], dot: true, pulse: live(() => room.status() === "syncing") }, statusText);
  };
  const shareUrl = computed(() => room.inviteUrl(val(props.inviteUrl) ?? globalThis.location?.href ?? ""));

  return h("div", { ...rest(props, OWN), class: () => cx("m-lt", `is-${room.status()}`, val(props.class)), role: "group", "aria-label": () => fill(L().listening ?? t`{0} listening`, String(room.listeners().length)) },
    layer,
    h("div", { class: "m-lt-main" },
      h(AvatarGroup, { names: people, max: () => val(props.max) ?? 5, size: "sm", label: (n: number) => fill(L().listening ?? t`{0} listening`, String(n)) }),
      h("div", { class: "m-lt-text" },
        h("span", { class: "m-lt-count" }, () => fill(L().listening ?? t`{0} listening`, String(room.listeners().length))),
        h("span", { class: "m-lt-host" }, () => (hostName() && !room.isHost() ? hostName() : ""))),
      h("div", { class: "m-lt-side" },
        chip,
        () => (room.blocked() ? h(Button, { class: "m-lt-join", size: "sm", variant: "primary", icon: playIcon, onClick: () => void player.play() }, () => L().join ?? t`Tap to join`) : null),
        props.invite !== false ? h(MomentShare, {
          class: "m-lt-invite", url: shareUrl, player, startAt: false, icon: users,
          trigger: L().invite ?? t`Invite`, labels: { title: L().inviteTitle ?? t`Invite to listen together` },
        }) : null)),
    props.reactions === false && props.hostControls === false ? null : h("div", { class: "m-lt-bar" },
      props.reactions !== false ? h(ReactionPicker, { class: "m-lt-react", emojis: props.reactions ?? undefined, label: () => L().reactions ?? t`React`, pop: !untrack(() => still(props.motion)), onPick: (e: string) => room.react(e) }) : null,
      props.hostControls !== false ? h(Toggle, {
        class: "m-lt-hostonly", value: live(room.hostOnly), disabled: live(() => !room.isHost()),
        setValue: (v: boolean | null) => room.setHostOnly(!!v), label: live(() => L().hostOnly ?? t`Only the host controls`),
      }) : null),
    props.announce ? h("div", { class: "m-lt-live", role: "status", "aria-live": "polite" }, said) : null) as Element;
}

const OWN = ["player", "room", "transport", "sync", "name", "avatar", "host", "options", "max", "status", "invite", "inviteUrl", "hostControls", "reactions", "burst", "announce", "motion", "labels", "onReaction", "onReady", "class"];
