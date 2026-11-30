`equalize(layout, splitId)` makes the **open children of a split equal**. It is the double click on a splitter (and
Enter on a focused one) in `DockLayout`.

## When to use

For a "reset sizes" action on one split. For the whole layout back to its preset use `DockApi.reset` or
`presetLayout`.

## Parameters

- `layout`: the `DockTree`.
- `splitId`: id of a `row` or `col` (get it from `SplitterRect.split` or `findNode`).

## Returns

A new layout. The open children share the sum of their weights equally; collapsed children keep their stored weight so
they come back with their old share. Equal weights, not equal pixels: minimum sizes can still make pixels unequal. The
same `layout` is returned for an unknown id or a group id.

## Example

```ts
import { equalize, computeRects } from "march/app-ui";

const rects = computeRects(layout, { x: 8, y: 8, w: 900, h: 600 });
const bar = rects.splitters[0];
const even = bar ? equalize(layout, bar.split) : layout;
```

## Common mistakes

- Passing a group id: only splits can be equalized.
- Expecting nested splits to be equalized as well: it affects the one split.
