`CodeInput` is the row of small boxes where a person types a one-time code from an SMS or an e-mail, a PIN, or a short
invitation code, one character per box. It handles everything those boxes need in practice: the cursor jumps to the
next box as you type, Backspace goes back, a pasted or autofilled code spreads over all boxes, characters that do not
belong (a letter in a numeric code) are refused, and `onComplete` fires once when the last box is filled so you can
verify without a submit button. The value is one plain string (`"482913"`).

## When to use

- A fixed-length verification code, PIN or pairing code: **CodeInput**.
- A password or a code of unknown length: **PasswordInput** or **TextInput**.
- A free-form value with a pattern (an IBAN, a phone number): **TextInput** with a mask, or **PhoneInput**.

## How it works

The component runs once and draws `length` native `<input>` boxes inside a `<div role="group" dir="ltr">` (codes read
left to right in every language). An internal signal holds one character per box; the value you bind is those
characters joined.

- **Typing.** Each box keeps at most one character. A typed character is cleaned by `march/mask` (digits from other
  keyboards such as Arabic-Indic or full-width become 0–9; letters become capitals in the app's locale, so Turkish
  `i` → `İ`), written, given a short "pop", and focus moves to the next box. Typing over a filled box replaces it.
- **Paste and autofill.** Pasting into any box fills from that box onwards; a text as long as the code (or longer)
  fills from the first box; extra characters are cut. The first box has `autocomplete="one-time-code"`, so iOS and
  Android offer the code from an SMS.
- **Keys.** Backspace in an empty box clears the previous one and moves there; ← → move between boxes; focusing a box
  selects its character.
- **Completion.** When every box is filled, `onComplete(code)` runs once for that code; it runs again only after the
  code changes and is complete again.
- **Outside changes.** Setting the bound value (for example to `""` after a failed check) refills the boxes.
- `length`, `pattern`, `uppercase`, `groups`, `separator` and `colors` are read once, when the component is created.

## Props

- `value` / `bind:value` — the code as a string. Default `""`.
- `length` — number of boxes, clamped to 3–12. Default `6`.
- `pattern` — `"numeric"` (default: digits, numeric keypad, `pattern="[0-9]*"`), `"alpha"` (letters only) or
  `"alphanumeric"`.
- `uppercase` — turn letters into capitals. Default `true` unless the pattern is numeric.
- `groups` — visual groups with a separator: `[3, 3]` → `123 – 456`; a number is the boxes per group (`3` on six
  boxes is `[3, 3]`). Only the look changes, never the value.
- `separator` — the mark between groups: `false` keeps only the gap; a node, text or `() => node` replaces the dash.
- `mask` — hide the characters (the boxes become `type="password"`) for PINs; may be an accessor, for a "show" button.
- `colors` — `"single"` (the accent colour, or `m:color`), `"brand"` (the four HADİ colours in turn), `"palette"`
  (the theme's categorical colours) or your own list of colour tokens. The HADİ theme uses `"brand"` by default.
- `font` — `"display"` (the theme's display face), `"mono"` or `"body"`.
- `size` — `"sm"`, `"md"` (default), `"lg"`. Boxes shrink on narrow screens instead of overflowing.
- `variant` — `"outline"` (default), `"filled"` or `"underline"`.
- `animate` — `true` (default; skipped under reduced motion), `false`, or `(box) => void` to run your own motion.
- `boxLabel(position, length)` — accessible name of each box. Default "Character 2 of 6".
- `autofocus` — focus the first box on mount.
- `onComplete(code)` — called once when all boxes are filled.
- `disabled`, `readonly`, `required`, `invalid`, `name`, `aria-label`, `labelledby`, `describedby`, `id`, `onBlur`,
  `class` — the common control props: `disabled` / `readonly` / `required` / `invalid` / `onBlur` go on every box, the
  label (`aria-label`, `labelledby`) and description on the group, and `name` on a hidden input that carries the whole
  code into a native form.

## Events

`onChange(code)` on every change (also while incomplete), `onComplete(code)` when full, `onBlur` from each box.

## Example

```tsx
import { CodeInput } from "march/ui";
import { Field } from "march/forms";

function VerifyPhone(props: { check: (code: string) => Promise<boolean> }) {
  let $code = "";
  let $wrong = false;
  let $busy = false;
  const verify = async (code: string) => {
    $busy = true;
    const ok = await props.check(code);
    $busy = false;
    // a wrong code: mark the field and empty the boxes for a new try
    if (!ok) { $wrong = true; $code = ""; }
  };
  return <Field label="Code we sent you" group error={$wrong ? "That code did not match" : null}>
    <CodeInput bind:value={$code} length={6} groups={[3, 3]} autofocus
      invalid={$wrong} disabled={$busy}
      onChange={() => { $wrong = false; }} onComplete={verify} />
  </Field>;
}
```

## Accessibility and keyboard

The boxes form a `role="group"` that the surrounding `Field` labels; each box has its own name ("Character 2 of 6",
change it with `boxLabel` for other languages). Every box is a native input in the Tab order, so screen-reader users can
move with Tab as well as with ← →. `invalid` sets `aria-invalid` on each box. Phones show the numeric keypad for the
numeric pattern, and the first box accepts the operating system's one-time-code suggestion.

## Common mistakes

- Verifying in `onChange`: it fires for every character. Use `onComplete`.
- Expecting each box to post under `name`: the boxes carry no `name`. With `name` a hidden input holds the joined code,
  so `FormData` has one field with the characters typed so far.
- Changing `length` or `groups` after creation: they are read once; draw a new CodeInput instead.
- Storing the code as a number: `"012345"` would lose its leading zero. Keep it a string.
