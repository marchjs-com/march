`sorter` turns NavMenu's `sort` option into a compare function you can hand to `Array.prototype.sort`. It is the
helper NavMenu uses to order the items inside a group and the group headings themselves; it is exported so a
component that shows the same pages elsewhere (your own page list, a custom sidebar) can put them in exactly the same
order.

## Parameters

- `sort` — a `NavSort`: `"alpha"` (or `undefined`) sorts by title with locale collation; `"none"` or `false` means
  "keep the given order"; a function `(a, b) => number` is returned as it is.
- `loc` — optional locale code (`"tr"`, `"de"`). Without it the runtime's default locale is used. NavMenu passes the
  app's active `locale()`.

## Returns

A compare function `(a, b) => number` over objects with a `title` (a string or an accessor returning one), or `null`
for `"none"` / `false`. The alphabetical comparer reads each title (calling it when it is a function), then compares
with a cached `Intl.Collator` set to base sensitivity and numeric ordering: case and accents do not separate words,
and `"Page 10"` comes after `"Page 9"`.

## Example

```ts
import { sorter } from "march/ui";
import { locale } from "march";

const pages = [{ title: "Ödemeler" }, { title: "Ayarlar" }, { title: "Page 10" }, { title: "Page 9" }];
const cmp = sorter("alpha", locale());
// null means "keep the order as given"
const ordered = cmp ? [...pages].sort(cmp) : pages;
```

## Common mistakes

- Calling `.sort(sorter("none"))`: the result is `null`, and `sort(null)` throws. Check for `null` first.
- Sorting the original array in place when it is a signal's value: copy it (`[...list]`) and set the copy.
- Expecting `"alpha"` to sort by `id` or `href`: it only reads `title`.
