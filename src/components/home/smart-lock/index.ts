// SmartLock (march/home): a door lock. Locked, it shows a big closed padlock and opening it needs a hold (HoldButton's
// ring fills while held, so a pocket press does not open the door); unlocked, the shackle springs open, a Lock button
// closes it at once and, with autoLock, a countdown says when it locks itself again. Both actions are promise hooks:
// while one runs the lock says "Unlocking…", a failure shows as "Jammed" with the reason. Battery and the last event
// ("Ayşe unlocked it · 2 min ago") sit under it.
//
// READ prop locked (bind), name, battery, autoLock, lastEvent, hold, onLock, onUnlock, disabled, labels, motion
// STATE locked (local when not bound), busy, error, seconds left (auto-lock)
// DERIVE the state word, battery tone
// COMPOSE HoldButton (unlock), Button (lock), Badge (battery, state)
// TIMER second (secondBeat: auto-lock countdown, only while unlocked and visible)
// ANIMATE the shackle opens and closes (play), the padlock shakes on a failure
// FORMAT duration, relative time
// EMIT onLock, onUnlock
// TRANSLATE every text
import "./smart-lock.css";
import { signal, computed, effect, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages, locale } from "../../../core/i18n.ts";
import { val, cx, uid, type MaybeFn, type ClassProp } from "../../../core/util.ts";
import { model } from "../../../forms/util.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { secondBeat } from "../../../ui/clock.ts";
import { errorText } from "../../../ui/format.ts";
import { defineIcon, svgIcon } from "../../../icons/svg.ts";
import { lock as lockIcon } from "../../../icons/glyphs/lock.ts";
import { HoldButton } from "../../confirm/hold-button/index.ts";
import { Button } from "../../actions/button/index.ts";
import { Badge } from "../../data/badge/index.ts";
import tr from "./tr.ts";

messages("tr", tr);

const openLock = defineIcon("lock-open", ["b:4,11,16,10,2", "M8 11V7a4 4 0 0 1 7.8-1.3"]);

/** Who did what last, and when. @tr Son olarak kim ne yaptı ve ne zaman. */
export interface LockEvent { who?: string | undefined; action: "locked" | "unlocked"; at: number | Date }

/** Own texts. @tr Kendi metinler. */
export interface SmartLockLabels {
  locked?: string | undefined;
  unlocked?: string | undefined;
  locking?: string | undefined;
  unlocking?: string | undefined;
  jammed?: string | undefined;
  hold?: string | undefined;
  holdHint?: string | undefined;
  lock?: string | undefined;
  battery?: ((percent: number) => string) | undefined;
  autoLock?: ((seconds: number) => string) | undefined;
  event?: ((e: LockEvent, when: string) => string) | undefined;
}

export interface SmartLockProps {
  /** Locked; `bind:locked` (default true). @tr Kilitli; `bind:locked` (varsayılan true). */
  locked?: MaybeFn<boolean | undefined>;
  /** Writes the state back (`bind:locked`). @tr Durumu geri yazar (`bind:locked`). */
  setLocked?: ((v: boolean) => void) | undefined;
  /** The door's name ("Front door"). @tr Kapının adı ("Ön kapı"). */
  name?: MaybeFn<string | undefined>;
  /** Battery 0–100. @tr Pil 0–100. */
  battery?: MaybeFn<number | undefined>;
  /** Seconds after which an unlocked door locks itself (0 / unset: never). @tr Açık kapının kendini kilitlediği saniye (0 / boş: hiç). */
  autoLock?: MaybeFn<number | undefined>;
  /** The last event under the lock. @tr Kilidin altında son olay. */
  lastEvent?: MaybeFn<LockEvent | undefined>;
  /** How long to hold to unlock, ms (default 900). @tr Açmak için basılı tutma süresi, ms (varsayılan 900). */
  hold?: number | undefined;
  /** Locks it (a promise: busy until it settles, a rejection shows "Jammed"). @tr Kilitler (bir promise: bitene dek meşgul, reddedilirse "Sıkıştı"). */
  onLock?: (() => unknown) | undefined;
  /** Unlocks it (a promise as onLock). @tr Kilidi açar (onLock gibi bir promise). */
  onUnlock?: (() => unknown) | undefined;
  /** Cannot be used. @tr Kullanılamaz. */
  disabled?: MaybeFn<boolean | undefined>;
  /** Own texts. @tr Kendi metinler. */
  labels?: SmartLockLabels | undefined;
  /** false / "none": the shackle switches without motion (reduced motion does the same). @tr false / "none": kilit dili animasyonsuz değişir (azaltılmış hareket de aynısını yapar). */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Extra classes. @tr Ek sınıflar. */
  class?: ClassProp;
}

