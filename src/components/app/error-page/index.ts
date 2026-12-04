// ErrorPage (march/app): the full-page state when a page cannot be shown: 404 (not found), 500 (broken),
// maintenance, offline and forbidden. Each kind has its own drawn illustration that moves a little (a pin floating, a
// gear turning, plugs drifting apart) on the motion engine, the code, a title, a line of text and the next steps
// (home, back, retry, contact). A 404 can carry a search box, maintenance a countdown to its end, a 500 the error's
// details to open and copy with a request id. Built on Empty (the column and its actions), Button, SearchBox,
// Disclosure, CodeView and CopyButton. Every text, part and motion can be replaced or switched off.
//
//   <ErrorPage kind="404" onSearch={(q) => navigate(`/search?q=${q}`)} />
//   <ErrorPage kind="500" requestId={id} details={error} onRetry={() => refetch()} />
//   <ErrorPage kind="maintenance" eta={endsAt} actions={["retry"]} size="section" />
import "./error-page.css";
import { signal, computed, onCleanup, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { cx, val, icon, type MaybeFn, type ClassProp, type Handler } from "../../../ui/util.ts";
import { ownPart } from "../../../ui/parts.ts";
import { formatDuration } from "../../../ui/format.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { home } from "../../../icons/glyphs/home.ts";
import { arrowLeft } from "../../../icons/glyphs/arrowLeft.ts";
import { refresh } from "../../../icons/glyphs/refresh.ts";
import { mail } from "../../../icons/glyphs/mail.ts";
import { clock } from "../../../icons/glyphs/clock.ts";
import { Empty } from "../../feedback/empty/index.ts";
import { Button, type ButtonHref } from "../../actions/button/index.ts";
import { CopyButton } from "../../actions/copy-button/index.ts";
import { SearchBox } from "../../forms/search-box/index.ts";
import { Disclosure } from "../../layout/disclosure/index.ts";
import { CodeView } from "../../typography/code-view/index.ts";
import { errorArt, MOVES } from "./art.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** What went wrong: not found, broken, maintenance, offline or forbidden. */
export type ErrorPageKind = "404" | "500" | "maintenance" | "offline" | "forbidden";
/** A built-in next step. */
export type ErrorPageAction = "home" | "back" | "retry" | "contact";
/** Texts of an ErrorPage (each kind has its own title and text by default). */
export interface ErrorPageTexts {
  home?: string; back?: string; retry?: string; contact?: string; search?: string; details?: string; requestId?: string; error?: string;
  /** The countdown line: gets the remaining time ("12:04"). */
  eta?: (time: string) => string;
  /** When the countdown has run out. */
  etaDone?: string;
}
/** Your own illustration motion: gets the illustration and the kind (return nothing; clean up with onCleanup). */
export type ErrorPageMotionFn = (art: Element, kind: ErrorPageKind) => unknown;

export interface ErrorPageProps {
  /** What went wrong: "404" (default), "500", "maintenance", "offline" or "forbidden": the defaults of every part follow it. @tr Ne oldu: "404" (varsayılan), "500", "maintenance", "offline" ya da "forbidden": her parçanın varsayılanı buna göre. */
  kind?: MaybeFn<ErrorPageKind | undefined>;
  /** The big code (default 404, 500, 503, 403; none for offline); `false` hides it. @tr Büyük kod (varsayılan 404, 500, 503, 403; çevrimdışında yok); `false` gizler. */
  code?: MaybeFn<string | number | false | undefined>;
  /** The title (default per kind, translated). @tr Başlık (varsayılan türe göre, çevrilir). */
  title?: MaybeFn<string | undefined>;
  /** The line under the title (default per kind, translated). @tr Başlığın altındaki satır (varsayılan türe göre, çevrilir). */
  text?: unknown;
  /** Your own illustration (a node), `false` none (default: the kind's drawing). @tr Kendi çizimin (bir düğüm), `false` yok (varsayılan: türün çizimi). */
  illustration?: unknown;
  /** The next steps, in order: "home", "back", "retry", "contact" and / or your own nodes; `false` none (default per kind). @tr Sonraki adımlar, sırayla: "home", "back", "retry", "contact" ve / veya kendi düğümlerin; `false` yok (varsayılan türe göre). */
  actions?: false | readonly (ErrorPageAction | unknown)[] | undefined;
  /** Where "home" goes (default "/"). @tr "home"un gittiği yer (varsayılan "/"). */
  homeHref?: string | undefined;
  /** Where "contact" goes (a route, `mailto:` or `https://`); without it and `onContact` the contact step is left out. @tr "contact"ın gittiği yer (rota, `mailto:` ya da `https://`); bu ve `onContact` yoksa iletişim adımı çıkar. */
  contactHref?: string | undefined;
  /** Called by "contact" (instead of a link). @tr "contact" ile çağrılır (bağlantı yerine). */
  onContact?: Handler<[]> | undefined;
  /** Called by "retry"; a returned promise keeps the button busy (default: reload the page when pressed). @tr "retry" ile çağrılır; dönen söz bitene dek düğme meşgul (varsayılan: basınca sayfayı yeniden yükler). */
  onRetry?: (() => unknown) | undefined;
  /** Called by "back" (default: the browser's history back). @tr "back" ile çağrılır (varsayılan: tarayıcı geçmişinde geri). */
  onBack?: Handler<[]> | undefined;
  /** Shows a search box; called with the text on Enter. @tr Bir arama kutusu gösterir; Enter'da metinle çağrılır. */
  onSearch?: Handler<[query: string]> | undefined;
  /** Maintenance end (a Date, epoch ms or ISO text): a countdown to it. @tr Bakımın bitişi (Date, epoch ms ya da ISO metin): ona geri sayım. */
  eta?: MaybeFn<Date | number | string | null | undefined>;
  /** Called once when the countdown reaches zero. @tr Geri sayım sıfıra ulaşınca bir kez çağrılır. */
  onEtaEnd?: Handler<[]> | undefined;
  /** Error details to open and copy (an Error's stack, or text). @tr Açılıp kopyalanacak hata ayrıntıları (bir Error'ın yığını ya da metin). */
  details?: MaybeFn<unknown>;
  /** Request id shown with a copy button (and in the details). @tr Kopyalama düğmesiyle gösterilen istek kimliği (ayrıntılarda da). */
  requestId?: MaybeFn<string | null | undefined>;
  /** Details open at first (default false). @tr Ayrıntılar başta açık (varsayılan false). */
  detailsOpen?: boolean | undefined;
  /** Own texts: button labels, search, details, request id, countdown. @tr Kendi metinlerin: düğme adları, arama, ayrıntılar, istek kimliği, geri sayım. */
  texts?: MaybeFn<ErrorPageTexts | undefined>;
  /** Level of the title heading (default 1). @tr Başlığın düzeyi (varsayılan 1). */
  headingLevel?: 1 | 2 | 3 | undefined;
  /** "page" (default: fills the screen's height) or "section" (compact, inside a card or panel). @tr "page" (varsayılan: ekran yüksekliğini doldurur) ya da "section" (sıkışık, bir kart ya da panelin içinde). */
  size?: "page" | "section" | undefined;
  /** "subtle" (default: the illustration moves a little, the content rises in), "none" / false, or your own `(art, kind) => …`. @tr "subtle" (varsayılan: çizim hafifçe kıpırdar, içerik yükselerek gelir), "none" / false ya da kendi `(art, kind) => …` fonksiyonun. */
  motion?: "subtle" | "none" | false | ErrorPageMotionFn | undefined;
  /** Extra classes on the page. @tr Sayfaya eklenen sınıflar. */
  class?: ClassProp;
  /** More content under the actions. @tr Eylemlerin altında ek içerik. */
  children?: unknown;
}

const CODE: Record<string, string | null> = { "404": "404", "500": "500", maintenance: "503", offline: null, forbidden: "403" };
const ACTIONS: Record<string, ErrorPageAction[]> = { "404": ["home", "back"], "500": ["retry", "home"], maintenance: ["retry"], offline: ["retry"], forbidden: ["home", "contact"] };
// title and text per kind, through t`` (read inside bindings, so a language switch follows)
const TITLE: Record<string, () => string> = {
  "404": () => t`Page not found`, "500": () => t`Something broke on our side`, maintenance: () => t`Down for maintenance`,
  offline: () => t`You are offline`, forbidden: () => t`You do not have access`,
};
const TEXT: Record<string, () => string> = {
  "404": () => t`The page you are looking for has moved or never existed.`,
  "500": () => t`We have been told and are on it. Try again in a moment.`,
  maintenance: () => t`We are making things better and will be back shortly.`,
  offline: () => t`Check your connection; this page works again once you are back.`,
  forbidden: () => t`Ask the owner for access, or sign in with another account.`,
};

const time = (ms: number): string => {
  const hrs = Math.floor(ms / 3600000);
  return hrs > 0 ? `${hrs}:${formatDuration(ms - hrs * 3600000, { pad: true })}` : formatDuration(ms);
};
const toMs = (e: Date | number | string | null | undefined): number | null =>
  e == null || e === "" ? null : e instanceof Date ? e.getTime() : typeof e === "number" ? e : Date.parse(e) || null;
const detailText = (d: unknown): string => (d == null ? "" : typeof d === "object" ? String((d as Error).stack ?? (d as Error).message ?? JSON.stringify(d)) : String(d));

let ids = 0;

/** `<ErrorPage kind="404" />`, `<ErrorPage kind="500" requestId={id} details={err} onRetry={retry} />`, `<ErrorPage kind="maintenance" eta={end} />` */
export function ErrorPage(props: ErrorPageProps): Element {
  const kind = (): ErrorPageKind => val(props.kind) ?? "404";
  const tx = (): ErrorPageTexts => val(props.texts) ?? {};
  const headId = `m-errpage-${++ids}`;
  const motion = props.motion ?? "subtle";
  const moves = typeof motion !== "function" && !still(motion);

  // the countdown: a clock that ticks once a second while there is an end to count to
  const now = signal(Date.now());
  const end = computed(() => toMs(val(props.eta)));
  const left = computed(() => { const e = end(); return e == null ? null : Math.max(0, e - now()); });
  if (props.eta !== undefined) {
    let ended = false;
    const id = setInterval(() => {
      now.set(Date.now());
      if (left() === 0 && !ended) { ended = true; props.onEtaEnd?.(); }
    }, 1000);
    onCleanup(() => clearInterval(id));
  }

  const busy = signal(false);
  const retry = (): void => {
    if (!props.onRetry) { globalThis.location?.reload(); return; }
    const r = props.onRetry();
    if (r && typeof (r as Promise<unknown>).then === "function") { busy.set(true); void (r as Promise<unknown>).then(() => busy.set(false), () => busy.set(false)); }
  };
  const step = (a: ErrorPageAction, primary: boolean): unknown => {
    const variant = primary ? "primary" : "secondary";
    switch (a) {
      case "home": return h(Button, { variant, icon: home, href: (props.homeHref ?? "/") as ButtonHref, class: "m-errpage-home" }, () => tx().home ?? t`Go home`);
      case "back": return h(Button, { variant, icon: arrowLeft, class: "m-errpage-back", onClick: () => (props.onBack ? props.onBack() : globalThis.history?.back()) }, () => tx().back ?? t`Go back`);
      case "retry": return h(Button, { variant, icon: refresh, class: "m-errpage-retry", loading: busy, onClick: retry }, () => tx().retry ?? t`Try again`);
      case "contact": return !props.contactHref && !props.onContact ? null
        : h(Button, { variant, icon: mail, class: "m-errpage-contact", ...(props.contactHref ? { href: props.contactHref as ButtonHref } : { onClick: () => props.onContact?.() }) }, () => tx().contact ?? t`Contact us`);
      default: return null;
    }
  };

  const code = (): string | null => { const c = val(props.code); return c === false ? null : c != null ? String(c) : CODE[kind()] ?? null; };
  const reqId = (): string | null => val(props.requestId) ?? null;

  // drawn again when the kind changes (its drawing and its default steps differ); texts follow live
  const build = (k: ErrorPageKind): unknown => {
    const art = props.illustration === undefined ? errorArt(k) : ownPart(props.illustration, () => null);
    const list = props.actions === false ? [] : (props.actions ?? ACTIONS[k] ?? []);
    const steps = list.map((a, i) => (typeof a === "string" && a in { home: 1, back: 1, retry: 1, contact: 1 } ? step(a as ErrorPageAction, i === 0) : a)).filter((x) => x != null);

    const body = h(Empty, {
      class: "m-errpage-body", title: false, icon: art ?? undefined, action: steps.length ? steps : undefined,
      children: [
        () => (code() == null ? null : h("p", { class: "m-errpage-code" }, h("span", { class: "m-sr-only" }, () => `${tx().error ?? t`Error`} `), code)),
        h(`h${props.headingLevel ?? 1}`, { class: "m-errpage-title", id: headId }, () => val(props.title) ?? TITLE[kind()]?.() ?? ""),
        h("p", { class: "m-errpage-text" }, props.text === undefined ? () => TEXT[kind()]?.() ?? "" : props.text),
        () => {
          const ms = left();
          if (ms == null) return null;
          const s = ms > 0 ? (tx().eta?.(time(ms)) ?? t`Back in about ${time(ms)}`) : (tx().etaDone ?? t`Any moment now`);
          return h("p", { class: "m-errpage-eta", role: "timer" }, icon(clock, "m-errpage-eta-icon"), h("span", {}, s));
        },
        props.onSearch && h(SearchBox, { class: "m-errpage-search", label: () => tx().search ?? t`Search the site`, placeholder: () => tx().search ?? t`Search the site`, onEnter: (q: string) => { if (q.trim()) props.onSearch?.(q.trim()); } }),
        () => {
          const id = reqId();
          return id == null ? null : h("p", { class: "m-errpage-request" },
            h("span", {}, () => tx().requestId ?? t`Request ID`), h("code", { class: "m-errpage-request-id" }, id),
            h(CopyButton, { text: id, iconOnly: true, class: "m-errpage-request-copy" }));
        },
      ],
    }) as HTMLElement;
    const details = (): unknown => {
      const d = val(props.details);
      if (d == null || d === false) return null;
      const id = reqId();
      return h(Disclosure, { class: "m-errpage-details", open: props.detailsOpen ?? false, title: () => tx().details ?? t`Error details` },
        h(CodeView, { code: () => [id ? `${tx().requestId ?? t`Request ID`}: ${id}` : null, detailText(val(props.details))].filter(Boolean).join("\n"), copy: true, wrap: true, label: () => tx().details ?? t`Error details` }));
    };

    // motion: the drawing's marked parts loop softly; the content rises in one after another
    if (typeof motion === "function") { if (art) motion(art as Element, k); }
    else if (moves) {
      if (art instanceof Element) for (const part of art.querySelectorAll<SVGElement>("[data-m-move]")) {
        const m = MOVES[part.getAttribute("data-m-move") ?? ""];
        if (m) play(part, m[0], { duration: m[1], easing: m[2], iterations: Infinity, direction: m[3] ? "alternate" : "normal", delay: Number(part.getAttribute("data-m-delay") ?? 0), fill: "both" });
      }
      [...body.children].forEach((el, i) => play(el, [{ opacity: 0, transform: "translateY(12px)" }, { opacity: 1, transform: "none" }], { duration: 520, easing: "expo", delay: 70 * i, fill: "backwards" }));
    }
    return [body, details];
  };

  return h("section", {
    class: () => cx("m-errpage", `m-errpage-${kind()}`, `m-errpage-${props.size ?? "page"}`, val(props.class)), "aria-labelledby": headId,
  }, () => { const k = kind(); return untrack(() => build(k)); }, props.children != null && h("div", { class: "m-errpage-extra" }, props.children)) as HTMLElement;
}
