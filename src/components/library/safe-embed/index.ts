// SafeEmbed (march/library): a privacy-friendly video embed in two steps. Folder: src/components/library/safe-embed/.
//   <SafeEmbed url="https://youtu.be/aqz-KE-bpKQ" title="Big Buck Bunny" duration={596} />
// Step 1 loads nothing from the provider: a poster (generated from the id, or the app's own), a notice saying where the
// video comes from, and a Play button. Step 2 (a click, Enter or Space) creates the player frame on the provider's fixed
// privacy host (march/media-lib/embed) and plays. A page whose CSP blocks the frame gets a "Watch on …" link instead.
import "./safe-embed.css";
import { signal, computed, effect, untrack, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { cx, val, on, uid, setStyle, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { glyph } from "../../../ui/util.ts";
import { formatDuration } from "../../../ui/format.ts";
import { still } from "../../../motion/engine/parts.ts";
import { play as playFx, type Played } from "../../../motion/play.ts";
import { IconButton, Button } from "../../../ui/button.ts";
import { Checkbox } from "../../forms/checkbox/index.ts";
import { Picture, isPicture, type PictureSource } from "../../media/picture/index.ts";
import { Spinner } from "../../feedback/spinner/index.ts";
import { consent } from "../../../managers/consent/index.ts";
import { play as playIcon } from "../../../icons/glyphs/play.ts";
import { externalLink } from "../../../icons/glyphs/externalLink.ts";
import { parseEmbed, embedUrl, embedPageUrl, embedProvider, type EmbedInfo } from "../../../media-lib/embed.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** One replaceable animation: gets the element and returns what play() returns (or nothing). */
export type EmbedAnimation = (el: HTMLElement, opts: { on: boolean }) => Played | void;
/** The crossfade from the poster to the player. */
export type EmbedSwap = (poster: HTMLElement, frame: HTMLElement) => Played | void;
/** Each animation by name: a function replaces it, false turns it off. */
export interface SafeEmbedMotion {
  /** Poster hover: the picture lifts and a shine sweeps over it. */
  hover?: EmbedAnimation | false | undefined;
  /** The play button breathes while it waits. */
  breathe?: EmbedAnimation | false | undefined;
  /** Poster → player crossfade. */
  swap?: EmbedSwap | false | undefined;
}

type Text = string | undefined;
type Fn1 = string | ((provider: string) => string) | undefined;
type Fn2 = string | ((title: string, provider: string) => string) | undefined;
/** Own texts; each falls back to the built-in one. */
export interface SafeEmbedLabels {
  /** The play button's name (default "Play video: <title>, loads from <provider>"). */
  play?: Fn2;
  /** The notice (default "Playing loads content from <provider>; it may set cookies."). */
  notice?: Fn1;
  /** The privacy link's text. */
  privacy?: Text;
  /** The remember checkbox (default "Always allow <provider>"). */
  remember?: Fn1;
  /** The open-on-the-site link (default "Watch on <provider>"). */
  open?: Fn1;
  /** Said when the page does not allow the player. */
  blocked?: Text;
  /** Said while the player loads. */
  loading?: Text;
  /** Said when the link is not a video this component knows. */
  invalid?: Text;
  /** The title used when there is none. */
  untitled?: Text;
}

export interface SafeEmbedProps {
  /** The video link (watch page, short link, short, embed, live, playlist; Vimeo page or player link). @tr Video bağlantısı (izleme sayfası, kısa bağlantı, kısa video, gömme, canlı, oynatma listesi; Vimeo sayfası ya da oynatıcı bağlantısı). */
  url: MaybeFn<string>;
  /** The video's title: the poster, the button's name and the frame's title. @tr Videonun başlığı: afiş, düğmenin adı ve çerçevenin başlığı. */
  title?: MaybeFn<string | undefined>;
  /** Length in seconds, shown on the generated poster. @tr Saniye cinsinden süre, üretilen afişte görünür. */
  duration?: MaybeFn<number | undefined>;
  /** The poster: an image URL, a picture object, your own node, or false for a plain surface (default: a gradient card made from the id). @tr Afiş: bir görsel URL'si, resim nesnesi, kendi düğümün ya da düz yüzey için false (varsayılan: kimlikten üretilen gradyan kart). */
  poster?: MaybeFn<string | PictureSource | Node | false | undefined>;
  /** "provider": show the provider's own still image, loaded only once third-party content is allowed. @tr "provider": sağlayıcının kendi görselini gösterir; yalnız üçüncü taraf içeriğe izin verilince yüklenir. */
  thumbnail?: MaybeFn<"provider" | false | undefined>;
  /** Width / height (default 16/9; 9/16 for a short). @tr Genişlik / yükseklik (varsayılan 16/9; kısa videoda 9/16). */
  aspect?: MaybeFn<number | undefined>;
  /** Start position in seconds (overrides the link's own). @tr Saniye cinsinden başlangıç (bağlantınınkini geçersiz kılar). */
  start?: MaybeFn<number | undefined>;
  /** Play as soon as the player loads after the click (default true). @tr Tıklamadan sonra oynatıcı yüklenince hemen oynat (varsayılan true). */
  autoplay?: MaybeFn<boolean | undefined>;
  /** "ask" (default: the notice every time), "remember" (an "Always allow" box stores the choice in the consent manager; once allowed the notice goes), "always" (the app has the consent already). @tr "ask" (varsayılan: her seferinde uyarı), "remember" ("Her zaman izin ver" kutusu seçimi izin yöneticisine kaydeder; izin verilince uyarı kalkar), "always" (uygulamada izin zaten var). */
  consent?: MaybeFn<"ask" | "remember" | "always" | undefined>;
  /** The notice under the poster: your own text or node, or false to hide it. @tr Afişin altındaki uyarı: kendi metnin ya da düğümün, gizlemek için false. */
  notice?: MaybeFn<string | Node | false | undefined>;
  /** The privacy link in the notice (default the provider's privacy page); false hides it. @tr Uyarıdaki gizlilik bağlantısı (varsayılan sağlayıcının gizlilik sayfası); false gizler. */
  privacyHref?: MaybeFn<string | false | undefined>;
  /** "link": open the video on the provider's site in a new tab instead of playing here. @tr "link": burada oynatmak yerine videoyu sağlayıcının sitesinde yeni sekmede aç. */
  fallback?: MaybeFn<"frame" | "link" | undefined>;
  /** Use the provider's privacy host (no-cookie / do-not-track). Default true. @tr Sağlayıcının gizlilik adresini kullan (çerezsiz / izlenme yok). Varsayılan true. */
  privacy?: MaybeFn<boolean | undefined>;
  /** Captions on by default. @tr Altyazılar varsayılan olarak açık. */
  captions?: MaybeFn<boolean | undefined>;
  /** Player language ("tr", "en"…). @tr Oynatıcı dili ("tr", "en"…). */
  lang?: MaybeFn<string | undefined>;
  /** Start muted. @tr Sessiz başla. */
  muted?: MaybeFn<boolean | undefined>;
  /** Play again from the start at the end. @tr Bitince baştan oynat. */
  loop?: MaybeFn<boolean | undefined>;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: SafeEmbedLabels | undefined;
  /** Motion: false / "none" turns it off; an object replaces or turns off each animation (hover, breathe, swap). @tr Hareket: false / "none" kapatır; bir nesne her animasyonu değiştirir ya da kapatır (hover, breathe, swap). */
  motion?: MaybeFn<boolean | "none" | SafeEmbedMotion | undefined>;
  /** Extra classes on the root. @tr Köke eklenen sınıflar. */
  class?: ClassProp;
  /** Called when the viewer starts the video (with how: "frame" or "link"). @tr İzleyici videoyu başlatınca çağrılır (nasıl: "frame" ya da "link"). */
  onActivate?: Handler<[how: "frame" | "link", info: EmbedInfo]> | undefined;
  /** Called when the player frame has loaded. @tr Oynatıcı çerçevesi yüklenince çağrılır. */
  onLoad?: Handler<[frame: HTMLIFrameElement]> | undefined;
}

/** A stable number from a string (FNV-1a), for the generated poster's colours. */
export const embedHue = (id: string): number => {
  let x = 0x811c9dc5;
  for (let i = 0; i < id.length; i++) { x ^= id.charCodeAt(i); x = Math.imul(x, 0x01000193); }
  return (x >>> 0) % 360;
};

const txt1 = (v: Fn1, a: string, d: () => string): string => (typeof v === "function" ? v(a) : v ?? d());
const txt2 = (v: Fn2, a: string, b: string, d: () => string): string => (typeof v === "function" ? v(a, b) : v ?? d());

// the default animations (each one replaceable through `motion`)
const hoverLift: EmbedAnimation = (el, { on }) => {
  const art = el.querySelector<HTMLElement>(".m-embed-art"), shine = el.querySelector<HTMLElement>(".m-embed-shine");
  if (art) playFx(art, on ? [{ transform: "scale(1)" }, { transform: "scale(1.04)" }] : [{ transform: "scale(1.04)" }, { transform: "scale(1)" }], { duration: 420, easing: "expo" });
  if (on && shine) return playFx(shine, [{ transform: "translateX(-120%) skewX(-18deg)", opacity: 0 }, { opacity: 1, offset: 0.4 }, { transform: "translateX(260%) skewX(-18deg)", opacity: 0 }], { duration: 900, easing: "out", fill: "none" });
};
const breathe: EmbedAnimation = (el, { on }) => (on
  ? playFx(el, [{ transform: "scale(1)" }, { transform: "scale(1.07)" }, { transform: "scale(1)" }], { duration: 2400, iterations: Infinity, easing: "in-out" })
  : undefined);
const crossfade: EmbedSwap = (poster, frame) => {
  playFx(poster, [{ opacity: 1, transform: "scale(1)" }, { opacity: 0, transform: "scale(1.02)" }], { duration: 360, easing: "out" });
  return playFx(frame, [{ opacity: 0 }, { opacity: 1 }], { duration: 360, easing: "out" });
};

/** A privacy-friendly video embed: poster and notice first, the provider's player only after a click. */
export function SafeEmbed(props: SafeEmbedProps): Element {
  const L = (): SafeEmbedLabels => props.labels ?? {};
  const info = computed(() => parseEmbed(val(props.url)));
  const provider = computed(() => { const i = info(); return i ? embedProvider(i.provider) : undefined; });
  const name = (): string => provider()?.label ?? "";
  const title = (): string => val(props.title) || L().untitled || t`Video`;
  const phase = signal<"idle" | "loading" | "playing" | "blocked">("idle");
  // the poster is gone once the crossfade to the player has finished
  const gone = signal(false);
  const remember = signal(false);
  const noticeId = uid("m-embed-n");
  // the consent category: "thirdParty.<provider>" when the app configured one, else "thirdParty"
  const category = (): string => { const p = info()?.provider; const own = `thirdParty.${p}`; return p && consent.categories().some((c) => c.id === own) ? own : "thirdParty"; };
  const mode = (): "ask" | "remember" | "always" => val(props.consent) ?? "ask";
  const granted = (): boolean => mode() === "always" || consent.has(category());
  const anim = (): SafeEmbedMotion => { const m = val(props.motion); return m && typeof m === "object" ? m : {}; };
  const moving = (): boolean => !still(props.motion as MaybeFn<unknown>);
  const pick = <K extends keyof SafeEmbedMotion>(k: K, d: NonNullable<SafeEmbedMotion[K]>): NonNullable<SafeEmbedMotion[K]> | null => {
    const a = anim()[k];
    return a === false || !moving() ? null : (a ?? d) as NonNullable<SafeEmbedMotion[K]>;
  };

  let frame: HTMLIFrameElement | null = null, frameSrc = "";
  // clicking the poster plays too (keyboard: the Play button inside)
  const stage = h("div", { class: "m-embed-stage", onClick: () => { if (untrack(phase) === "idle") activate(); } }) as HTMLElement;
  const frameBox = h("div", { class: "m-embed-player" }) as HTMLElement;
  const dropFrame = (): void => { frame?.remove(); frame = null; frameSrc = ""; };

  // ------------------------------------------------------------------ poster
  const generated = (i: EmbedInfo): Node => {
    const d = val(props.duration);
    const art = h("div", { class: "m-embed-art m-embed-gen", "aria-hidden": "true" },
      h("span", { class: "m-embed-orb m-embed-orb-a" }), h("span", { class: "m-embed-orb m-embed-orb-b" }), h("span", { class: "m-embed-grain" })) as HTMLElement;
    const hue = embedHue(i.id);
    setStyle(art, { "--m-embed-h1": String(hue), "--m-embed-h2": String((hue + 58) % 360) });
    return h("div", { class: "m-embed-poster-inner" }, art,
      h("div", { class: "m-embed-meta" },
        h("span", { class: "m-embed-provider" }, name()),
        h("span", { class: "m-embed-title" }, title()),
        d != null && d > 0 ? h("span", { class: "m-embed-time" }, formatDuration(d * 1000)) : null));
  };
  const posterNode = (): unknown => {
    const i = info();
    if (!i) return h("div", { class: "m-embed-art m-embed-plain" });
    const p = val(props.poster);
    const thumb = val(props.thumbnail) === "provider" && granted() ? provider()?.thumbnail?.(i) : null;
    if (thumb) return h("div", { class: "m-embed-art" }, h(Picture, { src: thumb, alt: "", fit: "cover", class: "m-embed-img" }));
    if (p === false) return h("div", { class: "m-embed-art m-embed-plain" });
    if (typeof p === "string") return h("div", { class: "m-embed-art" }, h(Picture, { src: p, alt: "", fit: "cover", class: "m-embed-img" }));
    if (isPicture(p)) return h("div", { class: "m-embed-art" }, h(Picture, { source: { ...p, alt: p.alt ?? "" }, fit: "cover", class: "m-embed-img" }));
    if (p && (p as Node).nodeType) return h("div", { class: "m-embed-art" }, p);
    return generated(i);
  };

  // ------------------------------------------------------------------ activation
  const playLabel = (): string => txt2(L().play, title(), name(), () => t`Play video: ${title()}, loads from ${name()}`);
  const openLabel = (): string => txt1(L().open, name(), () => t`Watch on ${name()}`);

  const activate = (): void => {
    const i = untrack(info);
    if (!i || untrack(phase) !== "idle") return;
    if (untrack(mode) === "remember" && untrack(remember) && !untrack(granted)) consent.save({ ...untrack(() => consent.choices()), [untrack(category)]: true });
    if (untrack(() => val(props.fallback)) === "link") {
      const page = embedPageUrl(i);
      if (page) globalThis.open?.(page, "_blank", "noopener,noreferrer");
      props.onActivate?.("link", i);
      return;
    }
    const src = untrack(() => embedUrl(i, {
      autoplay: val(props.autoplay) !== false, privacy: val(props.privacy) !== false, captions: !!val(props.captions),
      lang: val(props.lang), muted: !!val(props.muted), loop: !!val(props.loop), start: val(props.start),
    }));
    if (!src) { phase.set("blocked"); return; }
    // h() refuses <iframe>: the frame is made here, its src only ever an embedUrl() on the provider's fixed origin
    const f = document.createElement("iframe");
    f.setAttribute("class", "m-embed-frame");
    f.setAttribute("title", untrack(title));
    f.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
    f.setAttribute("allow", "autoplay; encrypted-media; picture-in-picture; fullscreen");
    f.setAttribute("allowfullscreen", "");
    f.setAttribute("sandbox", "allow-scripts allow-same-origin allow-presentation allow-popups");
    f.setAttribute("loading", "lazy");
    f.addEventListener("load", () => {
      if (frame !== f || untrack(phase) === "blocked") return;
      phase.set("playing");
      const swap = untrack(() => pick("swap", crossfade));
      const poster = root.querySelector<HTMLElement>(".m-embed-poster");
      const done = (): void => { if (frame === f) { setStyle(frameBox, { opacity: "1" }); gone.set(true); } };
      const run = swap && poster ? swap(poster, frameBox) : undefined;
      if (run) void run.finished.then(done, done); else done();
      try { f.focus(); } catch { /* cross-origin focus may be refused */ }
      props.onLoad?.(f);
    });
    frame = f; frameSrc = src;
    f.setAttribute("src", src);
    frameBox.replaceChildren(f);
    phase.set("loading");
    props.onActivate?.("frame", i);
  };

  // the page's CSP refused the frame: fall back to the provider's page
  onCleanup(on(document, "securitypolicyviolation", (e: SecurityPolicyViolationEvent) => {
    if (!frame || !frameSrc) return;
    const dir = e.effectiveDirective || e.violatedDirective || "";
    if (!/^(frame-src|child-src|default-src)/.test(dir)) return;
    const b = e.blockedURI || "";
    let origin = "";
    try { origin = new URL(frameSrc).origin; } catch { /* stays empty */ }
    if (b && (frameSrc.startsWith(b) || (!!origin && b.startsWith(origin)))) { dropFrame(); gone.set(false); phase.set("blocked"); }
  }));
  onCleanup(dropFrame);
  // a new link starts over
  effect(() => { info(); untrack(() => { dropFrame(); setStyle(frameBox, { opacity: null }); gone.set(false); phase.set("idle"); }); });

  // ------------------------------------------------------------------ motion: hover and the breathing button
  let hovering: Played | void, breath: Played | void;
  const playBtn = h(IconButton, {
    icon: glyph(playIcon), label: playLabel, title: false, variant: "solid", size: "lg", shape: "round", class: "m-embed-play",
    disabled: () => !info(), onClick: (e: Event) => { e.stopPropagation(); activate(); },
  }) as HTMLElement;
  effect(() => {
    const go = phase() === "idle" && !!info() ? pick("breathe", breathe) : null;
    untrack(() => { breath?.cancel(); breath = undefined; if (go) queueMicrotask(() => { if (untrack(phase) === "idle") breath = go(playBtn, { on: true }); }); });
  });
  onCleanup(() => { breath?.cancel(); hovering?.cancel(); });
  const hover = (on: boolean): void => {
    const a = untrack(() => pick("hover", hoverLift));
    if (!a || untrack(phase) !== "idle") return;
    hovering?.cancel();
    hovering = a(stage, { on });
  };

  // ------------------------------------------------------------------ the parts
  const noticeNode = (): unknown => {
    const n = val(props.notice);
    if (n === false || !info()) return null;
    if (mode() !== "ask" && granted()) return null;
    const href = val(props.privacyHref);
    const policy = href === false ? null : href ?? provider()?.privacy;
    return h("div", { class: "m-embed-notice", id: noticeId },
      h("p", { class: "m-embed-notice-text" },
        n != null ? n : txt1(L().notice, name(), () => t`Playing loads content from ${name()}; it may set cookies.`),
        policy ? [" ", h("a", { class: "m-embed-link", href: policy, target: "_blank", rel: "noopener noreferrer" }, L().privacy ?? t`Privacy`)] : null),
      mode() === "remember"
        ? h(Checkbox, { size: "sm", class: "m-embed-remember", value: remember, label: () => txt1(L().remember, name(), () => t`Always allow ${name()}`) })
        : null);
  };

  const root = h("div", {
    class: () => cx("m-embed", `is-${phase()}`, info()?.kind === "short" && "m-embed-short", val(props.class)),
    role: "region", "aria-label": title, "aria-busy": () => (phase() === "loading" ? "true" : null),
  },
  h("div", {
    class: "m-embed-box",
    onPointerEnter: () => hover(true), onPointerLeave: () => hover(false),
  }, stage, frameBox),
  () => (phase() === "idle" || phase() === "blocked" ? noticeNode() : null)) as HTMLElement;

  // the stage: poster + play (idle), a spinner (loading), the fallback link (blocked)
  const posterLayer = (): unknown => (gone() ? null : h("div", { class: "m-embed-poster" }, posterNode(), h("span", { class: "m-embed-shine", "aria-hidden": "true" })));
  const center = (): unknown => {
    const p = phase(), i = info();
    if (p === "playing") return null;
    if (!i) return h("p", { class: "m-embed-msg", role: "status" }, L().invalid ?? t`This link is not a video that can be shown here.`);
    if (p === "loading") return h(Spinner, { size: "lg", label: L().loading ?? t`Loading player…`, class: "m-embed-spin" });
    const page = embedPageUrl(i);
    if (p === "blocked") {
      return h("div", { class: "m-embed-blocked", role: "status" },
        h("p", { class: "m-embed-msg" }, L().blocked ?? t`This page can't show the player here.`),
        page ? h(Button, { variant: "primary", iconEnd: glyph(externalLink), href: page as `${string}:${string}`, target: "_blank", rel: "noopener noreferrer", onClick: (e: Event) => { e.stopPropagation(); props.onActivate?.("link", i); } }, openLabel()) : null);
    }
    if (val(props.fallback) === "link") {
      return h(Button, { variant: "primary", class: "m-embed-open", iconEnd: glyph(externalLink), "aria-describedby": noticeId, onClick: (e: Event) => { e.stopPropagation(); activate(); } }, openLabel());
    }
    return playBtn;
  };
  stage.append(h("div", { class: "m-embed-layer" }, posterLayer) as Node, h("div", { class: "m-embed-center" }, center) as Node);
  playBtn.setAttribute("aria-describedby", noticeId);

  // the box keeps its shape before and after (no layout shift)
  effect(() => {
    const a = val(props.aspect) ?? (info()?.kind === "short" ? 9 / 16 : 16 / 9);
    setStyle(root, { "--m-embed-ratio": String(a > 0 && Number.isFinite(a) ? a : 16 / 9) });
  });
  return root;
}
