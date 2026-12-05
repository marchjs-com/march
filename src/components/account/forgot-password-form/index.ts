// ForgotPasswordForm (march/account): "Forgot your password?" in two steps. First the e-mail (EmailInput in a Field)
// and "Send reset link"; when the app's `onSubmit({ email })` hook fulfils, the card turns into "Check your inbox" with
// the address, a resend Button with a cooldown countdown (read from an injectable clock, `now`), "use another
// e-mail" and the way back to sign in. UI only: nothing is sent by the component; busy while the hook runs, a
// rejection's message in an Alert. The card, the Alert and the resend Button come from ../auth-shell.ts (Card, Alert,
// Button); the new step rises in on the motion engine.
import "./forgot-password-form.css";
import { signal, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, type MaybeFn, type Handler } from "../../../core/util.ts";
import { live } from "../../../forms/util.ts";
import { Field } from "../../../forms/field.ts";
import { ownIcon } from "../../../ui/parts.ts";
import { EmailInput } from "../../forms/text-input/index.ts";
import { Button, type ButtonHref } from "../../actions/button/index.ts";
import { mail } from "../../../icons/glyphs/mail.ts";
import { arrowLeft } from "../../../icons/glyphs/arrowLeft.ts";
import type { IconProp } from "../../../icons/types.ts";
import { authCard, authAction, cooldown, resendPart, moment, looksLikeEmail, emailPart, sentence, MARK, type AuthCardProps } from "../auth-shell.ts";
import tr from "./tr.ts";

messages("tr", tr);

export type { AuthMotion, AuthMoment } from "../auth-shell.ts";

/** The two steps. */
export type ForgotPasswordStep = "form" | "sent";

/** Own texts. */
export interface ForgotPasswordFormLabels {
  email?: string; emailPlaceholder?: string; submit?: string; emailMissing?: string; emailInvalid?: string;
  sentTitle?: string; hint?: string; another?: string; back?: string; resend?: string; sent?: string;
  /** "Resend in 24 s". */
  resendIn?: ((seconds: number) => string) | undefined;
  /** "We sent a reset link to {email}." (gets the address as a node). */
  sentText?: ((email: unknown) => unknown) | undefined;
}

export interface ForgotPasswordFormProps extends AuthCardProps {
  /** Sends the reset link for `{ email }`: return a promise; reject with an Error to show its message. @tr `{ email }` için sıfırlama bağlantısını gönderir: bir söz döndür; mesajını göstermek için Error ile reddet. */
  onSubmit: (values: { email: string }) => unknown;
  /** Resend (default: `onSubmit` again). @tr Yeniden gönder (varsayılan: yine `onSubmit`). */
  onResend?: ((values: { email: string }) => unknown) | undefined;
  /** The e-mail to start with (from the sign-in form). @tr Başlangıçtaki e-posta (giriş formundan). */
  email?: string | undefined;
  /** Seconds before the link can be sent again (default 30). @tr Bağlantının yeniden gönderilebilmesi için saniye (varsayılan 30). */
  cooldown?: number | undefined;
  /** The clock (default `Date.now`): a function returning ms or a Date; reading a signal drives the countdown (tests). @tr Saat (varsayılan `Date.now`): ms ya da Date döndüren fonksiyon; bir sinyal okursa geri sayımı o sürer (testler). */
  now?: (() => number | Date) | undefined;
  /** "Back to sign in" calls this. @tr "Girişe dön" bunu çağırır. */
  onBack?: Handler<[]> | undefined;
  /** "Back to sign in" as a link. @tr "Girişe dön" bağlantı olarak. */
  backHref?: string | undefined;
  /** Called when the step changes ("form" → "sent" and back). @tr Adım değişince çağrılır ("form" → "sent" ve geri). */
  onStepChange?: Handler<[step: ForgotPasswordStep]> | undefined;
  /** The mark of the "check your inbox" step (default an envelope); `false` none. @tr "Gelen kutuna bak" adımının işareti (varsayılan zarf); `false` yok. */
  markIcon?: IconProp;
  /** Locks the form. @tr Formu kilitler. */
  disabled?: MaybeFn<boolean | undefined>;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: ForgotPasswordFormLabels | undefined;
}

