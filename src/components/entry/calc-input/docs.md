# CalcInput

A number field that is also a small calculator. Type `12*3+4`, `=1,5×4` or `200+18%` and a live "= 40" floats over
the field's end; Enter or leaving the field keeps the result (clamped and rounded), Escape drops the expression. Plain
numbers work as in NumberInput: the locale's way of typing them (`12,5` in Turkish), `min` / `max` / `decimals`,
ArrowUp / ArrowDown steps. The value is a `number` or `null`, never NaN.

```tsx
import { CalcInput } from "march/components/entry/calc-input";

<Field label="Total"><CalcInput bind:value={$total} suffix="₺" decimals={2} /></Field>
<Field label="Length (cm)"><CalcInput bind:value={$len} trigger="=" min={0} /></Field>
```

## Props

| Prop | Type | Default | Notes |
|---|---|---|---|
| `value` / `bind:value` | `number \| null` | `null` | |
| `min`, `max` | number | — | the result is clamped |
| `step` | number | `1` | ArrowUp / ArrowDown |
| `decimals` | number | as typed (≤ 10) | the value is rounded to it |
| `grouping` | boolean | `false` | thousands in the shown value |
| `locale` | string | app locale | how numbers are read and shown |
| `trigger` | `"any"`, `"="` | `"any"` | `"any"`: an operator after a number starts an expression; `"="`: only text that starts with `=` |
| `preview` | `(result, text) => node`, `false` | "= 40" pill | the live result (result `null` while unfinished); `false` hides it (still announced) |
| `motion` | `false` or `{ frames, duration, easing }` | pop-in | the pill's entrance |
| `onCalc` | `(result, text) => void` | — | an expression was committed |
| `prefix`, `suffix` | node | — | as TextInput |
| `placeholder`, `id`, `name`, `disabled`, `readonly`, `required`, `invalid`, `class`, `aria-label` | | — | the props every control takes |

## The calculator

It reads `+ - * / ^` (power, right to left), parentheses, unary signs, `×` `÷` `·` `−`, numbers in the field's locale
and `%`: `x%` is `x/100`, and after `+` or `−` a share of the left side (`200+18%` = 236, `80-25%` = 60). The parser
(`calc(text, readNumber)`, exported) is a recursive descent over the text: no `eval`, no `new Function`; anything else
is refused. It is its own module, loaded the first time an expression is typed.

## Accessibility

The field is a TextInput with `inputmode="decimal"`. Text that is no number and no expression sets `aria-invalid`. The
live result is said through a polite `role="status"` region; the visible pill is `aria-hidden`. Enter on an
expression keeps the result instead of submitting the form; the next Enter submits.

## Composed of

TextInput (the field: prefix, suffix, Field and Form wiring).
