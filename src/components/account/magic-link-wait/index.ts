// MagicLinkWait (march/account): the "We sent a link to ada@example.com" waiting screen of a password-less sign-in. A
// drawn envelope floats softly (motion engine; still under reduced motion or `motion={false}`), "open your mail app"
// Buttons come from data (addresses or a hook), resend has a cooldown countdown (injectable clock, `now`), "use a
// password instead" goes back. With a `check()` hook the screen asks every few seconds whether the link was opened
// (another tab, the phone) and turns into a success state (CheckMark) when it says yes, then calls `onConfirmed`.
// UI only: nothing is sent or polled by itself without the app's hooks. The card, the Alert and the resend Button come
// from ../auth-shell.ts (Card, Alert, Button).
import "./magic-link-wait.css";
import { signal, untrack, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, later, type MaybeFn, type Handler } from "../../../core/util.ts";
import { ownPart } from "../../../ui/parts.ts";
import { Button, type ButtonHref } from "../../actions/button/index.ts";
import { CheckMark } from "../../feedback/check-mark/index.ts";
import { Spinner } from "../../feedback/spinner/index.ts";
import type { IconProp } from "../../../icons/types.ts";
import { authCard, authAction, cooldown, resendPart, moment, emailPart, sentence, MARK, type AuthCardProps } from "../auth-shell.ts";
import tr from "./tr.ts";

messages("tr", tr);

export type { AuthMotion, AuthMoment } from "../auth-shell.ts";

/** A mail app button ("Open Gmail"). */
export interface MailApp {
  /** Passed to `onOpenApp`. */
  id: string;
  /** The button's text. */
  label: string;
  /** The app's address (opens in a new tab). */
  href?: string | undefined;
  /** The app's icon. */
  icon?: IconProp;
}

/** Own texts. */
export interface MagicLinkWaitLabels {
  title?: string; hint?: string; waiting?: string; password?: string; doneTitle?: string; doneText?: string; apps?: string; resend?: string; sent?: string;
  /** "Resend in 24 s". */
  resendIn?: ((seconds: number) => string) | undefined;
  /** "We sent a sign-in link to {email}." (gets the address as a node). */
  sentText?: ((email: unknown) => unknown) | undefined;
}

export interface MagicLinkWaitProps extends AuthCardProps {
  /** Where the link went. @tr Bağlantının gittiği adres. */
  email?: MaybeFn<string | undefined>;
  /** "Open your mail app" buttons: `[{ id, label, href, icon }]`. @tr "E-posta uygulamanı aç" düğmeleri: `[{ id, label, href, icon }]`. */
  apps?: MaybeFn<readonly MailApp[] | undefined>;
  /** Called with the app's id (for apps without `href`). @tr Uygulamanın kimliğiyle çağrılır (`href`'i olmayan uygulamalar için). */
  onOpenApp?: Handler<[id: string]> | undefined;
  /** Sends the link again (a promise keeps the button busy); without it there is no resend button. @tr Bağlantıyı yeniden gönderir (söz bitene dek düğme meşgul); verilmezse yeniden gönder düğmesi yok. */
  onResend?: (() => unknown) | undefined;
  /** Seconds before the link can be sent again (default 30). @tr Bağlantının yeniden gönderilebilmesi için saniye (varsayılan 30). */
  cooldown?: number | undefined;
  /** The countdown starts at once (default true: a link was just sent). @tr Geri sayım hemen başlar (varsayılan true: az önce bağlantı gönderildi). */
  startCooldown?: boolean | undefined;
  /** The clock (default `Date.now`): ms or a Date; reading a signal drives the countdown (tests). @tr Saat (varsayılan `Date.now`): ms ya da Date; bir sinyal okursa geri sayımı o sürer (testler). */
  now?: (() => number | Date) | undefined;
  /** "Use a password instead" calls this. @tr "Bunun yerine parola kullan" bunu çağırır. */
  onUsePassword?: Handler<[]> | undefined;
  /** "Use a password instead" as a link. @tr "Bunun yerine parola kullan" bağlantı olarak. */
  passwordHref?: string | undefined;
  /** Asked every `checkEvery` seconds whether the link was opened: return (a promise of) true to show the success state. @tr Bağlantının açılıp açılmadığı her `checkEvery` saniyede sorulur: başarı durumunu göstermek için true (ya da true sözü) döndür. */
  check?: (() => unknown) | undefined;
  /** Seconds between two checks (default 5). @tr İki denetim arasındaki saniye (varsayılan 5). */
  checkEvery?: number | undefined;
  /** Called after the success mark has shown (`successDelay` later). @tr Başarı işareti göründükten sonra (`successDelay` kadar sonra) çağrılır. */
  onConfirmed?: Handler<[]> | undefined;
  /** How long the success mark shows before `onConfirmed`, in ms (default 1200). @tr `onConfirmed` çağrılmadan önce başarı işaretinin görünme süresi, ms (varsayılan 1200). */
  successDelay?: number | undefined;
  /** Your own illustration instead of the envelope (a node); `false` none. @tr Zarf yerine kendi çizimin (bir düğüm); `false` yok. */
  illustration?: unknown;
  /** Show the success state (driven from outside, e.g. a channel message). @tr Başarı durumunu göster (dışarıdan sürülür, ör. bir kanal mesajı). */
  confirmed?: MaybeFn<boolean | undefined>;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: MagicLinkWaitLabels | undefined;
}

