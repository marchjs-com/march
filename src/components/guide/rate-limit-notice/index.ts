// RateLimitNotice (march/guide): "Too many attempts. Try again in 0:42". It counts down from `retryAfter` (seconds,
// e.g. a 429's Retry-After header, or a Date) or from a march/managers/rate quota that ran out, on an injected clock,
// with a ring or a bar that runs down. The action it guards goes inside: its buttons and fields are disabled until
// then and point at the notice (aria-describedby). When the time comes it clears itself, calls `onReady` and says
// "You can try again now." politely. Inline (a line next to the action) or banner (an Alert above a form); tones.
//
//   <RateLimitNotice retryAfter={$retry} onReady={() => $retry = null}><Button type="submit">Sign in</Button></RateLimitNotice>
//   <RateLimitNotice quota={rateLimit().quota("otp", { limit: 3, per: "1m" })} look="banner" />
import "./rate-limit-notice.css";
import { signal, computed, effect, untrack, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, uid, icon, type MaybeFn, type ClassProp, type Handler } from "../../../ui/util.ts";
import { play, type Played } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { clock as clockIcon } from "../../../icons/glyphs/clock.ts";
import { Alert } from "../../feedback/alert/index.ts";
import { Progress } from "../../feedback/progress/index.ts";
import { ProgressRing } from "../../data/progress-ring/index.ts";
import { LiveStatus } from "../../feedback/live-status/index.ts";
import { waitClock, readClock, waitText, nextSecond, type WaitClockFn } from "../wait-clock.ts";
import type { Quota } from "../../../managers/rate/index.ts";
import type { IconProp } from "../../../icons/types.ts";
import type { ColorToken } from "../../../theme/colors.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** Own texts of a RateLimitNotice. */
export interface RateLimitNoticeLabels {
  /** The line with the wait (default "Too many attempts. Try again in 0:42"). */
  message?: ((time: string, seconds: number) => string) | undefined;
  /** The banner's bold first line (default none: the message says it all). */
  title?: string | undefined;
  /** Said when the wait is over (default "You can try again now."). */
  ready?: string | undefined;
}

/** How the notice comes and goes: "rise" (default), "fade", "none" / false, or your own `(el, shown) => playback`. */
export type RateLimitNoticeMotion = "rise" | "fade" | "none" | false | ((el: HTMLElement, shown: boolean) => Played | void);

