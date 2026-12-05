// The shell shared by the account screens of march/account (SignInForm, SignUpForm, ForgotPasswordForm, VerifyEmail,
// MagicLinkWait): not a component, one small module they all import (like workspace/tree-layout.ts).
//   authCard(props, { title, subtitle, error, body, footer })   the card: logo, heading, subtitle, error Alert, body, footer
//   authAction()                                                one hook call at a time: busy key, error text from the rejection
//   providerButtons(props, act)                                 "Continue with …" buttons from data, the "or" Divider after them
//   cooldown(seconds, now)                                      "Resend in 30 s": a countdown read from an injected clock
//   moment(props.motion, el, "enter" | "shake" | "success" | "float")   the screens' motion, on the motion engine
// UI only: nothing here talks to a server, stores or logs a value; every action is the app's hook returning a promise.
import "./auth-shell.css";
import { signal, computed, onCleanup, type Accessor } from "../../core/reactive.ts";
import { h } from "../../dom/h.ts";
import { t, messages } from "../../core/i18n.ts";
import { val, cx, uid, later, type MaybeFn, type ClassProp, type Handler } from "../../core/util.ts";
import { ownPart } from "../../ui/parts.ts";
import { errorText } from "../../ui/format.ts";
import { play, type Played } from "../../motion/play.ts";
import { still } from "../../motion/engine/parts.ts";
import { Card } from "../data/card/index.ts";
import { Alert } from "../feedback/alert/index.ts";
import { Divider } from "../layout/stack/index.ts";
import { Button, type ButtonHref } from "../actions/button/index.ts";
import type { IconProp } from "../../icons/types.ts";

messages("tr", {
  "or": "ya da",
  "Continue with {0}": "{0} ile devam et",
  "Sign-in options": "Giriş seçenekleri",
  "Resend in {0} s": "{0} sn sonra yeniden gönder",
  "Resend": "Yeniden gönder",
  "Sent again. Check your inbox.": "Yeniden gönderildi. Gelen kutuna bak.",
  "Something went wrong. Try again.": "Bir sorun oluştu. Yeniden deneyin.",
});

/** A moment of an account screen that may move: a step coming in, a wrong code, a success, the waiting envelope. */
export type AuthMoment = "enter" | "shake" | "success" | "float";
/** How an account screen moves: "subtle" (default), "none" / false, or your own `(el, moment) => playback`. */
export type AuthMotion = "subtle" | "none" | false | ((el: HTMLElement, moment: AuthMoment) => Played | void);

/** A sign-in provider drawn as a "Continue with …" button. */
export interface AuthProvider {
  /** Passed to `onProvider`. */
  id: string;
  /** The provider's name ("GitHub"): the button says "Continue with GitHub". */
  label: string;
  /** The provider's icon (an icon name such as "simple-icons:github", a glyph or a node). */
  icon?: IconProp;
  /** A link instead of the hook (the provider's sign-in address). */
  href?: string | undefined;
  /** Not clickable. */
  disabled?: boolean | undefined;
}

/** Props every account screen has: the card around it. */
export interface AuthCardProps {
  /** A logo above the title (a node, an icon or text); `false` none. @tr Başlığın üstünde logo (düğüm, ikon ya da metin); `false` yok. */
  logo?: unknown;
  /** The heading (default per screen, translated). @tr Başlık (varsayılan her ekranın kendi metni, çevrilir). */
  title?: MaybeFn<string | undefined>;
  /** The line under the heading (default per screen); `false` none. @tr Başlığın altındaki satır (varsayılan her ekranın kendi metni); `false` yok. */
  subtitle?: unknown;
  /** Level of the heading (default 1: the screen is the page). @tr Başlığın düzeyi (varsayılan 1: ekran sayfanın kendisi). */
  headingLevel?: 1 | 2 | 3 | undefined;
  /** The footer under the card (default per screen, e.g. the sign-up link); `false` none. @tr Kartın altındaki alt bilgi (varsayılan her ekranınki, ör. kayıt bağlantısı); `false` yok. */
  footer?: unknown;
  /** No card frame (inside your own dialog or panel). @tr Kart çerçevesi yok (kendi iletişim kutun ya da panelinin içinde). */
  plain?: boolean | undefined;
  /** "subtle" (default: steps rise in, a wrong code shakes, success pops), "none" / false, or your own `(el, moment) => playback`. Reduced motion is honoured. @tr "subtle" (varsayılan: adımlar yükselerek gelir, yanlış kod sallanır, başarı belirir), "none" / false ya da kendi `(el, moment) => playback` fonksiyonun. Azaltılmış hareket tercihine uyar. */
  motion?: MaybeFn<AuthMotion | undefined>;
  /** Extra classes on the card. @tr Karta eklenen sınıflar. */
  class?: ClassProp;
}

