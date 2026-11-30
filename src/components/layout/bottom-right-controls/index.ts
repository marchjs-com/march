// Page corners (march/layout): four fixed corners — top-start, top-end, bottom-start, bottom-end (start/end
// mirror in RTL) — that page-wide controls put themselves into: a back-to-top button, a chat bubble, a feedback button,
// a connection badge. Controls do not each pick a fixed position and overlap: they stack in their corner, in `order`.
// BottomRightControls is the bottom-end corner (the one most controls want).
//
//   addCornerControl("bottom-end", node, 10)       // lower order = nearer the corner edge; returns off()
//   <BottomRightControls />                         // optional: render the corner yourself (else made on first use)
import "./bottom-right-controls.css";
import { h } from "../../../dom/h.ts";
import { t } from "../../../core/i18n.ts";
import { onCleanup } from "../../../core/reactive.ts";
import { owned } from "../../../ui/observe.ts";
import { openLayer } from "../../../dom/portal.ts";
import { cx, val, type ClassProp, type MaybeFn } from "../../../core/util.ts";

export type Corner = "top-start" | "top-end" | "bottom-start" | "bottom-end";
/** The four corners a control can sit in, in logical terms (start / end follow the writing direction). */
export const CORNERS: readonly Corner[] = ["top-start", "top-end", "bottom-start", "bottom-end"];

const hosts = new Map<Corner, HTMLElement>();
const orders = new WeakMap<Node, number>();
/** Corners made on first use (not rendered by a CornerControls): a rendered corner takes their controls over. */
const auto = new WeakSet<HTMLElement>();

/** What a rendered corner accepts. */
export interface CornerControlsProps {
  /** Which page corner: "bottom-end" (default), "bottom-start", "top-start" or "top-end". @tr Sayfanın hangi köşesi: "bottom-end" (varsayılan), "bottom-start", "top-start" ya da "top-end". */
  corner?: Corner;
  /** Accessible name of the corner group (default "Page controls"). @tr Köşe grubunun erişilebilir adı (varsayılan "Sayfa denetimleri"). */
  label?: MaybeFn<string | undefined>;
  /** Extra class on the corner group. @tr Köşe grubuna eklenen sınıf. */
  class?: ClassProp;
}

function make(corner: Corner, props: CornerControlsProps = {}): HTMLElement {
  return h("div", { class: () => cx(`m-corner m-corner-${corner}`, val(props.class)), "data-corner": corner, role: "group", "aria-label": () => val(props.label) ?? t`Page controls` }) as HTMLElement;
}

/** The element of a page corner: the one rendered with `CornerControls`, else one made on first use in a page layer.
 *  To place a control, use `addCornerControl` instead. */
export function cornerControls(corner: Corner = "bottom-end"): HTMLElement {
  const el = hosts.get(corner);
  if (el && el.isConnected) return el;
  const made = make(corner);
  // a layer of the page (under dialogs, which make it inert while open), never body.append
  openLayer("popover", made);
  hosts.set(corner, made);
  auto.add(made);
  return made;
}

/** Put a control into a corner, kept in `order` (lower = nearer the edge). Returns off(); inside a component it is
 *  also taken out when the component goes away. */
export function addCornerControl(corner: Corner, node: Node, order = 0): () => void {
  const el = cornerControls(corner);
  orders.set(node, order);
  let before: Node | null = null;
  for (let c = el.firstChild; c; c = c.nextSibling) if ((orders.get(c) ?? 0) > order) { before = c; break; }
  el.insertBefore(node, before);
  return owned((): void => { node.parentNode?.removeChild(node); });
}

/** One of the four fixed page corners that page-wide controls (back to top, chat, feedback) stack in instead of
 *  overlapping. Rendering it is optional (a corner is made on first use); do it to place the corner in your tree or to
 *  give it a label or class. A corner made earlier hands its controls over. */
export function CornerControls(props: CornerControlsProps = {}): Element {
  const corner = props.corner ?? "bottom-end";
  const el = make(corner, props);
  const old = hosts.get(corner);
  // a made corner hands its controls over; another rendered one keeps its own (and is the corner again after this one)
  if (old && auto.has(old)) { while (old.firstChild) el.appendChild(old.firstChild); old.remove(); }
  const prev = old && !auto.has(old) ? old : undefined;
  hosts.set(corner, el);
  onCleanup(() => { if (hosts.get(corner) !== el) return; if (prev?.isConnected) hosts.set(corner, prev); else hosts.delete(corner); });
  return el;
}

/** The bottom-end page corner (bottom right in LTR, bottom left in RTL), rendered in place: `CornerControls` with
 *  `corner="bottom-end"`, where most page-wide controls such as ScrollToTop go. */
export function BottomRightControls(props: Omit<CornerControlsProps, "corner"> = {}): Element {
  return CornerControls({ corner: "bottom-end", get label() { return props.label; }, get class() { return props.class; } });
}
/** Put a control into the bottom-end page corner, kept in `order` (lower = nearer the edge). Returns off(), also run
 *  when the calling component goes away. */
export const addBottomRightControl = (node: Node, order = 0): (() => void) => addCornerControl("bottom-end", node, order);
/** The element of the bottom-end page corner (`cornerControls("bottom-end")`), made on first use. */
export const bottomRightControls = (): HTMLElement => cornerControls("bottom-end");
