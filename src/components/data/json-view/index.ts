// JsonView: collapsible read-only JSON tree (march/ui). Folder: src/components/data/json-view/. Nested lists whose
// objects and arrays are disclosure buttons (aria-expanded), not an ARIA tree: Tab and Enter / Space work as for buttons.
import "./json-view.css";
import { signal, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t } from "../../../core/i18n.ts";
import { val, cx, type MaybeFn, type ClassProp } from "../../../ui/util.ts";
import { Chevron } from "../../actions/chevron/index.ts";

/** Texts JsonView writes itself. */
export interface JsonViewLabels {
  /** After the count of a closed array ("3 items"). */
  items: string;
  /** After the count of a closed object ("3 keys"). */
  keys: string;
  /** Stands in for a circular reference. */
  circular: string;
}
type Arrow = boolean | ((open: () => boolean) => unknown) | undefined;
interface NodeOptions { openDepth: number; labels: Partial<JsonViewLabels> | undefined; arrow: Arrow; describe: ((value: unknown) => string | null | undefined) | undefined; opened: Map<string, boolean> }

// `path` names the node across rebuilds: a new value keeps what was opened or closed by hand
function jsonNode(key: string | number | null, value: unknown, depth: number, o: NodeOptions, seen: Set<object>, path = ""): Element {
  const keyEl = key != null && [h("span", { class: "m-json-key" }, typeof key === "number" ? String(key) : JSON.stringify(key)), h("span", { class: "m-json-punct" }, ": ")];
  // a value the owner names itself (a function, an element, a signal): its text, as a leaf
  const own = o.describe?.(value);
  if (own != null) return h("li", { class: "m-json-row" }, keyEl, h("span", { class: "m-json-own" }, own));
  if (value === null || typeof value !== "object") {
    const type = value === null ? "null" : typeof value;
    const text = type === "string" ? JSON.stringify(value) : type === "undefined" ? "undefined" : type === "bigint" ? `${value as bigint}n` : String(value);
    return h("li", { class: "m-json-row" }, keyEl, h("span", { class: `m-json-${type}` }, text));
  }
  if (seen.has(value)) return h("li", { class: "m-json-row" }, keyEl, h("span", { class: "m-json-null" }, o.labels?.circular ?? "[circular]"));
  seen.add(value);
  const arr = Array.isArray(value);
  const entries: [string | number, unknown][] | null = arr ? (value as unknown[]).map((v, i) => [i, v]) : value instanceof Date ? null : Object.entries(value);
  if (!entries) return h("li", { class: "m-json-row" }, keyEl, h("span", { class: "m-json-string" }, JSON.stringify(value)));
  const open = signal(o.opened.get(path) ?? depth < o.openDepth);
  const [ob, cb] = arr ? ["[", "]"] : ["{", "}"];
  const kids = (): Element[] => untrack(() => entries.map(([k, v]) => jsonNode(k, v, depth + 1, o, new Set(seen), `${path}/${JSON.stringify(k)}`)));
  return h("li", { class: "m-json-row" },
    h("button", { type: "button", class: cx("m-json-toggle", o.arrow === false && "is-plain", typeof o.arrow === "function" && "is-own"), "aria-expanded": () => String(open()), onClick: () => { open.update((x) => !x); o.opened.set(path, open.peek()); } },
      // the arrow: a Chevron that follows the button's aria-expanded; an own one is drawn for the state it reads
      o.arrow === false ? null : typeof o.arrow === "function" ? h(Chevron, { class: "m-json-arrow", open: false, motion: false, icon: () => (o.arrow as (open: () => boolean) => unknown)(open) }) : h(Chevron, { class: "m-json-chev" }),
      keyEl, h("span", { class: "m-json-punct" }, ob),
      () => (open() ? null : h("span", { class: "m-json-more" }, ` ${entries.length} ${arr ? o.labels?.items ?? t`items` : o.labels?.keys ?? t`keys`} ${cb}`))),
    () => open() && [h("ul", { class: "m-json-list" }, kids()), h("span", { class: "m-json-punct" }, cb)]);
}
export interface JsonViewProps {
  /** The value to show as a tree (any JSON-like value). @tr Ağaç olarak gösterilecek değer (JSON benzeri herhangi bir değer). */
  value: MaybeFn<unknown>;
  /** Initially expanded depth (default 1). @tr Başta açık olan derinlik (varsayılan 1). */
  open?: number;
  /** Your own texts: `{ items, keys, circular }`. @tr Kendi metinleriniz: `{ items, keys, circular }`. */
  labels?: Partial<JsonViewLabels> | undefined;
  /** The open / close arrow: true (default), false, or `(open) => node` (`open()` is live). @tr Aç / kapa oku: true (varsayılan), false ya da `(open) => node` (`open()` canlıdır). */
  arrow?: boolean | ((open: () => boolean) => unknown) | undefined;
  /** Accessible name of the tree. @tr Ağacın erişilebilir adı. */
  label?: MaybeFn<string | undefined>;
  /** Your text for a value that is not JSON (a function, an element, a class instance): a string shows it as a leaf, null leaves it to JsonView. @tr JSON olmayan bir değer (fonksiyon, öge, sınıf örneği) için metniniz: string onu yaprak olarak gösterir, null JsonView'a bırakır. */
  describe?: ((value: unknown) => string | null | undefined) | undefined;
  /** Extra CSS classes on the tree. @tr Ağaca eklenen CSS sınıfları. */
  class?: ClassProp;
}
/** A collapsible, read-only JSON tree for inspecting API responses, settings and logs: coloured values, counts on
 *  closed objects and arrays, circular references marked. `<JsonView value={obj} open={2} />` */
export function JsonView(props: JsonViewProps): Element {
  const opened = new Map<string, boolean>();
  return h("div", { class: () => cx("m-json", val(props.class)) },
    h("ul", { class: "m-json-list m-json-root", "aria-label": () => val(props.label) ?? null }, () => { const v = val(props.value); return untrack(() => jsonNode(null, v, 0, { openDepth: props.open ?? 1, labels: props.labels, arrow: props.arrow, describe: props.describe, opened }, new Set())); }));
}
