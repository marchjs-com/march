// CheckboxGroup: several checkboxes; the value is the array of checked option values.
import "./checkbox-group.css";
import { untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { model, ctl, uid, normOptions, same, labelledBy, useField, type ControlProps, type OptionsProp } from "../../../forms/util.ts";
import { inputOf } from "../../../forms/affix.ts";
import { colorAttr } from "../../../theme/colors.ts";
import { choiceBox, choiceText, itemColor, groupClass, type ChoiceGroupLook } from "../../../forms/choice.ts";
import { locked } from "../../../ui/behave.ts";
export type { ChoiceGroupLook };

export interface CheckboxGroupProps<T = unknown> extends ControlProps<T[]>, ChoiceGroupLook {
  /** [{ value, label, hint?, icon?, meta?, disabled? }] (icon, hint and meta — a price or badge — show in the card variant), `[value]` or a comma-separated text ("Mon, Tue, Wed"). @tr [{ value, label, hint?, icon?, meta?, disabled? }] (icon, hint ve meta — fiyat ya da rozet — card görünümünde görünür), `[value]` ya da virgülle ayrılmış metin ("Pzt, Sal, Çar"). */
  options?: OptionsProp;
  /** Lays the options out in a row instead of a column. @tr Seçenekleri sütun yerine yan yana dizer. */
  inline?: boolean | undefined;
}

/** A list of options drawn as checkboxes where any number can be ticked; the value is the array of the ticked option values (in click order). */
export function CheckboxGroup<T = unknown>(props: CheckboxGroupProps<T>): unknown {
  const [get, set] = model<T[]>(props, []);
  const field = useField();
  const baseId = props.id ?? field?.id ?? uid("m-cbg");
  const c = ctl(props);
  return h("div", { role: "group", class: () => groupClass(props, "checkbox"), "aria-labelledby": labelledBy(props), "aria-label": c["aria-label"], "aria-describedby": c["aria-describedby"], "aria-invalid": c["aria-invalid"] },
    () => normOptions(props.options).map((o, i) => h("label", { class: "m-check", "data-m-color": () => itemColor(props.colors, i) },
      h("input", {
        type: "checkbox", class: "m-check-input", id: i ? `${baseId}-${i}` : baseId, name: props.name, onBlur: props.onBlur,
        checked: () => (get() ?? []).some((x) => same(x, o.value)), disabled: () => (locked(props) || !!o.disabled),
        onChange: (e: Event) => { const cur = (untrack(get) ?? []).filter((x) => !same(x, o.value)); set(inputOf(e).checked ? [...cur, o.value as T] : cur); },
      }),
      choiceBox("checkbox", props),
      choiceText(o.label, o.hint, o["icon"], props.variant, o["meta"]))));
}
