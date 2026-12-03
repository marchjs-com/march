// TimeDisplay (march/player): the clock of a player: elapsed, remaining, both, or "elapsed / total". A tap switches the
// mode (optional); hours appear when the length needs them; a live stream shows a LIVE badge. Reads a MediaPlayer
// (march/av) or plain `time` / `duration` values. Tabular numerals, so the digits never jitter.
import "./time-display.css";
import { computed, untrack, effect } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, rest, type MaybeFn, type ClassProp, type Handler } from "../../../ui/util.ts";
import { model } from "../../../forms/util.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { formatTime } from "../../../av/time.ts";
import type { MediaPlayer } from "../../../av/types.ts";
import { Button } from "../../actions/button/index.ts";
import { Badge } from "../../data/badge/index.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** What the clock shows. @tr Saatin gösterdiği. */
export type TimeDisplayMode = "total" | "elapsed" | "remaining" | "both";

/** A clock text for a time in seconds: hours when `hours` (or the time) needs them. Used by Seekbar too. */
export const clockText = (sec: number, hours = false): string => formatTime(sec, { hours });

export interface TimeDisplayProps {
  /** The player to read (march/av). Without it, `time` / `duration` / `live` are used. @tr Okunacak oynatıcı (march/av). Yoksa `time` / `duration` / `live` kullanılır. */
  player?: MediaPlayer | undefined;
  /** Current time in seconds (without a player). @tr Güncel zaman, saniye (oynatıcı yokken). */
  time?: MaybeFn<number | undefined>;
  /** Length in seconds (without a player). @tr Süre, saniye (oynatıcı yokken). */
  duration?: MaybeFn<number | undefined>;
  /** A live stream: shows the LIVE badge instead of the clock (without a player). @tr Canlı yayın: saat yerine CANLI rozeti (oynatıcı yokken). */
  live?: MaybeFn<boolean | undefined>;
  /** "total" (default, "1:23 / 4:05"), "elapsed", "remaining" ("−2:42") or "both" ("1:23 · −2:42"); `bind:mode`. @tr "total" (varsayılan, "1:23 / 4:05"), "elapsed", "remaining" ("−2:42") ya da "both" ("1:23 · −2:42"); `bind:mode`. */
  mode?: TimeDisplayMode | undefined;
  /** Called with the new mode after a tap. @tr Dokunuştan sonra yeni kiple çağrılır. */
  onModeChange?: Handler<[mode: TimeDisplayMode]> | undefined;
  /** A tap switches the mode (default true): false draws plain text. @tr Dokunuş kipi değiştirir (varsayılan true): false düz metin çizer. */
  toggle?: boolean | undefined;
  /** The modes a tap walks through (default total → remaining → elapsed). @tr Dokunuşun sırayla geçtiği kipler (varsayılan total → remaining → elapsed). */
  modes?: readonly TimeDisplayMode[] | undefined;
  /** Your own clock text: `(seconds, { hours, remaining }) => text`. @tr Kendi saat metniniz: `(saniye, { hours, remaining }) => metin`. */
  format?: ((sec: number, o: { hours: boolean; remaining: boolean }) => string) | undefined;
  /** Always show hours ("0:01:23"); by default only when the length reaches one hour. @tr Saati hep göster ("0:01:23"); varsayılan yalnız süre bir saati bulunca. */
  hours?: boolean | undefined;
  /** Between elapsed and total (default " / "). @tr Geçen ile toplam arasındaki ayraç (varsayılan " / "). */
  separator?: unknown;
  /** The live badge: true (default), false, or your own node. @tr Canlı rozeti: true (varsayılan), false ya da kendi düğümünüz. */
  liveBadge?: unknown;
  /** sm, md (default) or lg. @tr sm, md (varsayılan) ya da lg. */
  size?: MaybeFn<"sm" | "md" | "lg" | undefined>;
  /** A mode switch slides the digits in; false (or reduced motion) swaps at once. @tr Kip değişimi rakamları kaydırarak getirir; false (ya da azaltılmış hareket) anında değiştirir. */
  motion?: MaybeFn<boolean | undefined>;
  /** Own texts: `elapsed` ("{0} elapsed of {1}"), `remaining`, `live`, `toggle` (the hint). @tr Kendi metinleriniz: `elapsed`, `remaining`, `live`, `toggle` (ipucu). */
  labels?: { elapsed?: string | undefined; remaining?: string | undefined; live?: string | undefined; toggle?: string | undefined } | undefined;
  /** Extra classes on the root. @tr Köke eklenen sınıflar. */
  class?: ClassProp;
  [attr: string]: unknown;
}

