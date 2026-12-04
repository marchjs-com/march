// LinkPreview (march/text): a link unfurled into a card: the site, the title, a description and an image, as chats and
// posts show a pasted link. The data is given (`data`) or comes from your hook (`unfurl(url)`: your server reads the
// page; March fetches nothing by default). While it loads a skeleton keeps the card's shape; without data the card still
// shows the address. The whole card is one link (http and https only, opened safely in a new tab); a remove button is
// optional (a composer's preview). Card, row and compact looks.
import "./link-preview.css";
import { signal, effect, untrack, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { glyph } from "../../../ui/util.ts";
import { still } from "../../../motion/engine/parts.ts";
import { play } from "../../../motion/play.ts";
import { Picture } from "../../media/picture/index.ts";
import { Skeleton } from "../../feedback/skeleton/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { link as linkIcon } from "../../../icons/glyphs/link.ts";
import { x as xIcon } from "../../../icons/glyphs/x.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** What a page says about itself (Open Graph and the like). */
export interface LinkData {
  title?: string | undefined;
  description?: string | undefined;
  /** A picture of the page (og:image). */
  image?: string | undefined;
  /** The site's name (og:site_name). */
  siteName?: string | undefined;
  /** The site's small icon. */
  favicon?: string | undefined;
  /** The page's own address after redirects (shown as the host). */
  url?: string | undefined;
}
/** Your unfurl hook: read the page on your server and return what it says. */
export type UnfurlFn = (url: string, o: { signal: AbortSignal }) => Promise<LinkData | null | undefined>;

/** Own texts. */
export interface LinkPreviewLabels {
  /** The remove button (default "Remove preview"). */
  remove?: string | undefined;
  /** While it loads (default "Loading preview"). */
  loading?: string | undefined;
  /** Said after the title: it opens in a new tab (default "opens in a new tab"). */
  newTab?: string | undefined;
}

export interface LinkPreviewProps {
  /** The link (http / https; anything else is shown as text, not a link). @tr Bağlantı (http / https; diğerleri bağlantı değil metin olarak görünür). */
  url: MaybeFn<string>;
  /** What the page says about itself (wins over `unfurl`). @tr Sayfanın kendisi hakkında söyledikleri (`unfurl`'e üstün gelir). */
  data?: MaybeFn<LinkData | null | undefined>;
  /** Your hook that reads the page (on your server); nothing is fetched by default. @tr Sayfayı okuyan kancan (kendi sunucunda); varsayılan olarak hiçbir şey çekilmez. */
  unfurl?: UnfurlFn | undefined;
  /** "card" (default: the image on top), "row" (the image at the side) or "compact" (one line). @tr "card" (varsayılan: görsel üstte), "row" (görsel yanda) ya da "compact" (tek satır). */
  variant?: MaybeFn<"card" | "row" | "compact" | undefined>;
  /** Show the image (default true). @tr Görseli göster (varsayılan true). */
  image?: MaybeFn<boolean | undefined>;
  /** Open in a new tab (default true). @tr Yeni sekmede aç (varsayılan true). */
  newTab?: boolean | undefined;
  /** A remove button (a composer's preview): called when pressed. @tr Kaldır düğmesi (yazma alanındaki önizleme): basılınca çağrılır. */
  onRemove?: Handler<[]> | undefined;
  /** Called when the card is opened. @tr Kart açılınca çağrılır. */
  onOpen?: Handler<[url: string]> | undefined;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: LinkPreviewLabels | undefined;
  /** false (or reduced motion): the data appears without the fade. @tr false (ya da azaltılmış hareket): veri soluklaşmadan görünür. */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Extra classes on the root. @tr Köke eklenen sınıflar. */
  class?: ClassProp;
}

/** The address when it is an http(s) URL, else null (no `javascript:` or `data:` links). */
export function safeHttpUrl(u: string | undefined | null): URL | null {
  try { const x = new URL(String(u ?? "")); return x.protocol === "https:" || x.protocol === "http:" ? x : null; } catch { return null; }
}

/** `<LinkPreview url="https://marchjs.com" unfurl={myUnfurl} />` — a pasted link as a card. */
export function LinkPreview(props: LinkPreviewProps): Element {
  const got = signal<LinkData | null>(null);
  const loading = signal(false);
  let ctl: AbortController | null = null;
  onCleanup(() => ctl?.abort());
  effect(() => {
    const url = String(val(props.url) ?? ""), given = val(props.data);
    untrack(() => {
      ctl?.abort(); ctl = null; got.set(null);
      if (given || !props.unfurl || !safeHttpUrl(url)) { loading.set(false); return; }
      const c = ctl = new AbortController();
      loading.set(true);
      props.unfurl(url, { signal: c.signal }).then(
        (d) => { if (ctl === c) { got.set(d ?? null); loading.set(false); } },
        () => { if (ctl === c) loading.set(false); });
    });
  });
  const data = (): LinkData => val(props.data) ?? got() ?? {};
  const address = (): URL | null => safeHttpUrl(val(props.url));
  const host = (): string => { const own = safeHttpUrl(data().url) ?? address(); return own ? own.hostname.replace(/^www\./, "") : String(val(props.url) ?? ""); };
  const variant = (): "card" | "row" | "compact" => val(props.variant) ?? "card";
  const L = props.labels ?? {};
  const newTab = props.newTab !== false;

  const appear = (el: HTMLElement): void => { if (!untrack(() => still(props.motion))) play(el, [{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: "out", fill: "none" }); };

  const media = (): unknown => {
    const d = data(), v = variant();
    if (v === "compact" || val(props.image) === false) return null;
    if (loading()) return h("div", { class: "m-lp-media" }, h(Skeleton, { block: true, label: "" }));
    return d.image ? h("div", { class: "m-lp-media" }, h(Picture, { src: d.image, alt: "", fit: "cover", class: "m-lp-img" })) : null;
  };
  const text = (): unknown => {
    if (loading()) return h("div", { class: "m-lp-text" }, h(Skeleton, { lines: variant() === "compact" ? 1 : 2, label: L.loading ?? t`Loading preview` }));
    const d = data();
    return h("div", { class: "m-lp-text", ref: (x: HTMLElement) => { if (d.title) queueMicrotask(() => appear(x)); } },
      h("span", { class: "m-lp-site" },
        d.favicon ? h(Picture, { src: d.favicon, alt: "", width: 16, height: 16, class: "m-lp-favicon" }) : glyph(linkIcon, "m-svg m-lp-favicon"),
        h("span", { class: "m-lp-host" }, d.siteName ?? host())),
      h("span", { class: "m-lp-title" }, d.title ?? host(),
        newTab && address() ? h("span", { class: "m-sr-only" }, ` (${L.newTab ?? t`opens in a new tab`})`) : null),
      d.description && variant() !== "compact" ? h("span", { class: "m-lp-desc" }, d.description) : null);
  };

  const link = (): unknown => {
    const a = address();
    const inner = [media, text];
    return a
      ? h("a", { class: "m-lp-link", href: a.href, ...(newTab ? { target: "_blank", rel: "noopener noreferrer" } : {}), onClick: () => props.onOpen?.(a.href) }, ...inner)
      : h("div", { class: "m-lp-link is-plain" }, ...inner);
  };
  return h("div", { class: () => cx("m-lp", `m-lp-${variant()}`, loading() && "is-loading", props.onRemove && "is-removable", val(props.class)), "aria-busy": () => (loading() ? "true" : null) },
    link,
    props.onRemove ? h(IconButton, { icon: glyph(xIcon), size: "sm", class: "m-lp-remove", label: L.remove ?? t`Remove preview`, onClick: () => props.onRemove?.() }) : null) as HTMLElement;
}
