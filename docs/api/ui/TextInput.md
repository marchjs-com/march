`TextInput` is the single-line text field of March: a name, a title, a search term, a code. It renders a real
`<input>` with the theme's frame, focus ring and error look, and it connects itself to the rest of a form: inside a
`<Field>` it takes the field's id, label, hint and error; alone it can show its own error line. You hand it a value
(usually with `bind:value`) and read the text back from the same signal. With `mask` it can also format while typing
(phone numbers, card numbers, IBANs, dates, money) without you writing any key handling.

## When to use

- Short free text on one line: **TextInput**.
- An e-mail address or a web address: **EmailInput** / **UrlInput** (the same control with the right keyboard,
  autocomplete and trimming).
- A password: **PasswordInput** (show / hide button, `current-password` autocomplete).
- Several lines (a description, JSON): **Textarea**.
- A number with steppers, min / max and locale separators: **NumberInput**; a phone number: **PhoneInput**.
- Filtering a list with a debounce, clear button and "/" shortcut: **SearchBox**.
- Picking from a known list while typing: **Combobox**.

## How it works

The component runs once and returns the input (or a wrapper around it). The value model accepts every March style:
`bind:value={$name}` (two-way), a signal passed as `value`, a live `value` plus `onChange`, or a plain starting
`value` (uncontrolled). Every keystroke writes the new text; `onChange(text)` is called with it. When the value
changes from outside, the input is updated only if its text differs, so the caret never jumps.

- `transform(v)` rewrites the typed text before it becomes the value (`(v) => v.toUpperCase()`). It is not used with
  `mask` (the mask decides the value there).
- `prefix` / `suffix` wrap the input in a `span.m-affix` and draw text or a node inside the same frame ("₺", "kg", an
  icon). `class` then goes on that wrapper, not on the input.
- Inside `<Field>` the id, `aria-invalid` and `aria-describedby` come from the field. Without a field, give `error`:
  while it has text the input is invalid and the text shows in a `role="alert"` line under it, linked with
  `aria-describedby`. `errorSpace` keeps that line's height while it is empty so the layout does not jump.
- `mask` loads the mask code (march/mask) the first time a masked TextInput is created, so plain inputs never download
  it. The caret stays in place over literals, paste and Android keyboards work, and the mask's own errors (an invalid
  card number, a date that does not exist) mark the input invalid.

## Props

- `value` / `bind:value` — the text, `string`, default `""`. With `mask` see `maskValue`.
- `onChange` — `(text) => void`, called on every change.
- `type` — the input type, default `"text"` (`"search"`, `"tel"`…).
- `placeholder`, `autocomplete`, `inputmode`, `maxLength` / `minLength`, `spellcheck`, `autofocus`, `readonly` —
  passed to the `<input>`; `placeholder` and `readonly` may be live.
- `prefix` / `suffix` — text or a node inside the frame, before / after the text.
- `transform` — `(v) => string`, rewrites typed text (ignored with `mask`).
- `error` — `string | null` or an accessor: the input's own error text when it has no `<Field>`. Pass `null` or `""`
  while there is no error. `errorSpace` — `true` reserves the error line's height.
- `onKeyDown`, `onPaste` — handlers of the input; `preventDefault()` in `onPaste` keeps the pasted text out.
- `ref` — `(el) => void`, called with the `<input>` element.
- `mask` — a pattern (`"(999) 999 99 99"`: `9` digit, `a` letter, `A` capital, `*` either, `[ ]` optional, `{n,m}`
  repeats), an array of literals and RegExps, a preset (`cardNumber()`, `iban()`, `date()`, `money()`) or a function.
- `maskValue` — what the value holds: `"raw"` (default, `"5551234567"`), `"masked"` (`"(555) 123 45 67"`) or
  `"parsed"` (a number, an ISO date).
- `maskPlaceholder` — `"lazy"` (default), `"eager"` (`(___) ___ __ __`), `"ghost"`, `"none"`.
- `maskMotion`, `maskDone`, `maskHint`, `maskLabels` — the mask's animations, the check mark of a complete value, the
  format hint for screen readers and the "Complete" announcement; each can be turned off or replaced.
- `onMaskState(state)` / `onComplete(state)` — `{ text, raw, complete, error, value, name }` on every change / each
  time the value becomes complete (`name`: card type, country).
- Common control props: `id`, `name`, `disabled`, `required`, `invalid`, `describedby`, `aria-label`, `onFocus`,
  `onBlur`, `class`.

## Events

`onChange(text)` on every change, `onKeyDown(e)`, `onPaste(e)`, `onFocus(e)`, `onBlur(e)`, and with a mask
`onMaskState` and `onComplete`. Enter is not handled by TextInput: inside a `<form>` the browser submits the form.

## Example

```tsx
import { TextInput, Field } from "march/ui";
import { Icon, search } from "march/icons";
import { iban } from "march/mask/presets";

function BillingForm() {
  let $company = "";
  let $code = "";
  let $iban = "";
  // a standalone input shows its own error line
  const $codeError = $code && !/^[A-Z]{3}\d{3}$/.test($code) ? "Use three letters and three digits" : null;
  return <div>
    <Field label="Company"><TextInput bind:value={$company} prefix={<Icon of={search} />} /></Field>
    <TextInput bind:value={$code} aria-label="Coupon" transform={(v) => v.toUpperCase()}
      error={$codeError} errorSpace maxLength={6} />
    {/* formats while typing; the value stays the raw characters */}
    <Field label="IBAN"><TextInput bind:value={$iban} mask={iban()} /></Field>
  </div>;
}
```

## Accessibility and keyboard

It is a native `<input>`: it gets its name from the `<label for>` of its Field or from `aria-label`, and errors are
tied with `aria-invalid` and `aria-describedby`. Prefix and suffix are plain text next to the input. With a mask,
screen readers hear the format hint, errors and completion, not each keystroke, and undo / redo keep working.

## Common mistakes

- Destructuring or reading the signal once: `value={$name.peek()}` does not follow changes; use `bind:value={$name}`.
- Giving `value={$name}` without `bind:` or `onChange`: the input shows the text but your signal is never written.
- Expecting `transform` to run on a masked input: with `mask` the mask shapes the value.
- Putting `class` on a TextInput with a prefix and styling it as the input: the class is on the wrapper there.
- Giving both a Field `error` and the input's own `error`: inside a Field let the Field show the error.
