// VerifyEmail (march/account): "Enter the code we sent to ada@example.com". A 6-digit CodeInput (paste fills it, the
// code submits itself when every box is full), a Verify Button, resend with a cooldown countdown (injectable clock,
// `now`), "change e-mail". UI only: the app's `onVerify(code)` hook checks the code and returns a promise; a rejection
// shakes the boxes, clears them and shows its message in an Alert; a fulfilment shows a drawn CheckMark ("E-mail
// verified") and then calls `onVerified`. The card, the Alert and the resend Button come from ../auth-shell.ts (Card,
// Alert, Button); the shake and the success pop play on the motion engine (still under reduced motion).
import "./verify-email.css";
import { signal, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, later, type MaybeFn, type Handler } from "../../../core/util.ts";
import { live } from "../../../forms/util.ts";
import { CodeInput } from "../../forms/code-input/index.ts";
import { CheckMark } from "../../feedback/check-mark/index.ts";
import { Button, type ButtonHref } from "../../actions/button/index.ts";
import { authCard, authAction, cooldown, resendPart, moment, emailPart, sentence, MARK, type AuthCardProps } from "../auth-shell.ts";
import tr from "./tr.ts";

messages("tr", tr);

export type { AuthMotion, AuthMoment } from "../auth-shell.ts";

/** Own texts. */
export interface VerifyEmailLabels {
  code?: string; verify?: string; change?: string; doneTitle?: string; doneText?: string; resend?: string; sent?: string;
  /** "Resend in 24 s". */
  resendIn?: ((seconds: number) => string) | undefined;
  /** "Enter the 6-digit code we sent to {email}." (gets the address as a node and the length). */
  prompt?: ((email: unknown, length: number) => unknown) | undefined;
}

export interface VerifyEmailProps extends AuthCardProps {
  /** Where the code went (shown in the text). @tr Kodun gittiği adres (metinde gösterilir). */
  email?: MaybeFn<string | undefined>;
  /** Checks the code: return a promise; reject (an Error with a message) when it is wrong. @tr Kodu denetler: bir söz döndür; yanlışsa (mesajlı bir Error ile) reddet. */
  onVerify: (code: string) => unknown;
  /** Called after the success mark has shown (`successDelay` later). @tr Başarı işareti göründükten sonra (`successDelay` kadar sonra) çağrılır. */
  onVerified?: Handler<[]> | undefined;
  /** Sends a new code (a promise keeps the button busy); without it there is no resend button. @tr Yeni kod gönderir (söz bitene dek düğme meşgul); verilmezse yeniden gönder düğmesi yok. */
  onResend?: (() => unknown) | undefined;
  /** Number of boxes (default 6). @tr Kutu sayısı (varsayılan 6). */
  length?: number | undefined;
  /** Characters of the code: "numeric" (default), "alpha" or "alphanumeric". @tr Kodun karakterleri: "numeric" (varsayılan), "alpha" ya da "alphanumeric". */
  pattern?: "numeric" | "alpha" | "alphanumeric" | undefined;
  /** Submit as soon as every box is full (default true). @tr Tüm kutular dolunca hemen gönder (varsayılan true). */
  autoSubmit?: boolean | undefined;
  /** Seconds before a new code can be asked for (default 30). @tr Yeni kod istenebilmesi için saniye (varsayılan 30). */
  cooldown?: number | undefined;
  /** The countdown starts at once (default true: a code was just sent). @tr Geri sayım hemen başlar (varsayılan true: az önce kod gönderildi). */
  startCooldown?: boolean | undefined;
  /** The clock (default `Date.now`): ms or a Date; reading a signal drives the countdown (tests). @tr Saat (varsayılan `Date.now`): ms ya da Date; bir sinyal okursa geri sayımı o sürer (testler). */
  now?: (() => number | Date) | undefined;
  /** "Change e-mail" calls this. @tr "E-postayı değiştir" bunu çağırır. */
  onChangeEmail?: Handler<[]> | undefined;
  /** "Change e-mail" as a link. @tr "E-postayı değiştir" bağlantı olarak. */
  changeEmailHref?: string | undefined;
  /** How long the success mark shows before `onVerified`, in ms (default 1200). @tr `onVerified` çağrılmadan önce başarı işaretinin görünme süresi, ms (varsayılan 1200). */
  successDelay?: number | undefined;
  /** Locks the boxes. @tr Kutuları kilitler. */
  disabled?: MaybeFn<boolean | undefined>;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: VerifyEmailLabels | undefined;
}

