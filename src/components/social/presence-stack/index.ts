// PresenceStack (march/social): who is here. Overlapping avatars, each in its peer colour (a stable hash of the id →
// palette, or your own), with a ring and a dot for online / idle / away / offline, a typing bubble (TypingIndicator)
// and a "viewing" / "editing" line; "+N" opens a Popover with everyone grouped by state and a Follow action.
// Joins scale and slide into the stack, leaves shrink out (kept until done), a state change cross-fades the ring; all
// on the motion engine (play), so reduced motion, global speed and pause apply. Data from `peers` or a PresenceManager.
import "./presence-stack.css";
import { signal, computed, effect, untrack, onCleanup, createRoot, getOwner, type Signal } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, type MaybeFn, type ClassProp } from "../../../ui/util.ts";
import { peerColor } from "../../../ui/format.ts";
import { roving } from "../../../ui/focus.ts";
import type { ColorToken } from "../../../theme/colors.ts";
import type { Peer } from "../../../managers/presence/index.ts";
import { announce as say } from "../../../managers/announcer/index.ts";
import { still } from "../../../motion/engine/parts.ts";
import { playNamed, type NamedMotion } from "../../../motion/named.ts";
import { Avatar, type AvatarSize } from "../avatar/index.ts";
import { StatusDot, type StatusDotTone } from "../../feedback/status-dot/index.ts";
import { TypingIndicator } from "../typing-indicator/index.ts";
import { Popover } from "../../overlays/popover/index.ts";
import { Button } from "../../actions/button/index.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** A peer's presence: `active` (PresenceManager) is the same as `online`. */
export type PeerState = "online" | "active" | "idle" | "away" | "offline";
/** One person in a PresenceStack. */
export interface PresencePeer {
  id: string;
  name: string;
  /** Picture address (initials on the peer colour without one). */
  src?: string | undefined;
  /** Default online. */
  state?: PeerState | undefined;
  /** Typing now. */
  typing?: boolean | undefined;
  /** What they do: "viewing", "editing" (translated) or any text ("on page 3"). */
  activity?: string | null | undefined;
  /** Own colour instead of the hashed palette colour. */
  color?: ColorToken | undefined;
}
/** A named animation: off, a preset, timing, or your own `(el, phase) => play(…)`. */
export type PresenceMotion = NamedMotion<"enter" | "leave" | "change">;
/** Every text of a PresenceStack. */
export interface PresenceLabels {
  online?: string; idle?: string; away?: string; offline?: string; viewing?: string; editing?: string; typing?: string;
  follow?: string; unfollow?: string; following?: string; title?: string;
  /** Accessible name of the stack. */
  group?: (count: number) => string;
  /** Accessible name of the "+N" button. */
  more?: (rest: number) => string;
  joined?: (name: string) => string;
  left?: (name: string) => string;
}

