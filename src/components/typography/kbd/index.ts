// Kbd (march/ui). Folder: src/components/typography/kbd/.
import "./kbd.css";
import { h } from "../../../dom/h.ts";
import { formatKey } from "../../../ui/key-label.ts";
import { val, cx, type MaybeFn, type ClassProp } from "../../../ui/util.ts";

export interface KbdProps {
  /** A shortcut (`mod`, `shift`, `alt`, `ctrl` + key), written for the platform: "mod+k" → Ctrl+K / ⌘K. @tr Kısayol (`mod`, `shift`, `alt`, `ctrl` + tuş), platforma göre yazılır: "mod+k" → Ctrl+K / ⌘K. */
  keys?: MaybeFn<string>;
  /** Your own class next to `m-kbd`. @tr `m-kbd`'nin yanına kendi sınıfın. */
  class?: ClassProp;
  /** Plain key text when `keys` is not given. @tr `keys` verilmediğinde düz tuş metni. */
  children?: unknown;
}
/**
 * A keyboard key or shortcut drawn as a key cap in a real `<kbd>`. With `keys` the shortcut is written for the
 * platform: `<Kbd keys="mod+k" />` shows ⌘K on a Mac and Ctrl+K elsewhere; `<Kbd>Esc</Kbd>` shows the text as is.
 */
export function Kbd(props: KbdProps): Element {
  const cls = (): string => cx("m-kbd", val(props.class));
  if (props.keys) return h("kbd", { class: cls }, () => formatKey(val(props.keys ?? "")));
  return h("kbd", { class: cls }, props.children);
}
