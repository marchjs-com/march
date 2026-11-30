`clone(value)` makes an independent copy of a plain value so you can change the copy without touching the original. It
copies plain objects and arrays all the way down. It is the copy the form engine uses to keep the "initial" values apart
from the values being edited, and you can use it whenever you hand a record to something that will mutate it.

## When to use

- You pass saved data into a form, an editor or a draft state and must be able to compare or reset it later: copy first.
- A signal holds an object and you want an edited draft: `let $draft = clone(saved)`.
- Comparing the draft with the original afterwards: `deepEqual(draft, saved)`.
- Data that includes class instances, Dates, Files or Maps: `clone` keeps those by reference (see below); use
  `structuredClone` when you truly need to duplicate them.

## Parameters

- `v`: any value. Reactive stores and proxies are unwrapped to their raw data first, so you get plain data, not a proxy.

## Returns

A deep copy when `v` is a plain object (`{}`-like or with no prototype) or an array, with the same rule applied to each
property and item. Anything else (numbers, strings, `null`, functions, `Date`, `File`, `Map`, class instances) is returned
**as it is**, not copied: the copy and the original then share that same object.

## How it works

It recurses through arrays and plain objects, building new ones, and stops at anything it does not recognise as plain. Cycles
are not handled (a self-referencing object would recurse forever), which is fine for form data but means you should not
pass graphs.

## Example

```ts
import { clone, deepEqual } from "march/ui";

const saved = { name: "Ada", tags: ["admin"], joined: new Date("2024-01-01") };

const draft = clone(saved);
draft.tags.push("editor");          // the original's tags are untouched
saved.tags;                         // ["admin"]
draft.joined === saved.joined;      // true: Dates are shared, not copied

deepEqual(draft, saved);            // false: the tags differ
```

## Common mistakes

- Assuming a `Date` or `File` inside the data is duplicated; it is the same object in both copies. Replace the value
  (`draft.joined = new Date(...)`) instead of mutating it in place.
- Using it on circular data.
- Calling it on every render: copy once when the record loads, not inside an accessor that re-runs.
