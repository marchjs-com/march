// March router (TypeScript): History API (or hash) routing with lazy pages, nested layouts, guards, redirects,
// preloading, leave confirmation, title/meta, live `params`/`query` signals and scroll restoration.
// File based: `march gen routes` turns `pages/users/[id].jsx` (+ `_layout.jsx` files) into a route table and a
// `pages.d.ts` that registers the paths so `navigate()` / `<Link href>` reject unknown routes at compile time.
//
//   createRouter({ routes, redirects: { "/old": "/new" } });  render(() => <Router />, app)
//   navigate("/users/42")   params().id   query().tab   setQuery({ tab: "x" })   beforeLeave(() => !dirty() || confirm…)
//
// Outlets: layouts are mounted once and stay alive while the route changes below them; only the deepest level that
// differs is rebuilt (a layout renders <Outlet /> — or props.children — where the next level goes). Every level has its
// own error boundary (message + retry) and busy state, so the shell stays interactive while a page loads.
//   <Outlet name="aside" />          a named outlet, routed by the URL (?~aside=/users/7) — openOutlet("aside", "/users/7")
//   navigate("/photos/3", { modal: true }) / <Link modal>   the page opens over the current one (<Outlet name="modal">);
//                                    back closes it; a direct visit or a reload shows it as a full page
import { provideLink, provideQuery } from "../dom/link.ts";
import "./router.css";
import { signal, computed, untrack, batch, onCleanup, read, getOwner, context, provide, useContext, effect, createRoot } from "../core/reactive.ts";
import { t } from "../core/i18n.ts";
import { h, lazyChildren } from "../dom/h.ts";
import { Try } from "../dom/flow.ts";
import { lazy } from "../dom/lazy.ts";
import { preloadChunks, loaderKey, saveData, whenIdle, runLoad, prefetchCommon } from "../dom/preload.ts";
import { onVisible } from "../core/util.ts";
import { appBase } from "../base/index.ts";
import type { MemoryHistory } from "./memory.ts";

// ------------------------------------------------------------------ types
export type Component = (props: Record<string, unknown>) => unknown;
type Loader = () => Promise<unknown>;
export interface PageModule { default?: Component; component?: Component; guard?: Guard; title?: string | ((to: RouteTarget) => string); meta?: Record<string, unknown>; head?: unknown }
export interface RouteTarget { path: string; params: Record<string, string>; query: Record<string, string>; meta: Record<string, unknown>; route: CompiledRoute }
export type GuardResult = boolean | string | void | undefined;
export type Guard = (to: RouteTarget) => GuardResult | Promise<GuardResult>;
export interface RouteDef { path: string; component?: Component; load?: Loader; layouts?: Loader[]; meta?: Record<string, unknown>; title?: string; preload?: boolean;
  /** Head tags of this route (march/seo: title, description, og, jsonLd…); a page module's `head` export wins. */ head?: unknown;
  /** Shown at once (after 100 ms) while this page loads; else the Router's `skeleton`, else its `loading`. */ skeleton?: unknown;
  /** Keep the page when only its params change (/api/core/batch → /api/core/computed): it reads them with params()
   *  and keeps its own state (search text, scroll, open panels). Default: a new page per params. */ keep?: boolean }
export type RouteTable = Record<string, Loader | Omit<RouteDef, "path">>;
export interface CompiledRoute extends RouteDef { pattern: string; keys: string[]; re: RegExp; score: number }
export interface Match { route: CompiledRoute; params: Record<string, string>; path: string; meta: Record<string, unknown> }
export interface RouterOptions {
  routes: RouteTable | RouteDef[];
  /**
   * "history" (default): normal addresses (/app/users/7). Where the page cannot change its address (file://, a sandboxed
   * iframe) the router falls back to hash addresses (#/users/7) on its own, with the same routes. "hash": always #/….
   */
  mode?: "history" | "hash";
  /** An address of the router's own instead of the page's: `memoryHistory()` (march/router). @tr Sayfanınki yerine yönlendiricinin kendi adresi: `memoryHistory()` (march/router). */
  history?: MemoryHistory;
  /**
   * The base path every route lives under (default "auto": a <base href>, else the base `march build` wrote into
   * index.html, else the folder of the entry script — see appBase() in march). Or a path: "/app".
   */
  base?: string;
  guard?: Guard;
  redirects?: Record<string, string>;
  notFound?: unknown;
  scroll?: boolean;
  title?: (to: RouteTarget) => string | null | undefined;
  /**
   * Speculative downloads (default "idle"): once the first page is shown and the browser is idle, the chunks of the
   * routes linked from the page are fetched with <link rel="modulepreload"> (not executed). Off with "none", and
   * always off when the user saves data or is on a 2G-class connection.
   */
  prefetch?: "idle" | "none";
  /** Route tables of named outlets: `outlets: { aside: { "/users/:id": () => import("./user-card.tsx") } }`. */
  outlets?: Record<string, RouteTable | RouteDef[]>;
  /**
   * The language in the address (history mode): `lang: { codes: ["tr", "en", "ar"], get: locale, set: setLocale }`.
   * Every address starts with the active language's code (/en/users/7) and is shareable in it; the routes, path() and
   * links do not see the code. An address with another code switches the language (`set`), one without a code gets the
   * active one (in place, no history entry), and a language switch rewrites the address in place.
   */
  lang?: RouteLang;
}
/** The language in the address: the codes that may start it, the active language and how to switch it. */
export interface RouteLang { codes: readonly string[]; get: () => string; set: (code: string) => void }

/** Augmented by the generated pages.d.ts: `declare module "march/router" { interface Register { routes: "/" | "/users/:id" } }`. */
// eslint-disable-next-line @typescript-eslint/no-empty-interface
export interface Register {}
type Seg<S extends string> = S extends `:${string}?` ? string : S extends `:${string}` ? string : S extends `*${string}` ? string : S;
type ToHref<P extends string> = P extends `${infer A}/${infer B}` ? `${Seg<A>}/${ToHref<B>}` : Seg<P>;
type Routes = Register extends { routes: infer R extends string } ? R : string;
/** A same-origin path accepted by navigate()/Link: a registered route (params filled), optionally with ?query or #hash. */
export type Href = string extends Routes ? string : ToHref<Routes> | `${ToHref<Routes>}?${string}` | `${ToHref<Routes>}#${string}`;
/** Params of a registered route pattern. */
type ParamNames<P extends string> = P extends `${string}:${infer N}/${infer R}` ? Clean<N> | ParamNames<`/${R}`> : P extends `${string}:${infer N}` ? Clean<N> : P extends `${string}*${infer N}` ? N : never;
export type ParamsOf<P extends string> = { [K in ParamNames<P>]: string };
type Clean<N extends string> = N extends `${infer X}?` ? X : N;