export interface PresenceStackProps {
  /** The people here (reactive). @tr Burada olanlar (canlı). */
  peers?: MaybeFn<readonly PresencePeer[] | undefined>;
  /** Bind to a PresenceManager (`presence()`): its peers, with `meta` { name, src, typing, activity, color }. @tr Bir PresenceManager'a bağlanır (`presence()`): eşleri, `meta` { name, src, typing, activity, color } ile. */
  presence?: { peers(): readonly Peer[] } | undefined;
  /** Avatars before "+N" (default 4). @tr "+N" öncesindeki avatar sayısı (varsayılan 4). */
  max?: MaybeFn<number | undefined>;
  /** Avatar size: xs, sm, md (default), lg. @tr Avatar boyutu: xs, sm, md (varsayılan), lg. */
  size?: MaybeFn<AvatarSize | undefined>;
  /** stack: overlapping (default) · row: side by side with name and activity under each. @tr stack: üst üste (varsayılan) · row: yan yana, her birinin altında ad ve etkinlik. */
  layout?: MaybeFn<"stack" | "row" | undefined>;
  /** Present people first (online, idle, away, offline); false keeps your order. Default true. @tr Önce burada olanlar (online, idle, away, offline); false sizin sıranızı korur. Varsayılan true. */
  sort?: MaybeFn<boolean | undefined>;
  /** Palette the peer colour is hashed into (default six HADİ colours and two category colours). @tr Eş renginin seçildiği palet (varsayılan altı HADİ rengi ve iki kategori rengi). */
  palette?: readonly ColorToken[] | undefined;
  /** Own colour per peer (wins over the palette; a peer's `color` wins over this). @tr Eş başına kendi renginiz (paletten önce gelir; eşin kendi `color` değeri bundan da önce). */
  colorOf?: ((peer: PresencePeer) => ColorToken | undefined) | undefined;
  /** The state ring around each avatar. Default true. @tr Her avatarın çevresindeki durum halkası. Varsayılan true. */
  ring?: MaybeFn<boolean | undefined>;
  /** The state dot: true (default), false, or `(peer) => node`. @tr Durum noktası: true (varsayılan), false ya da `(peer) => node`. */
  dot?: boolean | ((peer: PresencePeer) => unknown) | undefined;
  /** The typing bubble: true (default), false, or `(peer) => node`. @tr Yazıyor balonu: true (varsayılan), false ya da `(peer) => node`. */
  typing?: boolean | ((peer: PresencePeer) => unknown) | undefined;
  /** The name / activity tag (on hover and focus in a stack, always in a row): true (default), false, or `(peer) => node`. @tr Ad / etkinlik etiketi (yığında üzerine gelince ve odakta, sırada hep): true (varsayılan), false ya da `(peer) => node`. */
  tag?: boolean | ((peer: PresencePeer) => unknown) | undefined;
  /** The "+N" button that opens everyone: true (default), false, or `(rest) => content`. @tr Herkesi açan "+N" düğmesi: true (varsayılan), false ya da `(rest) => içerik`. */
  more?: boolean | ((rest: number) => unknown) | undefined;
  /** A row of the list in the "+N" panel: `(peer, ctx) => node` instead of the built-in one. @tr "+N" panelindeki listenin bir satırı: hazır satır yerine `(peer, ctx) => node`. */
  row?: ((peer: PresencePeer, ctx: { following: boolean; follow(): void }) => unknown) | undefined;
  /** Id of the person you follow (controlled). @tr Takip ettiğiniz kişinin id'si (denetimli). */
  following?: MaybeFn<string | null | undefined>;
  /** Follow (peer) or stop (null); shows the Follow actions. @tr Takip et (eş) ya da bırak (null); verilince Takip et eylemleri görünür. */
  onFollow?: ((peer: PresencePeer | null) => void) | undefined;
  /** A press on an avatar (also when there is no onFollow). @tr Bir avatara basış (onFollow yokken de). */
  onPeerClick?: ((peer: PresencePeer) => void) | undefined;
  /** The "+N" panel opened or closed. @tr "+N" paneli açıldı ya da kapandı. */
  onOpenChange?: ((open: boolean) => void) | undefined;
  /** Say joins and leaves to screen readers ("Ayşe joined"). Default false. @tr Katılanları ve ayrılanları ekran okuyuculara söyler ("Ayşe katıldı"). Varsayılan false. */
  announce?: MaybeFn<boolean | undefined>;
  /** Every text (states, activities, follow, title, accessible names). @tr Bütün metinler (durumlar, etkinlikler, takip, başlık, erişilebilir adlar). */
  labels?: PresenceLabels | undefined;
  /** All motion: false / "none" turns every animation off. @tr Bütün hareket: false / "none" her animasyonu kapatır. */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Join animation (default pop + slide, staggered). @tr Katılma animasyonu (varsayılan büyüyerek kayma, sıralı). */
  enter?: PresenceMotion | undefined;
  /** Leave animation (default shrink out). @tr Ayrılma animasyonu (varsayılan küçülerek çıkış). */
  leave?: PresenceMotion | undefined;
  /** State change: the ring cross-fades (default fade). @tr Durum değişimi: halka çapraz geçer (varsayılan fade). */
  change?: PresenceMotion | undefined;
  /** Play the join animation for the first people too. Default true. @tr İlk gelenler için de katılma animasyonu. Varsayılan true. */
  appear?: boolean | undefined;
  /** Extra class on the root. @tr Köke eklenen sınıf. */
  class?: ClassProp;
}

