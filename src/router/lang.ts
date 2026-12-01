// march/router/lang — langBase(): the language in the address (/en/users/7). The base handed to createRouter is the
// app's base plus the active language's code: the routes, path() and links do not see the code, and every address the
// router writes carries it. An entry of its own: an app without it pays nothing in its router.
import { untrack, effect, createRoot } from "../core/reactive.ts";
import { appBase } from "../base/index.ts";
import { _router } from "./router.ts";

/** The languages an address may start with, the active one and how to switch it. */
export interface LangBaseOptions {
  /** The language codes an address may start with ("tr", "en", "ar"). */
  codes: readonly string[];
  /** The active language (March's `locale`). */
  get: () => string;
  /** Switches the language (March's `setLocale`): called when an address starts with another code. */
  set: (code: string) => void;
}

/**
 * The base for `createRouter({ routes, base: langBase({ codes, get: locale, set: setLocale }) })` (history mode); call
 * it right before createRouter, once the language is known (startLocale with `requested`).
 * - An address that starts with another code switches the language (`set`): a shared link opens in its language.
 * - An address without a code (an old link, a bookmark) gets the active one, in place (no history entry).
 * - A language switch elsewhere (LanguagePicker) rewrites the address in place: the same page in the new language.
 */
export function langBase(o: LangBaseOptions): string {
  const root = appBase(), l = globalThis.location, h = globalThis.history;
  let code = untrack(o.get);
  /** The address under the root ("/en/users/7"). */
  const under = (): string => { const p = l.pathname; return (`${p}/`.startsWith(`${root}/`) ? p.slice(root.length) : p) || "/"; };
  /** Reads the code the address starts with (another one switches the language); without one, adds the active one. */
  const read = (): string => {
    const first = under().split("/")[1] ?? "";
    if (o.codes.includes(first)) { if (first !== code) { code = first; if (untrack(o.get) !== first) o.set(first); } return `${root}/${code}`; }
    // added in place; this read, made for the address as it was (an old history entry), is answered without the code
    h.replaceState(h.state, "", `${root}/${code}${under() === "/" ? "" : under()}${l.search}${l.hash}`);
    return root;
  };
  if (!l || !h) return root;
  // the 404 hand-over of a static host (?m-path=/en/users/7) is opened here, before the router reads it under the code
  const to = new URLSearchParams(l.search).get("m-path");
  if (to?.[0] === "/" && to[1] !== "/") h.replaceState(h.state, "", root + to);
  read();
  const base = `${root}/${code}`;
  // once the router is made (createRouter, right after): its base is read again for every address (back and forward
  // to an address in another language, an old entry without a code)
  queueMicrotask(() => {
    const r = _router.S.router;
    if (!r || r.mode !== "history") return;
    Object.defineProperty(r, "base", { get: read, configurable: true, enumerable: true });
  });
  // a switch elsewhere: the same page's address in the new language, in place
  createRoot(() => effect(() => {
    const next = o.get();
    if (next === code || !o.codes.includes(next)) return;
    const rest = under().slice(code.length + 1);
    code = next;
    untrack(() => h.replaceState(h.state, "", `${root}/${next}${rest}${l.search}${l.hash}`));
  }));
  return base;
}