interface Sig<T> { (): T; peek(): T; set(v: T): T }
const sig = <T>(v: T, name?: string): Sig<T> => signal(v, name ? { name } : undefined) as unknown as Sig<T>;

/** One level of the outlet tree: a layout or the page. The key decides whether it is kept (same key) or rebuilt. */
interface Level { key: string; comp: Component; to?: RouteTarget; page?: boolean }
interface View { to?: RouteTarget; levels: Level[]; error?: unknown }
/** What a named outlet (or the modal outlet) shows. */
export interface Slot { key: string; comp: Component; to: RouteTarget }
export interface RouterState { loading?: Renderable; skeleton?: Renderable; routes: CompiledRoute[]; mode: "history" | "hash"; base: string; /** The base without the language (lang option). */ root?: string; /** The language in the address (lang option). */ lang?: string; h?: MemoryHistory | null; fallback?: boolean; onPop?: () => void; opts: RouterOptions; cache: Map<string, Promise<PageModule | null>>; seq: number; view: Sig<View | null>; redirects: CompiledRoute[]; outlets: Map<string, CompiledRoute[]>; dispose: () => void }

const S = {
  router: null as RouterState | null,
  path: sig("/", "router.path"),
  search: sig("", "router.search"),
  hash: sig(""),
  match: sig<Match | null>(null, "router.match"),
  pending: sig(false),
  /** Depth of the outlet that is loading new content (-1: none). */
  pendingDepth: sig(-1),
  /** A navigation has been loading for 150 ms: the progress bar and the clicked link's spinner show. */
  slow: sig(false),
  /** Aborted when a newer navigation starts (navigationSignal()). */
  ctl: null as AbortController | null,
  /** Named outlets ("modal" included): name → what it shows. */
  slots: new Map<string, Sig<Slot | null>>(),
  /** The path the modal outlet shows (from history state), or null. */
  modalTo: sig<string | null>(null),
};
const slot = (name: string): Sig<Slot | null> => { let x = S.slots.get(name); if (!x) S.slots.set(name, (x = sig<Slot | null>(null))); return x; };
/** A stable id per layout loader / component (the level key of a layout). */
const ids = new WeakMap<object, string>();
let nextId = 0;
const idOf = (o: object): string => { let v = ids.get(o); if (!v) ids.set(o, (v = String(++nextId))); return v; };
const pageKey = (route: CompiledRoute, prm: Record<string, string>): string => (route.keep ? `page:${route.pattern}` : `page:${route.pattern}:${JSON.stringify(prm)}`);
const NO_ROUTER = "March: call createRouter() first";
const leaveGuards = new Set<() => boolean | Promise<boolean>>();

let navWrapper: ((apply: () => void, o: { pop: boolean }) => void | Promise<void>) | null = null;
let headHandler: ((to: RouteTarget | null, head: unknown, title: string | undefined) => void) | null = null;
/**
 * Register the one function the router calls after each navigation with `(to, head, title)`: the route, its `head`
 * definition and its title (`to` is null on "not found"). march/seo installs it (`installSeo()`); null removes it.
 */
export function setHeadHandler(fn: typeof headHandler): void { headHandler = fn; }
/**
 * Hand the page swap to your function as `apply(), { pop }`: call `apply()` when the new page should appear (after an
 * animation, inside a View Transition). march/motion installs it (`pageTransitions()`); null removes it.
 */
export function setNavigationWrapper(fn: typeof navWrapper): void { navWrapper = fn; }

/** Current path (reactive). */
export const path = (): string => S.path();
/** The address's #part, with the "#" ("" without one; reactive). In hash mode the route itself is not it. */
export const hash = (): string => S.hash();
/** Route params of the current match (reactive). */
export const params = (): Record<string, string> => S.match()?.params ?? {};
/** Query string as an object (reactive). Repeated keys become arrays. */
export const query = computed(() => {
  const out: Record<string, string | string[]> = {};
  for (const [k, v] of new URLSearchParams(S.search())) { const cur = out[k]; out[k] = cur === undefined ? v : ([] as string[]).concat(cur, v); }
  return out;
}) as unknown as () => Record<string, string | string[]>;

/** Compile "/users/:id/*rest" to a matcher. */
export function compilePath(pattern: string): { pattern: string; keys: string[]; re: RegExp; score: number } {
  const keys: string[] = [];
  const src = pattern.replace(/\/+$/, "") || "/";
  const re = src === "/" ? "^/?$" : `^${src.split("/").map((seg) => {
    if (!seg) return "";
    if (seg.startsWith(":")) { const opt = seg.endsWith("?"); keys.push(seg.slice(1).replace(/\?$/, "")); return opt ? "(?:/([^/]+))?" : "/([^/]+)"; }
    if (seg.startsWith("*")) { keys.push(seg.slice(1) || "rest"); return "(?:/(.*))?"; }
    return `/${seg.replace(/[.+?^${}()|[\]\\]/g, "\\$&")}`;
  }).join("")}/?$`;
  const score = src.split("/").reduce((s, seg) => s + (seg.startsWith("*") ? 1 : seg.startsWith(":") ? 2 : seg ? 3 : 0), 0);
  return { pattern, keys, re: new RegExp(re), score };
}

