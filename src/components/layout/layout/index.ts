// Layout (march/layout): the frame the screens of an app share, with changeable behavior.
//
//  Regions   top, header, nav, aside, footer around the content (the AppShell frame: sticky sidebar that becomes a
//            drawer on narrow screens, sticky header, skip link) and the four page corners (top/bottom × start/end,
//            mirrored in RTL). A page can swap a region's content while it is shown (api.set).
//  Features  page-wide behaviors as plug-ins: `(api) => cleanup`. Built in, by name: scrollToTop, readingProgress,
//            routeFocus, autoHideHeader. Defaults are on/off by name and set up with options; a list replaces them.
//            They load in their own chunks, after the first paint.
//  Variants  defineLayout(defaults); Layout.extend({ … }) derives a new one: regions override, features merge.
//  Pages     Page builds on Layout: its corners, features and region overrides join the layout and leave with it.
//
//   <Layout header={<TopBar/>} nav={<SideNav/>}><Outlet/></Layout>
//   <Layout features={{ readingProgress: true, scrollToTop: { threshold: 600 } }} corners={{ "top-end": <Status/> }}>…
//   const DocsLayout = Layout.extend({ aside: <Toc/>, features: { readingProgress: true } })
import "../app-shell/app-shell.css";
import "./layout.css";
import { h } from "../../../dom/h.ts";
import { t } from "../../../core/i18n.ts";
import { context, provide, useContext, onCleanup, signal, effect, untrack, getOwner, runWithOwner, type Signal } from "../../../core/reactive.ts";
import { cx, val, type ClassProp, type MaybeFn } from "../../../ui/util.ts";
import { openLayer } from "../../../dom/portal.ts";
import { COLOR_TOKENS } from "../../../theme/colors.ts";
import { addCornerControl, cornerControls, CORNERS, type Corner } from "../bottom-right-controls/index.ts";
import { on as listen } from "../../../core/util.ts";

export type SlotName = "top" | "header" | "nav" | "aside" | "footer";
export type LayoutRegion = Corner | SlotName;
const SLOTS: readonly SlotName[] = ["top", "header", "nav", "aside", "footer"];
const isCorner = (r: string): r is Corner => (CORNERS as readonly string[]).includes(r);

/** What features and pages work with. */
export interface LayoutApi {
  /** Put a node into a region, in `order`: a corner (made on demand) or a slot (added after its content). Returns off();
   *  it also runs when the caller's component goes away. */
  add(region: LayoutRegion, node: Node, order?: number): () => void;
  /** Replace a slot's content while the caller is shown; returns restore() (also run on cleanup). */
  set(slot: SlotName, content: unknown): () => void;
  /** The element of a region (null for a slot this layout does not render). */
  region(name: LayoutRegion | "main"): HTMLElement | null;
  /** Plug a feature in (a name runs the built-in with options); returns off(). */
  use(feature: LayoutFeature | string, options?: unknown): () => void;
  /** Turn a named feature off (until it is used again); returns restore(), which starts it again if it was running. */
  disable(name: string): () => void;
  /** Names of the features running now. */
  features(): readonly string[];
  /** Document title pattern ("%s · My app"); Page writes its title through it. */
  readonly titleTemplate: string;
}

/** A page-wide behavior: gets the layout API, may return a cleanup. A built-in carries its name. */
export type LayoutFeature = ((api: LayoutApi) => void | (() => void)) & { featureName?: string };
/** Features by name: `true` on, `false` off, an object = on with options, a function = a custom feature. */
export type FeatureConfig = Record<string, boolean | object | LayoutFeature | undefined>;
export type FeaturesProp = FeatureConfig | readonly LayoutFeature[] | ((defaults: readonly LayoutFeature[]) => readonly LayoutFeature[]);

