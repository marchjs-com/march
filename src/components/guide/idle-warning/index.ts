// IdleWarning (march/guide): "Are you still there? You will be signed out in 0:59". It watches activity through the
// IdleManager (march/managers/idle: pointer, keys, wheel, touch, scroll, one listener for the app); after `timeout` ms
// without any it opens a Dialog with a ProgressRing that counts the last `countdown` down. "Stay signed in" starts over
// (through `onStay`, which may return a promise: busy until it settles), "Sign out now" calls `onSignOut`, and when
// the count ends `onTimeout` runs. Activity before the dialog starts the wait over; activity inside it never closes it
// silently: only a choice does. The clock is injected (`now`), so tests and demos run on fixed dates.
//
//   <IdleWarning timeout={15 * 60_000} onStay={() => api.refresh()} onSignOut={signOut} onTimeout={signOut} />
import "./idle-warning.css";
import { signal, computed, effect, untrack, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, type MaybeFn, type ClassProp, type Handler } from "../../../ui/util.ts";
import { still } from "../../../motion/engine/parts.ts";
import { idle } from "../../../managers/idle/index.ts";
import { Dialog, type DialogMotion } from "../../overlays/dialog/index.ts";
import { Button } from "../../actions/button/index.ts";
import { ProgressRing } from "../../data/progress-ring/index.ts";
import { LiveStatus } from "../../feedback/live-status/index.ts";
import { waitClock, readClock, waitText, nextSecond, type WaitClockFn } from "../wait-clock.ts";
import type { ColorToken } from "../../../theme/colors.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** Where the warning is: not watching, waiting for activity, counting down, or run out. */
export type IdleWarningPhase = "off" | "active" | "warning" | "ended";

/** Own texts of an IdleWarning. */
export interface IdleWarningLabels {
  /** The dialog's title (default "Are you still there?"). */
  title?: string | undefined;
  /** The line with the time left (default "You will be signed out in 0:59"). */
  message?: ((time: string) => string) | undefined;
  /** The button that starts over (default "Stay signed in"). */
  stay?: string | undefined;
  /** The button that signs out at once (default "Sign out now"). */
  signOut?: string | undefined;
  /** Shown when `onStay` fails (default "Could not keep you signed in. Try again."). */
  failed?: string | undefined;
}

export interface IdleWarningProps {
  /** ms without activity before the warning opens (default 15 minutes). @tr Uyarı açılmadan önce etkinliksiz geçen ms (varsayılan 15 dakika). */
  timeout?: MaybeFn<number | undefined>;
  /** ms the warning counts down before `onTimeout` (default 60 000). @tr Uyarının `onTimeout`tan önce geri saydığı ms (varsayılan 60 000). */
  countdown?: MaybeFn<number | undefined>;
  /** Watch at all (default true): false while nobody is signed in. Turning it on starts the wait over. @tr İzlesin mi (varsayılan true): kimse giriş yapmamışken false. Açmak beklemeyi baştan başlatır. */
  enabled?: MaybeFn<boolean | undefined>;
  /** The clock: `() => epoch ms` or `() => Date` (default Date.now). A clock that reads a signal moves the warning at once. @tr Saat: `() => epoch ms` ya da `() => Date` (varsayılan Date.now). Sinyal okuyan saat uyarıyı anında ilerletir. */
  now?: WaitClockFn;
  /** "Stay signed in": refresh the session here; a returned promise keeps the button busy, a rejected one keeps the dialog open. @tr "Oturumu açık tut": oturumu burada yenile; dönen söz bitene dek düğme meşgul, reddedilen söz pencereyi açık tutar. */
  onStay?: (() => unknown) | undefined;
  /** "Sign out now"; a returned promise keeps the button busy. Without it the button is left out. @tr "Şimdi çıkış yap"; dönen söz bitene dek düğme meşgul. Verilmezse düğme çıkar. */
  onSignOut?: (() => unknown) | undefined;
  /** Called once when the countdown ends (sign out, lock the screen). @tr Geri sayım bitince bir kez çağrılır (çıkış yap, ekranı kilitle). */
  onTimeout?: Handler<[]> | undefined;
  /** Called when the warning opens. @tr Uyarı açılınca çağrılır. */
  onWarn?: Handler<[]> | undefined;
  /** Called when the phase changes ("active", "warning", "ended", "off"). @tr Evre değişince çağrılır ("active", "warning", "ended", "off"). */
  onPhase?: Handler<[phase: IdleWarningPhase]> | undefined;
  /** Own texts: title, `message(time)`, stay, signOut, failed. @tr Kendi metinlerin: title, `message(time)`, stay, signOut, failed. */
  labels?: IdleWarningLabels | undefined;
  /** The countdown ring (default true); false leaves only the text. @tr Geri sayım halkası (varsayılan true); false yalnız metni bırakır. */
  ring?: boolean | undefined;
  /** Colour of the ring (a theme token, default "warn"). @tr Halkanın rengi (tema belirteci, varsayılan "warn"). */
  color?: ColorToken | undefined;
  /** The dialog's entrance ("scale" default, "fade", "rise", "none") or false: no motion at all (the ring jumps). @tr Pencerenin girişi ("scale" varsayılan, "fade", "rise", "none") ya da false: hiç hareket yok (halka sıçrar). */
  motion?: DialogMotion | false | undefined;
  /** Extra classes on the dialog. @tr Pencereye eklenen sınıflar. */
  class?: ClassProp;
  /** More content in the dialog (e.g. "Your draft is saved"). @tr Pencerede ek içerik (örneğin "Taslağınız kaydedildi"). */
  children?: unknown;
}

