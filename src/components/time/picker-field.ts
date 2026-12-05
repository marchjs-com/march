// The field of the period pickers in march/time (MonthPicker, WeekPicker): a button that looks like a form field,
// shows the chosen period (or a placeholder) and opens the picker's panel in a Popover; a hidden input carries the
// value when the field has a `name` inside a form. One module so the two pickers share one field, not two copies.
import "./picker-field.css";
import { untrack, type Signal } from "../../core/reactive.ts";
import { h } from "../../dom/h.ts";
import { ctl, cx, type CommonProps } from "../../forms/util.ts";
import { locked } from "../../ui/behave.ts";
import { ownIcon } from "../../ui/parts.ts";
import { Button } from "../actions/button/index.ts";
import { Popover } from "../overlays/popover/index.ts";
import { calendar as calendarIcon } from "../../icons/glyphs/calendar.ts";
import { chevronDown } from "../../icons/glyphs/chevronDown.ts";
import type { IconDef } from "../../icons/svg.ts";

/** What a period picker hands to its field. */
export interface PickerFieldOptions {
  /** The picker's props (id, name, disabled, readonly, invalid, aria-label, class, icon). */
  props: CommonProps & { icon?: unknown };
  /** Class of the field's wrapper ("m-month-pick"). */
  cls: string;
  /** The chosen period as text; "" when empty. */
  text: () => string;
  /** Shown while empty. */
  placeholder: () => string;
  /** Accessible name of the panel. */
  label: () => string;
  /** The value sent with a form (`name`). */
  value: () => string;
  /** Open state, shared with the panel (it closes after a pick). */
  open: Signal<boolean>;
  /** The panel content. */
  panel: () => unknown;
  /** Default icon at the start of the field. */
  icon?: IconDef | undefined;
}

/** A field-looking button with the picker in a Popover; Alt+ArrowDown / ArrowDown open it too. */
export function pickerField(o: PickerFieldOptions): Element {
  const p = o.props;
  const { name: _name, ...attrs } = ctl(p);
  const trigger = h(Button, {
    ...attrs, variant: "secondary", class: cx("m-tpf-field", "m-input"),
    disabled: () => !!p.disabled, "aria-readonly": () => (p.readonly ? "true" : null),
    icon: () => ownIcon(p.icon, o.icon ?? calendarIcon, "m-tpf-icon"), iconEnd: chevronDown,
    onKeyDown: (e: KeyboardEvent) => { if (e.key === "ArrowDown" && !locked(p)) { e.preventDefault(); o.open.set(true); } },
  }, h("span", { class: () => cx("m-tpf-text", !o.text() && "is-empty") }, () => o.text() || o.placeholder()));
  return h("span", { class: () => cx("m-tpf", o.cls, p.disabled && "is-disabled", p.class) },
    h(Popover, {
      trigger, open: () => o.open(), setOpen: (v: boolean) => { if (!v || !untrack(() => locked(p))) o.open.set(v); },
      label: o.label, panelClass: "m-tpf-panel", placement: "bottom-start", children: () => o.panel(),
    }),
    p.name ? h("input", { type: "hidden", name: p.name, value: () => o.value() }) : null);
}