const NEXT: readonly TimeDisplayMode[] = ["total", "remaining", "elapsed"];
const fill = (s: string, a: string, b: string): string => s.replace("{0}", a).replace("{1}", b);

/**
 * `<TimeDisplay player={player} />` ("1:23 / 4:05", tap: remaining), `<TimeDisplay time={$t} duration={245} mode="remaining" toggle={false} />`.
 * A live stream (`player.live()` / `live`) shows a LIVE badge.
 */
export function TimeDisplay(props: TimeDisplayProps): unknown {
  const p = props.player;
  const time = computed(() => Math.max(0, (p ? p.time() : val(props.time)) || 0));
  const duration = computed(() => Math.max(0, (p ? p.duration() : val(props.duration)) || 0));
  const live = computed(() => !!(p ? p.live() : val(props.live)));
  const [mode, setMode] = model<TimeDisplayMode>(props, "total", "mode");
  const hours = computed(() => !!props.hours || duration() >= 3600 || time() >= 3600);
  const clock = (sec: number, remaining = false): string => (props.format ? props.format(sec, { hours: hours(), remaining }) : clockText(sec, hours()));
  const left = (): number => Math.max(0, duration() - time());
  const minus = (): string => `−${clock(left(), true)}`;

  const text = computed((): unknown => {
    const m = mode();
    if (m === "elapsed") return clock(time());
    if (m === "remaining") return minus();
    if (m === "both") return [clock(time()), h("span", { class: "m-time-sep", "aria-hidden": "true" }, " · "), minus()];
    return [clock(time()), h("span", { class: "m-time-sep", "aria-hidden": "true" }, props.separator ?? " / "), h("span", { class: "m-time-total" }, clock(duration()))];
  });
  // the full sentence screen readers get on focus (the timer is not live: it would talk every second)
  const sentence = (): string => {
    if (live()) return props.labels?.live ?? t`Live`;
    const m = mode();
    if (m === "remaining") return fill(props.labels?.remaining ?? t`{0} remaining of {1}`, clock(left()), clock(duration()));
    return fill(props.labels?.elapsed ?? t`{0} elapsed of {1}`, clock(time()), clock(duration()));
  };
  const badge = (): unknown => {
    const b = props.liveBadge;
    if (b === false) return null;
    if (b != null && b !== true) return b;
    return h(Badge, { tone: "danger", variant: "solid", pulse: true, class: "m-time-live" }, () => props.labels?.live ?? t`LIVE`);
  };
  const digits = h("span", { class: "m-time-digits", "aria-hidden": "true" }, () => (live() ? badge() : text())) as HTMLElement;
  const cls = (): string => cx("m-time-display", `m-time-${val(props.size) ?? "md"}`, live() && "is-live", val(props.class));
  const attrs = rest(props, OWN);

  // a new mode slides its digits in (not on the first draw)
  let first = true;
  effect(() => {
    mode();
    if (first) { first = false; return; }
    if (!untrack(() => still(props.motion))) play(digits, [{ opacity: 0, transform: "translateY(35%)" }, { opacity: 1, transform: "none" }], { duration: 220, easing: "out" });
  });

  if (props.toggle === false) return h("span", { ...attrs, class: cls, role: "timer", "aria-live": "off", "aria-label": sentence }, digits);
  const cycle = (): void => {
    if (untrack(live)) return;
    const list = props.modes?.length ? props.modes : NEXT;
    const next = list[(list.indexOf(untrack(mode)) + 1) % list.length]!;
    setMode(next);
    props.onModeChange?.(next);
  };
  return h(Button, {
    ...attrs, variant: "ghost", size: "sm", class: cls, onClick: cycle, "aria-live": "off",
    "aria-label": sentence, title: () => (live() ? null : props.labels?.toggle ?? t`Switch time display`),
  }, digits);
}

const OWN = ["player", "time", "duration", "live", "mode", "setMode", "onModeChange", "onChange", "toggle", "modes", "format", "hours", "separator", "liveBadge", "size", "motion", "labels", "class"];
