// march/ai/context — what the user sees, as a short text an agent can read: headings, landmarks and dialogs, the
// controls with their names and values, the focused element and the selected text. Personal data in it is masked
// (march/ai/mask), a password field's value is never read, and a part marked `data-ai="off"` is left out whole
// (`data-ai="private"` keeps the control but not its value).
//
//   import { screenContext } from "march/ai/context";
//   createAgent({ …, context: () => screenContext(main) });   // read again before each model turn
//   screenContext(document.body, { max: 2000, selection: false })
//   // # Orders
//   // [search "Search orders"] = "ali"
//   // [button] New order
//   // [checkbox "Paid only"] = on
//   // Selected: "Order #1042, [email]"
import { maskText, type MaskOptions } from "./mask.ts";

export interface ScreenContextOptions {
  /** The longest text (default 4000 characters; the rest is cut with "…"). */
  max?: number | undefined;
  /** Add the selected text (default true). */
  selection?: boolean | undefined;
  /** Masking (march/ai/mask): `false` keeps the text as it is. */
  mask?: MaskOptions | false | undefined;
  /** Leave out the plain text between controls (default false: kept, each run cut to 160 characters). */
  textless?: boolean | undefined;
}

const SKIP = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE", "SVG", "svg", "CANVAS", "IFRAME"]);
const LANDMARK: Record<string, string> = { NAV: "navigation", MAIN: "main", ASIDE: "complementary", HEADER: "banner", FOOTER: "contentinfo", FORM: "form", DIALOG: "dialog" };
const squash = (s: string | null | undefined): string => (s ?? "").replace(/\s+/g, " ").trim();
const cut = (s: string, n: number): string => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

/** An element's accessible name, roughly as a screen reader finds it. */
function nameOf(el: Element): string {
  const by = el.getAttribute("aria-labelledby");
  if (by) { const s = squash(by.split(/\s+/).map((id) => el.ownerDocument.getElementById(id)?.textContent ?? "").join(" ")); if (s) return s; }
  const aria = squash(el.getAttribute("aria-label"));
  if (aria) return aria;
  const id = el.getAttribute("id");
  const label = (id && [...el.ownerDocument.querySelectorAll("label[for]")].find((l) => l.getAttribute("for") === id)) || el.closest("label");
  if (label) { const s = squash(label.textContent); if (s) return s; }
  return squash(el.getAttribute("title")) || squash(el.getAttribute("placeholder"));
}
const editable = (el: Element): boolean => { const v = el.getAttribute("contenteditable"); return v === "" || v === "true" || v === "plaintext-only"; };
const inputKind = (type: string): string =>
  ["checkbox", "radio", "range"].includes(type) ? type : ["button", "submit", "reset", "image"].includes(type) ? "button" : type === "search" ? "search" : type === "hidden" || type === "file" ? "" : "textbox";
const hidden = (el: Element): boolean =>
  el.hasAttribute("hidden") || el.getAttribute("aria-hidden") === "true" || el.hasAttribute("inert") || el.getAttribute("data-ai") === "off" ||
  (el as HTMLElement).style?.display === "none" || (el as HTMLElement).style?.visibility === "hidden";

