// SignUpForm (march/account): the create-an-account screen. Name, e-mail and a new password (PasswordInput,
// autocomplete "new-password") with a strength meter (Progress) and a checklist of rules (length, letter, number,
// symbol, or your own) whose CheckMarks tick while you type; an optional confirm field; the terms consent (Checkbox)
// with its links (hooks or addresses); "Continue with …" providers from data. UI only: `onSubmit(values)` is the app's
// hook returning a promise; busy meanwhile, its rejection's message in an Alert. The card, the Alert, the "or" Divider
// and the provider Buttons come from ../auth-shell.ts (Card, Alert, Divider, Button).
import "./sign-up-form.css";
import { signal, computed } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, clamp, type MaybeFn, type Handler } from "../../../core/util.ts";
import { live } from "../../../forms/util.ts";
import { Field } from "../../../forms/field.ts";
import { hasPart } from "../../../ui/parts.ts";
import { TextInput, EmailInput } from "../../forms/text-input/index.ts";
import { PasswordInput } from "../../forms/password-input/index.ts";
import { Checkbox } from "../../forms/checkbox/index.ts";
import { Progress } from "../../feedback/progress/index.ts";
import { CheckMark } from "../../feedback/check-mark/index.ts";
import { Button } from "../../actions/button/index.ts";
import { authCard, authAction, authLink, providerButtons, looksLikeEmail, sentence, MARK, type AuthCardProps, type AuthProvider } from "../auth-shell.ts";
import tr from "./tr.ts";

messages("tr", tr);

export type { AuthProvider, AuthMotion, AuthMoment } from "../auth-shell.ts";

/** What `onSubmit` gets. */
export interface SignUpValues { name: string; email: string; password: string; consent: boolean }
/** One password rule of the checklist. */
export interface PasswordRule {
  /** A stable key (`data-rule`). */
  id: string;
  /** What the rule asks ("At least 8 characters"). */
  label: string | (() => string);
  /** True when the password meets it. */
  test: (password: string) => boolean;
}
/** Parts that can be switched off with `parts`. */
export type SignUpPart = "name" | "providers" | "meter" | "rules" | "consent" | "signIn";

/** Own texts. */
export interface SignUpFormLabels {
  name?: string; email?: string; password?: string; confirm?: string; emailPlaceholder?: string; submit?: string;
  nameMissing?: string; emailMissing?: string; emailInvalid?: string; weak?: string; mismatch?: string; consentMissing?: string;
  terms?: string; privacy?: string; signInPrompt?: string; signIn?: string; or?: string; providers?: string; strength?: string; rules?: string;
  /** The consent sentence; gets the two links as nodes. */
  consent?: ((terms: unknown, privacy: unknown) => unknown) | undefined;
  /** "Continue with GitHub". */
  continueWith?: ((name: string) => string) | undefined;
  /** The strength words, weakest first (five). */
  levels?: readonly string[] | undefined;
}

export interface SignUpFormProps extends AuthCardProps {
  /** Creates the account with `{ name, email, password, consent }`: return a promise; reject with an Error to show its message. @tr Hesabı `{ name, email, password, consent }` ile oluşturur: bir söz döndür; mesajını göstermek için Error ile reddet. */
  onSubmit: (values: SignUpValues) => unknown;
  /** Called after `onSubmit` fulfilled. @tr `onSubmit` başarıyla bitince çağrılır. */
  onSuccess?: Handler<[values: SignUpValues]> | undefined;
  /** Name to start with. @tr Başlangıçtaki ad. */
  name?: string | undefined;
  /** E-mail to start with (an invitation). @tr Başlangıçtaki e-posta (bir davet). */
  email?: string | undefined;
  /** Shortest password (default 8): the length rule. @tr En kısa parola (varsayılan 8): uzunluk kuralı. */
  minLength?: number | undefined;
  /** Own rules instead of length, letter, number and symbol: `[{ id, label, test }]`. @tr Uzunluk, harf, rakam ve simge yerine kendi kuralların: `[{ id, label, test }]`. */
  rules?: MaybeFn<readonly PasswordRule[] | undefined>;
  /** Own strength score 0–4 for the meter (default from the rules met and the length). @tr Ölçer için kendi güç puanın 0–4 (varsayılan karşılanan kurallardan ve uzunluktan). */
  strength?: ((password: string) => number) | undefined;
  /** A second password field that must match. @tr Eşleşmesi gereken ikinci parola alanı. */
  confirm?: boolean | undefined;
  /** Provider buttons: `[{ id, label, icon, href }]`. @tr Sağlayıcı düğmeleri: `[{ id, label, icon, href }]`. */
  providers?: MaybeFn<readonly AuthProvider[] | undefined>;
  /** Called with the provider's id (a promise keeps its button busy). @tr Sağlayıcının kimliğiyle çağrılır (söz bitene dek düğmesi meşgul). */
  onProvider?: ((id: string) => unknown) | undefined;
  /** The terms link as an address. @tr Koşullar bağlantısı adres olarak. */
  termsHref?: string | undefined;
  /** The terms link as a hook (open a dialog). @tr Koşullar bağlantısı kanca olarak (bir iletişim kutusu aç). */
  onTerms?: Handler<[]> | undefined;
  /** The privacy link as an address. @tr Gizlilik bağlantısı adres olarak. */
  privacyHref?: string | undefined;
  /** The privacy link as a hook. @tr Gizlilik bağlantısı kanca olarak. */
  onPrivacy?: Handler<[]> | undefined;
  /** "Sign in" calls this. @tr "Giriş yap" bunu çağırır. */
  onSignIn?: Handler<[]> | undefined;
  /** "Sign in" as a link. @tr "Giriş yap" bağlantı olarak. */
  signInHref?: string | undefined;
  /** Which optional parts show: `true` (default) all, `false` none, or a list ("name", "providers", "meter", "rules", "consent", "signIn"). The consent shows when a terms or privacy link (or `labels.consent`) is given. @tr Hangi isteğe bağlı parçalar görünür: `true` (varsayılan) hepsi, `false` hiçbiri ya da liste ("name", "providers", "meter", "rules", "consent", "signIn"). Onay kutusu bir koşullar ya da gizlilik bağlantısı (ya da `labels.consent`) verilince görünür. */
  parts?: boolean | readonly SignUpPart[] | undefined;
  /** Locks the whole form. @tr Tüm formu kilitler. */
  disabled?: MaybeFn<boolean | undefined>;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: SignUpFormLabels | undefined;
}