export interface LayoutProps {
  /** A strip above the header (an announcement bar), inside the frame's body column. Any region turns the frame on. @tr Üst çubuğun üstündeki şerit (duyuru bandı), çerçevenin gövde sütununda. Herhangi bir bölge çerçeveyi açar. */
  top?: unknown;
  /** The sticky top bar (a `<header>`). `false` / null: no header. @tr Yapışkan üst çubuk (bir `<header>`). `false` / null: üst çubuk yok. */
  header?: unknown;
  /** The side navigation (an `<aside class="m-shell-nav">`): sticky on wide screens, a drawer bar on narrow ones. @tr Yan gezinme (`<aside class="m-shell-nav">`): geniş ekranda yapışkan, dar ekranda çekmece çubuğu. */
  nav?: unknown;
  /** The side panel next to main (a table of contents, filters); below 1100 px a bottom sheet opened from a corner button. @tr Ana alanın yanındaki panel (içindekiler, filtreler); 1100 px altında köşe düğmesiyle açılan alt sayfa. */
  aside?: unknown;
  /** The `<footer>` under the content row. @tr İçerik satırının altındaki `<footer>`. */
  footer?: unknown;
  /** Content for the page corners, e.g. `{ "top-end": <Status/> }` (a node or a list each). @tr Sayfa köşeleri için içerik, ör. `{ "top-end": <Status/> }` (her biri bir düğüm ya da liste). */
  corners?: Partial<Record<Corner, unknown>> | undefined;
  /** Page-wide behaviours for this page: `{ name: true | false | options }`, a list, or a function over the layout's list. @tr Bu sayfaya özel davranışlar: `{ ad: true | false | seçenekler }`, bir liste ya da düzenin listesini alan bir işlev. */
  features?: FeaturesProp | undefined;
  /** Document title pattern for pages: `%s` is the page title ("%s · MarchJS"). Default "%s". @tr Sayfalar için belge başlığı kalıbı: `%s` sayfa başlığıdır ("%s · MarchJS"). Varsayılan "%s". */
  titleTemplate?: string | undefined;
  /** Always draw the frame (skip link, main), also without regions (AppShell). Default: on when any region is given. @tr Bölge olmasa da çerçeveyi (atlama bağlantısı, main) çizer (AppShell). Varsayılan: bir bölge verilince açık. */
  framed?: boolean | undefined;
  /** id of the main element (skip link target). Default "main". @tr Ana elementin id'si (atlama bağlantısının hedefi). Varsayılan "main". */
  mainId?: string | undefined;
  /** Texts the frame writes itself: `skip` (the skip link, default "Skip to content") and `panel` (the button that opens the aside on narrow screens, default "Panel"); a string or accessor each. @tr Çerçevenin kendi yazdığı metinler: `skip` (atlama bağlantısı, varsayılan "Skip to content") ve `panel` (dar ekranda aside'ı açan düğme, varsayılan "Panel"); her biri metin ya da erişimci. */
  labels?: { skip?: MaybeFn<string>; panel?: MaybeFn<string> } | undefined;
  /** false: no "Skip to content" link (default true). @tr false: "Skip to content" bağlantısı çizilmez (varsayılan true). */
  skipLink?: boolean | undefined;
  /** false: no corner button for the aside sheet on narrow screens; open it yourself (`data-open` on the aside). Default true. @tr false: dar ekranda aside sayfası için köşe düğmesi yok; kendin aç (aside'a `data-open`). Varsayılan true. */
  asideToggle?: boolean | undefined;
  /** Extra classes on the frame (`.m-layout`); a string, array, object or accessor. @tr Çerçeveye (`.m-layout`) eklenen sınıflar; metin, dizi, nesne ya da erişimci. */
  class?: MaybeFn<ClassProp>;
  /** The page content, rendered inside `<main>` (usually the router's `<Outlet/>`). @tr Sayfa içeriği; `<main>` içine çizilir (çoğunlukla yönlendiricinin `<Outlet/>`'i). */
  children?: unknown;
}

/** The nearest Layout's API for components inside it (`useLayout()` reads it). */
export const LayoutContext = context<LayoutApi | null>(null);
/** The API of the nearest Layout around the calling component, or null outside one. Call it while the component is
 *  set up (not later in an event handler or after an await): it reads the owner tree. */
export const useLayout = (): LayoutApi | null => useContext(LayoutContext);

// ── features registry ───────────────────────────────────────────────────────────────────────────────────────────

const REGISTRY = new Map<string, (opts: Record<string, unknown>) => LayoutFeature>();

/** Register a page-wide behavior under a name and return its factory: `features={{ name: true | {…} }}` then turns it
 *  on (with options), and `factory(options)` gives the same feature for a list or `useLayout().use()`. */