/** Find the route that matches a path and its params (best score first). */
export function matchRoute(routes: CompiledRoute[], p: string): { route: CompiledRoute; params: Record<string, string>; path: string } | null {
  // a wildcard that matched nothing ("/motion/*" on "/motion") is only a fallback: a route naming the path wins
  let fallback: { route: CompiledRoute; params: Record<string, string>; path: string } | null = null;
  for (const r of routes) {
    const m = r.re.exec(p);
    if (!m) continue;
    const params: Record<string, string> = {};
    let emptyWild = false;
    r.keys.forEach((k, i) => { const v = m[i + 1]; if (v !== undefined) params[k] = decodeURIComponent(v); });
    if (r.pattern.includes("*")) { const last = m[r.keys.length]; emptyWild = last === undefined || last === ""; }
    if (!emptyWild) return { route: r, params, path: p };
    fallback ??= { route: r, params, path: p };
  }
  return fallback;
}
/** Fill ":param" placeholders: fillPath("/users/:id", { id: 7 }) → "/users/7". */
export function fillPath(pattern: string, values: Record<string, string | number>): string {
  return pattern.replace(/[:*](\w+)\??/g, (_m, k: string) => encodeURIComponent(String(values[k] ?? "")).replace(/%2F/g, "/")).replace(/\/+$/, "") || "/";
}

