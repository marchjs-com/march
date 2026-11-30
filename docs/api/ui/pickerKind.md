`pickerKind(options, kind?)` answers one question: which look would `ChoicePicker` give this list of options? It is the
rule ChoicePicker runs internally, exported so you can apply the same decision elsewhere: lay out a settings panel
around it, pick a matching width, or write a test that pins the look of a panel.

## When to use

- You render options yourself (not through ChoicePicker) and want them to match what ChoicePicker would draw.
- You need to know ahead of time whether a picker will be a compact row or a combobox, for example to put it on its
  own line.
- In ordinary app code that just needs a picker, use `<ChoicePicker>`; it calls this for you.

## How it works

When `kind` is anything but `"auto"`, it is returned as it is. With `"auto"` (the default) the rules run in order and
the first match wins:

1. `options.length >= 10` → `"combobox"`.
2. any option has a non-null `preview` → `"cards"`.
3. `options.length <= 6` and the labels' lengths add up to at most 42 characters → `"segmented"`.
4. otherwise → `"chips"`.

`"grid"` is never returned by the auto rule; it exists only as a forced kind.

## Parameters

- `options` — the options **already normalised**: objects with a string `label` (`{ value, label, preview? }`). The
  function reads `label.length` and `preview`; it does not accept plain values or a comma-separated string.
- `kind` — `"auto"` (default) or one of `"segmented"`, `"chips"`, `"cards"`, `"grid"`, `"combobox"` to force.

## Returns

`"segmented"`, `"chips"`, `"cards"`, `"grid"` or `"combobox"` (the `PickerKind` type).

## Example

```ts
import { pickerKind } from "march/ui";

const sizes = ["S", "M", "L", "XL"].map((s) => ({ value: s, label: s }));
pickerKind(sizes);                      // "segmented": 4 short labels
pickerKind(sizes, "chips");             // "chips": forced
const cities = Array.from({ length: 81 }, (_, i) => ({ value: i + 1, label: `City ${i + 1}` }));
pickerKind(cities);                     // "combobox": 10 or more options
```

## Common mistakes

- Passing `["S", "M"]` or `"S, M"`: strings have no `label`, so a list of up to 6 throws
  and longer ones get a look without their labels counted. Map them to `{ value, label }` first.
- Expecting labels in other scripts to be measured by width: the rule counts characters, not pixels, so 42 wide CJK
  characters still count as "short".