export function defineLayoutFeature<O extends object>(name: string, make: (opts: O) => (api: LayoutApi) => void | (() => void)): (opts?: O) => LayoutFeature {
  const factory = (opts: O = {} as O): LayoutFeature => Object.assign(make(opts), { featureName: name });
  REGISTRY.set(name, factory as never);
  return factory;
}

const listOf = (v: unknown): unknown[] => (Array.isArray(v) ? v : v == null || v === false ? [] : [v]);

/** Put a node or a list of nodes into a layout region, the first at order `base` (default 10) and each next one 1 later;
 *  anything that is not a DOM node is skipped. A building block of Layout's and Page's `corners`; app code calls
 *  `useLayout().add()` or passes `corners`. */
export function addControls(api: LayoutApi, region: LayoutRegion, nodes: unknown, base = 10): void {
  const list = listOf(nodes);
  for (let i = 0; i < list.length; i++) { const n = list[i]; if (n instanceof Node) api.add(region, n, base + i); }
}

/** Turn a layout's default `features` prop and an override into the list of features to run: a config object merges
 *  by name over the defaults (own wins, `false` turns one off), a list replaces them, a function maps them. Used by
 *  Layout and Page; app code passes `features` instead. */
export function resolveFeatures(def: FeaturesProp | undefined, own: FeaturesProp | undefined): LayoutFeature[] {
  const fromConfig = (c: FeatureConfig): LayoutFeature[] => {
    const out: LayoutFeature[] = [];
    for (const name in c) {
      const v = c[name];
      if (v == null || v === false) continue;
      // a function of yours is named by its key through a wrapper (yours stays as it is)
      if (typeof v === "function") { const f = v as LayoutFeature; out.push(f.featureName ? f : Object.assign((api: LayoutApi) => f(api), { featureName: name })); continue; }
      const make = REGISTRY.get(name);
      if (make) out.push(make(v === true ? {} : (v as Record<string, unknown>)));
    }
    return out;
  };
  const base = def == null ? [] : typeof def === "function" ? [...def([])] : Array.isArray(def) ? [...(def as readonly LayoutFeature[])] : fromConfig(def as FeatureConfig);
  if (own == null) return base;
  if (typeof own === "function") return [...own(base)];
  if (Array.isArray(own)) return [...own];
  // a config over a config: names merge (own wins); over a list: the list's named ones are toggled by name
  if (def != null && typeof def === "object" && !Array.isArray(def)) return fromConfig({ ...(def as FeatureConfig), ...(own as FeatureConfig) });
  const off = new Set(Object.keys(own).filter((k) => (own as FeatureConfig)[k] === false));
  return [...base.filter((f) => !f.featureName || (!off.has(f.featureName) && !(f.featureName in own))), ...fromConfig(own as FeatureConfig)];
}

/** Two feature props one after the other (a variant on top of its parent). */
function mergeFeatures(a: FeaturesProp | undefined, b: FeaturesProp | undefined): FeaturesProp | undefined {
  if (a == null) return b;
  if (b == null) return a;
  if (typeof a === "object" && !Array.isArray(a) && typeof b === "object" && !Array.isArray(b)) return { ...(a as FeatureConfig), ...(b as FeatureConfig) };
  return () => resolveFeatures(resolveFeatures(undefined, a), b);
}

// ── Layout ──────────────────────────────────────────────────────────────────────────────────────────────────────

export interface LayoutComponent {
  (props: LayoutProps): Element;
  /** A new Layout on top of this one: regions and settings override, features merge (by name). */
  extend(more: LayoutProps): LayoutComponent;
  readonly defaults: LayoutProps;
}

/** Make a Layout component with its own defaults (regions, corners, features, title pattern, labels). Props given at
 *  use win over them; `.extend({ … })` derives a further variant. `Layout` itself is `defineLayout({ features: … })`. */
export function defineLayout(defaults: LayoutProps = {}): LayoutComponent {
  const Comp = ((props: LayoutProps) => render(defaults, props)) as LayoutComponent;
  Comp.extend = (more) => defineLayout({ ...defaults, ...more, corners: { ...defaults.corners, ...more.corners }, features: mergeFeatures(defaults.features, more.features) });
  Object.defineProperty(Comp, "defaults", { value: defaults });
  return Comp;
}

