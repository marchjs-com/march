// SessionExpired (march/guide): the "your session has expired" screen. A small drawn illustration that moves a little
// on the motion engine (an hourglass that ran out, a laptop handing over to a phone, an access card under a stop
// stamp), why it happened (expired / signed out elsewhere / revoked), who was signed in, a note that unsaved work is
// kept, and "Sign in again" (a hook: a returned promise keeps the button busy, a rejection shows an error). Three looks:
// a full page, an overlay (a Dialog that cannot be dismissed) or an inline card. With `watch` it appears by itself
// when march/managers/session says the session expired (that module is loaded only then). UI only: signing in is the
// app's job.
//
//   <SessionExpired onSignIn={() => auth.signIn()} keepsWork />
//   <SessionExpired look="overlay" watch reason="elsewhere" account="ayse@example.com" onSignIn={reauth} />
import "./session-expired.css";
import { signal, computed, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, uid, type MaybeFn, type ClassProp } from "../../../ui/util.ts";
import { ownPart, ownIcon } from "../../../ui/parts.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { save as saveIcon } from "../../../icons/glyphs/save.ts";
import { Empty } from "../../feedback/empty/index.ts";
import { Alert } from "../../feedback/alert/index.ts";
import { Button } from "../../actions/button/index.ts";
import { Card } from "../../data/card/index.ts";
import { Dialog, type DialogMotion } from "../../overlays/dialog/index.ts";
import { sessionArt, SESSION_MOVES } from "./art.ts";
import type { IconProp } from "../../../icons/types.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** Why the session ended: it ran out, the account signed in somewhere else, or access was revoked. */
export type SessionExpiredReason = "expired" | "elsewhere" | "revoked";
/** Own illustration motion: gets the drawing and the reason (clean up with onCleanup). */
export type SessionExpiredMotionFn = (art: Element, reason: SessionExpiredReason) => unknown;

/** Own texts of a SessionExpired (title and text have a default per reason). */
export interface SessionExpiredLabels {
  title?: string | undefined;
  text?: string | undefined;
  /** The button (default "Sign in again"). */
  signIn?: string | undefined;
  /** The account line (default "You were signed in as ayse@example.com"). */
  account?: ((name: string) => string) | undefined;
  /** The note when `keepsWork` is true (default "Your unsaved changes are kept on this device and come back after you sign in."). */
  keeps?: string | undefined;
  /** Shown when `onSignIn` fails (default "Could not sign in. Try again."). */
  error?: string | undefined;
}