const TONES = ["danger", "danger", "warn", "primary", "success"] as const;

/** The default rules: length, a letter, a number, a symbol. */
export function passwordRules(min = 8): PasswordRule[] {
  return [
    { id: "length", label: () => t`At least ${min} characters`, test: (p) => [...p].length >= min },
    { id: "letter", label: () => t`A letter`, test: (p) => /\p{L}/u.test(p) },
    { id: "number", label: () => t`A number`, test: (p) => /\p{N}/u.test(p) },
    { id: "symbol", label: () => t`A symbol`, test: (p) => /[^\p{L}\p{N}\s]/u.test(p) },
  ];
}

/**
 * The create-an-account screen. `<SignUpForm onSubmit={(v) => auth.signUp(v)} termsHref="/terms" privacyHref="/privacy" />`
 */
export function SignUpForm(props: SignUpFormProps): Element {
  const L = (): SignUpFormLabels => props.labels ?? {};
  const part = (k: SignUpPart): boolean => hasPart(props.parts, k);
  const name = signal(props.name ?? ""), email = signal(props.email ?? ""), password = signal(""), again = signal(""), consent = signal(false);
  const errs = signal<Partial<Record<"name" | "email" | "password" | "confirm" | "consent", string>>>({});
  const act = authAction();
  const off = (): boolean => !!val(props.disabled) || act.busy() != null;
  const min = props.minLength ?? 8;
  const rules = (): readonly PasswordRule[] => val(props.rules) ?? passwordRules(min);
  const met = computed(() => { const p = password(); return rules().map((r) => !!p && r.test(p)); });
  const score = computed(() => {
    const p = password();
    if (!p) return 0;
    if (props.strength) return clamp(Math.round(props.strength(p)), 0, 4);
    const all = met(), n = all.filter(Boolean).length;
    return clamp(Math.round((n / Math.max(1, all.length)) * 3) + ([...p].length >= min + 4 && n === all.length ? 1 : 0), 0, 4);
  });
  const level = (s: number): string => L().levels?.[s] ?? [t`Too weak`, t`Weak`, t`Fair`, t`Good`, t`Strong`][s]!;
  const consentOn = (): boolean => part("consent") && !!(props.termsHref || props.onTerms || props.privacyHref || props.onPrivacy || L().consent);
  let form!: HTMLFormElement;
  const clear = (k: keyof ReturnType<typeof errs>): void => { if (errs.peek()[k]) errs.set({ ...errs.peek(), [k]: undefined }); };

  const submit = async (): Promise<void> => {
    if (off()) return;
    const e: ReturnType<typeof errs> = {};
    if (part("name") && !name.peek().trim()) e.name = L().nameMissing ?? t`Enter your name`;
    const mail = email.peek().trim();
    if (!mail) e.email = L().emailMissing ?? t`Enter your e-mail address`;
    else if (!looksLikeEmail(mail)) e.email = L().emailInvalid ?? t`Enter a valid e-mail address`;
    if (!met.peek().every(Boolean)) e.password = L().weak ?? t`Choose a password that meets every rule`;
    if (props.confirm && again.peek() !== password.peek()) e.confirm = L().mismatch ?? t`The passwords do not match`;
    if (consentOn() && !consent.peek()) e.consent = L().consentMissing ?? t`Accept the terms to continue`;
    errs.set(e);
    const first = (["name", "email", "password", "confirm", "consent"] as const).find((k) => e[k]);
    if (first) { form?.querySelector<HTMLInputElement>(`[name="${first}"]`)?.focus(); return; }
    const values: SignUpValues = { name: name.peek().trim(), email: mail, password: password.peek(), consent: consent.peek() };
    if (await act.run("submit", () => props.onSubmit(values))) props.onSuccess?.(values);
  };

  const field = (key: "name" | "email" | "password" | "confirm", label: () => string, control: () => unknown, cls: string): unknown =>
    h(Field, { class: cls, label: live(label), error: live(() => errs()[key] ?? null), get children() { return control(); } });

  const consentLabel = (): unknown => {
    const terms = authLink(() => L().terms ?? t`Terms of Service`, props.termsHref, props.onTerms, "m-signup-terms");
    const privacy = authLink(() => L().privacy ?? t`Privacy Policy`, props.privacyHref, props.onPrivacy, "m-signup-privacy");
    if (L().consent) return L().consent!(terms, privacy);
    return terms && privacy ? sentence(t`I agree to the ${MARK} and the ${MARK}`, terms, privacy)
      : terms || privacy ? sentence(t`I agree to the ${MARK}`, terms ?? privacy) : t`I agree to the terms`;
  };

  const body = [
    () => (part("providers") ? providerButtons(() => val(props.providers), props.onProvider, act, { continueWith: L().continueWith, or: L().or, providers: L().providers })() : null),
    form = h("form", { class: "m-auth-form m-signup-form", novalidate: true, onSubmit: (e: Event) => { e.preventDefault(); void submit(); } },
      part("name") ? field("name", () => L().name ?? t`Name`, () => h(TextInput, { name: "name", value: name, autocomplete: "name", required: true, disabled: live(off), onChange: () => clear("name") }), "m-signup-name") : null,
      field("email", () => L().email ?? t`E-mail`, () => h(EmailInput, { name: "email", value: email, autocomplete: "email", required: true, disabled: live(off), placeholder: live(() => L().emailPlaceholder ?? t`you@example.com`), onChange: () => clear("email") }), "m-signup-email"),
      h("div", { class: "m-signup-pass" },
        field("password", () => L().password ?? t`Password`, () => h(PasswordInput, { name: "password", value: password, autocomplete: "new-password", required: true, disabled: live(off), onChange: () => clear("password") }), "m-signup-password"),
        part("meter") ? h("div", { class: "m-signup-meter", "data-score": score },
          h(Progress, { class: "m-signup-bar", size: "sm", max: 4, value: score, tone: () => TONES[score()], ariaLabel: () => L().strength ?? t`Password strength` }),
          h("span", { class: "m-signup-level", "aria-hidden": "true" }, () => (password() ? level(score()) : ""))) : null,
        part("rules") ? h("ul", { class: "m-signup-rules", "aria-label": () => L().rules ?? t`Password rules` }, () => rules().map((r, i) =>
          h("li", { class: () => (met()[i] ? "m-signup-rule is-met" : "m-signup-rule"), "data-rule": r.id },
            h(CheckMark, { class: "m-signup-tick", size: "sm", variant: "soft", motion: "pop", value: () => (met()[i] ? true : "partial"), labels: () => ({ yes: t`Met`, partial: t`Not met yet` }) }),
            h("span", {}, () => val(r.label))))) : null),
      props.confirm ? field("confirm", () => L().confirm ?? t`Confirm password`, () => h(PasswordInput, { name: "confirm", value: again, autocomplete: "new-password", required: true, disabled: live(off), onChange: () => clear("confirm") }), "m-signup-confirm") : null,
      () => (consentOn() ? h("div", { class: "m-signup-consent" },
        h(Checkbox, { name: "consent", value: consent, disabled: live(off), invalid: live(() => (errs().consent ? true : null)), onChange: () => clear("consent"), get label() { return consentLabel(); } }),
        () => (errs().consent ? h("p", { class: "m-field-error m-signup-consent-error", role: "alert" }, errs().consent) : null)) : null),
      h(Button, { type: "submit", variant: "primary", block: true, class: "m-signup-submit", loading: () => act.busy() === "submit", disabled: () => !!val(props.disabled) || (act.busy() != null && act.busy() !== "submit") },
        () => L().submit ?? t`Create account`)) as HTMLFormElement,
  ];

  return authCard(props, {
    kind: "signup", title: () => t`Create your account`, subtitle: () => t`It takes less than a minute`, error: act.error, body,
    footer: () => {
      const link = part("signIn") ? authLink(() => L().signIn ?? t`Sign in`, props.signInHref, props.onSignIn, "m-signup-signin") : null;
      return link ? [h("span", {}, L().signInPrompt ?? t`Already have an account?`), " ", link] : null;
    },
  });
}
