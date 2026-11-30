// Select: the native drop-down; option values keep their type.
import "./select.css";
import "../../../ui/field.css";
import { computed, effect } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { model, ctl, cx, normOptions, same, formText, type ControlProps, type OptionsProp } from "../../../forms/util.ts";
import { locked } from "../../../ui/behave.ts";

export interface SelectProps<T = unknown> extends ControlProps<T | null> {
  /** [value] or [{ value, label, disabled }]; may be live. A text is a comma-separated list ("Tea, Coffee"). @tr [value] ya da [{ value, label, disabled }]; canlı olabilir. Metin virgülle ayrılmış bir listedir ("Çay, Kahve"). */
  options?: OptionsProp;
  /** Text of the empty first option; false: no empty option (a choice that is never empty, e.g. a language). @tr Boş ilk seçeneğin metni; false: boş seçenek yok (hiç boş kalmayan bir seçim, ör. dil). */
  placeholder?: string | false | undefined;
}

/** The browser's drop-down list, styled like the other fields; option values keep their type (a number stays a number), and an empty first option (`placeholder`) means `null`. */
export function Select<T = unknown>(props: SelectProps<T>): unknown {
  const [get, set] = model<T | null>(props, null);
  const opts = computed(() => normOptions(props.options));
  const skip = (): number => (props.placeholder === false ? 0 : 1);
  const el = h("select", {
    ...ctl(props), class: cx("m-select m-select-field", props.class), disabled: () => locked(props),
    // the option value attribute is the value's text (what a native form submits); the choice is read back by position
    onChange: () => { set((opts()[el.selectedIndex - skip()]?.value as T | undefined) ?? null); },
  }, () => [props.placeholder === false ? null : h("option", { value: "" }, props.placeholder ?? ""), ...opts().map((o) => h("option", { value: formText(o.value), disabled: !!o.disabled }, o.label))]) as HTMLSelectElement;
  effect(() => { const i = opts().findIndex((o) => same(o.value, get())); el.selectedIndex = i < 0 ? (skip() ? 0 : -1) : i + skip(); });
  return el;
}
