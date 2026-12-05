// SignInForm (march/account): the sign-in screen. E-mail (EmailInput, autocomplete "username") and password
// (PasswordInput, "current-password") in a Field each, remember me (Checkbox), a forgot-password link, a Caps Lock
// warning on the password, "Continue with …" provider buttons from data, "e-mail me a link instead", the sign-up link.
// UI only: the app's `onSubmit(values)` hook does the work and returns a promise; while it runs the button is busy,
// a rejection's message shows in an Alert and the field it names (`{ field: "email" }`, default the password) gets
// the focus. The card, the Alert, the "or" Divider and the provider Buttons come from ../auth-shell.ts (Card, Alert,
// Divider, Button).
import "./sign-in-form.css";
import { signal } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, type MaybeFn, type Handler } from "../../../core/util.ts";
import { live } from "../../../forms/util.ts";
import { Field } from "../../../forms/field.ts";
import { hasPart, ownIcon } from "../../../ui/parts.ts";
import { EmailInput } from "../../forms/text-input/index.ts";
import { PasswordInput } from "../../forms/password-input/index.ts";
import { Checkbox } from "../../forms/checkbox/index.ts";
import { Button } from "../../actions/button/index.ts";
import { arrowUp } from "../../../icons/glyphs/arrowUp.ts";
import { mail } from "../../../icons/glyphs/mail.ts";
import type { IconProp } from "../../../icons/types.ts";
import { authCard, authAction, authLink, providerButtons, looksLikeEmail, type AuthCardProps, type AuthProvider } from "../auth-shell.ts";
import tr from "./tr.ts";

messages("tr", tr);

export type { AuthProvider, AuthMotion, AuthMoment } from "../auth-shell.ts";

/** What `onSubmit` gets. */
export interface SignInValues { email: string; password: string; remember: boolean }
/** Parts that can be switched off with `parts`. */
export type SignInPart = "remember" | "forgot" | "providers" | "magic" | "signUp" | "capsLock";

/** Own texts. */
export interface SignInFormLabels {
  email?: string; password?: string; emailPlaceholder?: string; remember?: string; forgot?: string;
  submit?: string; magic?: string; signUpPrompt?: string; signUp?: string; capsLock?: string;
  emailMissing?: string; emailInvalid?: string; passwordMissing?: string; or?: string; providers?: string;
  /** "Continue with GitHub". */
  continueWith?: ((name: string) => string) | undefined;
}

