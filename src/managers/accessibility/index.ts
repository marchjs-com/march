// AccessibilityManager: the user's accessibility preferences, kept and applied app-wide, plus a quick page audit.
//
//   import { a11y, configureA11y } from "march/managers/accessibility";
//   a11y.prefs()                         // { motion, contrast, fontScale, underlineLinks, textSpacing, strongFocus,
//                                        //   lineHeight, letterSpacing, dyslexiaFont, colorFilter, readingRuler, bigCursor } (reactive)
//   a11y.set({ fontScale: 1.25 })        // saved (localStorage) and applied to <html> at once
//   a11y.reset()
//   a11y.audit(document.body)            // [{ rule, message, el }]: missing alt, unnamed buttons, unlabeled fields…
//
// Applied as attributes on <html> (data-m-a11y-contrast, -links, -spacing, -focus, -lh, -ls, -font, -filter, -cursor)
// that accessibility.css styles, CSS variables for the chosen values, a root font-size for text scale (every size is in
// rem), and the motion engine's reduced-motion override. The colour-vision filters (SVG colour matrices) and the
// reading ruler live in effects.ts, loaded the first time one of them is turned on.
// The settings panel is lazy: march/managers/accessibility/ui (AccessibilityPanel).
import "./accessibility.css";
import { signal, untrack } from "../../core/reactive.ts";
import { setReducedOverride } from "../../motion/engine/prefs.ts";
import { focusables } from "../../ui/focus.ts";
import { defineManager, emit } from "../manager.ts";

export type MotionPref = "system" | "reduce" | "full";
/** A colour filter over the whole page: help for a colour-vision type, grey, or stronger contrast. */
export type ColorFilter = "none" | "protanopia" | "deuteranopia" | "tritanopia" | "grayscale" | "contrast";
/** Every colour filter, in the order a picker shows them. */
export const COLOR_FILTERS: readonly ColorFilter[] = ["none", "protanopia", "deuteranopia", "tritanopia", "grayscale", "contrast"];
/** The easy-to-read font: a CSS font-family stack and, optionally, the stylesheet that brings it. */
export interface ReadableFont { family: string; url?: string | null | undefined }
/** Default easy-to-read stack: openly licensed reading fonts when installed, then wide, clear system faces. No file is shipped. */
export const READABLE_FONT: ReadableFont = { family: "\"OpenDyslexic\", \"Atkinson Hyperlegible\", \"Lexend\", Verdana, Tahoma, \"Trebuchet MS\", sans-serif" };

export interface A11yPrefs {
  /** Animations: follow the system, always reduce, or always run. */
  motion: MotionPref;
  /** Stronger text and border contrast. */
  contrast: boolean;
  /** Text size multiplier (1 = 100%). Clamped to 0.85…2. */
  fontScale: number;
  /** Underline every link, not only on hover. */
  underlineLinks: boolean;
  /** WCAG 1.4.12 text spacing: line height 1.5, letter 0.12em, word 0.16em. */
  textSpacing: boolean;
  /** A thick, always-visible focus ring. */
  strongFocus: boolean;
  /** Line height of text (0 = the page's own; else 1.2…2.4). */
  lineHeight: number;
  /** Extra space between letters in em (0 = none; up to 0.3). */
  letterSpacing: number;
  /** The easy-to-read font (configureA11y({ readableFont })) for all text. */
  dyslexiaFont: boolean;
  /** A colour filter on the page root. */
  colorFilter: ColorFilter;
  /** A reading band that follows the pointer and the keyboard focus, the rest of the page dimmed. */
  readingRuler: boolean;
  /** A large pointer. */
  bigCursor: boolean;
}

interface KeyStore { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }

export interface A11yConfig {
  /** Starting preferences (before the user changes anything). */
  defaults: A11yPrefs;
  /** Storage key. Default "m.a11y". */
  storageKey: string;
  /** Where preferences live. Default localStorage; null keeps them in memory only. */
  storage: KeyStore | null | undefined;
  /** Apply to <html> (default true). */
  apply: boolean;
  /** The easy-to-read font used by `dyslexiaFont` (default READABLE_FONT: no file is loaded). */
  readableFont: ReadableFont;
  /** Colour-vision filters: "correct" (default: shift the colours so they can be told apart) or "simulate" (show the page as that type sees it). */
  filterMode: "correct" | "simulate";
}