export interface SessionExpiredProps {
  /** Why it ended: "expired" (default), "elsewhere" (signed in on another device) or "revoked"; title, text and drawing follow. @tr Neden bitti: "expired" (varsayılan), "elsewhere" (başka cihazda giriş yapıldı) ya da "revoked"; başlık, metin ve çizim buna uyar. */
  reason?: MaybeFn<SessionExpiredReason | undefined>;
  /** "page" (default: fills the screen), "overlay" (a Dialog over the app that cannot be dismissed) or "inline" (a card). @tr "page" (varsayılan: ekranı doldurur), "overlay" (uygulamanın üstünde kapatılamayan Dialog) ya da "inline" (bir kart). */
  look?: "page" | "overlay" | "inline" | undefined;
  /** Shown while true (default true); with `watch`, while the session manager says the session expired. @tr Doğruyken görünür (varsayılan true); `watch` ile oturum yöneticisi oturumun bittiğini söylerken. */
  open?: MaybeFn<boolean | undefined>;
  /** React to march/managers/session: shown when `session().expired()` turns true (the module loads only with this). @tr march/managers/session'a tepki verir: `session().expired()` true olunca görünür (modül yalnız bununla yüklenir). */
  watch?: boolean | undefined;
  /** "Sign in again": a returned promise keeps the button busy; a rejection shows the error line. @tr "Yeniden giriş yap": dönen söz bitene dek düğme meşgul; reddedilirse hata satırı görünür. */
  onSignIn?: (() => unknown) | undefined;
  /** Who was signed in (an e-mail or a name): "You were signed in as …". @tr Kimin giriş yaptığı (e-posta ya da ad): "… olarak giriş yapmıştınız". */
  account?: MaybeFn<string | null | undefined>;
  /** A note that unsaved work is kept: true (the default text) or your own text. @tr Kaydedilmemiş işin korunduğunu söyleyen not: true (varsayılan metin) ya da kendi metnin. */
  keepsWork?: MaybeFn<boolean | string | undefined>;
  /** The note's icon (default: a disk), `null` none. @tr Notun ikonu (varsayılan: disk), `null` yok. */
  keepsIcon?: IconProp;
  /** Own texts: title, text, signIn, `account(name)`, keeps, error. @tr Kendi metinlerin: title, text, signIn, `account(name)`, keeps, error. */
  labels?: SessionExpiredLabels | undefined;
  /** Your own illustration (a node), `false` none (default: the reason's drawing). @tr Kendi çizimin (bir düğüm), `false` yok (varsayılan: nedenin çizimi). */
  illustration?: unknown;
  /** "subtle" (default: the drawing moves a little, the content rises in), "none" / false, or `(art, reason) => …`. @tr "subtle" (varsayılan: çizim hafifçe kıpırdar, içerik yükselerek gelir), "none" / false ya da `(art, reason) => …`. */
  motion?: "subtle" | "none" | false | SessionExpiredMotionFn | undefined;
  /** The overlay's entrance: "scale" (default), "fade", "rise" or "none". @tr Overlay'in girişi: "scale" (varsayılan), "fade", "rise" ya da "none". */
  dialogMotion?: DialogMotion | undefined;
  /** Level of the title heading in the page and inline looks (default 1 for page, 2 inline). @tr Sayfa ve satır içi görünümde başlığın düzeyi (sayfada varsayılan 1, satır içinde 2). */
  headingLevel?: 1 | 2 | 3 | undefined;
  /** Extra classes on the root (the dialog panel in the overlay look). @tr Köke eklenen sınıflar (overlay görünümünde pencere paneli). */
  class?: ClassProp;
  /** More next steps after the button (e.g. "Use another account"). @tr Düğmeden sonra ek adımlar (örneğin "Başka hesap kullan"). */
  children?: unknown;
}

const TITLE: Record<string, () => string> = {
  expired: () => t`Your session has expired`,
  elsewhere: () => t`You signed in somewhere else`,
  revoked: () => t`Your access was revoked`,
};
const TEXT: Record<string, () => string> = {
  expired: () => t`For your security you were signed out after a while without activity. Sign in again to continue.`,
  elsewhere: () => t`Your account was opened on another device or tab, so you were signed out here.`,
  revoked: () => t`This session was ended, for example after a password change. Sign in again to continue.`,
};
const isPromise = (r: unknown): r is Promise<unknown> => !!r && typeof (r as Promise<unknown>).then === "function";