function render(defaults: LayoutProps, props: LayoutProps): Element {
  const pick = <K extends keyof LayoutProps>(k: K): LayoutProps[K] => (props[k] !== undefined ? props[k] : defaults[k]);
  const content = new Map<SlotName, Signal<unknown>>();
  const els = new Map<SlotName | "main", HTMLElement>();
  for (const s of SLOTS) content.set(s, signal<unknown>(pick(s)));
  const overrides = new Map<SlotName, { value: unknown }[]>();
  const running = new Map<string, () => void>();
  const runs = new Map<string, LayoutFeature>();
  let unnamed = 0;
  const owner = getOwner();
  const runningNames = signal<readonly string[]>([]);
  const sync = (): void => { runningNames.set([...running.keys()]); };

  const api: LayoutApi = {
    add: (region, node, order = 0) => {
      if (isCorner(region)) return addCornerControl(region, node, order);
      const el = els.get(region);
      if (!el) return () => {};
      el.appendChild(node);
      const off = (): void => { node.parentNode?.removeChild(node); };
      onCleanup(off);
      return off;
    },
    set: (slot, value) => {
      // a stack per slot: the newest set shows; taking any one off (in any order) shows the newest left, else the layout's own
      const s = content.get(slot)!, stack = overrides.get(slot) ?? [];
      overrides.set(slot, stack);
      const mine = { value };
      stack.push(mine);
      s.set(value);
      const restore = (): void => {
        const i = stack.indexOf(mine);
        if (i < 0) return;
        stack.splice(i, 1);
        s.set(stack.length ? stack[stack.length - 1]!.value : pick(slot));
      };
      onCleanup(restore);
      return restore;
    },
    region: (name) => (isCorner(name) ? cornerControls(name) : name === "main" || untrack(() => shown(name)) ? els.get(name) ?? null : null),
    use: (feature, options) => {
      const f = typeof feature === "string" ? REGISTRY.get(feature)?.((options ?? {}) as Record<string, unknown>) : feature;
      if (!f) return () => {};
      const name = f.featureName ?? `feature-${++unnamed}`;
      running.get(name)?.();
      const stop = f(api);
      const off = (): void => { if (running.get(name) === off) { running.delete(name); runs.delete(name); sync(); } if (typeof stop === "function") stop(); };
      running.set(name, off);
      runs.set(name, f);
      sync();
      onCleanup(off);
      return off;
    },
    disable: (name) => {
      const f = runs.get(name);
      running.get(name)?.();
      // restore() starts it again in the layout (not in the caller, which may be going away), if nothing else did
      return (): void => { if (f && alive && !running.has(name)) runWithOwner(owner, () => api.use(f)); };
    },
    features: () => runningNames(),
    titleTemplate: pick("titleTemplate") ?? "%s",
  };
  // a Layout inside another (a demo, an embedded app) does not start the page-wide features the outer one runs
  const outer = useContext(LayoutContext);
  provide(LayoutContext, api);
  let alive = true;
  onCleanup(() => { alive = false; });

  // false (a region turned off: `header={cond && <X/>}`) is no region, like null
  const has = (s: SlotName): boolean => { const v = pick(s); return v != null && v !== false; };
  // a slot is there while it has content (live: set() can fill a slot the layout was not given)
  const shown = (s: SlotName): boolean => { const v = content.get(s)!(); return v != null && v !== false; };
  const framed = pick("framed") ?? SLOTS.some(has);
  const slot = (name: SlotName, tag: string, cls: string): unknown => {
    const el = h(tag, { class: cls }, () => content.get(name)!()) as HTMLElement;
    els.set(name, el);
    return () => (shown(name) ? el : null);
  };
  const mainId = pick("mainId") ?? "main";
  // without regions there is no frame and no main (the children go straight in)
  const main = framed ? h("main", { class: "m-shell-main m-layout-main", id: mainId, tabindex: "-1" }, props.children) as HTMLElement : null;
  if (main) els.set("main", main);

  const out = framed
    ? h("div", { class: () => cx("m-layout m-shell", shown("header") && "m-shell-has-header", !shown("nav") && "m-layout-no-nav", shown("aside") && "m-layout-has-aside", val(props.class ?? defaults.class)) },
      pick("skipLink") === false ? null : h("a", { class: "m-skip", href: `#${mainId}` }, () => val(pick("labels")?.skip) ?? t`Skip to content`),
      slot("nav", "aside", "m-shell-nav"),
      h("div", { class: "m-shell-body" },
        slot("top", "div", "m-shell-top"),
        slot("header", "header", "m-shell-header"),
        h("div", { class: "m-layout-row" }, main, slot("aside", "aside", "m-layout-aside")),
        slot("footer", "footer", "m-layout-footer")))
    : h("div", { class: () => cx("m-layout", val(props.class ?? defaults.class)) }, props.children);

  // narrow screens: the aside becomes a bottom sheet, opened from a corner button (Esc or the button closes it);
  // set up the first time the aside has content, in the layout (an aside set later by a page gets it too)
  const asideEl = els.get("aside");
  const sheet = (): void => {
    if (!asideEl) return;
    asideEl.id ||= `${mainId}-aside`;
    const open = signal(false);
    let btn: HTMLElement | undefined;
    const set = (v: boolean): void => { asideEl.toggleAttribute("data-open", v); open.set(v); };
    // the Button comes in its own chunk, like the features
    onCleanup(lazyMount(api, "bottom-start", -10, async () => {
      const { Button } = await import("../../actions/button/index.ts");
      return () => h(Button, { size: "sm", class: "m-layout-aside-btn", hidden: () => !shown("aside"), "aria-controls": asideEl.id, "aria-expanded": () => String(open()), ref: (el: HTMLElement) => { btn = el; },
        onClick: () => set(!open.peek()) }, () => val(pick("labels")?.panel) ?? t`Panel`);
    }));
    const esc = (e: KeyboardEvent): void => { if (e.key === "Escape" && open.peek()) { set(false); btn?.focus(); } };
    listen(globalThis, "keydown", esc);
  };
  if (asideEl && pick("asideToggle") !== false) {
    let made = false;
    effect(() => { if (!made && shown("aside")) { made = true; untrack(() => runWithOwner(owner, sheet)); } });
  }

  const corners = { ...defaults.corners, ...props.corners };
  for (const c of CORNERS) addControls(api, c, corners[c]);
  const outerRuns = new Set(outer?.features() ?? []);
  for (const f of resolveFeatures(defaults.features, props.features)) if (!f.featureName || !outerRuns.has(f.featureName)) api.use(f);
  return out;
}

