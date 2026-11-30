`options(field)` turns the `options` of a field into one uniform list of `{ value, label, hint }` objects. Authors write
options in whatever form is shortest (`["draft", "live"]`, or `[{ value: "d", label: "Draft" }]`, or a function that
returns either); the code that draws a select, validates a pick or builds a filter wants one shape. This function is
that bridge. `schema()` itself, `<Form>` and `<Table>` use it for you.

## When to use

- You write a custom control or a filter for a `pick` / `multi` field and need the choices as `{ value, label }`: call
  **options** on the field.
- You only need to declare choices: write them in the schema's `options` and never call this.
- You need the options of a table column rather than a schema field: use `table.filterOptions(key)` from `march/table`.

## Parameters

- `f` — anything with an `options` property: a schema field (`Product.field("status")`), a field spec, or `{ options }`.
  `options` may be:
  - an array of plain values (`["draft", "live"]`): each becomes `{ value, label: String(value) }`;
  - an array of objects (`{ value, label?, hint? }`): the label defaults to `String(value)`; `hint` is passed through;
  - a function returning either array. It is called each time `options()` is called, so options can depend on state
    (read a signal inside it and a caller that tracks it updates);
  - nothing: an empty array.

## Returns

A new array of `{ value: unknown, label: string, hint?: unknown }`. Values keep their original type (numbers stay
numbers); labels are always strings. The `pick` and `multi` checks of a schema use the same function and compare the
value with `===`.

## Example

```ts
import { schema, options } from "march/schema";

const Ticket = schema({
  priority: {
    type: "pick",
    options: [{ value: 1, label: "Low" }, { value: 2, label: "High", hint: "Pages the on-call" }],
  },
  // options may come from a function: it runs each time the list is needed
  assignee: { type: "pick", options: () => team.map((m) => ({ value: m.id, label: m.name })) },
});

options(Ticket.field("priority")!);
// [{ value: 1, label: "Low", hint: undefined }, { value: 2, label: "High", hint: "Pages the on-call" }]

// a pick keeps what it is given and compares with ===, so the text "1" is not the number 1
Ticket.validate({ priority: "1" }).errors.priority; // "Choose one of the options"
```

## Common mistakes

- Expecting loose comparison: `1` and `"1"` are different values. Convert the value before it reaches a `pick`.
- Showing the `label` of a value that is not in the list: look the value up first; it may be missing.
- Calling `options()` once and caching the result when the options are a function: call it where you render, so
  changes show.