/** One audit finding. `message` is English source text (the UI translates it with t()). */
export interface A11yIssue { rule: string; message: string; el: Element }

export interface A11y {
  prefs(): A11yPrefs;
  set(patch: Partial<A11yPrefs>): A11yPrefs;
  reset(): A11yPrefs;
  /** Check `root` for common problems. */
  audit(root?: Element): A11yIssue[];
  dispose(): void;
}

/** Default accessibility preferences: system motion, normal contrast and size, no extra underline, spacing or focus ring. */
export const DEFAULT_PREFS: A11yPrefs = {
  motion: "system", contrast: false, fontScale: 1, underlineLinks: false, textSpacing: false, strongFocus: false,
  lineHeight: 0, letterSpacing: 0, dyslexiaFont: false, colorFilter: "none", readingRuler: false, bigCursor: false,
};

const clampScale = (n: unknown): number => { const v = Number(n); return Number.isFinite(v) ? Math.min(2, Math.max(0.85, Math.round(v * 100) / 100)) : 1; };
// a number in [min, max] rounded to hundredths; 0 stays 0 (off); garbage gives the base
const clampOr = (n: unknown, min: number, max: number, base: number): number => {
  const v = Number(n);
  if (!Number.isFinite(v)) return base;
  return v === 0 ? 0 : Math.min(max, Math.max(min, Math.round(v * 100) / 100));
};
const bool = (v: unknown, base: boolean): boolean => (typeof v === "boolean" ? v : base);
const clean = (p: Partial<A11yPrefs>, base: A11yPrefs): A11yPrefs => ({
  motion: p.motion === "reduce" || p.motion === "full" || p.motion === "system" ? p.motion : base.motion,
  contrast: bool(p.contrast, base.contrast),
  fontScale: p.fontScale !== undefined ? clampScale(p.fontScale) : base.fontScale,
  underlineLinks: bool(p.underlineLinks, base.underlineLinks),
  textSpacing: bool(p.textSpacing, base.textSpacing),
  strongFocus: bool(p.strongFocus, base.strongFocus),
  lineHeight: p.lineHeight !== undefined ? clampOr(p.lineHeight, 1.2, 2.4, base.lineHeight) : base.lineHeight,
  letterSpacing: p.letterSpacing !== undefined ? clampOr(p.letterSpacing, 0.01, 0.3, base.letterSpacing) : base.letterSpacing,
  dyslexiaFont: bool(p.dyslexiaFont, base.dyslexiaFont),
  colorFilter: COLOR_FILTERS.includes(p.colorFilter as ColorFilter) ? (p.colorFilter as ColorFilter) : base.colorFilter,
  readingRuler: bool(p.readingRuler, base.readingRuler),
  bigCursor: bool(p.bigCursor, base.bigCursor),
});

const storageOf = (c: A11yConfig): KeyStore | null => {
  if (c.storage !== undefined) return c.storage;
  try { return globalThis.localStorage ?? null; } catch { return null; }
};

const FLAGS: [keyof A11yPrefs, string][] = [
  ["contrast", "data-m-a11y-contrast"], ["underlineLinks", "data-m-a11y-links"], ["textSpacing", "data-m-a11y-spacing"], ["strongFocus", "data-m-a11y-focus"],
  ["dyslexiaFont", "data-m-a11y-font"], ["bigCursor", "data-m-a11y-cursor"],
];
// a pref shown through an attribute and a CSS variable (off: both removed)
const setVar = (root: HTMLElement, on: boolean, attr: string, name: string, value: string): void => {
  if (on) { root.setAttribute(attr, ""); root.style.setProperty(name, value); } else { root.removeAttribute(attr); root.style.removeProperty(name); }
};
const CVD = new Set<ColorFilter>(["protanopia", "deuteranopia", "tritanopia"]);

