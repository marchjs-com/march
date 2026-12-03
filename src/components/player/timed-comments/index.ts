// TimedComments (march/player): comments pinned to moments of a track, SoundCloud-style. Avatars sit at their times
// along the track above a waveform (the `waveform` slot, or `peaks` drawn as bars by Seekbar); hover or focus shows the
// comment in a bubble; while it plays, the comment at the current time pops up by itself; a press seeks there. Close
// comments gather into one pin with a count (they open as a list). Arrow keys move between pins; a field adds a
// comment at the moment you started typing.
import "./timed-comments.css";
import { signal, computed, effect, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, rest, later, type MaybeFn, type ClassProp, type Handler } from "../../../ui/util.ts";
import { live } from "../../../forms/util.ts";
import { observeSize } from "../../../ui/observe.ts";
import { roving } from "../../../ui/focus.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { formatTime } from "../../../av/index.ts";
import type { MediaPlayer } from "../../../av/types.ts";
import type { ColorToken } from "../../../theme/colors.ts";
import { send } from "../../../icons/glyphs/send.ts";
import { Avatar } from "../../social/avatar/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { Button } from "../../actions/button/index.ts";
import { Badge } from "../../data/badge/index.ts";
import { TextInput } from "../../forms/text-input/index.ts";
import { Seekbar } from "../seekbar/index.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** One comment at a moment. @tr Bir andaki yorum. */
export interface TimedComment {
  id?: string | undefined;
  /** Seconds into the track. @tr Parçadaki saniye. */
  time: number;
  text: string;
  /** Who wrote it. @tr Yazan. */
  name: string;
  /** Picture URL (initials without). @tr Resim adresi. */
  avatar?: string | undefined;
  /** A theme color for the avatar. @tr Avatar için tema rengi. */
  color?: ColorToken | undefined;
}

/** Own texts of TimedComments. @tr TimedComments'in kendi metinleri. */
export interface TimedCommentsLabels {
  /** The pins' toolbar name ("Comments"). */
  comments?: string | undefined;
  /** "{0} comments at {1}". */
  cluster?: string | undefined;
  /** "{0} at {1}: {2}" (name, time, text). */
  pin?: string | undefined;
  /** Field placeholder "Comment at {0}…". */
  placeholder?: string | undefined;
  post?: string | undefined;
}

