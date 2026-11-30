// Schema field type → input component. `inputFor(field)` picks `field.control` (a component or a registered name) or
// the component registered for `field.type`. Add your own with `registerInput("iban", IbanInput)`.
import { TextInput, Textarea, PasswordInput, EmailInput, UrlInput, PhoneInput, NumberInput, IntInput, MoneyInput, PercentInput, Select, Checkbox, Toggle,
  CheckboxGroup, RadioGroup, Segmented, Slider, CodeInput } from "./inputs.ts";
import { lazy, skeleton } from "../dom/lazy.ts";
import type { FieldSpec } from "../schema/index.ts";

/**
 * An input component usable for a schema field: called with the control props (`value`, `setValue`, `onBlur`, `id`, …
 * plus the field's options). Any component taking an object of props fits.
 */
export type InputComponent = { bivarianceHack(props: Record<string, unknown>): unknown }["bivarianceHack"];

// the larger inputs (dates, editors, file upload, pickers) load the first time a form shows one: a form of text fields does not
// download them; an input-sized skeleton holds the place meanwhile
const later = (load: () => Promise<unknown>, pick: string): InputComponent =>
  lazy(load as () => Promise<Record<string, InputComponent>>, { pick, placeholder: () => skeleton("text") }) as unknown as InputComponent;
const dates = () => import("./date.ts"), editors = () => import("./editors.ts");
const DatePicker = later(dates, "DatePicker"), TimeInput = later(dates, "TimeInput"), DateTimeInput = later(dates, "DateTimeInput"), DateRangePicker = later(dates, "DateRangePicker");
const ListEditor = later(editors, "ListEditor"), KeyValueEditor = later(editors, "KeyValueEditor"), JsonEditor = later(editors, "JsonEditor"), MarkdownEditor = later(editors, "MarkdownEditor");
const FileUpload = later(() => import("./file.ts"), "FileUpload");
// the pickers (option lists, search) and the color input too: a form of text fields does not download them
const pickers = () => import("./pickers.ts");
const Combobox = later(pickers, "Combobox"), MultiSelect = later(pickers, "MultiSelect");
const ColorInput = later(() => import("../components/forms/color-input/index.ts"), "ColorInput");

export { IntInput };

const registry = new Map<string, InputComponent | null>(Object.entries({
  text: TextInput, textarea: Textarea, password: PasswordInput, email: EmailInput, url: UrlInput, phone: PhoneInput,
  number: NumberInput, int: IntInput, money: MoneyInput, percent: PercentInput, bool: Checkbox, switch: Toggle,
  date: DatePicker, datetime: DateTimeInput, time: TimeInput, daterange: DateRangePicker,
  pick: Select, select: Select, radio: RadioGroup, segmented: Segmented, combobox: Combobox,
  multi: MultiSelect, checkboxes: CheckboxGroup, list: ListEditor, keyvalue: KeyValueEditor, json: JsonEditor, markdown: MarkdownEditor,
  color: ColorInput, file: FileUpload, code: CodeInput, slider: Slider, hidden: null,
} as Record<string, InputComponent | null>));

/** Controls that render several focusable parts: their <Field> label is not a <label for>. */
export const GROUP_CONTROLS: Set<InputComponent> = new Set<InputComponent>([CheckboxGroup, RadioGroup, Segmented, CodeInput, ListEditor, KeyValueEditor, DateRangePicker]);
/** Controls that render their own label next to the box. */
export const INLINE_LABEL: Set<InputComponent> = new Set<InputComponent>([Checkbox, Toggle]);

/**
 * Register (or replace) the input component a schema form draws for a field `type` or `control` name, for example
 * `registerInput("iban", IbanInput)`; `null` means "draw nothing". Call it before the forms that use it are drawn.
 */
export function registerInput(type: string, Component: InputComponent | null): void { registry.set(type, Component); }

/** The component for a schema field (null for hidden fields). */
export function inputFor(field: FieldSpec): InputComponent | null {
  if (typeof field.control === "function") return field.control as InputComponent;
  const key = (field.control ?? field.type) as string;
  return registry.has(key) ? (registry.get(key) as InputComponent | null) : TextInput;
}
