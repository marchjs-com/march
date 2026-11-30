`format(message, values, locale?)` fills an ICU-style message with values and returns the finished text. It is the engine
behind `t()`: `t("cart.items", { n: 3 })` looks the message up and then calls `format`. Call it yourself when the message
does not come from a catalog (text from a server, a message stored in a database, a unit test) or when you need a
specific locale rather than the active one.

## When to use

- You have a message string and values and want the text now: **format**.
- The message lives in your translations and should follow the active language reactively: use **t**.
- A single number or date with no surrounding sentence: `Intl.NumberFormat` / `Intl.DateTimeFormat` directly is simpler.

## Parameters

- `msg` — the message. Plain text with placeholders in braces.
- `vals` — an object of values by name (`{ n: 3, name: "Ada" }`). For `t` with a tagged template the names are `0`, `1`…
- `loc` — the locale used for plural rules and number/date formats; default: the active locale (read without tracking).

Supported placeholders:

- `{name}` — the value as a string. A missing value leaves the placeholder as written (`{name}`).
- `{n, plural, =0 {none} one {# item} other {# items}}` — picks by the locale's plural rule (`Intl.PluralRules`); an
  exact `=N` branch is tried first; `#` becomes the number formatted for the locale; `other` is the fallback.
  `selectordinal` works the same with ordinal rules (1st, 2nd…).
- `{g, select, female {…} male {…} other {…}}` — picks by the value's text.
- `{n, number}`, `{n, number, percent}`, `{n, number, integer}`, `{n, number, currency/EUR}` — locale number formats.
- `{d, date, short|medium|long|full}` and `{d, time, …}` — a `Date`, timestamp or date string; `medium` by default; an
  invalid date gives an empty string.

Branches may contain further placeholders (`one {# {thing}}`). Apostrophes are plain characters (`"It's"` stays as is),
and a `{` that is not a valid placeholder stays in the text.

## Returns

The finished string.

## Example

```ts
import { format } from "march/i18n";

const msg = "{n, plural, =0 {Your cart is empty} one {# item, {total, number, currency/USD}} other {# items, {total, number, currency/USD}}}";

format(msg, { n: 0, total: 0 });          // "Your cart is empty"
format(msg, { n: 3, total: 59.9 }, "en"); // "3 items, $59.90"
format("Hello {name}", {});               // "Hello {name}" (a missing value stays as written)
```

## Common mistakes

- Forgetting the `other` branch of a plural or select: a value that matches nothing gives an empty string.
- Using ICU apostrophe quoting to escape braces; March does not quote.
- Expecting `format` to be reactive: it computes once. Use `t()` inside JSX to follow language changes.