export interface SignInFormProps extends AuthCardProps {
  /** Signs in with `{ email, password, remember }`: return a promise; reject with an Error to show its message (`{ field: "email" }` focuses the e-mail). @tr `{ email, password, remember }` ile giriş yapar: bir söz döndür; mesajını göstermek için Error ile reddet (`{ field: "email" }` e-postaya odaklanır). */
  onSubmit: (values: SignInValues) => unknown;
  /** Called after `onSubmit` fulfilled. @tr `onSubmit` başarıyla bitince çağrılır. */
  onSuccess?: Handler<[values: SignInValues]> | undefined;
  /** The e-mail to start with (a returning user). @tr Başlangıçtaki e-posta (geri dönen kullanıcı). */
  email?: string | undefined;
  /** Remember me starts checked. @tr "Beni hatırla" işaretli başlar. */
  remember?: boolean | undefined;
  /** Provider buttons: `[{ id, label, icon, href }]`. @tr Sağlayıcı düğmeleri: `[{ id, label, icon, href }]`. */
  providers?: MaybeFn<readonly AuthProvider[] | undefined>;
  /** Called with the provider's id (may return a promise: the button is busy meanwhile). @tr Sağlayıcının kimliğiyle çağrılır (söz döndürebilir: bu sırada düğme meşgul). */
  onProvider?: ((id: string) => unknown) | undefined;
  /** "Forgot password?" calls this with the typed e-mail. @tr "Parolamı unuttum" yazılan e-postayla bunu çağırır. */
  onForgot?: Handler<[email: string]> | undefined;
  /** "Forgot password?" as a link. @tr "Parolamı unuttum" bağlantı olarak. */
  forgotHref?: string | undefined;
  /** "E-mail me a link instead": called with the e-mail (a promise keeps it busy). @tr "Bunun yerine bağlantı gönder": e-postayla çağrılır (söz bitene dek meşgul). */
  onMagicLink?: ((email: string) => unknown) | undefined;
  /** "Create an account" calls this. @tr "Hesap oluştur" bunu çağırır. */
  onSignUp?: Handler<[]> | undefined;
  /** "Create an account" as a link. @tr "Hesap oluştur" bağlantı olarak. */
  signUpHref?: string | undefined;
  /** Which optional parts show: `true` (default) all, `false` none, or a list ("remember", "forgot", "providers", "magic", "signUp", "capsLock"). @tr Hangi isteğe bağlı parçalar görünür: `true` (varsayılan) hepsi, `false` hiçbiri ya da liste ("remember", "forgot", "providers", "magic", "signUp", "capsLock"). */
  parts?: boolean | readonly SignInPart[] | undefined;
  /** Icon of the Caps Lock warning (default ↑). @tr Caps Lock uyarısının ikonu (varsayılan ↑). */
  capsIcon?: IconProp;
  /** Icon of the magic link button (default an envelope); `false` none. @tr Sihirli bağlantı düğmesinin ikonu (varsayılan zarf); `false` yok. */
  magicIcon?: IconProp;
  /** Locks the whole form. @tr Tüm formu kilitler. */
  disabled?: MaybeFn<boolean | undefined>;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: SignInFormLabels | undefined;
}

/**
 * The sign-in screen: e-mail, password, remember me, forgot password, providers, magic link and sign-up, every action a
 * hook. `<SignInForm onSubmit={(v) => auth.signIn(v)} providers={[{ id: "github", label: "GitHub", icon: "simple-icons:github" }]} />`
 */