/** The "session expired" screen. `<SessionExpired onSignIn={signIn} keepsWork />`, `<SessionExpired look="overlay" watch onSignIn={signIn} />` */
export function SessionExpired(props: SessionExpiredProps): unknown {
  const look = props.look ?? "page";
  const reason = (): SessionExpiredReason => val(props.reason) ?? "expired";
  const motion = props.motion ?? "subtle";
  const moves = typeof motion !== "function" && !still(motion);
  const headId = uid("m-sesx");
  const lab = (): SessionExpiredLabels => props.labels ?? {};

  // the session manager is loaded only when asked to watch it
  const expired = signal<(() => boolean) | null>(null);
  if (props.watch) {
    let alive = true;
    onCleanup(() => { alive = false; });
    void import("../../../managers/session/index.ts").then((m) => { if (alive) expired.set(() => m.session().expired()); });
  }
  const shown = computed(() => val(props.open) !== false && (!props.watch || !!expired()?.()));

  const busy = signal(false), failed = signal(false);
  const signIn = (): void => {
    if (busy.peek()) return;
    failed.set(false);
    const r = props.onSignIn?.();
    if (!isPromise(r)) return;
    busy.set(true);
    r.then(() => busy.set(false), () => { busy.set(false); failed.set(true); });
  };

  const button = (): unknown => h(Button, { class: "m-sesx-signin", variant: "primary", loading: busy, "data-autofocus": "", onClick: signIn }, () => lab().signIn ?? t`Sign in again`);
  const title = (): string => lab().title ?? TITLE[reason()]?.() ?? "";
  // the lines under the title: why, who, the kept work, an error
  const lines = (): unknown[] => [
    h("p", { class: "m-sesx-text" }, () => lab().text ?? TEXT[reason()]?.() ?? ""),
    () => { const a = val(props.account); return a ? h("p", { class: "m-sesx-account" }, lab().account?.(a) ?? t`You were signed in as ${a}`) : null; },
    () => {
      const k = val(props.keepsWork);
      if (!k) return null;
      return h("p", { class: "m-sesx-keep" }, props.keepsIcon === null ? null : ownIcon(props.keepsIcon ?? undefined, saveIcon, "m-sesx-keep-icon"),
        h("span", {}, typeof k === "string" ? k : lab().keeps ?? t`Your unsaved changes are kept on this device and come back after you sign in.`));
    },
    () => failed() && h(Alert, { class: "m-sesx-error", tone: "danger" }, () => lab().error ?? t`Could not sign in. Try again.`),
  ];

  // the drawing: its marked parts loop softly; the content rises in one line after another
  const animate = (art: unknown, body: Element | null, r: SessionExpiredReason): void => {
    if (typeof motion === "function") { if (art instanceof Element) motion(art, r); return; }
    if (!moves) return;
    if (art instanceof Element) for (const part of art.querySelectorAll<SVGElement>("[data-m-move]")) {
      const m = SESSION_MOVES[part.getAttribute("data-m-move") ?? ""];
      if (m) play(part, m[0], { duration: m[1], easing: m[2], iterations: Infinity, direction: m[3] ? "alternate" : "normal", delay: Number(part.getAttribute("data-m-delay") ?? 0), fill: "both" });
    }
    if (body) [...body.children].forEach((el, i) => play(el, [{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }], { duration: 480, easing: "expo", delay: 60 * i, fill: "backwards" }));
  };
  const drawing = (r: SessionExpiredReason): unknown => (props.illustration === undefined ? sessionArt(r) : ownPart(props.illustration, () => null));

  if (look === "overlay") {
    const body = (): unknown => {
      const r = reason(), art = drawing(r);
      const box = h("div", { class: "m-sesx-dialog-body" }, art ? h("div", { class: "m-sesx-art-box" }, art) : null, lines()) as Element;
      animate(art, null, r);
      return box;
    };
    return h("span", { class: "m-sesx-host" }, h(Dialog, {
      open: shown, title, size: "sm", dismissable: false, closeButton: false, motion: props.dialogMotion ?? (moves ? undefined : "none"),
      class: cx("m-sesx", "m-sesx-overlay", val(props.class)), footer: [props.children, button()], children: body,
    }));
  }

  // page and inline: the column is an Empty (the drawing in its icon place, the steps as its actions)
  const build = (r: SessionExpiredReason): Element => {
    const art = drawing(r);
    const level = props.headingLevel ?? (look === "inline" ? 2 : 1);
    const body = h(Empty, {
      class: "m-sesx-body", size: look === "inline" ? "sm" : "md", title: false, icon: art ?? undefined, action: [button(), props.children].filter((x) => x != null),
      children: [h(`h${level}`, { class: "m-sesx-title", id: headId }, title), ...lines()],
    }) as Element;
    animate(art, body, r);
    return body;
  };
  const view = (): unknown => {
    if (!shown()) return null;
    const r = reason();
    const cls = (): string => cx("m-sesx", `m-sesx-${look}`, `m-sesx-${reason()}`, val(props.class));
    return look === "inline"
      ? h(Card, { class: cls, "aria-labelledby": headId }, build(r))
      : h("section", { class: cls, "aria-labelledby": headId }, build(r));
  };
  return view;
}