// the readable font's stylesheet, added once to <head> when the app gives one
const fontLinks = new Set<string>();
function loadSheet(url: string): void {
  const d = globalThis.document;
  if (!d?.head || fontLinks.has(url)) return;
  fontLinks.add(url);
  const link = d.createElement("link");
  link.rel = "stylesheet"; link.href = url; link.setAttribute("data-m-a11y-font", "");
  d.head.appendChild(link);
}

// effects.ts (filters, ruler): its own lazy part
type Effects = typeof import("./effects.ts");
let fx: Promise<Effects> | null = null;
const effects = (): Promise<Effects> => (fx ??= import("./effects.ts"));

function create(cfg: A11yConfig): A11y {
  const store = storageOf(cfg);
  const load = (): A11yPrefs => {
    try { const raw = JSON.parse(store?.getItem(cfg.storageKey) ?? "null"); return raw && typeof raw === "object" ? clean(raw, cfg.defaults) : { ...cfg.defaults }; } catch { return { ...cfg.defaults }; }
  };
  const prefs = signal<A11yPrefs>(load(), { name: "a11y.prefs" });
  const root = globalThis.document?.documentElement;
  const before = root?.style?.getPropertyValue("font-size") ?? "";

  const apply = (p: A11yPrefs): void => {
    if (!cfg.apply) return;
    latest = p;
    setReducedOverride(p.motion === "system" ? null : p.motion === "reduce");
    if (!root) return;
    for (const [k, attr] of FLAGS) { if (p[k]) root.setAttribute(attr, ""); else root.removeAttribute(attr); }
    if (p.fontScale !== 1) root.style.setProperty("font-size", `${p.fontScale * 100}%`);
    else if (before) root.style.setProperty("font-size", before); else root.style.removeProperty("font-size");
    setVar(root, p.lineHeight > 0, "data-m-a11y-lh", "--m-a11y-lh", String(p.lineHeight));
    setVar(root, p.letterSpacing > 0, "data-m-a11y-ls", "--m-a11y-ls", `${p.letterSpacing}em`);
    if (p.dyslexiaFont) { root.style.setProperty("--m-a11y-font", cfg.readableFont.family); if (cfg.readableFont.url) loadSheet(cfg.readableFont.url); }
    else root.style.removeProperty("--m-a11y-font");
    if (p.colorFilter === "none") root.removeAttribute("data-m-a11y-filter");
    else root.setAttribute("data-m-a11y-filter", p.colorFilter);
    // the SVG matrices and the ruler: loaded on first use, switched off again without loading anything
    const needFilters = CVD.has(p.colorFilter);
    if (needFilters || p.readingRuler) void effects().then((e) => { if (alive) e.sync(latest, cfg.filterMode); });
    else if (fx) void fx.then((e) => { if (alive) e.sync(latest, cfg.filterMode); });
  };
  let alive = true;
  let latest: A11yPrefs = cfg.defaults;
  apply(untrack(prefs));

  const commit = (next: A11yPrefs): A11yPrefs => {
    prefs.set(next);
    try { store?.setItem(cfg.storageKey, JSON.stringify(next)); } catch { /* storage blocked: memory only */ }
    apply(next);
    emit("accessibility", "change", next);
    return next;
  };

  // another tab changed the settings
  const onStorage = (e: Event): void => { if ((e as StorageEvent).key === cfg.storageKey) { const p = load(); prefs.set(p); apply(p); } };
  globalThis.addEventListener?.("storage", onStorage);

  return {
    prefs: () => prefs(),
    set: (patch) => commit(clean({ ...untrack(prefs), ...patch }, cfg.defaults)),
    reset: () => { try { store?.removeItem(cfg.storageKey); } catch { /* ignore */ } return commit({ ...cfg.defaults }); },
    audit: (r) => audit(r ?? globalThis.document?.body),
    dispose() {
      globalThis.removeEventListener?.("storage", onStorage);
      apply({ ...DEFAULT_PREFS });
      alive = false;
      // filters and ruler off (resolves before anything a next instance asks for)
      if (fx && cfg.apply) void fx.then((e) => e.sync(DEFAULT_PREFS, cfg.filterMode));
    },
  };
}