/** `<SmartLock bind:locked={$locked} name="Front door" battery={64} autoLock={30} onUnlock={() => api.unlock()} />` */
export function SmartLock(props: SmartLockProps): Element {
  const L = (): SmartLockLabels => props.labels ?? {};
  const [locked, setLocked] = model<boolean>(props, true, "locked");
  const busy = signal<"locking" | "unlocking" | null>(null), error = signal<string | null>(null), openedAt = signal<number | null>(null);
  const tick = secondBeat();
  const state = computed(() => (busy() ?? (error() ? "jammed" : locked() ? "locked" : "unlocked")));
  const word = (): string => { const s = state(); return s === "locking" ? L().locking ?? t`Locking…` : s === "unlocking" ? L().unlocking ?? t`Unlocking…` : s === "jammed" ? L().jammed ?? t`Jammed` : s === "locked" ? L().locked ?? t`Locked` : L().unlocked ?? t`Unlocked`; };
  const left = computed(() => { const a = val(props.autoLock), o = openedAt(); if (!a || o == null || locked()) return null; tick.beat(); return Math.max(0, Math.ceil(a - (Date.now() - o) / 1000)); });
  const rel = computed(() => new Intl.RelativeTimeFormat(locale(), { numeric: "auto" }));
  const nameId = uid("m-lock");

  const pad = h("span", { class: "m-lock-pad", "aria-hidden": "true" }, () => svgIcon(locked() ? lockIcon : openLock, "m-svg")) as HTMLElement;
  let wasLocked = untrack(locked);
  effect(() => {
    const l = locked();
    if (l !== wasLocked && !still(props.motion)) untrack(() => queueMicrotask(() => play(pad, l ? { transform: ["translateY(-6%) scale(1.06)", "none"] } : { transform: ["scale(.92)", "scale(1.08)", "none"] }, { duration: 360, easing: "spring" })));
    wasLocked = l;
    if (!l) openedAt.set(Date.now()); else openedAt.set(null);
  });
  const run = async (to: "locking" | "unlocking", fn: (() => unknown) | undefined): Promise<void> => {
    busy.set(to); error.set(null);
    try { await fn?.(); setLocked(to === "locking"); }
    catch (e) { error.set(errorText(e)); if (!still(props.motion)) play(pad, { transform: ["translateX(0)", "translateX(-6px)", "translateX(6px)", "translateX(-3px)", "none"] }, { duration: 360 }); throw e; }
    finally { busy.set(null); }
  };
  // auto-lock when the countdown runs out
  effect(() => { if (left() === 0 && !untrack(busy)) untrack(() => void run("locking", props.onLock).catch(() => {})); });
  const disabled = (): boolean => !!val(props.disabled);
  const battery = (): number | undefined => val(props.battery);
  const ev = (): LockEvent | undefined => val(props.lastEvent);
  const evText = (): string => {
    const e = ev();
    if (!e) return "";
    const at = e.at instanceof Date ? e.at.getTime() : e.at, mins = Math.round((at - Date.now()) / 60000);
    const when = Math.abs(mins) < 60 ? rel().format(mins, "minute") : rel().format(Math.round(mins / 60), "hour");
    return L().event?.(e, when) ?? (e.who ? (e.action === "locked" ? t`${e.who} locked it · ${when}` : t`${e.who} unlocked it · ${when}`) : e.action === "locked" ? t`Locked · ${when}` : t`Unlocked · ${when}`);
  };

  const root = h("section", { class: () => cx("m-lock", `is-${state()}`, disabled() && "is-disabled", val(props.class)), "aria-labelledby": nameId },
    h("header", { class: "m-lock-head" },
      h("h3", { class: "m-lock-name", id: nameId }, () => val(props.name) ?? t`Door`),
      () => (battery() != null ? h(Badge, { class: "m-lock-battery", size: "xs", get tone() { return (battery()! < 20 ? "danger" : battery()! < 40 ? "warn" : "neutral") as never; } }, () => L().battery?.(battery()!) ?? t`Battery ${battery()!}%`) : null)),
    h("div", { class: "m-lock-stage" }, pad, h("p", { class: "m-lock-state", role: "status" }, word)),
    () => (locked() && !busy() ? h(HoldButton, { class: "m-lock-hold", size: "lg", tone: "primary", duration: props.hold ?? 900, icon: openLock, disabled: disabled(), resetAfter: 600,
      labels: { label: L().hold ?? t`Hold to unlock`, hint: L().holdHint ?? t`Keep pressing until the ring is full`, busy: L().unlocking ?? t`Unlocking…`, done: L().unlocked ?? t`Unlocked`, error: (e: unknown) => errorText(e) },
      onConfirm: () => run("unlocking", props.onUnlock) }, () => L().hold ?? t`Hold to unlock`)
      : h(Button, { class: "m-lock-btn", size: "lg", variant: "primary", icon: lockIcon, loading: () => busy() === "locking", disabled: () => disabled() || busy() === "unlocking",
        onClick: () => void run("locking", props.onLock).catch(() => {}) }, () => L().lock ?? t`Lock`)),
    h("p", { class: "m-lock-error", role: "alert", hidden: () => !error() }, error),
    h("p", { class: "m-lock-auto", hidden: () => left() == null }, () => (left() == null ? "" : L().autoLock?.(left()!) ?? t`Locks again in ${left()!} s`)),
    h("p", { class: "m-lock-event", hidden: () => !ev() }, evText)) as HTMLElement;
  tick.watch(root);
  return root;
}
