// FullscreenButton (march/device): one button for full screen and back, for any element (a player, a map, a slide
// deck, a game board) or the whole page. It follows the real state (Escape, F11, the system's own controls), uses the
// prefixed API where only that exists (older Safari) and a video's own full screen on iPhone; where none exists it is
// disabled (or hidden) instead of failing.
//
// READ prop target, labels, icon, exitIcon, hide, onChange
// STATE full (this target is the fullscreen element)
// LISTEN document fullscreenchange / webkitfullscreenchange, video webkitbeginfullscreen / webkitendfullscreen
// COMPOSE IconButton (pressed while full)
// EMIT onChange
// TRANSLATE every text
import "./fullscreen-button.css";
import { signal, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, on, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { maximize } from "../../../icons/glyphs/maximize.ts";
import { minimize } from "../../../icons/glyphs/minimize.ts";
import type { IconProp } from "../../../icons/types.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import tr from "./tr.ts";

messages("tr", tr);

type FsDoc = Document & { webkitFullscreenElement?: Element | null; webkitExitFullscreen?: () => void; webkitFullscreenEnabled?: boolean };
type FsEl = Element & { webkitRequestFullscreen?: () => void; webkitEnterFullscreen?: () => void; webkitDisplayingFullscreen?: boolean };

const doc = (): FsDoc => globalThis.document as FsDoc;
/** The element in full screen now (standard or prefixed), or null. @tr Şu an tam ekrandaki öğe (standart ya da önekli) ya da null. */
export const fullscreenElement = (): Element | null => doc()?.fullscreenElement ?? doc()?.webkitFullscreenElement ?? null;
/** Whether this element can go full screen here. @tr Bu öğe burada tam ekrana geçebiliyor mu. */
export function canFullscreen(el?: Element | null): boolean {
  const d = doc(), e = (el ?? d?.documentElement) as FsEl | undefined;
  if (!e) return false;
  if (typeof e.requestFullscreen === "function" && d.fullscreenEnabled !== false) return true;
  if (typeof e.webkitRequestFullscreen === "function" && d.webkitFullscreenEnabled !== false) return true;
  return typeof e.webkitEnterFullscreen === "function";
}
/** Puts the element in full screen, or takes it out when it is. Resolves with the new state. @tr Öğeyi tam ekrana alır ya da tam ekransa çıkarır. Yeni durumla çözülür. */
export async function toggleFullscreen(el?: Element | null): Promise<boolean> {
  const d = doc(), e = (el ?? d.documentElement) as FsEl;
  if (fullscreenElement() === e || e.webkitDisplayingFullscreen) {
    if (d.exitFullscreen) await d.exitFullscreen(); else d.webkitExitFullscreen?.();
    return false;
  }
  if (typeof e.requestFullscreen === "function") await e.requestFullscreen({ navigationUI: "hide" });
  else if (typeof e.webkitRequestFullscreen === "function") e.webkitRequestFullscreen();
  else if (typeof e.webkitEnterFullscreen === "function") e.webkitEnterFullscreen();
  else return false;
  return true;
}

/** Own texts. @tr Kendi metinler. */
export interface FullscreenButtonLabels { enter?: string | undefined; exit?: string | undefined; unsupported?: string | undefined }

export interface FullscreenButtonProps {
  /** What goes full screen: an element, a CSS selector or `() => element` (default the whole page). @tr Tam ekrana geçen: bir öğe, bir CSS seçici ya da `() => öğe` (varsayılan tüm sayfa). */
  target?: Element | string | (() => Element | null | undefined) | undefined;
  /** Own texts. @tr Kendi metinler. */
  labels?: FullscreenButtonLabels | undefined;
  /** The enter icon (default maximize). @tr Giriş simgesi (varsayılan maximize). */
  icon?: IconProp;
  /** The exit icon (default minimize). @tr Çıkış simgesi (varsayılan minimize). */
  exitIcon?: IconProp;
  /** Where it cannot work: "disable" (default) or "hide". @tr Çalışamadığı yerde: "disable" (varsayılan) ya da "hide". */
  unsupported?: "disable" | "hide" | undefined;
  /** Called when the target enters (true) or leaves (false) full screen. @tr Hedef tam ekrana girince (true) ya da çıkınca (false) çağrılır. */
  onChange?: Handler<[full: boolean]> | undefined;
  /** IconButton's look (default "ghost"). @tr IconButton görünümü (varsayılan "ghost"). */
  variant?: MaybeFn<"ghost" | "secondary" | "primary" | undefined>;
  /** Extra classes. @tr Ek sınıflar. */
  class?: ClassProp;
}

/** `<FullscreenButton target="#player" />`, `<FullscreenButton />` (the page) */
export function FullscreenButton(props: FullscreenButtonProps): Element | null {
  const L = (): FullscreenButtonLabels => props.labels ?? {};
  const find = (): Element | null => {
    const x = props.target;
    return (typeof x === "string" ? globalThis.document?.querySelector(x) : typeof x === "function" ? x() : x) ?? globalThis.document?.documentElement ?? null;
  };
  const full = signal(false), ok = signal(canFullscreen(find()));
  const sync = (): void => {
    const el = find() as FsEl | null;
    const now = !!el && (fullscreenElement() === el || !!el.webkitDisplayingFullscreen);
    if (now !== full.peek()) { full.set(now); props.onChange?.(now); }
  };
  onCleanup(on(globalThis.document, "fullscreenchange", sync));
  onCleanup(on(globalThis.document, "webkitfullscreenchange", sync));
  // a selector may point at something drawn after the button: look again once the page is drawn
  queueMicrotask(() => {
    ok.set(canFullscreen(find()));
    const el = find();
    if (el instanceof Element && el.tagName === "VIDEO") { onCleanup(on(el, "webkitbeginfullscreen", sync)); onCleanup(on(el, "webkitendfullscreen", sync)); }
  });
  if (props.unsupported === "hide" && !ok.peek()) return h("span", { class: "m-fs-none", hidden: "" }) as Element;
  return h(IconButton, {
    class: () => cx("m-fs-btn", full() && "is-full", val(props.class)), variant: () => val(props.variant) ?? "ghost",
    label: () => (!ok() ? L().unsupported ?? t`Full screen is not available here` : full() ? L().exit ?? t`Exit full screen` : L().enter ?? t`Full screen`),
    icon: () => (full() ? props.exitIcon ?? minimize : props.icon ?? maximize), pressed: full, disabled: () => !ok(),
    onClick: () => void toggleFullscreen(find()).then(sync, sync),
  }) as Element;
}
