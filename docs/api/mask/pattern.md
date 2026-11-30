`pattern(src, options?)` builds a mask from a template like `"(999) 999 99 99"`. A mask is the object that turns what a
person types into three things: the display text (`"(555) 123 45 67"`), the raw value (`"5551234567"`, only the
characters the person chose) and whether the field is complete. `pattern` is the kind you will use most: phone numbers,
card numbers, postcodes, plates, codes. Other kinds (`number`, `date`, `text`, `dynamic`) return the same kind of object.

## When to use

- A fixed layout where each position takes a known kind of character: **pattern**.
- A value whose layout depends on what is typed (card brands, country phone formats): `dynamic`.
- Amounts with separators and decimals: `number`. Dates and times: `date`, `time`, `dateTime`.
- Free-length text with filtered characters (an IP address, a slug): `text`.
- In a form you rarely call `pattern` yourself: pass the string to `TextInput mask="…"` or `use:mask`; March compiles
  it for you (see `compile`).

## The pattern language

- `9` a digit, `a` a letter, `A` a letter written in capitals (Turkish `i` becomes `İ`), `*` a letter or a digit.
  Letters are any alphabet. See `TOKENS`.
- `\x` the literal `x` (`\\(` in a JS string for a literal `(`; needed for `9 a A * [ ] { } \`).
- `[ … ]` an optional part: not shown until typed, and a required slot after it is still required.
- `{n}` or `{n,m}` repeats the token before it: `9{4}`, `A{2,3}`.
- Any other character is a literal that appears by itself as the person types.
- Instead of a string you can pass an array of literals and RegExps: `["(", /\d/, /\d/, ")"]`.

## Parameters

- `src` — the template string or array.
- `options.tokens` — extra or replaced tokens. `options.slotChar` — the placeholder of an empty slot (`"_"`).
- `options.template` — the whole template shown for the unfilled part, one character per position (`"GG.AA.YYYY"`).
- `options.accept(raw)` — runs while typing: return `false` to refuse, a string to correct the value.
- `options.check(raw, formatted)` — an error message for a value, or `null`.
- `options.overwrite` — typing in a full mask replaces the next character instead of pushing the rest out.
- `options.prepare(text)` — rewrites pasted or stored text first (strip `+90`, a leading `0`).
- `options.locale` — locale of the letter case (default: the app locale).
- `options.hint`, `inputmode`, `autocomplete`, `dir`, `name`, `toValue`, `fromValue` — metadata and the `maskValue="parsed"`
  conversion. `inputmode` defaults to `"numeric"` when every slot is a digit, `dir` to `"ltr"`.

## Returns

A `Mask` with `format(raw)`, `parse(text)`, `insert(raw, from, to, text)` and `check` (see `compile`). `format` returns
`{ text, raw, complete, pos, rest }`.

## Example

```tsx
import { pattern, formatMask } from "march/mask";
import { TextInput } from "march/ui";

// "A" writes capitals, "9" takes digits, "[ ]" is optional: "34 ABC 123" or "34 AB 1234"
const plate = pattern("99 AA[A] 9{2,4}", { name: "plate" });
plate.format("34abc123").text;       // "34 ABC 123"

function Vehicle() {
  let $plate = "";
  return <TextInput aria-label="Plate" bind:value={$plate} mask={plate} />;   // $plate holds the raw "34ABC123"
}
```

## Common mistakes

- Using `0` for digits: only `9` is a digit token. A `0` is a literal.
- Forgetting to escape a token letter you want literally (`"A"` means a capital letter, not the character "A").
- Building a pattern inside a component body for every render; keep it in a module constant so it is compiled once.
- Reading `text` and expecting the raw value: store `raw`, display `text`.