export interface TimedCommentsProps {
  /** The comments. @tr Yorumlar. */
  comments: MaybeFn<readonly TimedComment[]>;
  /** The player to read and seek (march/av). @tr Okunacak ve sarılacak oynatıcı (march/av). */
  player?: MediaPlayer | undefined;
  /** Current time without a player (seconds). @tr Oynatıcı yokken güncel zaman (saniye). */
  time?: MaybeFn<number | undefined>;
  /** Length without a player (seconds). @tr Oynatıcı yokken süre (saniye). */
  duration?: MaybeFn<number | undefined>;
  /** Without a player: playing, so comments pop up. @tr Oynatıcı yokken: çalıyor mu (yorumlar açılır). */
  playing?: MaybeFn<boolean | undefined>;
  /** Called with the time to go to (a pin, the track). @tr Gidilecek zamanla çağrılır. */
  onSeek?: Handler<[seconds: number]> | undefined;
  /** A waveform node, or `(width) => node` (Seekbar's slot). @tr Dalga biçimi düğümü ya da `(width) => düğüm`. */
  waveform?: unknown;
  /** Peaks 0–1 drawn as bars when there is no `waveform` (default the item's). @tr `waveform` yoksa çubuk çizilen tepeler. */
  peaks?: MaybeFn<readonly number[] | undefined>;
  /** Called with a new comment's text and time; shows the field. @tr Yeni yorumun metni ve zamanıyla çağrılır; alanı gösterir. */
  onAdd?: Handler<[text: string, seconds: number]> | undefined;
  /** The field (default: when `onAdd` is given). @tr Alan (varsayılan: `onAdd` varsa). */
  add?: boolean | undefined;
  /** You, beside the field: `{ name, avatar }`. @tr Alanın yanında siz. */
  me?: { name: string; avatar?: string | undefined } | undefined;
  /** The comment at the current time pops up while playing (default true). @tr Çalarken güncel andaki yorum kendiliğinden açılır (varsayılan true). */
  popup?: boolean | undefined;
  /** How long a popped comment stays (ms, default 3500). @tr Açılan yorumun kalma süresi (ms, varsayılan 3500). */
  popupMs?: number | undefined;
  /** Pins closer than this (px) gather into one (default 28; 0 = never). @tr Bundan yakın iğneler birleşir (px, varsayılan 28; 0 = asla). */
  cluster?: number | undefined;
  /** Read popped comments aloud (polite live region; default false). @tr Açılan yorumları sesli oku (varsayılan false). */
  announce?: boolean | undefined;
  /** Track and avatar size: sm, md (default), lg. @tr Çubuk ve avatar boyutu. */
  size?: MaybeFn<"sm" | "md" | "lg" | undefined>;
  /** Clock text `(seconds) => "1:23"`. @tr Saat metni. */
  format?: ((sec: number) => string) | undefined;
  /** Your own bubble content for a comment. @tr Bir yorum için kendi balon içeriğiniz. */
  renderComment?: ((c: TimedComment) => unknown) | undefined;
  /** Bubbles pop and pins bounce; false (or reduced motion) shows them still. @tr Balonlar açılır, iğneler zıplar; false sabit. */
  motion?: MaybeFn<boolean | undefined>;
  /** Own texts. @tr Kendi metinleriniz. */
  labels?: TimedCommentsLabels | undefined;
  /** Extra classes on the root. @tr Köke eklenen sınıflar. */
  class?: ClassProp;
  [attr: string]: unknown;
}

interface Cluster { key: string; time: number; items: TimedComment[] }
const fill = (s: string, ...a: string[]): string => a.reduce((acc, x, i) => acc.replace(`{${i}}`, x), s);
const AVATAR = { sm: "xs", md: "xs", lg: "sm" } as const;

/** Gather comments whose pins would overlap (`gap` px on a `width` px track). @tr Üst üste binecek yorumları toplar. */
export function clusterComments(list: readonly TimedComment[], duration: number, width: number, gap: number): Cluster[] {
  const sorted = [...list].filter((c) => Number.isFinite(c.time)).sort((a, b) => a.time - b.time);
  const out: Cluster[] = [];
  const px = (s: number): number => (duration > 0 ? (s / duration) * width : 0);
  for (const c of sorted) {
    const last = out[out.length - 1];
    if (last && gap > 0 && width > 0 && px(c.time) - px(last.time) < gap) last.items.push(c);
    else out.push({ key: c.id ?? `${c.time}:${c.name}`, time: c.time, items: [c] });
  }
  return out;
}

/**
 * `<TimedComments player={player} comments={$comments} onAdd={(text, at) => post(text, at)} me={{ name: "Ada" }} />`,
 * `<TimedComments time={$t} duration={245} peaks={peaks} comments={list} onSeek={(s) => ($t = s)} />`.
 */