const FRAMES: Record<AuthMoment, [Keyframe[], number, string]> = {
  enter: [[{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], 320, "expo"],
  shake: [[{ transform: "translateX(0px)" }, { transform: "translateX(-8px)" }, { transform: "translateX(7px)" }, { transform: "translateX(-5px)" }, { transform: "translateX(3px)" }, { transform: "translateX(0px)" }], 380, "out"],
  success: [[{ opacity: 0, transform: "scale(.5)" }, { opacity: 1, transform: "none" }], 460, "back"],
  float: [[{ transform: "translateY(0px)" }, { transform: "translateY(-7px)" }], 2400, "in-out"],
};

/** Play a moment on the motion engine (or the app's own function); nothing when motion is off or reduced. */
export function moment(motion: MaybeFn<AuthMotion | undefined>, el: Element | null | undefined, what: AuthMoment): Played | void {
  const m = val(motion) ?? "subtle";
  if (!el) return;
  if (typeof m === "function") return m(el as HTMLElement, what);
  if (still(m)) return;
  const [frames, duration, easing] = FRAMES[what];
  const loop = what === "float";
  const p = play(el, frames, { duration, easing, fill: loop ? "both" : "none", ...(loop ? { iterations: Infinity, direction: "alternate" as const } : {}) });
  if (loop) onCleanup(() => p.cancel());
  return p;
}

/** One hook call at a time: `busy()` names the running one, `error()` is the text of the last rejection. */
export interface AuthAction {
  busy: Accessor<string | null>;
  error: Accessor<string | null>;
  setError(text: string | null): void;
  /** Runs `fn` (ignored while another call runs); resolves true when it fulfilled, false when it rejected. */
  run(key: string, fn: () => unknown, onFail?: (e: unknown) => void): Promise<boolean>;
}

/** The busy / error state of a screen's hooks. A rejection's message (`new Error("Wrong password")`) is shown as it is. */
export function authAction(): AuthAction {
  const busy = signal<string | null>(null), error = signal<string | null>(null);
  return {
    busy, error, setError: (x) => error.set(x),
    async run(key, fn, onFail) {
      if (busy.peek()) return false;
      error.set(null);
      busy.set(key);
      try { await fn(); busy.set(null); return true; }
      catch (e) { busy.set(null); error.set(errorText(e) || t`Something went wrong. Try again.`); onFail?.(e); return false; }
    },
  };
}

/** "Resend in 30 s": seconds left until `start()` may run again, read from the clock (`now`, reactive when it reads a signal). */
export function cooldown(seconds: () => number, now?: () => number | Date): { left: Accessor<number>; start(): void } {
  const clock = (): number => { const v = now?.() ?? Date.now(); return typeof v === "number" ? v : v.getTime(); };
  const until = signal(0), beat = signal(0);
  const left = computed(() => { beat(); return Math.max(0, Math.ceil((until() - clock()) / 1000)); });
  let id: ReturnType<typeof setTimeout> | undefined;
  onCleanup(() => clearTimeout(id));
  // one beat a second while counting (the text follows the clock; a signal clock drives it directly in tests)
  const tick = (): void => { beat.set(beat.peek() + 1); if (left.peek() > 0) id = later(tick, 1000); };
  return { left, start: () => { clearTimeout(id); until.set(clock() + Math.max(0, seconds()) * 1000); beat.set(beat.peek() + 1); id = later(tick, 1000); } };
}

/** The provider buttons ("Continue with GitHub"), then the "or" line; nothing without providers. */
export function providerButtons(list: MaybeFn<readonly AuthProvider[] | undefined>, onProvider: Handler<[id: string]> | ((id: string) => unknown) | undefined,
  act: AuthAction, texts: { continueWith?: ((name: string) => string) | undefined; or?: string | undefined; providers?: string | undefined } = {}): () => unknown {
  return () => {
    const items = val(list) ?? [];
    if (!items.length) return null;
    return [
      h("div", { class: "m-auth-providers", role: "group", "aria-label": () => texts.providers ?? t`Sign-in options` },
        items.map((p) => h(Button, {
          class: "m-auth-provider", block: true, icon: p.icon, disabled: () => !!p.disabled || (act.busy() != null && act.busy() !== `provider:${p.id}`),
          loading: () => act.busy() === `provider:${p.id}`, "data-provider": p.id,
          ...(p.href ? { href: p.href as ButtonHref } : { onClick: () => { void act.run(`provider:${p.id}`, () => onProvider?.(p.id)); } }),
        }, () => texts.continueWith?.(p.label) ?? t`Continue with ${p.label}`))),
      h(Divider, { class: "m-auth-or", label: () => texts.or ?? t`or` }),
    ];
  };
}

/** Parts of the card a screen fills. */
export interface AuthCardParts {
  /** Screen name, a class `m-auth-<kind>`. */
  kind: string;
  title: () => string;
  subtitle: () => unknown;
  /** The error Alert's text (null: none). */
  error: Accessor<string | null>;
  body: unknown;
  footer?: (() => unknown) | undefined;
  /** The heading's id (so the screen can name itself). */
  headId?: string | undefined;
}

/** The card of an account screen: logo, heading, subtitle, the error Alert, the body and the footer. */
export function authCard(props: AuthCardProps, parts: AuthCardParts): Element {
  const headId = parts.headId ?? uid("m-auth");
  const level = props.headingLevel ?? 1;
  const foot = props.footer === undefined ? parts.footer?.() ?? null : ownPart(props.footer, () => null);
  return h(Card, {
    as: "section", plain: props.plain, "aria-labelledby": headId,
    class: () => cx("m-auth", `m-auth-${parts.kind}`, val(props.class)), footer: foot == null ? undefined : h("div", { class: "m-auth-foot" }, foot),
  },
  h("header", { class: "m-auth-head" },
    props.logo === undefined || props.logo === false || props.logo === null ? null : h("div", { class: "m-auth-logo" }, ownPart(props.logo, () => null)),
    h(`h${level}`, { class: "m-auth-title", id: headId }, () => val(props.title) ?? parts.title()),
    () => { const s = props.subtitle === undefined ? parts.subtitle() : ownPart(props.subtitle, () => null); return s == null || s === "" ? null : h("p", { class: "m-auth-sub" }, s); }),
  () => { const e = parts.error(); return e ? h(Alert, { tone: "danger", class: "m-auth-error" }, e) : null; },
  h("div", { class: "m-auth-body" }, parts.body)) as Element;
}

/** Texts of the resend button. */
export interface ResendTexts { resend?: string | undefined; resendIn?: ((seconds: number) => string) | undefined; sent?: string | undefined }

/** The resend button with its cooldown ("Resend in 24 s") and a polite "Sent again" line after a resend. */
export function resendPart(act: AuthAction, wait: { left: Accessor<number>; start(): void }, run: () => unknown, texts: () => ResendTexts, extra: Record<string, unknown> = {}): unknown[] {
  const note = signal(false);
  return [
    h(Button, {
      variant: "secondary", block: true, ...extra, class: "m-auth-resend", loading: () => act.busy() === "resend",
      disabled: () => wait.left() > 0 || (act.busy() != null && act.busy() !== "resend"),
      onClick: async () => { note.set(false); if (await act.run("resend", run)) { note.set(true); wait.start(); } },
    }, () => { const n = wait.left(); return n > 0 ? texts().resendIn?.(n) ?? t`Resend in ${n} s` : texts().resend ?? t`Resend`; }),
    h("p", { class: "m-auth-note", role: "status" }, () => (note() ? texts().sent ?? t`Sent again. Check your inbox.` : "")),
  ];
}

/** A link-like button: an `href` draws a link, otherwise the hook runs. Nothing without either. */
export function authLink(text: () => string, href: string | undefined, onClick: (() => unknown) | undefined, cls: string): unknown {
  if (!href && !onClick) return null;
  return h(Button, { variant: "link", class: cx("m-auth-link", cls), ...(href ? { href: href as ButtonHref } : { onClick: () => { void onClick?.(); } }) }, text);
}

/** A rough e-mail check (something@something.tld): the server decides; this only catches typos before a round trip. */
export const looksLikeEmail = (s: string): boolean => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.trim());

/** The e-mail address in a sentence ("We sent a link to ada@example.com"): bold, breaks anywhere when long. */
export const emailPart = (email: () => string): Element => h("strong", { class: "m-auth-email", dir: "ltr" }, email) as Element;

/** A translated sentence with a node in it: `sentence(t\`We sent a link to ${MARK}.\`, node)`. */
export const MARK = "\u0001";
export function sentence(text: string, ...nodes: unknown[]): unknown[] {
  const out: unknown[] = [];
  text.split(MARK).forEach((s, i) => { if (s) out.push(s); if (i < nodes.length) out.push(nodes[i]); });
  return out;
}