/**
 * Forgot password: the e-mail, then "check your inbox" with resend and a cooldown.
 * `<ForgotPasswordForm onSubmit={({ email }) => auth.sendReset(email)} backHref="/sign-in" />`
 */
export function ForgotPasswordForm(props: ForgotPasswordFormProps): Element {
  const L = (): ForgotPasswordFormLabels => props.labels ?? {};
  const email = signal(props.email ?? ""), err = signal<string | null>(null), step = signal<ForgotPasswordStep>("form");
  const act = authAction();
  const wait = cooldown(() => props.cooldown ?? 30, props.now);
  const off = (): boolean => !!val(props.disabled) || act.busy() != null;
  const go = (s: ForgotPasswordStep): void => { act.setError(null); step.set(s); props.onStepChange?.(s); };

  const submit = async (): Promise<void> => {
    if (off()) return;
    const v = email.peek().trim();
    const e = !v ? L().emailMissing ?? t`Enter your e-mail address` : !looksLikeEmail(v) ? L().emailInvalid ?? t`Enter a valid e-mail address` : null;
    err.set(e);
    if (e) { form?.querySelector("input")?.focus(); return; }
    if (await act.run("submit", () => props.onSubmit({ email: v }))) { wait.start(); go("sent"); }
  };

  let form: HTMLFormElement | null = null;
  const formView = (): Element => (form = h("form", { class: "m-auth-form m-forgot-form", novalidate: true, onSubmit: (e: Event) => { e.preventDefault(); void submit(); } },
    h(Field, {
      label: live(() => L().email ?? t`E-mail`), error: live(err),
      get children() { return h(EmailInput, { name: "email", value: email, autocomplete: "email", required: true, disabled: live(off), placeholder: live(() => L().emailPlaceholder ?? t`you@example.com`), onChange: () => err.set(null) }); },
    }),
    h(Button, { type: "submit", variant: "primary", block: true, class: "m-forgot-submit", loading: () => act.busy() === "submit", disabled: () => !!val(props.disabled) },
      () => L().submit ?? t`Send reset link`)) as HTMLFormElement);

  const sentView = (): Element => h("div", { class: "m-auth-done m-forgot-sent" },
    props.markIcon === false || props.markIcon === null ? null : h("div", { class: "m-auth-mark", "aria-hidden": "true" }, ownIcon(props.markIcon, mail, "m-forgot-mark-icon")),
    h("p", { class: "m-forgot-text" }, () => {
      const who = emailPart(() => email().trim());
      return L().sentText ? L().sentText!(who) : sentence(t`We sent a reset link to ${MARK}.`, who);
    }),
    h("p", { class: "m-auth-note" }, () => L().hint ?? t`It can take a minute. Check your spam folder too.`),
    h("div", { class: "m-auth-actions" },
      resendPart(act, wait, () => (props.onResend ?? props.onSubmit)({ email: email.peek().trim() }), () => ({ resend: L().resend, resendIn: L().resendIn, sent: L().sent })),
      h(Button, { variant: "link", class: "m-forgot-another", onClick: () => go("form") }, () => L().another ?? t`Use another e-mail`))) as Element;

  const body = () => {
    const s = step();
    return untrack(() => { const el = s === "form" ? formView() : sentView(); moment(props.motion, el, "enter"); return el; });
  };

  return authCard(props, {
    kind: "forgot", error: act.error, body,
    title: () => (step() === "form" ? t`Reset your password` : L().sentTitle ?? t`Check your inbox`),
    subtitle: () => (step() === "form" ? t`Enter your e-mail and we will send you a link to choose a new password.` : null),
    footer: () => {
      const back = props.backHref || props.onBack ? h(Button, { variant: "link", class: "m-auth-link m-forgot-back", icon: arrowLeft, ...(props.backHref ? { href: props.backHref as ButtonHref } : { onClick: () => props.onBack?.() }) }, () => L().back ?? t`Back to sign in`) : null;
      return back;
    },
  });
}