// ── built-in features ───────────────────────────────────────────────────────────────────────────────────────────
// Each is small here; what it needs (motion engine, router) comes in its own chunk when it starts.

/** Back-to-top button in a corner (default bottom-end): shows after scrolling down, scrolls back on the motion engine. */
export const scrollToTopFeature = defineLayoutFeature("scrollToTop", (opts: { threshold?: number; corner?: Corner; order?: number; label?: string }) => (api) =>
  lazyMount(api, opts.corner ?? "bottom-end", opts.order ?? 0, async () => { const m = await import("../../actions/scroll-to-top/index.ts"); return () => m.ScrollToTop({ ...opts, inline: true }); }));

/** A thin bar at the top that fills as the page is read (keeps working with reduced motion: it is information). */
export const readingProgressFeature = defineLayoutFeature("readingProgress", (opts: { color?: string; height?: number; label?: string } = {}) => (api) => {
  // `color`: a theme token ("brand-orange"); any other value is used as a CSS color, as before
  const token = !!opts.color && (COLOR_TOKENS as readonly string[]).includes(opts.color);
  // the place (fixed to the top) and the colour; the bar itself is a Progress line whose fill the scroll drives
  const bar = h("div", { class: "m-reading-progress", "data-m-color": token ? opts.color : null, style: opts.color && !token ? { "--m-rp-c": opts.color } : {} }) as HTMLElement;
  let stop: (() => void) | undefined;
  const off = lazyMount(api, "body", 0, async () => {
    const [P, S] = await Promise.all([import("../../feedback/progress/index.ts"), import("../../../motion/scroll-fx.ts")]);
    return () => h(P.Progress, { variant: "line", track: false, smooth: false, size: opts.height ?? 3, ariaLabel: () => opts.label ?? t`Reading progress`, fillRef: (fill: HTMLElement) => {
      const off = S.scrollIndicator(fill);
      // the progressbar (the fill's track) tells its value too, in whole percent
      let now = -1;
      const offValue = S.onScrollProgress({}, (p) => { const v = Math.round(p * 100); if (v !== now) { now = v; fill.parentElement?.setAttribute("aria-valuenow", String(v)); } });
      stop = () => { off(); offValue(); };
    } });
  }, bar);
  return () => { stop?.(); off(); };
});