/**
 * Verify an e-mail address with a one-time code.
 * `<VerifyEmail email="ada@example.com" onVerify={(code) => auth.verify(code)} onResend={() => auth.resend()} onVerified={() => navigate("/")} />`
 */
export function VerifyEmail(props: VerifyEmailProps): Element {
  const L = (): VerifyEmailLabels => props.labels ?? {};
  const n = props.length ?? 6;
  const code = signal(""), attempt = signal(0), done = signal(false);
  const act = authAction();
  const wait = cooldown(() => props.cooldown ?? 30, props.now);
  if (props.onResend && props.startCooldown !== false) wait.start();
  const off = (): boolean => !!val(props.disabled) || act.busy() != null;
  let box!: HTMLElement;

  const firstBox = (): void => { box?.querySelector<HTMLInputElement>("input")?.focus(); };
  const verify = async (value: string): Promise<void> => {
    if (off() || value.length < n) return;
    const ok = await act.run("verify", () => props.onVerify(value), () => {
      // wrong: shake the boxes, start over with empty ones (a fresh CodeInput), the first one focused
      moment(props.motion, box, "shake");
      code.set("");
      attempt.set(attempt.peek() + 1);
      firstBox();
    });
    if (ok) { done.set(true); later(() => props.onVerified?.(), props.successDelay ?? 1200); }
  };

  const codeView = (): Element => {
    box = h("div", { class: "m-verify-code" }, () => {
      attempt();
      return untrack(() => h(CodeInput, {
        value: code, length: n, pattern: props.pattern, autofocus: true, disabled: live(off), "aria-label": L().code ?? t`Verification code`,
        onComplete: (c: string) => { if (props.autoSubmit !== false) void verify(c); },
      }));
    }) as HTMLElement;
    const change = props.changeEmailHref || props.onChangeEmail
      ? h(Button, { variant: "link", class: "m-auth-link m-verify-change", ...(props.changeEmailHref ? { href: props.changeEmailHref as ButtonHref } : { onClick: () => props.onChangeEmail?.() }) }, () => L().change ?? t`Change e-mail`) : null;
    return h("div", { class: "m-auth-form m-verify-form" },
      box,
      h(Button, { variant: "primary", block: true, class: "m-verify-submit", loading: () => act.busy() === "verify", disabled: () => !!val(props.disabled) || code().length < n || (act.busy() != null && act.busy() !== "verify"), onClick: () => { void verify(code.peek()); } },
        () => L().verify ?? t`Verify`),
      h("div", { class: "m-auth-actions" },
        props.onResend ? resendPart(act, wait, () => props.onResend?.(), () => ({ resend: L().resend, resendIn: L().resendIn, sent: L().sent ?? t`We sent you a new code.` }), { variant: "ghost" }) : null,
        change)) as Element;
  };

  const doneView = (): Element => {
    const mark = h("div", { class: "m-auth-mark is-success" }, h(CheckMark, { value: true, variant: "plain", size: "lg", label: false })) as HTMLElement;
    moment(props.motion, mark, "success");
    return h("div", { class: "m-auth-done m-verify-done", role: "status" }, mark, h("p", { class: "m-verify-done-text" }, () => L().doneText ?? t`You are all set.`)) as Element;
  };

  const who = (): Element => emailPart(() => val(props.email) ?? "");
  return authCard(props, {
    kind: "verify", error: act.error,
    title: () => (done() ? L().doneTitle ?? t`E-mail verified` : t`Check your e-mail`),
    subtitle: () => (done() ? null : L().prompt ? L().prompt!(who(), n)
      : val(props.email) ? sentence(t`Enter the ${n}-digit code we sent to ${MARK}.`, who()) : t`Enter the ${n}-digit code we sent you.`),
    body: () => (done() ? untrack(doneView) : untrack(codeView)),
  });
}
