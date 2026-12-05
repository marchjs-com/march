// ConsentEmbed (march/text): any third-party frame (a map, a post, a form, a slide deck, a code sandbox) that loads
// nothing from the other site until the reader clicks: first a placeholder card saying what it is and where it comes
// from, then the frame. "remember" adds an "Always allow" box that stores the choice in the consent manager (KVKK /
// GDPR record, withdrawable), "always" means the app already has consent. Built on SafeEmbed's frame pieces (one
// frame maker, one CSP watch): the frame keeps a sandbox and a strict referrer policy, and when the page's CSP does not
// allow the host the card offers a link instead. The hosts an app frames belong in its own CSP (frame-src); March adds
// none.
import "./consent-embed.css";
import { signal, computed, effect, untrack, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, uid, setStyle, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { glyph } from "../../../ui/util.ts";
import { still } from "../../../motion/engine/parts.ts";
import { play, type Played } from "../../../motion/play.ts";
import { Button } from "../../actions/button/index.ts";
import { Checkbox } from "../../forms/checkbox/index.ts";
import { Spinner } from "../../feedback/spinner/index.ts";
import { Picture } from "../../media/picture/index.ts";
import { consent } from "../../../managers/consent/index.ts";
import { embedFrame, onFrameBlocked } from "../../library/safe-embed/frame.ts";
import { shield } from "../../../icons/glyphs/shield.ts";
import { externalLink } from "../../../icons/glyphs/externalLink.ts";
import tr from "./tr.ts";

messages("tr", tr);

type Fn1 = string | ((provider: string) => string) | undefined;
/** Own texts; each falls back to the built-in one. */
export interface ConsentEmbedLabels {
  /** The load button (default "Load content"). */
  load?: string | undefined;
  /** The notice (default "This content is hosted by <provider>. Loading it shares data with them, and they may set cookies."). */
  notice?: Fn1;
  /** The privacy link's text (default "Privacy"). */
  privacy?: string | undefined;
  /** The remember box (default "Always allow <provider>"). */
  remember?: Fn1;
  /** The open-on-the-site link (default "Open on <provider>"). */
  open?: Fn1;
  /** When the page does not allow the frame (default "This page can't show it here."). */
  blocked?: string | undefined;
  /** While it loads (default "Loading…"). */
  loading?: string | undefined;
  /** When the address is neither https nor this site's (default "This address can't be embedded."). */
  invalid?: string | undefined;
}
/** Replaceable motion of the swap from the card to the frame. */
export type ConsentEmbedSwap = (card: HTMLElement, frame: HTMLElement) => Played | void;

export interface ConsentEmbedProps {
  /** The page to frame: https, or a page of your own site (a relative path); its host must be allowed in your CSP's frame-src. @tr Çerçevelenecek sayfa: https ya da kendi sitenin bir sayfası (göreli yol); sunucusuna CSP'nin frame-src'inde izin verilmeli. */
  src: MaybeFn<string>;
  /** What it is: the card's heading and the frame's title. @tr Ne olduğu: kartın başlığı ve çerçevenin başlığı. */
  title: MaybeFn<string>;
  /** Who hosts it (default: the host name). @tr Kimin barındırdığı (varsayılan: sunucu adı). */
  provider?: MaybeFn<string | undefined>;
  /** One line under the heading. @tr Başlığın altında bir satır. */
  description?: MaybeFn<string | undefined>;
  /** Width / height (default 16/9); `height` instead fixes the height. @tr Genişlik / yükseklik (varsayılan 16/9); onun yerine `height` yüksekliği sabitler. */
  aspect?: MaybeFn<number | undefined>;
  /** Fixed height in px (forms, posts). @tr Px cinsinden sabit yükseklik (formlar, gönderiler). */
  height?: MaybeFn<number | undefined>;
  /** A picture behind the card (your own, never loaded from the provider), a node, or nothing. @tr Kartın arkasında bir görsel (kendi görselin, sağlayıcıdan asla yüklenmez), bir düğüm ya da hiçbiri. */
  poster?: MaybeFn<string | Node | false | undefined>;
  /** "ask" (default: every time), "remember" (an "Always allow" box stores it in the consent manager), "always" (consent is already given). @tr "ask" (varsayılan: her seferinde), "remember" ("Her zaman izin ver" kutusu izin yöneticisine kaydeder), "always" (izin zaten var). */
  consent?: MaybeFn<"ask" | "remember" | "always" | undefined>;
  /** The consent category (default "thirdParty"; a configured "thirdParty.<id>" for one provider). @tr İzin kategorisi (varsayılan "thirdParty"; tek sağlayıcı için tanımlı bir "thirdParty.<id>"). */
  category?: MaybeFn<string | undefined>;
  /** The notice: your own text or node, or false to hide it. @tr Uyarı: kendi metnin ya da düğümün, gizlemek için false. */
  notice?: MaybeFn<string | Node | false | undefined>;
  /** The provider's privacy page, linked in the notice. @tr Sağlayıcının gizlilik sayfası, uyarıda bağlantı olur. */
  privacyHref?: MaybeFn<string | undefined>;
  /** The frame's `allow` list (e.g. "fullscreen; clipboard-write"). @tr Çerçevenin `allow` listesi (ör. "fullscreen; clipboard-write"). */
  allow?: string | undefined;
  /** The frame's sandbox tokens (default: scripts, same origin, popups, presentation; "" is the strictest). @tr Çerçevenin sandbox belirteçleri (varsayılan: betikler, aynı köken, açılır pencereler, sunum; "" en sıkısı). */
  sandbox?: string | undefined;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: ConsentEmbedLabels | undefined;
  /** Own swap animation, or false; `motion={false}` turns all movement off. @tr Kendi geçiş animasyonun ya da false; `motion={false}` tüm hareketi kapatır. */
  swap?: ConsentEmbedSwap | false | undefined;
  /** false (or reduced motion): no movement. @tr false (ya da azaltılmış hareket): hareket yok. */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Called when the reader loads it ("frame") or opens it on the site ("link"). @tr Okur yükleyince ("frame") ya da sitede açınca ("link") çağrılır. */
  onActivate?: Handler<[how: "frame" | "link"]> | undefined;
  /** Called when the frame has loaded. @tr Çerçeve yüklenince çağrılır. */
  onLoad?: Handler<[frame: HTMLIFrameElement]> | undefined;
  /** Extra classes on the root. @tr Köke eklenen sınıflar. */
  class?: ClassProp;
}

const fn1 = (v: Fn1, a: string, d: () => string): string => (typeof v === "function" ? v(a) : v ?? d());
const crossfade: ConsentEmbedSwap = (card, frame) => {
  play(card, [{ opacity: 1, transform: "scale(1)" }, { opacity: 0, transform: "scale(1.015)" }], { duration: 320, easing: "out" });
  return play(frame, [{ opacity: 0 }, { opacity: 1 }], { duration: 320, easing: "out" });
};
/** The full address when it may be framed: https, or a page of this site's own origin (a relative path too); else null. */
export const embedSrc = (u: string | undefined): string | null => {
  try {
    const here = globalThis.location?.href, x = here ? new URL(String(u ?? ""), here) : new URL(String(u ?? ""));
    return x.protocol === "https:" || (!!here && x.origin === new URL(here).origin && /^https?:$/.test(x.protocol)) ? x.href : null;
  } catch { return null; }
};

/** `<ConsentEmbed src="https://maps.example/embed?…" title="Ofis konumu" provider="Harita" consent="remember" />` — third-party content after a click. */
export function ConsentEmbed(props: ConsentEmbedProps): Element {
  const L = (): ConsentEmbedLabels => props.labels ?? {};
  const src = computed(() => embedSrc(val(props.src)));
  const provider = (): string => val(props.provider) ?? (src() ? new URL(src()!).hostname.replace(/^www\./, "") : "");
  const category = (): string => { const c = val(props.category); return c && consent.categories().some((x) => x.id === c) ? c : "thirdParty"; };
  const mode = (): "ask" | "remember" | "always" => val(props.consent) ?? "ask";
  const granted = (): boolean => mode() === "always" || (mode() === "remember" && consent.has(category()));
  const phase = signal<"idle" | "loading" | "loaded" | "blocked">("idle");
  const remember = signal(false);
  // the card is gone once the swap to the frame has finished
  const gone = signal(false);
  const noticeId = uid("m-cembed-n");
  let frame: HTMLIFrameElement | null = null, frameSrc = "";
  const frameBox = h("div", { class: "m-cembed-frame-box" }) as HTMLElement;
  let card: HTMLElement | null = null;
  const drop = (): void => { frame?.remove(); frame = null; frameSrc = ""; setStyle(frameBox, { opacity: null }); gone.set(false); };
  onCleanup(drop);

  const load = (auto = false): void => {
    const s = untrack(src);
    if (!s || untrack(phase) !== "idle") return;
    if (!auto && untrack(mode) === "remember" && untrack(remember)) consent.save({ ...untrack(() => consent.choices()), [untrack(category)]: true });
    const f = embedFrame(s, { class: "m-cembed-frame", title: untrack(() => String(val(props.title) ?? "")), allow: props.allow, sandbox: props.sandbox });
    f.addEventListener("load", () => {
      if (frame !== f || untrack(phase) === "blocked") return;
      phase.set("loaded");
      const sw = props.swap === false || untrack(() => still(props.motion)) ? null : props.swap ?? crossfade;
      const run = sw && card ? sw(card, frameBox) : undefined;
      const done = (): void => { if (frame === f) { setStyle(frameBox, { opacity: "1" }); gone.set(true); } };
      if (run) void run.finished.then(done, done); else done();
      props.onLoad?.(f);
    });
    frame = f; frameSrc = s;
    frameBox.replaceChildren(f);
    phase.set("loading");
    if (!auto) props.onActivate?.("frame");
  };
  onFrameBlocked(() => (frame ? frameSrc : ""), () => { drop(); phase.set("blocked"); });
  // a new address starts over; an allowed one (remember / always) loads by itself
  effect(() => { src(); untrack(() => { drop(); phase.set("idle"); }); });
  effect(() => { if (granted() && src() && phase() === "idle") untrack(() => queueMicrotask(() => load(true))); });

  const openLabel = (): string => fn1(L().open, provider(), () => t`Open on ${provider()}`);
  const openLink = (): unknown => (src() ? h(Button, {
    variant: "secondary", size: "sm", iconEnd: glyph(externalLink), href: src() as `${string}:${string}`, target: "_blank", rel: "noopener noreferrer",
    class: "m-cembed-open", onClick: () => props.onActivate?.("link"),
  }, openLabel()) : null);
  const noticeNode = (): unknown => {
    const n = val(props.notice);
    if (n === false) return null;
    const href = val(props.privacyHref);
    return h("p", { class: "m-cembed-notice", id: noticeId },
      n != null ? n : fn1(L().notice, provider(), () => t`This content is hosted by ${provider()}. Loading it shares data with them, and they may set cookies.`),
      href ? [" ", h("a", { class: "m-cembed-link", href, target: "_blank", rel: "noopener noreferrer" }, L().privacy ?? t`Privacy`)] : null);
  };
  const posterNode = (): unknown => {
    const p = val(props.poster);
    if (!p) return h("div", { class: "m-cembed-art m-cembed-plain", "aria-hidden": "true" });
    return h("div", { class: "m-cembed-art", "aria-hidden": "true" }, typeof p === "string" ? h(Picture, { src: p, alt: "", fit: "cover", class: "m-cembed-img" }) : p);
  };
  const body = (): unknown => {
    const ph = phase();
    if (!src()) return h("p", { class: "m-cembed-msg", role: "status" }, L().invalid ?? t`This address can't be embedded.`);
    if (ph === "loading") return h(Spinner, { size: "lg", label: L().loading ?? t`Loading…`, class: "m-cembed-spin" });
    if (ph === "blocked") return h("div", { class: "m-cembed-panel", role: "status" }, h("p", { class: "m-cembed-msg" }, L().blocked ?? t`This page can't show it here.`), openLink());
    if (ph === "loaded") return null;
    const d = val(props.description);
    return h("div", { class: "m-cembed-panel" },
      h("span", { class: "m-cembed-badge" }, glyph(shield, "m-svg m-cembed-shield"), provider()),
      h("h3", { class: "m-cembed-title" }, () => String(val(props.title) ?? "")),
      d ? h("p", { class: "m-cembed-desc" }, d) : null,
      noticeNode(),
      h("div", { class: "m-cembed-actions" },
        h(Button, { variant: "primary", class: "m-cembed-load", "aria-describedby": noticeId, onClick: () => load() }, L().load ?? t`Load content`),
        openLink()),
      mode() === "remember" ? h(Checkbox, { size: "sm", class: "m-cembed-remember", value: remember, label: () => fn1(L().remember, provider(), () => t`Always allow ${provider()}`) }) : null);
  };

  const root = h("div", {
    class: () => cx("m-cembed", `is-${phase()}`, val(props.class)),
    role: "region", "aria-label": () => String(val(props.title) ?? ""), "aria-busy": () => (phase() === "loading" ? "true" : null),
  },
  h("div", { class: "m-cembed-box" },
    frameBox,
    () => (gone() ? null
      : h("div", { class: "m-cembed-card", ref: (x: HTMLElement) => { card = x; } }, posterNode(), h("div", { class: "m-cembed-body" }, body))))) as HTMLElement;
  effect(() => {
    const ht = val(props.height), a = val(props.aspect);
    setStyle(root, { "--m-cembed-ratio": ht ? null : String(a && a > 0 && Number.isFinite(a) ? a : 16 / 9), "--m-cembed-h": ht ? `${ht}px` : null });
  });
  return root;
}