type State = "online" | "idle" | "away" | "offline";
type Norm = PresencePeer & { state: State };
const STATES: readonly State[] = ["online", "idle", "away", "offline"];
const RANK: Record<State, number> = { online: 0, idle: 1, away: 2, offline: 3 };
const TONE: Record<State, StatusDotTone> = { online: "success", idle: "warn", away: "neutral", offline: "neutral" };


/** The peers of a PresenceManager as PresencePeers (`meta` gives name, src, typing, activity, color). */
export function peersFromPresence(p: { peers(): readonly Peer[] }): PresencePeer[] {
  return p.peers().map((x) => {
    const m = (x.meta ?? {}) as Record<string, unknown>;
    return { id: x.id, name: String(m.name ?? x.id), state: x.state, src: m.src as string | undefined, typing: !!m.typing, activity: (m.activity as string | undefined) ?? null, color: m.color as ColorToken | undefined };
  });
}

const norm = (p: PresencePeer): Norm => ({ ...p, state: !p.state || p.state === "active" ? "online" : p.state });


type Item = { id: string; el: HTMLElement; peer: Signal<Norm>; leaving: boolean; dispose: () => void };

/** `<PresenceStack peers={$peers} following={$follow} onFollow={(p) => $follow = p?.id ?? null} />` */
export function PresenceStack(props: PresenceStackProps): Element {
  const L = (): PresenceLabels => props.labels ?? {};
  const stateText = (s: State): string => L()[s] ?? (s === "online" ? t`Online` : s === "idle" ? t`Idle` : s === "away" ? t`Away` : t`Offline`);
  const activityText = (a: string | null | undefined): string => (!a ? "" : a === "viewing" ? L().viewing ?? t`viewing` : a === "editing" ? L().editing ?? t`editing` : a);
  const typingText = (): string => L().typing ?? t`typing`;
  const own = signal<string | null>(null);
  const following = (): string | null => (props.following !== undefined ? val(props.following) ?? null : own());
  const colorOf = (p: PresencePeer): ColorToken => p.color ?? props.colorOf?.(p) ?? peerColor(p.id, props.palette);
  const off = (): boolean => still(props.motion);

  const all = computed((): Norm[] => {
    const list = (props.peers !== undefined ? val(props.peers) ?? [] : props.presence ? peersFromPresence(props.presence) : []).map(norm);
    return val(props.sort) === false ? list : list.map((p, i) => [p, i] as const).sort((a, b) => RANK[a[0].state] - RANK[b[0].state] || a[1] - b[1]).map((x) => x[0]);
  });
  const max = (): number => Math.max(0, val(props.max) ?? 4);
  const rest = computed(() => Math.max(0, all().length - max()));

  const follow = (p: PresencePeer): void => {
    const next = following() === p.id ? null : p;
    if (props.following === undefined) own.set(next?.id ?? null);
    props.onFollow?.(next);
  };
  const describe = (p: Norm): string => [p.name, stateText(p.state), activityText(p.activity), p.typing ? typingText() : "", following() === p.id ? L().following ?? t`following` : ""].filter(Boolean).join(", ");

  const owner = getOwner();
  const items = new Map<string, Item>();
  let stack!: HTMLElement, root!: HTMLElement;

  // one avatar of the stack; every part reads the peer signal, so a change updates it in place
  const make = (first: Norm): Item => {
    const peer = signal(first);
    const state = computed(() => peer().state);
    const typing = computed(() => !!peer().typing);
    const color = (): ColorToken => colorOf(peer());
    let ringBox!: HTMLElement;
    const ring = (s: State): HTMLElement => h("span", { class: `m-presence-ring is-${s}`, "aria-hidden": "true" }) as HTMLElement;
    const part = (p: boolean | ((x: PresencePeer) => unknown) | undefined, cls: string, draw: () => unknown): unknown =>
      p === false ? null : typeof p === "function" ? h("span", { class: cls }, () => p(peer())) : draw();
    const el = h("button", {
      type: "button", tabindex: "-1",
      class: () => cx("m-presence-item", `is-${state()}`, typing() && "is-typing", following() === peer().id && "is-following"),
      "data-m-color": color, "data-peer": () => peer().id,
      "aria-label": () => describe(peer()),
      "aria-pressed": props.onFollow ? () => String(following() === peer().id) : null,
      onClick: () => { const p = untrack(peer); props.onPeerClick?.(p); if (props.onFollow) follow(p); },
    },
    h("span", { class: "m-presence-face" },
      h("span", { class: () => cx("m-presence-rings", val(props.ring) === false && "is-off"), ref: (x: HTMLElement) => { ringBox = x; } }, ring(untrack(state))),
      h(Avatar, { name: () => peer().name, src: () => peer().src, size: () => val(props.size) ?? "md", color, decorative: true }),
      part(props.dot, "m-presence-dot", () => h(StatusDot, { tone: () => TONE[state()], size: "sm", class: "m-presence-dot" })),
      part(props.typing, "m-presence-typing", () => () => (typing() ? untrack(() => {
        const b = h("span", { class: "m-presence-typing" }, h(TypingIndicator, { names: () => [peer().name], text: false })) as HTMLElement;
        queueMicrotask(() => { if (!off()) playNamed(props.enter, { preset: "pop", from: { scale: 0.4, y: 6 }, duration: 260, easing: "easeOutBack" }, b, "enter"); });
        return b;
      }) : null))),
    part(props.tag, "m-presence-tag", () => h("span", { class: "m-presence-tag", "aria-hidden": "true" },
      h("span", { class: "m-presence-name" }, () => peer().name),
      h("span", { class: "m-presence-activity" }, () => [activityText(peer().activity), typing() ? typingText() : ""].filter(Boolean).join(" · ") || stateText(state()))))) as HTMLElement;
    // state change: the new ring fades in over the old one, which fades out and goes
    let last = first.state;
    effect(() => {
      const s = state();
      if (s === last) return;
      last = s;
      untrack(() => {
        const next = ring(s), old = [...ringBox.children] as HTMLElement[];
        ringBox.append(next);
        if (off()) { old.forEach((o) => o.remove()); return; }
        const spec = props.change;
        playNamed(spec, { preset: "fade", duration: 320, easing: "out" }, next, "change");
        for (const o of old) {
          const p = playNamed(spec, { preset: "fade", duration: 320, easing: "out" }, o, "leave");
          if (p) void p.finished.then(() => o.remove()); else o.remove();
        }
      });
    });
    return { id: first.id, el, peer, leaving: false, dispose: () => {} };
  };

  const leave = (it: Item): void => {
    it.leaving = true;
    it.el.classList.add("is-leaving");
    it.el.setAttribute("tabindex", "-1");
    it.el.setAttribute("aria-hidden", "true");
    const done = (): void => { if (items.get(it.id) === it) items.delete(it.id); it.el.remove(); it.dispose(); };
    const p = off() ? null : playNamed(props.leave, { preset: "pop", from: { scale: 0.3 }, duration: 220, easing: "in" }, it.el, "leave");
    if (p) void p.finished.then(done); else done();
  };

  const known = new Map<string, string>();
  let firstRun = true;
  const tabStop = (): void => {
    const list = focusables();
    if (!list.length) return;
    const active = root.ownerDocument.activeElement;
    const keep = list.includes(active as HTMLElement) ? active : list[0];
    for (const x of list) x.setAttribute("tabindex", x === keep ? "0" : "-1");
  };
  const focusables = (): HTMLElement[] => [
    ...[...root.querySelectorAll<HTMLElement>(".m-presence-item")].filter((x) => !x.classList.contains("is-leaving")),
    ...[...root.querySelectorAll<HTMLElement>(".m-presence-more-btn")].filter((x) => !x.closest(".m-presence-more")?.classList.contains("is-empty")),
  ];

  root = h("div", {
    class: () => cx("m-presence", `m-presence-${val(props.layout) ?? "stack"}`, `m-presence-${val(props.size) ?? "md"}`, val(props.class)),
    role: "group", "aria-label": () => (L().group ?? ((n: number) => t`${n} people here`))(all().length),
    onKeyDown: (e: KeyboardEvent) => { if ((e.target as Element).closest?.(".m-popover-panel")) return; const to = roving(e, focusables(), { horizontal: true }); if (to) tabStop(); },
    onFocusIn: (e: FocusEvent) => { const x = e.target as HTMLElement; if (focusables().includes(x)) for (const f of focusables()) f.setAttribute("tabindex", f === x ? "0" : "-1"); },
  },
  h("span", { class: "m-presence-avatars", ref: (x: HTMLElement) => { stack = x; } }),
  props.more === false ? null : moreButton()) as HTMLElement;

  function moreButton(): unknown {
    const more = props.more;
    const trigger = h("button", { type: "button", class: "m-presence-more-btn", tabindex: "-1", "aria-label": () => (L().more ?? ((n: number) => t`${n} more people`))(rest()) },
      typeof more === "function" ? () => more(rest()) : h(Avatar, { text: () => `+${rest()}`, size: () => val(props.size) ?? "md", class: "m-avatar-more", decorative: true }));
    const list = (): unknown => {
      const people = all();
      return h("div", { class: "m-presence-list" }, STATES.map((s) => {
        const group = people.filter((p) => p.state === s);
        if (!group.length) return null;
        return h("div", { class: `m-presence-group is-${s}`, role: "group", "aria-label": `${stateText(s)} (${group.length})` },
          h("div", { class: "m-presence-group-title", "aria-hidden": "true" }, h(StatusDot, { tone: TONE[s], size: "sm" }), `${stateText(s)} · ${group.length}`),
          group.map((p) => {
            const on = following() === p.id;
            if (props.row) return props.row(p, { following: on, follow: () => follow(p) });
            return h("div", { class: cx("m-presence-row", on && "is-following"), "data-m-color": colorOf(p) },
              h(Avatar, { name: p.name, src: p.src, size: "sm", color: colorOf(p), decorative: true }),
              h("span", { class: "m-presence-row-text" },
                h("span", { class: "m-presence-name" }, p.name),
                h("span", { class: "m-presence-activity" }, p.typing ? h(TypingIndicator, { names: [p.name], variant: "inline", label: () => typingText() }) : activityText(p.activity) || stateText(p.state))),
              props.onFollow ? h(Button, { size: "sm", variant: on ? "primary" : "ghost", shape: "pill", pressed: on, onClick: () => follow(p) }, on ? L().unfollow ?? t`Stop following` : L().follow ?? t`Follow`) : null);
          }));
      }));
    };
    return h("span", { class: () => cx("m-presence-more", rest() === 0 && "is-empty") },
      h(Popover, { trigger, title: () => L().title ?? t`People here`, placement: "bottom-end", width: "sm", flush: true, onOpenChange: (o: boolean) => props.onOpenChange?.(o), children: () => list() }));
  }

  // the stack follows the list: new people enter, gone ones leave (kept until their animation ends), the rest move
  effect(() => {
    const list = all(), shown = list.slice(0, max()), speak = !!val(props.announce);
    untrack(() => {
      const ids = new Set(shown.map((p) => p.id));
      for (const it of items.values()) if (!it.leaving && !ids.has(it.id)) leave(it);
      let ref: ChildNode | null = stack.firstChild, fresh = 0;
      for (const p of shown) {
        let it = items.get(p.id);
        if (it && it.leaving) { it.el.remove(); it.dispose(); items.delete(p.id); it = undefined; }
        if (it) it.peer.set(p);
        else {
          // each avatar in its own scope under the component (not under this effect's run), disposed when it leaves
          it = createRoot((dispose) => { const x = make(p); x.dispose = dispose; return x; }, owner);
          items.set(p.id, it);
          if ((!firstRun || props.appear !== false) && !off()) { const el = it.el, i = fresh++; queueMicrotask(() => playNamed(props.enter, { preset: "pop", from: { x: -10, scale: 0.5 }, duration: 380, easing: "easeOutBack" }, el, "enter", i)); }
        }
        if (it.el === ref) ref = ref.nextSibling; else stack.insertBefore(it.el, ref);
      }
      // joins and leaves of the whole list (not moves into "+N")
      const now = new Set(list.map((p) => p.id));
      if (!firstRun && speak) {
        for (const p of list) if (!known.has(p.id)) say((L().joined ?? ((n: string) => t`${n} joined`))(p.name));
        for (const [id, name] of known) if (!now.has(id)) say((L().left ?? ((n: string) => t`${n} left`))(name));
      }
      known.clear(); for (const p of list) known.set(p.id, p.name);
      firstRun = false;
      queueMicrotask(tabStop);
    });
  });
  onCleanup(() => { for (const it of items.values()) it.dispose(); items.clear(); });
  return root;
}
