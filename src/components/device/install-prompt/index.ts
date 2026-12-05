// InstallPrompt (march/device): "Install this app" at the right moment. Chromium browsers fire beforeinstallprompt
// when a site can be installed: it is caught (installPrompt() listens from the moment the module loads, so import it
// early), the browser's own mini bar is held back, and our card, band or button offers it with the app's icon, name and
// what it brings; Install opens the browser's dialog. Safari on iPhone and iPad has no such event: the card shows the
// two steps (Share, then Add to Home Screen). Installed (or opened as the app) it shows nothing; "Not now" is
// remembered for a number of days.
//
// READ prop variant, appName, description, icon, benefits, snooze, demo, labels, motion, onInstall, onDismiss
// STATE state (installPrompt: unavailable | available | ios | installed), snoozed, busy
// LISTEN window beforeinstallprompt (preventDefault, kept), appinstalled; matchMedia display-mode standalone
// STORE local (the snooze, through the storage manager)
// COMPOSE Button (Install, Not now), IconButton (close), Picture (the app's icon)
// ANIMATE enter (play: rises in), unless still(motion)
// EMIT onInstall(outcome), onDismiss
// TRANSLATE every text
import "./install-prompt.css";
import { signal, computed, effect, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, on, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { storage } from "../../../managers/storage/index.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { defineIcon, svgIcon } from "../../../icons/svg.ts";
import { x as xIcon } from "../../../icons/glyphs/x.ts";
import { check } from "../../../icons/glyphs/check.ts";
import { download } from "../../../icons/glyphs/download.ts";
import { Button } from "../../actions/button/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { Picture } from "../../media/picture/index.ts";
import tr from "./tr.ts";

messages("tr", tr);

interface PromptEvent extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> }
/** Where installing stands on this device. @tr Bu aygıtta yüklemenin durumu. */
export type InstallState = "unavailable" | "available" | "ios" | "installed";

const standalone = (): boolean => !!globalThis.matchMedia?.("(display-mode: standalone)")?.matches || (globalThis.navigator as Navigator & { standalone?: boolean } | undefined)?.standalone === true;
const isIosSafari = (): boolean => { const ua = globalThis.navigator?.userAgent ?? ""; return /iP(hone|ad|od)/.test(ua) && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua); };

let shared: { state: () => InstallState; prompt: () => Promise<"accepted" | "dismissed" | "unavailable"> } | null = null;
/** The page's install state, caught from the moment it is first called (call it early, at start-up): `state()`, `prompt()`. @tr Sayfanın yükleme durumu, ilk çağrıldığı andan itibaren yakalanır (erken, açılışta çağırın): `state()`, `prompt()`. */
export function installPrompt(): { state: () => InstallState; prompt: () => Promise<"accepted" | "dismissed" | "unavailable"> } {
  if (shared) return shared;
  const state = signal<InstallState>(standalone() ? "installed" : isIosSafari() ? "ios" : "unavailable");
  let event: PromptEvent | null = null;
  on(globalThis.window, "beforeinstallprompt", (e) => { e.preventDefault(); event = e as PromptEvent; if (state.peek() !== "installed") state.set("available"); });
  on(globalThis.window, "appinstalled", () => { event = null; state.set("installed"); });
  return (shared = {
    state,
    async prompt() {
      if (!event) return "unavailable";
      const e = event;
      event = null;
      await e.prompt();
      const { outcome } = await e.userChoice;
      state.set(outcome === "accepted" ? "installed" : "unavailable");
      return outcome;
    },
  });
}

/** Own texts. @tr Kendi metinler. */
export interface InstallPromptLabels {
  title?: string | undefined;
  install?: string | undefined;
  later?: string | undefined;
  close?: string | undefined;
  installed?: string | undefined;
  iosStep1?: string | undefined;
  iosStep2?: string | undefined;
}

export interface InstallPromptProps {
  /** "card" (default: a floating card), "band" (a strip) or "button" (a single Install button). @tr "card" (varsayılan: yüzen kart), "band" (şerit) ya da "button" (tek bir Yükle düğmesi). */
  variant?: MaybeFn<"card" | "band" | "button" | undefined>;
  /** The app's name. @tr Uygulamanın adı. */
  appName?: MaybeFn<string | undefined>;
  /** A line about what it brings ("Works offline, opens in one tap"). @tr Ne getirdiğine dair bir satır ("Çevrimdışı çalışır, tek dokunuşla açılır"). */
  description?: MaybeFn<string | undefined>;
  /** The app's icon (an image address). @tr Uygulamanın simgesi (bir görsel adresi). */
  icon?: MaybeFn<string | undefined>;
  /** A short list of benefits. @tr Kısa bir yarar listesi. */
  benefits?: MaybeFn<readonly string[] | undefined>;
  /** Days "Not now" keeps it away (default 14; 0: only this visit). @tr "Şimdi değil"in onu uzak tuttuğu gün (varsayılan 14; 0: yalnız bu ziyaret). */
  snooze?: number | undefined;
  /** Show it as if the page could be installed ("available" or "ios"), for demos and screenshots; Install then resolves "accepted" after a moment. @tr Sayfa yüklenebilirmiş gibi gösterir ("available" ya da "ios"), deneme ve ekran görüntüsü için; Yükle kısa süre sonra "accepted" ile çözülür. */
  demo?: MaybeFn<"available" | "ios" | false | undefined>;
  /** Called with the outcome of Install. @tr Yükle'nin sonucuyla çağrılır. */
  onInstall?: Handler<[outcome: "accepted" | "dismissed" | "unavailable"]> | undefined;
  /** Called when it is put away (Not now, ×). @tr Kaldırılınca çağrılır (Şimdi değil, ×). */
  onDismiss?: Handler<[]> | undefined;
  /** Own texts. @tr Kendi metinler. */
  labels?: InstallPromptLabels | undefined;
  /** false / "none": appears without animation (reduced motion does the same). @tr false / "none": animasyonsuz görünür (azaltılmış hareket de aynısını yapar). */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Extra classes. @tr Ek sınıflar. */
  class?: ClassProp;
}

