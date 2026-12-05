// PipButton (march/device): picture in picture for a video: the video keeps playing in a small floating window while
// people use other tabs or apps. It follows the real state (the window's own close button, another video taking
// over), uses Safari's presentation mode where only that exists, and is disabled (or hidden) where the browser, the
// page or the video does not allow it.
//
// READ prop video, labels, icon, unsupported, onChange
// STATE inside (this video is in picture in picture), ok
// LISTEN video enterpictureinpicture / leavepictureinpicture / webkitpresentationmodechanged / loadedmetadata
// COMPOSE IconButton (pressed while inside)
// EMIT onChange
// TRANSLATE every text
import "./pip-button.css";
import { signal, effect, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, on, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { defineIcon } from "../../../icons/svg.ts";
import type { IconProp } from "../../../icons/types.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import tr from "./tr.ts";

messages("tr", tr);

type PipDoc = Document & { pictureInPictureElement?: Element | null; pictureInPictureEnabled?: boolean; exitPictureInPicture?: () => Promise<void> };
type PipVideo = HTMLVideoElement & { requestPictureInPicture?: () => Promise<unknown>; disablePictureInPicture?: boolean; webkitSupportsPresentationMode?: (m: string) => boolean; webkitSetPresentationMode?: (m: string) => void; webkitPresentationMode?: string };

const pipGlyph = defineIcon("picture-in-picture", ["M21 10V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h5", "M14 14h7v6h-7z"]);
const pipExit = defineIcon("picture-in-picture-exit", ["M21 10V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h5", "M14 14h7v6h-7z", "M8 8l4 4", "M8 12V8h4"]);

/** Whether this video can play in picture in picture here. @tr Bu video burada resim içinde resim oynayabilir mi. */
export function canPip(video: HTMLVideoElement | null | undefined): boolean {
  const v = video as PipVideo | null | undefined, d = globalThis.document as PipDoc | undefined;
  if (!v || v.disablePictureInPicture) return false;
  if (typeof v.requestPictureInPicture === "function" && d?.pictureInPictureEnabled !== false) return true;
  return typeof v.webkitSupportsPresentationMode === "function" && v.webkitSupportsPresentationMode("picture-in-picture");
}
/** Whether this video is in picture in picture now. @tr Bu video şu an resim içinde resimde mi. */
export const inPip = (video: HTMLVideoElement | null | undefined): boolean => !!video && ((globalThis.document as PipDoc | undefined)?.pictureInPictureElement === video || (video as PipVideo).webkitPresentationMode === "picture-in-picture");
/** Moves the video into picture in picture, or back. Resolves with the new state. @tr Videoyu resim içinde resme alır ya da geri getirir. Yeni durumla çözülür. */
export async function togglePip(video: HTMLVideoElement): Promise<boolean> {
  const v = video as PipVideo, d = globalThis.document as PipDoc;
  if (inPip(v)) {
    if (d.pictureInPictureElement === v) await d.exitPictureInPicture?.(); else v.webkitSetPresentationMode?.("inline");
    return false;
  }
  if (typeof v.requestPictureInPicture === "function") { await v.requestPictureInPicture(); return true; }
  if (v.webkitSetPresentationMode) { v.webkitSetPresentationMode("picture-in-picture"); return true; }
  return false;
}

/** Own texts. @tr Kendi metinler. */
export interface PipButtonLabels { enter?: string | undefined; exit?: string | undefined; unsupported?: string | undefined }

export interface PipButtonProps {
  /** The video: an element or `() => element` (a player's video once it is drawn). @tr Video: bir öğe ya da `() => öğe` (çizildikten sonra bir oynatıcının videosu). */
  video: MaybeFn<HTMLVideoElement | null | undefined>;
  /** Own texts. @tr Kendi metinler. */
  labels?: PipButtonLabels | undefined;
  /** Own icon. @tr Kendi simgen. */
  icon?: IconProp;
  /** Where it cannot work: "disable" (default) or "hide". @tr Çalışamadığı yerde: "disable" (varsayılan) ya da "hide". */
  unsupported?: "disable" | "hide" | undefined;
  /** Called when the video enters (true) or leaves (false) picture in picture. @tr Video resim içinde resme girince (true) ya da çıkınca (false) çağrılır. */
  onChange?: Handler<[inside: boolean]> | undefined;
  /** IconButton's look (default "ghost"). @tr IconButton görünümü (varsayılan "ghost"). */
  variant?: MaybeFn<"ghost" | "secondary" | "primary" | undefined>;
  /** Extra classes. @tr Ek sınıflar. */
  class?: ClassProp;
}

/** `<PipButton video={() => videoEl} />` */
export function PipButton(props: PipButtonProps): Element {
  const L = (): PipButtonLabels => props.labels ?? {};
  const inside = signal(false), ok = signal(false);
  effect(() => {
    const v = val(props.video) ?? null;
    ok.set(canPip(v));
    if (!v) return;
    const sync = (): void => { const now = inPip(v); ok.set(canPip(v)); if (now !== inside.peek()) { inside.set(now); props.onChange?.(now); } };
    onCleanup(on(v, "enterpictureinpicture", sync));
    onCleanup(on(v, "leavepictureinpicture", sync));
    onCleanup(on(v, "webkitpresentationmodechanged", sync));
    onCleanup(on(v, "loadedmetadata", sync));
    sync();
  });
  return h(IconButton, {
    class: () => cx("m-pip-btn", inside() && "is-inside", val(props.class)), variant: () => val(props.variant) ?? "ghost",
    hidden: () => props.unsupported === "hide" && !ok(),
    label: () => (!ok() ? L().unsupported ?? t`Picture in picture is not available here` : inside() ? L().exit ?? t`Back to the page` : L().enter ?? t`Picture in picture`),
    icon: () => props.icon ?? (inside() ? pipExit : pipGlyph), pressed: inside, disabled: () => !ok(),
    onClick: () => { const v = val(props.video); if (v) void togglePip(v).catch(() => ok.set(canPip(v))); },
  }) as Element;
}
