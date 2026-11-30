`deepEqual(a, b)` tells you whether two edited values are "the same content", looking inside objects and arrays instead of
comparing references. The form engine uses it to decide whether a form is **dirty** (changed from what was loaded) and which
fields to send as `changed`; you can use it for any "did the user actually change anything?" check.

## When to use

- Comparing an edited draft with the saved record: `deepEqual(draft, saved)`.
- Deciding whether to enable a Save button or warn about leaving: negate it.
- Comparing two primitives: just use `===`. Comparing class instances, Maps or Dates by content: this is not the tool (see rules).

## Parameters

- `a`, `b`: any values.

## Returns

`true` when they are equal under these rules, otherwise `false`:

- Identical values (`Object.is`), so `NaN` equals `NaN` and `0` does not equal `-0`.
- `null`, `undefined` and the empty string `""` all count as equal to each other: an empty form input and a missing
  value are not a "change".
- Two **plain objects** are equal when they have the same keys and each value is deeply equal; two **arrays** when they have
  the same length and items in the same order. An array is never equal to an object.
- Everything else (Dates, Files, Maps, class instances, functions) is equal only if it is the **same object**.

## Example

```ts
import { deepEqual } from "march/ui";

deepEqual({ a: [1, 2] }, { a: [1, 2] });        // true
deepEqual({ name: "" }, { name: null });         // true: empty is empty
deepEqual({ a: 1, b: 2 }, { b: 2, a: 1 });       // true: key order does not matter
deepEqual([1, 2], [2, 1]);                       // false: array order does
deepEqual(new Date(0), new Date(0));             // false: two different Date objects
deepEqual(0, "");                                 // false: only null, undefined and "" are empty

// Enable Save only when something really changed
let $draft = { title: "Hello", tags: ["a"] };
const saved = { title: "Hello", tags: ["a"] };
const canSave = () => !deepEqual($draft, saved);
```

## Common mistakes

- Expecting `0` or `false` to equal an empty value: only `null`, `undefined` and `""` are treated as empty.
- Comparing Dates: compare `.getTime()` yourself first, or store dates as ISO strings (March's date inputs do).
- Using it as a general-purpose equality for data where `null` and `""` differ in meaning.