// the envelope, drawn for March (96 × 72): body, flap, a letter peeking out, a little spark
const envelope = (): Element => h("svg", { class: "m-magic-art", viewBox: "0 0 96 72", "aria-hidden": "true", focusable: "false" },
  h("ellipse", { class: "m-magic-shadow", cx: 48, cy: 68, rx: 26, ry: 3 }),
  h("g", { class: "m-magic-env" },
    h("rect", { class: "m-magic-paper", x: 26, y: 8, width: 44, height: 34, rx: 3 }),
    h("path", { class: "m-magic-ink", d: "M33 17h22M33 23h30M33 29h18" }),
    h("path", { class: "m-magic-body", d: "M14 30l34 22 34-22v26a4 4 0 0 1-4 4H18a4 4 0 0 1-4-4z" }),
    h("path", { class: "m-magic-flap", d: "M14 30l34 22 34-22M14 60l25-18M82 60l-25-18" })),
  h("path", { class: "m-magic-spark", d: "M80 6l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" })) as Element;

/**
 * The magic-link waiting screen.
 * `<MagicLinkWait email={email} onResend={() => auth.sendLink(email)} check={() => auth.linkOpened()} onConfirmed={() => navigate("/")} />`
 */
export function MagicLinkWait(props: MagicLinkWaitProps): Element {
  const L = (): MagicLinkWaitLabels => props.labels ?? {};
  const own = signal(false);
  const done = (): boolean => own() || !!val(props.confirmed);
  const act = authAction();
  const wait = cooldown(() => props.cooldown ?? 30, props.now);
  if (props.onResend && props.startCooldown !== false) wait.start();
  let reported = false;
  const succeed = (): void => { own.set(true); };

  // polling: one check at a time, the next one only after the last settled; stops with the component or the success
  if (props.check) {
    let stopped = false;
    onCleanup(() => { stopped = true; });
    const next = (): void => {
      later(() => {
        if (stopped || done()) return;
        void Promise.resolve().then(() => props.check?.()).then((yes) => { if (!stopped) { if (yes) succeed(); else next(); } }, () => { if (!stopped) next(); });
      }, Math.max(0.05, props.checkEvery ?? 5) * 1000);
    };
    next();
  }

  const waitView = (): Element => {
    const art = props.illustration === undefined ? envelope() : ownPart(props.illustration, () => null);
    const holder = art == null ? null : h("div", { class: "m-magic-figure" }, art) as HTMLElement;
    if (holder) moment(props.motion, holder.firstElementChild as HTMLElement | null, "float");
    const apps = (): unknown => {
      const list = val(props.apps) ?? [];
      return list.length ? h("div", { class: "m-magic-apps", role: "group", "aria-label": () => L().apps ?? t`Open your mail app` }, list.map((a) => h(Button, {
        class: "m-magic-app", variant: "secondary", block: true, icon: a.icon, "data-app": a.id,
        ...(a.href ? { href: a.href as ButtonHref, target: "_blank", rel: "noopener noreferrer" } : { onClick: () => props.onOpenApp?.(a.id) }),
      }, a.label))) : null;
    };
    const pass = props.passwordHref || props.onUsePassword
      ? h(Button, { variant: "link", class: "m-auth-link m-magic-password", ...(props.passwordHref ? { href: props.passwordHref as ButtonHref } : { onClick: () => props.onUsePassword?.() }) }, () => L().password ?? t`Use a password instead`) : null;
    return h("div", { class: "m-auth-body m-magic-wait" },
      holder,
      h("p", { class: "m-magic-text" }, () => {
        const who = emailPart(() => val(props.email) ?? "");
        return L().sentText ? L().sentText!(who) : val(props.email) ? sentence(t`We sent a sign-in link to ${MARK}.`, who) : t`We sent you a sign-in link.`;
      }),
      h("p", { class: "m-auth-note" }, () => L().hint ?? t`Open it on this device to continue. The link works once.`),
      apps,
      props.check ? h("p", { class: "m-magic-status", role: "status" }, h(Spinner, { size: "sm", decorative: true }), h("span", {}, () => L().waiting ?? t`Waiting for you to open the link…`)) : null,
      h("div", { class: "m-auth-actions" },
        props.onResend ? resendPart(act, wait, () => props.onResend?.(), () => ({ resend: L().resend, resendIn: L().resendIn, sent: L().sent }), { variant: "ghost" }) : null,
        pass)) as Element;
  };

  const doneView = (): Element => {
    const mark = h("div", { class: "m-auth-mark is-success" }, h(CheckMark, { value: true, size: "lg", label: false })) as HTMLElement;
    moment(props.motion, mark, "success");
    if (!reported) { reported = true; later(() => props.onConfirmed?.(), props.successDelay ?? 1200); }
    return h("div", { class: "m-auth-done m-magic-done", role: "status" }, mark, h("p", { class: "m-magic-done-text" }, () => L().doneText ?? t`Taking you in…`)) as Element;
  };

  return authCard(props, {
    kind: "magic", error: act.error,
    title: () => (done() ? L().doneTitle ?? t`You are signed in` : L().title ?? t`Check your inbox`),
    subtitle: () => null,
    body: () => (done() ? untrack(doneView) : untrack(waitView)),
  });
}