/** After a route change: focus moves to the page (main) and the new title is read out; nothing moves on first load. */
export const routeFocusFeature = defineLayoutFeature("routeFocus", () => (api) => {
  const live = h("div", { class: "m-sr-only", "aria-live": "polite", "aria-atomic": "true" }) as HTMLElement;
  const closeLive = openLayer("fx", live);
  let stop: (() => void) | undefined;
  let gone = false;
  void Promise.all([import("../../../router/router.ts"), import("../../../core/reactive.ts")]).then(([R, C]) => {
    if (gone) return;
    let first = true;
    stop = C.createRoot((dispose) => { C.effect(() => {
      R.path();
      if (first) { first = false; return; }
      queueMicrotask(() => {
        const main = api.region("main");
        if (main && !main.contains(globalThis.document.activeElement)) main.focus({ preventScroll: true });
        live.textContent = globalThis.document.title;
      });
    }); return dispose; });
  });
  return () => { gone = true; stop?.(); closeLive(); };
});

/** The header slides away while scrolling down and comes back on the way up (more room on small screens). */
export const autoHideHeaderFeature = defineLayoutFeature("autoHideHeader", (opts: { after?: number } = {}) => (api) => {
  const header = api.region("header");
  if (!header) return;
  let last = 0;
  const onScroll = (e: Event): void => {
    const tg = e.target as Element | Document, doc = globalThis.document;
    // the page's scroll only: a box scrolling inside it (a list, a code block) does not move the header
    if (tg instanceof Element && tg !== doc.scrollingElement && tg !== doc.documentElement && tg !== doc.body) return;
    const y = tg instanceof Element ? tg.scrollTop : globalThis.scrollY ?? 0;
    const hide = y > (opts.after ?? 120) && y > last && !header.contains(globalThis.document.activeElement);
    header.toggleAttribute("data-hidden", hide);
    last = y;
  };
  const off = listen(globalThis.document, "scroll", onScroll, { capture: true, passive: true });
  return () => { off(); header.removeAttribute("data-hidden"); };
});

/** Draw a lazily loaded component into a region (or the end of <body>), inside `wrap` (default: a box that adds no
 *  layout); stops cleanly if the layout goes first. */
function lazyMount(api: LayoutApi, where: LayoutRegion | "body", order: number, load: () => Promise<() => unknown>, wrap: HTMLElement = h("span", { class: "m-layout-ctl" }) as HTMLElement): () => void {
  const off = where === "body" ? openLayer("fx", wrap) : api.add(where, wrap, order);
  let gone = false;
  let dispose: (() => void) | undefined;
  void Promise.all([load(), import("../../../dom/render.ts")]).then(([draw, r]) => { if (!gone) dispose = r.render(draw, wrap); });
  return () => { gone = true; dispose?.(); off(); };
}

/** "?" opens the list of every described shortcut; holding Alt shows shortcut badges on the page. */
export const shortcutsFeature = defineLayoutFeature("shortcuts", () => (api) =>
  lazyMount(api, "body", 0, async () => { const m = await import("../../../managers/shortcut-hint/ui.ts"); return () => m.ShortcutHints(); }));

/** The cookie / storage consent banner (texts can be given; the decision is the consent manager's). */
export const consentFeature = defineLayoutFeature("consent", (texts: Record<string, unknown> = {}) => (api) =>
  lazyMount(api, "body", 0, async () => { const m = await import("../../composite/consent-banner/index.ts"); return () => m.ConsentBanner(texts as never); }));

/** A toast host owned by the layout (toasts also work without it: the first toast() makes one). */
export const toastsFeature = defineLayoutFeature("toasts", () => (api) =>
  lazyMount(api, "body", 0, async () => {
    const [T, P] = await Promise.all([import("../../overlays/toast/index.ts"), import("../../../dom/portal.ts")]);
    return () => h(P.Portal, { layer: "toast", children: h(T.ToastHost, {}) });
  }));