const KEY = "install.snoozed";
const shareGlyph = defineIcon("share-ios", ["M12 3v12", "M8 7l4-4 4 4", "M6 11H5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2h-1"]);
const addGlyph = defineIcon("add-square", ["M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z", "M12 8v8", "M8 12h8"]);

/** `<InstallPrompt appName="Notes" description="Works offline" icon="/icon-192.png" />` */
export function InstallPrompt(props: InstallPromptProps): Element {
  const L = (): InstallPromptLabels => props.labels ?? {};
  const real = installPrompt();
  const until = storage().local.getSync<number>(KEY, 0) ?? 0;
  const snoozed = signal(until > Date.now()), busy = signal(false), done = signal(false), demoInstalled = signal(false);
  const state = computed<InstallState>(() => { const d = val(props.demo); if (d) return demoInstalled() ? "installed" : d; return real.state(); });
  const variant = (): "card" | "band" | "button" => val(props.variant) ?? "card";
  const shown = computed(() => (variant() === "button" ? state() !== "unavailable" : !snoozed() && (state() === "available" || state() === "ios" || done())));
  const name = (): string => val(props.appName) ?? globalThis.document?.title ?? "";

  const install = async (): Promise<void> => {
    busy.set(true);
    let outcome: "accepted" | "dismissed" | "unavailable";
    if (val(props.demo)) { await new Promise((r) => setTimeout(r, 600)); outcome = "accepted"; demoInstalled.set(true); }
    else outcome = await real.prompt().catch(() => "unavailable" as const);
    busy.set(false);
    if (outcome === "accepted") done.set(true);
    props.onInstall?.(outcome);
  };
  const dismiss = (): void => {
    const days = props.snooze ?? 14;
    if (days > 0) storage().local.setSync(KEY, Date.now() + days * 86_400_000);
    snoozed.set(true);
    props.onDismiss?.();
  };

  const body = (): unknown => {
    const st = state(), v = variant();
    if (v === "button") return st === "installed"
      ? h(Button, { class: "m-install-btn", variant: "secondary", icon: check, disabled: true }, L().installed ?? t`Installed`)
      : st === "ios" ? h("span", { class: "m-install-ios-inline" }, svgIcon(shareGlyph, "m-svg"), L().iosStep2 ?? t`Then choose “Add to Home Screen”`)
      : h(Button, { class: "m-install-btn", variant: "primary", icon: download, loading: busy, onClick: install }, L().install ?? t`Install`);
    const icon = val(props.icon), desc = val(props.description), list = val(props.benefits) ?? [];
    const head = h("div", { class: "m-install-head" },
      icon ? h(Picture, { class: "m-install-icon", src: icon, alt: "", width: 48, height: 48 }) : h("span", { class: "m-install-icon is-blank", "aria-hidden": "true" }, svgIcon(download, "m-svg")),
      h("div", { class: "m-install-text" },
        h("strong", { class: "m-install-title" }, L().title ?? (name() ? t`Install ${name()}` : t`Install the app`)),
        desc ? h("p", { class: "m-install-desc" }, desc) : null),
      v === "card" ? h(IconButton, { class: "m-install-close", size: "sm", variant: "ghost", icon: xIcon, label: L().close ?? t`Close`, onClick: dismiss }) : null);
    if (st === "installed") return [head, h("p", { class: "m-install-done", role: "status" }, svgIcon(check, "m-svg"), L().installed ?? t`Installed: open it from your home screen or app list.`)];
    return [
      head,
      v === "card" && list.length ? h("ul", { class: "m-install-list" }, ...list.map((b) => h("li", null, svgIcon(check, "m-svg"), b))) : null,
      st === "ios"
        ? h("ol", { class: "m-install-steps" },
            h("li", null, h("span", { class: "m-install-step-icon" }, svgIcon(shareGlyph, "m-svg")), L().iosStep1 ?? t`Tap the Share button in the toolbar`),
            h("li", null, h("span", { class: "m-install-step-icon" }, svgIcon(addGlyph, "m-svg")), L().iosStep2 ?? t`Then choose “Add to Home Screen”`))
        : null,
      h("div", { class: "m-install-actions" },
        h(Button, { variant: "ghost", size: "sm", onClick: dismiss }, L().later ?? t`Not now`),
        st === "available" ? h(Button, { variant: "primary", size: "sm", icon: download, loading: busy, onClick: install }, L().install ?? t`Install`) : null),
    ];
  };
  const root = h("div", {
    class: () => cx("m-install", `is-${variant()}`, `is-${state()}`, val(props.class)), role: () => (variant() === "button" ? null : "region"),
    "aria-label": () => (variant() === "button" ? null : L().title ?? (name() ? t`Install ${name()}` : t`Install the app`)), hidden: () => !shown(),
  }, () => (shown() ? body() : null)) as HTMLElement;
  effect(() => { if (shown() && variant() !== "button" && !untrack(() => still(props.motion))) play(root, { opacity: [0, 1], transform: ["translateY(12px)", "translateY(0)"] }, { duration: 320, easing: "out" }); });
  return root;
}
