`mask` is an action that formats what the user types into an `<input>` as they type it: a phone number as
`(555) 123 45 67`, a card number in groups of four, a date as `31/12/2026`. Characters that do not fit the pattern are
refused, the caret stays where the user expects it, and a refused character gives the field a short sideways shake so
the user sees that the key was heard but not accepted. The work is done by the `march/mask` engine; this behavior wires
it to an input with `use:`.

## When to use

- A plain `<input>` that needs a fixed shape (phone, card, IBAN, postal code, licence plate, date, time): **use:mask**.
- A `TextInput` component: it takes the same thing as its `mask` prop, so you do not use the action yourself.
- Free-form text, or a value you validate after typing: no mask; show the error after the user leaves the field.
- Building or combining masks, formatting values outside an input (a table cell, the server): the `march/mask` module
  (`formatMask`, `unmask`, presets such as `cardNumber()`).

## How it works

`mask(el, arg)` attaches the masking engine to the input and returns the cleanup. `arg` is either a mask on its own or
an options object with a `mask` key:

- A **mask** is a pattern string (`"(999) 999 99 99"`: `9` a digit, `a` a letter, `A` a capital letter, `*` a letter
  or digit; anything else is a fixed character the user need not type), an array of strings and RegExps, a compiled
  mask or a preset (`phoneTR()`, `cardNumber()`…), or a `{ mask, …pattern options }` object.
- `mask` may also be a **signal** of a mask: when it changes, the field switches masks and keeps the digits already
  entered where they fit (a country picker that changes the phone format).

Options (besides `mask`) are those of the engine:

- `placeholder` — `"lazy"` (default: fixed characters appear as you type), `"eager"` (the whole template is shown,
  `(___) ___`), `"ghost"` (like lazy; the caller draws the rest faded) or `"none"`.
- `value` — what `onChange` receives: `"raw"` (default, the typed characters only: `5551234567`), `"masked"` (the field
  text) or `"parsed"` (a number or ISO date for number and date masks).
- `onChange(value, state)`, `onComplete(state)` (every required slot just filled), `onReject(text, state)` (characters
  refused), `onUpdate(prev, next, cause)` (after every change).
- `history` — the field's own undo and redo (default true).
- `motion` — the refusal shake: `false` turns it off, a function `(el) => …` plays your own animation instead. The
  shake is skipped when the user prefers reduced motion.
- `ref(controller)` — receives the controller: `state()`, `set(value)`, `setMask(spec)`, `undo()`, `redo()`,
  `mask()`, `destroy()`.

It handles typing, deleting, paste, Android keyboards (`beforeinput`) and IME composition, so you do not write key
handlers.

## Example

```tsx
import { mask } from "march/behaviors/mask";
import { cardNumber } from "march/mask/presets";

function Payment() {
  let $phone = "";
  let $complete = false;
  return <form>
    {/* a pattern: the digits the user typed (raw) arrive in onChange */}
    <input type="tel" inputmode="numeric" placeholder="(555) 123 45 67"
      use:mask={{ mask: "(999) 999 99 99", onChange: (raw) => { $phone = String(raw); }, onComplete: () => { $complete = true; } }} />
    {/* a preset, with the whole template visible and no shake */}
    <input inputmode="numeric" autocomplete="cc-number"
      use:mask={{ mask: cardNumber(), placeholder: "eager", motion: false }} />
    <button disabled={!$complete}>Pay</button>
  </form>;
}
```

## Common mistakes

- Sending the masked text to your server when you wanted the digits: the default `onChange` value is `"raw"`; choose
  `value: "masked"` only when you need the formatting.
- Using it on non-text inputs (`type="number"`, `type="date"`): the browser controls those; use `type="text"` with
  `inputmode`.
- Changing the pattern by replacing the whole input: pass a signal as `mask`, or call `setMask` on the controller.
- Treating a masked field as validated: complete values and the blur state are in `state().error`.
