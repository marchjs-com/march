// KeyValue (march/ui). Folder: src/components/data/key-value/. Every row is a StatTile as a term (dt / dd) with
// a text value: the label, value and hint typography is the tile's.
import "./key-value.css";
import { h } from "../../../dom/h.ts";
import { val, cx, type MaybeFn, type ClassProp } from "../../../ui/util.ts";
import { StatTile } from "../stat-tile/index.ts";

const PARTS = { label: "m-kv-label", value: "m-kv-value", hint: "m-kv-hint" };

/** A KeyValue row. */
export interface KeyValueItem { label: MaybeFn<unknown>; value: MaybeFn<unknown>; hint?: MaybeFn<unknown>; hidden?: MaybeFn<boolean> }
export interface KeyValueProps {
  /** Rows, or an object (keys become labels). @tr Satırlar ya da bir nesne (anahtarlar etiket olur). */
  items: MaybeFn<readonly KeyValueItem[] | Record<string, unknown> | null | undefined>;
  /** Number of columns the rows flow into (2 to 4; default one). @tr Satırların dağıldığı sütun sayısı (2 ile 4 arası; varsayılan tek sütun). */
  columns?: number;
  /** Shown for null / "" values (default "—"). @tr null / "" değerler için gösterilir (varsayılan "—"). */
  empty?: unknown;
  /** Extra CSS classes on the list. @tr Listeye eklenen CSS sınıfları. */
  class?: ClassProp;
}
/**
 * A definition list (`<dl>`) of label / value pairs for the details of one record, in one to four columns; rows come
 * from an array or a plain object, and empty values show a placeholder. `<KeyValue items={{ Plan: "Business" }} />`
 */
export function KeyValue(props: KeyValueProps): Element {
  const items = (): readonly KeyValueItem[] => { const v = val(props.items); return Array.isArray(v) ? v : Object.entries(v ?? {}).map(([label, value]) => ({ label, value })); };
  return h("dl", { class: () => cx("m-kv", (props.columns ?? 0) > 1 && `m-kv-cols-${Math.min(props.columns ?? 0, 4)}`, val(props.class)) },
    () => items().filter((x) => !val(x.hidden)).map((x) => h(StatTile, {
      class: "m-kv-row", term: true, emphasis: "text", align: "start", order: "label", hintIn: "value", partClass: PARTS,
      label: () => val(x.label), value: () => { const v = val(x.value); return v == null || v === "" ? (props.empty ?? "—") : v; },
      hint: x.hint == null ? undefined : () => val(x.hint),
    })));
}
