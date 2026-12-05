// ShareSheet (march/files): "Share" done well everywhere. Where the system share sheet exists (phones, most desktops)
// it opens first; where it does not, or when it fails, a bottom sheet of our own takes over: a preview of what is
// shared, Copy link, a QR code to scan with another device, e-mail and text message, and your own targets. `share()`
// is the same logic without the sheet.
//
// READ prop open (bind), data (title, text, url, files), native, targets, qr, labels, onShare, onClose
// STATE qrOpen, copied
// REACT open → navigator.share first (native: "first"), the sheet when it is missing, refused or fails
// COMPOSE Drawer (the sheet), CopyButton (link), QrCode, Button (targets, More options)
// EMIT onShare(target), onClose
// TRANSLATE every text
import "./share-sheet.css";
import { signal, effect, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { model } from "../../../forms/util.ts";
import { ownIcon } from "../../../ui/parts.ts";
import { defineIcon, svgIcon } from "../../../icons/svg.ts";
import { mail } from "../../../icons/glyphs/mail.ts";
import { message as messageIcon } from "../../../icons/glyphs/message.ts";
import { grid as qrIcon } from "../../../icons/glyphs/grid.ts";
import { link as linkIcon } from "../../../icons/glyphs/link.ts";
import { more } from "../../../icons/glyphs/more.ts";
import type { IconProp } from "../../../icons/types.ts";
import { Drawer } from "../../overlays/drawer/index.ts";
import { CopyButton } from "../../actions/copy-button/index.ts";
import { Button } from "../../actions/button/index.ts";
import { QrCode } from "../../data/qr-code/index.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** What is shared. @tr Paylaşılan şey. */
export interface ShareData { title?: string | undefined; text?: string | undefined; url?: string | undefined; files?: readonly File[] | undefined }

/** One place to share to: a link built from the data, or your own action. @tr Paylaşılacak bir yer: veriden kurulan bir bağlantı ya da kendi eylemin. */
export interface ShareTarget {
  id: string;
  label: string;
  icon?: IconProp;
  /** An address built from the data (opened in a new tab). */
  href?: ((data: ShareData) => string) | undefined;
  /** Your own action instead of a link. */
  onSelect?: ((data: ShareData) => void) | undefined;
}

/** Own texts. @tr Kendi metinler. */
export interface ShareSheetLabels {
  title?: string | undefined;
  copy?: string | undefined;
  copied?: string | undefined;
  qr?: string | undefined;
  qrHint?: string | undefined;
  email?: string | undefined;
  sms?: string | undefined;
  more?: string | undefined;
}

export interface ShareSheetProps {
  /** Open; `bind:open`. @tr Açık; `bind:open`. */
  open?: MaybeFn<boolean | undefined>;
  /** Writes open back (`bind:open`). @tr Açık durumunu geri yazar (`bind:open`). */
  setOpen?: ((v: boolean) => void) | undefined;
  /** What is shared. @tr Paylaşılan şey. */
  data: MaybeFn<ShareData>;
  /** The system share sheet: "first" (default: tried before ours), "button" (ours, with a More options button for it) or false. @tr Sistem paylaşım sayfası: "first" (varsayılan: bizimkinden önce denenir), "button" (bizimki, onun için Diğer seçenekler düğmesiyle) ya da false. */
  native?: "first" | "button" | false | undefined;
  /** Own places to share to, after the built-in ones. @tr Yerleşiklerden sonra kendi paylaşım yerlerin. */
  targets?: readonly ShareTarget[] | undefined;
  /** The built-in targets: "email", "sms" (default both). @tr Yerleşik hedefler: "email", "sms" (varsayılan ikisi). */
  builtIn?: readonly ("email" | "sms")[] | undefined;
  /** The QR code of the link (default true when there is a url). @tr Bağlantının QR kodu (url varsa varsayılan true). */
  qr?: boolean | undefined;
  /** Called with the target id ("native", "copy", "email", "sms", "qr" or yours). @tr Hedef id'siyle çağrılır ("native", "copy", "email", "sms", "qr" ya da seninki). */
  onShare?: Handler<[target: string]> | undefined;
  /** Called when the sheet closes. @tr Sayfa kapanınca çağrılır. */
  onClose?: Handler<[]> | undefined;
  /** Own texts. @tr Kendi metinler. */
  labels?: ShareSheetLabels | undefined;
  /** Extra classes on the sheet. @tr Sayfaya eklenen sınıflar. */
  class?: ClassProp;
}

type Nav = Navigator & { share?: (d: ShareData) => Promise<void>; canShare?: (d: ShareData) => boolean };

/** Whether this browser can open the system share sheet for this data. @tr Bu tarayıcı bu veri için sistem paylaşım sayfasını açabiliyor mu. */
export function canShareNative(data: ShareData): boolean {
  const n = globalThis.navigator as Nav | undefined;
  if (typeof n?.share !== "function") return false;
  try { return typeof n.canShare === "function" ? n.canShare(data as ShareData) : !data.files?.length; } catch { return false; }
}

/** Opens the system share sheet: "shared", "cancelled" (the person closed it) or "unsupported" (none, or it failed). @tr Sistem paylaşım sayfasını açar: "shared", "cancelled" (kişi kapattı) ya da "unsupported" (yok ya da başarısız). */
export async function share(data: ShareData): Promise<"shared" | "cancelled" | "unsupported"> {
  if (!canShareNative(data)) return "unsupported";
  try { await (globalThis.navigator as Nav).share!({ ...data, files: data.files ? [...data.files] : undefined } as ShareData); return "shared"; }
  catch (e) { return (e as Error)?.name === "AbortError" ? "cancelled" : "unsupported"; }
}

const sms = defineIcon("sms", ["M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z", "M8 10h.01", "M12 10h.01", "M16 10h.01"]);
const shareGlyph = defineIcon("share", ["M18 8a3 3 0 1 0-2.8-4", "M6 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z", "M18 22a3 3 0 1 0 0-6 3 3 0 0 0 0 6z", "M8.6 13.5l6.8 4", "M15.4 6.5l-6.8 4"]);
const body = (d: ShareData): string => [d.text, d.url].filter(Boolean).join("\n");
const hostOf = (u: string | undefined): string => { try { return u ? new URL(u, globalThis.location?.href).host : ""; } catch { return ""; } };

/** `<ShareSheet bind:open={$share} data={{ title: post.title, url: post.url }} />` */
export function ShareSheet(props: ShareSheetProps): () => unknown {
  const L = (): ShareSheetLabels => props.labels ?? {};
  const [open, setOpen] = model<boolean>(props, false, "open");
  const sheet = signal(false), qrOpen = signal(false);
  const data = (): ShareData => val(props.data) ?? {};
  const close = (): void => { sheet.set(false); qrOpen.set(false); setOpen(false); props.onClose?.(); };
  const done = (target: string): void => { props.onShare?.(target); };

  // opening: the system sheet first (when asked and possible), ours when it is missing or fails
  effect(() => {
    if (!open()) { sheet.set(false); return; }
    untrack(() => {
      const d = data(), mode = props.native ?? "first";
      if (mode === "first" && canShareNative(d)) {
        void share(d).then((r) => { if (r === "shared") { done("native"); close(); } else if (r === "cancelled") close(); else sheet.set(true); });
      } else sheet.set(true);
    });
  });

  const target = (id: string, label: string, icon: IconProp, run: () => void): unknown =>
    h(Button, { class: "m-share-target", variant: "ghost", onClick: run }, h("span", { class: "m-share-icon", "aria-hidden": "true" }, ownIcon(icon, linkIcon)), h("span", { class: "m-share-label" }, label));
  const go = (url: string): void => { const w = globalThis.open?.(url, url.startsWith("http") ? "_blank" : "_self", "noopener"); void w; };

  const content = (): unknown => {
    const d = data(), url = d.url, ids = props.builtIn ?? ["email", "sms"], qr = (props.qr ?? true) && !!url;
    return h("div", { class: "m-share" },
      h("div", { class: "m-share-card" },
        h("span", { class: "m-share-card-icon", "aria-hidden": "true" }, svgIcon(shareGlyph, "m-svg")),
        h("div", { class: "m-share-card-text" },
          d.title ? h("strong", { class: "m-share-card-title" }, d.title) : null,
          url ? h("span", { class: "m-share-card-url" }, hostOf(url) || url) : d.text ? h("span", { class: "m-share-card-url" }, d.text) : null)),
      url ? h("div", { class: "m-share-link" },
        h("span", { class: "m-share-url", title: url }, url),
        h(CopyButton, { text: url, label: L().copy ?? t`Copy link`, copiedLabel: L().copied ?? t`Link copied`, onCopy: () => done("copy") })) : null,
      h("div", { class: "m-share-targets" },
        ids.includes("email") ? target("email", L().email ?? t`E-mail`, mail, () => { done("email"); go(`mailto:?subject=${encodeURIComponent(d.title ?? "")}&body=${encodeURIComponent(body(d))}`); }) : null,
        ids.includes("sms") ? target("sms", L().sms ?? t`Message`, sms, () => { done("sms"); go(`sms:?&body=${encodeURIComponent(body(d))}`); }) : null,
        qr ? target("qr", L().qr ?? t`QR code`, qrIcon, () => { qrOpen.set(!untrack(qrOpen)); if (untrack(qrOpen)) done("qr"); }) : null,
        ...(props.targets ?? []).map((x) => target(x.id, x.label, x.icon ?? linkIcon, () => { done(x.id); if (x.onSelect) x.onSelect(d); else if (x.href) go(x.href(d)); })),
        props.native === "button" && canShareNative(d) ? target("native", L().more ?? t`More options`, more, () => void share(d).then((r) => { if (r === "shared") { done("native"); close(); } })) : null),
      () => (qrOpen() && url ? h("figure", { class: "m-share-qr" }, h(QrCode, { value: url, size: 168, label: t`QR code of the link` }), h("figcaption", null, L().qrHint ?? t`Scan with another device to open the link`)) : null));
  };

  return h(Drawer, { open: sheet, onClose: close, side: "bottom", title: () => L().title ?? t`Share`, class: cx("m-share-sheet", val(props.class)), children: content }) as () => unknown;
}
