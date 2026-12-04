// march/sw — opt-in offline cache. Turn on with `sw: true` in march.config.js (the build writes sw.js), then:
//   import { registerServiceWorker } from "march/sw"
//   registerServiceWorker({ onUpdate: () => toast("A new version is ready", { action: { label: "Reload", onClick: applyUpdate } }) })
// Chunks are cached the first time they arrive (cache-first; hashed names never change), the page is network-first
// with an offline fallback, old versions are deleted when a new one activates. CSP: needs only worker-src/script-src 'self'.
import { signal } from "../core/reactive.ts";
import type { Handler } from "../core/util.ts";
import { merr } from "../core/err.ts";

export interface ServiceWorkerOptions {
  /** URL of the worker, relative to the page (default "sw.js" next to index.html). */
  url?: string;
  /** Called when a new version is installed and waiting; call applyUpdate() to switch. */
  onUpdate?: Handler<[reg: ServiceWorkerRegistration]> | undefined;
  /** Called once the worker controls the page (first visit: after activation). */
  onReady?: Handler<[reg: ServiceWorkerRegistration]> | undefined;
}

/** What the offline cache is doing, as a signal: "off" (not started), "unsupported", "installing", "ready", "update" (a new version waits: call applyUpdate()), "blocked" (CSP Trusted Types) or "error". */
export const swState = signal<"off" | "unsupported" | "installing" | "ready" | "update" | "blocked" | "error">("off");
let current: ServiceWorkerRegistration | null = null;

/** Register the offline-cache worker (needs `sw: true` in march.config.js). Does nothing where unsupported (file://, old browsers); never throws. Resolves the registration, or null. */
export async function registerServiceWorker(o: ServiceWorkerOptions = {}): Promise<ServiceWorkerRegistration | null> {
  const nav = globalThis.navigator;
  if (!nav?.serviceWorker || !/^https?:$/.test(globalThis.location?.protocol ?? "")) { swState.set("unsupported"); return null; }
  try {
    swState.set("installing");
    const reg = await nav.serviceWorker.register(scriptUrl(o.url ?? "sw.js") as string);
    current = reg;
    const waiting = (): void => { swState.set("update"); o.onUpdate?.(reg); };
    if (reg.waiting && nav.serviceWorker.controller) waiting();
    reg.addEventListener("updatefound", () => {
      const w = reg.installing;
      w?.addEventListener("statechange", () => { if (w.state === "installed" && nav.serviceWorker.controller) waiting(); });
    });
    void nav.serviceWorker.ready.then((r) => { if (swState.peek() !== "update") swState.set("ready"); o.onReady?.(r); });
    let reloaded = false;
    nav.serviceWorker.addEventListener("controllerchange", () => { if (reloading && !reloaded) { reloaded = true; globalThis.location.reload(); } });
    return reg;
  } catch (e) {
    // a strict CSP with Trusted Types and no "march-sw" policy allowed blocks register(): report it, do not throw
    swState.set(e instanceof TypeError && /trusted|policy/i.test(String((e as Error).message)) ? "blocked" : "error");
    return null;
  }
}

/**
 * register() is a Trusted Types sink. Under `require-trusted-types-for 'script'` the URL must come from a policy:
 * March creates "march-sw" (same-origin .js URLs only) — the CSP must list it: `trusted-types march-sw`.
 */
let policy: { createScriptURL(u: string): unknown } | null = null;
function scriptUrl(url: string): unknown {
  const tt = (globalThis as typeof globalThis & { trustedTypes?: { createPolicy(n: string, r: { createScriptURL(u: string): string }): { createScriptURL(u: string): unknown } } }).trustedTypes;
  if (!tt) return url;
  policy ??= tt.createPolicy("march-sw", {
    createScriptURL: (u: string) => {
      const abs = new URL(u, globalThis.location.href);
      if (abs.origin !== globalThis.location.origin || !abs.pathname.endsWith(".js")) throw merr("M3085", globalThis.__MARCH_DEV__ !== false && `"${u}" is not a same-origin .js file. Fix: register a .js service worker from this page's origin`, TypeError);
      return abs.href;
    },
  });
  return policy.createScriptURL(url);
}

let reloading = false;
/** Switch to the new version that waits (see swState "update"): it activates and the page reloads once. Unsaved state is lost. */
export function applyUpdate(): void {
  const w = current?.waiting;
  if (!w) return;
  reloading = true;
  w.postMessage("march:skip-waiting");
}

/** Remove the worker and the caches March made (names starting "march-"), e.g. for a "clear offline data" setting. */
export async function unregisterServiceWorker(): Promise<void> {
  // the page's worker, also when this visit did not register it (a settings page after a reload)
  await (current ?? (await globalThis.navigator?.serviceWorker?.getRegistration()))?.unregister();
  current = null;
  const c = globalThis.caches;
  if (c) for (const k of await c.keys()) if (k.startsWith("march-")) await c.delete(k);
  swState.set("off");
}