/** "Developed with March and 💗" — in the footer when there is one, else a small line in a corner. */
export const creditFeature = defineLayoutFeature("credit", (opts: { variant?: "text" | "badge" | "small"; corner?: Corner } = {}) => (api) =>
  lazyMount(api, api.region("footer") && !opts.corner ? "footer" : opts.corner ?? "bottom-start", 100, async () => {
    const m = await import("../../actions/made-with-march/index.ts");
    return () => m.MadeWithMarch({ variant: opts.variant ?? "small" });
  }));

/** A badge in a corner while the browser is offline (announced politely). */
export const connectionFeature = defineLayoutFeature("connection", (opts: { corner?: Corner; label?: string } = {}) => (api) => {
  const nav = globalThis.navigator as Navigator | undefined;
  const offline = signal(nav?.onLine === false);
  const update = (): void => { offline.set(nav?.onLine === false); };
  // the live region is there from the start (so going offline is announced); the Badge in it comes in its own chunk
  const host = h("span", { class: "m-offline", role: "status", "aria-live": "polite", hidden: () => !offline() }) as HTMLElement;
  const out = lazyMount(api, opts.corner ?? "top-end", -10, async () => {
    const { Badge } = await import("../../data/badge/index.ts");
    return () => (offline() ? h(Badge, { tone: "warn", dot: true }, opts.label ?? t`You are offline`) : null);
  }, host);
  const offs = [listen(globalThis, "online", update), listen(globalThis, "offline", update)];
  return () => { for (const f of offs) f(); out(); };
});

/** A "Feedback" button in a corner: asks for a message and hands it to `onSubmit`, then thanks with a toast. */
export const feedbackFeature = defineLayoutFeature("feedback", (opts: { onSubmit?: (text: string) => unknown; corner?: Corner; label?: string; title?: string; messageLabel?: string; thanks?: string | false } = {}) => (api) => {
  const open = async (): Promise<void> => {
    const { prompt } = await import("../../overlays/dialog/index.ts");
    const text = await prompt({ title: opts.title ?? t`Feedback`, label: opts.messageLabel ?? t`Your message`, multiline: true });
    if (!text) return;
    await opts.onSubmit?.(text);
    if (opts.thanks === false) return;
    const { toast } = await import("../../overlays/toast/index.ts");
    toast(opts.thanks ?? t`Thanks for your feedback!`, { kind: "success" });
  };
  return lazyMount(api, opts.corner ?? "bottom-end", 10, async () => {
    const { Button } = await import("../../actions/button/index.ts");
    return () => h(Button, { size: "sm", class: "m-layout-feedback", onClick: () => void open().catch(async () => {
      const { toast } = await import("../../overlays/toast/index.ts");
      toast(t`Your feedback could not be sent.`, { kind: "danger" });
    }) }, () => opts.label ?? t`Feedback`);
  });
});

/** Development aid: Alt+Shift+L outlines the regions and lists the running features. */
export const devOverlayFeature = defineLayoutFeature("devOverlay", () => (api) => {
  const root = globalThis.document?.documentElement;
  if (!root) return;
  const panel = h("div", { class: "m-layout-dev", role: "note", "aria-label": () => t`Layout regions`, hidden: true }) as HTMLElement;
  const closePanel = openLayer("fx", panel);
  const draw = (): void => {
    const regions = (["top", "header", "nav", "main", "aside", "footer"] as const).filter((r) => api.region(r));
    panel.textContent = `Layout · ${t`Regions`}: ${regions.join(", ")} · ${t`Features`}: ${api.features().join(", ")}`;
  };
  const toggle = (e: KeyboardEvent): void => {
    if (!(e.altKey && e.shiftKey && e.key.toLowerCase() === "l")) return;
    const on = !root.hasAttribute("data-m-layout-debug");
    root.toggleAttribute("data-m-layout-debug", on);
    panel.hidden = !on;
    if (on) draw();
  };
  const off = listen(globalThis, "keydown", toggle);
  return () => { off(); root.removeAttribute("data-m-layout-debug"); closePanel(); };
});

/** The default Layout: back-to-top and route focus on. `features={{ scrollToTop: false }}` turns one off. */
export const Layout = defineLayout({ features: { scrollToTop: true, routeFocus: true } });