export interface RateLimitNoticeProps {
  /** How long to wait: seconds from now (a 429's Retry-After) or the Date it ends; null / 0 clears it. A new value starts a new wait. @tr Ne kadar beklenecek: şimdiden saniye (429'un Retry-After'ı) ya da bittiği Date; null / 0 temizler. Yeni değer yeni bir bekleme başlatır. */
  retryAfter?: MaybeFn<number | Date | null | undefined>;
  /** A march/managers/rate quota: while it has nothing left, the notice waits for `resetIn()`. @tr march/managers/rate kotası: hiç hakkı kalmadığında bildirim `resetIn()` kadar bekler. */
  quota?: Quota | undefined;
  /** The clock: `() => epoch ms` or `() => Date` (default Date.now). Server time or a test clock; one that reads a signal moves the countdown at once. @tr Saat: `() => epoch ms` ya da `() => Date` (varsayılan Date.now). Sunucu saati ya da test saati; sinyal okuyan saat geri sayımı anında ilerletir. */
  now?: WaitClockFn;
  /** "inline" (default: a line next to the action) or "banner" (an Alert above a form). @tr "inline" (varsayılan: eylemin yanında bir satır) ya da "banner" (formun üstünde bir Alert). */
  look?: MaybeFn<"inline" | "banner" | undefined>;
  /** What runs down: "ring" (default inline), "bar" (default banner) or false (only the text). @tr Azalan gösterge: "ring" (inline varsayılanı), "bar" (banner varsayılanı) ya da false (yalnız metin). */
  indicator?: MaybeFn<"ring" | "bar" | false | undefined>;
  /** Colour: "warn" (default), "danger", "info" or "neutral". @tr Renk: "warn" (varsayılan), "danger", "info" ya da "neutral". */
  tone?: MaybeFn<"warn" | "danger" | "info" | "neutral" | undefined>;
  /** Disable the buttons and fields inside until the wait is over (default true). @tr Bekleme bitene dek içerideki düğmeleri ve alanları devre dışı bırakır (varsayılan true). */
  guard?: boolean | undefined;
  /** Called once when the wait is over. @tr Bekleme bitince bir kez çağrılır. */
  onReady?: Handler<[]> | undefined;
  /** Own texts: `message(time, seconds)`, `title`, `ready`. @tr Kendi metinlerin: `message(time, seconds)`, `title`, `ready`. */
  labels?: RateLimitNoticeLabels | undefined;
  /** The banner's icon (default: the tone's), `null` none. @tr Bannerın ikonu (varsayılan: tonunki), `null` yok. */
  icon?: IconProp;
  /** How the notice comes and goes: "rise" (default), "fade", "none" / false, or `(el, shown) => playback`. @tr Bildirimin gelip gidişi: "rise" (varsayılan), "fade", "none" / false ya da `(el, shown) => playback`. */
  motion?: MaybeFn<RateLimitNoticeMotion | undefined>;
  /** Extra classes on the root. @tr Köke eklenen sınıflar. */
  class?: ClassProp;
  /** The action it guards (a submit button, a "Send code again" link button). @tr Koruduğu eylem (gönder düğmesi, "Kodu yeniden gönder" düğmesi). */
  children?: unknown;
}

const CONTROLS = "button, input, select, textarea, [role=button]";
const HELD = "data-m-rate-held";

/**
 * A wait after too many attempts, with its countdown and the action it holds back.
 * `<RateLimitNotice retryAfter={42} onReady={…}><Button>Send code again</Button></RateLimitNotice>`
 */
