// Test helpers for `node --test` (no browser): render a component into the tiny DOM and drive it like a user.
//
//   import { installDom, renderTest } from "march/testing";
//   installDom();
//   const s = renderTest(() => <Counter />, { mock: { "GET /api/users": [{ id: 1, name: "Ada" }] } });
//   await s.click("Add");  await s.type("Name", "Grace");  await s.confirm();  assert.ok(s.sees("Grace"));
export { installDom, serialize } from "./dom.ts";
export type { InstalledDom, FakeWindow } from "./dom.ts";
import { render } from "../dom/render.ts";
import { merr } from "../core/err.ts";

const tick = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
const norm = (s: unknown): string => String(s ?? "").replace(/\s+/g, " ").trim();

/** A mocked request as seen by a route handler. */
export interface MockRequest { method: string; url: URL; body: unknown; query: Record<string, string> }
/** A route value: data (200), `{ status, body }`, or a handler returning either. */
export type MockRoute = unknown | ((req: MockRequest) => unknown);
export interface MockCall { method: string; url: string; body: unknown }
export interface FetchMock { calls: MockCall[]; restore: () => void }
interface MockResponse { ok: boolean; status: number; headers: Headers; json: () => Promise<unknown>; text: () => Promise<string> }

/** Install a fake fetch: keys "METHOD /path" (or "/path" for GET) → value | (req) => value | Response-like. */
export function mockFetch(routes: Record<string, MockRoute> = {}): FetchMock {
  const prev = globalThis.fetch;
  const calls: MockCall[] = [];
  const fake = async (input: string | { url: string }, init: { method?: string; body?: unknown } = {}): Promise<MockResponse> => {
    const url = new URL(typeof input === "string" ? input : input.url, globalThis.location?.href ?? "http://localhost/");
    const method = (init.method ?? "GET").toUpperCase();
    const body = init.body ? (() => { try { return JSON.parse(init.body as string) as unknown; } catch { return init.body; } })() : undefined;
    calls.push({ method, url: url.pathname + url.search, body });
    const hit = routes[`${method} ${url.pathname}`] ?? (method === "GET" ? routes[url.pathname] : undefined);
    if (hit === undefined) return response(404, { message: `No mock for ${method} ${url.pathname}` });
    const v = typeof hit === "function" ? await (hit as (req: MockRequest) => unknown)({ method, url, body, query: Object.fromEntries(url.searchParams) }) : hit;
    if (v && typeof v === "object" && "status" in v && "body" in v) return response(v.status as number, v.body);
    return response(200, v);
  };
  globalThis.fetch = fake as unknown as typeof fetch;
  return { calls, restore: () => { globalThis.fetch = prev; } };
}
function response(status: number, body: unknown): MockResponse {
  return { ok: status >= 200 && status < 300, status, headers: new Headers({ "content-type": "application/json" }), json: async () => body, text: async () => JSON.stringify(body) };
}

export interface RenderTestOptions {
  mock?: Record<string, MockRoute>; container?: Element;
  /** Where the screen looks for text and elements (default the whole body: dialogs and toasts are portaled there). */
  root?: Element;
}
type Target = string | Element;
/** Screen driver returned by `renderTest()`. */
export interface TestScreen {
  container: Element;
  /** Let pending microtasks/timers run (`n` ticks). */
  flush(n?: number): Promise<void>;
  /** Wait until `pred()` is truthy (or for `pred` ms). */
  wait(pred: number | (() => unknown), opts?: { timeout?: number }): Promise<void>;
  /** Normalized text of the container. */
  text(): string;
  /** Whether the page (including portals) shows `text`. */
  sees(text: string): boolean;
  find(text: string): Element | null;
  get(sel: string): Element | null;
  all(sel: string): Element[];
  click(target: Target): Promise<Element>;
  type(target: Target, value: unknown): Promise<Element>;
  /** Focus an element (by text, label or selector): its focus handlers run even when the page has no focus (a test run in a background tab). */
  focus(target: Target): Promise<Element>;
  press(key: string, target?: Element | null): Promise<void>;
  submit(sel?: string): Promise<void>;
  /** Click the primary button of the open dialog. */
  confirm(): Promise<void>;
  cancel(): Promise<void>;
  fetchCalls(): MockCall[];
  dispose(): void;
}

/** Focus `el`; a page without focus (a background tab) moves the focus but fires no focus events: they are sent here. */
function focusOn(el: HTMLElement): void {
  const doc = el.ownerDocument;
  const was = doc.activeElement;
  el.focus?.();
  if (doc.hasFocus?.() !== false || doc.activeElement !== el || was === el) return;
  el.dispatchEvent(new FocusEvent("focus"));
  el.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
}

/**
 * Render and return a screen driver.
 * @param fn  component thunk, e.g. () => <App />
 */