const compile = (r: RouteDef): CompiledRoute => ({ ...r, ...compilePath(r.path) });
/** A route table (path → loader or definition, or a list) compiled, best score first. */
const table = (t: RouteTable | RouteDef[]): CompiledRoute[] => (Array.isArray(t) ? t : Object.entries(t).map(([p, v]) => (typeof v === "function" ? { path: p, load: v } : { ...v, path: p }))).map(compile).sort((a, b) => b.score - a.score);
/** The route matching a link's path (its query and hash dropped). */
const matchTo = (r: RouterState, to: string): ReturnType<typeof matchRoute> => matchRoute(r.routes, String(to).split(/[?#]/)[0] ?? "/");

// the address: the page's, or the router's own (history: memoryHistory())
const hist = (): History | MemoryHistory => S.router?.h ?? globalThis.history;
const loc = (): { pathname: string; search: string; hash: string; href: string } => S.router?.h?.location ?? globalThis.location;

/** Starts the app router: reads the address, loads the matching page and keeps path(), params() and query() live. Render the pages with <Router />. Takes the route table, mode, base, guard, redirects and outlets. */
export function createRouter(opts: RouterOptions): { navigate: typeof navigate; back: typeof back; routes: CompiledRoute[]; dispose: () => void } {
  // Object form: a function value is a LOADER (`() => import("./page.jsx")`); use { component } for a direct component.
  // one router per page: a second createRouter() (HMR, tests) replaces the first and drops its listeners
  S.router?.dispose();
  const routes = table(opts.routes);
  const redirects = Object.entries(opts.redirects ?? {}).map(([from, to]) => compile({ path: from, meta: { to } }));
  // an address of its own (memoryHistory): hash-style routes on it, no base, nothing of the page's touched
  const h = opts.history ?? null;
  const base = h ? "" : resolveBase(opts.base);
  // history mode where the address cannot change (file://, a sandboxed iframe): hash addresses, same routes
  const fallback = !h && (opts.mode ?? "history") === "history" && !historyUsable();
  const mode = h || fallback ? "hash" : opts.mode ?? "history";
  const outlets = new Map(Object.entries(opts.outlets ?? {}).map(([name, tbl]) => [name, table(tbl)]));
  const r: RouterState = { routes, mode, base, fallback, opts, cache: new Map(), seq: 0, view: sig<View | null>(null), redirects, outlets, dispose: () => {}, h };
  S.router = r;
  if (mode === "history") restoreAddress(base);
  // the language in the address: the base is the root plus the code, so every address written (navigate, links) carries it
  let stopLang = (): void => {};
  if (opts.lang && mode === "history") {
    const L = opts.lang;
    r.root = base;
    r.lang = untrack(L.get);
    Object.defineProperty(r, "base", { configurable: true, enumerable: true, get: () => (r.mode === "history" ? `${base}/${r.lang}` : base) });
    langFromAddress(r);
    // a switch elsewhere (a language picker): the same page's address in the new language, in place
    stopLang = createRoot((dispose) => {
      effect(() => {
        const code = L.get();
        if (code === r.lang || !L.codes.includes(code)) return;
        r.lang = code;
        const l = globalThis.location;
        untrack(() => hist().replaceState(hist().state, "", `${r.base}${S.path()}${l.search}${l.hash}`));
        hrefMemo.clear();
      });
      return dispose;
    });
  }
  const onPop = (): void => { void sync({ pop: true }); };
  const onUnload = (e: BeforeUnloadEvent): void => { if ([...leaveGuards].some((g) => g() === false)) { e.preventDefault(); e.returnValue = ""; } };
  if (h) h.onPop = onPop;
  else {
    globalThis.addEventListener?.("popstate", onPop);
    globalThis.addEventListener?.("beforeunload", onUnload);
    if (mode === "hash") globalThis.addEventListener?.("hashchange", onPop);
  }
  r.onPop = onPop;
  r.dispose = () => { stopLang(); globalThis.removeEventListener?.("popstate", onPop); globalThis.removeEventListener?.("hashchange", onPop); globalThis.removeEventListener?.("beforeunload", onUnload); };
  if (!h && globalThis.history && "scrollRestoration" in globalThis.history && opts.scroll !== false) globalThis.history.scrollRestoration = "manual";
  void sync({ initial: true });
  return { navigate, back, routes, dispose: r.dispose };
}

/** "auto" (or nothing) → the app's base path; "/app/" → "/app"; "./" (relative) counts as "auto". */
function resolveBase(b: string | undefined): string {
  return b && b[0] !== "." && b !== "auto" ? `/${b}`.replace(/^\/+/, "/").replace(/\/+$/, "") : appBase();
}

/** Can this page change its address with pushState? Not from files, opaque origins (sandboxed iframes) or about:/data:. */
function historyUsable(): boolean {
  const l = globalThis.location, h = globalThis.history;
  try { return /^https?:$/.test(l.protocol) && l.origin !== "null" && (h.replaceState(h.state, "", l.href), true); } catch { return false; }
}

/** The route part of a path under the base: "/app/users/7/" → "/users/7" (a host's directory slash is not part of the
 * route), "/app/index.html" → "/". */
function stripBase(p: string, base: string): string {
  return (`${p}/`.startsWith(`${base}/`) ? p.slice(base.length) : p).replace(/(\/index\.html?)?\/*$/, "") || "/";
}

/**
 * History mode, first thing: an address another host or an older version produced becomes the normal one, without a
 * history entry: ?m-path=/x (written by the 404.html fallback of a static host) and #/x (old hash links).
 */
function restoreAddress(base: string): void {
  const l = globalThis.location;
  const to = /^#\//.test(l.hash) ? l.hash.slice(1) : new URLSearchParams(l.search).get("m-path");
  if (to?.[0] === "/" && to[1] !== "/") globalThis.history.replaceState(globalThis.history.state, "", base + to);
}

/**
 * The lang option: the code that starts the address is the language (another one switches it); an address without a
 * code (an old link, a history entry from before) gets the active one, in place.
 */
function langFromAddress(r: RouterState): void {
  const L = r.opts.lang, l = globalThis.location;
  if (!L || r.root === undefined || r.mode !== "history" || !l) return;
  const rest = stripBase(l.pathname, r.root), code = rest.split("/")[1] ?? "";
  if (L.codes.includes(code)) {
    if (code !== r.lang) { r.lang = code; if (untrack(L.get) !== code) L.set(code); }
    return;
  }
  hist().replaceState(hist().state, "", `${r.root}/${r.lang}${rest === "/" ? "" : rest}${l.search}${l.hash}`);
}

function currentLocation(): { p: string; search: string; hash: string } {
  const l = loc();
  const r = S.router;
  if (!l) return { p: "/", search: "", hash: "" };
  if (r && r.root !== undefined) langFromAddress(r);
  if (r?.mode === "hash") {
    // the fallback reads the path too: a prerendered sub-page opened from files (dist/motion/index.html) is /motion
    if (r.fallback && !/^#\//.test(l.hash)) return { p: stripBase(l.pathname, r.base), search: l.search, hash: l.hash };
    const u = new URL(l.hash.slice(1) || "/", "http://x");
    return { p: u.pathname, search: u.search, hash: "" };
  }
  return { p: stripBase(l.pathname, r?.base ?? ""), search: l.search, hash: l.hash };
}

// a fragment, another scheme (mailto:, https:) or another host: not a route (hrefOf writes it as given, Link lets the browser follow it)
const OUTSIDE = /^(#|[a-z][a-z\d+.-]*:|\/\/)/i;
/**
 * The href of a route as it goes into the page: in history mode relative to the current address ("../flow"), so the
 * link is right under any base, also opened in a new tab; in hash mode "#/flow".
 */
export function hrefOf(to: string): string {
  // a fragment ("#top"), another scheme (mailto:, https:) or another host is not a route: written as given
  if (OUTSIDE.test(to)) return to;
  const r = S.router;
  if (r?.mode !== "history") return `#${to}`;
  // every link re-reads its href on a route change: the answer depends only on the current folder and the target, so
  // it is kept until the folder changes (a menu of 100 links, navigating between pages of one folder: no work)
  const cur = globalThis.location.pathname, dir = cur.slice(0, cur.lastIndexOf("/") + 1);
  if (dir !== hrefDir || r !== hrefRouter) { hrefDir = dir; hrefRouter = r; hrefMemo.clear(); }
  let out = hrefMemo.get(to);
  if (out !== undefined) return out;
  const [, p = "", rest] = /^([^?#]*)(.*)$/.exec(r.base + to)!;
  // folders of the current address ("/app/motion/svg" → app, motion) against the target's segments
  const from = dir.split("/").slice(1, -1), dest = p.split("/").slice(1);
  let i = 0;
  while (i < from.length && i < dest.length - 1 && from[i] === dest[i]) i++;
  hrefMemo.set(to, (out = ("../".repeat(from.length - i) + dest.slice(i).join("/") || "./") + rest));
  return out;
}
let hrefDir = "", hrefRouter: RouterState | null = null;
const hrefMemo = new Map<string, string>();

let lastUrl = "";
/** The URL state (path, query, hash) in one batch. */
const setLoc = (p: string, search: string, hash: string): void => batch(() => { S.path.set(p); S.search.set(search); S.hash.set(hash); });
async function sync({ pop = false, initial = false }: { pop?: boolean; initial?: boolean } = {}): Promise<void> {
  const r = S.router;
  if (!r) return;
  let { p, search, hash } = currentLocation();
  // modal route: the URL is the modal's, the page behind stays the one it was opened from (history state mBg)
  const st = hist()?.state as { mModal?: boolean; mBg?: string } | null;
  let modalTo: string | null = null;
  if (st?.mModal && st.mBg) {
    // a direct visit / reload of a modal URL shows the page in full (and forgets the modal state)
    if (initial) hist().replaceState({ ...st, mModal: undefined, mBg: undefined }, "");
    else { modalTo = `${p}${search}`; const u = new URL(st.mBg, "http://x"); p = u.pathname; search = u.search; }
  }
  S.modalTo.set(modalTo);
  // leave confirmation on back/forward: restore the URL when a guard says no
  if (pop && leaveGuards.size && !(await allowLeave())) { if (lastUrl) hist().pushState(hist().state, "", lastUrl); return; }
  const redirect = matchRoute(r.redirects, p);
  if (redirect) { const to = String(redirect.route.meta?.["to"] ?? "/"); await navigate(fillPath(to, redirect.params) as Href, { replace: true }); return; }
  const m = matchRoute(r.routes, p);
  const cur = S.match.peek();
  const view = r.view.peek();
  if (!initial && m && cur && view?.levels.length && !view.error && cur.route === m.route && JSON.stringify(cur.params) === JSON.stringify(m.params)) {
    setLoc(p, search, hash);
    lastUrl = loc()?.href ?? "";
    return;
  }
  const seq = ++r.seq;
  S.ctl?.abort();
  S.ctl = new AbortController();
  const prev = [S.path.peek(), S.search.peek(), S.hash.peek()] as const;
  // the first level that will change: everything above it stays mounted (and interactive) while this one loads
  const nextKeys = m ? [...(m.route.layouts ?? []).map((l) => `layout:${idOf(l)}`), pageKey(m.route, m.params)] : ["notfound"];
  const curLevels = view?.levels ?? [];
  let depth = 0;
  while (depth < nextKeys.length && curLevels[depth]?.key === nextKeys[depth]) depth++;
  batch(() => {
    S.pending.set(true); S.pendingDepth.set(Math.min(depth, Math.max(curLevels.length - 1, 0)));
    // instant: the URL state (active links, breadcrumb) changes on the click; if the page is not here in 100 ms its
    // skeleton replaces the changing level (the layouts above stay); after 150 ms the progress bar shows
    if (view) setLoc(p, search, hash);
  });
  const later = (ms: number, fn: () => void): void => { setTimeout(() => { if (seq === r.seq && S.pending.peek()) fn(); }, ms); };
  if (view && m) {
    later(100, () => r.view.set({ ...view, levels: [...curLevels.slice(0, depth), { key: "loading", comp: () => read(m.route.skeleton ?? r.skeleton ?? r.loading), page: true }] }));
    later(150, () => S.slow.set(true));
  }
  try {
    let page: View | null = null, mod: PageModule | null = null;
    const layoutLevels = (mods: (PageModule | null)[], to: RouteTarget): Level[] => (m?.route.layouts ?? []).map((l, i) => ({ key: `layout:${idOf(l)}`, comp: mods[i]?.default ?? mods[i]?.component ?? passThrough, to }));
    let meta: Record<string, unknown> = {};
    if (m) {
      // page and layouts in parallel (each preloads all of its chunks at once: no import waterfall)
      const pageP = loadRoute(m.route);
      const layoutsP = Promise.all((m.route.layouts ?? []).map((l) => loadModule(l)));
      // first paint: the layouts (the app shell) show as soon as they are here, with a loading placeholder for the page
      if (!view && m.route.layouts?.length) void layoutsP.then((mods) => {
        if (seq !== r.seq || r.view.peek()) return;
        const to0: RouteTarget = { path: p, params: m.params, query: Object.fromEntries(new URLSearchParams(search)), meta: { ...(m.route.meta ?? {}) }, route: m.route };
        r.view.set({ to: to0, levels: [...layoutLevels(mods, to0), { key: "loading", comp: () => (r.loading !== undefined ? read(r.loading) : null), page: true }] });
      }, () => undefined);
      const [pageMod, layouts] = await Promise.all([pageP, layoutsP]);
      mod = pageMod ?? null;
      if (seq !== r.seq) return;
      meta = { ...(m.route.meta ?? {}), ...(mod?.meta ?? {}) };
      const to: RouteTarget = { path: p, params: m.params, query: Object.fromEntries(new URLSearchParams(search)), meta, route: m.route };
      for (const g of [r.opts.guard, ...layouts.map((l) => l?.guard), mod?.guard]) {
        if (typeof g !== "function") continue;
        const res = await g(to);
        if (seq !== r.seq) return;
        if (res === false) { if (!initial && !pop) { batch(() => { S.pending.set(false); S.pendingDepth.set(-1); setLoc(...prev); r.view.set(view); }); return; } page = { to, levels: [...layoutLevels(layouts, to), { key: "forbidden", comp: forbiddenComp, page: true, to }] }; break; }
        if (typeof res === "string" && res !== p) { await navigate(res as Href, { replace: true }); return; }
      }
      const comp = mod?.default ?? mod?.component ?? m.route.component;
      page ??= { to, levels: [...layoutLevels(layouts, to), { key: pageKey(m.route, m.params), comp: comp ?? (() => null), page: true, to }] };
      const title = r.opts.title?.(to) ?? (typeof mod?.title === "function" ? mod.title(to) : mod?.title) ?? m.route.title;
      // an address of its own: the page's title and head are not this router's
      if (!r.h) setMeta({ ...(title ? { title } : {}), ...(typeof meta["description"] === "string" ? { description: meta["description"] } : {}) });
      if (!r.h) headHandler?.(to, mod?.head ?? m.route.head, title ?? undefined);
    } else if (!r.h) headHandler?.(null, null, undefined);
    const apply = (): void => batch(() => {
      setLoc(p, search, hash);
      S.match.set(m ? { route: m.route, params: m.params, path: p, meta } : null);
      r.view.set(page ?? { levels: [{ key: "notfound", comp: notFoundComp, page: true }] });
      S.pendingDepth.set(-1);
    });
    vtDepth = depth;
    // a kept page (keep: true, only its params changed) is not swapped: no page transition, the scroll stays
    const kept = m != null && depth >= nextKeys.length;
    if (navWrapper && !initial && !kept) await navWrapper(apply, { pop }); else apply();
    lastUrl = loc()?.href ?? "";
    if (r.opts.scroll !== false && !kept) restoreScroll(pop);
    // after the first page: the routes linked from it, and the shared "common" chunk most pages import (march build)
    if (initial && r.opts.prefetch !== "none") whenIdle(() => { void import("./extras.ts").then((m) => m.prefetchLinks()); prefetchCommon(); }, 3000);
  } catch (e) {
    // the error shows at the level that failed; the layouts above it stay
    if (seq === r.seq) batch(() => { r.view.set({ error: e, levels: [...curLevels.slice(0, depth), { key: `error:${seq}`, comp: () => routeError(e, () => { void sync({ initial: true }); }), page: true }] }); S.pendingDepth.set(-1); });
  } finally {
    if (seq === r.seq) batch(() => { S.pending.set(false); S.slow.set(false); });
  }
}

/** The depth whose content the last navigation replaced (page transitions name only that outlet). */
let vtDepth = 0;
const passThrough: Component = (p) => p["children"];
const notFoundComp: Component = () => untrack(() => call(S.router?.opts.notFound ?? (() => h("p", { class: "m-empty" }, () => t`Not found`))));
const forbiddenComp: Component = () => h("p", { class: "m-empty", role: "alert" }, () => t`Not allowed`);
/**
 * The default error view of a page that failed to load or threw: an alert with the message and a "Try again" button that
 * calls `retry`. The router shows it itself; call it in your own error boundary to keep the same look.
 */
export function routeError(e: unknown, retry: () => void): Element {
  return h("div", { class: "m-error m-route-error", role: "alert" },
    h("p", {}, () => t`This page could not be loaded.`), h("p", { class: "m-muted" }, String((e as { message?: unknown } | null)?.message ?? e)),
    h("button", { type: "button", class: "m-btn m-btn-secondary m-btn-sm", onClick: retry }, () => t`Try again`));
}

const moduleCache = new Map<Loader, Promise<PageModule | null>>();
function loadModule(l: Loader): Promise<PageModule | null> {
  let p = moduleCache.get(l);
  if (!p) {
    p = runLoad(l, { kind: "route", key: "" }).then((m) => (typeof m === "function" ? { default: m as Component } : (m as PageModule)));
    p.catch(() => moduleCache.delete(l));
    moduleCache.set(l, p);
  }
  return p;
}
function loadRoute(rt: CompiledRoute): Promise<PageModule | null> {
  if (rt.component) return Promise.resolve({ default: rt.component });
  return rt.load ? loadModule(rt.load) : Promise.resolve(null);
}

/**
 * Fetch (but do not run) every chunk a route needs, via the build manifest: one round of <link rel="modulepreload">.
 * Without a manifest (dev server, tests) it falls back to preload(). Skipped when the user saves data.
 */
export function prefetch(to: string): void {
  const r = S.router;
  if (!r || saveData()) return;
  const m = matchTo(r, to);
  if (!m || m.route.component) return;
  const loaders = [m.route.load, ...(m.route.layouts ?? [])].filter((l): l is Loader => !!l);
  const known = loaders.map((l) => preloadChunks(loaderKey(l)));
  if (known.some((k) => !k)) void preload(to);
}

/** Load a route's page (and layouts) ahead of time, e.g. on hover. */
export function preload(to: string): Promise<void> {
  const r = S.router;
  if (!r) return Promise.resolve();
  const m = matchTo(r, to);
  if (!m) return Promise.resolve();
  return Promise.all([loadRoute(m.route), ...(m.route.layouts ?? []).map(loadModule)]).then(() => undefined, () => undefined);
}

// ------------------------------------------------------------------ title and meta
/**
 * Set `document.title` (a non-empty string only) and the `<meta name="description">` tag (created when missing) with
 * DOM calls. A one-shot write, not reactive. For Open Graph, canonical and JSON-LD use march/seo.
 */
export function setMeta({ title, description }: { title?: string; description?: string }): void {
  const doc = globalThis.document;
  if (!doc) return;
  if (title) doc.title = title;
  if (description != null) {
    let m = doc.head?.querySelector('meta[name="description"]');
    if (!m && doc.head) { m = doc.createElement("meta"); m.setAttribute("name", "description"); doc.head.appendChild(m); }
    m?.setAttribute("content", description);
  }
}

// ------------------------------------------------------------------ leave confirmation
async function allowLeave(): Promise<boolean> {
  for (const g of [...leaveGuards]) if ((await g()) === false) return false;
  return true;
}

// ------------------------------------------------------------------ scroll
const SCROLL_KEY = "m.scroll";
function scrollStore(): Record<string, [number, number]> { try { return JSON.parse(globalThis.sessionStorage?.getItem(SCROLL_KEY) ?? "{}") as Record<string, [number, number]>; } catch { return {}; } }
function saveScroll(): void {
  if (S.router?.h) return;
  try {
    const k = (globalThis.history?.state as { mKey?: string } | null)?.mKey;
    if (!k) return;
    const s = scrollStore();
    s[k] = [globalThis.scrollX ?? 0, globalThis.scrollY ?? 0];
    globalThis.sessionStorage?.setItem(SCROLL_KEY, JSON.stringify(s));
  } catch { /* storage blocked */ }
}
function restoreScroll(pop: boolean): void {
  if (S.router?.h) return;
  const k = (globalThis.history?.state as { mKey?: string } | null)?.mKey;
  const pos = pop && k ? scrollStore()[k] : undefined;
  const go = (): void => globalThis.scrollTo?.(pos?.[0] ?? 0, pos?.[1] ?? 0);
  if (globalThis.requestAnimationFrame) globalThis.requestAnimationFrame(go); else go();
}

// ------------------------------------------------------------------ navigation
/** Go to a path (same origin only). Leave guards may cancel. */
export async function navigate(to: Href, { replace = false, state = null, force = false, modal = false }: { replace?: boolean; state?: Record<string, unknown> | null; force?: boolean; modal?: boolean } = {}): Promise<void> {
  const r = S.router;
  if (!r) throw new Error(NO_ROUTER);
  const s = String(to);
  if (/^[a-z][a-z0-9+.-]*:/i.test(s) || s.startsWith("//")) throw new Error("March: navigate(): same-origin paths only");
  const samePage = s.split(/[?#]/)[0] === untrack(() => S.path());
  if (!force && !samePage && leaveGuards.size && !(await allowLeave())) return;
  saveScroll();
  // a modal keeps the page it was opened from (or that page's own background, when one modal opens another)
  const curState = hist()?.state as { mModal?: boolean; mBg?: string } | null;
  const bg = curState?.mModal && curState.mBg ? curState.mBg : `${untrack(() => S.path())}${untrack(() => S.search())}`;
  const st = { ...(state ?? {}), mKey: Math.random().toString(36).slice(2), ...(modal ? { mModal: true, mBg: bg } : {}) };
  const write = (): void => hist()[replace ? "replaceState" : "pushState"](st, "", r.mode === "hash" ? `#${s}` : r.base + s);
  // a sandbox that refuses only the first real change of address: hash addresses from now on, same routes (a refusal
  // in hash mode throws again)
  try { write(); } catch { r.mode = "hash"; r.fallback = true; globalThis.addEventListener("hashchange", r.onPop!); write(); }
  return sync();
}
/** Go back one entry in history. */
export const back = (): void => hist().back();

/** Close the modal route: back in history when the modal was pushed, else go to the page behind it. */
export function closeModal(): void {
  const st = hist()?.state as { mModal?: boolean; mBg?: string } | null;
  if (st?.mModal) hist().back(); else if (st?.mBg) void navigate(st.mBg as Href, { replace: true });
}
/** Show a path in a named outlet (it becomes part of the URL: ?~name=/path). null closes it. */
export function openOutlet(name: string, to: string | null, { replace = false }: { replace?: boolean } = {}): Promise<void> {
  return setQuery({ [`~${name}`]: to }, { replace });
}

/**
 * Merge values into the current query string without leaving the page: null, undefined, "" or [] removes a key, an array
 * repeats it. Replaces the history entry unless `replace: false`; the #hash is dropped.
 */
export function setQuery(values: Record<string, unknown>, { replace = true }: { replace?: boolean } = {}): Promise<void> {
  const sp = new URLSearchParams(untrack(() => S.search()));
  for (const [k, v] of Object.entries(values)) {
    sp.delete(k);
    if (v == null || v === "" || (Array.isArray(v) && !v.length)) continue;
    for (const x of ([] as unknown[]).concat(v)) sp.append(k, String(x));
  }
  const qs = sp.toString();
  return navigate(`${untrack(() => S.path())}${qs ? `?${qs}` : ""}` as Href, { replace, force: true });
}

// ------------------------------------------------------------------ components
type Renderable = unknown;
const call = (c: unknown): unknown => (typeof c === "function" ? (c as () => unknown)() : c);

interface OutletCtx { depth: number; take?: (() => Element) | undefined; wrap?: ((page: () => unknown, to: RouteTarget) => unknown) | undefined; notFound?: Renderable | undefined; forbidden?: Renderable | undefined }
const OutletContext = context<OutletCtx | null>(null);

/** One level of the tree: rebuilt only when its key changes; its own error boundary and busy state. */
function level(r: RouterState, ctx: OutletCtx, loading?: Renderable): Element {
  const { depth } = ctx;
  const key = computed(() => r.view()?.levels[depth]?.key ?? null);
  return h("div", {
    class: "m-outlet", "data-depth": String(depth), "aria-busy": () => (S.pendingDepth() === depth && S.pending() ? "true" : null),
  }, () => {
    const k = key();
    if (k == null) return depth === 0 && !r.view() && loading !== undefined ? read(loading) : null;
    return untrack(() => {
      const lv = r.view.peek()?.levels[depth];
      if (!lv) return null;
      return h(Try, { fallback: (e: unknown, reset: () => unknown) => routeError(e, () => { reset(); void sync({ initial: true }); }) }, () => {
        // the next level is created once, where the layout first asks for it (<Outlet /> or props.children)
        let next: Element | null = null;
        const take = (): Element => (next ??= level(r, { ...ctx, depth: depth + 1, take: undefined }));
        provide(OutletContext, { ...ctx, depth: depth + 1, take });
        const to = lv.to;
        const props: Record<string, unknown> = { params: to?.params ?? {}, query: to?.query ?? {}, meta: to?.meta ?? {} };
        if (lv.page) {
          const C = lv.key === "notfound" && ctx.notFound !== undefined ? (() => call(ctx.notFound)) as Component : lv.key === "forbidden" && ctx.forbidden !== undefined ? (() => call(ctx.forbidden)) as Component : lv.comp;
          const node = (): unknown => h(C, props);
          return ctx.wrap && to ? ctx.wrap(node, to) : node();
        }
        // a layout: props.children is the next level (same as <Outlet />), kept for layouts written before Outlet
        return h(lv.comp, props, lazyChildren(take));
      });
    });
  });
}

/**
 * Renders the outlet tree: the layouts of the current route (kept alive across navigations) and the page.
 * Props: `loading` (first load), `skeleton` (a page that is not here 100 ms after a click; a route's own `skeleton`
 * wins), `notFound`, `forbidden`, `wrap(page, to)` — a wrapper around every page.
 */
export function Router(props: {
  /** Shown during the first load, before the first page is ready. @tr İlk yüklemede, ilk sayfa hazır olana dek gösterilir. */
  loading?: Renderable;
  /** Shown when a page is not here 100 ms after a click (a route's own `skeleton` wins). @tr Tıklamadan 100 ms sonra sayfa hâlâ gelmemişse gösterilir (rotanın kendi `skeleton`'ı önceliklidir). */
  skeleton?: Renderable;
  /** The page shown when no route matches. @tr Hiçbir rota eşleşmeyince gösterilen sayfa. */
  notFound?: Renderable;
  /** The page shown when a route's access check fails. @tr Rotanın erişim denetimi geçmeyince gösterilen sayfa. */
  forbidden?: Renderable;
  /** A wrapper around every page: `(page, to) => content`. @tr Her sayfanın çevresine bir sarmalayıcı: `(page, to) => content`. */
  wrap?: (page: () => unknown, to: RouteTarget) => unknown;
}): unknown {
  const r = S.router;
  if (!r) throw new Error(NO_ROUTER);
  r.loading = props.loading;
  r.skeleton = props.skeleton;
  // the thin progress bar of a navigation slower than 150 ms (router.css)
  return [h("div", { class: "m-nav-bar", "aria-hidden": "true", hidden: () => !S.slow() }),
    level(r, { depth: 0, wrap: props.wrap, notFound: props.notFound, forbidden: props.forbidden }, props.loading)];
}

/**
 * Where the next level goes inside a layout: `<Outlet />`. With a name it shows a named outlet (`outlets` option,
 * URL ?~name=/path) or the modal route (`name="modal"`); `children` can wrap it: `{(page, close) => <Dialog …>{page()}</Dialog>}`.
 * `empty` renders when a named outlet shows nothing.
 */
export function Outlet(props: {
  /** A named outlet (URL ?~name=/path) or "modal" for the modal route; without it the next route level. @tr Adlandırılmış bir outlet (URL ?~name=/path) ya da modal rota için "modal"; verilmezse bir sonraki rota düzeyi. */
  name?: string;
  /** Rendered when a named outlet shows nothing. @tr Adlandırılmış outlet bir şey göstermiyorken gösterilir. */
  empty?: Renderable;
  /** Wraps a named outlet: `(page, close) => content`. @tr Adlandırılmış outlet'i sarar: `(page, close) => content`. */
  children?: unknown;
}): unknown {
  const r = S.router;
  if (!r) throw new Error(NO_ROUTER);
  if (!props.name) {
    const ctx = useContext(OutletContext);
    if (!ctx) throw new Error("March: <Outlet/> outside a layout");
    return ctx.take ? ctx.take() : level(r, ctx);
  }
  // named outlets and the modal outlet: their own (small, lazy) module, loaded where one is used
  return h(NamedOutlet, props);
}
const NamedOutlet = lazy(() => import("./outlets.ts"), { pick: "NamedOutlet", placeholder: "none" });

/** The router's internal state, shared with its lazy modules (outlets, extras). Not public API: use route(), path(), params() and navigate() in apps. */
export const _router = { S, slot, matchRoute, loadRoute, pageKey, notFoundComp, forbiddenComp, routeError, leaveGuards, stripBase, matchTo, depth: (): number => vtDepth };

/** A link that navigates inside the app without a page reload, marks itself current (aria-current), downloads its target ahead of the click and shows a spinner when the navigation is slow. `<Link href="/users" exact>Users</Link>` */
export function Link(props: {
  /** The target path (or a function returning it); navigates on the client and sets aria-current when active. @tr Hedef yol (ya da onu döndüren fonksiyon); istemcide gezinir, etkinken aria-current verir. */
  href: Href | (() => Href);
  /** Active only on exactly this path (by default also on its sub-paths). @tr Yalnız tam bu yolda etkin olur (varsayılan olarak alt yollarında da). */
  exact?: boolean;
  /** Replace the current history entry instead of adding one. @tr Yeni geçmiş kaydı eklemek yerine geçerli kaydı değiştirir. */
  replace?: boolean;
  /** Open the target as the modal route over the current page. @tr Hedefi geçerli sayfanın üstünde modal rota olarak açar. */
  modal?: boolean;
  /** Open the target in this named outlet instead of the page. @tr Hedefi sayfa yerine bu adlandırılmış outlet'te açar. */
  outlet?: string;
  /** Older name of `prefetch`. @tr `prefetch`'in eski adı. */
  preload?: "hover" | "visible" | "idle" | "none";
  /** When to download the target page ahead: "hover" (default, also focus), "visible", "idle" or "none". @tr Hedef sayfanın önceden ne zaman indirileceği: "hover" (varsayılan, odakta da), "visible", "idle" ya da "none". */
  prefetch?: "hover" | "visible" | "idle" | "none";
  /** The link target; "_blank" opens normally in a new tab. @tr Bağlantı hedefi; "_blank" yeni sekmede olağan biçimde açar. */
  target?: string;
  /** The link content. @tr Bağlantı içeriği. */
  children?: unknown;
  [k: string]: unknown;
}): unknown {
  // a fixed href is read and split once; a live one once per change (not once per binding)
  const live = typeof props.href === "function";
  const fixed = live ? "" : String(props.href);
  // a live href may be a plain getter (Button passes `() => val(props.href)`), not only a signal: call any function
  const href = live ? computed(() => String((props.href as () => Href)())) : (): string => fixed;
  const pathOf = (s: string): string => { const q = s.indexOf("?"); return q < 0 ? s : s.slice(0, q); };
  const fixedTo = pathOf(fixed);
  const target = live ? computed(() => pathOf(href())) : (): string => fixedTo;
  // aria-current and class:active share one computation
  const active = computed((): boolean => {
    const p = S.path(), to = target();
    return props.exact ? p === to : p === to || (to !== "/" && p.startsWith(`${to}/`));
  });
  const rest: Record<string, unknown> = {};
  for (const k in props) if (!LINK_OWN.has(k)) rest[k] = props[k];
  // prefetch (download only, via the manifest) on hover/focus by default; "visible" when it scrolls into view; "idle"
  // when the browser is idle after it renders. All of them are skipped with Save-Data / 2G (prefetch() checks).
  const mode = props.prefetch ?? props.preload ?? "hover";
  const pre = (): void => prefetch(href());
  // the caller's own handlers run first (its preventDefault() keeps the router out of a click)
  const theirs = (k: string, e: Event): void => { const f = rest[k]; if (typeof f === "function") f(e); };
  const a = h("a", {
    ...rest,
    // relative to the current address, so re-read on every route change
    href: () => { S.path(); return hrefOf(href()); },
    // the caller's own aria-current wins (ListRow's active); else the route says
    "aria-current": "aria-current" in rest ? rest["aria-current"] : () => (active() ? "page" : null),
    // the link being opened shows a spinner while the navigation is slow (router.css)
    "aria-busy": () => (S.slow() && S.path() === target() ? "true" : null),
    "class:active": active,
    ...(mode === "hover" ? { onPointerenter: (e: Event) => { theirs("onPointerenter", e); pre(); }, onFocus: (e: Event) => { theirs("onFocus", e); pre(); } } : {}),
    onClick: (e: MouseEvent) => {
      theirs("onClick", e);
      if (e.defaultPrevented || e.button > 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || props.target === "_blank" || OUTSIDE.test(href())) return;
      e.preventDefault();
      if (props.outlet) void openOutlet(props.outlet, href(), { replace: !!props.replace });
      else void navigate(href() as Href, { replace: !!props.replace, modal: !!props.modal });
    },
  }, () => props.children) as Element;
  if (mode === "idle") { const cancel = whenIdle(pre, 3000); if (getOwner()) onCleanup(cancel); }
  if (mode === "visible" && typeof globalThis.IntersectionObserver === "function") onVisible(a, pre);
  return a;
}
const LINK_OWN = new Set(["href", "exact", "activeClass", "children", "replace", "preload", "prefetch", "modal", "outlet"]);
provideLink(Link as (props: Record<string, unknown>) => unknown);
provideQuery({ query, setQuery });

/** Reset router state (tests). */
export function _resetRouter(): void {
  S.router?.dispose();
  S.router = null;
  leaveGuards.clear();
  moduleCache.clear();
  S.ctl?.abort();
  S.ctl = null;
  batch(() => { S.path.set("/"); S.search.set(""); S.hash.set(""); S.match.set(null); S.slow.set(false); S.pending.set(false); S.pendingDepth.set(-1); S.modalTo.set(null); for (const x of S.slots.values()) x.set(null); });
}