const isPromise = (r: unknown): r is Promise<unknown> => !!r && typeof (r as Promise<unknown>).then === "function";

/**
 * The idle-timeout warning: a dialog with a countdown after `timeout` of inactivity.
 * `<IdleWarning timeout={10 * 60_000} onStay={refresh} onSignOut={signOut} onTimeout={signOut} />`
 */
export function IdleWarning(props: IdleWarningProps): Element {
  const timeout = (): number => val(props.timeout) ?? 15 * 60_000;
  const span = (): number => val(props.countdown) ?? 60_000;
  // the IdleManager's pause() (a video plays, a long upload runs) holds the warning too
  const enabled = (): boolean => val(props.enabled) !== false && !idle().paused();
  const last = signal(readClock(props.now));
  const warnAt = (): number => last() + timeout();
  const time = waitClock(props.now, (t) => (!enabled() ? null : t < warnAt() ? warnAt() : nextSecond(t, warnAt() + span())));
  const phase = computed<IdleWarningPhase>(() => {
    if (!enabled()) return "off";
    const now = time(), w = warnAt();
    return now < w ? "active" : now < w + span() ? "warning" : "ended";
  });
  const left = (): number => Math.max(0, warnAt() + span() - time());
  const restart = (): void => { last.set(readClock(props.now)); };

  // activity: before the warning it starts the wait over; inside the warning it changes nothing (a choice does);
  // after the end it starts a new wait. A tab that comes back late reads the clock first, so a missed end still ends.
  effect(() => { onCleanup(idle().onActivity(() => {
    const now = readClock(props.now), p = untrack(phase);
    if (p === "off") return;
    if (now < last.peek() + timeout() || p === "ended") last.set(now);
    else time.bump();
  })); });
  effect(() => { if (enabled()) untrack(restart); });

  const busy = signal<"stay" | "out" | null>(null);
  const failed = signal(false);
  const run = (kind: "stay" | "out", fn: (() => unknown) | undefined, then: () => void): void => {
    if (busy.peek()) return;
    failed.set(false);
    const r = fn?.();
    if (!isPromise(r)) { then(); return; }
    busy.set(kind);
    r.then(() => { busy.set(null); then(); }, () => { busy.set(null); if (kind === "stay") failed.set(true); });
  };

  // what screen readers hear: the message once when the warning opens, then the time every 15 seconds only
  const said = signal("");
  const message = (ms: number): string => props.labels?.message?.(waitText(ms)) ?? t`You will be signed out in ${waitText(ms)}`;
  let quarter = -1, was: IdleWarningPhase = untrack(phase), alive = true;
  onCleanup(() => { alive = false; });
  effect(() => {
    const p = phase();
    const q = p === "warning" ? Math.ceil(left() / 15000) : -1;
    untrack(() => {
      if (q !== quarter) {
        const first = quarter < 0;
        quarter = q;
        if (q < 0) said.set("");
        // the first time a moment after the dialog is in place (a region that has just been added is not read)
        else { const text = message(left()); if (first) setTimeout(() => { if (alive && quarter === q) said.set(text); }, 60); else said.set(text); }
      }
      if (p === was) return;
      was = p;
      props.onPhase?.(p);
      if (p === "warning") { failed.set(false); props.onWarn?.(); }
      if (p === "ended") props.onTimeout?.();
    });
  });

  const moving = (): boolean => props.motion !== false && !still(props.motion as MaybeFn<unknown>);
  const seconds = (): number => Math.ceil(left() / 1000);
  const body = [
    props.ring !== false && h("div", { class: "m-idle-warn-ring", "aria-hidden": "true" },
      h(ProgressRing, { value: seconds, max: () => Math.max(1, Math.round(span() / 1000)), size: 96, thickness: 7, color: props.color ?? "warn",
        format: (v: number) => waitText(v * 1000), animate: () => (moving() ? { duration: 900, easing: "linear", enter: false } : false) })),
    h("p", { class: "m-idle-warn-msg" }, () => message(left())),
    () => failed() && h("p", { class: "m-idle-warn-failed", role: "alert" }, () => props.labels?.failed ?? t`Could not keep you signed in. Try again.`),
    props.children,
    h(LiveStatus, { visible: false, class: "m-idle-warn-said", text: said }),
  ];
  const footer = [
    props.onSignOut && h(Button, { class: "m-idle-warn-out", variant: "secondary", loading: () => busy() === "out", disabled: () => busy() === "stay", onClick: () => run("out", props.onSignOut, restart) },
      () => props.labels?.signOut ?? t`Sign out now`),
    h(Button, { class: "m-idle-warn-stay", variant: "primary", "data-autofocus": "", loading: () => busy() === "stay", disabled: () => busy() === "out", onClick: () => run("stay", props.onStay, restart) },
      () => props.labels?.stay ?? t`Stay signed in`),
  ];
  return h("span", { class: "m-idle-warn-host", "data-phase": phase },
    h(Dialog, {
      open: () => phase() === "warning", size: "sm", dismissable: false, closeButton: false, class: cx("m-idle-warn", val(props.class)),
      motion: props.motion === false ? "none" : props.motion, title: () => props.labels?.title ?? t`Are you still there?`, footer, children: body,
    })) as Element;
}
