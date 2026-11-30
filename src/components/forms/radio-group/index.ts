// RadioGroup: radio buttons; the value is the chosen option value.
import "./radio-group.css";
import { h } from "../../../dom/h.ts";
import { model, ctl, uid, normOptions, same, formText, labelledBy, useField, type ControlProps, type OptionsProp } from "../../../forms/util.ts";
import { inputOf } from "../../../forms/affix.ts";
import { colorAttr } from "../../../theme/colors.ts";
import { choiceBox, choiceText, itemColor, groupClass, type ChoiceGroupLook } from "../../../forms/choice.ts";
import { locked } from "../../../ui/behave.ts";

export interface RadioGroupProps<T = unknown> extends ControlProps<T | null>, ChoiceGroupLook {
  /** The choices: `[value]`, `[{ value, label, hint?, icon?, meta?, disabled? }]` or a comma-separated text ("S, M, L"). @tr Seçenekler: `[value]`, `[{ value, label, hint?, icon?, meta?, disabled? }]` ya da virgülle ayrılmış metin ("S, M, L"). */
  options?: OptionsProp;
  /** Lays the options out in a row instead of a column. @tr Seçenekleri sütun yerine yan yana dizer. */
  inline?: boolean | undefined;
}

/** One choice among options that all stay visible, drawn as radios, chips, cards or joined segments; the value is the chosen option's own value. */
export function RadioGroup<T = unknown>(props: RadioGroupProps<T>): unknown {
  const [get, set] = model<T | null>(props, null);
  const field = useField();
  const baseId = props.id ?? field?.id ?? uid("m-rg");
  const name = props.name ?? baseId;
  const c = ctl(props);
  return h("div", { role: "radiogroup", class: () => groupClass(props, "radio"), "aria-labelledby": labelledBy(props), "aria-label": c["aria-label"], "aria-describedby": c["aria-describedby"], "aria-invalid": c["aria-invalid"] },
    () => normOptions(props.options).map((o, i) => h("label", { class: "m-check", "data-m-color": () => itemColor(props.colors, i) },
      h("input", {
        type: "radio", class: "m-check-input", id: i ? `${baseId}-${i}` : baseId, name, value: formText(o.value), onBlur: props.onBlur,
        checked: () => same(get(), o.value), disabled: () => (locked(props) || !!o.disabled),
        onChange: (e: Event) => { if (inputOf(e).checked) set(o.value as T); },
      }),
      choiceBox("radio", props),
      choiceText(o.label, o.hint, o["icon"], props.variant, o["meta"]))));
}