// ------------------------------------------------------------------ audit
const nameOf = (el: Element): string => {
  const d = el.ownerDocument;
  const by = el.getAttribute("aria-labelledby");
  if (by) return by.split(/\s+/).map((id) => d.getElementById(id)?.textContent ?? "").join(" ").trim();
  return (el.getAttribute("aria-label") ?? el.getAttribute("title") ?? el.textContent ?? "").trim()
    || Array.from(el.querySelectorAll("img[alt],svg[aria-label]")).map((x) => x.getAttribute("alt") ?? x.getAttribute("aria-label") ?? "").join("").trim();
};
const fieldLabel = (el: Element): boolean => {
  if ((el.getAttribute("aria-label") ?? "").trim() || el.getAttribute("aria-labelledby") || el.closest("label")) return true;
  const id = el.getAttribute("id");
  return !!id && !!el.ownerDocument.querySelector(`label[for="${CSS_ESCAPE(id)}"]`);
};
const CSS_ESCAPE = (s: string): string => (globalThis.CSS?.escape ? globalThis.CSS.escape(s) : s.replace(/["\\]/g, "\\$&"));
const hiddenEl = (el: Element): boolean => !!el.closest("[hidden],[inert]");

/** Common problems under `root`: no alt, no accessible name, no label, duplicate ids, positive tabindex, skipped
 *  heading levels, focusable content inside aria-hidden. Not a replacement for a full audit tool. */
export function audit(root: Element | undefined): A11yIssue[] {
  if (!root) return [];
  const out: A11yIssue[] = [];
  const add = (rule: string, message: string, el: Element): void => { if (!hiddenEl(el)) out.push({ rule, message, el }); };
  for (const el of root.querySelectorAll("img")) if (!el.hasAttribute("alt")) add("img-alt", "Image has no alt text.", el);
  for (const el of root.querySelectorAll("button, a[href], [role=button], [role=link], [role=menuitem], [role=tab]")) if (!nameOf(el)) add("name", "Control has no accessible name.", el);
  const NO_LABEL = new Set(["hidden", "button", "submit", "reset", "image"]);
  for (const el of root.querySelectorAll("input, select, textarea")) if (!NO_LABEL.has((el.getAttribute("type") ?? "").toLowerCase()) && !fieldLabel(el)) add("label", "Form field has no label.", el);
  const seen = new Map<string, Element>();
  for (const el of root.querySelectorAll("[id]")) { const id = el.getAttribute("id") as string; if (seen.has(id)) add("duplicate-id", "Duplicate id.", el); else seen.set(id, el); }
  for (const el of root.querySelectorAll("[tabindex]")) if (Number(el.getAttribute("tabindex")) > 0) add("tabindex", "Positive tabindex changes the natural focus order.", el);
  let level = 0;
  for (const el of root.querySelectorAll("h1, h2, h3, h4, h5, h6")) {
    const n = Number(el.tagName.slice(1));
    if (level && n > level + 1) add("heading-order", "Heading level skipped.", el);
    level = n;
  }
  for (const el of root.querySelectorAll("[aria-hidden=true]")) if (focusables(el).length) add("hidden-focus", "Focusable element inside aria-hidden.", el);
  return out;
}

const manager = defineManager<A11y, A11yConfig>("accessibility", create, { defaults: DEFAULT_PREFS, storageKey: "m.a11y", storage: undefined, apply: true, readableFont: READABLE_FONT, filterMode: "correct" });

/** The accessibility manager. Every method goes to the one instance (created on first use). */
export const a11y: A11y = {
  prefs: () => manager.get().prefs(),
  set: (p) => untrack(() => manager.get()).set(p),
  reset: () => untrack(() => manager.get()).reset(),
  audit: (r) => untrack(() => manager.get()).audit(r),
  dispose: () => manager.dispose(),
};
/** Set the accessibility manager's options (starting preferences, storage key and place, apply to the page). Call once at startup; a live instance is disposed. */
export const configureA11y = (config: Partial<A11yConfig>): void => manager.configure(config);
/** Stop the accessibility manager and remove its settings from `<html>`; saved choices stay in storage and return on the next use. */
export const disposeA11y = (): void => manager.dispose();
/** The accessibility manager's lifecycle handle (get, alive, config, configure, dispose). Use `a11y` to read and write preferences. */
export const a11yManager = manager;