export function renderTest(fn: () => unknown, opts: RenderTestOptions = {}): TestScreen {
  const doc = globalThis.document;
  if (!doc) throw merr("M3090", globalThis.__MARCH_DEV__ !== false && "no document. Fix: call installDom() before renderTest()");
  const container = opts.container ?? doc.body.appendChild(doc.createElement("div"));
  const fetchMock = opts.mock ? mockFetch(opts.mock) : null;
  const dispose = render(fn, container);
  const root = (): HTMLElement => (opts.root as HTMLElement | undefined) ?? doc.body; // dialogs/toasts are portaled to body

  const all = (sel: string): Element[] => Array.from(root().querySelectorAll(sel));
  const byText = (text: string, sel = "*"): Element[] => {
    const want = norm(text);
    const cands = all(sel).filter((n) => norm(n.textContent) === want || n.getAttribute("aria-label") === text || n.getAttribute("title") === text);
    // innermost match first
    return cands.filter((n) => !cands.some((m) => m !== n && n.contains(m)));
  };
  const clickable = (text: string): Element | undefined => byText(text, "button,a,[role=button],[role=tab],[role=menuitem],[role=option],summary,label,input[type=checkbox],input[type=radio]")[0] ?? byText(text)[0];
  const fieldFor = (label: string): Element | null => {
    const lab = byText(label, "label")[0];
    if (lab) {
      const id = lab.getAttribute("for");
      // the label's control inside the screen's root first: another copy on the page (a preview) may hold the same id
      return (id && (root().querySelector(`[id="${id.replace(/"/g, '\\"')}"]`) ?? doc.getElementById(id))) || lab.querySelector("input,textarea,select");
    }
    return all("input,textarea,select").find((i) => i.getAttribute("aria-label") === label || i.getAttribute("placeholder") === label || i.getAttribute("name") === label) ?? null;
  };
  const lastDialog = (): Element | undefined => [...all("[role=dialog],[role=alertdialog],dialog")].pop();

  const s: TestScreen = {
    container,
    flush: async (n = 2) => { for (let i = 0; i < n; i++) await tick(); },
    wait: async (pred, { timeout = 1000 } = {}) => {
      const end = Date.now() + timeout;
      while (Date.now() < end) { if (typeof pred === "number") { await new Promise((r) => setTimeout(r, pred)); return; } if (pred()) return; await tick(); }
      throw merr("M3091", globalThis.__MARCH_DEV__ !== false && `wait() timed out after ${timeout} ms. Fix: make the condition come true, or pass a longer { timeout }`);
    },
    text: () => norm(container.textContent),
    sees: (text) => norm(root().textContent).includes(norm(text)),
    find: (text) => byText(text)[0] ?? null,
    get: (sel) => root().querySelector(sel),
    all,
    async click(target) {
      const el = typeof target === "string" ? (clickable(target) ?? root().querySelector(target)) : target;
      if (!el) throw merr("M3092", globalThis.__MARCH_DEV__ !== false && `nothing to click for "${String(target)}" (visible text: ${norm(root().textContent).slice(0, 200)}). Fix: use the button's text or label, or wait for it to render`);
      (el as HTMLElement).click();
      await s.flush();
      return el;
    },
    async focus(target) {
      const el = (typeof target === "string" ? (fieldFor(target) ?? byText(target)[0] ?? root().querySelector(target)) : target) as HTMLElement | null;
      if (!el) throw merr("M3093", globalThis.__MARCH_DEV__ !== false && `nothing to focus for "${String(target)}". Fix: use the element's text or label, or wait for it to render`);
      focusOn(el);
      await s.flush();
      return el;
    },
    async type(target, value) {
      const el = (typeof target === "string" ? (fieldFor(target) ?? root().querySelector(target)) : target) as HTMLInputElement | null;
      if (!el) throw merr("M3094", globalThis.__MARCH_DEV__ !== false && `no field "${String(target)}". Fix: use the field's label, placeholder or name`);
      focusOn(el);
      el.value = String(value);
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
      await s.flush();
      return el;
    },
    async press(key, target = doc.activeElement) {
      const init: KeyboardEventInit = { key, bubbles: true, cancelable: true, ctrlKey: /ctrl|mod/i.test(key), metaKey: false, shiftKey: /shift/i.test(key) };
      // the key after the modifiers: "Ctrl+s" → "s"; a "+" itself is a key too ("+", "Shift++")
      init.key = key.endsWith("+") ? "+" : (key.split("+").pop() as string);
      // a KeyboardEvent: a plain Event drops `key` in a browser (the fake DOM's KeyboardEvent keeps the init too)
      (target as Element).dispatchEvent(new KeyboardEvent("keydown", init));
      await s.flush();
    },
    async submit(sel = "form") { (root().querySelector(sel) as Element).dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })); await s.flush(); },
    async confirm() { const d = lastDialog(); if (!d) throw merr("M3095", globalThis.__MARCH_DEV__ !== false && "no open dialog. Fix: open the dialog (and await it) before confirm() or cancel()"); const b = d.querySelector("[data-m-ok],.m-btn-primary,.m-btn-danger,button[type=submit]") as HTMLElement; b.click(); await s.flush(); },
    async cancel() { const d = lastDialog(); if (!d) throw merr("M3095", globalThis.__MARCH_DEV__ !== false && "no open dialog. Fix: open the dialog (and await it) before confirm() or cancel()"); const b = (d.querySelector("[data-m-cancel]") ?? Array.from(d.querySelectorAll("button")).find((x) => /cancel|vazgeç|iptal|abbrechen|annuler/i.test(x.textContent ?? ""))) as HTMLElement; b.click(); await s.flush(); },
    fetchCalls: () => fetchMock?.calls ?? [],
    dispose() { dispose(); fetchMock?.restore(); container.remove(); },
  };
  return s;
}