export function SignInForm(props: SignInFormProps): Element {
  const L = (): SignInFormLabels => props.labels ?? {};
  const part = (k: SignInPart): boolean => hasPart(props.parts, k);
  const email = signal(props.email ?? ""), password = signal(""), remember = signal(!!props.remember);
  const errs = signal<{ email?: string | undefined; password?: string | undefined }>({});
  const bad = signal<"email" | "password" | null>(null);
  const caps = signal(false);
  const act = authAction();
  const off = (): boolean => !!val(props.disabled) || act.busy() != null;
  let form!: HTMLFormElement;

  const focus = (name: "email" | "password", select = false): void => {
    const el = form?.querySelector<HTMLInputElement>(`input[name="${name}"]`);
    el?.focus();
    if (select) el?.select?.();
  };
  const checkEmail = (): string | undefined => {
    const v = email.peek().trim();
    return !v ? L().emailMissing ?? t`Enter your e-mail address` : !looksLikeEmail(v) ? L().emailInvalid ?? t`Enter a valid e-mail address` : undefined;
  };
  const submit = async (): Promise<void> => {
    if (off()) return;
    const e = { email: checkEmail(), password: password.peek() ? undefined : L().passwordMissing ?? t`Enter your password` };
    errs.set(e);
    if (e.email || e.password) { focus(e.email ? "email" : "password"); return; }
    const values: SignInValues = { email: email.peek().trim(), password: password.peek(), remember: remember.peek() };
    const ok = await act.run("submit", () => props.onSubmit(values), (err) => {
      const f = (err as { field?: unknown } | null)?.field === "email" ? "email" : "password";
      bad.set(f);
      focus(f, true);
    });
    if (ok) props.onSuccess?.(values);
  };
  const magic = async (): Promise<void> => {
    const e = checkEmail();
    errs.set({ email: e });
    if (e) { focus("email"); return; }
    await act.run("magic", () => props.onMagicLink?.(email.peek().trim()));
  };
  // Caps Lock: read from the key events of the password (the modifier state), gone when the field loses focus
  const capsKey = (e: KeyboardEvent): void => { if (typeof e.getModifierState === "function") caps.set(e.getModifierState("CapsLock")); };

  const body = [
    () => (part("providers") ? providerButtons(() => val(props.providers), props.onProvider, act, { continueWith: L().continueWith, or: L().or, providers: L().providers })() : null),
    form = h("form", { class: "m-auth-form m-signin-form", novalidate: true, onSubmit: (e: Event) => { e.preventDefault(); void submit(); } },
      h(Field, {
        class: "m-signin-email", label: live(() => L().email ?? t`E-mail`), error: live(() => errs().email ?? null),
        get children() { return h(EmailInput, { name: "email", value: email, autocomplete: "username", required: true, disabled: live(off), placeholder: live(() => L().emailPlaceholder ?? t`you@example.com`),
          invalid: live(() => (bad() === "email" ? true : null)), onChange: () => { if (bad.peek() === "email") bad.set(null); if (errs.peek().email) errs.set({ ...errs.peek(), email: undefined }); } }); },
      }),
      h("div", { class: "m-signin-pass", onKeyDown: capsKey, onKeyUp: capsKey, onFocusOut: () => caps.set(false) },
        h(Field, {
          label: live(() => L().password ?? t`Password`), error: live(() => errs().password ?? null),
          get children() { return h(PasswordInput, { name: "password", value: password, autocomplete: "current-password", required: true, disabled: live(off),
            invalid: live(() => (bad() === "password" ? true : null)), onChange: () => { if (bad.peek() === "password") bad.set(null); if (errs.peek().password) errs.set({ ...errs.peek(), password: undefined }); } }); },
        }),
        // a polite live region that is always there, so the warning is announced when it appears
        h("p", { class: "m-signin-caps", role: "status" }, () => (part("capsLock") && caps()
          ? [ownIcon(props.capsIcon, arrowUp, "m-signin-caps-icon"), h("span", {}, L().capsLock ?? t`Caps Lock is on`)] : null))),
      () => {
        const rem = part("remember"), forgot = part("forgot") ? authLink(() => L().forgot ?? t`Forgot password?`, props.forgotHref, props.onForgot ? () => props.onForgot?.(email.peek().trim()) : undefined, "m-signin-forgot") : null;
        return rem || forgot ? h("div", { class: "m-auth-row" },
          rem ? h(Checkbox, { class: "m-signin-remember", name: "remember", value: remember, disabled: live(off), label: () => L().remember ?? t`Remember me` }) : h("span", {}),
          forgot) : null;
      },
      h(Button, { type: "submit", variant: "primary", block: true, class: "m-signin-submit", loading: () => act.busy() === "submit", disabled: () => !!val(props.disabled) || (act.busy() != null && act.busy() !== "submit") },
        () => L().submit ?? t`Sign in`),
      () => (part("magic") && props.onMagicLink ? h(Button, {
        variant: "ghost", block: true, class: "m-signin-magic", icon: ownIcon(props.magicIcon, mail, "m-signin-magic-icon") ?? undefined,
        loading: () => act.busy() === "magic", disabled: () => !!val(props.disabled) || (act.busy() != null && act.busy() !== "magic"), onClick: () => { void magic(); },
      }, () => L().magic ?? t`E-mail me a link instead`) : null)) as HTMLFormElement,
  ];

  return authCard(props, {
    kind: "signin", title: () => t`Sign in`, subtitle: () => t`Welcome back`, error: act.error, body,
    footer: () => {
      const link = part("signUp") ? authLink(() => L().signUp ?? t`Create an account`, props.signUpHref, props.onSignUp, "m-signin-signup") : null;
      return link ? [h("span", {}, L().signUpPrompt ?? t`New here?`), " ", link] : null;
    },
  });
}
