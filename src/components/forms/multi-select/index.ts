// MultiSelect: several values picked as chips; a Combobox with `multiple` (static options or async search).
import "./multi-select.css";
import { extend, cx } from "../../../forms/util.ts";
import { Combobox, type ComboboxProps } from "../combobox/index.ts";

export interface MultiSelectProps<T = unknown> extends ComboboxProps<T> {}

/** Picks several values shown as chips in one field: a Combobox with `multiple`, over static options or an async search. The value is an array. */
export const MultiSelect = <T = unknown>(props: MultiSelectProps<T>): unknown => Combobox(extend(props, { multiple: () => true, class: () => cx("m-multiselect", props.class as string) }));
