// WakeLockToggle (march/device): "Keep the screen on" for a recipe, a map, a presentation or a timer. While it is on
// the page holds a screen wake lock; the browser drops the lock when the tab is hidden, so it asks again when the tab
// comes back. Where the browser has no wake lock (or the page is not allowed one) the switch is off and disabled with
// the reason under it. A switch (Toggle) or a pressed icon button.
//
// READ prop value (bind), variant, label, hint, labels, onError
// STATE on (wanted), held (the lock is held), error
// REACT on → request / release the lock; LISTEN document visibilitychange → request again while wanted
// COMPOSE Toggle (switch), IconButton (button)
// ARIA pressed / checked (from the composed control), described by the hint
// TRANSLATE every text
import "./wake-lock-toggle.css";
import { signal, effect, untrack, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, on, uid, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { model, live } from "../../../forms/util.ts";
import { sun } from "../../../icons/glyphs/sun.ts";
import { Toggle } from "../../forms/toggle/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import tr from "./tr.ts";

messages("tr", tr);

type Sentinel = EventTarget & { release(): Promise<void>; released?: boolean };
type WakeNav = Navigator & { wakeLock?: { request(type: "screen"): Promise<Sentinel> } };

/** Whether this browser can keep the screen on. @tr Bu tarayıcı ekranı açık tutabiliyor mu. */
export const wakeLockSupported = (): boolean => typeof (globalThis.navigator as WakeNav | undefined)?.wakeLock?.request === "function";

/** One screen wake lock: `request()` holds it, `release()` lets it go; `held()` is live (the browser may drop it). @tr Bir ekran uyanık tutma kilidi: `request()` tutar, `release()` bırakır; `held()` canlıdır (tarayıcı bırakabilir). */
export function screenWakeLock(): { held: () => boolean; request: () => Promise<boolean>; release: () => Promise<void> } {
  const held = signal(false);
  let sentinel: Sentinel | null = null;
  return {
    held,
    async request() {
      if (sentinel && !sentinel.released) return true;
      if (!wakeLockSupported()) return false;
      sentinel = await (globalThis.navigator as WakeNav).wakeLock!.request("screen");
      held.set(true);
      sentinel.addEventListener("release", () => { held.set(false); sentinel = null; });
      return true;
    },
    async release() { const s = sentinel; sentinel = null; held.set(false); await s?.release(); },
  };
}

/** Own texts. @tr Kendi metinler. */
export interface WakeLockToggleLabels {
  label?: string | undefined;
  on?: string | undefined;
  unsupported?: string | undefined;
  failed?: string | undefined;
}

export interface WakeLockToggleProps {
  /** On: keep the screen on; `bind:value`. @tr Açık: ekranı açık tut; `bind:value`. */
  value?: MaybeFn<boolean | undefined>;
  /** Writes the value back (`bind:value`). @tr Değeri geri yazar (`bind:value`). */
  setValue?: ((v: boolean) => void) | undefined;
  /** Called with the new value. @tr Yeni değerle çağrılır. */
  onChange?: Handler<[on: boolean]> | undefined;
  /** "switch" (default: a Toggle with its label) or "button" (an icon button that stays pressed). @tr "switch" (varsayılan: etiketli bir Toggle) ya da "button" (basılı kalan ikon düğme). */
  variant?: MaybeFn<"switch" | "button" | undefined>;
  /** A line under the switch (default: what it does, or why it cannot). @tr Anahtarın altında bir satır (varsayılan: ne yaptığı ya da neden yapamadığı). */
  hint?: MaybeFn<string | false | undefined>;
  /** Called when the browser refuses the lock (battery saver, not allowed). @tr Tarayıcı kilidi reddedince çağrılır (pil tasarrufu, izin yok). */
  onError?: Handler<[error: unknown]> | undefined;
  /** Own texts. @tr Kendi metinler. */
  labels?: WakeLockToggleLabels | undefined;
  /** Extra classes. @tr Ek sınıflar. */
  class?: ClassProp;
}

/** `<WakeLockToggle bind:value={$awake} />`, `<WakeLockToggle variant="button" />` */
export function WakeLockToggle(props: WakeLockToggleProps): Element {
  const L = (): WakeLockToggleLabels => props.labels ?? {};
  const [wanted, setWanted] = model<boolean>(props, false);
  const lock = screenWakeLock(), failed = signal(false), supported = wakeLockSupported(), hintId = uid("m-wake");
  const ask = (): void => { void lock.request().then((ok) => { failed.set(!ok); }, (e) => { failed.set(true); props.onError?.(e); setWanted(false); }); };
  effect(() => { if (wanted() && supported) untrack(ask); else void lock.release(); });
  // the browser drops the lock while the tab is hidden: take it again when it comes back
  onCleanup(on(globalThis.document, "visibilitychange", () => { if (globalThis.document.visibilityState === "visible" && untrack(wanted) && !untrack(lock.held)) ask(); }));
  onCleanup(() => void lock.release());

  const label = (): string => L().label ?? t`Keep the screen on`;
  const hint = (): string => {
    const own = val(props.hint);
    if (own === false) return "";
    if (!supported) return L().unsupported ?? t`This browser cannot keep the screen on.`;
    if (failed()) return L().failed ?? t`The browser did not allow it (battery saver?).`;
    return own ?? (lock.held() ? L().on ?? t`The screen stays on while this page is open.` : "");
  };
  const control = (): unknown => (val(props.variant) === "button"
    ? h(IconButton, { class: () => cx("m-wake-btn", lock.held() && "is-held"), icon: sun, label, pressed: () => wanted() && supported, disabled: !supported, "aria-describedby": hintId, onClick: () => setWanted(!untrack(wanted)) })
    : h(Toggle, { class: "m-wake-switch", value: live(() => wanted() && supported), setValue: (v: boolean | null) => setWanted(!!v), disabled: !supported, label, describedby: hintId }));
  return h("div", { class: () => cx("m-wake", lock.held() && "is-held", !supported && "is-unsupported", val(props.class)) },
    control, h("p", { class: "m-wake-hint", id: hintId, hidden: () => !hint() }, hint)) as Element;
}