export function RateLimitNotice(props: RateLimitNoticeProps): Element {
  const id = uid("m-rate");
  const end = signal<number | null>(null);
  let from = 0;
  const begin = (ms: number): void => { const t = readClock(props.now); from = t; end.set(ms > 0 ? t + ms : null); };
  // a new retryAfter starts a new wait (seconds from now, or the Date it ends)
  effect(() => {
    const r = val(props.retryAfter);
    untrack(() => {
      if (r == null || r === 0) { end.set(null); return; }
      if (r instanceof Date) { const t = readClock(props.now); from = t; end.set(r.getTime() > t ? r.getTime() : null); return; }
      begin(Number(r) * 1000);
    });
  });
  // a quota that ran out waits until a unit frees up
  if (props.quota) {
    const q = props.quota;
    effect(() => { if (q.remaining() === 0) untrack(() => { const ms = q.resetIn(); if (ms > 0 && end.peek() == null) begin(ms); }); });
  }
  const time = waitClock(props.now, (t) => { const e = end(); return e == null ? null : nextSecond(t, e); });
  const left = (): number => { const e = end(); return e == null ? 0 : Math.max(0, e - time()); };
  const waiting = computed(() => left() > 0);
  const tone = (): string => val(props.tone) ?? "warn";
  const look = (): string => val(props.look) ?? "inline";
  const indicator = (): string | false => { const i = val(props.indicator); return i === undefined ? (look() === "banner" ? "bar" : "ring") : i; };
  const message = (): string => { const ms = left(), s = Math.ceil(ms / 1000); return props.labels?.message?.(waitText(ms), s) ?? t`Too many attempts. Try again in ${waitText(ms)}`; };
  const moving = (): boolean => !still(props.motion as MaybeFn<unknown>);
  // what screen readers hear: the message once when a wait starts, "ready" once when it ends; never every second
  const said = signal("");

  const fraction = (): number => { const e = end(); return e == null || e <= from ? 0 : (left() / (e - from)) * 100; };
  const meter = (): unknown => {
    const kind = indicator();
    if (kind === "ring") return h("span", { class: "m-rate-ring", "aria-hidden": "true" },
      h(ProgressRing, { value: fraction, size: 20, thickness: 3, format: () => "", color: tone() as ColorToken, animate: () => (moving() ? { duration: 1000, easing: "linear", enter: false } : false) }));
    if (kind === "bar") return h(Progress, { class: "m-rate-bar", value: fraction, size: "sm", decorative: true, smooth: moving(), color: tone() as ColorToken });
    // no meter: the inline line keeps a small clock (or your icon)
    return look() === "banner" || props.icon === null ? null : icon(props.icon ?? clockIcon, "m-rate-icon");
  };
  const text = h("span", { class: "m-rate-text", id }, message);
  const notice = h("div", { class: "m-rate-notice", hidden: "" },
    () => (look() === "banner"
      ? h(Alert, { tone: tone, role: "note", class: "m-rate-alert", icon: props.icon, title: props.labels?.title, action: meter(), actionPlacement: "below" }, text)
      : [meter(), text])) as HTMLElement;
  const slot = props.children != null ? h("div", { class: "m-rate-slot" }, props.children) as HTMLElement : null;
  const root = h("div", { class: () => cx("m-rate", `m-rate-${look()}`, `m-rate-${tone()}`, waiting() && "is-waiting", val(props.class)) },
    notice, slot, h(LiveStatus, { visible: false, class: "m-rate-said", text: said })) as HTMLElement;

  // hold the guarded controls: disabled and described by the notice while waiting; given back as they were
  const hold = (on: boolean): void => {
    if (!slot || props.guard === false) return;
    for (const el of slot.querySelectorAll<HTMLElement>(CONTROLS)) {
      const desc = (el.getAttribute("aria-describedby") ?? "").split(/\s+/).filter((x) => x && x !== id);
      if (on && !el.hasAttribute(HELD)) {
        const field = el as HTMLButtonElement;
        if (field.disabled || el.getAttribute("aria-disabled") === "true") continue;
        el.setAttribute(HELD, "");
        if ("disabled" in el) field.disabled = true; else el.setAttribute("aria-disabled", "true");
        el.setAttribute("aria-describedby", [...desc, id].join(" "));
      } else if (!on && el.hasAttribute(HELD)) {
        el.removeAttribute(HELD);
        if ("disabled" in el) (el as HTMLButtonElement).disabled = false; else el.removeAttribute("aria-disabled");
        if (desc.length) el.setAttribute("aria-describedby", desc.join(" ")); else el.removeAttribute("aria-describedby");
      }
    }
  };

  let shown = false, playing: Played | void;
  effect(() => {
    const on = waiting();
    untrack(() => {
      hold(on);
      if (on === shown) return;
      shown = on;
      // set a moment later: a live region that has just been added is not read otherwise
      if (on) { const msg = message(); queueMicrotask(() => said.set(msg)); }
      else if (end() != null) { said.set(props.labels?.ready ?? t`You can try again now.`); end.set(null); props.onReady?.(); }
      playing?.cancel?.();
      const m = val(props.motion) ?? "rise";
      if (on) notice.hidden = false;
      if (!moving() || !notice.isConnected) { notice.hidden = !on; return; }
      const off = m === "fade" ? { opacity: 0 } : { opacity: 0, transform: "translateY(-6px)" };
      playing = typeof m === "function" ? m(notice, on) : play(notice, on ? [off, { opacity: 1, transform: "none" }] : [{ opacity: 1, transform: "none" }, off], { duration: on ? 240 : 160, easing: on ? "out" : "in" });
      if (!on) { const p = playing; void (p?.finished ?? Promise.resolve()).then(() => { if (p === playing && !waiting()) notice.hidden = true; }, () => {}); }
    });
  });
  onCleanup(() => hold(false));
  return root;
}

