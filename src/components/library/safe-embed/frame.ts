// The third-party frame of SafeEmbed and ConsentEmbed, written once: an <iframe> made outside h() (which refuses
// frames) with a title, a sandbox, a strict referrer policy and lazy loading, and a watch on the page's CSP that says
// when the browser refused the frame (so the component can offer a link instead). No CSP is added here: which hosts
// may be framed is the app's decision (frame-src).
import { on } from "../../../core/util.ts";

/** How the frame is made. */
export interface FrameOptions {
  /** The frame's accessible title. */
  title: string;
  /** The `allow` list (features the frame may use). */
  allow?: string | undefined;
  /** The `sandbox` tokens ("" for the strictest; default: scripts, same origin, popups, presentation). */
  sandbox?: string | undefined;
  /** Default "strict-origin-when-cross-origin". */
  referrerPolicy?: string | undefined;
  /** Extra class. */
  class?: string | undefined;
}

/** A frame for `src` (the caller makes sure it is an https address it means to load). */
export function embedFrame(src: string, o: FrameOptions): HTMLIFrameElement {
  const f = globalThis.document.createElement("iframe");
  if (o.class) f.setAttribute("class", o.class);
  f.setAttribute("title", o.title);
  f.setAttribute("referrerpolicy", o.referrerPolicy ?? "strict-origin-when-cross-origin");
  if (o.allow) f.setAttribute("allow", o.allow);
  if (o.allow?.includes("fullscreen")) f.setAttribute("allowfullscreen", "");
  f.setAttribute("sandbox", o.sandbox ?? "allow-scripts allow-same-origin allow-presentation allow-popups");
  f.setAttribute("loading", "lazy");
  f.setAttribute("src", src);
  return f;
}

/**
 * Calls `blocked()` when the page's CSP refuses the frame whose address `current()` returns (frame-src, child-src or
 * default-src). Removed with the owner; returns the remover.
 */
export function onFrameBlocked(current: () => string, blocked: () => void): () => void {
  return on(globalThis.document, "securitypolicyviolation", (e: SecurityPolicyViolationEvent) => {
    const src = current();
    if (!src) return;
    const dir = e.effectiveDirective || e.violatedDirective || "";
    if (!/^(frame-src|child-src|default-src)/.test(dir)) return;
    const b = e.blockedURI || "";
    let origin = "";
    try { origin = new URL(src).origin; } catch { /* stays empty */ }
    if (b && (src.startsWith(b) || (!!origin && b.startsWith(origin)))) blocked();
  });
}