export function TimedComments(props: TimedCommentsProps): Element {
  const p = props.player;
  const L = (): TimedCommentsLabels => props.labels ?? {};
  const clock = (s: number): string => (props.format ? props.format(s) : formatTime(s));
  const now = computed(() => Math.max(0, (p ? p.time() : val(props.time)) || 0));
  const D = computed(() => Math.max(0, (p ? p.duration() : val(props.duration)) || 0));
  const playing = computed(() => !!(p ? p.playing() : val(props.playing)));
  const width = signal(0);
  const clusters = computed(() => clusterComments(val(props.comments) ?? [], D(), width(), props.cluster ?? 28));
  const open = signal<string | null>(null);      // hovered / focused pin
  const popped = signal<string | null>(null);    // popped while playing
  const shown = computed(() => open() ?? popped());
  const said = signal("");
  const seek = (s: number): void => { if (p) p.seek(s); props.onSeek?.(s); };
  const pct = (s: number): string => `${D() > 0 ? Math.min(100, Math.max(0, (s / D()) * 100)) : 0}%`;

  const edge = (s: number): string | false => { const f = D() > 0 ? s / D() : 0.5; return f < 0.15 ? "is-start" : f > 0.85 ? "is-end" : false; };
  const bubble = (c: Cluster): unknown => h("div", { class: () => cx("m-tc-bubble-at", edge(c.time)) }, h("div", { class: "m-tc-bubble", role: "tooltip", id: `m-tc-${idOf(c)}` },
    c.items.map((it) => h("div", { class: "m-tc-comment" },
      props.renderComment ? props.renderComment(it) : [
        h(Avatar, { name: it.name, src: it.avatar, color: it.color, size: "xs", decorative: true }),
        h("div", { class: "m-tc-body" },
          h("div", { class: "m-tc-who" }, h("b", { class: "m-tc-name" }, it.name), h("span", { class: "m-tc-at" }, clock(it.time))),
          h("p", { class: "m-tc-text" }, it.text)),
      ]))));
  let n = 0;
  const ids = new WeakMap<Cluster, string>();
  const idOf = (c: Cluster): string => { let id = ids.get(c); if (!id) ids.set(c, (id = `${++n}`)); return id; };
  const nameOf = (c: Cluster): string => (c.items.length > 1
    ? fill(L().cluster ?? t`{0} comments at {1}`, String(c.items.length), clock(c.time))
    : fill(L().pin ?? t`{0} at {1}: {2}`, c.items[0]!.name, clock(c.time), c.items[0]!.text));

  let row!: HTMLElement;
  const pins = (): HTMLElement[] => [...row.querySelectorAll<HTMLElement>(".m-tc-pin")];
  const pin = (c: Cluster, i: number): unknown => {
    const first = c.items[0]!;
    const isOpen = (): boolean => shown() === c.key;
    return h("div", { class: () => cx("m-tc-spot", isOpen() && "is-open", popped() === c.key && open() == null && "is-popped"), style: () => ({ "inset-inline-start": pct(c.time) }), "data-key": c.key },
      h(IconButton, {
        class: "m-tc-pin", size: val(props.size) === "lg" ? "md" : "sm", shape: "round", "aria-label": nameOf(c), title: false, tabindex: i === 0 ? "0" : "-1",
        "aria-describedby": () => (isOpen() ? `m-tc-${idOf(c)}` : null),
        onPointerEnter: () => open.set(c.key), onPointerLeave: () => { if (untrack(open) === c.key) open.set(null); },
        onFocusIn: () => open.set(c.key), onFocusOut: () => { if (untrack(open) === c.key) open.set(null); },
        onClick: () => seek(c.time),
      },
      h(Avatar, { name: first.name, src: first.avatar, color: first.color, size: AVATAR[val(props.size) ?? "md"], decorative: true }),
      c.items.length > 1 ? h(Badge, { count: c.items.length, size: "xs", variant: "solid", tone: "primary" }) : null),
      () => (isOpen() ? bubble(c) : null));
  };
  row = h("div", {
    class: "m-tc-pins", role: "toolbar", "aria-label": () => L().comments ?? t`Comments`,
    onKeyDown: (e: KeyboardEvent) => { if (e.key === "Escape") { open.set(null); popped.set(null); return; } roving(e, pins(), { horizontal: true }); },
    onFocusIn: (e: FocusEvent) => { for (const b of pins()) b.setAttribute("tabindex", b === e.target ? "0" : "-1"); },
  }, () => clusters().map(pin)) as HTMLElement;
  observeSize(row, (s) => width.set(s.width));

  // the comment at the current moment pops up while playing (not after a seek: only small steps of time count)
  let prev = untrack(now);
  effect(() => {
    const t1 = now(), was = prev;
    prev = t1;
    if (props.popup === false || !untrack(playing) || t1 <= was || t1 - was > 1.5) return;
    const hit = untrack(clusters).find((c) => c.time > was && c.time <= t1);
    if (!hit) return;
    untrack(() => {
      popped.set(hit.key);
      if (props.announce) said.set(nameOf(hit));
      later(() => { if (untrack(popped) === hit.key) popped.set(null); }, props.popupMs ?? 3500);
      if (still(props.motion)) return;
      queueMicrotask(() => {
        const spot = [...row.querySelectorAll<HTMLElement>(".m-tc-spot")].find((e) => e.getAttribute("data-key") === hit.key);
        const pinEl = spot?.querySelector<HTMLElement>(".m-tc-pin");
        const b = spot?.querySelector<HTMLElement>(".m-tc-bubble");
        if (pinEl) play(pinEl, [{ transform: "translateY(0) scale(1)" }, { transform: "translateY(-6px) scale(1.15)" }, { transform: "translateY(0) scale(1)" }], { duration: 420, easing: "back" });
        if (b) play(b, [{ opacity: 0, transform: "translateY(6px) scale(.92)" }, { opacity: 1, transform: "none" }], { duration: 260, easing: "back" });
      });
    });
  });
  // a bubble opened by hover / focus pops too
  effect(() => {
    const k = open();
    if (!k || untrack(() => still(props.motion))) return;
    queueMicrotask(() => {
      const b = row.querySelector<HTMLElement>(".m-tc-spot.is-open .m-tc-bubble");
      if (b) play(b, [{ opacity: 0, transform: "translateY(4px) scale(.96)" }, { opacity: 1, transform: "none" }], { duration: 180, easing: "out" });
    });
  });

  // add a comment at the moment you started typing
  const draft = signal("");
  const at = signal<number | null>(null);
  const showAdd = props.add ?? !!props.onAdd;
  const submit = (): void => {
    const text = untrack(draft).trim();
    if (!text) return;
    props.onAdd?.(text, untrack(at) ?? untrack(now));
    draft.set("");
    at.set(null);
  };
  const addRow = showAdd ? h("div", { class: "m-tc-add" },
    props.me ? h(Avatar, { name: props.me.name, src: props.me.avatar, size: "sm", decorative: true }) : null,
    h(TextInput, {
      class: "m-tc-field", value: draft, "aria-label": live(() => fill(L().placeholder ?? t`Comment at {0}…`, clock(at() ?? now()))),
      placeholder: live(() => fill(L().placeholder ?? t`Comment at {0}…`, clock(at() ?? now()))),
      setValue: (v: string) => { if (v && untrack(at) == null) at.set(untrack(now)); if (!v) at.set(null); },
      onKeyDown: (e: KeyboardEvent) => { if (e.key === "Enter") { e.preventDefault(); submit(); } },
    }),
    h(Button, { class: "m-tc-post", size: "sm", variant: "primary", icon: send, disabled: () => !draft().trim(), onClick: submit }, () => L().post ?? t`Post`)) : null;

  const size = (): string => val(props.size) ?? "md";
  return h("div", { ...rest(props, OWN), class: () => cx("m-tc", `m-tc-${size()}`, val(props.class)) },
    h("div", { class: "m-tc-track" },
      row,
      h(Seekbar, {
        class: "m-tc-seek", size: props.size, motion: props.motion, format: props.format,
        ...(p ? { player: p } : { value: live(now), duration: D }), onSeek: (s: number) => props.onSeek?.(s),
        ...(props.waveform != null ? { waveform: props.waveform } : {}), ...(props.peaks !== undefined ? { peaks: () => val(props.peaks) } : {}),
      })),
    addRow,
    props.announce ? h("div", { class: "m-tc-live", role: "status", "aria-live": "polite" }, said) : null) as Element;
}

const OWN = ["comments", "player", "time", "duration", "playing", "onSeek", "waveform", "peaks", "onAdd", "add", "me", "popup", "popupMs", "cluster", "announce", "size", "format", "renderComment", "motion", "labels", "class"];