/** What the user sees in `root` (default the page), as short lines: headings, controls with values, focus, selection. */
export function screenContext(root?: Element | null, o: ScreenContextOptions = {}): string {
  const doc = root?.ownerDocument ?? globalThis.document;
  const top = root ?? doc?.body;
  if (!top) return "";
  const max = o.max ?? 4000, mask = (s: string): string => (o.mask === false ? s : maskText(s, o.mask ?? {}));
  const lines: string[] = [], focused = doc.activeElement;
  let size = 0;
  const add = (s: string, el?: Element): boolean => {
    const line = mask(s) + (el && el === focused && el !== doc.body ? " (focused)" : "");
    lines.push(line);
    size += line.length + 1;
    return size < max;
  };
  const valueOf = (el: Element): string | null => {
    const priv = el.closest("[data-ai=\"private\"]") !== null, tag = el.tagName, f = el as HTMLInputElement;
    if (tag === "INPUT") {
      const type = (el.getAttribute("type") ?? "text").toLowerCase();
      if (type === "password") return f.value ? "[hidden]" : "";
      if (type === "checkbox" || type === "radio") return f.checked ? "on" : "off";
      if (["button", "submit", "reset", "hidden", "file", "image"].includes(type)) return null;
      return priv && f.value ? "[hidden]" : f.value ?? "";
    }
    if (tag === "TEXTAREA") return priv && f.value ? "[hidden]" : cut(f.value ?? "", 400);
    if (tag === "SELECT") {
      const opts = [...el.querySelectorAll("option")].filter((x) => (x as HTMLOptionElement).selected);
      return priv ? "[hidden]" : opts.map((x) => squash(x.textContent)).join(", ");
    }
    if (editable(el)) return priv ? "[hidden]" : cut(squash(el.textContent), 400);
    return null;
  };
  const walk = (el: Element): boolean => {
    if (SKIP.has(el.tagName) || hidden(el)) return true;
    const tag = el.tagName, role = el.getAttribute("role");
    const h = /^H([1-6])$/.exec(tag);
    if (h || role === "heading") {
      const level = h ? +h[1]! : +(el.getAttribute("aria-level") ?? 2);
      return add(`${"#".repeat(level)} ${squash(el.textContent)}`);
    }
    const kind = role && ["button", "link", "checkbox", "radio", "switch", "tab", "menuitem", "option", "slider", "combobox", "textbox", "searchbox", "spinbutton"].includes(role) ? role
      : tag === "BUTTON" ? "button" : tag === "A" && el.hasAttribute("href") ? "link" : tag === "SELECT" ? "select" : tag === "TEXTAREA" ? "textbox"
      : tag === "INPUT" ? inputKind((el.getAttribute("type") ?? "text").toLowerCase()) : editable(el) ? "textbox" : "";
    if (kind) {
      const text = kind === "button" || kind === "link" || kind === "tab" || kind === "menuitem" || kind === "option" ? nameOf(el) || squash(el.textContent) || squash((el as HTMLInputElement).value) : "";
      const name = text ? "" : nameOf(el), v = valueOf(el);
      const state = [el.hasAttribute("disabled") || el.getAttribute("aria-disabled") === "true" ? "disabled" : "",
        el.getAttribute("aria-checked") === "true" || el.getAttribute("aria-selected") === "true" || el.getAttribute("aria-pressed") === "true" ? "on" : "",
        el.getAttribute("aria-expanded") === "true" ? "open" : "", el.getAttribute("aria-invalid") === "true" ? "invalid" : ""].filter(Boolean);
      return add(`[${kind}${name ? ` "${name}"` : ""}]${text ? ` ${cut(text, 120)}` : ""}${v != null && v !== "" ? ` = "${cut(v, 400)}"` : ""}${state.length ? ` (${state.join(", ")})` : ""}`, el);
    }
    const mark = role === "dialog" || role === "alertdialog" ? "dialog" : role === "alert" || role === "status" ? role : LANDMARK[tag] ?? (role && ["navigation", "main", "complementary", "banner", "contentinfo", "form", "region", "search"].includes(role) ? role : "");
    if (tag === "DIALOG" && !el.hasAttribute("open")) return true;
    if (mark && !add(`[${mark}${nameOf(el) ? ` "${nameOf(el)}"` : ""}]`)) return false;
    for (const n of el.childNodes) {
      if (n.nodeType === 1) { if (!walk(n as Element)) return false; }
      else if (n.nodeType === 3 && !o.textless) { const s = squash(n.textContent); if (s && !add(cut(s, 160))) return false; }
    }
    return true;
  };
  walk(top);
  if (o.selection !== false) {
    const sel = squash(doc.getSelection?.()?.toString());
    if (sel) lines.push(mask(`Selected: "${cut(sel, 600)}"`));
  }
  const out = lines.join("\n");
  return out.length > max ? `${out.slice(0, max - 1)}…` : out;
}
